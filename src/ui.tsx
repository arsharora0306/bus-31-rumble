import { useEffect, useState, type CSSProperties } from 'react'
import { rowLocked } from './sprint'
import { fighters, portrait, stages } from './assets'

export const theme = (color:string) => ({'--accent':color}) as CSSProperties
export function usePortrait(id:string) {
  const [source,setSource]=useState<{id:string,url?:string}>()
  useEffect(()=>{
    let live=true
    void portrait(id).then(url=>{if(live) setSource({id,url})})
    return ()=>{live=false}
  },[id])
  return source?.id===id ? source.url : undefined
}
export function Portrait({id,alt='',className=''}:{id:string,alt?:string,className?:string}) {
  const url=usePortrait(id)
  return url ? <img className={className} src={url} alt={alt} draggable={false}/> : <span className={'portrait-placeholder '+className} aria-hidden="true">{id.slice(0,2).toUpperCase()}</span>
}
export function Brand() {
  return <a className="brand" href="/" aria-label="Bus No. 31 home"><span className="brand-mark">31</span><span>BUS NO. 31<small>CHITKARA RUMBLE</small></span></a>
}
export function StageStrip({active=-1}:{active?:number}) {
  return <div className="stage-strip">{stages.slice(0,4).map((stage,i)=><div key={stage.name} className={'stage-cell '+(active===i?'active':'')} style={theme(stage.color)}>
    <span className="stage-icon">{stage.icon}</span><div><small>STAGE 0{i+1}</small><strong>{stage.name}</strong><span>{stage.sub}</span></div>
  </div>)}</div>
}
export function FighterSelect({value,onPick,label}:{value:number,onPick:(index:number)=>void,label:string}) {
  return <label className="fighter-select">{label}<select aria-label={label} value={value} onChange={e=>onPick(Number(e.target.value))}>
    {fighters.map((f,i)=><option value={i} key={f.id}>{f.name} · {f.alias}</option>)}
  </select></label>
}

export function PortraitTiles({id,tiles,selected,choose,label,tactile=false}:{id:string,tiles:number[],selected?:number,choose?:(index:number)=>void,label:string,tactile?:boolean}){
  const image=usePortrait(id)
  return <div className="portrait-tiles" aria-label={label}>{tiles.map((value,i)=>{
    const locked=rowLocked(tiles,i)
    return <button type="button" key={i} disabled={!choose||locked} onClick={()=>choose?.(i)}
      className={(locked?'locked ':'')+(selected===i?'selected ':'')+(tactile&&value===i?'magnetic':'')}
      aria-label={'Tile '+(i+1)+', image section '+(value+1)}
      style={image?{backgroundImage:'url("'+image+'")',backgroundPosition:(value%3)*50+'% '+Math.floor(value/3)*50+'%'}:undefined}
      >{!image&&value+1}</button>
  })}</div>
}
