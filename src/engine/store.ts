import { create } from 'zustand'
import type { Game, GameMode } from './combat'
import type { Difficulty } from './ai'
type Snapshot={
  screen:'landing'|'hub'|'select'|'versus'|'arena'
  mode:GameMode
  difficulty:Difficulty
  game?:Game
  frame:number
}
export const useFight=create<Snapshot>(()=>({screen:'landing',mode:'arcade',difficulty:'Pro',frame:0}))
export const setScreen=(screen:Snapshot['screen'])=>useFight.setState({screen})
