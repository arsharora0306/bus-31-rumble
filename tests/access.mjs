import assert from 'node:assert/strict'
import {access,hasPass} from '../worker/access.js'
const env={GAME_SESSION_KEY:'fixture-key'}
let now=Date.now()
const original=Date.now
Date.now=()=>now
const request=passcode=>new Request('https://arena.test/api/access',{method:'POST',headers:{'content-type':'application/json',origin:'https://arena.test'},body:JSON.stringify({passcode})})
try{
  for(let i=0;i<5;i++)assert.equal((await access(request('wrong'),env,'test')).status,401)
  const denied=await access(request('arsh#122'),env,'test')
  assert.equal(denied.status,429)
  assert.equal(denied.headers.get('retry-after'),'15')
  now+=15001
  const granted=await access(request('arsh#122'),env,'test')
  assert.equal(granted.status,200)
  const cookie=granted.headers.get('set-cookie')
  assert.match(cookie,/HttpOnly/)
  assert.match(cookie,/Secure/)
  assert.equal(await hasPass(new Request('https://arena.test',{headers:{cookie}}),env),true)
  assert.equal(await hasPass(new Request('https://arena.test',{headers:{cookie:cookie.replace(/session=./,'session=x')}}),env),false)
  console.log('Server gate verifies the new passcode, five-failure cooldown and signed cookies.')
}finally{Date.now=original}
