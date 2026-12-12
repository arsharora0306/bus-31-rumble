import assert from 'node:assert/strict'
import {build} from 'esbuild'
const {outputFiles:[file]}=await build({stdin:{contents:"export {Game} from './src/engine/combat.ts'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
const {Game}=await import('data:text/javascript;base64,'+Buffer.from(file.text).toString('base64'))
const game=new Game([0,2],'training','Pro')
game.players[0].x=-.34;game.players[1].x=.34
game.players[1].hp=1
game.input(0,new Set(['light']))
for(let i=0;i<100;i++)game.tick(1/120)
assert.equal(game.phase,'fight')
assert.equal(game.remaining,60)
assert.ok(game.players[1].hp>0)
assert.ok(game.inputHistory.some(entry=>entry.seat===0&&entry.keys.includes('light')))
game.trainingGuard='crouching';game.tick(1/120)
assert.ok(game.players[1].input.has('block'))
assert.ok(game.players[1].input.has('down'))
game.resetTraining()
assert.equal(game.players[0].hp,100)
assert.equal(game.inputHistory.length,0)
assert.equal(game.players[1].x,1.55)
console.log('Training reset, dummy guard, timer and nonlethal contact checks passed.')
