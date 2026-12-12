import { assets, media, rootAssets, rootRevision } from './game-assets.js'
import { access, hasPass } from './access.js'

const mediaOrigin='https://raw.githubusercontent.com/arsharora0306/bus-31-rumble/cfb04e1e1c0b336f1a9d614174c745b5408cd4d4/web/public'
const page=/^(?:\/|\/host\/?|\/controller\/?|\/play(?:\/[A-Za-z0-9]{5})?\/?)$/
const privateHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
export default {
  async fetch(request,env) {
    const url=new URL(request.url)
    if(url.pathname==='/api/access') return access(request,env,request.headers.get('cf-connecting-ip')||'visitor')
    if(request.method!=='GET'&&request.method!=='HEAD') return new Response(null,{status:405,headers:privateHeaders})
    let pathname
    try{pathname=decodeURIComponent(url.pathname)}catch{return new Response('Invalid path',{status:400})}
    const path=page.test(pathname)?'/index.html':pathname
    if(Object.hasOwn(assets,path)){
      const [type,base64]=assets[path]
      const cache=path.startsWith('/assets/')?'public, max-age=31536000, immutable':path==='/index.html'?'no-store':'public, max-age=3600'
      const headers={...privateHeaders,'Content-Type':type,'Cache-Control':cache}
      if(path==='/landing-bg.mp4'){
        const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
        const range=request.headers.get('range')?.match(/^bytes=(\d*)-(\d*)$/)
        headers['Accept-Ranges']='bytes'
        if(range&&(range[1]||range[2])){
          const start=range[1]?Number(range[1]):Math.max(0,bytes.length-Number(range[2]))
          const end=range[1]&&range[2]?Math.min(bytes.length-1,Number(range[2])):bytes.length-1
          if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=bytes.length||end<start)
            return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+bytes.length}})
          return new Response(request.method==='HEAD'?null:bytes.subarray(start,end+1),{status:206,headers:{...headers,'Content-Range':`bytes ${start}-${end}/${bytes.length}`,'Content-Length':String(end-start+1)}})
        }
        return new Response(request.method==='HEAD'?null:bytes,{headers:{...headers,'Content-Length':String(bytes.length)}})
      }
      const body=request.method==='HEAD'?null:Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
      return new Response(body,{headers})
    }
    if(Object.hasOwn(rootAssets,path)){
      if(!await hasPass(request,env))return new Response(null,{status:401,headers:privateHeaders})
      const headers={}
      const range=request.headers.get('Range')
      if(range)headers.Range=range
      try{
        const upstream=await fetch('https://raw.githubusercontent.com/arsharora0306/bus-31-rumble/'+rootRevision+'/'+encodeURIComponent(rootAssets[path]),{method:request.method,headers})
        if(upstream.ok){
          const output=new Headers(upstream.headers)
          output.set('Cache-Control','private, max-age=3600')
          output.set('X-Content-Type-Options','nosniff')
          if(path.endsWith('.mp4'))output.set('Content-Type','video/mp4')
          if(path.endsWith('.glb'))output.set('Content-Type','model/gltf-binary')
          return new Response(upstream.body,{status:upstream.status,headers:output})
        }
      }catch{/* Client displays an asset error instead of a primitive fighter. */}
      return new Response('Asset temporarily unavailable',{status:502,headers:privateHeaders})
    }
    if(Object.hasOwn(media,path)){
      if(!await hasPass(request,env)) return new Response(null,{status:401,headers:privateHeaders})
      try{
        const upstream=await fetch(mediaOrigin+path,{method:request.method})
        if(upstream.ok) return new Response(upstream.body,{headers:{...privateHeaders,'Content-Type':media[path]}})
      } catch { /* The client still has a procedural model. */ }
      return new Response('Asset temporarily unavailable.',{status:502,headers:privateHeaders})
    }
    return new Response('Not found.',{status:404,headers:privateHeaders})
  },
}
