import { strikes, type Attack } from './frameData'
import { fighters, type Move } from '../assets'
import { seededRandom } from './random'
import { plan, type Difficulty } from './ai'

export const actions = ['left','right','up','down','light','heavy','block','special'] as const
export type Action = typeof actions[number]
export type Seat = 0 | 1
export type GameMode = 'arcade'|'local'|'party'|'survival'|'training'
export const modifiers=['2× Damage','Vampire Lifesteal','Hyper Speed','Infinite Rage'] as const
export type Modifier=typeof modifiers[number]
type Pending = { action:'light'|'heavy'|'special', direction:number, vertical:number, until:number }
type Stance = 'ready'|'attack'|'blockstun'|'hitstun'|'launch'|'knockdown'
export const roundSeconds = 60
export const meterCost = 40
const bufferLength = .14
const limit = 4.25
type Swing = { kind:Attack, started:number, resolved:boolean, connected:boolean }
const createPlayer = (fighter:number, seat:Seat) => ({
  fighter, hp:100, meter:30, x:seat===0?-1.55:1.55, z:0, y:0, vx:0, vy:0,
  facing:seat===0?1:-1, move:'idle' as Move, until:0, stance:'ready' as Stance, blocked:false,
  stunUntil:0, swing:undefined as Swing|undefined, combo:0, comboUntil:0, lastHit:-1, comboDamage:0, guard:100, counterUntil:0, guardBreakUntil:0, jabChain:0, crouch:false, jump:false, dashUntil:0, dashDir:0,
  lastDir:0, lastTap:-1, rageUsed:false, knockedBy:undefined as Seat|undefined,
  input:new Set<Action>(), buffer:[] as Pending[],
})
type Player = ReturnType<typeof createPlayer>
export type Spark = { id:number, at:number, x:number, y:number, z:number, color:string, kind:Attack|'guard'|'ko'|'core', facing:number, damage?:number }
export type FightCue = 'light'|'heavy'|'special'|'guard'|'ko'|'rope'
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value))

export class Game {
  players:[Player,Player]
  wins:[number,number]=[0,0]
  phase:'fight'|'round'|'gauntlet'|'match'='fight'
  remaining=roundSeconds
  elapsed=0
  clock=0
  impactUntil=0
  shakeUntil=0
  winner=-1
  outcome:'K.O.'|'TIME OVER — POWER JUDGMENT'|'DRAW'='DRAW'
  core=false
  coreAt=0
  suddenDeath=false
  gauntlet=1
  rageSeat:Seat|undefined
  nextCore=20
  cinematicUntil=0
  finishUntil=0
  round=1
  streak=0
  modifier?:Modifier
  private pendingOutcome:Game['outcome']='K.O.'
  get finishLabel(){return this.pendingOutcome}
  readonly cpu:boolean
  private initialPair:[number,number]
  sparks:Spark[]=[]
  private serial=0
  private cpuAt=0

  trainingGuard:'off'|'standing'|'crouching'='off'
  showRanges=true
  inputHistory:{tick:number,seat:Seat,keys:Action[]}[]=[]
  ticks=0
  private random:()=>number

  constructor(readonly pair:[number,number],readonly mode:GameMode,readonly difficulty:Difficulty,private cue:(kind:FightCue,seat?:Seat)=>void=()=>{},readonly seed=0x41414631) {
    this.random=seededRandom(seed)
    this.cpu=mode==='arcade'||mode==='survival'
    this.initialPair=[...pair]
    this.players=[createPlayer(pair[0],0),createPlayer(pair[1],1)]
  }

  private forward(p:Player){return Number(p.input.has('right'))-Number(p.input.has('left'))}
  private vertical(p:Player){return Number(p.input.has('up'))-Number(p.input.has('down'))}

  input(seat:Seat, next:ReadonlySet<Action>) {
    if(this.phase!=='fight') return
    const p=this.players[seat]
    const before=p.input
    if(this.mode==='training' && (before.size!==next.size||[...next].some(key=>!before.has(key)))){
      this.inputHistory.push({tick:this.ticks,seat,keys:[...next]})
      if(this.inputHistory.length>18)this.inputHistory.shift()
    }
    p.input=new Set(next)
    for(const [action,dir] of [['left',-1],['right',1]] as const) {
      if(!next.has(action)||before.has(action)) continue
      if(p.lastDir===dir && this.elapsed-p.lastTap<=.245 && p.stance==='ready' && !p.blocked) {
        p.dashUntil=this.clock+.19
        p.dashDir=dir
        p.lastTap=-1
      } else {p.lastDir=dir;p.lastTap=this.elapsed}
    }
    if(next.has('up')&&!before.has('up')&&p.stance==='ready'&&!p.y&&!next.has('special')) p.jump=true
    for(const action of ['light','heavy','special'] as const) if(next.has(action)&&!before.has(action)){
      p.buffer=p.buffer.filter(entry=>entry.action!==action && entry.until>=this.elapsed)
      p.buffer.push({action,direction:this.forward(p),vertical:this.vertical(p),until:this.elapsed+bufferLength})
    }
  }

