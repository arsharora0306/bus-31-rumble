import { Component, useRef, type ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as T from 'three'
import { fighters } from '../assets'
import { Avatar } from './FighterModel'
import type { Seat } from '../engine/combat'
class Boundary extends Component<{fallback:ReactNode,children:ReactNode},{error:boolean}>{
  state={error:false}
  static getDerivedStateFromError(){return {error:true}}
  render(){return this.state.error?this.props.fallback:this.props.children}
}
function Entrance({seat,index,locked,kick,url,versus}:{seat:Seat,index:number,locked:boolean,kick:number,url?:string,versus:boolean}){
  const root=useRef<T.Group>(null), sparks=useRef<T.Group>(null), age=useRef(1), stamp=useRef(-1)
  const side=seat===0?-1:1
  useFrame((_,dt)=>{
    if(stamp.current!==kick){stamp.current=kick;age.current=0}
    age.current+=dt
    if(!root.current||!sparks.current) return
    const progress=Math.min(1,age.current/.46)
    root.current.position.set(side*(versus?1.26:1.56)+(1-progress)*side*.42,0,versus?.68:progress*.32)
    root.current.rotation.y=versus?-side*1.2:-side*(.3+Math.sin(progress*Math.PI)*.21)
    sparks.current.visible=age.current<.69
    sparks.current.position.set(side*1.45,.15+age.current*2.4,.27)
    sparks.current.scale.setScalar(.16+age.current*2.5)
  })
  return <>
    <group ref={root} position={[side*1.6,0,0]}><Avatar fighter={fighters[index]} seat={seat} url={url} pose={locked||versus||kick>0}/></group>
    <group ref={sparks}>{Array.from({length:17},(_,i)=><mesh key={i} position={[Math.sin(i*6.1)*.64,(i%5)*.23,Math.cos(i*6.1)*.29]} rotation={[0,0,Math.sin(i*4)*1.25]}>
      <boxGeometry args={[.027,.18+(i%4)*.06,.029]}/><meshBasicMaterial color={i%3?'#f6ac57':'#fff5ce'} toneMapped={false}/>
    </mesh>)}</group>
  </>
}
function StageCamera({versus,kick}:{versus:boolean,kick:number}){
  const age=useRef(2), stamp=useRef(-1)
  useFrame(({camera},dt)=>{
    if(stamp.current!==kick){stamp.current=kick;age.current=0}
    age.current+=dt
    const scale=camera instanceof T.PerspectiveCamera?Math.max(1,.91/camera.aspect):1
    const zoom=(versus?5.65:7.55)*scale-Math.sin(Math.min(1,age.current/.64)*Math.PI)*.43
    camera.position.z=T.MathUtils.lerp(camera.position.z,zoom,1-Math.exp(-dt*6))
    camera.position.y=versus?2.05:2.35
    camera.lookAt(0,versus?1.74:1.38,0)
  })
  return null
}
export default function SelectScene({pair,locked,kicks,uploads,versus=false}:{pair:[number,number],locked:[boolean,boolean],kicks:[number,number],uploads:[string|undefined,string|undefined],versus?:boolean}){
  const fallback=<div className="select-backup">{pair.map((index,i)=><img key={i} alt={fighters[index].name} src={'/images/fighters/'+fighters[index].id+'.jpeg'}/>)}</div>
  return <div className="select-stage" aria-label={versus?'Fighter face-off':'3D fighter stage'}><Boundary fallback={fallback}>
    {typeof WebGL2RenderingContext==='undefined'?fallback:<Canvas fallback={fallback} camera={{fov:39,position:[0,2.4,8.5]}} dpr={[.8,1.25]} gl={{toneMapping:T.ACESFilmicToneMapping,antialias:false}}>
      <StageCamera versus={versus} kick={kicks[0]+kicks[1]}/>
      <color attach="background" args={['#b8bdc3']}/><fog attach="fog" args={['#b8bdc3',18,35]}/>
      <hemisphereLight args={['#F8FAFC','#475569',1.35]}/><ambientLight intensity={.6}/><pointLight position={[0,2.2,3]} color="#fff0d7" intensity={12} distance={8}/><pointLight position={[0,3,-2]} color="#9eb9e4" intensity={16} distance={7}/><directionalLight position={[0,5,3]} intensity={2.9} color="#ffeece"/>
      <spotLight position={[-2.3,5,1]} intensity={66} penumbra={.65} angle={.52} color="#ffc478"/>
      <spotLight position={[2.3,5,1]} intensity={58} penumbra={.65} angle={.52} color="#ff7970"/>
      <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.01,0]}><planeGeometry args={[20,12]}/><meshStandardMaterial color="#241f22" metalness={.59} roughness={.37}/></mesh>
      {([-1,1] as const).map(side=><mesh key={side} position={[side*1.55,.009,.26]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.67,.72,45]}/><meshBasicMaterial color={side<0?'#e4b875':'#a94340'}/></mesh>)}
      {([0,1] as const).map(seat=><Entrance key={seat} seat={seat} index={pair[seat]} locked={locked[seat]} kick={kicks[seat]} url={uploads[seat]} versus={versus}/>)}
    </Canvas>}
  </Boundary></div>
}
