import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { preload } from './assets'
import { Controller, Join } from './controller'
import { cleanRoom } from './net'
import '@fontsource/barlow-condensed/latin-900-italic.css'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-700.css'
import './style.css'

function loadRoute<T>(load:()=>Promise<T>){
  return async ()=>{
    let timer:ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([load(),new Promise<never>((_,reject)=>{
        timer=setTimeout(()=>reject(new Error('Route loading timed out')),12000)
      })])
    } finally {clearTimeout(timer)}
  }
}
const Host = lazy(loadRoute(()=>import('./host').then(module=>({default:module.Host}))))
const Landing = lazy(loadRoute(()=>import('./landing').then(module=>({default:module.Landing}))))

const stops=['CHANDIGARH','KHARAR','RAJPURA','CHITKARA']
class RouteBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){
    if(this.state.failed) return <main className="preloader"><h1>ROUTE <em>INTERRUPTED.</em></h1><button className="button primary" onClick={()=>location.reload()}>RELOAD GAME</button></main>
    return this.props.children
  }
}
function App() {
  const path=location.pathname.split('/').filter(Boolean)
  const isPhone=path[0]==='play'
  const [loading,setLoading]=useState(!isPhone)
  const [progress,setProgress]=useState(0)
  useEffect(()=>{
    if(isPhone) return
    let live=true
    let finish:ReturnType<typeof setTimeout>
    const deadline=setTimeout(()=>{if(live)setLoading(false)},2600)
    void preload(n=>{if(live)setProgress(n)}).then(()=>{
      if(live) finish=setTimeout(()=>setLoading(false),430)
    })
    return ()=>{live=false;clearTimeout(finish);clearTimeout(deadline)}
  },[isPhone])
  if(isPhone) {
    const room=cleanRoom(path[1]??'')
    return room.length===5 ? <Controller room={room}/> : <Join/>
  }
  return <><Suspense fallback={<p className="route-wait" role="status">Opening the route…</p>}>{path[0]==='host' ? <Host/> : <Landing/>}</Suspense>{loading && <main className="preloader boot-overlay" aria-live="polite"><div className="route-label"><span/> BUS NO. 31 / ROUTE MAP</div><h1>EN <em>ROUTE.</em></h1>
    <div className="route-progress"><div style={{width:Math.round(progress*100)+'%'}}/></div>
    <div className="route-stops">{stops.map((stop,i)=><div className={progress>=i/(stops.length-1)?'reached':''} key={stop}><b/>{stop}</div>)}</div>
    <p>LOADING FIGHTERS &amp; ROUTE ASSETS <strong>{Math.round(progress*100)}%</strong></p>
  </main>}</>
}
createRoot(document.getElementById('root')!).render(<RouteBoundary><App/></RouteBoundary>)
