import { type Action, type Game, type Seat } from './game'

export type InputMethod = 'keyboard'|'touch'|'gamepad'
const first:Record<string,Action>={KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down',KeyF:'light',KeyG:'heavy',KeyH:'block',KeyJ:'special'}
const second:Record<string,Action>={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',KeyU:'light',KeyI:'heavy',KeyO:'block',KeyP:'special'}
const solo:Record<string,Action>={...first,...second,KeyZ:'light',KeyX:'heavy',KeyC:'block',KeyV:'special'}
const deadzone=.24
const pressed=(pad:Gamepad,index:number)=>!!pad.buttons[index]?.pressed

function readPad(pad:Gamepad) {
  const [x=0,y=0]=pad.axes
  const next=new Set<Action>()
  if(x < -deadzone || pressed(pad,14)) next.add('left')
  if(x > deadzone || pressed(pad,15)) next.add('right')
  if(y < -deadzone || pressed(pad,12)) next.add('up')
  if(y > deadzone || pressed(pad,13)) next.add('down')
  if(pressed(pad,0)) next.add('light')
  if(pressed(pad,2)) next.add('heavy')
  if(pressed(pad,3)||pressed(pad,4)||pressed(pad,6)) next.add('block')
  if(pressed(pad,1)||pressed(pad,5)||pressed(pad,7)) next.add('special')
  return next
}

export class Inputs {
  game?:Game
  private keys=new Set<string>()
  private touched=new Map<number,Action[]>()
  private pads:[Set<Action>,Set<Action>]=[new Set(),new Set()]
  private assigned:[number|undefined,number|undefined]=[undefined,undefined]
  private startPressed=false
  private gamepadBlocked=false

  constructor(private method:(method:InputMethod)=>void,private start:()=>void) {}

  key(event:KeyboardEvent,down:boolean) {
    if(event.ctrlKey||event.altKey||event.metaKey){
      if(!down && this.keys.delete(event.code)) this.sync()
      return
    }
    const used=this.game?.phase==='fight' && !!(this.game.cpu?solo[event.code]:first[event.code]||second[event.code])
    if(!used){if(!down)this.keys.delete(event.code);return}
    event.preventDefault()
    if(down){
      if(event.repeat) return
      this.keys.add(event.code)
      this.method('keyboard')
    } else this.keys.delete(event.code)
    this.sync()
  }

  touch(id:number,state:Action[]) {
    if(state.length){this.touched.set(id,state);this.method('touch')}
    else this.touched.delete(id)
    this.sync()
  }

  poll() {
    if(this.gamepadBlocked) return
    let available:Gamepad[]
    try { available=Array.from(navigator.getGamepads?.()??[]).filter((pad):pad is Gamepad=>!!pad?.connected) }
    catch { this.gamepadBlocked=true;return }
    this.assigned=this.assigned.map(index=>available.some(pad=>pad.index===index)?index:undefined) as typeof this.assigned
    for(const seat of [0,1] as const) if(this.assigned[seat]===undefined) this.assigned[seat]=available.find(pad=>!this.assigned.includes(pad.index))?.index
    let start=false
    for(const seat of [0,1] as const){
      const pad=available.find(candidate=>candidate.index===this.assigned[seat])
      const next=pad?readPad(pad):new Set<Action>()
      if(next.size && ([...next].some(action=>!this.pads[seat].has(action)))) this.method('gamepad')
      this.pads[seat]=next
      if(pad && pressed(pad,9)) start=true
    }
    if(start && !this.startPressed){this.method('gamepad');this.start()}
    this.startPressed=start
    this.sync()
  }

  clear() {
    this.keys.clear()
    this.touched.clear()
    this.pads=[new Set(),new Set()]
    this.game?.clearInputs()
  }

  private sync() {
    const game=this.game
    if(!game || game.phase!=='fight') return
    const a=new Set<Action>([...this.pads[0],...[...this.touched.values()].flat()])
    const b=new Set<Action>(this.pads[1])
    for(const key of this.keys){
      const p1=(game.cpu?solo:first)[key]
      const p2=second[key]
      if(p1) a.add(p1)
      else if(p2) b.add(p2)
    }
    game.input(0,a)
    if(!game.cpu) game.input(1,b)
  }
}
