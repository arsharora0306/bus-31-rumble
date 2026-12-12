import assert from 'node:assert/strict'
import {readFile,stat} from 'node:fs/promises'
const source=JSON.parse(await readFile('scripts/root-asset-source.json','utf8'))
assert.match(source.revision,/^[a-f0-9]{40}$/)
assert.equal(Object.keys(source.routes).length,39) // Canonical assets exclude the raw mesh_for_mixamo input.
for(const [route,name]of Object.entries(source.routes)){
 assert.ok((await stat('public'+route)).size>0,name)
 if(route.endsWith('.glb')){
  const bytes=await readFile('public'+route)
  assert.equal(bytes.readUInt32LE(0),0x46546c67,name)
  const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString())
  assert.ok(json.skins?.length,name)
 }
}
assert.equal(source.routes['/video/introvideo.mp4'],'introvideo.MP4')
assert.equal(source.routes['/images/fighters/diku.jpg'],'diku.jpeg')
console.log('All canonical imported assets validated.')
