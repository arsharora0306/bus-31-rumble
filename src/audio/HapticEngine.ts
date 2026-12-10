export type HapticLevel = 'MAX' | 'MED' | 'OFF'

type Feedback = { pattern:number[], priority:number, hz:number, metal?:boolean }
const wave = (pattern:number[], priority:number, hz:number, metal=false):Feedback => ({pattern,priority,hz,metal})
const effects = {
  boarding:wave([40,30,40,30,120],3,55),
  lock:wave([90,40,180],5,48,true),
  detent:wave([12],1,80),
  jab1:wave([18],1,78), jab2:wave([26],1,70), jab3:wave([55,25,70],2,62),
  parry:wave([30,20,95],4,68,true),
  slam:wave([80,35,130],5,49),
  heartbeat:wave([45,70,35,650],0,53),
  hyper:wave([150,40,100,40,250],7,45),
  HIT_IMPACT:wave([140],5,51),
  KO_IMPACT:wave([220,60,300],9,45),
  hazard:wave([60,40,60,40,90],5,54),
  lane:wave([22],1,76),
  coin:wave([14,25,14],2,80,true),
  nitro:wave([18,22,24,18,30,15],0,58),
  crash:wave([180,50,120],6,46),
  tile:wave([16],1,79),
  snap:wave([35,20,50],4,68,true),
  puzzleWin:wave([100,30,100,30,200],8,45),
  puzzleLoss:wave([40,25,40,25,40,25,180],8,74),
  mash:wave([18],1,75),
  rhythm:wave([110,30,160],6,48),
  throw:wave([35,30,60],3,61),
  horn:wave([50,20,50,20],0,56),
}
export type HapticEvent = keyof typeof effects
export const isHapticEvent = (value:unknown):value is HapticEvent =>
  typeof value==='string' && Object.hasOwn(effects,value)
type Loop = 'heartbeat'|'nitro'|'horn'
type Nodes = {osc:OscillatorNode,gain:GainNode}

export class HapticEngine {
  level:HapticLevel = 'MAX'
  private context?:AudioContext
  private output?:GainNode
  private voices = new Set<Nodes>()
  private timer?:ReturnType<typeof setTimeout>
  private current?:Feedback
  private queue:{effect:Feedback,expires:number}[] = []
  private loops = new Set<Loop>()
  private runningLoop?:Loop
  private boardingPending = false
  private armed = false

  constructor(private recoil:(effect:Feedback, scale:number)=>void, private clearRecoil:()=>void) {
    try {
      const saved=localStorage.getItem('bus31:haptics')
      if(saved==='MED' || saved==='OFF') this.level=saved
    } catch { /* The setting remains available for this session. */ }
  }

  unlock() {
    this.armed=true
    if(this.level==='OFF') return
    try {
      const Audio = window.AudioContext ?? (window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext
      if(Audio && !this.context){
        this.context=new Audio()
        this.output=this.context.createGain()
        this.output.gain.value=.7
        this.output.connect(this.context.destination)
      }
      if(this.context && this.context.state!=='running') void this.context.resume().catch(()=>{})
    } catch { /* Recoil still works without Web Audio. */ }
    if(this.boardingPending) {
      this.boardingPending=false
      this.play('boarding')
    }
  }

  setLevel(level:HapticLevel) {
    this.level=level
    this.stopOutputs()
    this.queue=[]
    try { localStorage.setItem('bus31:haptics',level) } catch { /* Session only. */ }
    this.advance()
  }

  boarding() {
    if(this.armed) this.play('boarding')
    else this.boardingPending=true
  }

  play(event:HapticEvent, mashDuration=18) {
    if(this.level==='OFF' || document.hidden) return
    const effect=event==='mash'?{...effects.mash,pattern:[mashDuration]}:effects[event]
    if(!this.current || effect.priority>this.current.priority || (effect.priority===1 && this.current.priority===1)){
      this.stopOutputs()
      this.queue=this.queue.filter(item=>item.effect.priority>=effect.priority)
      this.start(effect)
    } else if(effect.priority>=2) {
      this.queue.push({effect,expires:performance.now()+240})
      this.queue.sort((a,b)=>b.effect.priority-a.effect.priority)
      this.queue.length=Math.min(this.queue.length,4)
    }
  }

  loop(event:Loop, enabled:boolean) {
    if(enabled) this.loops.add(event)
    else {
      this.loops.delete(event)
      if(this.runningLoop===event) this.stopOutputs()
    }
    if(!this.current) this.advance()
  }

  stop() {
    this.loops.clear()
    this.queue=[]
    this.boardingPending=false
    this.stopOutputs()
  }

  dispose() {
    this.stop()
    if(this.context && this.context.state!=='closed') void this.context.close().catch(()=>{})
    this.context=undefined
    this.output=undefined
    this.armed=false
  }

  private advance() {
    if(this.level==='OFF' || document.hidden) return
    this.queue=this.queue.filter(item=>item.expires>=performance.now())
    const next=this.queue.shift()
    if(next) this.start(next.effect)
    else {
      const loop=[...this.loops].at(-1)
      if(loop) this.start(effects[loop],loop)
    }
  }

  private stopOutputs() {
    clearTimeout(this.timer)
    if(this.current) this.vibrate(0)
    this.clearRecoil()
    this.current=undefined
    this.runningLoop=undefined
    for(const {osc,gain} of this.voices) {
      gain.disconnect()
      try { osc.stop() } catch { /* The oscillator has already ended. */ }
    }
    this.voices.clear()
  }

  private vibrate(pattern:number|number[]) {
    try { return navigator.vibrate?.(pattern) === true } catch { return false }
  }

  private start(effect:Feedback, loop?:Loop) {
    this.current=effect
    this.runningLoop=loop
    const scale=this.level==='MED' ? .55 : 1
    const pattern=effect.pattern.map((ms,index)=>index%2===0?Math.max(8,Math.round(ms*scale)):ms)
    const motor=this.vibrate(pattern)
    let duration=0
    pattern.forEach((ms,index)=>{
      if(index%2===0){
        if(!motor) this.tone(loop==='nitro'?58+index*3:effect.hz,duration,ms,.37*scale)
        if(effect.metal) {
          this.tone(315,duration,Math.min(ms,95),.11*scale)
          this.tone(743,duration,Math.min(ms,60),.055*scale)
        }
      }
      duration+=ms
    })
    this.clearRecoil()
    this.recoil(effect,scale*(motor ? .75 : 1))
    this.timer=setTimeout(()=>{
      this.current=undefined
      this.runningLoop=undefined
      this.advance()
    },duration)
  }

  private tone(hz:number, delay:number, duration:number, volume:number) {
    const context=this.context
    if(!context || !this.output || context.state==='closed') return
    // The first gesture can schedule audio while Safari resumes its context.
    const start=context.currentTime+delay/1000
    const end=start+duration/1000
    const osc=context.createOscillator()
    const gain=context.createGain()
    const voice={osc,gain}
    this.voices.add(voice)
    osc.frequency.value=hz
    gain.gain.setValueAtTime(.001,start)
    gain.gain.exponentialRampToValueAtTime(volume,start+.004)
    gain.gain.exponentialRampToValueAtTime(.001,end)
    osc.connect(gain).connect(this.output)
    osc.onended=()=>{
      osc.disconnect()
      gain.disconnect()
      this.voices.delete(voice)
    }
    osc.start(start)
    osc.stop(end)
  }
}
