import type { Action } from './net'

export const tour=['ring','highway','blitz','roof'] as const
export const modes=[...tour,'hunt'] as const
export type MatchMode=typeof modes[number]
export type Playlist='tour'|MatchMode
export const gadgets=['SMOKE','DECOY','BOOST'] as const
export type Gadget=typeof gadgets[number]
export type Rules={playlist:Playlist, huntSeconds:30|45|60, gadget:Gadget}
export const defaultRules:Rules={playlist:'tour',huntSeconds:45,gadget:'SMOKE'}
type Inputs={input:Set<Action>,tap:Set<Action>}
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))

export const compound={width:16,height:10}
export const cover=[
  {x:0,z:0,w:3.5,h:1.6,label:'BUS 31'},
  {x:-4.5,z:-2.5,w:2,h:1.35,label:'DEPOT'},
  {x:4.5,z:2.6,w:2,h:1.35,label:'CAMPUS'},
  {x:3,z:-2.8,w:1.5,h:1.25,label:'TOLL'},
  {x:-3.2,z:2.8,w:1.6,h:1.1,label:'CRATES'},
]
type Position={x:number,z:number}
const inside=(p:Position,c:typeof cover[number],pad=0)=>Math.abs(p.x-c.x)<c.w/2+pad&&Math.abs(p.z-c.z)<c.h/2+pad
function blocked(a:Position,b:Position) {
  for(let n=1;n<32;n++){
    const p={x:a.x+(b.x-a.x)*n/32,z:a.z+(b.z-a.z)*n/32}
    if(cover.some(c=>inside(p,c))) return true
  }
  return false
}
const runner=(side:number)=>({x:side*6.3,z:side*2.2,tags:0,cooldown:0,skillAt:0,dashUntil:0})
export class Hunt {
  players=[runner(-1),runner(1)]
  seeker:number
  smoke:{x:number,z:number,until:number}|undefined
  decoy:{x:number,z:number,until:number}|undefined
  beam:{from:Position,to:Position,until:number}|undefined
  message='SWITCH ROLES AFTER THE HEAT'
  constructor(seeker:number){this.seeker=seeker}
  concealed(time:number) {
    const hider=this.players[1-this.seeker]
    return Boolean(this.smoke && this.smoke.until>time && Math.hypot(this.smoke.x-hider.x,this.smoke.z-hider.z)<2.1)
  }
  update(dt:number,time:number,inputs:Inputs[],rules:Rules,cpu:boolean) {
    if(this.smoke && this.smoke.until<=time) this.smoke=undefined
    if(this.decoy && this.decoy.until<=time) this.decoy=undefined
    if(this.beam && this.beam.until<=time) this.beam=undefined
    this.players.forEach((p,i)=>{
      const seeker=i===this.seeker
      const keys=inputs[i]
      const isCpu=cpu&&i===1
      const other=this.players[1-i]
      let dx=Number(keys.input.has('right'))-Number(keys.input.has('left'))
      let dz=Number(keys.input.has('down'))-Number(keys.input.has('up'))
      if(isCpu){
        const way=seeker?1:-1
        dx=(other.x-p.x)*way
        dz=(other.z-p.z)*way
        if(blocked(p,other)) dz+=Math.sin(time*.9)>0?4:-4
      }
      if(time>=p.skillAt && (keys.tap.has('special') || isCpu && time>3)){
        p.skillAt=time+7
        if(seeker || rules.gadget==='BOOST') {p.dashUntil=time+.8;this.message='BOOST DASH'}
        else if(rules.gadget==='SMOKE') {this.smoke={x:p.x,z:p.z,until:time+3};this.message='SMOKE DEPLOYED'}
        else {this.decoy={x:p.x,z:p.z,until:time+4};this.message='DECOY ACTIVE'}
      }
      const pace=p.dashUntil>time ? 7.2 : keys.input.has('guard') && !seeker ? 1.8 : seeker ? 4.3 : 4
      const length=Math.max(1,Math.hypot(dx,dz))
      const x=clamp(p.x+dx/length*pace*dt,-7.65,7.65)
      const z=clamp(p.z+dz/length*pace*dt,-4.65,4.65)
      if(!cover.some(c=>inside({x,z:p.z},c,.28))) p.x=x
      if(!cover.some(c=>inside({x:p.x,z},c,.28))) p.z=z
    })
    const shooter=this.players[this.seeker]
    const hider=this.players[1-this.seeker]
    const keys=inputs[this.seeker]
    const ai=cpu&&this.seeker===1
    if(time<shooter.cooldown || !(keys.input.has('attack')||keys.tap.has('attack')||ai)) return
    shooter.cooldown=time+.66
    const target=this.decoy??hider
    this.beam={from:{x:shooter.x,z:shooter.z},to:{x:target.x,z:target.z},until:time+.16}
    const range=Math.hypot(shooter.x-target.x,shooter.z-target.z)
    if(blocked(shooter,target) || this.concealed(time) || range>8 || (inputs[1-this.seeker].input.has('guard') && range>4)){
      this.message='TAG BLOCKED · FIND A CLEAR ANGLE'
      return
    }
    if(this.decoy){this.decoy=undefined;this.message='DECOY HIT';return}
    shooter.tags++
    this.message='CLEAN TAG · '+shooter.tags+'/5'
  }
}
