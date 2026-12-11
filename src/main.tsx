import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence } from 'framer-motion'
import { audio } from './audio/AudioManager'
import { Landing } from './components/ui/Landing'
import { ModeHub } from './components/ui/ModeHub'
import { FaceOff, FighterSelect } from './components/ui/FighterSelect'
import { FightScreen } from './components/ui/FightScreen'
import { Game, type GameMode, type Seat } from './engine/combat'
import { Inputs, type InputMethod } from './engine/input'
import { setScreen, useFight } from './engine/store'
import type { PartyHost } from './controller/party'
import { newRoom, type PhoneMessage, type Room } from './controller/protocol'
import { fighters } from './assets'
import '@fontsource/barlow-condensed/latin-900-italic.css'
import '@fontsource/jetbrains-mono/latin-400.css'
import './style.css'

const Controller=lazy(()=>import('./controller/Controller'))

function savedSound(key:string){try{return localStorage.getItem(key)}catch{return null}}
function Volume(){
  const [muted,setMuted]=useState(()=>savedSound('aa-mute')==='1')
  const [level,setLevel]=useState(()=>{const v=savedSound('aa-volume');return v===null?.72:Math.min(1,Math.max(0,Number(v)||0))})
  useEffect(()=>{
    audio.mix(level,muted)
    try{localStorage.setItem('aa-volume',String(level));localStorage.setItem('aa-mute',muted?'1':'0')}catch{/* Settings stay active for this tab. */}
  },[level,muted])
  return <div className="volume"><button type="button" className="utility" onClick={()=>{audio.unlock();setMuted(value=>!value)}} aria-pressed={muted}>{muted?'Sound off':'Sound on'}</button>
    <input aria-label="Volume" type="range" min="0" max="1" step=".01" value={level} onChange={e=>{audio.unlock();setLevel(Number(e.target.value));setMuted(false)}}/>
  </div>
}

