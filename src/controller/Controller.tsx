import { useEffect, useRef, useState } from 'react'
import type { DataConnection, Peer } from 'peerjs'
import { fighters } from '../assets'
import { HapticEngine } from '../audio/HapticEngine'
import { audio } from '../audio/AudioManager'
import { TouchControls } from '../components/ui/TouchControls'
import type { Action, Seat } from '../engine/combat'
import { peer, send } from './party'
import { peerId, type HostMessage } from './protocol'

function Phone({room,seat,pass}:{room:string,seat:Seat,pass:string}){
  const link=useRef<DataConnection|undefined>(undefined)
  const held=useRef<ReadonlySet<Action>>(new Set())
  const next=useRef<ReadonlySet<Action>>(new Set())
  const flickAt=useRef(0)
  const flickTimeout=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
  const [status,setStatus]=useState('Connecting to arena…')
  const [connected,setConnected]=useState(false)
  const [phase,setPhase]=useState({fighting:false,ready:false})
  const [motion,setMotion]=useState<'off'|'on'|'denied'>('off')
  const [haptics]=useState(()=>new HapticEngine())
  const active=useRef(false)
  const sendInput=()=>send(link.current,{type:'input',keys:[...next.current]})
  useEffect(()=>{
    let p:Peer|undefined, disposed=false, retry:ReturnType<typeof setTimeout>|undefined, deadline:ReturnType<typeof setTimeout>|undefined
    let attempts=0
    function reconnect(){
      if(disposed || retry) return
      clearTimeout(deadline)
      setConnected(false);setStatus('Reconnecting to arena…')
      link.current=undefined
      retry=setTimeout(()=>{retry=undefined;connect()},Math.min(4800,850+500*attempts++))
      const old=p;p=undefined;old?.destroy()
    }
    function connect(){
      try{
        p=peer()
        p.on('open',()=>{
          if(disposed||!p)return
          setStatus('Waiting for host…')
          const conn=p.connect(peerId(room),{reliable:true,serialization:'json',metadata:{seat,key:pass}})
          link.current=conn
          conn.on('data',(raw:unknown)=>{
            if(conn!==link.current||!raw||typeof raw!=='object') return
            const packet=raw as HostMessage
            if(packet.type==='WELCOME'){
              clearTimeout(deadline);attempts=0;setConnected(true);setStatus('Connected: P'+(seat+1));sendInput()
            }else if(packet.type==='STATE'&&typeof packet.fighting==='boolean'&&typeof packet.ready==='boolean'){
              active.current=packet.fighting
              setPhase({fighting:packet.fighting,ready:packet.ready})
              if(!packet.fighting){held.current=next.current=new Set();sendInput()}
            }else if(packet.type==='HIT_TAKEN'&&typeof packet.heavy==='boolean') haptics.play(packet.heavy?'heavy':'light')
            else if(packet.type==='KO') haptics.play('ko')
          })
          conn.on('close',reconnect);conn.on('error',reconnect)
        })
        p.on('error',reconnect);p.on('disconnected',reconnect)
        deadline=setTimeout(reconnect,8500)
      }catch {reconnect()}
    }
    function clear(){held.current=next.current=new Set();clearTimeout(flickTimeout.current);sendInput()}
    window.addEventListener('blur',clear)
    const timer=setInterval(sendInput,330)
    connect()
    return ()=>{
      disposed=true;clearTimeout(retry);clearTimeout(deadline);clearTimeout(flickTimeout.current);clearInterval(timer)
      window.removeEventListener('blur',clear);p?.destroy();haptics.dispose()
    }
  },[room,seat,pass,haptics])
  useEffect(()=>{
    if(motion!=='on') return
    const history:{at:number,axis:number}[]=[]
    function orientation(e:DeviceOrientationEvent){
      const angle=((screen.orientation?.angle??(window as Window & {orientation?:number}).orientation??0)+360)%360
      const axis=angle===90?e.gamma:angle===270?(e.gamma===null?null:-e.gamma):e.beta
      if(axis===null) return
      const now=performance.now()
      while(history.length && history[0].at<now-135) history.shift()
      const delta=history[0]?axis-history[0].axis:0
      history.push({at:now,axis})
      if(!active.current || document.hidden || delta<23 || delta>105 || now-flickAt.current<850) return
      history.length=0
      flickAt.current=now
      next.current=new Set([...held.current,'special']);sendInput();haptics.play('special')
      clearTimeout(flickTimeout.current)
      flickTimeout.current=setTimeout(()=>{next.current=held.current;sendInput()},105)
    }
    window.addEventListener('deviceorientation',orientation)
    return ()=>window.removeEventListener('deviceorientation',orientation)
  },[motion,haptics])
  function touch(keys:ReadonlySet<Action>){
    if(document.hidden)return
    const newAction=[...keys].find(action=>!held.current.has(action))
    if(newAction){try{navigator.vibrate?.(newAction==='special'?[35,17,40]:[14])}catch{/* browser support varies */}}
    held.current=keys;next.current=keys
    sendInput()
  }
  async function full(){
    haptics.unlock();audio.unlock()
    try{
      if(!document.fullscreenElement) await document.documentElement.requestFullscreen?.()
      const orientation=screen.orientation as ScreenOrientation & {lock?:(orientation:string)=>Promise<void>}
      await orientation?.lock?.('landscape')
    }catch { /* iOS users can turn the phone manually. */ }
  }
  async function gyro(){
    haptics.unlock()
    if(motion==='on'){setMotion('off');return}
    try{
      const api=window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {requestPermission?:()=>Promise<string>}
      if(!api||api.requestPermission&&await api.requestPermission()!=='granted'){setMotion('denied');return}
      setMotion('on')
    }catch {setMotion('denied')}
  }
  return <main className={'phone-pad phone-'+seat} onPointerUpCapture={()=>haptics.unlock()}>
    <header><strong>P{seat+1}</strong><span role="status">{status}</span><button onClick={gyro}>{motion==='on'?'Flick on':motion==='denied'?'Retry motion':'Enable flick'}</button><button onClick={full}>Fullscreen</button></header>
    {connected&&!phase.fighting?<div className="phone-select">
      <label>Fighter <select disabled={phase.ready} defaultValue={seat===0?0:2} onChange={e=>send(link.current,{type:'pick',index:Number(e.target.value)})}>
        {fighters.map((f,i)=><option key={f.id} value={i}>{f.name}</option>)}
      </select></label><button className="primary" disabled={phase.ready} onClick={()=>send(link.current,{type:'ready'})}>{phase.ready?'LOCKED IN':'LOCK IN'}</button>
    </div>:<TouchControls send={touch} ready={phase.fighting}/>}
    <p className="rotate-hint">Turn your phone sideways</p>
  </main>
}
export default function Controller(){
  const q=new URLSearchParams(location.search), room=q.get('room'), player=q.get('player'), key=q.get('key')
  if(!room||!/^[A-Z0-9]{4,6}$/.test(room)||!key||!/^[a-f0-9-]{36}$/.test(key)||player!=='1'&&player!=='2') return <main className="phone-invalid"><h1>AA FIGHTERS</h1><p>Scan your player QR code from Party Mode.</p><a href="/">Back to arena entry</a></main>
  return <Phone room={room} seat={player==='1'?0:1} pass={key}/>
}
