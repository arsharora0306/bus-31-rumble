import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Text, useTexture } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import gsap from 'gsap'
import busFont from '@fontsource/barlow-condensed/files/barlow-condensed-latin-900-italic.woff?url'
import { animations, asset, environmentFiles, fighters, modelUrl, type Fighter, type Move } from './assets'
import { laneWidth, sprintProp } from './sprint'
import { SignatureEffect } from './signature'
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
function Scene({children, className = '', camera, fallback, fov=38}: {children:ReactNode, className?:string, camera:Vec, fallback?:ReactNode, fov?:number}) {
  const [lost,setLost]=useState(false)
  const onLost=useMemo(()=>()=>setLost(true),[])
  const backup=fallback ?? <div className="scene-fallback" />
  const low=economical()
  return <div className={'scene '+className}><SceneBoundary fallback={backup}>
    {lost || typeof WebGL2RenderingContext==='undefined' ? backup :
      <Canvas fallback={backup} camera={{position:camera,fov}} dpr={low ? .85 : [1,1.25]} gl={{antialias:!low,powerPreference:low?'low-power':'high-performance'}}>
        <ContextMonitor lost={onLost}/><OptionalEnvironment path={environmentFiles[className.includes('depot')?1:0]}/>{children}
      </Canvas>}
  </SceneBoundary></div>
}
function OptionalEnvironment({path}:{path:string}) {
  const [valid,setValid]=useState(false)
  useEffect(()=>{
    let active=true
    void asset(path).then(bytes=>{if(active && bytes && new TextDecoder().decode(bytes.slice(0,10)).startsWith('#?RADIANCE'))setValid(true)})
    return ()=>{active=false}
  },[path])
  return valid?<SceneBoundary fallback={null}><Suspense fallback={null}><Environment files={path} environmentIntensity={.63}/></Suspense></SceneBoundary>:null
}
function PavedSurface(){
  const maps=environmentFiles.slice(2)
  const [valid,setValid]=useState(false)
  useEffect(()=>{
    let live=true
    void Promise.all(environmentFiles.slice(2).map(asset)).then(values=>{
      if(live && values.every(v=>v && new Uint8Array(v)[0]===255 && new Uint8Array(v)[1]===216))setValid(true)
    })
    return ()=>{live=false}
  },[])
  const base=<meshStandardMaterial color="#191427" roughness={.24} metalness={.52}/>
  return valid?<SceneBoundary fallback={base}><Suspense fallback={base}><Asphalt maps={maps}/></Suspense></SceneBoundary>:base
}
function Asphalt({maps}:{maps:string[]}){
  const [map,normalMap,roughnessMap]=useTexture(maps)
  useEffect(()=>{
    for(const tex of [map,normalMap,roughnessMap]){
      tex.wrapS=tex.wrapT=T.RepeatWrapping
      tex.repeat.set(38,32)
      tex.needsUpdate=true
    }
    map.colorSpace=T.SRGBColorSpace
  },[map,normalMap,roughnessMap])
  return <meshStandardMaterial map={map} normalMap={normalMap} roughnessMap={roughnessMap} color="#887b99" roughness={.42} metalness={.35}/>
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
function Highway({fighter}:{fighter:Fighter}) {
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
    camera.position.x = T.MathUtils.lerp(camera.position.x, 7.4 + pointer.x*1.2, .035)
    camera.position.y = T.MathUtils.lerp(camera.position.y, 4.45 + pointer.y*.5, .035)
    camera.lookAt(0,2.75,0)
  })
  return <>
    <color attach="background" args={['#0c080d']}/><fog attach="fog" args={['#110a12',12,70]}/>
    <ambientLight intensity={.92}/><directionalLight position={[1,6,6]} color="#ffdb9d" intensity={3.1}/>
    <pointLight position={[-3,2,0]} color="#ff1744" intensity={57} distance={18}/>
    <pointLight position={[4,3,-4]} color="#00b9d7" intensity={34} distance={16}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.035,-32]}><planeGeometry args={[200,160]}/><PavedSurface/></mesh>
    <group ref={road}>
      {Array.from({length:12},(_,i)=><group key={'lamp:'+i} position={[(i%2===0?-1:1)*6.4,0,7-i*6]}>
        <Box at={[0,1.65,0]} size={[.072,3.3,.072]} color="#35314e"/>
        <Neon at={[0,3.3,0]} size={[.4,.072,.32]} color={i%2?'#ff347d':'#37d9ff'}/>
        <mesh rotation={[-Math.PI/2,0,0]} position={[-.55,.009,0]}><planeGeometry args={[1.8,3.8]}/><meshBasicMaterial color={i%2?'#f43881':'#2edaff'} transparent opacity={.13} depthWrite={false}/></mesh>
      </group>)}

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
      <group position={[.23,2.67,1]} rotation={[0,.43,0]}><Avatar fighter={fighter} move="idle"/></group>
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
export function HeroScene({fighter}:{fighter:Fighter}) { return <Scene className="hero-scene" camera={[7.4,4.45,10]} fallback={<div className="hero-static"><Portrait id={fighter.id}/></div>}><Highway fighter={fighter}/></Scene> }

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
  return <group ref={body} scale={2.8/1.945}>
    <mesh position={[0,1.71,0]}><sphereGeometry args={[.235,14,12]}/><meshStandardMaterial color={fighter.color}/></mesh>
    <Box at={[0,1.17,0]} size={[.58,.66,.36]} color={fighter.color}/>
    {[-1,1].map(side=><group key={side}>
      <Box at={[side*.37,1.16,move==='attack' ? .22 : .02]} size={[.15,.57,.16]} color={fighter.color}/>
      <Box at={[side*.15,.45,0]} size={[.22,.83,.24]} color="#262538"/>
    </group>)}
  </group>
}
export function VersusScene({pair,game}:{pair:[Fighter,Fighter],game?:Game}) {
  const fatal=game?.mode==='blitz' && game.cutUntil>0 && game.nextRound>=0 && game.players[game.nextRound].tiles.every((tile,index)=>tile===index)
  return <Scene className="versus-scene" camera={[0,1.42,6]} fallback={<div className="versus-backup">{pair.map(f=><Portrait key={f.id} id={f.id}/>)}</div>}>
    <color attach="background" args={['#10091b']}/><ambientLight intensity={.85}/>
    <directionalLight color="#fff0c6" position={[0,4,4]} intensity={2.5}/>
    <pointLight color="#ff1744" intensity={38} position={[-2,2,-1]}/><pointLight color="#00f5ff" intensity={38} position={[2,2,-1]}/>
    <gridHelper args={[13,18,'#a23769','#3d2047']}/>
    <VersusFighters pair={pair} game={game} fatal={fatal}/>
  </Scene>
}
function VersusFighters({pair,game,fatal}:{pair:[Fighter,Fighter],game?:Game,fatal?:boolean}) {
  const width=useThree(state=>state.size.width)
  const height=useThree(state=>state.size.height)
  const gap=Math.min(1.43,Math.max(.66,width/Math.max(1,height)*1.12))
  return <>
    {pair.map((f,i)=>{
      const launched=fatal&&game&&game.nextRound!==i ? Math.max(0,1.65-(game.cutUntil-game.elapsed)) : 0
      return <group key={i} position={[(i===0?-1:1)*(gap+launched*2.9),launched*(2.3-launched*2.1),0]} rotation={[0,i===0?.62:-.62,(i===0?1:-1)*launched*.8]}>
        <Avatar fighter={f} move={launched?'hit':game&&Math.floor(game.stageTime)%3===1?'special':'idle'}/>
      </group>
    })}
    {game && game.elapsed-game.lightningAt<.72 && <group position={[(game.lightningTarget===0?-1:1)*gap,0,0]}><Voltage age={game.elapsed-game.lightningAt}/></group>}
  </>
}
function Voltage({age}:{age:number}) {
  return <group>
    {Array.from({length:15},(_,i)=>{
      const y=i*.19
      const x=Math.sin(i*4)*.215
      return <mesh key={i} position={[x,y,.45]} rotation={[0,0,x*5]}><boxGeometry args={[.06,.38,.05]}/><meshBasicMaterial color={i%2?'#9af9ff':'#fff'} transparent opacity={Math.max(0,1-age/.72)}/></mesh>
    })}
    <pointLight color="#6afcff" intensity={Math.max(0,1-age/.72)*37} position={[0,1.6,1]}/>
  </group>
}
function Ring({game,roof=false,story=false,clock=0}: {game:Game,roof?:boolean,story?:boolean,clock?:number}) {
  const ropes=useRef<T.Group>(null)
  const seats=useRef<T.Group>(null)
  useFrame(({clock:clock3d})=>{if(!story&&ropes.current) ropes.current.scale.y=1+Math.sin(clock3d.elapsedTime*26)*Math.min(.1,Math.max(0,game.shakeUntil-game.elapsed)*.28)})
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
    const roof=game.mode==='roof'
    const x=story ? Math.sin(storyTime*.55)*2.2 : roof ? tracking+2.35 : tracking
    const y=story ? (storyTime<3.3 ? 2.45 : 4.6) : cut ? 2.55 : 3.25
    const widthFactor=camera instanceof T.PerspectiveCamera ? Math.max(1,1.3/camera.aspect) : 1
    const z=(story ? (storyTime<3.3 ? 5.1 : 10.4) : cut ? 5.5 : 5.5+Math.min(1.7,spread*.27))*widthFactor
    const shake=game.shakeUntil>game.elapsed ? Math.sin(clock.elapsedTime*86)*.14 : 0
    camera.position.lerp(new T.Vector3(x+shake,y+shake*.5,z),1-Math.exp(-dt*6))
    camera.lookAt(tracking,story?.61:1.27,0)
    if(!story) camera.rotateZ(shake*.17)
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
    const fall=game.mode==='roof'&&game.cutUntil>0&&game.nextRound>=0&&game.nextRound!==seat ? Math.max(0,1.65-(game.cutUntil-game.elapsed)) : 0
    const target=new T.Vector3(p.x+Math.sign(p.x||1)*fall*1.7,p.y+jump+fall*(2.8-fall*3.1),p.z+Math.sign(p.z||1)*fall*1.16)
    const scale=game.cutUntil ? .22 : 1
    const elapsed=game.elapsed-p.specialAt
    if(p.fighter===0 && elapsed<.9) target.y+=Math.sin(Math.max(0,elapsed)/.9*Math.PI)*.73
    const size=p.fighter===0&&elapsed<.95?1.4:1
    ref.current.scale.lerp(new T.Vector3(size,size,size),1-Math.exp(-dt*16))
    ref.current.position.lerp(target,1-Math.exp(-dt*19*scale))
    ref.current.rotation.y=Math.atan2(opponent.x-p.x,opponent.z-p.z)*.79
    ref.current.rotation.z=fall*1.5
  })
  const f=fighters[p.fighter]
  return <group ref={ref} position={[p.x,0,p.z]} visible={game.mode!=='story' || game.stageTime>5.85}>
    <SceneBoundary key={f.id} fallback={<Fallback fighter={f} move={p.move}/>}><Avatar fighter={f} move={p.move} game={game} seat={seat}/></SceneBoundary>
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
function ContactShade({x,z,height}:{x:number,z:number,height:number}){
  return <mesh position={[x,.008,z]} rotation={[-Math.PI/2,0,0]} scale={1+height*.35}>
    <planeGeometry args={[1.85,1.26]}/>
    <shaderMaterial transparent depthWrite={false} uniforms={{shadow:{value:.63/(1+height*1.5)}}}
      vertexShader="varying vec2 p; void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}"
      fragmentShader="varying vec2 p;uniform float shadow;void main(){float a=1.0-smoothstep(0.08,0.5,length(p-0.5));gl_FragColor=vec4(0.03,0.012,0.048,a*shadow);}"/>
  </mesh>
}
export function ArenaScene({game}:{game:Game}) {
  const flash=game.mode==='story' && game.stageTime>3.22 && game.stageTime<3.65
  const roof=game.mode==='roof'
  return <Scene camera={[0,4.6,10.7]} fallback={<ArenaFallback game={game}/>}>
    <color attach="background" args={['#0e0a16']}/><fog attach="fog" args={['#1a1022',9,29]}/>
    <ambientLight intensity={flash ? 5 : 1.06}/><directionalLight intensity={2.6} color="#ffe6d9" position={[2,7,5]}/>
    <pointLight intensity={46} color="#ff1744" position={[-4,3,-1.6]}/><pointLight intensity={47} color="#00dce8" position={[4,3,-1.6]}/>
    <MovingBusSurround game={game}/>
    <ArenaCamera game={game}/>
    <Ring key={game.mode} game={game} roof={roof} story={game.mode==='story'} clock={game.stageTime}/>
    {game.players.map((p,i)=><ContactShade key={i} x={p.x} z={p.z} height={p.y}/>)}
    <Combatant seat={0} game={game}/><Combatant seat={1} game={game}/><FootworkDust game={game}/><ImpactSparks game={game}/>
    {game.players.map((p,i)=>game.elapsed-p.specialAt<1.45 && <SignatureEffect key={i+':'+p.specialAt} fighter={fighters[p.fighter]} age={game.elapsed-p.specialAt} at={[p.x,0,p.z]} direction={i===0?1:-1}/>)}
    {roof&&Math.abs(game.clash)>1&&<mesh position={[(game.players[0].x+game.players[1].x)/2,1.44,(game.players[0].z+game.players[1].z)/2]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.045,.12,1.38,10]}/><meshBasicMaterial color={game.clash>0?'#ff1744':'#00f5ff'}/></mesh>}
    {game.hazards.map((h,i)=><group key={i} position={[h.x,0,h.z]}>
      {h.name==='inder' ? [-1,0,1].map(i=><mesh key={i} position={[i*.07,.115,i*.095]} rotation={[.54,0,i*.82]}><torusGeometry args={[.19,.048,7,11,1.8]}/><meshStandardMaterial color="#ffde46" emissive="#f8ad16" emissiveIntensity={.43}/></mesh>) :
      h.name==='rudra' ? <mesh position={[0,.75,0]} rotation={[0,game.elapsed*14,game.elapsed*17]}><torusGeometry args={[.38,.09,8,22]}/><meshStandardMaterial color="#422f50" emissive="#bc70ff" emissiveIntensity={.65}/></mesh> :
      <mesh position={[0,h.velocity?.77:.035,0]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[h.velocity?.26:.52,24]}/><meshBasicMaterial color={h.color} transparent opacity={.76}/></mesh>}
    </group>)}
    {!economical() && <EffectComposer multisampling={0}><Bloom intensity={.32} luminanceThreshold={.79} mipmapBlur/><Vignette darkness={.38} offset={.19}/></EffectComposer>}
  </Scene>
}

