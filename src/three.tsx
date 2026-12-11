import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { animations, asset, fighters, modelUrl, type Fighter, type Move } from './assets'
import type { Game, Seat, Spark } from './game'

type Vec = [number,number,number]
class SceneBoundary extends Component<{children:ReactNode,fallback:ReactNode},{failed:boolean}> {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?this.props.fallback:this.props.children}
}
function Box({at,size,color}:{at:Vec,size:Vec,color:string}) {
  return <mesh position={at}><boxGeometry args={size}/><meshStandardMaterial color={color} roughness={.62}/></mesh>
}
type RigClip = {clip:T.AnimationClip, bind: Map<string,T.Quaternion>}
const rigs = new Map<Move,Promise<RigClip | undefined>>()
const models = new Map<string,Promise<T.Group | undefined>>()
const boneName = (name:string) => name.replace(/^mixamorig[:_]?/i,'')
function loadRig(move:Move) {
  if (!rigs.has(move)) rigs.set(move,asset('/anims/'+move+'.fbx').then(data => {
    if (!data || data.byteLength<27 || new TextDecoder().decode(new Uint8Array(data,0,18))!=='Kaydara FBX Binary') return
    const scene = new FBXLoader().parse(data,'/')
    const clip = scene.animations[0]
    if (!clip || !Number.isFinite(clip.duration) || clip.duration<=0) return
    const bind = new Map<string,T.Quaternion>()
    scene.traverse(node => { if ((node as T.Bone).isBone) bind.set(boneName(node.name),node.quaternion.clone()) })
    return {clip,bind}
  }).catch(() => undefined))
  return rigs.get(move)!
}
function loadModel(id:string) {
  if (!models.has(id)) models.set(id,asset(modelUrl(id)).then(async data=>{
    if (!data || data.byteLength<20) return
    const header=new DataView(data)
    if (header.getUint32(0,true)!==0x46546c67 || header.getUint32(4,true)!==2 || header.getUint32(8,true)!==data.byteLength) return
    const size=header.getUint32(12,true)
    if (header.getUint32(16,true)!==0x4e4f534a || size>data.byteLength-20) return
    const json=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,size)))
    // Avaturn exports are self-contained. Do not wait on arbitrary external texture or buffer URLs.
    if ([...(json.buffers??[]),...(json.images??[])].some(entry=>entry.uri && !entry.uri.startsWith('data:'))) return
    return (await new GLTFLoader().parseAsync(data,'/models/')).scene
  }).catch(()=>undefined))
  return models.get(id)!
}
function retarget(rig:RigClip, bones:Map<string,T.Object3D>, move:Move) {
  const tracks:T.KeyframeTrack[] = []
  for (const track of rig.clip.tracks) {
    const [from, property] = track.name.split('.')
    if (property !== 'quaternion') continue
    const key = boneName(from)
    const target = bones.get(key)
    if (!target) continue
    const fromBind = rig.bind.get(key)?.clone().invert() ?? new T.Quaternion()
    const rest = target.quaternion
    const values = new Float32Array(track.values.length)
    const rotation = new T.Quaternion()
    for (let index=0;index<values.length;index+=4) {
      rotation.fromArray(track.values,index).premultiply(fromBind).premultiply(rest).normalize().toArray(values,index)
    }
    tracks.push(new T.QuaternionKeyframeTrack(target.uuid+'.quaternion',track.times,values))
  }
  return tracks.length ? new T.AnimationClip(move,rig.clip.duration,tracks) : undefined
}
function Avatar({fighter,game,seat}: {fighter:Fighter,game:Game,seat:Seat}) {
  const [state,setState]=useState<{id:string, scene:T.Object3D, mixer:T.AnimationMixer, clips:Map<Move,T.AnimationClip>} | undefined>()
  const active=useRef<{action:T.AnimationAction, stamp:number}|null>(null)
  useEffect(()=>{
    let enabled=true
    let prepared:typeof state
    void Promise.all([loadModel(fighter.id),Promise.all(animations.map(loadRig))]).then(([model,loaded])=>{
      if (!enabled || !model || loaded.some(clip=>!clip)) return
      const scene=clone(model)
      scene.updateMatrixWorld(true)
      const box=new T.Box3().setFromObject(scene)
      const height=box.getSize(new T.Vector3()).y
      if (!Number.isFinite(height) || height < .001) return
      const center=box.getCenter(new T.Vector3())
      const scale=2.8/height
      const wrapper=new T.Group()
      wrapper.add(scene)
      wrapper.scale.setScalar(scale)
      wrapper.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale)
      const bones=new Map<string,T.Object3D>()
      scene.traverse(node=>{ if ((node as T.Bone).isBone) bones.set(boneName(node.name),node) })
      const clips=new Map<Move,T.AnimationClip>()
      loaded.forEach((rig,i)=>{const clip=rig && retarget(rig,bones,animations[i]); if(clip) clips.set(animations[i],clip)})
      if (clips.size !== animations.length) return
      prepared={id:fighter.id,scene:wrapper,mixer:new T.AnimationMixer(wrapper),clips}
      setState(prepared)
    }).catch(()=>undefined)
    return ()=>{enabled=false;active.current=null;if(prepared) {prepared.mixer.stopAllAction();prepared.mixer.uncacheRoot(prepared.scene)}}
  },[fighter.id])
  useFrame((_,dt)=>{
    if(!state || state.id!==fighter.id || (game && game.impactUntil>game.elapsed)) return
    const player=game.players[seat]
    const liveMove=player.move
    const clipMove=liveMove==='guard'?'idle':liveMove==='down'?'hit':liveMove
    const stamp=liveMove==='idle'||liveMove==='run'||liveMove==='guard' ? 0 : player.until
    const clip=state.clips.get(clipMove)
    if(!clip) return
    const action=state.mixer.clipAction(clip)
    if(active.current?.action!==action || active.current.stamp!==stamp){
      const loop=clipMove==='idle'||clipMove==='run'
      action.setLoop(loop ? T.LoopRepeat : T.LoopOnce,loop ? Infinity : 1)
      action.clampWhenFinished=!loop
      const previous=active.current?.action
      action.reset().setEffectiveTimeScale(loop ? 1 : Math.max(1,clip.duration/(liveMove==='special'?.66:.32))).play()
      if(previous && previous!==action) previous.crossFadeTo(action,.055,false)
      active.current={action,stamp}
    }
    state.mixer.update(Math.min(dt,.05))
  })
  return state?.id===fighter.id ? <primitive object={state.scene} dispose={null}/> : <Fallback fighter={fighter} game={game} seat={seat}/>
}
function Fallback({fighter,game,seat}:{fighter:Fighter,game:Game,seat:Seat}) {
  const body=useRef<T.Group>(null)
  const arm=useRef<T.Group>(null)
  useFrame(({clock})=>{
    if(!body.current || !arm.current || game.impactUntil>game.elapsed) return
    const p=game.players[seat]
    const attacking=p.stance==='attack'
    body.current.position.y=Math.sin(clock.elapsedTime*(p.move==='run'?14:5))*.04
    body.current.rotation.x=p.blocked?.14:0
    arm.current.rotation.x=attacking?-1.35:p.blocked?-.85:-.3
  })
  return <group ref={body} scale={2.8/1.945}>
    <mesh position={[0,1.71,0]}><sphereGeometry args={[.235,16,14]}/><meshStandardMaterial color="#d2ae90"/></mesh>
    <Box at={[0,1.17,0]} size={[.58,.66,.36]} color={fighter.color}/>
    <group ref={arm} position={[.37,1.37,.04]}><Box at={[0,-.27,0]} size={[.16,.56,.19]} color={fighter.color}/></group>
    <Box at={[-.37,1.16,.09]} size={[.16,.57,.19]} color={fighter.color}/>
    {[-1,1].map(side=><Box key={side} at={[side*.15,.45,0]} size={[.23,.83,.26]} color="#3c4755"/>)}
  </group>
}

