import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises'
import { extname } from 'node:path'

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml', '.jpeg': 'image/jpeg', '.glb': 'model/gltf-binary',
  '.fbx': 'application/octet-stream',
}
const core = ['index.html', 'bus31.svg', ...(await readdir('dist/assets')).map(file => 'assets/' + file)]
const assets = Object.fromEntries(await Promise.all(core.map(async file =>
  ['/' + file, [types[extname(file)] || 'application/octet-stream', (await readFile('dist/' + file)).toString('base64')]],
)))
const media = Object.fromEntries((await Promise.all(['models', 'anims', 'portraits'].map(async folder =>
  (await readdir('dist/' + folder)).map(file => ['/' + folder + '/' + file, types[extname(file)]]),
))).flat())
const generated = 'export const assets = ' + JSON.stringify(assets) + '\nexport const media = ' + JSON.stringify(media) + '\n'
const worker = (await readFile('worker/index.js', 'utf8')).replace("import { assets, media } from './game-assets.js'", generated)
await mkdir('dist/server', { recursive: true })
await writeFile('dist/server/index.js', worker)
