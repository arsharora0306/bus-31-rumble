import { create } from 'zustand'
export type Quality='Low'|'Medium'|'High'
export type QualityMode=Quality|'Auto'
export const useQuality=create<{mode:QualityMode,tier:Quality}>(()=>({mode:'Auto',tier:'Medium'}))
export function setQuality(mode:QualityMode){
  useQuality.setState(state=>({mode,tier:mode==='Auto'?state.tier:mode}))
}
export class QualitySampler{
  private elapsed=0
  private samples:number[]=[]
  private slow=0
  private fast=0
  observe(dt:number){
    const state=useQuality.getState()
    if(state.mode!=='Auto'||document.hidden||dt<=0||dt>.15)return
    this.elapsed+=dt
    this.samples.push(dt*1000)
    if(this.elapsed<4)return
    const sorted=this.samples.sort((a,b)=>a-b)
    const p90=sorted[Math.floor(sorted.length*.9)]
    this.samples=[];this.elapsed=0
    this.slow=p90>23?this.slow+1:0
    this.fast=p90<17.5?this.fast+1:0
    const tiers:Quality[]=['Low','Medium','High']
    const index=tiers.indexOf(state.tier)
    if(this.slow>=2&&index>0){
      useQuality.setState({tier:tiers[index-1]});this.slow=this.fast=0
    }else if(this.fast>=4&&index<2){
      useQuality.setState({tier:tiers[index+1]});this.slow=this.fast=0
    }
  }
}