function Camera({game}:{game:Game}) {
  const center=useRef(0)
  useFrame(({camera,clock},dt)=>{
    if(!(camera instanceof T.PerspectiveCamera)) return
    const [a,b]=game.players
    const portrait=camera.aspect<.85
    center.current=T.MathUtils.lerp(center.current,(a.x+b.x)/2,1-Math.exp(-dt*8))
    const width=Math.max(portrait?3.7:5.3,Math.abs(a.x-b.x)+2.2)
    const z=width/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2))*Math.min(camera.aspect,1.35))+1.5
    camera.position.z=T.MathUtils.lerp(camera.position.z,z,1-Math.exp(-dt*9))
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    const shake=reduced?0:Math.max(0,game.shakeUntil-game.elapsed)
    camera.position.x=center.current+Math.sin(clock.elapsedTime*108)*shake*.33
    camera.position.y=portrait?3.1:3.7
    camera.lookAt(center.current,portrait?1.04:1.24,0)
  })
  return null
}

function Combatant({game,seat}:{game:Game,seat:Seat}) {
  const body=useRef<T.Group>(null)
  const avatar=useRef<T.Group>(null)
  const shadow=useRef<T.Mesh>(null)
  const p=game.players[seat]
  const fighter=fighters[p.fighter]
  useFrame((_,dt)=>{
    const current=game.players[seat]
    if(!body.current || !avatar.current || !shadow.current) return
    shadow.current.position.set(current.x,.012,current.z)
    if(game.impactUntil>game.elapsed) return
    body.current.position.set(current.x,current.y,current.z)
    avatar.current.rotation.y=current.facing*1.08
    avatar.current.rotation.z=T.MathUtils.lerp(avatar.current.rotation.z,current.move==='down'?-current.facing*1.26:current.stance==='launch'?-current.facing*.23:0,1-Math.exp(-dt*20))
    avatar.current.position.y=T.MathUtils.lerp(avatar.current.position.y,current.move==='down'?.22:0,1-Math.exp(-dt*20))
    avatar.current.scale.y=T.MathUtils.lerp(avatar.current.scale.y,current.blocked?.89:1,1-Math.exp(-dt*18))
  })
  return <>
    <mesh ref={shadow} rotation={[-Math.PI/2,0,0]} scale={[1,.58,1]}>
      <circleGeometry args={[.64,32]}/><meshBasicMaterial color={seat===0?'#bc8b61':'#4d949d'} opacity={.32} transparent depthWrite={false}/>
    </mesh>
    <group ref={body} position={[p.x,p.y,p.z]}><group ref={avatar}>
      <SceneBoundary fallback={<Fallback fighter={fighter} game={game} seat={seat}/>}>
        <Avatar fighter={fighter} game={game} seat={seat}/>
      </SceneBoundary>
    </group></group>
  </>
}

