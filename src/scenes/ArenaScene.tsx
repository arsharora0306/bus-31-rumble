import damageFont from '@fontsource/anton/files/anton-latin-400-normal.woff?url'
import { cameraMarkers, cameraNames, useCameraMode } from '../engine/camera'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { strikes } from '../engine/frameData'
import { QualitySampler, useQuality } from '../engine/quality'
import { telemetry } from '../engine/telemetry'
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { Text } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import { fighters } from '../assets'
import { Avatar, Box } from './FighterModel'
import type { Game, Seat, Spark } from '../engine/combat'

class SceneBoundary extends Component<{children:ReactNode,fallback:ReactNode},{failed:boolean}> {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?this.props.fallback:this.props.children}
}
function Camera({game}:{game:Game}) {
  const center=useRef(0)
  const index=useCameraMode(s=>s.index)
  const reduced=useMemo(()=>matchMedia('(prefers-reduced-motion: reduce)').matches,[])
  useFrame(({camera,clock},dt)=>{
    if(!(camera instanceof T.PerspectiveCamera)) return
    const [a,b]=game.players
    const portrait=camera.aspect<.85
    center.current=T.MathUtils.lerp(center.current,(a.x+b.x)/2,1-Math.exp(-dt*8))
    const cinematic=!reduced&&(game.cinematicUntil>game.elapsed||game.finishUntil>game.elapsed)
    const fast=a.dashUntil>game.clock||b.dashUntil>game.clock
    const width=Math.max(portrait?3.65:4.65,Math.abs(a.x-b.x)+2.32)+(fast?.75:0)-(cinematic?.55:0)
    const framing=width/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2))*Math.min(camera.aspect,1.35))+1.5
    const marker=cameraMarkers[cameraNames[index]]
    const z=Math.max(marker[2],framing)
    camera.position.z=T.MathUtils.lerp(camera.position.z,z,1-Math.exp(-dt*9))
    const shake=reduced?0:Math.max(0,game.shakeUntil-game.elapsed)
    const orbit=cinematic?Math.sin(clock.elapsedTime*2.3)*1.1:0
    camera.position.x=T.MathUtils.lerp(camera.position.x,center.current+marker[0]+orbit,1-Math.exp(-dt*8))+Math.sin(clock.elapsedTime*108)*shake*.18
    camera.position.y=T.MathUtils.lerp(camera.position.y,cinematic?3.3:marker[1],1-Math.exp(-dt*8))
    camera.lookAt(center.current,portrait?2.4:1.95,0)
  })
  return null
}