function MovingBusSurround({game}:{game:Game}) {
  const outside=useRef<T.Group>(null)
  const ring=game.mode!=='roof'
  const crowd=fighters.filter((_,index)=>game.players.every(p=>p.fighter!==index))
  useFrame(({clock})=>{if(outside.current) outside.current.position.x=(clock.elapsedTime*(ring?14:36))%8})
  return <>
    <group ref={outside}>{Array.from({length:22},(_,i)=><Neon key={i} at={[-20+(i%11)*4,ring?.7+(i%3)*.72:-.6+(i%3)*.8,i<11?-5:5]} size={[ring?2.2:3.4,.052,.08]} color={i%3===0?'#ff783d':'#48caff'}/>)}</group>
    {ring && <>
      <Box at={[0,3.92,-2.86]} size={[10,.18,.43]} color="#372136"/>
      <Box at={[0,.43,-2.86]} size={[10,.88,.12]} color="#36283a"/>
      {Array.from({length:9},(_,i)=><group key={i}>
        <Box at={[-4.8+i*1.2,2.45,-2.89]} size={[.087,2.82,.16]} color="#393242"/>
        <Neon at={[-4.8+i*1.2,3.78,-2.79]} size={[.8,.049,.09]} color={i%2?'#ff465e':'#54ddfc'}/>
      </group>)}
      {game.mode==='ring' && crowd.map((fighter,i)=><WindowFan fighter={fighter} key={fighter.id} index={i}/>)}
    </>}
  </>
}
function WindowFan({fighter,index}:{fighter:Fighter,index:number}) {
  const fan=useRef<T.Group>(null)
  useFrame(({clock})=>{if(fan.current){fan.current.position.y=.09+Math.abs(Math.sin(clock.elapsedTime*3.1+index))*.19;fan.current.rotation.z=Math.sin(clock.elapsedTime*3.1+index)*.1}})
  return <group ref={fan} position={[-4.17+index*1.19,.09,-2.72]} scale={.68}><Avatar fighter={fighter} move={index%2?'attack':'idle'}/></group>
}
function TrafficRoof({color,bus=false,truck=false}:{color:string,bus?:boolean,truck?:boolean}) {
  if(bus) return <group scale={[.65,.73,.77]} position={[0,-1.945,0]}><Bus/></group>
  const low=truck?-.95:-.7
  return <group>
    <Box at={[0,-.43,0]} size={[1.65,.71,4.55]} color={color}/>
    <Box at={[0,-.068,-.27]} size={[1.5,.11,truck?3.43:2.46]} color={truck?'#525164':'#3a465b'}/>
    <Box at={[0,low,0]} size={[1.64,.21,4.44]} color="#181621"/>
    {[-1,1].map(side=><group key={side}>
      <Box at={[side*.793,-.39,-.33]} size={[.105,.28,truck?2.84:1.86]} color={truck?'#696073':'#181c2a'}/>
      <Neon at={[side*.59,-.49,-2.285]} size={[.29,.108,.045]} color="#ff2349"/>
      <Neon at={[side*.57,-.48,2.287]} size={[.32,.09,.05]} color="#ffedaf"/>
      {[-1.37,1.38].map(z=><mesh key={z} position={[side*.799,low,z]} rotation={[0,0,Math.PI/2]}>
        <cylinderGeometry args={[.285,.285,.19,16]}/><meshStandardMaterial color="#12121a" roughness={.9}/>
      </mesh>)}
    </group>)}
    <Box at={[0,-.285,truck?1.72:1.26]} size={[1.36,.2,.18]} color="#171e30"/>
    <Box at={[0,-.63,-2.29]} size={[.31,.105,.05]} color="#ddd2b4"/>
    {truck&&[-1,1].map(side=><Box key={side} at={[side*.62,.008,-.22]} size={[.035,.05,3.42]} color="#907f94"/>)}
  </group>
}
export function SprintScene({game}:{game:Game}) {
  return <Scene className="sprint-scene" camera={[0,4.3,8.8]} fov={45} fallback={<div className="sprint-fallback">{game.players.map((p,i)=><Portrait key={i} id={fighters[p.fighter].id} className="sprint-runner-fallback"/>)}</div>}>
    <color attach="background" args={['#181020']}/><fog attach="fog" args={['#181020',12,44]}/>
    <ambientLight intensity={1.25}/><directionalLight position={[0,6,5]} intensity={2.55} color="#ffdaaa"/>
    <pointLight color="#ff1744" intensity={41} position={[-5,3,-2]}/><pointLight color="#00f5ff" intensity={41} position={[5,3,-2]}/>
    <SprintCamera/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-1.1,-13]}><planeGeometry args={[25,60]}/><PavedSurface/></mesh>
    {Array.from({length:14},(_,i)=><group key={i} position={[(i%2?1:-1)*9.25,-.93,3-Math.floor(i/2)*5]}>
      <Box at={[0,1.4,0]} size={[.105,2.8,.1]} color="#2e2c4b"/>
      <Neon at={[0,2.8,0]} size={[.67,.065,.28]} color={i%2?'#ff477f':'#72a9ff'}/>
    </group>)}
    <group position={[0,-2.15,-9]} scale={[.67,.67,.85]}><Bus/></group>
    {game.sprinters.map((runner,i)=><SprintLane key={i} game={game} index={i}/>)}
  </Scene>
}
function SprintCamera(){
  const camera=useThree(state=>state.camera)
  const width=useThree(state=>state.size.width)
  const height=useThree(state=>state.size.height)
  useEffect(()=>{
    camera.position.set(0,4.3,8.8*Math.max(1,1.25*height/Math.max(1,width)))
    camera.lookAt(0,.8,-2.25)
  },[camera,width,height])
  return null
}
function SprintLane({game,index}:{game:Game,index:number}) {
  const runner=game.sprinters[index]
  const player=game.players[index]
  const fighter=fighters[player.fighter]
  const start=Math.max(0,Math.floor((runner.distance-22)/16))
  const move=runner.trip>game.stageTime?'hit':runner.roll>game.stageTime?'runtoroll':'run'
  const x=(index===0?-1:1)*3.35
  return <group position={[x,0,0]}>
    {[-1,0,1].map(lane=><group key={lane} position={[lane*laneWidth,0,0]}>
      <TrafficRoof color={index===0?'#a72541':'#165775'} bus={lane===0}/>
      {Array.from({length:4},(_,i)=><group key={i} position={[0,0,-6-i*6+(runner.distance*.36)%6]}><TrafficRoof color={i%2?'#7e4151':'#425065'} truck={i%2===0}/></group>)}
    </group>)}
    {Array.from({length:5},(_,i)=>{
      const prop=sprintProp(start+i)
      if(prop.distance<=runner.distance) return null
      const at:Vec=[prop.lane*laneWidth,.37,-(prop.distance-runner.distance)*.36]
      return prop.type==='barrier'?<Box key={i} at={at} size={[1.3,.65,.23]} color="#ff3b41"/>:prop.type==='nitro'?<Neon key={i} at={[at[0],.08,at[2]]} size={[1.32,.08,1.1]} color="#00f5ff"/>:
        <mesh key={i} position={at} rotation={[Math.PI/2,game.stageTime*7,0]}><cylinderGeometry args={[.25,.25,.08,18]}/><meshStandardMaterial color="#ffcc00" emissive="#ed9b05" emissiveIntensity={1.3} metalness={.55}/></mesh>
    })}
    <group position={[runner.x,.07,0]} rotation={[0,Math.PI+runner.facing*.18,-runner.facing*.13]}><Avatar fighter={fighter} move={move}/></group>
    {runner.shot>game.stageTime && <SignatureEffect fighter={fighter} age={.72-runner.shot+game.stageTime} direction={index===0?1:-1} at={[runner.x,0,0]}/>}
    {Array.from({length:10},(_,i)=><Neon key={i} at={[(i%2?1:-1)*3.05,-.3+(i%4)*.28,1-((i*2.8+runner.distance*.9)%30)]} size={[.04,.038,runner.boost>game.stageTime?2:1.08]} color={i%2?'#ff5218':'#91eeff'}/>)}
  </group>
}

