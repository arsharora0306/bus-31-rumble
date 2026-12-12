type Clip='menu'|'lock'|'light'|'heavy'|'guard'|'special'|'ko'|'bell'|'step'|'rope'
type Voice='round-one'|'round-two'|'round-three'|'announcer-ko'|'announcer-judgment'
type Cue=Clip|'denied'|'crowd'
const clips:Clip[]=['menu','lock','light','heavy','guard','special','ko','bell','step','rope']
const voices:Voice[]=['round-one','round-two','round-three','announcer-ko','announcer-judgment']
const profiles:Record<Cue,[number,number,number,number]> = {
  menu:[560,215,.08,.16], lock:[110,42,.38,.43], light:[176,47,.12,.3],
  heavy:[109,32,.25,.48], guard:[830,125,.17,.28], special:[390,46,.52,.47],
  ko:[93,28,.65,.6], bell:[960,590,.48,.3], step:[112,48,.1,.13],
  rope:[138,45,.17,.24], denied:[124,49,.23,.42], crowd:[165,60,.91,.2],
}
export class AudioManager {
  private context?:AudioContext
  private bus?:GainNode
  private buffers=new Map<Clip|Voice,AudioBuffer>()
  private preload?:Promise<void>
  private noise?:AudioBuffer
  private level=.72
  private muted=false
  unlock(){
    try{
      const Audio=window.AudioContext ?? (window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext
      if(!Audio) return
      if(!this.context){
        const context=new Audio()
        this.context=context
        this.bus=context.createGain()
        this.bus.gain.value=this.muted?0:this.level
        const compressor=context.createDynamicsCompressor()
        compressor.threshold.value=-13
        compressor.ratio.value=4
        this.bus.connect(compressor).connect(context.destination)
        const noise=context.createBuffer(1,context.sampleRate,context.sampleRate)
        const data=noise.getChannelData(0)
        for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1
        this.noise=noise
      }
      void this.context.resume().catch(()=>{})
      if(!this.preload){
        const context=this.context
        this.preload=Promise.allSettled([...clips,...voices].map(async name=>{
          const prefix=clips.includes(name as Clip)?'.ogg':'.mp3'
          const override:Partial<Record<Clip|Voice,string>>={
            menu:'/audio/ui/hover.mp3',lock:'/audio/ui/confirm.mp3',
            light:'/audio/combat/light.mp3',heavy:'/audio/combat/heavy.mp3',
            guard:'/audio/combat/guard.mp3',ko:'/audio/combat/ko.mp3',
          }
          const r=await fetch(override[name]??('/sounds/'+name+prefix))
          if(r.ok) this.buffers.set(name,await context.decodeAudioData(await r.arrayBuffer()))
        })).then(()=>{})
      }
    } catch { /* Visual feedback remains available. */ }
  }
  mix(volume:number,muted:boolean){
    this.level=volume;this.muted=muted
    if(this.context&&this.bus) this.bus.gain.setTargetAtTime(muted?0:volume,this.context.currentTime,.022)
    if(muted&&typeof speechSynthesis!=='undefined') speechSynthesis.cancel()
  }
  play(cue:Cue){
    const context=this.context,bus=this.bus
    if(!context||!bus||context.state!=='running'||this.muted) return
    const [start,end,duration,volume]=profiles[cue], time=context.currentTime
    const clip=this.buffers.get(cue as Clip)
    if(clip){
      const player=context.createBufferSource(), gain=context.createGain()
      player.buffer=clip
      player.playbackRate.value=cue==='light'||cue==='step'?.9+Math.random()*.22:1
      gain.gain.value=cue==='menu'||cue==='step'?.34:.78
      player.connect(gain).connect(bus)
      player.onended=()=>{player.disconnect();gain.disconnect()}
      player.start(time)
    }
    const osc=context.createOscillator(), envelope=context.createGain()
    osc.type=cue==='denied'?'sawtooth':cue==='guard'||cue==='bell'||cue==='special'?'triangle':'sine'
    osc.frequency.setValueAtTime(start,time)
    osc.frequency.exponentialRampToValueAtTime(end,time+duration)
    envelope.gain.setValueAtTime(.001,time)
    envelope.gain.exponentialRampToValueAtTime(volume*(clip?.55:1),time+.008)
    envelope.gain.exponentialRampToValueAtTime(.001,time+duration)
    osc.connect(envelope).connect(bus)
    osc.onended=()=>{osc.disconnect();envelope.disconnect()}
    osc.start(time);osc.stop(time+duration)
    if(this.noise && (!clip||cue==='ko'||cue==='special')){
      const source=context.createBufferSource(), filter=context.createBiquadFilter(), air=context.createGain()
      source.buffer=this.noise;filter.type='bandpass';filter.frequency.value=cue==='crowd'?730:cue==='guard'?1700:420
      air.gain.setValueAtTime(.001,time)
      air.gain.exponentialRampToValueAtTime(cue==='crowd'?.35:.27,time+(cue==='crowd'?.25:.015))
      air.gain.exponentialRampToValueAtTime(.001,time+duration)
      source.connect(filter).connect(air).connect(bus)
      source.onended=()=>{source.disconnect();filter.disconnect();air.disconnect()}
      source.start(time,0,duration)
    }
  }
  announce(phrase:string){
    if(this.muted) return
    const fixed:Record<string,Voice>={'Round 1. Fight!':'round-one','Round 2. Fight!':'round-two','Round 3. Fight!':'round-three','Knockout!':'announcer-ko','Time over. Power judgment!':'announcer-judgment'}
    const voice=this.buffers.get(fixed[phrase])
    if(voice&&this.context?.state==='running'&&this.bus){
      const line=this.context.createBufferSource(), gain=this.context.createGain()
      line.buffer=voice;gain.gain.value=.85
      line.connect(gain).connect(this.bus)
      line.onended=()=>{line.disconnect();gain.disconnect()}
      line.start()
      return
    }
    if(typeof speechSynthesis==='undefined') return
    try{
      speechSynthesis.cancel()
      const line=new SpeechSynthesisUtterance(phrase)
      line.rate=.87;line.pitch=.66;line.volume=Math.min(.83,this.level+.09)
      speechSynthesis.speak(line)
    }catch { /* The ring bell and impact cues still play. */ }
  }
}
export const audio=new AudioManager()