function Combatant({game,seat,url}:{game:Game,seat:Seat,url?:string}) {
  const body=useRef<T.Group>(null)
  const avatar=useRef<T.Group>(null)
  const shadow=useRef<T.Mesh>(null)
  const trail=useRef<T.Group>(null)
  const aura=useRef<T.Group>(null)
  const p=game.players[seat]
  const fighter=fighters[p.fighter]
  useFrame((_,dt)=>{
    const current=game.players[seat]
    if(!body.current || !avatar.current || !shadow.current) return
    shadow.current.position.set(current.x,.012,current.z)
    if(game.impactUntil>game.elapsed) return
    body.current.position.set(current.x,current.y,current.z)
    if(aura.current){
      aura.current.visible=game.rageSeat===seat&&game.cinematicUntil>game.elapsed
      aura.current.rotation.y+=dt*4.5
    }
    const spin=current.swing?.kind==='spin'?Math.min(1,(game.clock-current.swing.started)/.28)*Math.PI*2:0
    const rival=game.players[1-seat]
    const facing=Math.atan2(rival.x-current.x,rival.z-current.z)
    const target=facing+current.facing*spin
    const delta=Math.atan2(Math.sin(target-avatar.current.rotation.y),Math.cos(target-avatar.current.rotation.y))
    avatar.current.rotation.y+=delta*(1-Math.exp(-dt*24))
    if(trail.current){
      trail.current.visible=current.dashUntil>game.clock
      trail.current.position.set(current.x,current.y,current.z)
      trail.current.rotation.y=current.dashDir<0?Math.PI:0
    }
    avatar.current.rotation.z=T.MathUtils.lerp(avatar.current.rotation.z,current.move==='down'?-current.facing*1.26:current.stance==='launch'?-current.facing*.23:0,1-Math.exp(-dt*20))
    avatar.current.position.y=T.MathUtils.lerp(avatar.current.position.y,current.move==='down'?.22:0,1-Math.exp(-dt*20))
    avatar.current.scale.y=T.MathUtils.lerp(avatar.current.scale.y,current.crouch?.69:current.blocked?.89:1,1-Math.exp(-dt*18))
  })
  return <>
    <group ref={trail} visible={false}>{[1,2,3].map(n=><mesh key={n} position={[-n*.26,1.24,0]} rotation={[0,0,-.25]}>
      <capsuleGeometry args={[.25,1.3,5,8]}/><meshBasicMaterial color={fighter.color} transparent opacity={.18/n} depthWrite={false}/>
    </mesh>)}</group>
    <mesh ref={shadow} rotation={[-Math.PI/2,0,0]} scale={[1,.58,1]}>
      <planeGeometry args={[1.6,1.6]}/><shaderMaterial transparent depthWrite={false}
        vertexShader="varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}"
        fragmentShader="varying vec2 v;void main(){float a=1.0-smoothstep(.04,.5,length(v-.5));gl_FragColor=vec4(.035,.027,.02,a*.38);}"/>
    </mesh>
    <group ref={body} position={[p.x,p.y,p.z]}>
      <group ref={aura} visible={false}>{[0,1,2].map(index=><mesh key={index} position={[0,.31+index*.38,0]} rotation={[Math.PI/2,.3*index,0]}>
        <torusGeometry args={[.59+index*.08,.017,6,35,Math.PI*1.55]}/><meshBasicMaterial color={seat===0?[2.1,1.15,.32]:[1.9,.35,.23]} toneMapped={false} transparent opacity={.67}/>
      </mesh>)}</group>
      <group ref={avatar}>
      <SceneBoundary fallback={null}>
        <Avatar fighter={fighter} game={game} seat={seat} url={url}/>
      </SceneBoundary>
    </group></group>
  </>
}

function Effects({sparks,elapsed}:{sparks:Spark[],elapsed:number}) {
  return <>{sparks.map(s=>{
    const t=Math.max(0,elapsed-s.at), alpha=Math.max(0,1-t/.48)
    const power=['burst','wave','launch','rage','spin','core','ko'].includes(s.kind)
    const shift=s.kind==='wave'?t*s.facing*5.4:0
    const rise=s.kind==='launch'?t*3.3:0
    return <group key={s.id} position={[s.x+shift,s.y+rise,s.z]}>
      {power&&<mesh rotation={s.kind==='burst'?[-Math.PI/2,0,0]:[0,0,0]} scale={.45+t*4}>
        <ringGeometry args={[.75,1,36]}/><meshBasicMaterial color={s.color} toneMapped={false} transparent opacity={alpha*.7} side={T.DoubleSide} depthWrite={false}/>
      </mesh>}
      {!!s.damage&&<Text font={damageFont} position={[0,.4+t*1.1,0]} fontSize={.3} color="#CCFF00" outlineColor="#111111" outlineWidth={.014} fillOpacity={alpha} anchorX="center">{'−'+s.damage}</Text>}
      {Array.from({length:s.kind==='light'||s.kind==='guard'?7:15},(_,i)=>{
        const angle=i*2.399, distance=.04+t*(2.8+i%4)
        return <mesh key={i} position={[Math.cos(angle)*distance,Math.sin(angle)*distance-t*t*2,(i%3-1)*distance*.55]} rotation={[0,0,angle]} scale={alpha}>
          <boxGeometry args={[i%3?.25:.15,.029,.025]}/><meshBasicMaterial color={i%3?s.color:'#fff6ce'} toneMapped={false} transparent opacity={alpha} depthWrite={false}/>
        </mesh>
      })}
    </group>
  })}</>
}