export function DepotScene({pair,champion=false}:{pair:Fighter[],champion?:boolean}){
  return <Scene className="depot-scene" camera={[0,1.7,6]} fallback={<div className="versus-backup">{pair.map((fighter,i)=><Portrait key={i} id={fighter.id}/>)}</div>}>
    <color attach="background" args={['#0e111a']}/><fog attach="fog" args={['#10121c',7,22]}/>
    <ambientLight intensity={.9}/><directionalLight position={[2,6,5]} intensity={2.8} color="#ffe0a9"/>
    <pointLight position={[-4,2,0]} color="#ff204f" intensity={52}/><pointLight position={[4,2,0]} color="#00dfff" intensity={52}/>
    <Box at={[0,-.45,-3]} size={[22,.4,24]} color="#222834"/>
    <group position={[0,-1.8,-6]}><Bus/></group>
    {Array.from({length:7},(_,i)=><group key={i} position={[(i-3)*2.5,0,-7]}>
      <Box at={[0,2.4,0]} size={[.15,5,.22]} color="#354052"/>
      <Neon at={[0,4.75,.12]} size={[2.2,.09,.13]} color={i%2?'#ff275b':'#58d4ff'}/>
      <mesh position={[0,2.3,.14]}><coneGeometry args={[1.6,4.7,18,1,true]}/><meshBasicMaterial color={i%2?'#ff275b':'#58d4ff'} transparent opacity={.048} depthWrite={false} side={T.DoubleSide}/></mesh>
    </group>)}
    <DepotCamera single={pair.length===1}/>
    {pair.map((fighter,i)=><Turntable key={i+fighter.id} fighter={fighter} x={pair.length===1?0:(i===0?-1:1)*1.6} color={i?'#00e6ff':'#ff3659'} champion={champion}/>)}
    <DepotParticles champion={champion}/>
  </Scene>
}
function DepotCamera({single}:{single:boolean}){
  useFrame(({camera,pointer,size},dt)=>{
    const zoom=Math.max(1,1.2*size.height/Math.max(1,size.width))
    camera.position.lerp(new T.Vector3(pointer.x*.6,1.68+pointer.y*.27,(single?5.35:6.3)*zoom),Math.min(1,dt*3))
    camera.lookAt(0,1.38,0)
  })
  return null
}
function Turntable({fighter,x,color,champion}:{fighter:Fighter,x:number,color:string,champion:boolean}){
  const platform=useRef<T.Group>(null)
  const actor=useRef<T.Group>(null)
  const ring=useRef<T.Mesh>(null)
  const elapsed=useRef(0)
  const [move,setMove]=useState<Move>(champion?'special':'runtoroll')
  useEffect(()=>{
    if(champion) return
    const timer=setTimeout(()=>setMove('idle'),620)
    return ()=>clearTimeout(timer)
  },[champion])
  useFrame((_,dt)=>{
    elapsed.current+=Math.min(dt,.06)
    if(platform.current) platform.current.rotation.y+=dt*.19
    if(actor.current){
      actor.current.position.y=.02+Math.max(0,1-elapsed.current*2)**2*1.65
      actor.current.rotation.y=Math.sin(elapsed.current*.65)*.25
    }
    if(ring.current){
      ring.current.visible=elapsed.current>=.28&&elapsed.current<.79
      ring.current.scale.setScalar(Math.max(.03,(elapsed.current-.25)*3.1))
    }
  })
  return <group position={[x,0,0]}>
    <group ref={platform}><mesh position={[0,-.13,0]}><cylinderGeometry args={[1.22,1.3,.24,32]}/><meshStandardMaterial color="#40495a" metalness={.83} roughness={.33}/></mesh>
    {Array.from({length:12},(_,i)=><Neon key={i} at={[Math.cos(i*Math.PI/6)*1.13,-.005,Math.sin(i*Math.PI/6)*1.13]} size={[.12,.035,.12]} color={color}/>)}</group>
    <mesh ref={ring} rotation={[-Math.PI/2,0,0]} position={[0,.015,0]}><ringGeometry args={[.91,1,40]}/><meshBasicMaterial color={color} transparent opacity={.55} depthWrite={false}/></mesh>
    <group ref={actor}><Avatar fighter={fighter} move={move}/></group>
  </group>
}
function DepotParticles({champion}:{champion:boolean}){
  const data=useMemo(()=>new Float32Array(Array.from({length:240},(_,i)=>Math.sin(i*32.1)*4)),[])
  const ref=useRef<T.Points>(null)
  useFrame(({clock})=>{
    const position=ref.current?.geometry.attributes.position
    if(!position) return
    for(let i=0;i<position.count;i++) position.setXYZ(i,Math.sin(i*4.1)*(champion?4:8),((i*.137+clock.elapsedTime*(champion?-1.7:.43))%5+5)%5,-2+Math.cos(i*3)*4)
    position.needsUpdate=true
  })
  return <points ref={ref}><bufferGeometry><bufferAttribute attach="attributes-position" args={[data,3]}/></bufferGeometry><pointsMaterial color={champion?'#ffd652':'#ff8361'} size={champion?.07:.036} transparent opacity={.76}/></points>
}