function App(){
  const screen=useFight(s=>s.screen),mode=useFight(s=>s.mode),difficulty=useFight(s=>s.difficulty),game=useFight(s=>s.game)
  const [pair,setPair]=useState<[number,number]>([0,2])
  const [locked,setLocked]=useState<[boolean,boolean]>([false,false])
  const [kicks,setKicks]=useState<[number,number]>([0,0])
  const [uploads,setUploads]=useState<[string|undefined,string|undefined]>([undefined,undefined])
  const uploadRef=useRef(uploads);uploadRef.current=uploads
  const [assetError,setAssetError]=useState('')
  const [room,setRoom]=useState<Room>()
  const [online,setOnline]=useState<[boolean,boolean]>([false,false])
  const [status,setStatus]=useState('Opening room…')
  const [method,setMethod]=useState<InputMethod>(()=>matchMedia('(pointer: coarse)').matches?'touch':'keyboard')
  const action=useRef<()=>void>(()=>{})
  const remoteAction=useRef<(seat:Seat,message:PhoneMessage)=>void>(()=>{})
  const [inputs]=useState(()=>new Inputs(setMethod,()=>action.current()))
  const host=useRef<PartyHost|undefined>(undefined)
  const active=useRef(true)
  const choose=(seat:Seat,index:number)=>{
    if(locked[seat]||!fighters[index]) return
    audio.play('menu')
    setPair(previous=>seat===0?[index,previous[1]]:[previous[0],index])
    setKicks(previous=>seat===0?[previous[0]+1,previous[1]]:[previous[0],previous[1]+1])
  }
  const lock=(seat:Seat)=>{
    if(locked[seat]||room&&!online[seat]) return
    audio.unlock();audio.play('lock')
    setLocked(previous=>seat===0?[true,previous[1]]:[previous[0],true])
    setKicks(previous=>seat===0?[previous[0]+1,previous[1]]:[previous[0],previous[1]+1])
  }
  remoteAction.current=(seat,msg)=>{
    if(useFight.getState().screen!=='select') return
    if(msg.type==='pick') choose(seat,msg.index)
    if(msg.type==='ready') lock(seat)
  }
  useEffect(()=>{
    active.current=true
    const abort=new AbortController()
    fetch('/api/access',{signal:abort.signal}).then(r=>r.json()).then(value=>{
      if(active.current&&value.ok&&useFight.getState().screen==='landing') setScreen('hub')
    }).catch(()=>{})
    return ()=>{active.current=false;abort.abort();for(const url of uploadRef.current) if(url) URL.revokeObjectURL(url)}
  },[])
  useEffect(()=>{
    function unlock(){audio.unlock()}
    document.addEventListener('pointerdown',unlock,{capture:true,once:true})
    document.addEventListener('keydown',unlock,{capture:true,once:true})
    return ()=>{document.removeEventListener('pointerdown',unlock,true);document.removeEventListener('keydown',unlock,true)}
  },[])
  useEffect(()=>{
    if(!room)return
    let disposed=false
    let instance:PartyHost|undefined
    void import('./controller/party').then(({PartyHost})=>{
      if(disposed)return
      instance=new PartyHost(room,(seat,connected)=>{
        setOnline(prev=>seat===0?[connected,prev[1]]:[prev[0],connected])
        if(!connected&&useFight.getState().screen==='select') setLocked(prev=>seat===0?[false,prev[1]]:[prev[0],false])
      },(seat,state)=>inputs.remote(seat,state),(seat,msg)=>remoteAction.current(seat,msg),setStatus)
      host.current=instance
    }).catch(()=>{if(!disposed)setStatus('WebRTC is unavailable in this browser.')})
    return ()=>{disposed=true;instance?.dispose();if(host.current===instance)host.current=undefined}
  },[room,inputs])
  useEffect(()=>{host.current?.state(screen==='arena',locked)},[screen,locked])
  useEffect(()=>{
    if(screen!=='select'||!locked[0]||!locked[1]||room&&(!online[0]||!online[1]))return
    audio.play('special')
    setScreen('versus')
  },[screen,locked,room,online])
  const startFight=useCallback(()=>{
    const next=new Game([...pair],mode,difficulty,(cue,seat)=>{
      audio.play(cue)
      if(cue==='ko'){audio.play('crowd');audio.announce(next.finishLabel==='K.O.'?'Knockout!':'Time over. Power judgment!')}
      if(seat!==undefined) host.current?.impact(seat,cue==='ko',cue!=='light'&&cue!=='guard')
      if(seat===0) try{navigator.vibrate?.(cue==='ko'?[130,40,140]:cue==='light'?[18]:[44,20,30])}catch{/* optional */}
    })
    inputs.clear();inputs.game=next
    useFight.setState({screen:'arena',game:next})
  },[pair,mode,difficulty,inputs])
  useEffect(()=>{
    if(screen==='arena') return
    let raf=0
    function tick(){inputs.poll();raf=requestAnimationFrame(tick)}
    raf=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(raf)
  },[screen,inputs])
  useEffect(()=>{
    if(screen!=='select')return
    function keyboard(e:KeyboardEvent){
      if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement)return
      const seat:Seat= ['KeyA','KeyD','KeyF'].includes(e.code)?0:1
      if(!['KeyA','KeyD','KeyF','ArrowLeft','ArrowRight','KeyJ'].includes(e.code))return
      e.preventDefault()
      if(e.code==='KeyF'||e.code==='KeyJ')lock(seat)
      else choose(seat,(pair[seat]+fighters.length+(['KeyA','ArrowLeft'].includes(e.code)?-1:1))%fighters.length)
    }
    window.addEventListener('keydown',keyboard)
    return ()=>window.removeEventListener('keydown',keyboard)
  })
  if(screen!=='arena') action.current=()=>{if(screen==='select')lock(locked[0]?1:0)}
  function toHub(){
    inputs.clear();inputs.game=undefined;setRoom(undefined);audio.play('menu')
    useFight.setState({screen:'hub',game:undefined})
  }
  function selectMode(next:GameMode){
    audio.unlock();audio.play('lock')
    setLocked([false,false]);setOnline([false,false]);setKicks([0,0]);setAssetError('')
    if(next==='party'){setStatus('Opening room…');setRoom(newRoom())}else setRoom(undefined)
    useFight.setState({mode:next,screen:'select',game:undefined})
  }
  async function upload(seat:Seat,file:File){
    if(locked[seat])return
    const bytes=new DataView(await file.slice(0,12).arrayBuffer())
    if(bytes.byteLength!==12||bytes.getUint32(0,true)!==0x46546c67||bytes.getUint32(4,true)!==2||file.size>24*1024*1024){
      setAssetError('Choose a glTF 2.0 .glb under 24 MB.');return
    }
    setAssetError('')
    const url=URL.createObjectURL(file)
    if(uploadRef.current[seat])URL.revokeObjectURL(uploadRef.current[seat]!)
    setUploads(previous=>seat===0?[url,previous[1]]:[previous[0],url])
    setKicks(previous=>seat===0?[previous[0]+1,previous[1]]:[previous[0],previous[1]+1])
    audio.play('lock')
  }
  return <><Volume/><AnimatePresence mode="wait">
    {screen==='landing'&&<Landing key="landing" enter={()=>setScreen('hub')}/>}
    {screen==='hub'&&<ModeHub key="hub" difficulty={difficulty} change={value=>useFight.setState({difficulty:value})} choose={selectMode}/>}
    {screen==='select'&&<FighterSelect key="select" {...{mode,pair,locked,kicks,uploads,room,connected:online,status,error:assetError,choose,lock,upload,back:toHub}}/>}
    {screen==='versus'&&<FaceOff key="versus" pair={pair} kicks={kicks} uploads={uploads} start={startFight}/>}
    {screen==='arena'&&game&&<FightScreen key="arena" game={game} inputs={inputs} method={method} uploads={uploads} exit={toHub} command={action}/>}
  </AnimatePresence></>
}

createRoot(document.getElementById('root')!).render(location.pathname.replace(/\/$/,'')==='/controller'?
  <Suspense fallback={<p className="phone-invalid">Opening controller…</p>}><Controller/></Suspense>:<App/>)
