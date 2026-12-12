import assert from 'node:assert/strict'
import {build} from 'esbuild'
const {outputFiles:[file]}=await build({stdin:{contents:"export {newRoom} from './src/controller/protocol.ts';export {isPhoneMessage} from './src/controller/party.ts'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false,define:{'import.meta.env':'{}'}})
const {newRoom,isPhoneMessage}=await import('data:text/javascript;base64,'+Buffer.from(file.text).toString('base64'))
for(let i=0;i<100;i++){
  const room=newRoom()
  assert.match(room.id,/^[A-Z0-9]{6}$/)
  assert.notEqual(room.keys[0],room.keys[1])
}
assert.equal(isPhoneMessage({type:'input',keys:['left','light']}),true)
for(const packet of [null,{type:'input',keys:['left','left']},{type:'input',keys:['<script>']},{type:'pick',index:-1},{type:'pick',index:1.5},{type:'input',x:Infinity}]){
  assert.equal(isPhoneMessage(packet),false)
}
console.log('Party room format and malformed-packet checks passed.')