const zoneNames=['MOVING BUS RING','RAJPURA EXPRESSWAY','BLOCK-A LIGHTNING ARENA','BUS ROOF · 130 KM/H']
export function DropScene({stage,time}:{stage:number,time:number}){
  const index=Math.min(3,stage)
  return <>
    <Scene className="drop-scene" camera={[0,6.1,7.3]}>
      <color attach="background" args={['#0b1325']}/><ambientLight intensity={1.5}/>
      <directionalLight position={[0,7,2]} color="#77dcff" intensity={2.4}/>
      <DropMap index={index} time={time}/>
    </Scene>
    <div className="drop-label"><small>CHITKARA ROUTE 31 / ZONE 0{index+1}</small><strong>{zoneNames[index]}</strong></div>
  </>
}
function DropMap({index,time}:{index:number,time:number}){
  const pin=new T.Vector3(-3.4+index*2.25,.18,Math.sin(index*1.25)*1.23)
  const bus=new T.Vector3(-4.6,.18,1.4).lerp(pin,Math.min(1,time/1.72))
  useFrame(({camera})=>camera.lookAt(0,.1,0))
  return <>
    <gridHelper args={[20,32,'#44aab8','#234359']}/>
    {['CHANDIGARH','KHARAR','RAJPURA','CHITKARA'].map((name,i)=><group key={name} position={[-3.4+i*2.25,.18,Math.sin(i*1.25)*1.23]}>
      <Neon at={[0,.35,0]} size={[.09,.7,.09]} color={index===i?'#ffd659':'#56dcff'}/>
      <Suspense fallback={null}><Text font={busFont} position={[0,1,.07]} fontSize={.21} color="#d2faff">{name}</Text></Suspense>
    </group>)}
    <group position={bus.toArray()} rotation={[0,Math.PI/2,0]} scale={.16}><Bus/></group>
    {time>1.7 && <mesh position={pin.toArray()} rotation={[-Math.PI/2,0,0]} scale={(time-1.6)*2}><ringGeometry args={[.83,1,32]}/><meshBasicMaterial color="#ffdf7d" side={T.DoubleSide}/></mesh>}
  </>
}