  clearInputs() {
    for(const p of this.players){p.input.clear();p.buffer=[]}
  }

  resetTraining(){
    if(this.mode!=='training')return
    this.players=[createPlayer(this.pair[0],0),createPlayer(this.pair[1],1)]
    this.remaining=roundSeconds
    this.impactUntil=this.finishUntil=this.shakeUntil=this.cinematicUntil=0
    this.rageSeat=undefined;this.core=false;this.nextCore=20
    this.sparks=[];this.inputHistory=[];this.phase='fight';this.winner=-1
  }

  next() {
    if(this.phase==='fight') return
    const survival=this.mode==='survival'
    const carry=survival && this.phase==='round'
    const health=carry?Math.min(100,this.players[0].hp+24):100
    if(this.phase==='match'){
      this.wins=[0,0];this.streak=0;this.round=1;this.gauntlet=1;this.modifier=undefined
      this.pair[1]=this.initialPair[1]
    } else if(this.phase==='gauntlet'){
      this.gauntlet++
      this.round=1
      this.wins=[0,0]
      const opponents=fighters.map((_,i)=>i).filter(i=>i!==this.initialPair[0]&&i!==this.initialPair[1])
      this.pair[1]=opponents[(this.initialPair[1]+this.gauntlet-2)%opponents.length]
    } else {
      this.round++
      if(carry){
        const contenders=fighters.map((_,i)=>i).filter(i=>i!==this.pair[1])
        this.pair[1]=contenders[Math.floor(this.random()*contenders.length)]
      }
    }
    this.players=[createPlayer(this.pair[0],0),createPlayer(this.pair[1],1)]
    this.players[0].hp=health
    this.phase='fight'
    this.remaining=roundSeconds
    this.impactUntil=this.shakeUntil=this.cinematicUntil=this.finishUntil=0
    this.core=false;this.nextCore=20;this.coreAt=0;this.suddenDeath=false;this.rageSeat=undefined
    this.pendingOutcome='K.O.'
    this.winner=-1
    this.sparks=[]
    this.cpuAt=this.clock+.31
  }

  private end(winner:number,outcome:Game['outcome']) {
    this.winner=winner
    this.outcome=outcome
    if(winner===0 || winner===1) this.wins[winner]++
    if(this.mode==='survival'){
      if(winner===0){
        this.streak++;this.modifier=modifiers[Math.floor(this.random()*modifiers.length)]
        this.phase=this.streak>=3?'match':'round'
      } else this.phase='match'
    } else if(this.mode==='arcade'&&this.wins[0]>=2&&this.gauntlet<3) this.phase='gauntlet'
    else this.phase=this.wins.some(wins=>wins>=2)?'match':'round'
    this.clearInputs()
  }

  private cpuInput() {
    if(this.clock<this.cpuAt) return
    const {next,delay}=plan(this.difficulty,this.players[1],this.players[0],this.clock,this.random)
    this.input(1,next)
    this.cpuAt=this.clock+delay
  }

  private spark(kind:Spark['kind'],x:number,y:number,z:number,color:string,facing=1,damage?:number) {
    this.sparks.push({id:++this.serial,at:this.elapsed,x,y,z,color,kind,facing,damage})
  }

  private finish(loser:Seat,outcome:Game['outcome']) {
    const p=this.players[loser]
    p.hp=0;p.swing=undefined;p.move='down';p.stance='knockdown'
    this.pendingOutcome=outcome
    this.finishUntil=this.elapsed+.92
    this.shakeUntil=this.elapsed+.42
    this.spark('ko',p.x,p.y+1,p.z,'#ffb36b',p.facing)
    this.cue('ko',loser)
  }

  private special(p:Player,pending:Pending):Attack {
    if(p.meter>=100 || p.hp<30 && !p.rageUsed) return 'rage'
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
    const wanted=pending?.action
    const next=wanted==='special'?this.special(p,pending):wanted==='heavy'?(p.jabChain>=2&&canChain?'spin':pending.vertical<0?'sweep':'heavy'):wanted
    const legalChain=canChain && (swing.kind==='light' || swing.kind==='launch' && next==='light')
    if(!next || p.swing && !legalChain) return
    if(wanted==='special' && next!=='rage' && p.meter<meterCost && !(p===this.players[0]&&this.modifier==='Infinite Rage')){p.buffer.shift();return}
    p.buffer.shift()
    if(next==='rage'){
      p.rageUsed=true;p.meter=0
      this.cinematicUntil=this.elapsed+.9
      this.rageSeat=p===this.players[0]?0:1
      this.cue('special')
    } else if(wanted==='special') {
      if(!(p===this.players[0]&&this.modifier==='Infinite Rage')) p.meter-=meterCost
      this.cinematicUntil=this.elapsed+.48
      this.rageSeat=undefined
      this.cue('special')
    }
    if(next!=='light') p.jabChain=0
    p.jump=false
    p.swing={kind:next,started:this.clock,resolved:false,connected:false}
    p.stance='attack'
    p.move=next==='light'?'attack':next==='heavy'||next==='sweep'?'push':'special'
    p.until=this.elapsed
  }

