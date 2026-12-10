import { fighters, type Move } from './assets'
import { Hunt, defaultRules, tour, type MatchMode, type Rules } from './arcade'
import { Sprint, puzzleAccuracy, rowLocked, rowsComplete, scramblePortrait, sprintDuration } from './sprint'
import { sound } from './audio/SoundEngine'
import type { HapticEvent } from './audio/HapticEngine'
import type { Action, Crowd, Mode, Signal } from './net'

export const perks = ['2X HYPER CHARGE','HEAVYWEIGHT KNOCKBACK','SPEED DEMON','SHIELDED START']
const events = ['SPEED BREAKER!', 'TICKET CHECKER RAID!', 'CHAI SPILL!']
const specialEffects = ['✷','♥ 🍦','➰','⟲','☣','🍌 🎧','🍾','🍃','✹','🐎']
const makePlayer = (index: number) => ({
  fighter:index ? 1 : 0, hp:100, ghost:100, ghostAt:0, hyper:0, x:index ? 1.65 : -1.65, z:0, y:0, vy:0, vz:0, combo:0, comboUntil:0, jab:0, jabUntil:0, guardAt:-10, guardMeter:100,
  move:'idle' as Move, until:0, cooldown:0, stun:0, vx:0, guard:false,
  perk:-1, draft:-1, tiles:[] as number[], selected:-1, specialAt:-10, input:new Set<Action>(), tap:new Set<Action>(), rhythm:0, frenzy:0,
})
type Player = ReturnType<typeof makePlayer>
function readStreak(key:string) {
  try {
    const value=Number(localStorage.getItem(key))
    return Number.isSafeInteger(value) && value>=0 ? value : 0
  } catch { return 0 }
}
type Hazard = {x:number, z:number, owner:number, at:number, expires:number, name:string, color:string, velocity:number}
type Popup = {id:number, text:string, x:number, y:number, color:string, expires:number}
export type Impact = (seat:number, event:HapticEvent) => void

export class Game {
  mode: Mode = 'lobby'
  rules:Rules={...defaultRules}
  course:MatchMode[]=[...tour]
  sprinters=[new Sprint(),new Sprint()]
  lightningAt=-10
  lightningTarget=0
  clash=0
  draftSeat=-1
  hunt=new Hunt(0)
  huntHeat=0
  huntScores=[0,0]
  sparks:{id:number,x:number,y:number,z:number,at:number,color:string,heavy:boolean}[]=[]
  players = [makePlayer(0), makePlayer(1)]
  rounds = [0,0]
  stages: number[] = []
  elapsed = 0
  stageTime = 0
  stage = 0
  event = ''
  eventUntil = 0
  eventAt = 15
  eventIndex = 0
  banner = ''
  bannerUntil = 0
  popups: Popup[] = []
  hazards: Hazard[] = []
  impactUntil = 0
  shakeUntil = 0
  cutUntil = 0
  winner = -1
  nextRound = -1
  local = false
  cpu = true
  streak = readStreak('bus31:streak')
  best = readStreak('bus31:best')
  private nextId = 0
  private crowdAt = 0
  private impact: Impact = () => undefined
  setImpact(fn: Impact) { this.impact = fn }

  get onBeat() { return Math.abs(this.stageTime*2.2-Math.round(this.stageTime*2.2))<.19 }

