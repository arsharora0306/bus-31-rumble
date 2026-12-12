import { strikes, frames } from '../../engine/frameData'

export function MoveList(){
  return <details className="move-list">
    <summary>Move list and frame data</summary>
    <div className="move-table"><table>
      <caption>120 Hz simulation ticks. Advantage assumes first-contact timing and no cancel.</caption>
      <thead><tr><th>Move</th><th>Input</th><th>Startup</th><th>Active</th><th>Recovery total</th><th>Hit advantage</th><th>Block advantage</th></tr></thead>
      <tbody>{Object.entries(strikes).map(([name,data])=><tr key={name}>
        <td>{name}</td><td>{({light:'Light',heavy:'Heavy',sweep:'Down + Heavy',spin:'Light → Light → Heavy',burst:'Special',wave:'Forward + Special',launch:'Up + Special',rage:'Special with Rage'} as Record<string,string>)[name]}</td>
        <td>{frames(data.startup)}</td><td>{frames(data.active)}</td><td>{frames(data.recovery)}</td>
        <td>{frames(data.stun)-frames(data.recovery)}</td><td>{frames(data.block)-frames(data.recovery)}</td>
      </tr>)}</tbody>
    </table></div>
  </details>
}
