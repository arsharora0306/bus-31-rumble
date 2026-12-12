const cookieName='aa_fighters_session'
const ttl=12*60*60
const enc=new TextEncoder()
const attempts=new Map()
const headers={'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8'}
const reply=(status,ok,extra={})=>new Response(JSON.stringify({ok}),{status,headers:{...headers,...extra}})
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')
const sign=async(key,value)=>new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(value)))

export async function hasPass(request,env) {
  if(!env.GAME_SESSION_KEY) return false
  const token=(request.headers.get('cookie')||'').split(';').map(item=>item.trim()).find(item=>item.startsWith(cookieName+'='))?.slice(cookieName.length+1)
  const parts=token?.match(/^(\d{10})\.([a-f0-9]{64})$/)
  if(!parts || Number(parts[1])<=Date.now()/1000) return false
  const key=await crypto.subtle.importKey('raw',enc.encode(env.GAME_SESSION_KEY),{name:'HMAC',hash:'SHA-256'},false,['verify'])
  return crypto.subtle.verify('HMAC',key,Uint8Array.from(parts[2].match(/../g),c=>parseInt(c,16)),enc.encode('pass:'+parts[1]))
}

export async function access(request,env,client='local') {
  if(!env.GAME_SESSION_KEY) return reply(503,false)
  if(request.method==='GET') return reply(200,await hasPass(request,env))
  if(request.method!=='POST') return reply(405,false,{Allow:'GET, POST'})
  const url=new URL(request.url), origin=request.headers.get('origin')
  if(origin && origin!==url.origin || !request.headers.get('content-type')?.startsWith('application/json')) return reply(400,false)
  const now=Date.now()
  let record=attempts.get(client)
  if(!record || record.until<=now){
    if(attempts.size>=1024) {
      for(const [id,v] of attempts) if(v.until<=now) attempts.delete(id)
      if(attempts.size>=1024) attempts.delete(attempts.keys().next().value)
    }
    record={until:now+15_000,count:0}
    attempts.set(client,record)
  }
  if(record.count>=5) return reply(429,false,{'Retry-After':String(Math.ceil((record.until-now)/1000))})
  record.count++
  if(record.count===5)record.until=now+15_000
  if(Number(request.headers.get('content-length'))>512) return reply(400,false)
  let supplied
  try {
    const body=await request.text()
    if(body.length>512) return reply(400,false)
    supplied=JSON.parse(body)?.passcode
  } catch {return reply(400,false)}
  if(typeof supplied!=='string'||supplied.length>128) return reply(401,false)
  const key=await crypto.subtle.importKey('raw',enc.encode(env.GAME_SESSION_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
  const wanted=await sign(key,'password:'+(env.GAME_PASSWORD||'arsh#122'))
  if(!await crypto.subtle.verify('HMAC',key,wanted,enc.encode('password:'+supplied))) return reply(401,false)
  attempts.delete(client)
  const expires=Math.floor(now/1000)+ttl
  const token=expires+'.'+hex(await sign(key,'pass:'+expires))
  return reply(200,true,{'Set-Cookie':cookieName+'='+token+'; Path=/; Max-Age='+ttl+'; HttpOnly; SameSite=Lax'+(url.protocol==='https:'?'; Secure':'')})
}
