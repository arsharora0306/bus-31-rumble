import type {Action} from './net'

type Input={input:Set<Action>,tap:Set<Action>}
export const sprintDuration=45
export const laneWidth=2.1
export const sprintLane=(index:number)=>((index*7+(index>>2))%3)-1
export function sprintProp(index:number) {
  const lane=sprintLane(index)
  return {lane,distance:22+index*16,type:index%5===2?'nitro':index%3===0?'barrier':'coin'}
}
export class Sprint {
  lane=0
  x=0
  distance=0
  speed=0
  coins=0
  roll=0
  boost=0
  trip=0
  shot=0
  cooldown=0
  attackAt=0
  effectIndex=0
  facing=0
  update(dt:number, time:number,keys:Input,ai:boolean,rival:Sprint) {
    const held=(action:Action)=>keys.input.has(action)||keys.tap.has(action)
    const previous=this.distance
    const obstacle=sprintProp(Math.max(0,Math.ceil((previous-22)/16)))
    if(ai && obstacle.distance-previous<12){
      this.lane=obstacle.type==='barrier' ? (obstacle.lane===0?-1:0) : obstacle.lane
      if(obstacle.type==='barrier' && Math.abs(this.x-obstacle.lane*laneWidth)<.7) this.roll=time+.62
    }
    if(time>=this.cooldown){
      const steer=Number(held('right'))-Number(held('left'))
      if(!ai && steer){
        this.lane=Math.min(1,Math.max(-1,this.lane+steer))
        this.cooldown=time+.23
      }
    }
    if((keys.tap.has('guard') || keys.tap.has('up')) && time>this.roll+.3 && time>=this.trip) this.roll=time+.62
    if((held('special') || ai&&Math.sin(time*2)>.93) && time>=this.attackAt && time>=this.trip) {
      this.attackAt=time+4
      this.shot=time+.72
      if(Math.abs(this.lane-rival.lane)<=1 && Math.abs(this.distance-rival.distance)<55 && rival.roll<=time) rival.trip=time+.9
    }
    this.facing=this.lane*laneWidth-this.x
    this.x+=this.facing*Math.min(1,dt*10)
    const target=time<this.trip?8:time<this.boost?40:time<this.roll?29:keys.input.has('special')?32:23
    this.speed+=(target-this.speed)*Math.min(1,dt*5)
    this.distance+=this.speed*dt
    if(previous<obstacle.distance && this.distance>=obstacle.distance && Math.abs(this.x-obstacle.lane*laneWidth)<.76){
      if(obstacle.type==='coin') this.coins++
      if(obstacle.type==='nitro') this.boost=time+3.4
      if(obstacle.type==='barrier' && time>=this.roll) this.trip=time+1
      this.effectIndex++
    }
    keys.tap.clear()
  }
  get score(){return Math.floor(this.distance)+this.coins*55}
}

export function rowLocked(tiles:number[],index:number){
  const start=Math.floor(index/3)*3
  const row=tiles.slice(start,start+3)
  return row.length===3 && row.every((value,i)=>value===i+start)
}
export const rowsComplete=(tiles:number[])=>[0,3,6].filter(index=>rowLocked(tiles,index)).length
export const puzzleAccuracy=(tiles:number[])=>tiles.filter((tile,index)=>tile===index).length
export function scramblePortrait(){
  const tiles=[0,1,2,3,4,5,6,7,8]
  for(let i=tiles.length-1;i>0;i--){
    const pick=Math.floor(Math.random()*(i+1))
    ;[tiles[i],tiles[pick]]=[tiles[pick],tiles[i]]
  }
  if(rowsComplete(tiles)>0) return [4,8,1,2,0,6,5,3,7]
  return tiles
}
