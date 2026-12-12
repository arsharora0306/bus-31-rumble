import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { useGLTF } from '@react-three/drei'
import manifest from 'virtual:mixamo-manifest'
import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { animations, asset, modelUrl, type Fighter, type Move } from '../assets'
import type { Game, Seat } from '../engine/combat'

export function Box({at,size,color}:{at:[number,number,number],size:[number,number,number],color:string}) {
  return <mesh position={at}><boxGeometry args={size}/><meshStandardMaterial color={color} roughness={.62}/></mesh>
}
useGLTF.setDecoderPath('/draco/')
const draco=new DRACOLoader().setDecoderPath('/draco/')
const gltfLoader=new GLTFLoader().setDRACOLoader(draco)
type RigClip = {clip:T.AnimationClip, bind: Map<string,T.Quaternion>}
const rigs = new Map<Move,Promise<RigClip | undefined>>()
const clipUrls:Partial<Record<Move,string>>={idle:manifest.idle,run:manifest.move,attack:manifest.lightAttack,push:manifest.heavyAttack,special:manifest.special,hit:manifest.hitLight,guard:manifest.guard,down:manifest.knockdown,dash:manifest.dash,getup:manifest.getup,hitHeavy:manifest.hitHeavy}
const rigMoves:Move[]=[...animations,'guard','down','dash','getup','hitHeavy']
const models = new Map<string,Promise<T.Group | undefined>>()
const boneName = (name:string) => name.replace(/^mixamorig[:_]?/i,'')
function loadRig(move:Move) {
  if (!rigs.has(move)) rigs.set(move,asset(clipUrls[move]??('/anims/'+move+'.fbx')).then(data => {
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
function loadModel(id:string,url=modelUrl(id)) {
  if (!models.has(url)) models.set(url,asset(url).then(async data=>{
    if (!data || data.byteLength<20) return
    const header=new DataView(data)
    if (header.getUint32(0,true)!==0x46546c67 || header.getUint32(4,true)!==2 || header.getUint32(8,true)!==data.byteLength) return
    const size=header.getUint32(12,true)
    if (header.getUint32(16,true)!==0x4e4f534a || size>data.byteLength-20) return
    const json=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,size)))
    // Avaturn exports are self-contained. Do not wait on arbitrary external texture or buffer URLs.
    if ([...(json.buffers??[]),...(json.images??[])].some(entry=>entry.uri && !entry.uri.startsWith('data:'))) return
    const model=(await gltfLoader.parseAsync(data,'/models/fighters/')).scene
    model.traverse(node=>{
      if(!(node instanceof T.Mesh))return
      const materials=Array.isArray(node.material)?node.material:[node.material]
      for(const material of materials) for(const value of Object.values(material)){
        if(value instanceof T.Texture){value.anisotropy=8;value.needsUpdate=true}
      }
    })
    return model
  }).catch(()=>undefined))
  return models.get(url)!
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
export function Avatar({fighter,game,seat,url,pose=false}: {fighter:Fighter,game?:Game,seat:Seat,url?:string,pose?:boolean}) {
  const [state,setState]=useState<{id:string, scene:T.Object3D, mixer:T.AnimationMixer, clips:Map<Move,T.AnimationClip>} | undefined>()
  const recovery=useRef({wasDown:false,until:0})
  const active=useRef<{action:T.AnimationAction, stamp:number}|null>(null)
  const reported=useRef('')
  const identity=url??fighter.id
  useEffect(()=>{
    let enabled=true
    let prepared:typeof state
    void Promise.all([loadModel(fighter.id,url),Promise.all(rigMoves.map(loadRig))]).then(([model,loaded])=>{
      if (!enabled || !model) return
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
      loaded.forEach((rig,i)=>{const clip=rig && retarget(rig,bones,rigMoves[i]); if(clip) clips.set(rigMoves[i],clip)})
      prepared={id:identity,scene:wrapper,mixer:new T.AnimationMixer(wrapper),clips}
      setState(prepared)
    }).catch(()=>undefined)
    return ()=>{enabled=false;active.current=null;if(prepared) {prepared.mixer.stopAllAction();prepared.mixer.uncacheRoot(prepared.scene)}}
  },[fighter.id,url,identity])
  useFrame((_,dt)=>{
    if(!state || state.id!==identity || (game && game.impactUntil>game.elapsed)) return
    if(import.meta.env.DEV&&reported.current!==identity){
      let skinnedMeshes=0,vertices=0
      state.scene.traverse(node=>{if(node instanceof T.SkinnedMesh){skinnedMeshes++;vertices+=node.geometry.attributes.position.count}})
      window.dispatchEvent(new CustomEvent('aa-avatar-rendered',{detail:{id:fighter.id,skinnedMeshes,vertices,clips:state.clips.size}}))
      reported.current=identity
    }
    const player=game?.players[seat]
    const base=player?.move??(pose?'special':'idle')
    if(recovery.current.wasDown&&base!=='down')recovery.current.until=(game?.elapsed??0)+.24
    recovery.current.wasDown=base==='down'
    const liveMove=player&&game
      ? player.dashUntil>game.clock?'dash'
      : recovery.current.until>game.elapsed?'getup'
      : player.stance==='launch'?'hitHeavy':base
      : base
    const clipMove=state.clips.has(liveMove)?liveMove:liveMove==='guard'?'idle':liveMove==='down'?'hit':liveMove
    const stamp=liveMove==='idle'||liveMove==='run'||liveMove==='guard' ? 0 : player?.until??Number(pose)
    const clip=state.clips.get(clipMove)??state.clips.get('idle')
    if(!clip) return
    const action=state.mixer.clipAction(clip)
    if(active.current?.action!==action || active.current.stamp!==stamp){
      const loop=clipMove==='idle'||clipMove==='run'
      action.setLoop(loop ? T.LoopRepeat : T.LoopOnce,loop ? Infinity : 1)
      action.clampWhenFinished=!loop
      const previous=active.current?.action
      action.reset().setEffectiveTimeScale(loop ? 1 : Math.max(1,clip.duration/(liveMove==='special'?.66:.32))).play()
      if(previous && previous!==action){previous.fadeOut(.12);action.fadeIn(.12)}
      active.current={action,stamp}
    }
    state.mixer.update(Math.min(dt,.05)*(game&&game.finishUntil>game.elapsed?.35:1))
  })
  return state?.id===identity ? <primitive object={state.scene} dispose={null} userData={{fighterId:fighter.id,realAvatar:true,retargetedClips:state.clips.size}}/>  : null
}
export function Fallback({fighter,game,seat,pose=false}:{fighter:Fighter,game?:Game,seat:Seat,pose?:boolean}) {
  const body=useRef<T.Group>(null)
  const arm=useRef<T.Group>(null)
  const left=useRef<T.Group>(null)
  const legs=useRef<T.Group>(null)
  useFrame(({clock})=>{
    if(!body.current || !arm.current || game && game.impactUntil>game.elapsed) return
    const p=game?.players[seat]
    const attacking=pose||p?.stance==='attack'
    body.current.position.y=Math.sin(clock.elapsedTime*(p?.move==='run'?14:5))*.04
    body.current.rotation.x=p?.blocked?.14:0
    arm.current.rotation.x=attacking?-1.35:p?.blocked?-.85:-.3
    if(left.current) left.current.rotation.x=p?.blocked?-1.15:pose?-1.6:Math.sin(clock.elapsedTime*11)*.25
    if(legs.current) legs.current.rotation.x=p?.move==='run'?Math.sin(clock.elapsedTime*15)*.29:0
  })
  return <group ref={body} scale={2.8/1.945}>
    <mesh position={[0,1.71,0]}><sphereGeometry args={[.235,16,14]}/><meshStandardMaterial color="#d2ae90"/></mesh>
    <Box at={[0,1.17,0]} size={[.58,.66,.36]} color={fighter.color}/>
    <group ref={arm} position={[.37,1.37,.04]}><Box at={[0,-.27,0]} size={[.16,.56,.19]} color={fighter.color}/></group>
    <group ref={left} position={[-.37,1.37,.04]}><Box at={[0,-.27,0]} size={[.16,.56,.19]} color={fighter.color}/></group>
    <group ref={legs}>{[-1,1].map(side=><Box key={side} at={[side*.15,.45,0]} size={[.23,.83,.26]} color="#3c4755"/>)}</group>
  </group>
}
