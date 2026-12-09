import { useEffect, useState, type CSSProperties } from 'react'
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
  return <div className="stage-strip">{stages.map((stage,i)=><div key={stage.name} className={'stage-cell '+(active===i?'active':'')} style={theme(stage.color)}>
    <span className="stage-icon">{stage.icon}</span><div><small>STAGE 0{i+1}</small><strong>{stage.name}</strong><span>{stage.sub}</span></div>
  </div>)}</div>
}
export function FighterSelect({value,onPick,label}:{value:number,onPick:(index:number)=>void,label:string}) {
  return <label className="fighter-select">{label}<select aria-label={label} value={value} onChange={e=>onPick(Number(e.target.value))}>
    {fighters.map((f,i)=><option value={i} key={f.id}>{f.name} · {f.alias}</option>)}
  </select></label>
}
export function Puzzle({tiles,id,choose,selected=-1,label}: {tiles:number[],id:string,choose:(index:number)=>void,selected?:number,label:string}) {
  const url=usePortrait(id)
  const [internal,setInternal]=useState(-1)
  const picked=selected===-2 ? internal : selected
  useEffect(()=>{setInternal(-1)},[id])
  return <div className="puzzle-grid" aria-label={label}>{tiles.map((value,i)=><button key={i} type="button"
    className={picked===i?'selected':''}
    onClick={()=>{ if(selected===-2) setInternal(picked===-1 ? i : -1);choose(i) }}
    aria-label={'Tile '+(i+1)+', piece '+(value+1)}
    style={url ? {backgroundImage:'url("'+url+'")',backgroundPosition:(value%3)*50+'% '+Math.floor(value/3)*50+'%'} : undefined}>
      <span>{value+1}</span>
    </button>)}</div>
}