function RenderMetrics(){
  const sampler=useRef(new QualitySampler())
  useFrame(({gl},dt)=>{
    sampler.current.observe(dt)
    telemetry.frameMs=telemetry.frameMs?telemetry.frameMs*.94+dt*1000*.06:dt*1000
    telemetry.fps=1000/Math.max(.01,telemetry.frameMs)
    telemetry.drawCalls=gl.info.render.calls
    telemetry.triangles=gl.info.render.triangles
    telemetry.textures=gl.info.memory.textures
    if(telemetry.inputAt){
      telemetry.inputToFrameMs=performance.now()-telemetry.inputAt
      telemetry.inputAt=0
    }
  })
  return null
}
function TrainingRanges({game}:{game:Game}){
  const groups=useRef<(T.Group|null)[]>([])
  const attacks=useRef<(T.Mesh|null)[]>([])
  useFrame(()=>{
    game.players.forEach((p,seat)=>{
      const group=groups.current[seat],box=attacks.current[seat]
      if(!group||!box)return
      group.visible=game.mode==='training'&&game.showRanges
      group.position.set(p.x,p.y,p.z)
      const swing=p.swing
      box.visible=!!swing
      if(swing){
        const data=strikes[swing.kind]
        box.position.set(p.facing*data.reach*.5,1,0)
        box.scale.set(data.reach,1.9,data.depth*2)
      }
    })
  })
  return <>{([0,1] as const).map(seat=><group key={seat} ref={node=>{groups.current[seat]=node}}>
    <mesh position={[0,1,0]}><boxGeometry args={[.64,1.9,.8]}/><meshBasicMaterial color="#76d9bd" wireframe depthTest={false}/></mesh>
    <mesh ref={node=>{attacks.current[seat]=node}}><boxGeometry/><meshBasicMaterial color="#ffba69" wireframe depthTest={false}/></mesh>
  </group>)}</>
}
function StadiumArena(){
  const [model,setModel]=useState<T.Group>()
  useEffect(()=>{
    let disposed=false
    let owned:T.Group|undefined
    const abort=new AbortController()
    void fetch('/models/arena/stadium.glb',{signal:abort.signal}).then(async response=>{
      if(!response.ok)return
      const gltf=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'/models/arena/')
      const release=()=>gltf.scene.traverse(node=>{
        if(node instanceof T.Mesh){node.geometry.dispose();for(const material of Array.isArray(node.material)?node.material:[node.material]){
          if(material instanceof T.MeshStandardMaterial)material.map?.dispose()
          material.dispose()
        }}
      })
      if(disposed){release();return}
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=512
      const context=canvas.getContext('2d')!
      context.fillStyle='#ffffff';context.fillRect(0,0,512,512)
      context.strokeStyle='#737c8910';context.lineWidth=.5
      for(let i=0;i<512;i+=3){
        context.beginPath();context.moveTo(i,0);context.lineTo(i,512);context.stroke()
        context.beginPath();context.moveTo(0,i);context.lineTo(512,i);context.stroke()
      }
      context.strokeStyle='#4c53611b';context.lineWidth=1.3
      for(let i=0;i<30;i++){
        const x=(i*137)%512,y=(i*97)%512
        context.beginPath();context.arc(x,y,9+i%16,i*.3,i*.3+.6);context.stroke()
      }
      const weave=new T.CanvasTexture(canvas)
      weave.colorSpace=T.SRGBColorSpace;weave.anisotropy=8
      gltf.scene.traverse(node=>{
        if(node instanceof T.Mesh&&node.name==='Stadium_blue'&&node.material instanceof T.MeshStandardMaterial){
          node.material.map=weave;node.material.needsUpdate=true
        }
      })
      owned=gltf.scene
      for(const name of cameraNames){
        const marker=gltf.scene.getObjectByName(name)
        if(marker)cameraMarkers[name]=[marker.position.x,marker.position.y,marker.position.z]
      }
      setModel(gltf.scene)
    }).catch(()=>{})
    return ()=>{disposed=true;abort.abort();owned?.traverse(node=>{if(node instanceof T.Mesh){node.geometry.dispose();for(const material of Array.isArray(node.material)?node.material:[node.material]){
          if(material instanceof T.MeshStandardMaterial)material.map?.dispose()
          material.dispose()
        }}})}
  },[])
  return model?<primitive object={model} dispose={null}/>:<group position={[0,1.1,0]}><Stadium/><Ring/></group>
}
function BroadcastAtmosphere(){
  const texture=useMemo(()=>{
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=180
    const context=canvas.getContext('2d')!
    context.fillStyle='#0B0D12';context.fillRect(0,0,512,180)
    context.fillStyle='#CCFF00';context.font='bold 52px sans-serif';context.textAlign='center'
    context.fillText('AA FIGHTERS',256,72)
    context.fillStyle='#F4F3EF';context.font='26px sans-serif';context.fillText('CHAMPIONSHIP',256,125)
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;return map
  },[])
  useEffect(()=>()=>texture.dispose(),[texture])
  return <>
    <mesh position={[0,9,0]}><boxGeometry args={[38,.25,32]}/><meshStandardMaterial color="#0A0D14" roughness={.9}/></mesh>
    <mesh position={[0,5.7,-4.7]}><boxGeometry args={[4,1.5,.42]}/><meshStandardMaterial color="#101216" metalness={.6} roughness={.5}/></mesh>
    <mesh position={[0,5.7,-4.46]}><planeGeometry args={[3.8,1.32]}/><meshBasicMaterial map={texture}/></mesh>
    {[-1,1].map(side=><mesh key={side} position={[side*3.8,4.5,-1.8]}>
      <coneGeometry args={[2,5.8,24,1,true]}/><meshBasicMaterial color="#ffeac3" transparent opacity={.035} depthWrite={false} side={T.DoubleSide} blending={T.AdditiveBlending}/>
    </mesh>)}
  </>
}
function FighterLighting({game}:{game:Game}){
  const rigs=useRef<(T.Group|null)[]>([])
  useFrame(()=>{
    for(let i=0;i<2;i++){
      const rig=rigs.current[i],p=game.players[i]
      if(rig)rig.position.set(p.x,p.y,p.z)
    }
  })
  return <>{([0,1] as const).map(seat=><group key={seat} ref={node=>{rigs.current[seat]=node}}>
    <pointLight position={[-.8,2.8,2]} intensity={5.2} distance={4.4} color="#FFFBEB"/>
    <pointLight position={[.8,2.5,-1]} intensity={6.1} distance={3.5} color="#E0F2FE"/>
    <pointLight position={[0,1.9,2.4]} intensity={3.2} distance={3.5} color="#fff0e0"/>
  </group>)}</>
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
const ringPoints=Array.from({length:8},(_,i)=>new T.Vector3(Math.cos((i+.5)*Math.PI/4)*5.55,0,Math.sin((i+.5)*Math.PI/4)*4))
function Ring(){
  const mat=useMemo(()=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=512
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle='#271f18';ctx.fillRect(0,0,512,512)
    for(let i=0;i<512;i+=4){
      ctx.fillStyle=i%8===0?'#ffffff0b':'#00000035';ctx.fillRect(i,0,1,512);ctx.fillRect(0,i,512,1)
    }
    ctx.strokeStyle='#806037';ctx.lineWidth=3;ctx.strokeRect(15,15,482,482)
    ctx.translate(256,254);ctx.transform(1,0,-.18,1,0,0)
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#c9a366'
    ctx.font='bold 94px sans-serif';ctx.fillText('AA',0,-31)
    ctx.font='bold 42px sans-serif';ctx.fillText('FIGHTERS',0,45)
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace
    return texture
  },[])
  useEffect(()=>()=>mat.dispose(),[mat])
  return <>
    <mesh position={[0,-.2,0]} scale={[1,1,.72]} rotation={[0,Math.PI/8,0]}><cylinderGeometry args={[5.56,5.62,.39,8]}/><meshStandardMaterial color="#161418" metalness={.66} roughness={.27}/></mesh>
    <mesh rotation={[-Math.PI/2,0,Math.PI/8]} position={[0,.005,0]} scale={[1,.72,1]}><circleGeometry args={[5.55,8]}/><meshStandardMaterial map={mat} roughness={.91}/></mesh>
    {ringPoints.map((a,i)=>{
      const b=ringPoints[(i+1)%ringPoints.length], mid=a.clone().add(b).multiplyScalar(.5)
      const len=a.distanceTo(b), angle=Math.atan2(a.z-b.z,b.x-a.x)
      return <group key={i}>
        <Box at={[a.x,.7,a.z]} size={[.16,1.52,.16]} color="#97806c"/>
        {[.48,.84,1.19].map((y,n)=><group key={y}>
          <mesh position={[mid.x,y,mid.z]} rotation={[0,angle,0]}><boxGeometry args={[len,.024,.031]}/><meshStandardMaterial color={n===1?'#7c201e':'#bd8a48'} emissive={n===1?'#b42e24':'#d8a14d'} emissiveIntensity={.38} metalness={.7} roughness={.28}/></mesh>
          <Box at={[a.x,y,a.z]} size={[.27,.17,.22]} color={i<4?'#6c2721':'#745332'}/>
        </group>)}
      </group>
    })}
  </>
}