  start(local:boolean, cpu:boolean) {
    if(this.mode==='lobby' && !local) this.players.forEach((_,i)=>this.impact(i,'lock'))
    this.local = local
    this.cpu = cpu
    this.winner = -1
    this.rounds = [0,0]
    this.stages = []
    this.course=this.rules.playlist==='tour'?[...tour]:[this.rules.playlist]
    this.huntHeat=0
    this.huntScores=[0,0]
    this.eventIndex = 0
    this.crowdAt = 0
    this.players.forEach(p => { p.perk = -1 })
    this.enter('story', 0)
  }
  enter(mode:Mode, stage = this.stage) {
    this.mode = mode
    this.stage = stage
    this.stageTime = 0
    this.eventAt = 15
    this.event = ''
    this.banner = ''
    this.cutUntil = this.impactUntil = this.shakeUntil = 0
    this.nextRound = -1
    this.hazards = []
    this.popups = []
    this.sparks=[]
    if(mode==='highway') this.sprinters=[new Sprint(),new Sprint()]
    this.lightningAt=-10
    this.clash=0
    const tiles=mode==='blitz'?scramblePortrait():[]
    if(mode==='hunt') this.hunt=new Hunt(this.huntHeat)
    this.players.forEach((p,i) => {
      Object.assign(p, {hp:100, ghost:100, ghostAt:0, hyper:mode === 'roof' ? 30 : 0, x:i ? 1.65 : -1.65, z:0,
        y:0, vy:0, vz:0, combo:0, comboUntil:0, jab:0, jabUntil:0, guardAt:-10, guardMeter:100, move:'idle', until:0, cooldown:0, stun:0, vx:0, guard:false,
        draft:-1, rhythm:0, tiles:[...tiles],selected:-1,specialAt:-10})
      p.input.clear()
      p.tap.clear()
      p.frenzy=0
    })
  }
  finishStory() { if (this.mode === 'story') this.enter('drop',0) }
  popup(text:string, x:number, y:number, color:string) {
    this.popups.push({id:++this.nextId,text,x,y,color,expires:this.elapsed + 1.45})
  }
  signal(i:number, s:Signal) {
    const p = this.players[i]
    if (s.type === 'pick' && this.mode === 'lobby' && fighters[s.index]) p.fighter = s.index
    if (s.type === 'input' && !this.cutUntil && (this.mode==='ring' || this.mode==='roof' || this.mode==='highway' || this.mode==='hunt')) {
      if (s.pressed) {
        if (!p.input.has(s.action)) {
          p.tap.add(s.action)
          if(s.action==='guard') p.guardAt=this.elapsed
        }
        p.input.add(s.action)
      } else p.input.delete(s.action)
    }
    if(s.type==='tile' && this.mode==='blitz' && !this.cutUntil && p.tiles[s.index]!==undefined && !rowLocked(p.tiles,s.index)){
      if(p.selected<0){p.selected=s.index;this.impact(i,'tile');return}
      const first=p.selected
      p.selected=-1
      if(first===s.index) return
      const previous=[...p.tiles]
      const before=rowsComplete(p.tiles)
      ;[p.tiles[first],p.tiles[s.index]]=[p.tiles[s.index],p.tiles[first]]
      const after=rowsComplete(p.tiles)
      if(after>before){
        this.lightningAt=this.elapsed
        this.lightningTarget=1-i
        this.sparks.push({id:++this.nextId,x:i===0?2:-2,y:1.4,z:0,at:this.elapsed,color:'#6cfaff',heavy:true})
        sound('zap')
      }
      const snapped=[first,s.index].some(index=>p.tiles[index]===index && previous[index]!==index)
      if(after===3) this.finishRound(i,true)
      else this.impact(i,snapped?'snap':'tile')
    }
    if (s.type === 'perk' && this.mode === 'draft' && i===this.draftSeat && perks[s.index] && p.draft === -1) {
      p.draft = s.index
      p.perk = s.index
      this.resumeDraft()
    }
  }
  release(seat?:number) {
    for (const [index,p] of this.players.entries()) {
      if (seat!==undefined && seat!==index) continue
      p.input.clear()
      p.tap.clear()
    }
  }
  resumeDraft() {
    if (this.mode !== 'draft') return
    this.enter(this.course[this.stage])
  }
  crowd(item:Crowd) {
    if (this.elapsed < this.crowdAt) return
    this.crowdAt = this.elapsed + .22
    const messages = {samosa:'🥟 SAMOSA INCOMING',chai:'☕ CHAI INCOMING',horn:'📣 BUS HORN',fire:'🔥 CROWD ON FIRE',cheer:'🙌 CHITKARA!'}
    this.popup(messages[item],Math.random() * 3 - 1.5,3.1,'#ffd600')
    if (item === 'horn') sound('horn')
    if ((this.mode === 'ring' || this.mode === 'roof') && (item === 'samosa' || item === 'chai')) {
      this.hazards.push({x:Math.random()*4-2,z:0,owner:-1,at:this.elapsed+.5,expires:this.elapsed+2,name:item,color:item === 'chai' ? '#a66d30' : '#ffd600',velocity:0})
    }
  }
  finishRound(i:number, solved=false) {
    if (this.cutUntil) return
    if(i>=0) this.rounds[i]++
    this.nextRound = i
    this.cutUntil = this.elapsed + 1.65
    this.banner = i<0 ? 'DRAW!' : this.mode === 'hunt' ? (i===this.hunt.seeker?'SEEKER WINS HEAT!':'HIDER ESCAPES!') : this.mode === 'blitz' ? 'VOLTAGE KO!' : this.mode === 'highway' ? 'FINISH LINE!' : this.mode === 'roof' ? 'RING OUT!' : 'K.O.!'
    this.bannerUntil = this.cutUntil
    if(solved){
      this.impact(i,'puzzleWin')
      this.impact(1-i,'puzzleLoss')
    } else if(i>=0 && this.mode!=='blitz' && this.mode!=='highway') this.impact(1-i,'KO_IMPACT')
  }
  advance() {
    const i = this.nextRound
    const mode=this.course[this.stage]
    const target=mode==='ring'?2:mode==='roof'?3:1
    if(mode==='hunt' && this.huntHeat===0){
      this.huntHeat=1
      this.enter('hunt')
      return
    }
    if(i>=0 && this.rounds[i]<target){
      this.draftSeat=1-i
      this.enter('draft')
      return
    }
    let stageWinner=i
    if(mode==='hunt' && this.rounds[0]===this.rounds[1]){
      stageWinner=this.huntScores[0]===this.huntScores[1] ? -1 : Number(this.huntScores[1]>this.huntScores[0])
    }
    this.stages.push(stageWinner)
    this.rounds=[0,0]
    if(this.stage+1<this.course.length){
      const next=this.stage+1
      this.enter('drop',next)
      return
    }
    const totals = [this.stages.filter(s => s === 0).length, this.stages.filter(s => s === 1).length]
    this.winner=totals[0]===totals[1] ? (this.stages.filter(seat=>seat>=0).at(-1)??-1) : Number(totals[1]>totals[0])
    if(this.winner>=0) this.streak=this.winner===0 ? this.streak+1 : 0
    this.best = Math.max(this.best, this.streak)
    try {
      localStorage.setItem('bus31:streak', String(this.streak))
      localStorage.setItem('bus31:best', String(this.best))
    } catch { /* Keep the current session's scores if storage is blocked. */ }
    this.enter('victory')
  }
  hit(source:number, target:number, damage:number, heavy:boolean, shove:number) {
    const p = this.players[target]
    const attacker=this.players[source]
    if(attacker && p.guard && !heavy && this.elapsed-p.guardAt<.16){
      attacker.stun=this.elapsed+.65
      attacker.combo=0
      p.hyper=Math.min(100,p.hyper+20)
      this.popup('PARRY!',p.x,2.75,'#00f5ff')
      this.impact(target,'parry')
      this.impactUntil=this.elapsed+.12
      return
    }
    let blocked=false
    if(p.guard){
      p.guardMeter=Math.max(0,p.guardMeter-(heavy?58:34))
      if(p.guardMeter===0){
        p.stun=this.elapsed+.9
        this.popup('GUARD BREAK!',p.x,2.7,'#ff1744')
        heavy=true
      } else {
        blocked=true
        damage*=.25
        shove*=.25
      }
    }
    if(attacker && (!p.guard || heavy)){
      attacker.combo=this.elapsed<attacker.comboUntil?attacker.combo+1:1
      attacker.comboUntil=this.elapsed+1.45
      damage*=Math.min(1.45,1+(attacker.combo-1)*.09)
    }
    p.combo=0
    if(p.perk===3 && this.stageTime<6) damage*=.55
    p.hp = Math.max(0,p.hp-damage)
    p.ghostAt=this.elapsed+.3
    p.hyper = Math.min(100,p.hyper + damage * .8)
    p.move = 'hit'
    p.until = this.elapsed + .29
    p.stun = Math.max(p.stun,this.elapsed + (heavy ? .38 : .16))
    if(attacker?.perk===1) shove*=1.35
    const dx=attacker ? p.x-attacker.x : p.x
    const dz=attacker ? p.z-attacker.z : p.z
    const length=Math.hypot(dx,dz)||1
    p.vx+=shove*dx/length
    p.vz+=shove*dz/length
    if((heavy && !p.guard) || p.y>.06) p.vy=Math.max(p.vy,heavy?5.5:3.9)
    this.sparks.push({id:++this.nextId,x:p.x,y:p.y+1.2,z:p.z,at:this.elapsed,color:heavy?'#ffd600':'#00f5ff',heavy})
    this.impactUntil = this.elapsed + (heavy ? .11 : .045)
    this.shakeUntil = this.elapsed + (heavy ? .38 : .2)
    this.popup('-' + Math.ceil(damage),p.x,2.35,heavy ? '#ffd600' : '#fff')
    if(p.hp>0 || this.mode!=='ring') this.impact(target,blocked?'parry':source<0?'hazard':'HIT_IMPACT')
    if (!heavy) sound('hit')
    if (p.hp === 0 && this.mode === 'ring') this.finishRound(1-target)
  }
  attack(i:number, special:boolean) {
    const p = this.players[i]
    const enemy = this.players[1-i]
    const f = fighters[p.fighter]
    if (special && p.hyper < 35) return
    p.cooldown = this.elapsed + (special ? 1.05 : p.frenzy>this.elapsed ? .22 : .48) * (p.perk === 2 ? .76 : 1)
    p.move = special ? 'special' : this.mode === 'roof' ? 'push' : 'attack'
    p.until = this.elapsed + (special ? .66 : .32)
    const distance = Math.hypot(p.x - enemy.x,p.z - enemy.z)
    const roof = this.mode === 'roof'
    const onBeat = this.onBeat
    if (!special) {
      if(!roof){
        p.jab=this.elapsed<p.jabUntil?p.jab%3+1:1
        p.jabUntil=this.elapsed+1.45
        this.impact(i,p.jab===1?'jab1':p.jab===2?'jab2':'jab3')
      }
      if (distance < 1.55) {
        const damage = (10 + f.stats[0] * .065)*(p.frenzy>this.elapsed?1.5:1)
        p.hyper = Math.min(100,p.hyper + (p.perk === 0 ? 30 : 15))
        if (roof && onBeat) { this.impact(i,'rhythm'); p.rhythm++; this.popup(p.rhythm % 3 ? 'ON BEAT!' : 'OVERDRIVE!',p.x,2.75,'#ccff00'); if(p.rhythm % 3===0) p.hyper=Math.min(100,p.hyper+17) }
        this.hit(i,1-i,damage,false,roof ? 4.5 + (onBeat ? (p.rhythm % 3 ? 2.8 : 5.6) : 0) : 1.65)
      } else p.hyper = Math.min(100,p.hyper+3)
      return
    }
    p.specialAt=this.elapsed
    const superMove=p.hyper>=95
    this.impact(i,p.hyper>=100?'hyper':'slam')
    p.hyper-=superMove?95:35
    if(superMove) this.popup('SUPER FINISHER!',p.x,3.25,'#ff1744')
    sound('special',p.fighter)
    this.popup(specialEffects[p.fighter]+' '+f.special.toUpperCase(),p.x,2.8,f.color)
    const direction = Math.sign(enemy.x-p.x || 1)
    if (f.id === 'abhinav' || f.id === 'inder' || f.id === 'rudra' || f.id === 'abhishek') {
      const projectile = f.id === 'rudra' || f.id === 'abhishek'
      this.hazards.push({x:p.x+direction*.7,z:p.z,owner:i,at:this.elapsed+.12,expires:this.elapsed+(projectile ? 1.25 : 5),name:f.id,color:f.color,velocity:projectile ? direction*5 : 0})
    }
    if (f.id === 'kavya' || f.id === 'diku') p.x += direction * Math.min(1.3,Math.max(0,distance-.65))
    if(f.id==='arsh'||f.id==='harshit') p.vy=Math.max(p.vy,f.id==='harshit'?6.3:4.8)
    if (f.id === 'bhullar') {
      p.cooldown = this.elapsed + .2
      p.frenzy = this.elapsed + 4
    }
    if (distance < (f.id === 'harshit' || f.id === 'kavya' ? 3.05 : 2.15)) {
      const dmg = (f.id === 'arsh' ? 16.5 * 1.4 : f.id === 'paras' ? 24 : 21)
      this.hit(i,1-i,dmg*(superMove?1.8:1),true,roof ? (onBeat ? 10 : 7) : superMove?6:3.2)
      if (f.id === 'inder' || f.id === 'paras') enemy.stun = this.elapsed + .85
    }
  }
  tick(delta:number) {
    const dt = Math.min(delta,.05)
    this.elapsed += dt
    this.sparks=this.sparks.filter(s=>this.elapsed-s.at<.6)
    this.popups = this.popups.filter(p => p.expires > this.elapsed)
    for (const p of this.players) if(this.elapsed>=p.ghostAt) p.ghost += (p.hp-p.ghost)*dt*4
    if (this.cutUntil) {
      if (this.elapsed >= this.cutUntil) this.advance()
      return
    }
    if (this.mode === 'story') {
      this.stageTime += delta
      if (this.stageTime >= 10) this.finishStory()
      return
    }
    if(this.mode==='drop'){
      this.stageTime+=dt
      if(this.stageTime>=2.4) this.enter(this.course[this.stage])
      return
    }
    if (this.mode === 'draft') {
      this.stageTime += dt
      if (this.local && this.cpu && this.players[1].draft < 0) this.signal(1,{type:'perk',index:this.stage % 3})
      if (this.stageTime > 12) this.resumeDraft()
      return
    }
    if(this.mode==='hunt'){
      this.stageTime+=dt
      const previousBeam=this.hunt.beam
      this.hunt.update(dt,this.stageTime,this.players,this.rules,this.local&&this.cpu)
      this.players.forEach(p=>p.tap.clear())
      const seeker=this.hunt.seeker
      if(this.hunt.beam && this.hunt.beam!==previousBeam) sound('zap')
      const tags=this.hunt.players[seeker].tags
      if(tags>=5 || this.stageTime>=this.rules.huntSeconds){
        this.huntScores[seeker]=tags+(tags>=5?(this.rules.huntSeconds-this.stageTime)/100:0)
        this.finishRound(tags>=5?seeker:1-seeker)
      }
      return
    }
    if(this.mode==='highway'){
      this.stageTime+=dt
      const tripTimes=this.sprinters.map(runner=>runner.trip)
      this.sprinters.forEach((runner,i)=>{
        const coins=runner.coins
        const lane=runner.lane
        const before=runner.effectIndex
        runner.update(dt,this.stageTime,this.players[i],this.local&&this.cpu&&i===1,this.sprinters[1-i])
        if(before!==runner.effectIndex) sound('coin')
        if(runner.coins>coins) this.impact(i,'coin')
        if(runner.lane!==lane) this.impact(i,'lane')
      })
      this.sprinters.forEach((runner,i)=>{if(runner.trip>tripTimes[i]) this.impact(i,'crash')})
      if(this.stageTime>=sprintDuration){
        const [a,b]=this.sprinters
        this.finishRound(Number(b.score>a.score || b.score===a.score&&b.distance>a.distance))
      }
      return
    }
    if(this.mode==='blitz'){
      this.stageTime+=dt
      if(this.local&&this.cpu&&this.stageTime>5&&Math.floor(this.stageTime/2)>Math.floor((this.stageTime-dt)/2)){
        const tiles=this.players[1].tiles
        const index=tiles.findIndex((tile,i)=>tile!==i)
        if(index>=0){
          this.signal(1,{type:'tile',index})
          this.signal(1,{type:'tile',index:tiles.indexOf(index)})
        }
      }
      if(this.stageTime>=30&&!this.cutUntil){
        const a=puzzleAccuracy(this.players[0].tiles),b=puzzleAccuracy(this.players[1].tiles)
        this.finishRound(a===b?-1:Number(b>a))
      }
      return
    }
    if(this.mode!=='ring' && this.mode!=='roof') return
    if(this.elapsed<this.impactUntil) return
    this.stageTime+=dt
    this.clash*=Math.pow(.5,dt)
    if(this.mode==='roof' && Math.hypot(this.players[0].x-this.players[1].x,this.players[0].z-this.players[1].z)<1.55){
      const beat=this.onBeat
      this.players.forEach((p,i)=>{
        if(p.tap.delete('attack')&&this.elapsed>=p.stun){
          p.move='push'
          p.until=this.elapsed+.27
          this.clash+=(i===0?1:-1)*(beat?2.15:1)
          if(beat) this.impact(i,'rhythm')
        }
      })
      if(Math.abs(this.clash)>=3.5){
        const winner=this.clash>0?0:1
        this.popup('SHOCKWAVE!',this.players[winner].x,2.8,'#ffd600')
        this.hit(winner,1-winner,18,true,9)
        this.clash=0
      }
    }
    if(this.stageTime>=45){
      const score=this.players.map(p=>this.mode==='roof'?p.hp-(Math.abs(p.x)+Math.abs(p.z))*4:p.hp)
      this.finishRound(Number(score[1]>score[0]))
      return
    }
    if (this.stageTime >= this.eventAt) {
      this.event = events[this.eventIndex++ % events.length]
      this.eventAt += 15
      this.eventUntil = this.elapsed + 3.4
      sound('horn')
      if (this.event === events[0]) this.players.forEach((p,i)=>{p.vx+=Math.sign(p.x || 1)*2;p.move='runtoroll';p.until=this.elapsed+.42;this.impact(i,'hazard')})
      if (this.event === events[1]) {
        for (const p of this.players) p.hyper = Math.min(100,p.hyper+18)
        this.hazards.push({x:-4,z:0,owner:-1,at:this.elapsed+.4,expires:this.elapsed+3.2,name:'ticket',color:'#ffd600',velocity:2.6})
      }
      if (this.event === events[2]) this.hazards.push({x:0,z:0,owner:-1,at:this.elapsed,expires:this.elapsed+4,name:'chai',color:'#cd9a53',velocity:0})
    }
    const cpu = this.players[1]
    if (this.local && this.cpu) {
      cpu.input.clear()
      const rival = this.players[0]
      if (Math.abs(rival.x - cpu.x) > 1.08) cpu.input.add(rival.x < cpu.x ? 'left' : 'right')
      if (Math.abs(rival.z - cpu.z) > .3) cpu.input.add(rival.z < cpu.z ? 'up' : 'down')
      if (Math.hypot(rival.x - cpu.x,rival.z-cpu.z) < 1.65 && Math.sin(this.elapsed * 4) > -.36) cpu.input.add(cpu.hyper >= 35 ? 'special' : 'attack')
    }
    this.players.forEach((p,i) => {
      if (this.cutUntil) return
      const canMove = this.elapsed > p.stun
      const x = canMove ? Number(p.input.has('right'))-Number(p.input.has('left')) : 0
      const z = canMove ? Number(p.input.has('down'))-Number(p.input.has('up')) : 0
      p.guard=canMove && p.y<.05 && p.guardMeter>0 && p.input.has('guard')
      if(!p.input.has('guard')) p.guardMeter=Math.min(100,p.guardMeter+dt*39)
      const speed = (2.6 + fighters[p.fighter].stats[2]/85) * (p.guard ? .48 : 1) * (p.frenzy>this.elapsed?1.5:1) * (p.perk === 2 ? 1.16 : 1)
      const other = this.players[1-i]
      const nx = p.x+x*speed*dt
      const nz = p.z+z*speed*dt
      if (Math.hypot(nx-other.x,nz-other.z) > .58 || Math.hypot(nx-other.x,nz-other.z) > Math.hypot(p.x-other.x,p.z-other.z)) { p.x = nx; p.z = nz }
      p.x += p.vx*dt
      p.z+=p.vz*dt
      p.vx *= Math.pow(.07,dt)
      p.vz *= Math.pow(.07,dt)
      if(p.y>0 || p.vy>0){
        p.y=Math.max(0,p.y+p.vy*dt)
        p.vy=p.y===0?0:p.vy-16*dt
      }
      if (this.mode === 'ring') {
        p.x = Math.max(-3.75,Math.min(3.75,p.x))
        p.z = Math.max(-2,Math.min(2,p.z))
      } else if (Math.abs(p.x)>3.75 || Math.abs(p.z)>1.95) this.finishRound(1-i)
      if (this.elapsed > p.until) p.move = x || z ? 'run' : 'idle'
      if (canMove && p.y<.09 && this.elapsed > p.cooldown) {
        if ((p.input.has('special') || p.tap.has('special')) && p.hyper >= 35) this.attack(i,true)
        else if (p.input.has('attack') || p.tap.has('attack')) this.attack(i,false)
      }
    })
    this.players.forEach(p=>p.tap.clear())
    this.hazards = this.hazards.filter(h => {
      if (this.elapsed >= h.expires) return false
      h.x += h.velocity*dt
      if (h.name === 'rudra' && h.expires-this.elapsed < .54 && h.velocity) h.velocity = -Math.sign(h.x-this.players[h.owner].x || 1)*6
      if (this.elapsed < h.at || this.cutUntil) return true
      const target = this.players.findIndex((p,i) => i !== h.owner && Math.hypot(p.x-h.x,p.z-h.z) < .65)
      if (target === -1) return true
      this.hit(h.owner,target,h.owner < 0 ? 5 : 13,false,this.mode === 'roof' ? 3.8 : 1.8)
      this.players[target].stun = this.elapsed + (h.name === 'inder' ? 1.05 : .52)
      return false
    })
  }
}
