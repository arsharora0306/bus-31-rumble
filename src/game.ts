import { fighters, type Move } from './assets'

export const actions = ['left','right','up','down','light','heavy','block','special'] as const
export type Action = typeof actions[number]
export type Seat = 0 | 1
type Attack = 'light' | 'heavy' | 'burst' | 'wave' | 'launch'
type Pending = { action:'light'|'heavy'|'special', direction:number, vertical:number, until:number }
type Stance = 'ready'|'attack'|'blockstun'|'hitstun'|'launch'|'knockdown'
export const roundSeconds = 60
export const meterCost = 40
const bufferLength = .14
const limit = 4.25
const strikes = {
  light: { startup:.075, recovery:.16, chain:.082, reach:1.37, depth:.48, damage:8, stun:.27, block:.115, force:1.15, stop:.037, lift:0 },
  heavy: { startup:.17, recovery:.31, chain:.31, reach:1.56, depth:.57, damage:17, stun:.38, block:.16, force:3.7, stop:.056, lift:0 },
  burst: { startup:.13, recovery:.29, chain:.29, reach:1.8, depth:1.15, damage:22, stun:.43, block:.23, force:5.2, stop:.06, lift:0 },
  wave: { startup:.21, recovery:.37, chain:.37, reach:3.25, depth:.78, damage:23, stun:.46, block:.23, force:6.1, stop:.063, lift:0 },
  launch: { startup:.16, recovery:.29, chain:.15, reach:1.63, depth:.61, damage:19, stun:.42, block:.19, force:1.7, stop:.065, lift:5.9 },
} as const
type Swing = { kind:Attack, started:number, resolved:boolean, connected:boolean }
const createPlayer = (fighter:number, seat:Seat) => ({
  fighter, hp:100, meter:30, x:seat===0?-1.55:1.55, z:0, y:0, vx:0, vy:0,
  facing:seat===0?1:-1, move:'idle' as Move, until:0, stance:'ready' as Stance, blocked:false,
  stunUntil:0, swing:undefined as Swing|undefined, combo:0, comboUntil:0, lastHit:-1,
  input:new Set<Action>(), buffer:[] as Pending[],
})
type Player = ReturnType<typeof createPlayer>
export type Spark = { id:number, at:number, x:number, y:number, z:number, color:string, kind:Attack|'guard'|'ko', facing:number }
export type FightCue = 'light'|'heavy'|'special'|'guard'|'ko'
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value))

export class Game {
  players:[Player,Player]
  wins:[number,number]=[0,0]
  phase:'fight'|'round'|'match'='fight'
  remaining=roundSeconds
  elapsed=0
  clock=0
  impactUntil=0
  shakeUntil=0
  winner=-1
  outcome:'K.O.'|'TIME'|'DRAW'='DRAW'
  sparks:Spark[]=[]
  private serial=0
  private cpuAt=0

  constructor(readonly pair:[number,number],readonly cpu:boolean,private cue:(kind:FightCue)=>void=()=>{}) {
    this.players=[createPlayer(pair[0],0),createPlayer(pair[1],1)]
  }

  private forward(p:Player){return Number(p.input.has('right'))-Number(p.input.has('left'))}
  private vertical(p:Player){return Number(p.input.has('up'))-Number(p.input.has('down'))}

  input(seat:Seat, next:ReadonlySet<Action>) {
    if(this.phase!=='fight') return
    const p=this.players[seat]
    const before=p.input
    p.input=new Set(next)
    for(const action of ['light','heavy','special'] as const) if(next.has(action)&&!before.has(action)){
      p.buffer=p.buffer.filter(entry=>entry.action!==action && entry.until>=this.elapsed)
      p.buffer.push({action,direction:this.forward(p),vertical:this.vertical(p),until:this.elapsed+bufferLength})
    }
  }

  clearInputs() {
    for(const p of this.players){p.input.clear();p.buffer=[]}
  }

  next() {
    if(this.phase==='fight') return
    if(this.phase==='match') this.wins=[0,0]
    this.players=[createPlayer(this.pair[0],0),createPlayer(this.pair[1],1)]
    this.phase='fight'
    this.remaining=roundSeconds
    this.impactUntil=this.shakeUntil=0
    this.winner=-1
    this.sparks=[]
    this.cpuAt=this.clock+.25
  }

