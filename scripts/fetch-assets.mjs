import { mkdir, readFile, rm, rename } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'

const run=promisify(execFile)
const folder=new URL('../web/public/env/',import.meta.url)
await mkdir(folder,{recursive:true})
const files={
  'dikhololo_night_1k.hdr':'HDRIs/hdr/1k/',
  'urban_street_01_1k.hdr':'HDRIs/hdr/1k/',
  ...Object.fromEntries(['diff','nor_gl','rough'].map(kind=>['asphalt_02_'+kind+'_1k.jpg','Textures/jpg/1k/asphalt_02/'])),
}
await Promise.all(Object.entries(files).map(async ([name,path])=>{
  const target=fileURLToPath(new URL(name,folder))
  const temporary=target+'.download'
  try {
    await run('curl',['--fail','--silent','--show-error','--location','--max-time','20','--output',temporary,'https://dl.polyhaven.org/file/ph-assets/'+path+name])
    const data=await readFile(temporary)
    if(name.endsWith('.hdr') ? !data.subarray(0,10).toString().startsWith('#?RADIANCE') : data[0]!==255 || data[1]!==216) throw new Error('Unexpected asset file format')
    await rename(temporary,target)
    console.log('Saved '+name)
  } catch(error) {
    await rm(temporary,{force:true})
    console.warn(name+' unavailable. The game uses its procedural fallback.',error.stderr?.trim()??error.message)
  }
}))
