import { useState } from 'react'
import { fighters } from './assets'
import { HeroScene, Showcase } from './three'
import { Brand, Portrait, StageStrip, theme } from './ui'

export function Landing() {
  const [selection,setSelection]=useState(0)
  const f=fighters[selection]
  return <main className="landing">
    <header className="masthead shell">
      <Brand/>
      <nav><a href="#lineup">FIGHTERS</a><a href="#stages">STAGES</a><a className="nav-join" href="/play">JOIN ROOM <span>↗</span></a></nav>
    </header>
    <section className="hero">
      <div className="hero-art"><HeroScene/></div>
      <div className="hero-shade"/>
      <div className="shell hero-content">
        <div className="route-label"><span/> ROUTE 31 <i/> KHARAR TO CHITKARA</div>
        <h1><span>BUS NO. <em>31</em></span><span className="rumble-title">CHITKARA<br/>RUMBLE<span className="title-period">.</span></span></h1>
        <p>Brawl on the bus. Race the highway. Run the checkpoint.<br/>Use your phone as a controller or join the crowd.</p>
        <div className="hero-actions"><a className="button primary" href="/host">LAUNCH ARENA <span>↗</span><small>HOST</small></a><a className="button outline" href="/play">JOIN ON PHONE <span>↗</span></a></div>
      </div>
      <div className="bus-telemetry"><span><b/> EN ROUTE</span><strong>31</strong><small>KHARAR → CHITKARA</small></div>
      <div className="hero-footer shell"><span>2 PLAYERS <b>✦</b> LIVE CROWD</span><a href="#lineup">SCROLL TO EXPLORE ↓</a></div>
    </section>
    <section id="stages" className="shell stages-section"><div className="hype-ticker"><strong>ROUTE 31 LIVE</strong><span>FOUR EVENTS · BUILD A CUSTOM ROOM OR RUN THE FULL ROUTE TOUR</span></div><StageStrip/></section>
    <section id="lineup" className="shell lineup">
      <div className="section-head"><div><div className="eyebrow">THE PASSENGER LIST</div><h2>CHOOSE YOUR <em>FIGHTER.</em></h2></div><span>10 FIGHTERS / 10 SIGNATURE MOVES</span></div>
      <div className="roster" style={theme(f.color)}>
        <div className="friend-grid">{fighters.map((friend,i)=><button type="button" key={friend.id} className={'friend '+(selection===i?'selected':'')} aria-pressed={selection===i}
          onMouseEnter={()=>setSelection(i)} onFocus={()=>setSelection(i)} onClick={()=>setSelection(i)} style={theme(friend.color)}>
          <Portrait id={friend.id}/><span>{friend.name}</span>
        </button>)}</div>
        <div className="showcase">
          <div className="show-art"><Showcase fighter={f}/></div>
          <div className="fighter-data"><small>{f.alias}</small><h3>{f.name}</h3><p>{f.special}</p>
          {['POWER','CHAOS','SPEED'].map((stat,i)=><div className="stat" key={stat}><span>{stat}<b>{f.stats[i]}</b></span><div><i style={{width:f.stats[i]+'%'}}/></div></div>)}</div>
        </div>
      </div>
    </section>
    <footer className="shell footer"><Brand/><a href="/host">LAUNCH ARENA ↗</a></footer>
  </main>
}
