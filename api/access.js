import { access } from '../worker/access.js'
import { createHash } from 'node:crypto'

export default async function handler(req,res){
  const host=req.headers.host||'localhost'
  const origin='https://'+host
  const password=process.env.GAME_PASSWORD||'ARSH2026'
  const env={GAME_PASSWORD:password,GAME_SESSION_KEY:process.env.GAME_SESSION_KEY}
  if(!env.GAME_SESSION_KEY && process.env.VERCEL) {
    res.status(503).json({ok:false})
    return
  }
  env.GAME_SESSION_KEY||=createHash('sha256').update('local:'+password).digest('hex')
  const request=new Request(origin+'/api/access',{method:req.method,headers:req.headers,body:req.method==='POST'?typeof req.body==='string'?req.body:JSON.stringify(req.body??{}):undefined})
  const result=await access(request,env,req.headers['x-forwarded-for']?.split(',')[0]||'visitor')
  for(const [key,value] of result.headers) res.setHeader(key,value)
  res.status(result.status).send(await result.text())
}