  private end(winner:number, outcome:Game['outcome']) {
    this.winner=winner
    this.outcome=outcome
    if(winner===0 || winner===1) this.wins[winner]++
    this.phase=this.wins.some(wins=>wins>=2)?'match':'round'
    this.clearInputs()
  }

  private cpuInput() {
    if(this.clock<this.cpuAt) return
    const p=this.players[1], rival=this.players[0]
    const distance=Math.abs(p.x-rival.x)
    const next=new Set<Action>()
    if(distance>1.06) next.add(p.x>rival.x?'left':'right')
    if(Math.abs(p.z-rival.z)>.21) next.add(p.z>rival.z?'up':'down')
    const roll=Math.random()
    if(rival.swing && distance<1.7 && roll<.42 && !p.swing) next.add('block')
    else if(!p.swing && p.stance==='ready' && distance<2.4 && Math.abs(p.z-rival.z)<.6 && p.meter>=meterCost && roll>.78) next.add('special')
    else if(!p.swing && distance<1.55 && Math.abs(p.z-rival.z)<.48) next.add(roll>.66?'heavy':'light')
    this.input(1,next)
    this.cpuAt=this.clock+.105+Math.random()*.085
  }

  private special(p:Player,pending:Pending):Attack {
    if(pending.vertical>0) return 'launch'
    if(pending.direction===p.facing || pending.vertical<0) return 'wave'
    return 'burst'
  }

  private prepare(p:Player) {
    p.buffer=p.buffer.filter(entry=>entry.until>=this.elapsed)
    const swing=p.swing
    const data=swing && strikes[swing.kind]
    const age=swing ? this.clock-swing.started : 0
    if(swing && data && age>=data.startup+data.recovery) {
      p.swing=undefined
      p.stance='ready'
    }
    if(p.stance!=='ready' && p.stance!=='attack') {
      if(this.clock<p.stunUntil || p.y>0) return
      p.stance='ready'
    }

    const pending=p.buffer[0]
    const canChain=swing?.connected && data && age>=data.startup+data.chain
    const next=pending?.action==='special'?this.special(p,pending):pending?.action
    const legalChain=canChain && (swing.kind==='light' || swing.kind==='launch' && next==='light')
    if(!next || p.swing && !legalChain) return
    if(pending.action==='special' && p.meter<meterCost){p.buffer.shift();return}
    p.buffer.shift()
    if(pending.action==='special') p.meter-=meterCost
    p.swing={kind:next,started:this.clock,resolved:false,connected:false}
    p.stance='attack'
    p.move=next==='light'?'attack':next==='heavy'?'push':'special'
    p.until=this.elapsed
  }

  private advancePlayer(p:Player,dt:number) {
    const dx=this.forward(p), dz=-this.vertical(p)
    p.blocked=p.stance==='blockstun' || p.stance==='ready' && p.input.has('block')
    if(p.stance==='ready') {
      const speed=(2.65+fighters[p.fighter].stats[2]*.009)*(p.blocked?.36:1)/Math.max(1,Math.hypot(dx,dz))
      p.x+=dx*dt*speed
      p.z+=dz*dt*speed*.72
      p.move=p.blocked?'guard':dx||dz?'run':'idle'
    }
    if(p.stance==='launch') {
      p.y=Math.max(0,p.y+p.vy*dt)
      p.vy-=17*dt
      if(!p.y && p.vy<0){p.vy=0;p.stance='knockdown';p.stunUntil=this.clock+.42;p.move='down'}
    }
    p.x=clamp(p.x+p.vx*dt,-limit,limit)
    p.z=clamp(p.z,-1.18,1.18)
    p.vx*=Math.exp(-dt*7)
  }