  private advancePlayer(p:Player,dt:number) {
    const dx=this.forward(p)
    p.crouch=p.input.has('down')&&!p.y
    p.blocked=!p.y && (p.stance==='blockstun'||p.stance==='ready'&&p.input.has('block'))
    if(p.jump&&p.stance==='ready'&&!p.blocked){p.vy=5.25;p.y=.01}
    p.jump=false
    if(p.stance==='ready') {
      const fast=p===this.players[0]&&this.modifier==='Hyper Speed'?1.38:1
      const speed=(2.65+fighters[p.fighter].stats[2]*.009)*(p.blocked?.34:p.crouch?.46:1)*fast
      const dash=p.dashUntil>this.clock&&!p.blocked
      p.x+=(dash?p.dashDir*8.6:dx*speed)*dt
      p.move=p.blocked?'guard':dx||dash?'run':'idle'
    }
    if(p.y>0||p.stance==='launch') {
      p.y=Math.max(0,p.y+p.vy*dt)
      p.vy-=17*dt
      if(!p.y && p.vy<0){p.vy=0;if(p.stance==='launch'){p.stance='knockdown';p.stunUntil=this.clock+.42;p.move='down'}}
    }
    const proposed=p.x+p.vx*dt
    if(Math.abs(proposed)>limit && Math.abs(p.vx)>2.2) {
      p.vx*=-.51
      this.spark('guard',p.x,1,p.z,'#ffc477')
      this.cue('rope')
    }
    p.x=clamp(proposed,-limit,limit)
    p.z=clamp(p.z,-1.18,1.18)
    p.vx*=Math.exp(-dt*7)
  }

  private contact(attacker:Player, defender:Player, swing:Swing) {
    const kind=swing.kind, data=strikes[kind]
    const dx=(defender.x-attacker.x)*attacker.facing
    if(dx<-.12 && kind!=='burst' || Math.abs(dx)>data.reach || Math.abs(defender.z-attacker.z)>data.depth || defender.y>1.9 || defender.stance==='knockdown') return
    if(kind==='sweep'&&defender.y>.22) return
    swing.resolved=true
    let guarded=defender.blocked && (kind==='sweep'?defender.crouch:!defender.crouch||kind==='light') && (attacker.x-defender.x)*defender.facing>=-.12
    const counter=!guarded&&!!defender.swing&&!defender.swing.resolved
    if(guarded){
      defender.guard=Math.max(0,defender.guard-(kind==='light'?12:kind==='rage'?52:29))
      if(defender.guard===0){
        guarded=false
        defender.guardBreakUntil=this.elapsed+.9
      }
    }
    const multiplier=.92+fighters[attacker.fighter].stats[0]*.001
    const powerful=kind==='burst'||kind==='wave'||kind==='launch'||kind==='rage'
    const bonus=attacker===this.players[0]&&this.modifier==='2× Damage'?2:1
    const chain=defender.lastHit>0&&this.clock-defender.lastHit<.62
    const scaling=chain?Math.max(.45,1-attacker.combo*.12):1
    const damage=guarded?(powerful?kind==='rage'?7:3:0):this.suddenDeath?defender.hp:Math.max(1,Math.round(data.damage*multiplier*bonus*scaling*(counter?1.2:1)))
    if(!guarded&&attacker===this.players[0]&&this.modifier==='Vampire Lifesteal') attacker.hp=Math.min(100,attacker.hp+Math.ceil(damage*.37))
    defender.hp=Math.max(0,defender.hp-damage)
    defender.swing=undefined
    defender.jabChain=0
    defender.dashUntil=0
    defender.knockedBy=guarded?undefined:attacker===this.players[0]?0:1
    defender.vx=attacker.facing*data.force*(guarded?.48:1)
    attacker.vx=-attacker.facing*(guarded?.75:.32)
    defender.stunUntil=this.clock+(guarded?data.block:data.stun+(counter?.1:0)+(defender.guardBreakUntil>this.elapsed?.25:0))
    if(counter) defender.counterUntil=this.elapsed+.7
    defender.stance=guarded?'blockstun':defender.y>0 || data.lift?'launch':'hitstun'
    if(!guarded && data.lift) defender.vy=data.lift
    defender.move=guarded?'guard':'hit'
    defender.until=this.elapsed
    if(!guarded){
      swing.connected=true
      if(kind==='light') attacker.jabChain++
      attacker.combo=defender.lastHit>0 && this.clock-defender.lastHit<.62?attacker.combo+1:1
      attacker.comboDamage=chain?attacker.comboDamage+damage:damage
      attacker.comboUntil=this.elapsed+.58
      defender.lastHit=this.clock
      if(kind==='light'||kind==='heavy') attacker.meter=Math.min(100,attacker.meter+(kind==='light'?13:19))
    }
    defender.meter=Math.min(100,defender.meter+(guarded?7:9))
    this.impactUntil=Math.max(this.impactUntil,this.elapsed+(guarded?.067:data.stop))
    if(!guarded && kind!=='light') this.shakeUntil=this.elapsed+(kind==='rage'?.44:.23)
    this.spark(guarded?'guard':kind,defender.x-attacker.facing*.2,defender.y+(kind==='sweep'?.37:1.32),defender.z,guarded?'#fbe1b5':fighters[attacker.fighter].color,attacker.facing,damage)
    this.cue(guarded?'guard':kind==='light'?'light':powerful?'special':'heavy',defender===this.players[0]?0:1)
    if(this.mode==='training') defender.hp=Math.max(1,defender.hp)
    if(!defender.hp) this.finish(defender===this.players[0]?0:1,'K.O.')
  }

