import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import type { DataConnection, Peer } from 'peerjs'
import { fighters } from './assets'
import { actions, cleanRoom, crowdItems, peerId, randomToken, send, sessionToken, signaling, validReply, type Action, type Crowd, type RoomView, type Seat, type Signal } from './net'
import { Brand, FighterSelect } from './ui'

export function Join() {
  const [room,setRoom]=useState('')
  function submit(e:FormEvent) { e.preventDefault(); if(room.length===5) location.assign('/play/'+room) }
  return <main className="simple-page"><div className="shell"><Brand/></div><form className="join-panel" onSubmit={submit}>
    <div className="eyebrow">PHONE CONTROLLER / LIVE CROWD</div><h1>JOIN THE <em>BUS.</em></h1><label htmlFor="room">ROOM CODE</label>
    <input id="room" autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} value={room} onChange={e=>setRoom(cleanRoom(e.target.value))} placeholder="ABCDE" maxLength={5}/>
    <button className="button primary" disabled={room.length!==5}>BOARD THE BUS ↗</button>
    <p>Enter the five-character code shown on the host screen.</p>
  </form></main>
}
function buzz(heavy=false) { try { navigator.vibrate?.(heavy ? [65,20,35] : 28) } catch { /* visual pulse is always available */ } }
export function Controller({room}:{room:string}) {
  const [seat,setSeat]=useState<Seat>()
  const [status,setStatus]=useState('Connecting to host…')
  const [view,setView]=useState<RoomView>({mode:'lobby'})
  const [impact,setImpact]=useState(0)
  const [sent,setSent]=useState('')
  const [active,setActive]=useState<Action[]>([])
  const connection=useRef<DataConnection | undefined>(undefined)
  const pointers=useRef(new Map<number,Action>())
  const feedbackAt=useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(()=>{
    for(const action of actions) send(connection.current,{type:'input',action,pressed:false})
    pointers.current.clear()
    setActive([])
  },[view.mode,view.role])
  useEffect(()=>{
    const token=sessionToken(room)
    const preference=new URLSearchParams(location.search).get('seat')
    let disposed=false
    let peer:Peer | undefined
    let timer:ReturnType<typeof setTimeout>
    let timeout:ReturnType<typeof setTimeout>
    let iceTimeout:ReturnType<typeof setTimeout>
    let attempt=0
    let seen=0
    function retry(link?:DataConnection) {
      if(disposed || (link && connection.current!==link)) return
      if(link){
        connection.current=undefined
        link.close()
      }
      clearTimeout(timeout)
      clearTimeout(iceTimeout)
      clearTimeout(timer)
      pointers.current.clear()
      setActive([])
      setStatus('Host unavailable. Retrying…')
      if(peer?.open) timer=setTimeout(connect,Math.min(6500,1000+attempt++*600))
    }
    function connect() {
      if(disposed || connection.current?.open || !peer?.open) return
      clearTimeout(timeout)
      const old=connection.current
      connection.current=undefined
      old?.close()
      setStatus('Connecting to host…')
      try {
        const link=peer.connect(peerId(room),{reliable:true,serialization:'json',metadata:{token,preference}})
        if(!link){retry();return}
        connection.current=link
        seen=0
        timeout=setTimeout(()=>retry(link),10000)
        link.on('iceStateChanged',state=>{
          if(connection.current!==link) return
          clearTimeout(iceTimeout)
          if(state==='disconnected') iceTimeout=setTimeout(()=>retry(link),4500)
        })
        let welcomed=false
        link.on('data',packet=>{
          if(connection.current!==link || !validReply(packet)) return
          seen=performance.now()
          if(packet.type==='welcome'){
            welcomed=true
            clearTimeout(timeout)
            clearTimeout(timer)
            attempt=0
            setSeat(packet.seat)
            setStatus('Connected')
          } else if(welcomed && packet.type==='view') setView(packet.view)
          else if(welcomed && packet.type==='impact'){buzz(packet.heavy);setImpact(value=>value+1)}
        })
        link.on('close',()=>retry(link))
        link.on('error',()=>retry(link))
      } catch { retry(connection.current) }
    }
    const stop=signaling('bus31-controller-'+randomToken(),{
      setup(next){
        next.on('error',error=>{
          if(error.type==='peer-unavailable' || error.type==='webrtc') retry(connection.current)
        })
      },
      ready(next){peer=next;clearTimeout(timer);connect()},
      waiting(){if(!connection.current?.open) setStatus('Signaling unavailable. Retrying…')},
      unavailable(){setStatus('WebRTC is unavailable in this browser.')},
    })
    const heartbeat=setInterval(()=>{
      const link=connection.current
      if(!link?.open || !seen) return
      if(performance.now()-seen>6500){seen=0;retry(link);return}
      send(link,{type:'heartbeat'})
      for(const action of new Set(pointers.current.values())) send(link,{type:'input',action,pressed:true})
    },750)
    const release=()=>{
      for(const action of actions) send(connection.current,{type:'input',action,pressed:false})
      pointers.current.clear()
      setActive([])
    }
    window.addEventListener('blur',release)
    function visibility(){if(document.hidden) release()}
    document.addEventListener('visibilitychange',visibility)
    return ()=>{
      disposed=true;clearInterval(heartbeat);clearTimeout(timer);clearTimeout(timeout);clearTimeout(iceTimeout);clearTimeout(feedbackAt.current)
      window.removeEventListener('blur',release)
      document.removeEventListener('visibilitychange',visibility)
      release();connection.current?.close();connection.current=undefined;stop()
    }
  },[room])
  function emit(signal:Signal) { send(connection.current,signal) }
  function hold(action:Action,event:PointerEvent<HTMLButtonElement>) {
    if(event.button!==0) return
    event.preventDefault()
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { return }
    pointers.current.set(event.pointerId,action)
    setActive([...pointers.current.values()])
    emit({type:'input',action,pressed:true})
    buzz()
  }
  function release(event:PointerEvent<HTMLButtonElement>) {
    const action=pointers.current.get(event.pointerId)
    pointers.current.delete(event.pointerId)
    setActive([...pointers.current.values()])
    if(action && ![...pointers.current.values()].includes(action)) emit({type:'input',action,pressed:false})
  }
  function button(action:Action,label:string,style='') {
    return <button className={'touch-key '+style+(active.includes(action)?' pressed':'')} aria-label={action}
      onPointerDown={e=>hold(action,e)} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
      onKeyDown={e=>{if(e.key===' ' || e.key==='Enter'){e.preventDefault();emit({type:'input',action,pressed:true})}}}
      onKeyUp={e=>{if(e.key===' ' || e.key==='Enter')emit({type:'input',action,pressed:false})}}>{label}</button>
  }
  function react(item:Crowd) {
    emit({type:'crowd',item});buzz();setSent(item);clearTimeout(feedbackAt.current);feedbackAt.current=setTimeout(()=>setSent(''),500)
  }
  const connected=status==='Connected'
  const fighter=fighters[view.fighter??0]
  return <main className="controller">
    <header className="controller-head"><Brand/><a href="/play" className="room-chip">{room} / CHANGE ↗</a></header>
    <div className="controller-status"><span className={connected?'online':''}/>{status}<strong>{seat==='crowd'?'LIVE CROWD':seat===undefined?'BOARDING':'PLAYER '+(seat+1)}</strong></div>
    {!!impact && <div key={impact} className="impact-flash"/>}
    {(!connected || seat===undefined) ? <div className="control-message"><h1>BOARDING…</h1><p>Keep the arena open on the host screen.</p><button className="button outline" onClick={()=>location.reload()}>RECONNECT</button></div>
    : seat==='crowd' ? <div className="crowd-controls"><h1>MAKE SOME <em>NOISE.</em></h1><div>{(Object.keys(crowdItems) as Crowd[]).map(item=><button key={item} onClick={()=>react(item)} className={sent===item?'pressed':''}><span>{crowdItems[item]}</span>{item.toUpperCase()}</button>)}</div></div>
    : view.mode==='lobby' ? <div className="control-message"><h1>YOU’RE <em>ON BOARD.</em></h1><FighterSelect label="CHOOSE YOUR FIGHTER" value={view.fighter??0} onPick={index=>emit({type:'pick',index})}/><p>Waiting for the host to start the match.</p></div>
    : view.mode==='draft' ? <div className="control-message"><h1>PERK <em>DRAFT.</em></h1><div className="draft-buttons">{view.perks?.map((perk,index)=><button className={'button outline '+(view.draft===index?'chosen':'')} disabled={(view.draft??-1)>=0} key={perk} onClick={()=>{emit({type:'perk',index});buzz()}}>{perk}</button>)}</div></div>
    : view.mode==='story' || view.mode==='victory' ? <div className="control-message"><h1>{view.mode==='story'?'EN ROUTE…':'FINAL STOP.'}</h1><p>Watch the arena screen.</p></div>
    : <div className={'gamepad '+view.mode}>
      <div className="dpad">{button('up',view.mode==='highway'?'GAS':'▲','up')}{button('left','◀','left')}{button('right','▶','right')}{button('down',view.mode==='highway'?'BRAKE':'▼','down')}</div>
      <div className="pad-label"><strong>{view.mode==='highway'?'HIGHWAY MAYHEM':view.mode==='hunt'?(view.role==='seeker'?'SEEKER':'HIDER'):view.mode==='roof'?'PUSH ON BEAT':fighter.alias}</strong><span>{view.mode==='highway'?'STEER · BOOST · DRIFT':view.mode==='hunt'?'SHOOT & HIDE':view.mode==='roof'?'132 BPM':'HOLD TO MOVE'}</span></div>
      <div className="action-pad">{(view.mode!=='hunt'||view.role==='hider') && button('guard',view.mode==='highway'?'DRIFT':view.mode==='hunt'?'STEALTH':'GUARD','guard')}{button('special',view.mode==='roof'||view.mode==='highway'?'BOOST':view.mode==='hunt'?'GADGET':'HYPER','special')}{view.mode!=='highway' && (view.mode!=='hunt'||view.role==='seeker') && button('attack',view.mode==='roof'?'PUSH':view.mode==='hunt'?'TAG':'HIT','attack')}</div>
    </div>}
  </main>
}
