let context: AudioContext | undefined
let beat: ReturnType<typeof setInterval> | undefined
let muted = false
export function unlockAudio() {
  try {
    context ??= new AudioContext()
    void context.resume().catch(() => undefined)
  } catch { /* audio is optional */ }
}
function tone(f: number, end: number, length: number, type: OscillatorType, volume: number, offset = 0) {
  if (!context || context.state !== 'running' || muted) return
  const time = context.currentTime + offset
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(f, time)
  oscillator.frequency.exponentialRampToValueAtTime(end, time + length)
  gain.gain.setValueAtTime(volume, time)
  gain.gain.exponentialRampToValueAtTime(.001, time + length)
  oscillator.connect(gain).connect(context.destination)
  oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()}
  oscillator.start(time)
  oscillator.stop(time + length)
}
export function sound(kind: 'hit'|'special'|'horn'|'coin'|'zap'|'engine', fighter = 0) {
  if (kind === 'hit') tone(110, 35, .19, 'triangle', .32)
  if (kind === 'special') {
    if(fighter===1 && !muted && context?.state==='running' && typeof speechSynthesis!=='undefined'){
      const cue=new SpeechSynthesisUtterance('Tappu Tappu!')
      cue.rate=1.3
      cue.volume=.48
      speechSynthesis.speak(cue)
    }
    if(fighter===9) for(let i=0;i<4;i++) tone(115,39,.12,'triangle',.18,i*.105)
    tone(240 + fighter * 43, 65 + fighter * 12, .42, 'sawtooth', .12)
    tone(440 + fighter * 22, 320 + fighter * 11, .23, 'triangle', .16, .08)
  }
  if (kind === 'horn') {
    tone(126, 117, .65, 'sawtooth', .12)
    tone(159, 151, .63, 'triangle', .19)
  }
  if (kind === 'coin') tone(650, 1400, .14, 'sine', .17)
  if (kind === 'zap') tone(480, 34, .4, 'square', .12)
  if (kind === 'engine') tone(68, 49, .72, 'sawtooth', .075)
}
export function music(on: boolean) {
  if (beat) clearInterval(beat)
  beat = undefined
  if (!on) return
  let step = 0
  beat = setInterval(() => {
    tone(91, 33, .19, 'sine', .19)
    tone(step % 4 === 2 ? 215 : 116, 41, .055, 'triangle', .07, .228)
    tone([261.63,311.13,233.08,196][step++%4],177,.16,'square',.025,.115)
  }, 60000 / 132)
}
export function toggleSound() {
  unlockAudio()
  muted = !muted
  return !muted
}