  private contact(attacker:Player, defender:Player, swing:Swing) {
    const kind=swing.kind, data=strikes[kind]
    const dx=(defender.x-attacker.x)*attacker.facing
    if(dx<-.12 && kind!=='burst' || Math.abs(dx)>data.reach || Math.abs(defender.z-attacker.z)>data.depth || defender.y>1.9 || defender.stance==='knockdown') return
    const guarded=defender.blocked && (attacker.x-defender.x)*defender.facing>=-.12
    const multiplier=.92+fighters[attacker.fighter].stats[0]*.001
    const damage=guarded?(kind==='burst'||kind==='wave'||kind==='launch'?3:0):Math.round(data.damage*multiplier)
    defender.hp=Math.max(0,defender.hp-damage)
    defender.swing=undefined
    defender.vx=attacker.facing*data.force*(guarded?.48:1)
    attacker.vx=-attacker.facing*(guarded?.75:.32)
    defender.stunUntil=this.clock+(guarded?data.block:data.stun)
    defender.stance=guarded?'blockstun':defender.y>0 || data.lift?'launch':'hitstun'
    if(!guarded && data.lift) defender.vy=data.lift
    defender.move=guarded?'guard':'hit'
    defender.until=this.elapsed
    if(!guarded){
      swing.connected=true
      attacker.combo=defender.lastHit>0 && this.clock-defender.lastHit<.54?attacker.combo+1:1
      attacker.comboUntil=this.elapsed+.58
      defender.lastHit=this.clock
      if(kind==='light'||kind==='heavy') attacker.meter=Math.min(100,attacker.meter+(kind==='light'?13:19))
    }
    defender.meter=Math.min(100,defender.meter+(guarded?7:9))
    const ko=defender.hp===0
    this.impactUntil=Math.max(this.impactUntil,this.elapsed+(ko?.07:guarded?.035:data.stop))
    if(ko || !guarded && kind!=='light') this.shakeUntil=this.elapsed+(ko?.38:.21)
    this.sparks.push({id:++this.serial,at:this.elapsed,x:defender.x-attacker.facing*.2,y:defender.y+1.32,z:defender.z,color:guarded?'#89dafa':fighters[attacker.fighter].color,kind:ko?'ko':guarded?'guard':kind,facing:attacker.facing})
    this.cue(ko?'ko':guarded?'guard':kind==='light'||kind==='heavy'?kind:'special')
    if(ko){defender.move='down';defender.stance='knockdown'}
  }

  tick(dt:number) {
    this.elapsed+=dt
    this.sparks=this.sparks.filter(spark=>this.elapsed-spark.at<.48)
    if(this.phase!=='fight' || this.elapsed<this.impactUntil) return
    const [a,b]=this.players
    if(!a.hp || !b.hp){this.end(a.hp===b.hp?-1:a.hp?0:1,'K.O.');return}
    this.clock+=dt
    this.remaining=Math.max(0,this.remaining-dt)
    if(this.cpu) this.cpuInput()
    for(const [p,rival] of [[a,b],[b,a]]) {
      if(!p.swing && p.stance==='ready' && Math.abs(rival.x-p.x)>.04) p.facing=Math.sign(rival.x-p.x)
      this.prepare(p)
      this.advancePlayer(p,dt)
      if(p.stance==='ready') p.lastHit=-1
      if(this.elapsed>=p.comboUntil) p.combo=0
    }
    const gap=Math.abs(a.x-b.x)
    if(Math.abs(a.z-b.z)<.41 && gap<.64 && a.y<.65 && b.y<.65){
      const side=Math.sign(b.x-a.x)||a.facing
      const midpoint=clamp((a.x+b.x)/2,-limit+.32,limit-.32)
      a.x=midpoint-side*.32;b.x=midpoint+side*.32
    }

    // Snapshot both active strikes before contact so simultaneous attacks can trade.
    const active=this.players.map(p=>{
      const swing=p.swing
      if(!swing || swing.resolved || this.clock-swing.started<strikes[swing.kind].startup) return
      swing.resolved=true
      if(swing.kind!=='light'&&swing.kind!=='heavy') this.sparks.push({id:++this.serial,at:this.elapsed,x:p.x+p.facing*.36,y:swing.kind==='wave'?.24:1,z:p.z,color:fighters[p.fighter].color,kind:swing.kind,facing:p.facing})
      return swing
    })
    if(active[0]) this.contact(a,b,active[0])
    if(active[1]) this.contact(b,a,active[1])
    if(this.remaining===0 && a.hp && b.hp) this.end(a.hp===b.hp?-1:a.hp>b.hp?0:1,a.hp===b.hp?'DRAW':'TIME')
  }
}
