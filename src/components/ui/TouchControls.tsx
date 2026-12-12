import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Action } from '../../engine/combat'

const buttons:[Action,string][]=[['block','GUARD'],['special','RAGE SPECIAL'],['light','LIGHT'],['heavy','HEAVY']]

export function TouchControls({send,ready=false}:{send:(set:ReadonlySet<Action>)=>void,ready?:boolean}){
  const active=useRef(new Map<number,Action[]>())
  const callback=useRef(send);callback.current=send
  const [held,setHeld]=useState<ReadonlySet<Action>>(new Set())
  useEffect(()=>{
    function clear(){active.current.clear();callback.current(new Set());setHeld(new Set())}
    function visibility(){if(document.hidden) clear()}
    window.addEventListener('blur',clear)
    document.addEventListener('visibilitychange',visibility)
    return ()=>{window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',visibility);active.current.clear();callback.current(new Set())}
  },[])
  function write(id:number,keys:Action[]){
    const before=active.current.get(id)
    if(keys.length===before?.length&&keys.every((x,i)=>before[i]===x)) return
    if(keys.length) active.current.set(id,keys);else active.current.delete(id)
    const next=new Set([...active.current.values()].flat())
    setHeld(next);callback.current(next)
  }
  function capture(e:PointerEvent<HTMLElement>){
    if(e.button!==0) return false
    e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);return true
  }
  function steer(e:PointerEvent<HTMLDivElement>){
    if(!e.currentTarget.hasPointerCapture(e.pointerId))return
    const b=e.currentTarget.getBoundingClientRect()
    const x=(e.clientX-b.left)/b.width-.5,y=(e.clientY-b.top)/b.height-.5
    const keys:Action[]=[]
    if(Math.abs(x)>.13) keys.push(x<0?'left':'right')
    if(Math.abs(y)>.13) keys.push(y<0?'up':'down')
    write(e.pointerId,keys)
  }
  const release=(e:PointerEvent<HTMLElement>)=>write(e.pointerId,[])
  return <div className="touch-controls">
    <div className="dpad" aria-label="Movement pad" role="group" onPointerDown={e=>{if(capture(e))steer(e)}} onPointerMove={steer} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      {([['left','◀'],['up','▲'],['right','▶'],['down','▼']] as const).map(([key,name])=><span key={key} className={key+(held.has(key)?' held':'')} aria-hidden="true">{name}</span>)}
    </div>
    <div className="attack-pad">{buttons.map(([key,label])=><button key={key} type="button" tabIndex={-1} className={key+(held.has(key)?' held':'')+(key==='special'&&ready?' ready':'')}
      onPointerDown={e=>{if(capture(e))write(e.pointerId,[key])}} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>{label}</button>)}</div>
  </div>
}
