import { useEffect, useRef, useState, type FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { audio } from '../../audio/AudioManager'

function Backdrop(){
  const video=useRef<HTMLVideoElement>(null)
  const [upload,setUpload]=useState('')
  const [failed,setFailed]=useState(false)
  const reduced=useReducedMotion()
  useEffect(()=>()=>{if(upload) URL.revokeObjectURL(upload)},[upload])
  useEffect(()=>{
    const node=video.current
    if(!node) return
    if(reduced){node.pause();return}
    void node.play().catch(()=>{})
    if(!upload) return
    let frame=0,last=0,position=0
    const backwards=(now:number)=>{
      if(!last) last=now
      const elapsed=Math.min(.09,(now-last)/1000)
      if(elapsed<.035){frame=requestAnimationFrame(backwards);return}
      position-=elapsed;last=now
      if(position<=.02){node.currentTime=0;void node.play().catch(()=>{});return}
      if(!node.seeking) node.currentTime=position
      frame=requestAnimationFrame(backwards)
    }
    const reverse=()=>{if(!Number.isFinite(node.duration))return;node.pause();position=node.duration;last=0;frame=requestAnimationFrame(backwards)}
    node.addEventListener('ended',reverse)
    return ()=>{cancelAnimationFrame(frame);node.removeEventListener('ended',reverse)}
  },[upload,reduced])
  return <>
    {!failed&&<video ref={video} key={upload} className="landing-media" src={upload||'/landing-bg.mp4'} muted playsInline autoPlay={!reduced} loop={!upload&&!reduced} onError={()=>setFailed(true)} preload="auto" aria-hidden="true"/>}
    <div className="landing-shade"/>
    <label className="video-upload"> {failed?'Load background video':'Load MP4'} <input type="file" accept="video/mp4,.mp4" onChange={e=>{
      const file=e.target.files?.[0]
      if(file){setUpload(URL.createObjectURL(file));setFailed(false)}
      e.target.value=''
    }}/></label>
  </>
}

export function Landing({enter}:{enter:()=>void}){
  const [state,setState]=useState<'idle'|'checking'|'rejected'|'unlocked'>('idle')
  const [error,setError]=useState('')
  const input=useRef<HTMLInputElement>(null)
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
  const reduced=useReducedMotion()
  useEffect(()=>()=>clearTimeout(timer.current),[])
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(state==='checking'||state==='unlocked') return
    audio.unlock()
    setState('checking');setError('')
    try {
      const response=await fetch('/api/access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({passcode:input.current?.value??''})})
      if(!response.ok || !(await response.json()).ok){
        setError(response.status===429?'Too many attempts. Try again in a minute.':response.status===401?'Passcode rejected. Try again.':'Arena access is unavailable.')
        audio.play('denied');setState('rejected');input.current?.select();return
      }
      audio.play('lock');setState('unlocked')
      timer.current=setTimeout(enter,reduced?0:570)
    }catch{
      setError('Arena access is unavailable. Try again.')
      setState('rejected');audio.play('denied')
    }
  }
  return <motion.main className={'landing '+(state==='unlocked'?'vault-open':'')} exit={{opacity:0}} transition={{duration:.24}}>
    <Backdrop/>
    <div className="embers" aria-hidden="true">{Array.from({length:22},(_,i)=><i key={i} style={{left:(i*41)%100+'%',animationDelay:-i*.49+'s',animationDuration:4+i%6+'s'}}/>)}</div>
    <div className="landing-content">
      <header className="emblem"><svg viewBox="0 0 230 108" aria-hidden="true"><path d="M10 93 68 14h28l-5 79H64l2-18H45L33 93zm50-39h10l3-21zM95 93l58-79h27l-4 79h-27l2-18h-21l-12 18zm49-39h11l3-21zM179 76l23-30h16l-19 30z"/></svg><h1>AA <em>FIGHTERS</em></h1></header>
      <motion.form className="access-panel" onSubmit={submit} animate={state==='rejected'&&!reduced?{x:[0,-10,8,-6,4,0]}:{x:0}} transition={{duration:.31}}>
        <h2>Access Passcode</h2>
        <label htmlFor="passcode">Game passcode</label>
        <div className="access-fields"><input ref={input} id="passcode" name="passcode" type="password" required maxLength={128} autoComplete="current-password" disabled={state==='checking'||state==='unlocked'} placeholder="Enter passcode"/>
        <button className="primary" disabled={state==='checking'||state==='unlocked'}>{state==='unlocked'?'UNLOCKED':state==='checking'?'CHECKING':'ENTER'}</button></div>
        {error&&<p role="alert">{error}</p>}
      </motion.form>
    </div>
  </motion.main>
}