  tick(dt:number) {
    this.ticks++
    this.elapsed+=dt
    this.sparks=this.sparks.filter(spark=>this.elapsed-spark.at<.48)
    if(this.phase!=='fight') return
    const [a,b]=this.players
    if(!a.hp || !b.hp){
      if(this.elapsed>=this.finishUntil) this.end(a.hp===b.hp?-1:a.hp?0:1,a.hp===b.hp?'DRAW':this.pendingOutcome)
      return
    }
    if(this.mode==='training'){
      const dummy=new Set<Action>()
      if(this.trainingGuard!=='off') dummy.add('block')
      if(this.trainingGuard==='crouching') dummy.add('down')
      this.input(1,dummy)
      for(const p of this.players) if(p.stance==='ready'&&!p.swing){p.hp=100;p.meter=100}
    }else this.remaining=Math.max(0,this.remaining-dt)
    if(this.elapsed<this.impactUntil) return
    const step=dt*(this.cinematicUntil>this.elapsed?.72:1)
    this.clock+=step
    if(this.nextCore<roundSeconds&&roundSeconds-this.remaining+1e-7>=this.nextCore){
      this.core=true;this.nextCore+=20;this.coreAt=this.elapsed
    }
    if(this.modifier==='Infinite Rage') a.meter=100
    if(this.cpu) this.cpuInput()
    for(const [p,rival] of [[a,b],[b,a]]) {
      if(!p.swing && p.stance==='ready' && Math.abs(rival.x-p.x)>.04) p.facing=Math.sign(rival.x-p.x)
      this.prepare(p)
      this.advancePlayer(p,step)
      if(!p.blocked&&p.stance==='ready') p.guard=Math.min(100,p.guard+step*21)
      if(this.core && this.elapsed-this.coreAt>.38 && p.knockedBy!==undefined && Math.abs(p.x)<.71 && Math.abs(p.vx)>1.1){
        const striker=this.players[p.knockedBy]
        striker.meter=100
        p.hp=Math.max(0,p.hp-9)
        this.core=false
        this.spark('core',0,.45,0,'#ffbc5d',p.facing,9)
        this.shakeUntil=this.elapsed+.34
        this.cue('special',p===a?0:1)
        if(!p.hp) this.finish(p===a?0:1,'K.O.')
      }
      if(p.stance==='ready') p.lastHit=-1
      if(this.elapsed>=p.comboUntil){p.combo=0;p.jabChain=0}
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
      if(!swing || swing.resolved) return
      const data=strikes[swing.kind],age=this.clock-swing.started
      if(age<data.startup)return
      if(age>=data.startup+data.active){swing.resolved=true;return}
      if(!['light','heavy','sweep'].includes(swing.kind)&&this.clock-swing.started<strikes[swing.kind].startup+1/120) this.spark(swing.kind,p.x+p.facing*.36,swing.kind==='wave'?.24:1,p.z,fighters[p.fighter].color,p.facing)
      return swing
    })
    if(active[0]) this.contact(a,b,active[0])
    if(active[1]) this.contact(b,a,active[1])
    if(this.remaining===0 && !this.suddenDeath && a.hp && b.hp){
      const scoreA=a.hp*101+a.meter, scoreB=b.hp*101+b.meter
      if(scoreA===scoreB) this.suddenDeath=true
      else this.finish(scoreA>scoreB?1:0,'TIME OVER — POWER JUDGMENT')
    }
  }
}
