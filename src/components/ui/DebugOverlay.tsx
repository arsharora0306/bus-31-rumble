import { useEffect, useState } from 'react'
import { setQuality, useQuality, type QualityMode } from '../../engine/quality'
import { telemetry } from '../../engine/telemetry'
export function DebugOverlay(){
  const quality=useQuality()
  const [open,setOpen]=useState(false)
  const [sample,setSample]=useState({...telemetry,tickRate:0})
  useEffect(()=>{
    const toggle=(event:KeyboardEvent)=>{
      if(event.code==='Backquote'&&!event.repeat){event.preventDefault();setOpen(value=>!value)}
    }
    window.addEventListener('keydown',toggle)
    return ()=>window.removeEventListener('keydown',toggle)
  },[])
  useEffect(()=>{
    if(!open)return
    let previous=telemetry.ticks,last=performance.now()
    const timer=setInterval(()=>{
      const now=performance.now()
      setSample({...telemetry,tickRate:(telemetry.ticks-previous)*1000/(now-last)})
      previous=telemetry.ticks;last=now
    },500)
    return ()=>clearInterval(timer)
  },[open])
  if(!open)return null
  return <aside className="debug-overlay" aria-label="Performance diagnostics">
    <label>Quality <select value={quality.mode} onChange={event=>setQuality(event.target.value as QualityMode)}>{['Auto','High','Medium','Low'].map(tier=><option key={tier}>{tier}</option>)}</select> {quality.tier}</label>
    <div>{sample.fps.toFixed(1)} FPS · {sample.frameMs.toFixed(2)} ms</div>
    <div>{sample.drawCalls} calls · {sample.triangles.toLocaleString()} triangles · {sample.textures} textures</div>
    <div>{sample.tickRate.toFixed(1)} simulation ticks/s</div>
    <div>Input → frame {sample.inputToFrameMs.toFixed(1)} ms (local scheduling)</div>
    <small>Backtick toggles diagnostics. GPU time and network latency are not measured.</small>
  </aside>
}
