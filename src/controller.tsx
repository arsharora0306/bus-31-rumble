import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent } from 'react'
import type { DataConnection, Peer } from 'peerjs'
import { HapticEngine, type HapticLevel } from './audio/HapticEngine'
import { fighters } from './assets'
import { actions, cleanRoom, crowdItems, peerId, randomToken, send, sessionToken, signaling, validReply, type Action, type Crowd, type RoomView, type Seat, type Signal } from './net'
import { Brand, FighterSelect, Portrait, PortraitTiles } from './ui'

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
export function Controller({room}:{room:string}) {
  const [seat,setSeat]=useState<Seat>()
  const [status,setStatus]=useState('Connecting to host…')
  const [view,setView]=useState<RoomView>({mode:'lobby'})
  const surface=useRef<HTMLElement>(null)
  const bezel=useRef<HTMLDivElement>(null)
  const animations=useRef<Animation[]>([])
  const [haptics]=useState(()=>new HapticEngine((effect,scale)=>{
    const strength=Math.min(10,2+effect.priority)*scale
    const tint=effect.priority>=7?'#ff3ca6':effect.priority>=3?'#ffd75d':'#59ecff'
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    if(!reduced && surface.current?.animate){
      animations.current.push(surface.current.animate([
        {transform:'translate3d(0,0,0)'},
        {transform:`translate3d(${-strength}px,${strength/2}px,0)`},
        {transform:`translate3d(${strength/2}px,${-strength/3}px,0)`},
        {transform:'translate3d(0,0,0)'},
      ],{duration:110+effect.priority*13,easing:'ease-out'}))
    }
    if(bezel.current?.animate){
      bezel.current.style.setProperty('--impact-tint',tint)
      animations.current.push(bezel.current.animate([{opacity:Math.min(reduced ? .3 : .9,.2+strength/10)},{opacity:0}],
        {duration:140+effect.priority*18,easing:'ease-out'}))
    }
  },()=>{
    for(const animation of animations.current) animation.cancel()
    animations.current=[]
  }))
  const [level,setLevel]=useState(haptics.level)
  const [fullscreen,setFullscreen]=useState(false)
  const [rings,setRings]=useState<{id:number,x:number,y:number}[]>([])
  const taps=useRef<number[]>([])
  const ringId=useRef(0)
  const joystick=useRef<{pointer:number,x:number,y:number,edge:boolean}|null>(null)
  const swipe=useRef<{pointer:number,x:number,y:number}|null>(null)
  const [stick,setStick]=useState<{x:number,y:number,dx:number,dy:number}|null>(null)
  const keyboard=useRef(new Set<Action>())
  const [focused,setFocused]=useState(true)
  const resetControls=()=>{
    for(const action of actions) send(connection.current,{type:'input',action,pressed:false})
    pointers.current.clear()
    keyboard.current.clear()
    joystick.current=null
    swipe.current=null
    taps.current=[]
    setStick(null)
    setActive([])
  }
  const [sent,setSent]=useState('')
  const [active,setActive]=useState<Action[]>([])
  const connection=useRef<DataConnection | undefined>(undefined)
  const pointers=useRef(new Map<number,Action>())
  const feedbackAt=useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(()=>{
    resetControls()
    haptics.loop('nitro',false)
    haptics.loop('heartbeat',false)
  },[view.mode,view.role,haptics])
  useEffect(()=>{
    haptics.loop('heartbeat',focused && status==='Connected' && view.mode==='ring' && view.hyperReady===true)
  },[focused,status,view.mode,view.hyperReady,haptics])
  useEffect(()=>{
    function syncFullscreen(){setFullscreen(!!document.fullscreenElement)}
    document.addEventListener('fullscreenchange',syncFullscreen)
    return ()=>document.removeEventListener('fullscreenchange',syncFullscreen)
  },[])
  useEffect(()=>{
    const token=sessionToken(room)
    const query=new URLSearchParams(location.search)
    const slot=query.get('slot')
    const preference=slot==='P1'?'1':slot==='P2'?'2':slot==='SPECTATOR'?'crowd':query.get('seat')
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
      resetControls()
      haptics.stop()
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
            if(!welcomed) haptics.boarding()
            welcomed=true
            clearTimeout(timeout)
            clearTimeout(timer)
            attempt=0
            setSeat(packet.seat)
            setStatus('Connected')
          } else if(welcomed && packet.type==='view') setView(packet.view)
          else if(welcomed && packet.type==='haptic'){
            if(packet.event==='hyper') haptics.loop('heartbeat',false)
            haptics.play(packet.event)
          } else if(welcomed && packet.type==='impact') haptics.play(packet.heavy?'KO_IMPACT':'HIT_IMPACT')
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
      for(const action of new Set([...pointers.current.values(),...keyboard.current])) send(link,{type:'input',action,pressed:true})
    },750)
    const release=()=>{
      resetControls()
      setFocused(false)
      haptics.stop()
    }
    const focus=()=>setFocused(!document.hidden)
    window.addEventListener('blur',release)
    window.addEventListener('focus',focus)
    function visibility(){if(document.hidden) release();else focus()}
    document.addEventListener('visibilitychange',visibility)
    function unlock(){haptics.unlock()}
    const unlockMouse=(event:globalThis.PointerEvent)=>{if(event.pointerType==='mouse') unlock()}
    document.addEventListener('pointerdown',unlockMouse,true)
    document.addEventListener('pointerup',unlock,true)
    document.addEventListener('keydown',unlock,true)
    return ()=>{
      disposed=true;clearInterval(heartbeat);clearTimeout(timer);clearTimeout(timeout);clearTimeout(iceTimeout);clearTimeout(feedbackAt.current)
      window.removeEventListener('blur',release)
      window.removeEventListener('focus',focus)
      document.removeEventListener('visibilitychange',visibility)
      document.removeEventListener('pointerdown',unlockMouse,true)
      document.removeEventListener('pointerup',unlock,true)
      document.removeEventListener('keydown',unlock,true)
      resetControls();haptics.dispose();connection.current?.close();connection.current=undefined;stop()
    }
  },[room,haptics])
  function emit(signal:Signal) { send(connection.current,signal) }
  function setPointer(id:number,action?:Action){
    const previous=pointers.current.get(id)
    if(previous===action) return
    if(action) pointers.current.set(id,action)
    else pointers.current.delete(id)
    const held=[...pointers.current.values(),...keyboard.current]
    if(previous && !held.includes(previous)) emit({type:'input',action:previous,pressed:false})
    if(action) emit({type:'input',action,pressed:true})
    setActive(held)
    if(view.mode==='highway') haptics.loop('nitro',held.includes('special'))
  }
  function mash(point?:{x:number,y:number}){
    const now=performance.now()
    taps.current=taps.current.filter(time=>now-time<1000)
    taps.current.push(now)
    haptics.play('mash',Math.min(32,Math.round(18+(taps.current.length-1)*1.5)))
    if(point && haptics.level!=='OFF'){
      const ring={id:++ringId.current,...point}
      setRings(items=>[...items.slice(-9),ring])
    }
  }
  function hold(action:Action,event:PointerEvent<HTMLButtonElement>) {
    if(event.button!==0) return
    event.preventDefault()
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { return }
    setPointer(event.pointerId,action)
    if(view.mode==='roof' && action==='attack') mash({x:event.clientX,y:event.clientY})
  }
  function release(event:PointerEvent<HTMLElement>) {
    setPointer(event.pointerId)
    if(swipe.current?.pointer===event.pointerId) swipe.current=null
    if(joystick.current?.pointer===event.pointerId){
      joystick.current=null
      setStick(null)
    }
  }
  function moveStick(event:PointerEvent<HTMLDivElement>) {
    const origin=joystick.current
    if(!origin || event.pointerId!==origin.pointer) return
    const x=event.clientX-origin.x, y=event.clientY-origin.y
    const distance=Math.hypot(x,y)
    const scale=distance>42?42/distance:1
    setStick({x:origin.x,y:origin.y,dx:x*scale,dy:y*scale})
    setPointer(event.pointerId,distance<10?undefined:Math.abs(x)>Math.abs(y)?(x<0?'left':'right'):(y<0?'up':'down'))
    if(distance>=42 && !origin.edge) haptics.play('detent')
    if(distance>=42) origin.edge=true
    else if(distance<34) origin.edge=false
  }
  function button(action:Action,label:string,style='') {
    return <button className={'touch-key '+style+(active.includes(action)?' pressed':'')+
        (action==='special'&&view.mode==='ring'&&view.hyperReady?' charged':'')+
        (action==='attack'&&view.mode==='roof'&&view.beat?' on-beat':'')} aria-label={label}
      onPointerDown={e=>hold(action,e)} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
      onKeyDown={e=>{
        if(e.key!==' ' && e.key!=='Enter') return
        e.preventDefault()
        if(e.repeat) return
        keyboard.current.add(action)
        setActive([...pointers.current.values(),...keyboard.current])
        emit({type:'input',action,pressed:true})
        if(view.mode==='highway' && action==='special') haptics.loop('nitro',true)
        if(view.mode==='roof' && action==='attack') mash()
      }}
      onKeyUp={e=>{
        if(e.key!==' ' && e.key!=='Enter') return
        e.preventDefault()
        keyboard.current.delete(action)
        const held=[...pointers.current.values(),...keyboard.current]
        setActive(held)
        if(!held.includes(action)) emit({type:'input',action,pressed:false})
        if(view.mode==='highway') haptics.loop('nitro',held.includes('special'))
      }}>{label}</button>
  }
  function react(item:Crowd) {
    emit({type:'crowd',item})
    if(item==='samosa' || item==='chai') haptics.play('throw')
    setSent(item);clearTimeout(feedbackAt.current);feedbackAt.current=setTimeout(()=>setSent(''),500)
  }
  function changeLevel(){
    const next:HapticLevel=level==='MAX'?'MED':level==='MED'?'OFF':'MAX'
    haptics.setLevel(next)
    haptics.unlock()
    setLevel(next)
    if(next==='OFF') setRings([])
  }
  async function toggleFullscreen(){
    try {
      if(document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { /* The controller already fills the available viewport. */ }
  }
  const connected=status==='Connected'
  const fighter=fighters[view.fighter??0]
  const inMatch=connected && seat!==undefined && seat!=='crowd' && ['ring','roof','highway','blitz','hunt'].includes(view.mode)
  return <><main ref={surface} className={'controller '+(inMatch?'phone-match':'')}>
    <div className="phone-bezel">
      <button className="haptics-pill" onClick={changeLevel}>HAPTICS: {level}</button>
      {document.fullscreenEnabled && <button className="haptics-pill" onClick={toggleFullscreen}>{fullscreen?'EXIT FULLSCREEN':'FULLSCREEN'}</button>}
    </div>
    {!inMatch && <header className="controller-head"><Brand/><a href="/play" className="room-chip">{room} / CHANGE ↗</a></header>}
    {!inMatch && <div className="controller-status"><span className={connected?'online':''}/>{status}<strong>{seat==='crowd'?'LIVE CROWD':seat===undefined?'BOARDING':'PLAYER '+(seat+1)}</strong></div>}
    {inMatch&&<div className="phone-fighter"><Portrait id={fighter.id}/><div><strong>{fighter.name}</strong><progress value={view.hp??100} max={100} aria-label="Fighter health"/></div></div>}
    {(!connected || seat===undefined) ? <div className="control-message"><h1>BOARDING…</h1><p>Keep the arena open on the host screen.</p><button className="button outline" onClick={()=>location.reload()}>RECONNECT</button></div>
    : seat==='crowd' ? <div className="crowd-controls"><h1>MAKE SOME <em>NOISE.</em></h1><div>{(Object.keys(crowdItems) as Crowd[]).map(item=><button key={item} aria-label={item==='horn'?'Bus air horn':item}
      onPointerDown={e=>{
        if(item!=='horn' || e.button!==0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        react('horn')
        haptics.loop('horn',true)
      }}
      onPointerUp={()=>{if(item==='horn') haptics.loop('horn',false)}}
      onPointerCancel={()=>{if(item==='horn') haptics.loop('horn',false)}}
      onLostPointerCapture={()=>{if(item==='horn') haptics.loop('horn',false)}}
      onKeyDown={e=>{if(item==='horn' && (e.key==='Enter' || e.key===' ')){
        e.preventDefault()
        if(!e.repeat){react('horn');haptics.loop('horn',true)}
      }}}
      onKeyUp={e=>{if(item==='horn' && (e.key==='Enter' || e.key===' ')) haptics.loop('horn',false)}}
      onBlur={()=>{if(item==='horn') haptics.loop('horn',false)}}
      onClick={e=>{if(item!=='horn' || e.detail===0) react(item)}} className={sent===item?'pressed':''}><span>{crowdItems[item]}</span>{item.toUpperCase()}</button>)}</div></div>
    : view.mode==='lobby' ? <div className="control-message"><h1>YOU’RE <em>ON BOARD.</em></h1><FighterSelect label="CHOOSE YOUR FIGHTER" value={view.fighter??0} onPick={index=>emit({type:'pick',index})}/><p>Waiting for the host to start the match.</p></div>
    : view.mode==='blitz' && view.tiles ? <PortraitTiles id={fighter.id} tiles={view.tiles} selected={view.selected} choose={index=>emit({type:'tile',index})} tactile label="Portrait tiles"/>
    : view.mode==='draft' ? <div className="control-message"><h1>PERK <em>DRAFT.</em></h1><div className="draft-buttons">{view.perks?.map((perk,index)=><button className={'button outline '+(view.draft===index?'chosen':'')} disabled={(view.draft??-1)>=0} key={perk} onClick={()=>{emit({type:'perk',index});haptics.play('tile')}}>{perk}</button>)}</div></div>
    : view.mode==='story' || view.mode==='drop' || view.mode==='victory' ? <div className="control-message"><h1>{view.mode!=='victory'?'EN ROUTE…':'FINAL STOP.'}</h1><p>Watch the arena screen.</p></div>
    : <div className={'gamepad '+view.mode}>
      {view.mode==='ring' && <div className="joystick" aria-label="Floating joystick"
        onPointerDown={e=>{
          if(e.button!==0 || joystick.current) return
          e.currentTarget.setPointerCapture(e.pointerId)
          joystick.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,edge:false}
          moveStick(e)
        }} onPointerMove={moveStick} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
        <span aria-hidden="true">✥</span>
      </div>}
      <div className={'dpad '+(view.mode==='ring'?'ring-dpad':'')}
        onPointerDown={e=>{
          if(view.mode!=='highway' || e.button!==0 || e.target!==e.currentTarget || swipe.current) return
          e.currentTarget.setPointerCapture(e.pointerId)
          swipe.current={pointer:e.pointerId,x:e.clientX,y:e.clientY}
        }}
        onPointerMove={e=>{
          const start=swipe.current
          if(!start || start.pointer!==e.pointerId) return
          const dx=e.clientX-start.x
          if(Math.abs(dx)<24 || Math.abs(dx)<Math.abs(e.clientY-start.y)) return
          const action=dx<0?'left':'right'
          emit({type:'input',action,pressed:true})
          if(!active.includes(action)) emit({type:'input',action,pressed:false})
          swipe.current=null
        }} onLostPointerCapture={release}>{view.mode!=='highway'&&button('up','▲','up')}{button('left','◀','left')}{button('right','▶','right')}{view.mode!=='highway'&&button('down','▼','down')}</div>

      <div className="action-pad">{(view.mode!=='hunt'||view.role==='hider') && button('guard',view.mode==='highway'?'ROLL':view.mode==='hunt'?'STEALTH':'GUARD','guard')}{button('special',view.mode==='highway'?'NITRO':view.mode==='roof'?'BOOST':view.mode==='hunt'?'GADGET':'HYPER','special')}{view.mode!=='highway' && (view.mode!=='hunt'||view.role==='seeker') && button('attack',view.mode==='roof'?'MASH':view.mode==='hunt'?'TAG':'JAB','attack')}</div>
    </div>}
  </main>
  {stick && <div className="floating-stick" aria-hidden="true" style={{left:stick.x,top:stick.y,'--dx':stick.dx+'px','--dy':stick.dy+'px'} as CSSProperties}><i/></div>}
  <div className="haptic-bezel-flash" ref={bezel} aria-hidden="true"/>
  {rings.map(ring=><i key={ring.id} aria-hidden="true" className="mash-ring" style={{left:ring.x,top:ring.y}}
    onAnimationEnd={()=>setRings(items=>items.filter(item=>item.id!==ring.id))}/>)}
  </>
}