function Stadium(){
  const crowd=useRef<T.InstancedMesh>(null)
  useEffect(()=>{
    if(!crowd.current) return
    const dummy=new T.Object3D()
    for(let i=0;i<112;i++){
      const row=Math.floor(i/28), col=i%28
      dummy.position.set((col-13.5)*.66, .43+row*.36+Math.sin(i*17)*.13,-5.3-row*.78)
      dummy.scale.set(.85+Math.sin(i*7)*.16,1+Math.sin(i*5)*.21,1)
      dummy.updateMatrix();crowd.current.setMatrixAt(i,dummy.matrix)
      crowd.current.setColorAt(i,new T.Color(['#292529','#3c3030','#272727','#4a3833'][i%4]))
    }
    crowd.current.instanceMatrix.needsUpdate=true
  },[])
  return <>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.405,0]}><planeGeometry args={[48,36]}/><meshStandardMaterial color="#121014" roughness={.97}/></mesh>
    <instancedMesh ref={crowd} args={[undefined,undefined,112]}><capsuleGeometry args={[.23,.32,3,6]}/><meshStandardMaterial color="#d3c4b2" roughness={.96}/></instancedMesh>
    {[-5.2,5.2].map((x,i)=><group key={x}>
      <Box at={[x,6.7,-3.7]} size={[.12,.16,5.3]} color="#766258"/>
      <Box at={[x,6.7,1.35]} size={[3,.17,.16]} color="#766258"/>
      {[0,1,2].map(j=><Box key={j} at={[x+(j-1)*.64,6.51,1.35]} size={[.34,.19,.38]} color="#fee2a6"/>)}
      <spotLight position={[x,6.45,1.2]} angle={.63} penumbra={.7} intensity={88} color={i?'#ffad7d':'#ffe4aa'} decay={2}/>
      <mesh position={[x,3.45,1.2]}><coneGeometry args={[2.3,6,26,1,true]}/><meshBasicMaterial transparent opacity={.049} color={i?'#ffaf79':'#ffdc9c'} blending={T.AdditiveBlending} depthWrite={false} side={T.DoubleSide}/></mesh>
    </group>)}
    {[0,1,2,3].map(row=><Box key={'tier'+row} at={[0,row*.37,-5.6-row*.8]} size={[19,.3,.7]} color="#29252b"/>)}
    {[-1,1].map(side=><group key={'tunnel'+side} position={[side*8,0,-3]}>
      <Box at={[-1.1,1.5,0]} size={[.4,3,3.2]} color="#32313a"/>
      <Box at={[1.1,1.5,0]} size={[.4,3,3.2]} color="#32313a"/>
      <Box at={[0,3,0]} size={[2.6,.35,3.2]} color="#43404a"/>
      <pointLight position={[0,1.7,0]} intensity={16} distance={5} color={side<0?'#e27a54':'#6b8fcb'}/>
    </group>)}
    <Box at={[0,6.72,-3.7]} size={[12,.15,.16]} color="#604f49"/>
  </>
}

