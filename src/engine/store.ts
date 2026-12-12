import { create } from 'zustand'
import type { Game, GameMode } from './combat'
import type { Difficulty } from './ai'
type Snapshot={
  screen:'PASSCODE_GATE'|'ORIENTATION_CHECK'|'INTRO_PRESS_ENTER'|'MODE_SELECT'|'CHAR_SELECT_P1'|'CHAR_SELECT_P2'|'VERSUS'|'MATCH_3D'|'POST_MATCH'
  mode:GameMode
  difficulty:Difficulty
  game?:Game
  frame:number
}
export const useFight=create<Snapshot>(()=>({screen:'PASSCODE_GATE',mode:'arcade',difficulty:'Pro',frame:0}))
export const setScreen=(screen:Snapshot['screen'])=>useFight.setState({screen})

/** Public flow-store alias used by the screen coordinator. */
export const useGameFlowStore=useFight
