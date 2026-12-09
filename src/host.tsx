import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { DataConnection } from 'peerjs'
import { QRCodeSVG } from 'qrcode.react'
import gsap from 'gsap'
import { fighters, stages } from './assets'
import { music, sound, toggleSound, unlockAudio } from './audio/SoundEngine'
import { Game, perks } from './game'
import { actions, signaling, crowdItems, newRoom, peerId, send, type Action, type Crowd, type Reply, type Seat, type Signal } from './net'
import { HuntStage, RoomRules } from './arcade-view'
import { modes } from './arcade'
import { ArenaScene, DepotScene, DropScene, SprintScene, VersusScene } from './three'
import { Brand, FighterSelect, Portrait, PortraitTiles, StageStrip, theme } from './ui'

type Member = {seat:Seat, token:string, link:DataConnection, last:string, recent:number, seen:number, sentAt:number}
const controls: Record<string,[number,Action]> = {
  KeyA:[0,'left'],KeyD:[0,'right'],KeyW:[0,'up'],KeyS:[0,'down'],KeyF:[0,'attack'],KeyG:[0,'special'],KeyH:[0,'guard'],
  ArrowLeft:[1,'left'],ArrowRight:[1,'right'],ArrowUp:[1,'up'],ArrowDown:[1,'down'],KeyJ:[1,'attack'],KeyK:[1,'special'],KeyL:[1,'guard'],
}
function Broadcast({game, members}: {game:Game,members:Map<string,Member>}) {
  useEffect(()=>{
    const timer=setInterval(()=>{
      const now=performance.now()
      for(const member of members.values()) {
        if(now-member.seen>12000){member.link.close();continue}
        if(now-member.seen>2200 && member.seat!=='crowd' && !game.local) game.release(member.seat)
        const p=member.seat==='crowd' ? undefined : game.players[member.seat]
        const reply:Reply={type:'view',view:{mode:game.mode,fighter:p?.fighter,hp:p?Math.round(p.hp):undefined,hyperReady:game.mode==='ring'&&p?p.hyper>=100:undefined,beat:game.mode==='roof'?game.onBeat:undefined,tiles:game.mode==='blitz'?p?.tiles:undefined,selected:game.mode==='blitz'?p?.selected:undefined,role:game.mode==='hunt'&&p?(member.seat===game.hunt.seeker?'seeker':'hider'):undefined,perks:game.mode==='draft'?perks:undefined,draft:game.mode==='draft'?(member.seat===game.draftSeat?p?.draft:0):undefined}}
        const stamp=JSON.stringify(reply)
        if((stamp!==member.last || now-member.sentAt>1000) && send(member.link,reply)){member.last=stamp;member.sentAt=now}
      }
    },100)
    return ()=>clearInterval(timer)
  },[game,members])
  return null
}
function validSignal(raw:unknown): raw is Signal {
  if(!raw || typeof raw!=='object') return false
  const s=raw as Signal
  if(s.type==='heartbeat') return true
  if(s.type==='input') return actions.includes(s.action) && typeof s.pressed==='boolean'
  if(s.type==='crowd') return Object.hasOwn(crowdItems,s.item)
  return (s.type==='pick' || s.type==='perk' || s.type==='tile') && Number.isInteger(s.index) && s.index>=0 && s.index<10
}
function Hud({game}:{game:Game}) {
  const sprint=game.mode==='highway'
  const blitz=game.mode==='blitz'
  const seconds=Math.max(0,Math.ceil((blitz?30:45)-game.stageTime))
  const rounds=game.mode==='roof'?3:2
  return <header className="fight-hud">
    {game.players.map((p,i)=><div key={i} className={'fight-side side-'+i} style={theme(i?'#00e7ff':'#ff244c')}>
      <Portrait id={fighters[p.fighter].id} className="fight-portrait"/>
      <div className="fighter-gauges"><strong>{fighters[p.fighter].name}</strong>
        {sprint ? <div className="sprint-counter"><span>◈ {game.sprinters[i].coins}</span><span>{Math.floor(game.sprinters[i].distance)} m</span></div> : !blitz &&
          <><div className="fight-health" role="meter" aria-label={fighters[p.fighter].name+' health'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.hp)}>
            <i className="after-hit" style={{width:p.ghost+'%'}}/><i className="life-now" style={{width:p.hp+'%'}}/>
          </div><div className="hyper-flames" aria-label="Hyper charge">{[0,1,2].map(segment=><i key={segment}><b style={{width:Math.min(100,Math.max(0,p.hyper*3-segment*100))+'%'}}/></i>)}</div></>}
      </div>
    </div>)}
    <div className="fight-clock"><small>{sprint?'CHASE':blitz?'BLITZ':'ROUND'}</small><strong>{seconds}</strong>
      {!sprint&&!blitz&&<div className="round-pips">{game.rounds.map((n,i)=><span key={i} style={theme(i?'#00e7ff':'#ff244c')}>{Array.from({length:rounds},(_,j)=><i key={j} className={j<n?'lit':''}/>)}</span>)}</div>}
    </div>
  </header>
}
function CharacterSelect({game,confirm,back,refresh}:{game:Game,confirm:()=>void,back:()=>void,refresh:()=>void}) {
  const [side,setSide]=useState(0)
  const pair=[fighters[game.players[0].fighter],fighters[game.players[1].fighter]] as const
  return <section className="character-select">
    <VersusScene pair={[...pair]}/>
    <button className="button outline char-back" onClick={back}>← ROOM</button>
    <div className="versus-mark" aria-hidden="true">VS</div>
    <div className="char-deck"><div className="char-nameplates">{pair.map((fighter,i)=><button key={i} onClick={()=>setSide(i)} aria-pressed={side===i} style={theme(i?'#00e7ff':'#ff244c')}><small>P{i+1}</small>{fighter.name}</button>)}</div>
      <div className="portrait-ribbon" aria-label={'Choose player '+(side+1)+' fighter'}>{fighters.map((fighter,i)=><button key={fighter.id} aria-label={fighter.name} aria-pressed={game.players[side].fighter===i} onClick={()=>{game.signal(side,{type:'pick',index:i});refresh()}}><Portrait id={fighter.id}/></button>)}</div>
      <button className="button primary" onClick={confirm}>LOCK IN ↗</button>
    </div>
  </section>
}
function LocalTouch({game}:{game:Game}) {
  const controls=game.mode==='highway' ? actions.filter(action=>['left','right','guard','special'].includes(action)) : actions
  const labels={left:'◀',right:'▶',up:'▲',down:'▼',guard:'GUARD',attack:'HIT',special:'HYPER'}
  if(game.mode==='highway') Object.assign(labels,{guard:'ROLL',special:'POWER'})
  if(game.mode==='hunt') Object.assign(labels,{guard:'STEALTH',attack:'TAG',special:'GADGET'})
  return <div className="local-touch" aria-label="Local touch controls">{(game.cpu?[0]:[0,1]).map(seat=><div key={seat}>
    {controls.map(action=><button key={action} className="button outline"
      onPointerDown={event=>{
        try {event.currentTarget.setPointerCapture(event.pointerId)} catch {return}
        game.signal(seat,{type:'input',action,pressed:true})
      }}
      onLostPointerCapture={()=>game.signal(seat,{type:'input',action,pressed:false})}
      onPointerUp={()=>game.signal(seat,{type:'input',action,pressed:false})}
      onPointerCancel={()=>game.signal(seat,{type:'input',action,pressed:false})}
      >{labels[action]}</button>)}
  </div>)}</div>
}
function StoryOverlay({time,skip}:{time:number,skip:()=>void}) {
  const act=time<3.3 ? 1 : time<6.2 ? 2 : 3
  const slate=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    if(act!==3 || !slate.current) return
    const intro=gsap.fromTo(slate.current,{xPercent:-35,scale:1.32,rotate:-10,opacity:0},{xPercent:0,scale:1,rotate:-5,opacity:1,duration:.42,ease:'power4.out'})
    return ()=>{intro.revert()}
  },[act])
  const subtitle=act===1 ? (time<1.6?'Kharar to Chitkara. Anybody saving the back seat?':'Same seats. Same chaos.') :
    act===2 ? 'Did anybody else see that?' : 'CHITKARA RUMBLE.'
  return <>
    {time<1.25 && <div className="battle-ready" aria-hidden="true">GET READY FOR THE NEXT BATTLE</div>}
    <div className="story-top"><small>ROUTE 31 / KHARAR TO CHITKARA</small><button className="button outline" onClick={skip}>SKIP STORY ↗</button></div>
    <div ref={slate} className={'story-subtitle '+(act===3?'story-slash':'')}><small>ACT 0{act}</small><strong>{subtitle}</strong></div>
  </>
}
export function Host() {
  const [game]=useState(()=>new Game())
  const [room,setRoom]=useState(newRoom)
  const [status,setStatus]=useState('Opening room…')
  const [online,setOnline]=useState(false)
  const [count,setCount]=useState({players:0,crowd:0})
  const [,refresh]=useState(0)
  const [audio,setAudio]=useState(true)
  const [localDuel,setLocalDuel]=useState(false)
  const [selecting,setSelecting]=useState<boolean|null>(null)
  const [copied,setCopied]=useState(false)
  const members=useRef(new Map<string,Member>())
  const copiedAt=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)

  useEffect(()=>{
    const connected=members.current
    const reservations=new Map<string,{seat:0|1,expires:number}>()
    let alive=true
    let reroll:ReturnType<typeof setTimeout>
    setOnline(false)
    setStatus('Opening room…')
    const recount=()=>{
      const list=[...connected.values()]
      setCount({players:list.filter(m=>m.seat!=='crowd').length,crowd:list.filter(m=>m.seat==='crowd').length})
    }
    const stop=signaling(peerId(room),{
      ready(){setOnline(true);setStatus('Room online')},
      waiting(){setOnline(false);setStatus('Signaling unavailable. Retrying… Local play is ready.')},
      unavailable(){setOnline(false);setStatus('WebRTC unavailable. Local play is ready.')},
      collision(){setOnline(false);setStatus('Room code in use. Generating another…');reroll=setTimeout(()=>setRoom(newRoom()),300)},
      setup(peer){
        peer.on('connection',link=>{
          const handshake=setTimeout(()=>link.close(),15000)
          link.on('open',()=>{
            clearTimeout(handshake)
            if(!alive) {link.close();return}
            const metadata=link.metadata as {token?:string,preference?:string}|undefined
            const token=metadata?.token
            if(typeof token!=='string' || !/^[0-9a-f]{32}$/.test(token)){link.close();return}
            const old=[...connected.values()].find(m=>m.token===token)
            const reservation=reservations.get(token)
            if(old) {
              connected.delete(old.link.peer)
              if(old.seat!=='crowd') game.release(old.seat)
              old.link.close()
            }
            const free=(index:Seat)=>![...connected.values()].some(m=>m.seat===index) &&
              ![...reservations].some(([key,r])=>key!==token && r.seat===index && r.expires>Date.now())
            const desired=metadata?.preference==='2' ? 1 : 0
            let seat:Seat='crowd'
            if(metadata?.preference!=='crowd' && !game.local) {
              if(old?.seat!==undefined && old.seat!=='crowd' && free(old.seat)) seat=old.seat
              else if(reservation && free(reservation.seat)) seat=reservation.seat
              else if(free(desired)) seat=desired
              else if(free(desired===0?1:0)) seat=desired===0?1:0
            }
            if(seat!=='crowd') reservations.delete(token)
            for(const [key,r] of reservations) if(r.expires<Date.now()) reservations.delete(key)
            connected.set(link.peer,{seat,token,link,last:'',recent:-Infinity,seen:performance.now(),sentAt:0})
            send(link,{type:'welcome',seat,token})
            recount()
          })
          link.on('data',raw=>{
            const member=connected.get(link.peer)
            if(!member || member.link!==link || !validSignal(raw)) return
            member.seen=performance.now()
            if(raw.type==='heartbeat') return
            if(member.seat==='crowd') {
              if(raw.type==='crowd' && performance.now()-member.recent>280) {member.recent=performance.now();game.crowd(raw.item)}
            } else if(raw.type!=='crowd' && !game.local) game.signal(member.seat,raw)
            if(game.mode==='lobby') refresh(n=>n+1)
          })
          function disconnect() {
            const member=connected.get(link.peer)
            if(!member || member.link!==link) return
            connected.delete(link.peer)
            if(member.seat!=='crowd') {
              game.release(member.seat)
              reservations.set(member.token,{seat:member.seat,expires:Date.now()+60000})
            }
            recount()
          }
          let iceTimeout:ReturnType<typeof setTimeout>
          link.on('iceStateChanged',state=>{
            clearTimeout(iceTimeout)
            if(state==='disconnected') iceTimeout=setTimeout(()=>link.close(),4500)
          })
          link.on('close',()=>{clearTimeout(handshake);clearTimeout(iceTimeout);disconnect()})
          link.on('error',()=>{clearTimeout(handshake);clearTimeout(iceTimeout);disconnect();link.close()})
        })
      },
    })
    game.setImpact((seat,event)=>{
      for(const member of connected.values()) if(member.seat===seat) send(member.link,{type:'haptic',event})
    })
    return ()=>{alive=false;clearTimeout(reroll);connected.clear();game.release();stop()}
  },[room,game])

  useEffect(()=>{
    let frame=0
    let previous=performance.now()
    let published=0
    function tick(now:number) {
      const mode=game.mode
      const delta=(now-previous)/1000
      previous=now
      if(game.mode==='story') game.tick(delta)
      else {
        let remaining=Math.min(delta,.25)
        while(remaining>0) {
          const step=Math.min(remaining,.04)
          game.tick(step)
          remaining-=step
        }
      }
      if(game.mode!==mode || (game.mode!=='lobby' && now-published>=65)) {
        published=now;refresh(n=>n+1)
      }
      frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    function keyboard(e:KeyboardEvent,pressed:boolean) {
      const control=controls[e.code]
      if(!game.local || !control || (e.target instanceof HTMLElement && /INPUT|SELECT/.test(e.target.tagName)) || (control[0]===1 && game.cpu)) return
      if(!['ring','roof','highway','hunt'].includes(game.mode)) return
      e.preventDefault()
      game.signal(control[0],{type:'input',action:control[1],pressed})
    }
    const down=(e:KeyboardEvent)=>keyboard(e,true)
    const up=(e:KeyboardEvent)=>keyboard(e,false)
    const blur=()=>{if(game.local) game.release()}
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur)
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);clearTimeout(copiedAt.current)}
  },[game])
  const mode=game.mode
  useEffect(()=>{
    music(mode!=='lobby' && mode!=='victory')
    return ()=>music(false)
  },[mode])
  useEffect(()=>{
    if (mode!=='story') return
    sound('engine')
    const engine=setInterval(()=>sound('engine'),780)
    const zap=setTimeout(()=>sound('zap'),3250)
    return ()=>{clearInterval(engine);clearTimeout(zap)}
  },[mode])
  function start(local:boolean) { unlockAudio();game.start(local,!localDuel);refresh(n=>n+1) }
  const url=(seat:string)=>location.origin+'/play/'+room+'?slot='+(seat==='crowd'?'SPECTATOR':'P'+seat)
  async function copy() {
    try {await navigator.clipboard.writeText(location.origin+'/play/'+room);setCopied(true);clearTimeout(copiedAt.current);copiedAt.current=setTimeout(()=>setCopied(false),1500)}
    catch {setStatus('Use the room code to join manually.')}
  }
  const stage=stages[modes.indexOf(game.course[game.stage])]
  const full=['story','drop','ring','roof','highway','blitz','hunt'].includes(mode)
  const pair=game.players.map(p=>fighters[p.fighter]) as [typeof fighters[number],typeof fighters[number]]
  if(selecting!==null && mode==='lobby') return <main className="host"><Broadcast game={game} members={members.current}/><CharacterSelect game={game} back={()=>setSelecting(null)} refresh={()=>refresh(n=>n+1)} confirm={()=>{setSelecting(null);start(selecting)}}/></main>
  return <main className={'host '+mode}>
    <Broadcast game={game} members={members.current}/>
    {!full&&<header className="masthead shell"><Brand/><div className="host-nav"><span className="room-chip">ROOM {room} / {count.crowd} CROWD</span><button className="sound-toggle" onClick={()=>setAudio(toggleSound())}>SOUND {audio?'ON':'OFF'}</button></div></header>}
    {mode==='lobby' ? <section className="shell lobby-content">
      <div className="lobby-depot"><DepotScene pair={pair}/></div><div className="lobby-intro"><div className="eyebrow"><span className={online?'signal online':'signal'}/>{status}</div><h1>CUSTOM <em>ROOM.</em></h1><div className="squad-dock">{count.players}/2 READY · {count.crowd} SPECTATORS · ♛ {game.streak}</div><p>Scan a seat to use your phone as a controller. More friends can join the live crowd.</p></div>
      <div className="room-heading"><div><small>ROOM CODE</small><strong>{room}</strong></div><button className="button outline" onClick={()=>void copy()}>{copied?'LINK COPIED':'COPY INVITE ↗'}</button></div>
      <RoomRules rules={game.rules} onChange={rules=>{game.rules=rules;refresh(n=>n+1)}}/>
      <div className="qr-grid">{[{seat:'1',name:'PLAYER 1',color:'#ff1744'},{seat:'2',name:'PLAYER 2',color:'#00f5ff'},{seat:'crowd',name:'LIVE CROWD',color:'#ffd600'}].map((q,i)=><div className="qr-card" key={q.seat} style={theme(q.color)}>
        <h2>{q.name}</h2><a href={url(q.seat)} target="_blank" rel="noreferrer" className="qr-code" aria-label={'Open '+q.name+' controller'}><QRCodeSVG value={url(q.seat)} size={132} marginSize={3} level="M"/></a>
        {i<2 ? <FighterSelect label="FIGHTER" value={game.players[i].fighter} onPick={index=>{game.signal(i,{type:'pick',index});refresh(n=>n+1)}}/> : <p>Throw snacks, honk and react.</p>}
      </div>)}</div>
      <div className="lobby-actions"><button className="button primary" disabled={count.players<2} onClick={()=>setSelecting(false)}>START MATCH ↗ <small>{count.players}/2 PLAYERS</small></button>
        <button className="button outline" onClick={()=>setSelecting(true)}>SOLO / LOCAL TEST MODE</button><label><input type="checkbox" checked={localDuel} onChange={e=>setLocalDuel(e.target.checked)}/> Two local players</label></div>
      <StageStrip/>
    </section> : <section className={full?"match full-match":"shell match"}>
      {!full&&<div className="match-top"><div className="eyebrow" style={theme(stage.color)}>STAGE 0{game.stage+1} / {stage.name}</div><span>{game.local?'LOCAL PLAY':count.players+'/2 PHONES'} {game.mode==='highway' && ' / KHARAR → CHITKARA'}</span></div>}
      <div className={'arena '+mode}>
        {(['story','ring','roof'] as string[]).includes(mode) && <ArenaScene game={game}/>}
        {(['ring','roof','highway','blitz'].includes(mode)) && <Hud game={game}/>}
        {mode==='roof' && <i className="beat-pulse" aria-hidden="true" style={{'--beat':Math.abs(game.stageTime*2.2-Math.round(game.stageTime*2.2))} as CSSProperties}/>}
        {mode==='drop' && <DropScene stage={game.stage} time={game.stageTime}/> }
        {mode==='story' && <StoryOverlay time={game.stageTime} skip={()=>{game.finishStory();refresh(n=>n+1)}}/>}
        {mode==='highway' && <SprintScene game={game}/>}
        {mode==='blitz' && <><VersusScene pair={pair} game={game}/>
          {!game.cutUntil && <div className="blitz-grids">{game.players.map((p,i)=><PortraitTiles key={i} id={pair[i].id} tiles={p.tiles} selected={p.selected} label={'Player '+(i+1)+' portrait tiles'} choose={game.local&&(!game.cpu||i===0)?index=>game.signal(i,{type:'tile',index}):undefined}/>)}</div>}
        </>}
        {mode==='hunt' && <HuntStage game={game}/>}
        {mode==='draft' && <div className="intermission"><div className="eyebrow">BETWEEN ROUNDS / {Math.max(0,Math.ceil(12-game.stageTime))}S</div><h2>CHITKARA <em>PERK DRAFT.</em></h2>
          <div className="draft-panels">{game.players.map((p,i)=><div key={i}><h3>{fighters[p.fighter].name}</h3><div className="draft-buttons">
            {perks.map((perk,index)=><button key={perk} className={'button outline '+(p.draft===index?'chosen':'')} disabled={!game.local || (i===1 && game.cpu) || i!==game.draftSeat || p.draft!==-1}
              onClick={()=>game.signal(i,{type:'perk',index})}>{perk}</button>)}</div></div>)}</div><p>Choose a comeback perk for the player who lost the round.</p></div>}
        {mode==='victory' && <><div className="winner-scene"><DepotScene champion pair={game.winner<0?pair:[pair[game.winner]]}/></div><div className="intermission victory-panel"><div className="eyebrow">BOOYAH // CHITKARA CHAMPION</div><h2>{game.winner<0 ? <em>DRAW.</em> : <>{fighters[game.players[game.winner].fighter].name} <em>WINS.</em></>}</h2>
          <div className="score-report">{game.stages.map((seat,i)=><div key={i}><span>{stages[modes.indexOf(game.course[i])].name}</span><strong>{seat<0?'Draw':fighters[game.players[seat].fighter].name}</strong></div>)}</div>
          {game.winner>=0 && <small className="champion-mvp">{game.course[game.stages.lastIndexOf(game.winner)]==='highway'?'KHARAR HIGHWAY MENACE':game.players[game.winner].fighter===1?'TAPPU SPAMMER':game.course[game.stages.lastIndexOf(game.winner)]==='roof'?'FINGER CRAMP KING':'ROUTE 31 MVP'}</small>}
          <p>PLAYER 1 STREAK {game.streak} / BEST {game.best}</p><button className="button primary" onClick={()=>{
            ;[game.players[0].fighter,game.players[1].fighter]=[game.players[1].fighter,game.players[0].fighter]
            for(const member of members.current.values()) if(member.seat!=='crowd'){
              member.seat=member.seat===0?1:0
              send(member.link,{type:'welcome',seat:member.seat,token:member.token})
            }
            start(game.local)
          }}>PLAY AGAIN (SWAP SIDES) ↗</button> <button className="button outline" onClick={()=>{game.local=false;game.enter('lobby');refresh(n=>n+1)}}>ROOM LOBBY</button></div></>}

        {game.banner && game.bannerUntil>game.elapsed && <div className="ko-banner">{game.banner}</div>}
        {game.players.map((p,i)=>game.elapsed-p.specialAt<.6&&<div key={i} className={'hyper-cut-in cut-'+i}><Portrait id={fighters[p.fighter].id}/></div>)}
        <div className="arena-popups">{game.popups.map(p=><strong key={p.id} style={{left:50+p.x*8+'%',top:66-p.y*13+'%',color:p.color,opacity:Math.min(1,(p.expires-game.elapsed)*2)}}>{p.text}</strong>)}</div>
        <div key={mode+game.stage+game.huntHeat} className="stage-wipe" aria-hidden="true"/>
      </div>
      {game.local && ['ring','roof','highway','hunt'].includes(mode) && <LocalTouch game={game}/>}
      {!full && <StageStrip active={modes.indexOf(game.course[game.stage])}/>}
    </section>}
  </main>
}
