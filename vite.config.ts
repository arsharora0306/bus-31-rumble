import mixamoManifest from './vite-plugin-mixamo-manifest'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { access } from './worker/access.js'

function gate(mode:string):Plugin {
  const env=loadEnv(mode,process.cwd(),'GAME_')
  const config={GAME_PASSWORD:process.env.GAME_PASSWORD||env.GAME_PASSWORD,GAME_SESSION_KEY:process.env.GAME_SESSION_KEY||env.GAME_SESSION_KEY||randomBytes(32).toString('hex')}
  function middleware(req:IncomingMessage,res:ServerResponse,next:()=>void){
    if(req.url?.split('?')[0]!=='/api/access'){next();return}
    void (async()=>{
      const chunks:Buffer[]=[]
      let size=0
      for await(const chunk of req){
        size+=chunk.length
        if(size>512){res.writeHead(400).end();return}
        chunks.push(Buffer.from(chunk))
      }
      const host=req.headers.host||'localhost'
      const protocol=req.headers['x-forwarded-proto']==='https'?'https':'http'
      const request=new Request(protocol+'://'+host+'/api/access',{
        method:req.method,
        headers:Object.entries(req.headers).flatMap(([k,v])=>v===undefined?[]:[[k,Array.isArray(v)?v.join(','):v]]),
        body:req.method==='POST'?Buffer.concat(chunks).toString():undefined,
      })
      const result=await access(request,config,req.socket.remoteAddress)
      res.writeHead(result.status,Object.fromEntries(result.headers)).end(await result.text())
    })().catch(()=>{if(!res.headersSent) res.writeHead(500).end()})
  }
  return {name:'arena-entrance',configureServer(server){server.middlewares.use(middleware)},configurePreviewServer(server){server.middlewares.use(middleware)}}
}

export default defineConfig(({mode})=>({
  plugins:[react(),tailwind(),gate(mode),mixamoManifest()],publicDir:'web/public',
  build:{rollupOptions:{output:{onlyExplicitManualChunks:true,manualChunks(id){
    if(id.includes('/node_modules/framer-motion/')||id.includes('/node_modules/motion-dom/')||id.includes('/node_modules/motion-utils/')) return 'motion'
    if(id.includes('/three/build/three.core')) return 'three-core'
    if(id.includes('/three/build/three.module')) return 'three-renderer'
    if(id.includes('/node_modules/three/')) return 'three-addons'
  }}}},
}))
