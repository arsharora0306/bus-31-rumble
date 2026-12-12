import { MoveList } from './MoveList'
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

export function FighterSelect({mode,pair,locked,kicks,uploads,room,connected,status,error,choose,lock,upload,back,unlock,launch}:{mode:GameMode,pair:[number,number],locked:[boolean,boolean],kicks:[number,number],uploads:[string|undefined,string|undefined],room?:Room,connected:[boolean,boolean],status:string,error:string,choose:(seat:Seat,index:number)=>void,lock:(seat:Seat)=>void,upload:(seat:Seat,file:File)=>void,back:()=>void,unlock:()=>void,launch:()=>void}){
  return <motion.main className="select-screen screen" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{type:'spring',stiffness:320,damping:28}}>
    <header className="section-head"><button className="utility" onClick={back}>Modes</button><h1>FIGHTER SELECT</h1></header>
    <p className="selection-turn">{locked[0]?(locked[1]?'FIGHTERS READY':'STEP 2: P2 PICK'):'STEP 1: P1 PICK'}</p>
    <div className="select-deck">
      <Suspense fallback={<div className="select-stage select-backup">{pair.map((i,p)=><img key={p} src={'/images/fighters/'+fighters[i].id+'.jpg'} alt={fighters[i].name}/>)}</div>}>
        <Stage pair={pair} locked={locked} kicks={kicks} uploads={uploads}/>
      </Suspense>
      <div className="nameplates">{([0,1] as const).map(seat=>{
        const f=fighters[pair[seat]], cpu=seat===1&&(mode==='arcade'||mode==='survival')
        const stats=[f.stats[0],f.stats[2],f.stats[1],Math.round((f.stats[0]+f.stats[2])/2)]
        return <section key={seat} className={'nameplate plate-'+seat}>
          <div className="nameplate-top"><span>{cpu?'CPU':`P${seat+1}`}</span><strong>{f.name}</strong><b className={locked[seat]?'is-locked':''}>{locked[seat]?'LOCKED IN':'READY'}</b></div>
          <p>{styles[pair[seat]]} · {f.special}</p>
          <div className="fighter-stats">{['Power','Speed','Defense','Technique'].map((label,i)=><div key={label}><span>{label} <b>{stats[i]}</b></span><i style={{'--stat':stats[i]+'%'} as React.CSSProperties}/></div>)}</div>
        </section>
      })}</div>
    </div>
    <div className="roster-strip" role="group" aria-label="Fighter roster">{fighters.map((fighter,index)=>{
      const seat:Seat=locked[0]?1:0
      return <motion.button initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{type:'spring',stiffness:320,damping:28,delay:index*.025}} whileTap={{scale:.96}} key={fighter.id} className={pair[seat]===index?'active':''} disabled={locked[1]} onClick={()=>choose(seat,index)}>
        <img src={'/images/fighters/'+fighter.id+'.jpg'} alt=""/><span>{fighter.id==='diku'?'Dikshant':fighter.name}</span>
      </motion.button>
    })}</div>
    <div className="select-actions">{([0,1] as const).map(seat=><section key={seat} className={'select-actions-seat seat-'+seat} aria-label={'Player '+(seat+1)+' selection'}>
      <select aria-label={'Player '+(seat+1)+' fighter'} value={pair[seat]} disabled={locked[seat]||seat===1&&!locked[0]} onChange={e=>choose(seat,Number(e.target.value))}>
        {fighters.map((f,i)=><option value={i} key={f.id}>{f.name}</option>)}
      </select>
      <button className="primary" disabled={locked[seat]||seat===1&&!locked[0]||!!room&&!connected[seat]} onClick={()=>lock(seat)}>{locked[seat]?'LOCKED IN':'LOCK IN P'+(seat+1)}</button>
      <label className="upload-model">{uploads[seat]?'Replace GLB':'Upload GLB'}<input aria-label={'Upload player '+(seat+1)+' GLB'} type="file" accept=".glb,model/gltf-binary" disabled={locked[seat]||seat===1&&!locked[0]} onChange={e=>{const file=e.target.files?.[0];if(file)upload(seat,file);e.target.value=''}}/></label>
    </section>)}</div>
    <div className="launch-actions">{locked[0]&&<button className="utility" onClick={unlock}>Re-pick fighters</button>}{locked.every(Boolean)&&<button className="primary fight-launch" onClick={launch}>FIGHT!</button>}</div>
    {error&&<p className="inline-error" role="alert">{error}</p>}
    {room&&<div className="room-invite"><strong>ROOM {room.id}</strong><button className="utility" onClick={()=>{void navigator.clipboard?.writeText(controllerUrl(room,1)).catch(()=>{})}}>Copy P2 invite</button></div>}
    {room&&<div className="party-connect"  aria-label="Party connections">
      {([0,1] as const).map(seat=><section key={seat}><a href={controllerUrl(room,seat)} target="_blank" rel="noreferrer" aria-label={`Open player ${seat+1} controller`}>
        <QRCodeSVG value={controllerUrl(room,seat)} size={111} marginSize={2} fgColor="#241910" bgColor="#fff0dd"/>
      </a><div><strong>Player {seat+1} Scan</strong><span role="status">{connected[seat]?`Connected: P${seat+1}`:'Waiting for Phone…'}</span></div></section>)}
      <p role="status">{status}</p>
    </div>}
    <MoveList/><details className="how-to"><summary>Fight controls</summary>
      <p>P1 WASD + F light · G heavy · H guard · R special</p>
      <p>P2 Arrows + J light · K heavy · L guard · U special</p>
      <p>Up jumps, down crouches, and double-tap dashes. Down + Heavy sweeps. Light–Light–Heavy spins. Hold down + Guard to block lows.</p>
    </details>
  </motion.main>
}
