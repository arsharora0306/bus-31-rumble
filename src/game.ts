import { fighters, type Move } from './assets'
import { sound } from './audio'
import type { Action, Crowd, Mode, Signal } from './net'

export const perks = ['IRON TICKET', 'EXTRA CHAI', 'EXPRESS LANE']
const events = ['SPEED BREAKER!', 'TICKET CHECKER RAID!', 'CHAI SPILL!']
const specialEffects = ['✷','♥ 🍦','➰','⟲','☣','🍌 🎧','🍾','🍃','✹','🐎']
const makePuzzle = () => {
  const tiles = Array.from({length:9}, (_, i) => i)
  for (let i = 8; i > 0; --i) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[tiles[i], tiles[j]] = [tiles[j], tiles[i]]
  }
  return tiles.every((v,i) => v === i) ? [1,0,2,3,4,5,6,7,8] : tiles
}
const makePlayer = (index: number) => ({
  fighter:index ? 1 : 0, hp:100, ghost:100, hyper:0, x:index ? 1.65 : -1.65, z:0, lane:1, coins:0,
  move:'idle' as Move, until:0, cooldown:0, stun:0, vx:0, guard:false, tiles:makePuzzle(), selected:-1,
  perk:-1, draft:-1, laneAt:0, input:new Set<Action>(), tap:new Set<Action>(), rhythm:0, frenzy:0,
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
export type Impact = (seat:0|1, heavy:boolean) => void

export class Game {
  mode: Mode = 'lobby'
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

  start(local:boolean, cpu:boolean) {
    this.local = local
    this.cpu = cpu
    this.winner = -1
    this.rounds = [0,0]
    this.stages = []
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
    const tiles = makePuzzle()
    this.players.forEach((p,i) => {
      Object.assign(p, {hp:100, ghost:100, hyper:mode === 'roof' ? 30 : 0, x:i ? 1.65 : -1.65, z:0,
        lane:1, coins:0, move:'idle', until:0, cooldown:0, stun:0, vx:0, guard:false,
        tiles:[...tiles], selected:-1, draft:-1, rhythm:0, laneAt:0})
      p.input.clear()
      p.tap.clear()
      p.frenzy=0
    })
  }
  finishStory() { if (this.mode === 'story') this.enter('ring', 0) }
  popup(text:string, x:number, y:number, color:string) {
    this.popups.push({id:++this.nextId,text,x,y,color,expires:this.elapsed + 1.45})
  }
  signal(i:number, s:Signal) {
    const p = this.players[i]
    if (s.type === 'pick' && this.mode === 'lobby' && fighters[s.index]) p.fighter = s.index
    if (s.type === 'input' && !this.cutUntil && (this.mode==='ring' || this.mode==='roof' || this.mode==='highway')) {
      if (s.pressed) {
        if (!p.input.has(s.action)) p.tap.add(s.action)
        p.input.add(s.action)
      } else p.input.delete(s.action)
    }
    if (s.type === 'tile' && this.mode === 'puzzle' && !this.cutUntil && Number.isInteger(s.index) && s.index >= 0 && s.index < 9) {
      if (p.selected === -1) p.selected = s.index
      else {
        ;[p.tiles[p.selected],p.tiles[s.index]] = [p.tiles[s.index],p.tiles[p.selected]]
        p.selected = -1
        if (p.tiles.every((value,index) => value === index)) {
          sound('zap')
          this.shakeUntil = this.elapsed + .7
          this.popup('PUZZLE SOLVED ⚡', 0, 2.6, '#00f5ff')
          this.finishRound(i)
        }
      }
    }
    if (s.type === 'perk' && this.mode === 'draft' && perks[s.index] && p.draft === -1) {
      p.draft = s.index
      p.perk = s.index
      if (this.players.every(player => player.draft >= 0)) this.resumeDraft()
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
    this.enter(this.stage === 0 ? 'ring' : 'roof')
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
  finishRound(i:number) {
    if (this.cutUntil) return
    this.rounds[i]++
    this.nextRound = i
    this.cutUntil = this.elapsed + 1.65
    this.banner = this.mode === 'puzzle' ? 'LIGHTNING SOLVE!' : this.mode === 'highway' ? 'FINISH LINE!' : this.mode === 'roof' ? 'RING OUT!' : 'K.O.!'
    this.bannerUntil = this.cutUntil
    this.impact((1-i) as 0|1, true)
  }
  advance() {
    const i = this.nextRound
    const target = [2,1,1,3][this.stage]
    if (this.rounds[i] < target) {
      this.enter('draft')
      return
    }
    this.stages.push(i)
    this.rounds = [0,0]
    if (this.stage < 3) {
      const next = this.stage + 1
      this.enter((['ring','highway','puzzle','roof'] as const)[next], next)
      return
    }
    const totals = [this.stages.filter(s => s === 0).length, this.stages.filter(s => s === 1).length]
    this.winner = totals[0] === totals[1] ? i : Number(totals[1] > totals[0])
    this.streak = this.winner === 0 ? this.streak + 1 : 0
    this.best = Math.max(this.best, this.streak)
    try {
      localStorage.setItem('bus31:streak', String(this.streak))
      localStorage.setItem('bus31:best', String(this.best))
    } catch { /* Keep the current session's scores if storage is blocked. */ }
    this.enter('victory')
  }
  hit(source:number, target:number, damage:number, heavy:boolean, shove:number) {
    const p = this.players[target]
    if (p.guard && !heavy) { damage *= .32; shove *= .3 }
    p.hp = Math.max(0,p.hp-damage)
    p.hyper = Math.min(100,p.hyper + damage * .8)
    p.move = 'hit'
    p.until = this.elapsed + .29
    p.stun = Math.max(p.stun,this.elapsed + (heavy ? .38 : .16))
    p.vx += shove * (source < 0 ? Math.sign(p.x || 1) : Math.sign(p.x - this.players[source].x || 1))
    this.impactUntil = this.elapsed + (heavy ? .105 : .045)
    this.shakeUntil = this.elapsed + (heavy ? .38 : .2)
    this.popup('-' + Math.ceil(damage),p.x,2.35,heavy ? '#ffd600' : '#fff')
    this.impact(target as 0|1,heavy)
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
    const onBeat = Math.abs(this.stageTime * 2.2 - Math.round(this.stageTime * 2.2)) < .19
    if (!special) {
      if (distance < 1.55) {
        const damage = 10 + f.stats[0] * .065
        p.hyper = Math.min(100,p.hyper + (p.perk === 1 ? 21 : 15))
        if (roof && onBeat) { p.rhythm++; this.popup(p.rhythm % 3 ? 'ON BEAT!' : 'OVERDRIVE!',p.x,2.75,'#ccff00'); if(p.rhythm % 3===0) p.hyper=Math.min(100,p.hyper+17) }
        this.hit(i,1-i,damage * (enemy.perk === 0 ? .8 : 1),false,roof ? 4.5 + (onBeat ? (p.rhythm % 3 ? 2.8 : 5.6) : 0) : 1.65)
      } else p.hyper = Math.min(100,p.hyper+3)
      return
    }
    p.hyper -= 35
    sound('special',p.fighter)
    this.popup(specialEffects[p.fighter]+' '+f.special.toUpperCase(),p.x,2.8,f.color)
    const direction = Math.sign(enemy.x-p.x || 1)
    if (f.id === 'abhinav' || f.id === 'inder' || f.id === 'rudra' || f.id === 'abhishek') {
      const projectile = f.id === 'rudra' || f.id === 'abhishek'
      this.hazards.push({x:p.x+direction*.7,z:p.z,owner:i,at:this.elapsed+.12,expires:this.elapsed+(projectile ? 1.25 : 5),name:f.id,color:f.color,velocity:projectile ? direction*5 : 0})
    }
    if (f.id === 'kavya' || f.id === 'diku') p.x += direction * Math.min(1.3,Math.max(0,distance-.65))
    if (f.id === 'bhullar') {
      p.cooldown = this.elapsed + .2
      p.frenzy = this.elapsed + 4
    }
    if (distance < (f.id === 'harshit' || f.id === 'kavya' ? 3.05 : 2.15)) {
      const dmg = (f.id === 'arsh' ? 16.5 * 1.4 : f.id === 'paras' ? 24 : 21)
      this.hit(i,1-i,dmg,true,roof ? (onBeat ? 10 : 7) : 3.2)
      if (f.id === 'inder' || f.id === 'paras') enemy.stun = this.elapsed + .85
    }
  }
  tick(delta:number) {
    const dt = Math.min(delta,.05)
    this.elapsed += dt
    this.popups = this.popups.filter(p => p.expires > this.elapsed)
    for (const p of this.players) p.ghost += (p.hp-p.ghost)*dt*4
    if (this.cutUntil) {
      if (this.elapsed >= this.cutUntil) this.advance()
      return
    }
    if (this.mode === 'story') {
      this.stageTime += delta
      if (this.stageTime >= 10) this.finishStory()
      return
    }
    if (this.mode === 'draft') {
      this.stageTime += dt
      if (this.local && this.cpu && this.players[1].draft < 0) this.signal(1,{type:'perk',index:this.stage % 3})
      if (this.stageTime > 12) this.resumeDraft()
      return
    }
    if (this.mode === 'puzzle') {
      this.stageTime += dt
      if (this.local && this.cpu && this.stageTime > 8 && Math.floor(this.stageTime*1.25) > Math.floor((this.stageTime-dt)*1.25)) {
        const p = this.players[1]
        const idx = p.tiles.findIndex((v,i) => v !== i)
        if (idx !== -1) {
          const correct = p.tiles.indexOf(idx)
          this.signal(1,{type:'tile',index:idx})
          this.signal(1,{type:'tile',index:correct})
        }
      }
      return
    }
    if (this.mode !== 'ring' && this.mode !== 'roof' && this.mode !== 'highway') return
    if (this.elapsed < this.impactUntil) return
    this.stageTime += dt
    if (this.mode === 'highway') {
      this.players.forEach((p,i) => {
        if (this.elapsed > p.laneAt) {
          const right=p.input.has('right') || p.tap.delete('right')
          const left=p.input.has('left') || p.tap.delete('left')
          if (left || right) {
            p.lane = Math.max(0,Math.min(2,p.lane+Number(right)-Number(left)))
            p.laneAt = this.elapsed + .22
            p.tap.delete('left')
            p.tap.delete('right')
          }
          if (i === 1 && this.local && this.cpu) p.lane = Math.floor(this.stageTime*1.45) % 3
        }
        const speed = 1.45
        const index = Math.floor(this.stageTime*speed)
        if (index > Math.floor((this.stageTime-dt)*speed) && p.lane === coinLane(index,i)) {
          p.coins++
          sound('coin')
        }
      })
      if (this.stageTime >= 25 && this.players[0].coins !== this.players[1].coins) this.finishRound(Number(this.players[1].coins > this.players[0].coins))
      return
    }
    if (this.stageTime >= this.eventAt) {
      this.event = events[this.eventIndex++ % events.length]
      this.eventAt += 15
      this.eventUntil = this.elapsed + 3.4
      sound('horn')
      if (this.event === events[0]) for (const p of this.players) { p.vx += Math.sign(p.x || 1)*2; p.move = 'runtoroll'; p.until = this.elapsed+.42 }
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
      p.guard = canMove && p.input.has('guard')
      const speed = (2.6 + fighters[p.fighter].stats[2]/85) * (p.guard ? .48 : 1) * (p.perk === 2 ? 1.16 : 1)
      const other = this.players[1-i]
      const nx = p.x+x*speed*dt
      const nz = p.z+z*speed*dt
      if (Math.hypot(nx-other.x,nz-other.z) > .58 || Math.hypot(nx-other.x,nz-other.z) > Math.hypot(p.x-other.x,p.z-other.z)) { p.x = nx; p.z = nz }
      p.x += p.vx*dt
      p.vx *= Math.pow(.07,dt)
      if (this.mode === 'ring') {
        p.x = Math.max(-3.75,Math.min(3.75,p.x))
        p.z = Math.max(-2,Math.min(2,p.z))
      } else if (Math.abs(p.x)>3.75 || Math.abs(p.z)>1.95) this.finishRound(1-i)
      if (this.elapsed > p.until) p.move = x || z ? 'run' : 'idle'
      if (canMove && this.elapsed > p.cooldown) {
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
export function coinLane(index:number, seat:number) { return ((index * 13 + (index >> 2) + seat*2) % 3 + 3) % 3 }
