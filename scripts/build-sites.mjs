import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises'
import { extname } from 'node:path'

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml', '.jpeg': 'image/jpeg', '.jpg':'image/jpeg', '.json':'application/json', '.wasm':'application/wasm', '.glb': 'model/gltf-binary',
  '.fbx': 'application/octet-stream', '.mp4':'video/mp4', '.ogg':'audio/ogg', '.wav':'audio/wav', '.mp3':'audio/mpeg', '.txt':'text/plain; charset=utf-8',
}
async function walk(directory){
  const items=await readdir('dist/'+directory,{withFileTypes:true})
  const results=await Promise.all(items.map(item=>item.isDirectory()?walk(directory+'/'+item.name):[directory+'/'+item.name]))
  return results.flat()
}
const rootSource=JSON.parse(await readFile('scripts/root-asset-source.json','utf8'))
const coreCandidates=['index.html','landing-bg.mp4','animation-manifest.json',...await walk('sounds'),...await walk('assets'),...await walk('audio'),...await walk('images'),...await walk('models/animations'),...await walk('models/arena'),...await walk('draco')]
const core=coreCandidates.filter(file=>!Object.hasOwn(rootSource.routes,'/'+file))
const assets = Object.fromEntries(await Promise.all(core.map(async file =>
  ['/' + file, [types[extname(file)] || 'application/octet-stream', (await readFile('dist/' + file)).toString('base64')]],
)))
const media = Object.fromEntries((await Promise.all(['models', 'anims', 'portraits'].map(async folder =>
  (await readdir('dist/' + folder,{withFileTypes:true})).filter(file=>file.isFile()).map(file => ['/' + folder + '/' + file.name, types[extname(file.name)]]),
))).flat())
const generated = 'export const rootAssets = '+JSON.stringify(rootSource.routes)+'\nexport const rootRevision = '+JSON.stringify(rootSource.revision)+'\n'+'export const assets = ' + JSON.stringify(assets) + '\nexport const media = ' + JSON.stringify(media) + '\n'
const gate=(await readFile('worker/access.js','utf8')).replaceAll('export async function','async function')
const worker = (await readFile('worker/index.js', 'utf8')).replace("import { assets, media, rootAssets, rootRevision } from './game-assets.js'",()=>generated).replace("import { access, hasPass } from './access.js'",()=>gate)
await mkdir('dist/server', { recursive: true })
await writeFile('dist/server/index.js', worker)
