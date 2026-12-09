import { useState } from 'react'
import { fighters } from './assets'
import { DepotScene } from './three'
import { Portrait } from './ui'

export function Landing() {
  const [selection,setSelection]=useState(0)
  const fighter=fighters[selection]
  return <main className="console-landing">
    <DepotScene pair={[fighter]}/>
    <div className="console-film" aria-hidden="true"/>
    <div className="console-title">
      <p>KHARAR <span>→</span> CHITKARA</p>
      <h1 aria-label="Bus No. 31: Chitkara Rumble">BUS NO. 31<span>CHITKARA<br/>RUMBLE</span></h1>
      <div className="console-triggers">
        <a className="button primary" href="/host">PLAY NOW <small>HOST</small></a>
        <a className="button outline" href="/play">JOIN ON PHONE</a>
      </div>
    </div>
    <div className="console-roster">
      <div className="console-fighter-label"><strong>{fighter.name}</strong><span>{fighter.special}</span><div className="depot-stats">{fighter.stats.map((value,i)=><label key={i}>{["PWR","CHAOS","SPD"][i]}<progress value={value} max={100}/></label>)}</div></div>
      <div className="portrait-ribbon" aria-label="Fighter preview">
        {fighters.map((f,i)=><button key={f.id} type="button" aria-label={f.name} aria-pressed={selection===i} onClick={()=>setSelection(i)}><Portrait id={f.id}/></button>)}
      </div>
    </div>
  </main>
}
