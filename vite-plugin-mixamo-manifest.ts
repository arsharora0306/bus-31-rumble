import type { Plugin } from 'vite'
import { readdirSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
const rules:Record<string,RegExp>={idle:/idle|boxing/i,move:/running|walking|^run$/i,dash:/dash|roll/i,guard:/block|guard/i,lightAttack:/^attack$|jab|punch(?! combo)/i,heavyAttack:/elbow|^push$|heavy|hook/i,special:/special|flying knee|combo/i,hitLight:/^hit$|side hit/i,hitHeavy:/uppercut|heavy hit/i,knockdown:/fall|knockdown/i,getup:/stand up|get up/i}
export function animationManifest(directory:string){
  const result:Record<string,string>={}
  const files=existsSync(directory)?readdirSync(directory).filter(name=>/\.fbx$/i.test(name)&&!/^mesh_for_mixamo_/i.test(name)).sort():[]
  for(const [slot,rule] of Object.entries(rules)){
    const match=files.find(file=>rule.test(file.replace(/\.fbx$/i,'')))
    if(match)result[slot]='/models/animations/'+encodeURIComponent(match)
  }
  return result
}
export default function mixamoManifest():Plugin{
  let directory=''
  const id='virtual:mixamo-manifest', resolved='\0'+id
  return {name:'mixamo-manifest',configResolved(config){directory=resolve(config.publicDir,'models/animations')},resolveId(source){if(source===id)return resolved},load(source){if(source===resolved)return 'export default '+JSON.stringify(animationManifest(directory))},configureServer(server){
    server.watcher.add(directory)
    const refresh=(file:string)=>{if(!file.startsWith(directory)||!/\.fbx$/i.test(file))return;const module=server.moduleGraph.getModuleById(resolved);if(module)server.moduleGraph.invalidateModule(module);server.ws.send({type:'full-reload'})}
    server.watcher.on('add',refresh);server.watcher.on('unlink',refresh);server.watcher.on('change',refresh)
    server.httpServer?.once('close',()=>{server.watcher.off('add',refresh);server.watcher.off('unlink',refresh);server.watcher.off('change',refresh)})
  },generateBundle(){this.emitFile({type:'asset',fileName:'animation-manifest.json',source:JSON.stringify(animationManifest(directory))})}}
}