function Effects({sparks,elapsed}:{sparks:Spark[],elapsed:number}) {
  return <>{sparks.map(s=>{
    const t=Math.max(0,elapsed-s.at), alpha=Math.max(0,1-t/.48)
    const power=s.kind==='burst'||s.kind==='wave'||s.kind==='launch'
    const shift=s.kind==='wave'?t*s.facing*5.4:0
    const rise=s.kind==='launch'?t*3.3:0
    return <group key={s.id} position={[s.x+shift,s.y+rise,s.z]}>
      {power&&<mesh rotation={s.kind==='burst'?[-Math.PI/2,0,0]:[0,0,0]} scale={.45+t*4}>
        <ringGeometry args={[.75,1,36]}/><meshBasicMaterial color={s.color} transparent opacity={alpha*.7} side={T.DoubleSide} depthWrite={false}/>
      </mesh>}
      {Array.from({length:s.kind==='light'||s.kind==='guard'?7:15},(_,i)=>{
        const angle=i*2.399, distance=.04+t*(2.8+i%4)
        return <mesh key={i} position={[Math.cos(angle)*distance,Math.sin(angle)*distance-t*t*2,(i%3-1)*distance*.55]} rotation={[0,0,angle]} scale={alpha}>
          <boxGeometry args={[i%3?.25:.15,.029,.025]}/><meshBasicMaterial color={i%3?s.color:'#fff6ce'} transparent opacity={alpha} depthWrite={false}/>
        </mesh>
      })}
    </group>
  })}</>
}

function ContextMonitor({onLoss}:{onLoss:()=>void}) {
  const canvas=useThree(state=>state.gl.domElement)
  useEffect(()=>{
    const lost=(event:Event)=>{event.preventDefault();onLoss()}
    canvas.addEventListener('webglcontextlost',lost)
    return ()=>canvas.removeEventListener('webglcontextlost',lost)
  },[canvas,onLoss])
  return null
}
export function ArenaScene({game,onReady}:{game:Game,onReady:()=>void}) {
  const [lost,setLost]=useState(false)
  useEffect(onReady,[onReady])
  const fallback=<div className="arena-fallback">{game.players.map((p,i)=><div className="flat-fighter" key={i} style={{left:50+p.x*8+'%',top:51+p.z*5-p.y*11+'%',transform:`translate(-50%,-50%) rotate(${p.move==='down'?p.facing*-75:p.move==='hit'?p.facing*-13:0}deg)`}}>
    <img src={'/portraits/'+fighters[p.fighter].id+'.jpeg'} alt={fighters[p.fighter].name}/>
  </div>)}</div>
  return <div className="arena"><SceneBoundary fallback={fallback}>
    {lost || typeof WebGL2RenderingContext==='undefined'?fallback:<Canvas fallback={fallback} camera={{position:[0,3.7,9],fov:37}} dpr={[.75,1.2]} gl={{antialias:true,powerPreference:'high-performance'}}>
      <ContextMonitor onLoss={()=>setLost(true)}/><Camera game={game}/>
      <color attach="background" args={['#10151d']}/><fog attach="fog" args={['#10151d',9,30]}/>
      <ambientLight intensity={1.65}/><directionalLight position={[1,6,5]} color="#fff1d8" intensity={2.7}/>
      <pointLight position={[-4,2,-2]} color="#ff9a67" intensity={24}/><pointLight position={[4,2,-2]} color="#65c7d0" intensity={24}/>
      <Box at={[0,-.18,0]} size={[11,.32,4.65]} color="#252d38"/>
      <Box at={[0,-.04,-2.24]} size={[11,.06,.03]} color="#749ca8"/>
      {[-4.65,4.65].map(x=><Box key={x} at={[x,-.012,0]} size={[.035,.023,4.2]} color="#b49170"/>)}
      {[-5,-3.75,-2.5,-1.25,0,1.25,2.5,3.75,5].map(x=><Box key={x} at={[x,.005,0]} size={[.008,.008,4.4]} color="#323b48"/>)}
      <Combatant game={game} seat={0}/><Combatant game={game} seat={1}/>
      <Effects sparks={game.sparks} elapsed={game.elapsed}/>
    </Canvas>}
  </SceneBoundary></div>
}