function PowerCore({game}:{game:Game}){
  const orb=useRef<T.Group>(null)
  useFrame(({clock})=>{
    if(!orb.current) return
    orb.current.visible=game.core
    orb.current.rotation.y=clock.elapsedTime*2.1
    orb.current.position.y=.68+Math.sin(clock.elapsedTime*4)*.12+Math.max(0,1-(game.elapsed-game.coreAt)/.38)**2*4.4
  })
  return <group ref={orb} visible={false}>
    <mesh><octahedronGeometry args={[.33,0]}/><meshBasicMaterial color={[2.2,1.2,.28]} toneMapped={false}/></mesh>
    <mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[.59,.023,8,35]}/><meshBasicMaterial color="#ffc885" toneMapped={false}/></mesh>
    <pointLight color="#e8a74a" intensity={7} distance={3.5}/>
  </group>
}
export function ArenaScene({game,onReady,uploads}:{game:Game,onReady:()=>void,uploads:[string|undefined,string|undefined]}) {
  const [lost,setLost]=useState(false)
  const tier=useQuality(state=>state.tier)
  const low=useMemo(()=>matchMedia('(pointer: coarse), (prefers-reduced-motion: reduce)').matches,[])
  useEffect(onReady,[onReady])
  const fallback=<div className="arena-fallback">{game.players.map((p,i)=><div className="flat-fighter" key={i} style={{left:50+p.x*8+'%',top:51+p.z*5-p.y*11+'%',transform:`translate(-50%,-50%) rotate(${p.move==='down'?p.facing*-75:p.move==='hit'?p.facing*-13:0}deg)`}}>
    <img src={'/images/fighters/'+fighters[p.fighter].id+'.jpg'} alt={fighters[p.fighter].name}/>
  </div>)}</div>
  return <div className="arena"><SceneBoundary fallback={fallback}>
    {lost||typeof WebGL2RenderingContext==='undefined'?fallback:<Canvas fallback={fallback} camera={{position:[0,3.7,9],fov:37}} dpr={tier==='Low'?1:tier==='Medium'?Math.min(devicePixelRatio||1,1.5):Math.min(devicePixelRatio||1,2.5)} gl={{antialias:low,toneMapping:T.ACESFilmicToneMapping,toneMappingExposure:1.1,powerPreference:low?'low-power':'high-performance'}}>
      <RenderMetrics/><ContextMonitor onLoss={()=>setLost(true)}/><Camera game={game}/>
      <color attach="background" args={['#0A0D14']}/><fogExp2 attach="fog" args={['#0A0D14',.026]}/>
      <hemisphereLight args={['#F8FAFC','#475569',1.35]}/><ambientLight intensity={.7}/><directionalLight position={[0,6,4]} color="#fff0cf" intensity={2.6}/>
      <pointLight position={[-4,2,-2]} color="#e9ac65" intensity={22}/><pointLight position={[4,2,-2]} color="#bb4240" intensity={19}/>
      <StadiumArena/><BroadcastAtmosphere/><group position={[0,1.1,0]}><FighterLighting game={game}/><PowerCore game={game}/><TrainingRanges game={game}/>
      <Combatant game={game} seat={0} url={uploads[0]}/><Combatant game={game} seat={1} url={uploads[1]}/>
      <Effects sparks={game.sparks} elapsed={game.elapsed}/></group>
      {tier==='High'&&!low&&<EffectComposer multisampling={0}><Bloom intensity={.43} luminanceThreshold={.88} mipmapBlur/><Vignette eskil={false} offset={.18} darkness={.63}/></EffectComposer>}
    </Canvas>}
  </SceneBoundary></div>
}
