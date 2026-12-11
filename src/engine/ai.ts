import type { Action } from './combat'

export type Difficulty = 'Rookie'|'Pro'|'Champion'
interface Readout {x:number;z:number;meter:number;hp:number;stance:string;swing?:{started:number;resolved:boolean;kind:string}}
const profiles={
  Rookie:{react:.21,guard:.19,punish:.18},
  Pro:{react:.124,guard:.51,punish:.53},
  Champion:{react:.081,guard:.74,punish:.75},
}
export function plan(difficulty:Difficulty,p:Readout,rival:Readout,clock:number,random:()=>number){
  const profile=profiles[difficulty]
  const gap=Math.abs(p.x-rival.x), depth=Math.abs(p.z-rival.z), toward=p.x>rival.x?'left':'right'
  const next=new Set<Action>()
  const roll=random()
  if(!p.swing && (p.stance==='ready'||p.stance==='blockstun') && gap<2.3 && rival.swing && !rival.swing.resolved && roll<profile.guard){
    next.add('block')
    if(rival.swing.kind==='sweep') next.add('down')
  } else if(!p.swing && p.stance==='ready'){
    if(gap>1.03) next.add(toward)
    if(depth>.43 && gap<1.7) next.add(roll>.5?toward:toward==='left'?'right':'left')
    if(gap<2.55 && depth<.85 && (p.meter>=78||p.hp<30) && roll>.6) next.add('special')
    else if(gap<1.46 && depth<.6) {
      const punish=rival.swing?.resolved && clock-rival.swing.started>.19
      if(punish && roll<profile.punish || roll>.78) next.add('heavy')
      else if(roll>.12) next.add('light')
    }
  }
  return {next,delay:profile.react+random()*.045}
}
