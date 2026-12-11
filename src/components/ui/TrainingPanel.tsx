import type { Game } from '../../engine/combat'
import { strikes, frames } from '../../engine/frameData'
import { MoveList } from './MoveList'
export function TrainingPanel({game,reset,exit}:{game:Game,reset:()=>void,exit:()=>void}){
  const p=game.players[0],swing=p.swing,data=swing&&strikes[swing.kind]
  const elapsed=swing?game.clock-swing.started:0
  return <aside className="training-panel" aria-label="Training tools">
    <label>Dummy <select value={game.trainingGuard} onChange={event=>{game.trainingGuard=event.target.value as Game['trainingGuard']}}>
      <option value="off">Idle</option><option value="standing">Standing guard</option><option value="crouching">Crouching guard</option>
    </select></label>
    <label><input type="checkbox" checked={game.showRanges} onChange={event=>{game.showRanges=event.target.checked}}/> Collision ranges</label>
    <button className="utility" onClick={reset}>Reset positions</button> <button className="utility" onClick={exit}>Mode Hub</button>
    <p>{swing&&data?`${swing.kind} · ${elapsed<data.startup?'startup':!swing.resolved&&elapsed<data.startup+data.active?'active':'recovery'} · tick ${frames(elapsed)}`:'Ready'}</p>
    <p>Collision ranges show the engine’s reach/depth checks. Each attack can connect once during its active window.</p>
    <MoveList/>
    <details><summary>Input history</summary><ol>{game.inputHistory.slice().reverse().map((entry,i)=><li key={i}>Tick {entry.tick} · P{entry.seat+1} · {entry.keys.join(' + ')||'release'}</li>)}</ol></details>
  </aside>
}
