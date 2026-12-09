import type { CSSProperties } from 'react'
import { compound, cover, finishDistance, gadgets, modes, trackCurve, traffic, type Playlist, type Rules } from './arcade'
import { fighters, stages } from './assets'
import type { Game } from './game'
import { theme } from './ui'

const colors=['#ff1744','#00f5ff']
export function RoomRules({rules,onChange}:{rules:Rules,onChange:(rules:Rules)=>void}) {
  const playlists:Playlist[]=['tour',...modes]
  return <section className="room-console" aria-label="Custom room rules">
    <header><h2>Match format</h2><span>KHARAR → CHITKARA</span></header>
    <div className="mode-grid">{playlists.map((mode,i)=>{
      const stage=stages[i-1]
      return <button key={mode} type="button" aria-pressed={rules.playlist===mode} onClick={()=>onChange({...rules,playlist:mode})} style={theme(stage?.color??'#ffd600')}>
        <span>{stage?.icon??'✦'}</span><strong>{stage?.name??'Route Tour'}</strong><small>{stage?.sub??'ALL FOUR EVENTS'}</small>
      </button>
    })}</div>
    {(rules.playlist==='tour'||rules.playlist==='hunt') && <div className="room-options">
      <label>Hunt heat timer<select value={rules.huntSeconds} onChange={e=>onChange({...rules,huntSeconds:Number(e.target.value) as Rules['huntSeconds']})}>
        {[30,45,60].map(seconds=><option key={seconds} value={seconds}>{seconds} sec</option>)}
      </select></label>
      <label>Hider loadout<select value={rules.gadget} onChange={e=>onChange({...rules,gadget:e.target.value as Rules['gadget']})}>
        {gadgets.map(gadget=><option key={gadget} value={gadget}>{gadget}</option>)}
      </select></label>
      <p>Two heats. Swap roles. Land five neon tags before time runs out.</p>
    </div>}
  </section>
}

export function HighwayStage({game}:{game:Game}) {
  return <div className="street-race">{game.racers.map((car,seat)=>{
    const bend=trackCurve(car.distance)
    const first=Math.max(0,Math.floor((car.distance-150)/72))
    const obstacles=Array.from({length:7},(_,i)=>traffic(first+i)).filter(o=>o.distance>car.distance)
    const percent=Math.min(100,car.distance/finishDistance*100)
    const other=game.racers[1-seat]
    const order=car.distance===other.distance?'EVEN':car.distance>other.distance?'LEADING':'CHASING'
    const vars={...theme(colors[seat]),'--bend':bend,'--lean':car.lean,'--steer':car.steer,'--speed':car.speed,'--phase':car.distance%48} as CSSProperties
    return <div className={'race-view'+(car.boosting?' nitro':'')+(car.drifting?' drift':'')+(car.crash?' crashed':'')} style={vars} key={seat}>
      <div className="race-horizon"/><div className="tarmac"/><div className="speed-streaks"/>
      <div className="race-instruments"><div><small>{order}</small><strong>{fighters[game.players[seat].fighter].name}</strong></div>
      <div><strong>{Math.round(car.speed*2.2)}</strong><small>KM/H</small></div></div>
      {obstacles.map(o=>{
        const depth=Math.max(0,1-(o.distance-car.distance)/400)
        return <div aria-hidden="true" key={o.distance} className={'race-obstacle '+o.kind}
          style={{left:(50+o.lane*(5+depth*19)+bend*(1-depth)*18)+'%',top:(37+depth*48)+'%',scale:.13+depth*.92}}/>
      })}
      <div className="car-shell" aria-hidden="true">
        <i className="car-tire left"/><i className="car-tire right"/><i className="car-spoiler"/>
        <i className="car-glass"/><i className="car-body"/><i className="car-tail"/>
        <i className="car-pipe left"/><i className="car-pipe right"/>
      </div>
      <div className="race-gauges"><span>BOOST <b>{Math.round(car.boost)}%</b></span><progress value={car.boost} max={100}/>
        <span>TO CHITKARA <b>{Math.round(percent)}%</b></span><progress value={percent} max={100}/></div>
    </div>
  })}</div>
}

export function HuntStage({game}:{game:Game}) {
  const hunt=game.hunt
  const position=(x:number,z:number)=>({left:(x/compound.width+.5)*100+'%',top:(z/compound.height+.5)*100+'%'})
  return <div className="hunt-stage">
    <header><div><small>HEAT {game.huntHeat+1} / 2</small><strong>{Math.max(0,Math.ceil(game.rules.huntSeconds-game.stageTime))}S</strong></div>
      <div><small>SEEKER TAGS</small><strong>{hunt.players[hunt.seeker].tags} / 5</strong></div>
      <div><small>HIDER KIT</small><strong>{game.rules.gadget}</strong></div></header>
    <div className="compound" aria-label="Shoot and Hide playfield">
      <span className="compound-sign">CHITKARA CHECKPOINT</span>
      {cover.map(c=><div key={c.label} className="cover-prop" style={{...position(c.x,c.z),width:c.w/compound.width*100+'%',height:c.h/compound.height*100+'%'}}>{c.label}</div>)}
      {hunt.smoke && <div className="hunt-smoke" style={position(hunt.smoke.x,hunt.smoke.z)} aria-label="Smoke cloud"/>}
      {hunt.decoy && <div className="hunt-decoy" style={position(hunt.decoy.x,hunt.decoy.z)}>◇</div>}
      {hunt.beam && <svg className="tag-beam" viewBox="-8 -5 16 10" preserveAspectRatio="none" aria-hidden="true">
        <line x1={hunt.beam.from.x} y1={hunt.beam.from.z} x2={hunt.beam.to.x} y2={hunt.beam.to.z} stroke="#ffcf4e" strokeWidth=".065"/>
      </svg>}
      {hunt.players.map((p,i)=><div key={i} className={'hunt-player '+(i!==hunt.seeker&&hunt.concealed(game.stageTime)?'concealed':'')}
        style={{...position(p.x,p.z),...theme(colors[i])}}><i/>{fighters[game.players[i].fighter].name}<small>{i===hunt.seeker?'SEEKER':'HIDER'}</small></div>)}
    </div>
    <footer>{hunt.message}</footer>
  </div>
}
