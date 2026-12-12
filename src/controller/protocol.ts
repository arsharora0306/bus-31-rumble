import type { Action, Seat } from '../engine/combat'
export type Room={id:string,keys:[string,string]}
export type PhoneMessage={type:'input',keys:Action[]} | {type:'pick',index:number} | {type:'ready'}
export type HostMessage={type:'WELCOME'} | {type:'HIT_TAKEN',heavy:boolean} | {type:'KO'} | {type:'STATE',fighting:boolean,ready:boolean}
export const newRoom=():Room=>({
  id:Array.from(crypto.getRandomValues(new Uint8Array(6)),value=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[value%32]).join(''),
  keys:[crypto.randomUUID(),crypto.randomUUID()],
})
export const peerId=(room:string)=>'aa-fighters-'+room
export const controllerUrl=(room:Room,seat:Seat)=>location.origin+'/controller?'+new URLSearchParams({room:room.id,player:String(seat+1),key:room.keys[seat]})
