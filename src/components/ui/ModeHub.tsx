import { useRef, type PointerEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import type { Difficulty } from '../../engine/ai'
import type { GameMode } from '../../engine/combat'
import { audio } from '../../audio/SoundEngine'

const modes = [
  { id:'arcade', title:'VS CPU', sub:'Arcade Gauntlet', description:'Take on a frame-aware opponent.', color:'#e8ac65' },
  { id:'local', title:'LOCAL 1V1', sub:'Same Device', description:'Two fighters. One keyboard.', color:'#b7b8b1' },
  { id:'party', title:'PARTY MODE', sub:'Phone Controllers', description:'Scan two QR codes to join.', color:'#e46c56' },
  { id:'survival', title:'RAGE RUSH', sub:'3-Fight Gauntlet', description:'Carry health and powers through three fights.', color:'#e6d0a0' },
] as const
function Artwork({mode}:{mode:GameMode}){
  return <svg className="mode-art" viewBox="0 0 220 175" aria-hidden="true">
    <path d="m45 124-24-42 25-42 64-23 65 23 25 42-24 42-66 26z" fill="none" stroke="currentColor" opacity=".21" strokeWidth="1"/>
    <path d="m32 137 152-94M27 156 192 51M14 173 211 63" opacity=".16" stroke="currentColor"/>
    {mode==='arcade'&&<g fill="none" stroke="currentColor" strokeWidth="6"><path d="M79 111 62 83l15-24 15 3 3-16 25-3 7 13 15-3 12 10-3 35-19 18-4 24-40-4z"/><path d="m94 65-5 18 10 13m14-34-3 22m19-19-6 20m16-16-7 21"/></g>}
    {mode==='local'&&<g fill="none" stroke="currentColor" strokeWidth="6"><path d="m58 61 43 22-8 19-18-1-16 21-18-11 11-21-8-13zm111 2-42 20 8 19 18-1 15 21 18-11-10-21 8-13z"/><path d="m113 72-6-14m5 45-3 22m9-28 11 14"/></g>}
    {mode==='party'&&<g fill="none" stroke="currentColor" strokeWidth="5"><rect x="57" y="51" width="38" height="76" rx="5" transform="rotate(-13 76 90)"/><rect x="128" y="53" width="38" height="76" rx="5" transform="rotate(13 147 91)"/><path d="M98 71q13-15 27 0m-25 13q12-13 24 0m-17 11h9"/></g>}
    {mode==='survival'&&<g fill="none" stroke="currentColor" strokeWidth="5"><path d="M112 132c-37 0-44-27-31-49l11 12c-1-27 16-30 21-51 20 13 29 31 20 48l14-9c14 24 1 49-35 49z"/><path d="M114 129c-14-5-17-13-7-27l7 4 6-14c13 24 12 36-6 37z"/></g>}
  </svg>
}
function Card({mode,choose}:{mode:typeof modes[number],choose:()=>void}){
  const reduced=useReducedMotion(), hovered=useRef(false)
  function move(e:PointerEvent<HTMLButtonElement>){
    if(reduced||e.pointerType==='touch')return
    const b=e.currentTarget.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height
    e.currentTarget.style.setProperty('--px',x*100+'%')
    e.currentTarget.style.setProperty('--py',y*100+'%')
    e.currentTarget.style.setProperty('--tilt-x',(y-.5)*-9+'deg')
    e.currentTarget.style.setProperty('--tilt-y',(x-.5)*12+'deg')
  }
  return <button className={'mode-card mode-'+mode.id} style={{'--card':mode.color} as React.CSSProperties}
    onPointerMove={move} onPointerEnter={()=>{if(!hovered.current){hovered.current=true;audio.play('menu')}}}
    onPointerLeave={e=>{hovered.current=false;e.currentTarget.style.setProperty('--tilt-x','0deg');e.currentTarget.style.setProperty('--tilt-y','0deg')}}
    onClick={choose}>
    <Artwork mode={mode.id}/>
    <span>{mode.sub}</span><strong>{mode.title}</strong><small>{mode.description}</small>
  </button>
}
export function ModeHub({difficulty,change,choose}:{difficulty:Difficulty,change:(v:Difficulty)=>void,choose:(mode:GameMode)=>void}){
  return <motion.main className="hub screen" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{type:'spring',stiffness:320,damping:28}}>
    <header><h1>AA <em>FIGHTERS</em></h1><label>CPU difficulty <select value={difficulty} onChange={e=>{change(e.target.value as Difficulty);audio.play('menu')}}>
      <option>Rookie</option><option>Pro</option><option value="Champion">Boss</option>
    </select></label></header>
    <details className="how-to"><summary>HOW TO PLAY</summary>
      <p>P1 WASD · F Light · G Heavy · H Guard · R Special. P2 Arrows · J Light · K Heavy · L Guard · U Special.</p>
      <p>Double-tap left/right to dash. Down + Heavy sweeps. Light → Light → Heavy finishes a combo. C changes arena camera.</p>
      <p>Choose Party Mode, scan the QR for your player, enter the passcode on the phone, then lock fighters in order.</p>
    </details>
    <h2>SELECT MODE</h2><button className="utility" onClick={()=>choose('training')}>Training</button>
    <div className="modes">{modes.map(mode=><Card key={mode.id} mode={mode} choose={()=>choose(mode.id)}/>)}</div>
  </motion.main>
}
