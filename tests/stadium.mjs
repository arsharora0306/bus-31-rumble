import assert from 'node:assert/strict'
import {readFile,readdir,stat} from 'node:fs/promises'
const data=await readFile('public/models/arena/stadium.glb')
assert.equal(data.readUInt32LE(0),0x46546c67)
assert.equal(data.readUInt32LE(4),2)
assert.equal(data.readUInt32LE(8),data.length)
const json=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString())
const expected={P1_SPAWN:[-2,1.1,0],P2_SPAWN:[2,1.1,0],CAM_BROADCAST:[0,3.15,6.6],CAM_DYNAMIC:[-3.4,2.3,5.2],CAM_CLOSE:[0,2.2,4.4],CAM_TOP:[0,8.5,4.5]}
for(const [name,position]of Object.entries(expected)){
 const node=json.nodes.find(n=>n.name===name)
 assert.ok(node,name)
 const actual=node.translation??node.matrix.slice(12,15)
 actual.forEach((v,i)=>assert.ok(Math.abs(v-position[i])<1e-6,name))
}
assert.ok(json.meshes.length<=16)
const fighters=(await readdir('public/models/fighters')).filter(name=>name.endsWith('.glb'))
assert.equal(fighters.length,10)
for(const name of fighters){
 const bytes=await readFile('public/models/fighters/'+name)
 const model=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString())
 assert.ok(model.skins?.length,name)
 assert.ok(model.skins[0].joints.length>=50,name)
}
for(const name of ['draco_decoder.wasm','draco_wasm_wrapper.js','draco_decoder.js'])assert.ok((await stat('public/draco/'+name)).size>0)
console.log('Stadium binary, six marker transforms, bounded mesh batches, ten skinned fighters and local Draco assets passed.')
