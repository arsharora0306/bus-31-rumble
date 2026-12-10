import Peer, { util, type DataConnection } from 'peerjs'
import { isHapticEvent, type HapticEvent } from './audio/HapticEngine'
export type Mode = 'lobby'|'story'|'drop'|'ring'|'highway'|'blitz'|'hunt'|'roof'|'draft'|'victory'
export type Action = 'left'|'right'|'up'|'down'|'attack'|'special'|'guard'
export type Seat = 0|1|'crowd'
export type Crowd = 'samosa'|'chai'|'horn'|'fire'|'cheer'
export type Signal =
  | {type:'heartbeat'}
  | {type:'input', action:Action, pressed:boolean}
  | {type:'perk'|'tile', index:number}
  | {type:'crowd', item:Crowd}
  | {type:'pick', index:number}
export type RoomView = {mode:Mode, perks?:string[], fighter?:number, hp?:number, hyperReady?:boolean, beat?:boolean, tiles?:number[], selected?:number, role?:'seeker'|'hider', draft?:number}
export type Reply = {type:'welcome', seat:Seat, token:string} | {type:'view', view:RoomView} | {type:'impact', heavy:boolean} | {type:'haptic', event:HapticEvent}
export const actions: Action[] = ['left','right','up','down','attack','special','guard']
export const crowdItems: Record<Crowd,string> = {samosa:'🥟',chai:'☕',horn:'📣',fire:'🔥',cheer:'🙌'}
export const peerId = (room: string) => 'chitkara-bus31-' + room
export const cleanRoom = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5)
export function newRoom() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(5)), n => alphabet[n % alphabet.length]).join('')
}
export const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('')
function createPeer(id:string) {
  const url=import.meta.env.VITE_TURN_URL?.trim()
  const username=import.meta.env.VITE_TURN_USERNAME?.trim()
  const credential=import.meta.env.VITE_TURN_CREDENTIAL
  const validTurn=url && /^turns?:\S+$/i.test(url) && username && credential
  const config=validTurn ? {
    ...util.defaultConfig,
    iceServers:[{urls:url,username,credential},...util.defaultConfig.iceServers ?? []],
  } : undefined
  return new Peer(id,{secure:true,...(config ? {config} : {})})
}
export function signaling(id:string, callbacks:{
  setup:(peer:Peer)=>void
  ready:(peer:Peer)=>void
  waiting:()=>void
  unavailable:()=>void
  collision?:()=>void
}) {
  let peer:Peer | undefined
  let timer:ReturnType<typeof setTimeout>
  let deadline:ReturnType<typeof setTimeout>
  let stopped=false
  let failures=0
  let registered=false
  function retry(){
    if(stopped) return
    clearTimeout(deadline)
    clearTimeout(timer)
    callbacks.waiting()
    timer=setTimeout(connect,Math.min(15000,800*2**Math.min(failures++,5)))
  }
  function connect(){
    if(stopped) return
    if(!navigator.onLine){retry();return}
    try {
      deadline=setTimeout(()=>{
        if(!peer?.open) {
          if(registered) peer?.disconnect()
          else peer?.destroy()
          retry()
        }
      },12000)
      if(peer && !peer.destroyed){
        if(peer.disconnected) peer.reconnect()
        return
      }
      const next=createPeer(id)
      peer=next
      registered=false
      callbacks.setup(next)
      next.on('open',()=>{
        registered=true
        clearTimeout(deadline)
        clearTimeout(timer)
        failures=0
        callbacks.ready(next)
      })
      next.on('disconnected',retry)
      next.on('error',error=>{
        if(stopped) return
        if(error.type==='unavailable-id' && callbacks.collision){
          clearTimeout(timer)
          clearTimeout(deadline)
          callbacks.collision()
        } else if(error.type==='browser-incompatible' || error.type==='invalid-id' || error.type==='invalid-key'){
          clearTimeout(timer)
          clearTimeout(deadline)
          callbacks.unavailable()
        } else if(next.destroyed || ['network','server-error','socket-error','socket-closed','disconnected'].includes(error.type)) retry()
      })
    } catch {
      if(registered) peer?.disconnect()
      else peer?.destroy()
      retry()
    }
  }
  function online(){
    if(stopped || peer?.open) return
    clearTimeout(timer)
    clearTimeout(deadline)
    connect()
  }
  window.addEventListener('online',online)
  connect()
  return ()=>{
    stopped=true
    clearTimeout(timer)
    clearTimeout(deadline)
    window.removeEventListener('online',online)
    peer?.destroy()
  }
}
export function send(connection: DataConnection | undefined, packet: Signal | Reply) {
  if (!connection?.open) return false
  try {
    const sent=connection.send(packet)
    if(sent) void sent.catch(()=>connection.close())
    return true
  } catch {
    connection.close()
    return false
  }
}
export function sessionToken(room: string) {
  const key = 'bus31:' + room
  const hash = new URLSearchParams(location.hash.slice(1))
  const scoped=hash.get('room')
  let token = scoped===room ? hash.get('rejoin') : null
  try { token ||= sessionStorage.getItem(key) } catch { /* URL can retain the token independently. */ }
  if(!token || !/^[a-f0-9]{32}$/.test(token)) token=randomToken()
  try { sessionStorage.setItem(key,token) } catch { /* Storage can be disabled. */ }
  try { history.replaceState(null,'',location.pathname+location.search+'#rejoin='+token+'&room='+room) } catch { /* Continue the current connection. */ }
  return token
}
const modes:Mode[]=['lobby','story','drop','ring','highway','blitz','hunt','roof','draft','victory']
export function validReply(raw:unknown):raw is Reply {
  if(!raw || typeof raw!=='object') return false
  const reply=raw as Reply
  if(reply.type==='welcome') return reply.seat===0 || reply.seat===1 || reply.seat==='crowd'
  if(reply.type==='haptic') return isHapticEvent(reply.event)
  if(reply.type==='impact') return typeof reply.heavy==='boolean'
  if(reply.type!=='view' || !reply.view || !modes.includes(reply.view.mode)) return false
  const {fighter,hp,tiles,selected,perks,role,draft}=reply.view
  return (fighter===undefined || Number.isInteger(fighter) && fighter>=0 && fighter<10)
    && (reply.view.hyperReady===undefined || typeof reply.view.hyperReady==='boolean')
    && (reply.view.beat===undefined || typeof reply.view.beat==='boolean')
    && (hp===undefined || typeof hp==='number' && hp>=0 && hp<=100)
    && (tiles===undefined || Array.isArray(tiles) && tiles.length===9 && new Set(tiles).size===9 && tiles.every(tile=>Number.isInteger(tile)&&tile>=0&&tile<9))
    && (selected===undefined || Number.isInteger(selected)&&selected>=-1&&selected<9)
    && (perks===undefined || Array.isArray(perks) && perks.length===4 && perks.every(perk=>typeof perk==='string'))
    && (role===undefined || role==='seeker' || role==='hider')
    && (draft===undefined || Number.isInteger(draft) && draft>=-1 && draft<3)
}
