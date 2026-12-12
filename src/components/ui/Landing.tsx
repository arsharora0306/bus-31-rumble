import { useEffect, useRef, useState, type FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { audio } from '../../audio/AudioManager'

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
    setState('checking');setError('')
    try {
      const response=await fetch('/api/access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({passcode:input.current?.value??''})})
      if(!response.ok || !(await response.json()).ok){
        setError(response.status===429?'Too many attempts. Try again in 15 seconds.':response.status===401?'Passcode rejected. Try again.':'Arena access is unavailable.')
        audio.play('denied');setState('rejected');input.current?.select();return
      }
      audio.play('lock');setState('unlocked')
      try{sessionStorage.setItem('aa-unlocked','1')}catch{/* Cookie remains authoritative. */}
      timer.current=setTimeout(enter,reduced?0:180)
    }catch{
      setError('Arena access is unavailable. Try again.')
      setState('rejected');audio.play('denied')
    }
  }
  return <motion.main className={'landing '+(state==='unlocked'?'vault-open':'')} exit={{opacity:0}} transition={{duration:.24}}>

    <div className="security-grid" aria-hidden="true"/>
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
