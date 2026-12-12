import { useEffect, useRef, useState } from 'react'
import { audio } from '../../audio/SoundEngine'
export function OrientationCheck({next}:{next:()=>void}){
  useEffect(()=>{
    const check=()=>{if(!(matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0)||innerWidth>=innerHeight)next()}
    check();window.addEventListener('resize',check)
    return ()=>window.removeEventListener('resize',check)
  },[next])
  return <main className="orientation-check"><div className="rotate-device" aria-hidden="true"/><h1>ROTATE YOUR PHONE<br/>TO LANDSCAPE TO FIGHT</h1><button className="utility" onClick={next}>Continue Anyway</button></main>
}
export function VideoStart({next}:{next:()=>void}){
  const video=useRef<HTMLVideoElement>(null),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
  const [started,setStarted]=useState(false),[muted,setMuted]=useState(true),[failed,setFailed]=useState(false)
  const advance=useRef(next);advance.current=next
  const starting=useRef(false)
  useEffect(()=>{
    const element=video.current
    const timeout=setTimeout(()=>{if(element&&element.readyState<2)setFailed(true)},7000)
    return ()=>{clearTimeout(timeout);clearTimeout(timer.current);if(element){element.pause();element.removeAttribute('src');element.load()}}
  },[])
  function start(){
    if(starting.current)return
    starting.current=true;setStarted(true);audio.unlock();audio.play('start');video.current?.pause()
    timer.current=setTimeout(()=>advance.current(),180)
  }
  const trigger=useRef(start);trigger.current=start
  useEffect(()=>{
    const down=(e:KeyboardEvent)=>{if((e.code==='Enter'||e.code==='Space')&&!e.repeat&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();trigger.current()}}
    window.addEventListener('keydown',down);return ()=>window.removeEventListener('keydown',down)
  },[])
  return <main className={'video-start '+(started?'start-flash':'')} onPointerDown={()=>{if(video.current?.muted){video.current.muted=false;setMuted(false)}}}>
    <img className="intro-poster" src="/images/fighters/groupphoto.jpg" alt=""/>
    {!failed&&<video ref={video} className="intro-video" src="/video/introvideo.mp4" muted={muted} autoPlay playsInline loop onError={()=>setFailed(true)}/>}
    <div className="video-edge"><h1>AA <em>FIGHTERS</em></h1><button className="primary" onClick={start}>[ PRESS ENTER ] <span>START GAME</span></button></div>
    <div className="video-tools"><button className="utility" onClick={e=>{e.stopPropagation();setMuted(v=>!v)}}>{muted?'Unmute video':'Mute video'}</button><button className="utility" onClick={start}>Skip</button></div>
  </main>
}
