import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import gsap from 'gsap'
import busFont from '@fontsource/barlow-condensed/files/barlow-condensed-latin-900-italic.woff?url'
import { animations, asset, fighters, modelUrl, type Fighter, type Move } from './assets'
import type { Game } from './game'
import { Portrait } from './ui'

type Vec = [number,number,number]
class SceneBoundary extends Component<{children:ReactNode, fallback:ReactNode}, {failed:boolean}> {
  state = {failed:false}
  static getDerivedStateFromError() { return {failed:true} }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}
function ContextMonitor({lost}:{lost:()=>void}) {
  const canvas=useThree(state=>state.gl.domElement)
  useEffect(()=>{
    function unavailable(event:Event){event.preventDefault();lost()}
    canvas.addEventListener('webglcontextlost',unavailable)
    return ()=>canvas.removeEventListener('webglcontextlost',unavailable)
  },[canvas,lost])
  return null
}
const economical = () => matchMedia('(pointer: coarse), (prefers-reduced-motion: reduce)').matches
function Scene({children, className = '', camera, fallback}: {children:ReactNode, className?:string, camera:Vec, fallback?:ReactNode}) {
  const [lost,setLost]=useState(false)
  const onLost=useMemo(()=>()=>setLost(true),[])
  const backup=fallback ?? <div className="scene-fallback" />
  const low=economical()
  return <div className={'scene '+className}><SceneBoundary fallback={backup}>
    {lost || typeof WebGL2RenderingContext==='undefined' ? backup :
      <Canvas fallback={backup} camera={{position:camera,fov:42}} dpr={low ? .85 : [1,1.25]} gl={{antialias:!low,powerPreference:low?'low-power':'high-performance'}}>
        <ContextMonitor lost={onLost}/>{children}
      </Canvas>}
  </SceneBoundary></div>
}
function Box({at, size, color, glow = 0}: {at:Vec,size:Vec,color:string,glow?:number}) {
  return <mesh position={at}><boxGeometry args={size}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} roughness={.56} metalness={.26}/></mesh>
}
function Neon({at, size, color}: {at:Vec,size:Vec,color:string}) { return <Box at={at} size={size} color={color} glow={1.8}/> }
const wheels: Vec[] = [[-1.32,.58,-2.15],[1.32,.58,-2.15],[-1.32,.58,2.1],[1.32,.58,2.1]]
function Bus({interior = false}: {interior?:boolean}) {
  return <group>
    <Box at={[0,.91,0]} size={[2.6,.48,6.9]} color="#26222b"/>
    <Box at={[0,1.38,0]} size={[2.7,.63,6.9]} color="#de9709"/>
    {!interior && <>
      <Box at={[0,2.02,0]} size={[2.64,.7,6.8]} color="#161720"/>
      <Box at={[0,2.50,0]} size={[2.73,.32,6.94]} color="#edaa1a"/>
      <Box at={[0,1.2,3.48]} size={[2.71,.32,.12]} color="#242129"/>
      <Box at={[0,1.65,3.47]} size={[2.65,.16,.12]} color="#a12028"/>
      <Box at={[0,2.02,3.43]} size={[2.45,.56,.11]} color="#0d101c"/>
      <Box at={[0,2.03,3.50]} size={[.04,.56,.05]} color="#a16b17"/>
      <Neon at={[0,2.12,3.495]} size={[2.34,.025,.025]} color="#58373f"/>
      <Suspense fallback={null}><Text font={busFont} position={[0,2.5,3.48]} fontSize={.185} color="#ffe562" letterSpacing={.06}>31 · CHITKARA</Text></Suspense>
      <Suspense fallback={null}><Text font={busFont} position={[0,1.39,3.55]} fontSize={.14} color="#fff4cb">BUS NO. 31</Text></Suspense>
      {[-1,1].map(side => <group key={side}>
        <Neon at={[side*.98,1.35,3.52]} size={[.46,.16,.1]} color="#fff1a1"/>
        <Neon at={[side*.98,1.14,3.54]} size={[.28,.035,.08]} color="#ff4129"/>
        <Box at={[side*1.52,2.03,2.97]} size={[.24,.34,.16]} color="#17161b"/>
        {Array.from({length:6},(_,i)=><group key={i}>
          <Box at={[side*1.335,2.04,-2.78+i*1.1]} size={[.04,.51,.95]} color={i%2 ? '#433136':'#22212b'}/>
          <Box at={[side*1.36,2.26,-2.78+i*1.1]} size={[.035,.04,.92]} color="#92664c"/>
          <Box at={[side*1.365,1.55,-2.78+i*1.1]} size={[.04,.075,1.04]} color="#8c2529"/>
        </group>)}
      </group>)}
      {wheels.map((p,i)=><group position={p} rotation={[0,0,Math.PI/2]} key={i}>
        <mesh><cylinderGeometry args={[.51,.51,.28,24]}/><meshStandardMaterial color="#151419" roughness={.95}/></mesh>
        <mesh><cylinderGeometry args={[.255,.255,.303,16]}/><meshStandardMaterial color="#6b5c52" metalness={.8} roughness={.32}/></mesh>
      </group>)}
    </>}
  </group>
}
function Highway() {
  const road = useRef<T.Group>(null)
  const bus = useRef<T.Group>(null)
  const sparks = useRef<T.Points>(null)
  const positions = useMemo(() => {
    const data = new Float32Array(270)
    for (let i=0;i<data.length;i+=3) {
      data[i]=(Math.random()-.5)*10; data[i+1]=Math.random()*2.4; data[i+2]=Math.random()*54-48
    }
    return data
  },[])
  useFrame(({clock,pointer,camera}, dt) => {
    const t=clock.elapsedTime
    if (road.current) road.current.position.z=t*22%6
    if (bus.current) {
      bus.current.position.y=Math.sin(t*7)*.036
      bus.current.rotation.z=Math.sin(t*3)*.012
    }
    if (sparks.current) {
      const pos=sparks.current.geometry.attributes.position
      for (let i=0;i<pos.count;i++) pos.setZ(i,pos.getZ(i)>9 ? -48 : pos.getZ(i)+dt*(22+i%9))
      pos.needsUpdate=true
    }
    camera.position.x = T.MathUtils.lerp(camera.position.x, 7.15 + pointer.x*1.2, .035)
    camera.position.y = T.MathUtils.lerp(camera.position.y, 3.45 + pointer.y*.5, .035)
    camera.lookAt(0,1.2,0)
  })
  return <>
    <color attach="background" args={['#0c080d']}/><fog attach="fog" args={['#110a12',12,70]}/>
    <ambientLight intensity={.65}/><directionalLight position={[1,6,6]} color="#ffdb9d" intensity={2.4}/>
    <pointLight position={[-3,2,0]} color="#ff1744" intensity={57} distance={18}/>
    <pointLight position={[4,3,-4]} color="#00b9d7" intensity={34} distance={16}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.035,-32]}><planeGeometry args={[200,160]}/><meshStandardMaterial color="#17131b" roughness={.83}/></mesh>
    <group ref={road}>
      {Array.from({length:18},(_,i)=><group position={[0,0,9-i*6]} key={i}>
        <Box at={[-2.8,0,0]} size={[.09,.023,2.1]} color="#b79076"/>
        <Box at={[2.8,0,0]} size={[.09,.023,2.1]} color="#b79076"/>
        <Box at={[-5.4,.01,0]} size={[.12,.025,6]} color="#663039"/>
        <Box at={[5.4,.01,0]} size={[.12,.025,6]} color="#663039"/>
        <Neon at={[-6,.15,0]} size={[.14,.08,.34]} color={i%2 ? '#ff1744':'#ff701f'}/>
        <Neon at={[6,.15,0]} size={[.14,.08,.34]} color="#ff1744"/>
      </group>)}
    </group>
    {['ROUTE 31','KHARAR','RAJPURA','CHITKARA'].map((name,i)=><Milestone key={name} name={name} index={i}/>)}
    <group ref={bus}>
      <Bus/>
      {[-1,1].map(side=><group key={side} position={[side*.98,1.35,3.52]}>
        <pointLight color="#ffda95" intensity={15} position={[0,-.3,1.7]} distance={8}/>
        <mesh rotation={[Math.PI/2,0,0]} position={[0,-.18,2.9]}>
          <coneGeometry args={[.82,5.8,28,1,true]}/>
          <meshBasicMaterial color="#ffba6f" transparent opacity={.065} side={T.DoubleSide} depthWrite={false} blending={T.AdditiveBlending}/>
        </mesh>
      </group>)}
    </group>
    <points ref={sparks}><bufferGeometry><bufferAttribute attach="attributes-position" args={[positions,3]}/></bufferGeometry><pointsMaterial color="#ff7350" transparent opacity={.8} size={.053}/></points>
  </>
}
function Milestone({name,index}: {name:string,index:number}) {
  const ref=useRef<T.Group>(null)
  useFrame(({clock})=>{ if(ref.current) ref.current.position.z=9-T.MathUtils.euclideanModulo(72+index*22-clock.elapsedTime*19,88) })
  return <group ref={ref} position={[-6.9,0,-10]}>
    <Box at={[0,1.3,0]} size={[.12,2.6,.12]} color="#403943"/>
    <Box at={[0,2.7,0]} size={[2.65,.67,.09]} color="#20262b"/>
    <Neon at={[0,3.035,.02]} size={[2.65,.035,.03]} color="#00bac1"/>
    <Suspense fallback={null}><Text font={busFont} position={[0,2.7,.06]} fontSize={.24} color="#c8ffff">{name}</Text></Suspense>
  </group>
}
export function HeroScene() { return <Scene className="hero-scene" camera={[7,3.5,9]}><Highway/></Scene> }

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
function Avatar({fighter,move,game,seat}: {fighter:Fighter,move:Move,game?:Game,seat?:number}) {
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
      const scale=1.92/height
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
    const player=seat===undefined ? undefined : game?.players[seat]
    const story=game?.mode==='story'
    const liveMove=story ? (game.stageTime<7.1 ? 'runtoroll' : 'idle') : player?.move??move
    const stamp=liveMove==='idle'||liveMove==='run'||story ? 0 : player?.until??0
    const clip=state.clips.get(liveMove)
    if(!clip) return
    const action=state.mixer.clipAction(clip)
    if(active.current?.action!==action || active.current.stamp!==stamp){
      const loop=liveMove==='idle'||liveMove==='run'
      action.setLoop(loop ? T.LoopRepeat : T.LoopOnce,loop ? Infinity : 1)
      action.clampWhenFinished=!loop
      const previous=active.current?.action
      action.reset().setEffectiveTimeScale(loop ? 1 : Math.max(1,clip.duration/(liveMove==='special'?.66:.32))).play()
      if(previous && previous!==action) previous.crossFadeTo(action,.15,false)
      active.current={action,stamp}
    }
    state.mixer.update(Math.min(dt,.05)*(game?.cutUntil ? .24 : 1))
  })
  return state?.id===fighter.id ? <primitive object={state.scene} dispose={null}/> : <Fallback fighter={fighter} move={move}/>
}
function Fallback({fighter,move}:{fighter:Fighter,move:Move}) {
  const body=useRef<T.Group>(null)
  useFrame(({clock})=>{if(body.current){const t=clock.elapsedTime;body.current.position.y=Math.sin(t*(move==='run'?14:5))*.05;body.current.rotation.z=move==='hit'?.25:move==='special'?Math.sin(t*22)*.34:0}})
  return <group ref={body}>
    <mesh position={[0,1.71,0]}><sphereGeometry args={[.235,14,12]}/><meshStandardMaterial color={fighter.color}/></mesh>
    <Box at={[0,1.17,0]} size={[.58,.66,.36]} color={fighter.color}/>
    {[-1,1].map(side=><group key={side}>
      <Box at={[side*.37,1.16,move==='attack' ? .22 : .02]} size={[.15,.57,.16]} color={fighter.color}/>
      <Box at={[side*.15,.45,0]} size={[.22,.83,.24]} color="#262538"/>
    </group>)}
  </group>
}
function ShowcaseAvatar({fighter}:{fighter:Fighter}) {
  const ref=useRef<T.Group>(null)
  useFrame(({clock})=>{if(ref.current) ref.current.rotation.y=Math.sin(clock.elapsedTime*.8)*.4})
  return <group ref={ref}><SceneBoundary key={fighter.id} fallback={<Fallback fighter={fighter} move="idle"/>}><Avatar fighter={fighter} move="idle"/></SceneBoundary></group>
}
export function Showcase({fighter}:{fighter:Fighter}) {
  return <Scene camera={[0,1.3,3.9]}><ambientLight intensity={1.6}/><directionalLight position={[1,3,4]} intensity={3}/><pointLight color={fighter.color} position={[-1,1,-1]} intensity={19}/><group position={[0,-1,0]}><ShowcaseAvatar fighter={fighter}/></group></Scene>
}
function Ring({roof=false,story=false,clock=0}: {roof?:boolean,story?:boolean,clock?:number}) {
  const ropes=useRef<T.Group>(null)
  const seats=useRef<T.Group>(null)
  useEffect(()=>{
    if (!story) return
    const timeline=gsap.timeline()
    if (ropes.current) timeline.fromTo(ropes.current.scale,{y:.025},{y:1,duration:1.6,ease:'elastic.out(1,.65)'},3.35)
    if (seats.current) timeline.to(seats.current.scale,{y:.04,duration:1.25,ease:'power3.inOut'},3.25)
    return ()=>{timeline.kill()}
  },[story])
  return <>
    <Box at={[0,-.16,0]} size={[8.2,.3,4.7]} color={roof?'#ba7f16':'#2d2539'}/>
    <Box at={[0,-.027,0]} size={[7.72,.04,4.28]} color={roof?'#563a25':'#52435c'}/>
    <Suspense fallback={null}><Text font={busFont} position={[0,.005,0]} rotation={[-Math.PI/2,0,0]} fontSize={.61} color={roof?'#e0aa63':'#837087'}> BUS NO. 31 </Text></Suspense>
    {roof ? <>
      <group position={[0,-2.55,0]} scale={[2.6,1,.65]}><Bus/></group>
      {Array.from({length:13},(_,i)=><Box key={i} at={[-3.6+i*.6,.01,0]} size={[.036,.02,4.1]} color="#8f5c23"/>)}
    </> : <group ref={ropes}>
      {[-1,1].flatMap(x=>[-1,1].map(z=><group key={x+':'+z}>
        <Neon at={[x*4,.73,z*2.23]} size={[.1,1.5,.1]} color={x<0 ? '#ff1744':'#00f5ff'}/>
        {[.43,.81,1.18].map(y=><Box key={y} at={[x*3.96,y,z*2.22]} size={[.27,.19,.23]} color="#191322"/>)}
      </group>))}
      {[.43,.81,1.18].map((y,i)=><group key={y}>
        <Neon at={[0,y,-2.23]} size={[8,.035,.035]} color={['#991d32','#ff1744','#ff775b'][i]}/>
        <Neon at={[0,y,2.23]} size={[8,.028,.028]} color={['#1a5d73','#00aeba','#00f5ff'][i]}/>
        <Neon at={[-4,y,0]} size={[.03,.03,4.46]} color="#ff1744"/>
        <Neon at={[4,y,0]} size={[.03,.03,4.46]} color="#00f5ff"/>
      </group>)}
    </group>}
    {story && <group ref={seats} visible={clock<5.4}>{[-1,1].flatMap(x=>[0,1,2,3,4].map(i=><group key={x+':'+i}>
      <Box at={[x*(.88+i*.6),.36,i%2 ? -.92 : .87]} size={[.55,.35,.61]} color="#523435"/>
      <Box at={[x*(.88+i*.6),.78,i%2 ? -1.19 : 1.16]} size={[.55,.74,.12]} color="#6b4446"/>
    </group>))}</group>}
  </>
}
function ArenaCamera({game}: {game:Game}) {
  const camera=useThree(s=>s.camera)
  useFrame(({clock},dt)=>{
    const cut=game.cutUntil>0
    const story=game.mode==='story'
    const storyTime=game.stageTime
    const middle=(game.players[0].x+game.players[1].x)*.5
    const spread=Math.hypot(game.players[0].x-game.players[1].x,game.players[0].z-game.players[1].z)
    const tracking=cut && game.nextRound>=0 ? game.players[game.nextRound].x*.65 : middle*.7
    const x=story ? Math.sin(storyTime*.55)*2.2 : tracking
    const y=story ? (storyTime<3.3 ? 2.45 : 4.6) : cut ? 2.55 : 3.25
    const z=story ? (storyTime<3.3 ? 5.1 : 10.4) : cut ? 5.85 : 6.95+Math.min(3,spread*.46)
    const shake=game.shakeUntil>game.elapsed ? Math.sin(clock.elapsedTime*86)*.14 : 0
    camera.position.lerp(new T.Vector3(x+shake,y+shake*.5,z),1-Math.exp(-dt*6))
    camera.lookAt(tracking,story?.61:1.06,0)
  })
  return null
}
function Combatant({seat,game}:{seat:number,game:Game}) {
  const p=game.players[seat]
  const ref=useRef<T.Group>(null)
  useFrame((_,dt)=>{
    if(!ref.current || game.impactUntil>game.elapsed) return
    const opponent=game.players[1-seat]
    const time=game.mode==='story' ? game.stageTime : 0
    const jump=time>6.2 ? Math.max(0,Math.sin(Math.min(1,(time-6.2)/1.3)*Math.PI))*1.4 : 0
    const target=new T.Vector3(p.x,p.y+jump,p.z)
    const scale=game.cutUntil ? .22 : 1
    ref.current.position.lerp(target,1-Math.exp(-dt*19*scale))
    ref.current.rotation.y=Math.atan2(opponent.x-p.x,opponent.z-p.z)*.79
  })
  const f=fighters[p.fighter]
  return <group ref={ref} position={[p.x,0,p.z]} visible={game.mode!=='story' || game.stageTime>5.85}>
    <SceneBoundary key={f.id} fallback={<Fallback fighter={f} move={p.move}/>}><group scale={1.28}><Avatar fighter={f} move={p.move} game={game} seat={seat}/></group></SceneBoundary>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.01,0]}><ringGeometry args={[.37,.4,35]}/><meshBasicMaterial color={seat ? '#00f5ff':'#ff1744'}/></mesh>
    {p.guard && <mesh position={[0,1,0]}><sphereGeometry args={[.69,20,12]}/><meshBasicMaterial color={f.color} transparent opacity={.17} wireframe/></mesh>}
  </group>
}
function ArenaFallback({game}:{game:Game}) {
  return <div className="arena-flat">
    <div className={'flat-ring '+(game.mode==='roof'?'flat-roof':'')}/>
    {game.players.map((p,i)=><div key={i} className={'flat-fighter flat-p'+i} style={{left:50+p.x*10+'%',top:57+p.z*8+'%'}}>
      <Portrait id={fighters[p.fighter].id}/>
    </div>)}
  </div>
}
function FootworkDust({game}:{game:Game}) {
  return <>{game.players.flatMap((player,seat)=>{
    if(player.y>.1 || (player.move!=='run'&&Math.hypot(player.vx,player.vz)<1.3)) return []
    return Array.from({length:4},(_,i)=>{
      const age=(game.elapsed*4+i/4)%1
      const side=seat===0?-1:1
      return <mesh key={seat*4+i} position={[player.x+side*age*.7,.02,player.z+(i-1.5)*.17]} rotation={[-Math.PI/2,0,0]} scale={.2+age*.55}>
        <circleGeometry args={[.35,12]}/><meshBasicMaterial color="#d6b8c8" opacity={(1-age)*.23} transparent depthWrite={false}/>
      </mesh>
    })
  })}</>
}
function ImpactSparks({game}:{game:Game}) {
  return <>{game.sparks.flatMap(spark=>{
    const age=game.elapsed-spark.at
    return Array.from({length:spark.heavy?13:7},(_,i)=>{
      const angle=i*2.399
      const spread=age*(2.3+i%3)
      return <mesh key={spark.id+':'+i} position={[spark.x+Math.cos(angle)*spread,spark.y+Math.sin(angle)*spread-age*age,spark.z+(i%3-1)*spread*.5]} rotation={[0,0,angle]} scale={Math.max(.01,1-age/.6)}>
        <boxGeometry args={[spark.heavy?.34:.22,.035,.04]}/>
        <meshBasicMaterial color={i%3?spark.color:'#fff'} transparent opacity={Math.max(0,1-age/.6)}/>
      </mesh>
    })
  })}</>
}
export function ArenaScene({game}:{game:Game}) {
  const flash=game.mode==='story' && game.stageTime>3.22 && game.stageTime<3.65
  const roof=game.mode==='roof'
  return <Scene camera={[0,4.6,10.7]} fallback={<ArenaFallback game={game}/>}>
    <color attach="background" args={['#0e0a16']}/><fog attach="fog" args={['#1a1022',9,29]}/>
    <ambientLight intensity={flash ? 5 : 1.06}/><directionalLight intensity={2.6} color="#ffe6d9" position={[2,7,5]}/>
    <pointLight intensity={46} color="#ff1744" position={[-4,3,-1.6]}/><pointLight intensity={47} color="#00dce8" position={[4,3,-1.6]}/>
    <gridHelper args={[65,52,'#8f345a','#39203d']} position={[0,-2.8,0]}/>
    <ArenaCamera game={game}/>
    <Ring key={game.mode} roof={roof} story={game.mode==='story'} clock={game.stageTime}/>
    <Combatant seat={0} game={game}/><Combatant seat={1} game={game}/><FootworkDust game={game}/><ImpactSparks game={game}/>
    {game.hazards.map((h,i)=><mesh key={i} position={[h.x,h.velocity ? .77 : .035,h.z]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[h.velocity ? .26 : .52,24]}/><meshBasicMaterial color={h.color} transparent opacity={.76}/></mesh>)}
    {!economical() && <EffectComposer multisampling={0}><Bloom intensity={.43} luminanceThreshold={.73} mipmapBlur/></EffectComposer>}
  </Scene>
}
