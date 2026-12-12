import { cycleCamera, cameraLabels, useCameraMode } from '../../engine/camera'
import { TrainingPanel } from './TrainingPanel'
import { DebugOverlay } from './DebugOverlay'
import { telemetry } from '../../engine/telemetry'
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { motion } from 'framer-motion'
import { fighters } from '../../assets'
import { audio } from '../../audio/SoundEngine'
import { meterCost, type Game, type Seat } from '../../engine/combat'
import type { Inputs, InputMethod } from '../../engine/input'
import { useFight } from '../../engine/store'
import { TouchControls } from './TouchControls'

const Arena=lazy(()=>import('../../scenes/ArenaScene').then(m=>({default:m.ArenaScene})))
function Health({game,seat}:{game:Game,seat:Seat}){
  const p=game.players[seat],f=fighters[p.fighter]
  const [trail,setTrail]=useState(p.hp)
  useEffect(()=>{
    if(p.hp>=trail){setTrail(p.hp);return}
    const timer=setTimeout(()=>setTrail(p.hp),320)
    return ()=>clearTimeout(timer)
  },[p.hp,trail])
  const name=seat===0?'P1':game.cpu?'CPU':'P2'
  const rage=p.meter>=100||p.hp>0&&p.hp<30&&!p.rageUsed
  return <section className={'health health-'+seat} aria-label={name+' '+f.name} style={{'--fighter':seat===0?'#e5b372':'#bd5245'} as CSSProperties}>
    <div className="health-label"><span>{name}</span><strong>{f.name}</strong>{game.mode!=='survival'&&<span className="pips" aria-label={game.wins[seat]+' rounds won'}>{[0,1].map(i=><i key={i} className={i<game.wins[seat]?'won':''}/>)}</span>}</div>
    <div className="health-track" role="progressbar" aria-label={name+' health'} aria-valuenow={p.hp} aria-valuemin={0} aria-valuemax={100}><i className="damage-trail" style={{scale:trail/100+' 1'}}/><i style={{scale:p.hp/100+' 1'}}/></div>
    <div className={'meter '+(rage?'rage-ready':'')} role="meter" aria-label={name+' Rage'} aria-valuenow={p.meter} aria-valuemin={0} aria-valuemax={100}><i style={{scale:p.meter/100+' 1'}}/></div>
    {rage&&game.phase==='fight'&&<span className="rage-label">RAGE</span>}
    {p.combo>=2&&game.phase==='fight'&&<span className="combo">{p.combo} HIT · {p.comboDamage} DMG</span>}
  </section>
}
export function FightScreen({game,inputs,method,uploads,exit,changeFighters,command}:{game:Game,inputs:Inputs,method:InputMethod,uploads:[string|undefined,string|undefined],exit:()=>void,changeFighters:()=>void,command:React.MutableRefObject<()=>void>}){
  useFight(s=>s.frame)
  const cameraIndex=useCameraMode(s=>s.index)
  const [touch,setTouch]=useState<'auto'|'on'|'off'>('auto')
  const [intro,setIntro]=useState(true)
  const arenaReady=useRef(false), resume=useRef(false), lastStep=useRef(0)
  const startTime=useRef(0)
  const markReady=useCallback(()=>{arenaReady.current=true},[])
  const showTouch=game.mode!=='party'&&(touch==='on'||touch==='auto'&&method==='touch')
  const announce=useCallback(()=>{
    audio.play('crowd');audio.play('bell');audio.announce('Round '+game.round+'. Fight!')
    startTime.current=performance.now()+900
    setIntro(true);resume.current=false
  },[game])
  function next(){
    if(game.phase==='fight') return
    game.next();inputs.clear();announce()
    useFight.setState({screen:'MATCH_3D'})
    useFight.setState(s=>({frame:s.frame+1}))
  }
  command.current=next
  useEffect(()=>{
    announce()
    let raf=0,previous=0,accumulator=0,draw=0
    function tick(now:number){
      inputs.poll()
      if(arenaReady.current && !document.hidden){
        if(!resume.current && now>=startTime.current){resume.current=true;setIntro(false)}
        if(resume.current){
          accumulator+=Math.min(.05,(now-(previous||now))/1000)
          while(accumulator>=1/120){game.tick(1/120);telemetry.ticks++;accumulator-=1/120}
          if(game.phase!=='fight'&&useFight.getState().screen!=='POST_MATCH')useFight.setState({screen:'POST_MATCH'})
          if(game.phase==='fight'&&game.clock-lastStep.current>.19&&game.players.some(p=>p.move==='run')){
            lastStep.current=game.clock;audio.play('step')
          }
          if(now-draw>=32){draw=now;useFight.setState(s=>({frame:s.frame+1}))}
        }
      } else accumulator=0
      previous=now
      raf=requestAnimationFrame(tick)
    }
    raf=requestAnimationFrame(tick)
    const down=(e:KeyboardEvent)=>{
      if(e.code==='KeyC'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!(e.target instanceof HTMLInputElement)&&!(e.target instanceof HTMLSelectElement)){e.preventDefault();cycleCamera();return}
      if(e.code==='Enter'&&game.phase!=='fight'&&e.target===document.body){e.preventDefault();if(!e.repeat) command.current()}
      else inputs.key(e,true)
    }
    const up=(e:KeyboardEvent)=>inputs.key(e,false)
    const clear=()=>{inputs.clear()}
    const visibility=()=>{if(document.hidden) clear()}
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear)
    document.addEventListener('visibilitychange',visibility)
    return ()=>{
      cancelAnimationFrame(raf);inputs.clear()
      window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear)
      document.removeEventListener('visibilitychange',visibility)
    }
  },[announce,command,game,inputs])
  const finish=game.finishUntil>game.elapsed
  const label=game.finishLabel
  const winner=game.mode==='survival'&&game.streak>=3?'RAGE RUSH CLEARED':game.mode==='arcade'&&game.phase==='match'&&game.wins[0]>=2?'GAUNTLET CLEARED':game.winner<0?'DRAW':fighters[game.players[game.winner].fighter].name.toUpperCase()+' WINS'
  return <main className={'fight '+(showTouch?'has-touch':'')}>
    <button className="camera-switch utility" onClick={cycleCamera}>C · {cameraLabels[cameraIndex]}</button>
    <Suspense fallback={<div className="arena arena-loading" aria-label="Loading arena"/>}><Arena game={game} onReady={markReady} uploads={uploads}/></Suspense>
    {game.mode==='training'&&<TrainingPanel game={game} exit={exit} reset={()=>{inputs.clear();game.resetTraining()}}/>}<DebugOverlay/><header className="hud"><Health game={game} seat={0}/><div className={'timer tabular-nums '+(game.remaining<=10?'low-time':'')} aria-label="Round timer">{String(Math.ceil(game.remaining)).padStart(2,'0')}</div><Health game={game} seat={1}/></header>
    {game.mode==='arcade'&&!finish&&<div className="streak">GAUNTLET {game.gauntlet}/3</div>}
    {game.mode==='survival'&&<div className="streak">STREAK {game.streak}{game.modifier&&<span>{game.modifier}</span>}</div>}
    {game.suddenDeath&&!finish&&<div className="sudden-label">SUDDEN DEATH</div>}
    {game.players.some(p=>p.counterUntil>game.elapsed)&&<div className="counter-label">COUNTER HIT</div>}
    {game.players.some(p=>p.guardBreakUntil>game.elapsed)&&<div className="guard-break-label">GUARD BREAK</div>}
    {game.core&&!finish&&game.phase==='fight'&&<div className="core-label">POWER CORE</div>}
    {intro&&<div className="fight-call" role="status"><small>ROUND {game.round}</small><strong>FIGHT</strong></div>}
    {finish&&<div className={'fight-call finish '+(label==='K.O.'?'':'power-judgment')} role="status"><strong>{label==='K.O.'?'K.O.!':'TIME OVER'}</strong>{label!=='K.O.'&&<small>POWER JUDGMENT</small>}</div>}
    {!finish&&game.cinematicUntil>game.elapsed&&game.phase==='fight'&&<div className="rage-cut" aria-hidden="true">{game.rageSeat!==undefined&&<span>RAGE OVERDRIVE</span>}</div>}
    {showTouch&&game.phase==='fight'&&<TouchControls send={keys=>inputs.touch(keys)} ready={game.players[0].meter>=meterCost||game.players[0].hp<30}/>}
    {game.phase==='fight'&&game.mode!=='party'&&matchMedia('(pointer: coarse)').matches&&<button className="touch-toggle utility" type="button" aria-pressed={showTouch} onClick={()=>setTouch(showTouch?'off':'on')}>Touch controls</button>}
    {game.phase!=='fight'&&<div className="result"><motion.div className="result-panel" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}}>
      <p>{game.outcome}</p><h2>{winner}</h2>
      {game.mode==='survival'&&<p>{game.streak} KOs{game.phase==='round'&&game.modifier?' · '+game.modifier:''}</p>}
      <button autoFocus className="primary" onClick={next}>{game.phase==='match'?'REMATCH':game.mode==='survival'||game.phase==='gauntlet'?'NEXT CHALLENGER':'NEXT ROUND'}</button>
      <button className="utility" onClick={changeFighters}>Change fighters</button><button className="utility" onClick={exit}>Main menu</button>
    </motion.div></div>}
  </main>
}
