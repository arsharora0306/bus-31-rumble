import { lazy, Suspense, useEffect } from 'react'
import { motion } from 'framer-motion'
import { QRCodeSVG } from 'qrcode.react'
import { fighters } from '../../assets'
import { controllerUrl, type Room } from '../../controller/protocol'
import type { GameMode, Seat } from '../../engine/combat'
const Stage=lazy(()=>import('../../scenes/SelectScene'))
const styles=['Pressure Boxing','Counter Striker','Rushdown','Power Grappling','Technical Defense','Trap Fighting','Brawler','Kickboxing','Power Boxing','Mobile Striker']

export function FaceOff({pair,kicks,uploads,start}:{pair:[number,number],kicks:[number,number],uploads:[string|undefined,string|undefined],start:()=>void}){
  useEffect(()=>{const timer=setTimeout(start,2000);return ()=>clearTimeout(timer)},[start])
  return <motion.main className="faceoff" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{type:'spring',stiffness:320,damping:28}}>
    <Suspense fallback={<div className="select-stage"/>}><Stage pair={pair} locked={[true,true]} kicks={kicks} uploads={uploads} versus/></Suspense>
    <div className="clash-bolt" aria-hidden="true"><svg viewBox="0 0 120 500" preserveAspectRatio="none"><path d="M83 0 37 121 75 164 42 239 77 273 17 421 36 455 14 500"/></svg></div>
    <div className="faceoff-label"><strong>{fighters[pair[0]].name}</strong><b>VS</b><strong>{fighters[pair[1]].name}</strong></div>
  </motion.main>
}

export function FighterSelect({mode,pair,locked,kicks,uploads,room,connected,status,error,choose,lock,back,unlock,launch}:{mode:GameMode,pair:[number,number],locked:[boolean,boolean],kicks:[number,number],uploads:[string|undefined,string|undefined],room?:Room,connected:[boolean,boolean],status:string,error:string,choose:(seat:Seat,index:number)=>void,lock:(seat:Seat)=>void,upload:(seat:Seat,file:File)=>void,back:()=>void,unlock:()=>void,launch:()=>void}){
  const seat:Seat=locked[0]?1:0
  const f=fighters[pair[seat]]
  const stats=[f.stats[0],f.stats[2],f.stats[1],Math.round((f.stats[0]+f.stats[2])/2)]
  return <motion.main className="select-screen console-select" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{type:'spring',stiffness:320,damping:28}}>
    <Suspense fallback={<div className="select-stage"/>}><Stage pair={pair} locked={locked} kicks={kicks} uploads={uploads}/></Suspense>
    <header className="console-select-header"><button className="utility" onClick={back}>← MODES</button><span>AA FIGHTERS / CHAMPIONSHIP</span><b>FIGHTER SELECT</b></header>
    <section className="console-identity" key={seat+f.id}>
      <span className="console-eyebrow">{locked.every(Boolean)?'BOTH FIGHTERS READY':`PLAYER ${seat+1} / SELECT YOUR FIGHTER`}</span>
      <motion.h1 initial={{opacity:0,x:-20}} animate={{opacity:1,x:0}}>{f.name}</motion.h1>
      <p>{styles[pair[seat]]}</p>
      <div className="console-locked">{([0,1] as const).map(p=><span key={p}>P{p+1} · {fighters[pair[p]].name} {locked[p]?'✓ LOCKED':'/ SELECTING'}</span>)}</div>
    </section>
    <section className="console-stats"><span className="console-eyebrow">FIGHTER PROFILE / 0{pair[seat]+1}</span>
      {['STRIKE','SPEED','DEFENSE','RAGE'].map((label,i)=><div key={label}><label>{label}<b>{stats[i]}</b></label><i><motion.span initial={{width:0}} animate={{width:stats[i]+'%'}} transition={{type:'spring',stiffness:320,damping:28}}/></i></div>)}
      <p>SIGNATURE MOVE<strong>{f.special}</strong></p>
    </section>
    <footer className="console-roster">
      <div className="roster-strip" role="group" aria-label="Fighter roster">{fighters.map((fighter,index)=><motion.button whileTap={{scale:.96}} key={fighter.id} className={pair[seat]===index?'active':''} disabled={locked[1]} onClick={()=>choose(seat,index)} aria-label={'Select '+fighter.name}>
        <img src={'/images/fighters/'+fighter.id+'.jpg'} alt=""/><span>{fighter.name}</span>
      </motion.button>)}</div>
      <div className="console-launch">{locked[0]&&<button className="utility" onClick={unlock}>RE-PICK</button>}
      {locked.every(Boolean)?<motion.button whileTap={{scale:.96}} className="primary fight-launch" onClick={launch}>FIGHT!</motion.button>:<motion.button whileTap={{scale:.96}} className="primary" disabled={!!room&&!connected[seat]} onClick={()=>lock(seat)}>LOCK IN P{seat+1}</motion.button>}
      <span>{mode==='training'?'TRAINING LAB':'CHOOSE YOUR CORNER. OWN THE RING.'}</span></div>
    </footer>
    {error&&<p className="inline-error" role="alert">{error}</p>}
    {room&&<div className="room-invite"><strong>ROOM {room.id}</strong><button className="utility" onClick={()=>{void navigator.clipboard?.writeText(controllerUrl(room,1)).catch(()=>{})}}>Copy P2 invite</button></div>}
    {room&&<div className="party-connect"  aria-label="Party connections">
      {([0,1] as const).map(seat=><section key={seat}><a href={controllerUrl(room,seat)} target="_blank" rel="noreferrer" aria-label={`Open player ${seat+1} controller`}>
        <QRCodeSVG value={controllerUrl(room,seat)} size={111} marginSize={2} fgColor="#241910" bgColor="#fff0dd"/>
      </a><div><strong>Player {seat+1} Scan</strong><span role="status">{connected[seat]?`Connected: P${seat+1}`:'Waiting for Phone…'}</span></div></section>)}
      <p role="status">{status}</p>
    </div>}
  </motion.main>
}
