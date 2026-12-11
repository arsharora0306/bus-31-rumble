import { Suspense, lazy, useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { fighters, type Fighter } from './assets'
import { Game, meterCost, type Action, type Seat } from './game'
import { Inputs, type InputMethod } from './input'
import { HapticEngine } from './audio/HapticEngine'
import '@fontsource/barlow-condensed/latin-900-italic.css'
import '@fontsource/jetbrains-mono/latin-400.css'
import './style.css'

const Arena = lazy(()=>import('./three').then(module=>({default:module.ArenaScene})))
const roundStep=1/120
const touchDefault=()=>matchMedia('(pointer:coarse)').matches
const attackButtons:[Action,string][]=[['block','GUARD'],['special','SPECIAL'],['light','LIGHT'],['heavy','HEAVY']]

function FighterPicker({seat,value,change,cpu}:{seat:Seat,value:number,change:(value:number)=>void,cpu:boolean}) {
  const fighter=fighters[value]
  const name=seat===0?'Player 1':cpu?'CPU':'Player 2'
  return <div className={'fighter-picker pick-'+seat} style={{'--fighter':fighter.color} as CSSProperties}>
    <label htmlFor={'fighter-'+seat}>{name}</label>
    <img src={'/portraits/'+fighter.id+'.jpeg'} alt="" width="156" height="156"/>
    <select id={'fighter-'+seat} value={value} onChange={e=>change(Number(e.target.value))}>
      {fighters.map((entry,i)=><option key={entry.id} value={i}>{entry.name}</option>)}
    </select>
  </div>
}
function Setup({pair,setPair,cpu,setCpu,start}:{pair:[number,number],setPair:(pair:[number,number])=>void,cpu:boolean,setCpu:(cpu:boolean)=>void,start:()=>void}) {
  return <main className="setup">
    <section className="setup-panel" aria-labelledby="title">
      <h1 id="title">AA <em>FIGHTES</em></h1>
      <div className="fighters">
        <FighterPicker seat={0} value={pair[0]} change={value=>setPair([value,pair[1]])} cpu={cpu}/>
        <span aria-hidden="true" className="versus">VS</span>
        <FighterPicker seat={1} value={pair[1]} change={value=>setPair([pair[0],value])} cpu={cpu}/>
      </div>
      <div className="start-row"><label className="opponent">Opponent <select value={cpu?'cpu':'player'} onChange={e=>setCpu(e.target.value==='cpu')}><option value="cpu">CPU</option><option value="player">Local player</option></select></label><button className="primary" onClick={start}>FIGHT</button></div>
      <details className="controls-help"><summary>Controls</summary>
        <dl>
          <dt>P1 keyboard</dt><dd>WASD · F light · G heavy · H guard · J special</dd>
          <dt>P2 keyboard</dt><dd>Arrows · U light · I heavy · O guard · P special. Also available to P1 against CPU.</dd>
          <dt>Gamepad</dt><dd>Stick or D-pad · Bottom light · Left heavy · Top/L1 guard · Right/R1 special · Start to fight.</dd>
          <dt>Touch</dt><dd>Use the D-pad and four attack buttons for P1. Local P2 uses a keyboard or second gamepad.</dd>
          <dt>Specials</dt><dd>At 40 meter, neutral Special gives Burst, forward or down + Special gives Shockwave, and up + Special gives Launcher.</dd>
        </dl>
      </details>
    </section>
  </main>
}

function Health({fighter,hp,meter,wins,combo,name,seat}:{fighter:Fighter,hp:number,meter:number,wins:number,combo:number,name:string,seat:Seat}) {
  return <section className={'health side-'+seat} style={{'--fighter':fighter.color} as CSSProperties} aria-label={name+' '+fighter.name}>
    <div className="health-label"><span>{name}</span><strong>{fighter.name}</strong><span className="pips" aria-label={wins+' rounds won'}>{[0,1].map(i=><i key={i} className={i<wins?'won':''}/>)}</span></div>
    <div className="health-track" role="progressbar" aria-label={name+' health'} aria-valuenow={hp} aria-valuemin={0} aria-valuemax={100}><i style={{scale:hp/100+' 1'}}/></div>
    <div className={'meter '+(meter>=meterCost?'ready':'')} role="meter" aria-label={name+' special meter'} aria-valuenow={meter} aria-valuemin={0} aria-valuemax={100}><i style={{scale:meter/100+' 1'}}/></div>
    {combo>=2&&<span className="combo">{combo} HIT</span>}
  </section>
}
function Hud({game}:{game:Game}) {
  const [a,b]=game.players
  return <header className="hud">
    <Health seat={0} fighter={fighters[a.fighter]} name="P1" hp={a.hp} meter={a.meter} wins={game.wins[0]} combo={game.phase==='fight'?a.combo:0}/>
    <div className="timer" aria-label="Round timer">{Math.ceil(game.remaining)}</div>
    <Health seat={1} fighter={fighters[b.fighter]} name={game.cpu?'CPU':'P2'} hp={b.hp} meter={b.meter} wins={game.wins[1]} combo={game.phase==='fight'?b.combo:0}/>
  </header>
}

function TouchControls({inputs,meter}:{inputs:Inputs,meter:number}) {
  const [pointers,setPointers]=useState(new Map<number,Action[]>())
  const write=(id:number,actions:Action[])=>{
    inputs.touch(id,actions)
    setPointers(old=>{
      const next=new Map(old)
      if(actions.length) next.set(id,actions);else next.delete(id)
      return next
    })
  }
  useEffect(()=>()=>{for(const id of active.current) inputs.touch(id,[])},[inputs])
  const active=useRef(new Set<number>())
  const held=(action:Action)=>[...pointers.values()].some(actions=>actions.includes(action))
  function capture(event:PointerEvent<HTMLElement>){
    if(event.button!==0) return false
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    active.current.add(event.pointerId)
    return true
  }
  function release(event:PointerEvent<HTMLElement>){
    active.current.delete(event.pointerId)
    write(event.pointerId,[])
  }
  function steer(event:PointerEvent<HTMLDivElement>){
    if(!active.current.has(event.pointerId)) return
    const bounds=event.currentTarget.getBoundingClientRect()
    const dx=(event.clientX-bounds.left)/bounds.width-.5
    const dy=(event.clientY-bounds.top)/bounds.height-.5
    const next:Action[]=[]
    if(Math.abs(dx)>.13) next.push(dx<0?'left':'right')
    if(Math.abs(dy)>.13) next.push(dy<0?'up':'down')
    write(event.pointerId,next)
  }
  return <div className="touch-controls">
    <div className="dpad" role="group" aria-label="Directional pad" onPointerDown={e=>{if(capture(e)) steer(e)}} onPointerMove={steer} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      {([['up','▲'],['left','◀'],['right','▶'],['down','▼']] as const).map(([action,label])=><span key={action} className={action+(held(action)?' held':'')} aria-hidden="true">{label}</span>)}
    </div>
    <div className="attack-pad">
      {attackButtons.map(([action,label])=><button key={action} tabIndex={-1} className={action+(held(action)?' held':'')+(action==='special'&&meter>=meterCost?' ready':'')}
        onPointerDown={e=>{if(capture(e)) write(e.pointerId,[action])}} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>{label}</button>)}
    </div>
  </div>
}

function App() {
  const [pair,setPair]=useState<[number,number]>([0,2])
  const [cpu,setCpu]=useState(true)
  const [game,setGame]=useState<Game>()
  const [method,setMethod]=useState<InputMethod>(()=>touchDefault()?'touch':'keyboard')
  const [touchMode,setTouchMode]=useState<'auto'|'on'|'off'>('auto')
  const [haptics]=useState(()=>new HapticEngine())
  const [,refresh]=useState(0)
  const command=useRef<()=>void>(()=>{})
  const [inputs]=useState(()=>new Inputs(setMethod,()=>command.current()))
  const [matchId,setMatchId]=useState(0)
  const arenaReady=useRef(false)
  const markReady=useCallback(()=>{arenaReady.current=true},[])
  const showTouch=touchMode==='on'||touchMode==='auto'&&method==='touch'

  function start() {
    haptics.unlock()
    haptics.reset()
    inputs.clear()
    const next=new Game(pair,cpu,cue=>haptics.play(cue))
    arenaReady.current=false
    inputs.game=next
    setMatchId(id=>id+1)
    setGame(next)
  }
  function nextRound() {
    if(!game || game.phase==='fight') return
    haptics.unlock()
    haptics.reset()
    inputs.clear()
    game.next()
    refresh(value=>value+1)
  }
  function exit() {
    haptics.reset()
    inputs.clear()
    inputs.game=undefined
    setGame(undefined)
  }
  command.current=()=>{if(!game) start(); else nextRound()}
  useEffect(()=>{
    function down(event:KeyboardEvent){
      if(event.code==='Enter' && inputs.game && inputs.game.phase!=='fight' && (event.target===document.body || event.target===document.documentElement)){
        event.preventDefault()
        if(!event.repeat) command.current()
      }
      inputs.key(event,true)
    }
    function up(event:KeyboardEvent){inputs.key(event,false)}
    function clear(){inputs.clear();haptics.reset()}
    function visibility(){if(document.hidden) clear()}
    function unlock(){haptics.unlock()}
    window.addEventListener('keydown',down)
    window.addEventListener('keyup',up)
    window.addEventListener('blur',clear)
    document.addEventListener('visibilitychange',visibility)
    document.addEventListener('pointerup',unlock,true)
    let frame=0, last=0, debt=0, painted=0
    function loop(now:number){
      inputs.poll()
      const match=inputs.game
      if(match && arenaReady.current && !document.hidden){
        debt+=Math.min(.05,(now-(last||now))/1000)
        while(debt>=roundStep){match.tick(roundStep);debt-=roundStep}
        if(now-painted>=33){painted=now;refresh(value=>value+1)}
      } else debt=0
      last=now
      frame=requestAnimationFrame(loop)
    }
    frame=requestAnimationFrame(loop)
    return ()=>{
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown',down)
      window.removeEventListener('keyup',up)
      window.removeEventListener('blur',clear)
      document.removeEventListener('visibilitychange',visibility)
      document.removeEventListener('pointerup',unlock,true)
      haptics.dispose()
    }
  },[inputs,haptics])

  if(!game) return <Setup pair={pair} setPair={setPair} cpu={cpu} setCpu={setCpu} start={start}/>
  const winner=game.winner===-1?'Draw':fighters[game.players[game.winner].fighter].name+' wins'
  return <main className={'fight '+(showTouch?'has-touch':'')} onPointerDown={e=>{if(e.pointerType==='touch' && !e.defaultPrevented && e.target instanceof Element && !e.target.closest('button')) setMethod('touch')}}>
    <Suspense fallback={<div className="arena arena-loading" aria-label="Loading arena"/>}><Arena key={matchId} game={game} onReady={markReady}/></Suspense>
    <Hud game={game}/>
    {showTouch && game.phase==='fight' && <TouchControls inputs={inputs} meter={game.players[0].meter}/>}
    {game.phase==='fight'&&<button className="touch-toggle" type="button" aria-pressed={showTouch} onClick={()=>setTouchMode(showTouch?'off':'on')}>Touch controls</button>}
    {game.phase!=='fight'&&<div className="result" role="region" aria-label="Round result">
      <div className="result-panel">
        <p>{game.outcome}</p><h2>{winner}</h2>
        <button autoFocus className="primary" onClick={nextRound}>{game.phase==='match'?'REMATCH':game.winner===-1?'REPLAY ROUND':'NEXT ROUND'}</button>
        <button className="secondary" onClick={exit}>Fighter select</button>
      </div>
    </div>}
  </main>
}

createRoot(document.getElementById('root')!).render(<App/>)
