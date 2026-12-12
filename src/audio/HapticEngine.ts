import type { FightCue } from '../engine/combat'

const impacts:Record<FightCue,{pattern:number[],hz:number,volume:number}> = {
  light:{pattern:[20],hz:79,volume:.12},
  heavy:{pattern:[65,20,34],hz:51,volume:.22},
  special:{pattern:[82,25,65],hz:61,volume:.24},
  guard:{pattern:[25,18,24],hz:77,volume:.10},
  rope:{pattern:[22],hz:72,volume:.10},
  ko:{pattern:[145,45,160],hz:46,volume:.28},
}

export class HapticEngine {
  private audio?:AudioContext
  private koUntil=0

  unlock() {
    try {
      const Audio=window.AudioContext ?? (window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext
      if(Audio) this.audio??=new Audio()
      if(this.audio?.state!=='running') void this.audio?.resume().catch(()=>{})
    } catch { /* Vibration and visual impact still work. */ }
  }

  play(kind:FightCue) {
    if(performance.now()<this.koUntil && kind!=='ko') return
    if(kind==='ko') this.koUntil=performance.now()+350
    const {pattern,hz,volume}=impacts[kind]
    try { navigator.vibrate?.(pattern) } catch { /* Optional hardware. */ }
    if(!this.audio || this.audio.state!=='running') return
    const audio=this.audio
    const tone=audio.createOscillator(), gain=audio.createGain()
    const start=audio.currentTime, duration=kind==='ko'?.35:kind==='light'?.1:.22
    tone.type=kind==='guard'?'triangle':kind==='special'?'triangle':'sine'
    tone.frequency.setValueAtTime(kind==='guard'?260:hz*1.42,start)
    tone.frequency.exponentialRampToValueAtTime(hz,start+duration)
    gain.gain.setValueAtTime(volume,start)
    gain.gain.exponentialRampToValueAtTime(.001,start+duration)
    tone.connect(gain).connect(audio.destination)
    tone.onended=()=>{tone.disconnect();gain.disconnect()}
    tone.start(start)
    tone.stop(start+duration)
  }

  reset(){
    this.koUntil=0
    try {navigator.vibrate?.(0)} catch { /* Optional hardware. */ }
  }

  dispose() {
    this.reset()
    if(this.audio && this.audio.state!=='closed') void this.audio.close().catch(()=>{})
    this.audio=undefined
  }
}
