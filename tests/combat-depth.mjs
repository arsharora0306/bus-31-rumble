import assert from 'node:assert/strict'
import {build} from 'esbuild'
const {outputFiles:[bundle]}=await build({stdin:{contents:"export {Game} from './src/engine/combat.ts';export {strikes} from './src/engine/frameData.ts'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
const {Game,strikes}=await import('data:text/javascript;base64,'+Buffer.from(bundle.text).toString('base64'))
const step=(g,n)=>{for(let i=0;i<n;i++)g.tick(1/120)}
const setup=()=>{const g=new Game([0,2],'local','Pro');g.players[0].x=-.34;g.players[1].x=.34;return g}
for(const data of Object.values(strikes)){
  assert.ok(data.active>0&&data.active<data.recovery)
  assert.ok(data.startup>0&&data.damage>0)
}
let g=setup()
g.input(1,new Set(['heavy']));g.input(0,new Set(['light']))
step(g,10)
assert.ok(g.players[1].counterUntil>g.elapsed)
assert.ok(g.players[1].hp<92)
g=setup();g.players[1].guard=5
g.input(1,new Set(['block']));g.input(0,new Set(['heavy']))
step(g,24)
assert.ok(g.players[1].guardBreakUntil>g.elapsed)
assert.ok(g.players[1].hp<100)
g=setup();g.players[1].x=3
g.input(0,new Set(['light']));step(g,10)
assert.equal(g.players[1].hp,100)
g.players[1].x=g.players[0].x+.7;step(g,1)
assert.ok(g.players[1].hp<100)
const hp=g.players[1].hp;step(g,8)
assert.equal(g.players[1].hp,hp)
console.log('Active-window, single-hit, counter-hit, guard-break and frame-data checks passed.')
