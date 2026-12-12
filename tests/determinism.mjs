import assert from 'node:assert/strict'
import { build } from 'esbuild'
const {outputFiles:[bundle]}=await build({
  stdin:{contents:"export {Game} from './src/engine/combat.ts'",resolveDir:process.cwd()},
  bundle:true,format:'esm',write:false,
})
const {Game}=await import('data:text/javascript;base64,'+Buffer.from(bundle.text).toString('base64'))
function replay(seed){
  const game=new Game([0,2],'arcade','Champion',()=>{},seed)
  const checkpoints=[]
  for(let tick=0;tick<18000;tick++){
    const keys=new Set()
    if(tick%180<80)keys.add('right')
    if(tick%43===0)keys.add('light')
    if(tick%137===0)keys.add('heavy')
    if(tick%431===0)keys.add('special')
    game.input(0,keys)
    game.tick(1/120)
    if(game.phase!=='fight')game.next()
    if(tick%120===0)checkpoints.push(JSON.stringify({
      players:game.players.map(p=>({hp:p.hp,meter:p.meter,x:p.x,y:p.y,stance:p.stance})),
      time:game.remaining,wins:game.wins,phase:game.phase,
    }))
  }
  return checkpoints
}
assert.deepEqual(replay(123),replay(123))
assert.notDeepEqual(replay(123),replay(456))
console.log('Deterministic replay passed over 18,000 fixed ticks with CPU and round transitions.')
