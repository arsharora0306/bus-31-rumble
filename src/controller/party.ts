import Peer, { util, type DataConnection } from 'peerjs'
import { actions, type Action, type Seat } from '../engine/combat'

import { peerId, type HostMessage, type PhoneMessage, type Room } from './protocol'
export function peer(id?:string){
  const url=import.meta.env.VITE_TURN_URL?.trim()
  const username=import.meta.env.VITE_TURN_USERNAME?.trim()
  const credential=import.meta.env.VITE_TURN_CREDENTIAL
  const options={secure:true,...(url && /^turns?:\S+$/i.test(url) && username && credential?{
    config:{...util.defaultConfig,iceServers:[...(util.defaultConfig.iceServers??[]),{urls:url,username,credential}]},
  }:{})}
  return id?new Peer(id,options):new Peer(options)
}
export function send(connection:DataConnection|undefined,packet:PhoneMessage|HostMessage){
  if(!connection?.open) return
  try {const result=connection.send(packet);if(result)void result.catch(()=>connection.close())} catch {connection.close()}
}
export function isPhoneMessage(data:unknown):data is PhoneMessage{
  if(!data||typeof data!=='object') return false
  const p=data as Partial<PhoneMessage>
  if(p.type==='ready') return true
  if(p.type==='pick') return Number.isInteger(p.index)&&p.index!>=0&&p.index!<10
  return p.type==='input'&&Array.isArray(p.keys)&&p.keys.length<=actions.length&&new Set(p.keys).size===p.keys.length&&p.keys.every(key=>actions.includes(key))
}
type PlayerLink={connection:DataConnection,last:number,released:boolean}
export class PartyHost {
  private peer:Peer
  private players:[PlayerLink|undefined,PlayerLink|undefined]=[undefined,undefined]
  private heartbeat:ReturnType<typeof setInterval>
  private fighting=false
  private locked:[boolean,boolean]=[false,false]
  constructor(readonly room:Room,private online:(seat:Seat,online:boolean)=>void,private input:(seat:Seat,keys:ReadonlySet<Action>)=>void,private select:(seat:Seat,message:PhoneMessage)=>void,status:(value:string)=>void){
    this.peer=peer(peerId(room.id))
    this.peer.on('open',()=>status('Scan a player QR code'))
    this.peer.on('error',()=>status('Connection unavailable. Reopen Party Mode to retry.'))
    this.peer.on('disconnected',()=>{status('Reconnecting to signaling…');if(!this.peer.destroyed)this.peer.reconnect()})
    this.peer.on('connection',link=>{
      const metadata=link.metadata as {seat?:unknown,key?:unknown}|undefined
      const seat=metadata?.seat
      if((seat!==0&&seat!==1)||metadata?.key!==room.keys[seat]||this.players[seat]?.connection.open){link.close();return}
      const record={connection:link,last:performance.now(),released:false}
      const remove=()=>{
        if(this.players[seat]!==record)return
        this.players[seat]=undefined
        this.input(seat,new Set());this.online(seat,false)
      }
      link.on('open',()=>{
        if(this.players[seat]?.connection.open){link.close();return}
        this.players[seat]=record
        this.online(seat,true)
        send(link,{type:'WELCOME'})
        send(link,{type:'STATE',fighting:this.fighting,ready:this.locked[seat]})
      })
      link.on('close',remove);link.on('error',remove)
      link.on('data',data=>{
        if(this.players[seat]!==record||!isPhoneMessage(data)) return
        record.last=performance.now();record.released=false
        if(data.type==='input') this.input(seat,this.fighting?new Set(data.keys):new Set())
        else if(!this.fighting) this.select(seat,data)
      })
    })
    this.heartbeat=setInterval(()=>{
      this.players.forEach((entry,i)=>{
        if(!entry || performance.now()-entry.last<1500) return
        if(!entry.released){entry.released=true;this.input(i as Seat,new Set())}
        if(performance.now()-entry.last>15000) entry.connection.close()
      })
    },350)
  }
  state(fighting:boolean,locked:[boolean,boolean]){
    this.fighting=fighting;this.locked=[...locked]
    this.players.forEach((entry,i)=>send(entry?.connection,{type:'STATE',fighting,ready:locked[i]}))
  }
  impact(seat:Seat,ko:boolean,heavy:boolean){
    send(this.players[seat]?.connection,ko?{type:'KO'}:{type:'HIT_TAKEN',heavy})
  }
  dispose(){clearInterval(this.heartbeat);this.peer.destroy()}
}
