export const fighters = [
  { id:'arsh', name:'Arsh', alias:'THE CAPTAIN', special:'1.4× Slam', stats:[94,78,62], color:'#ff1744' },
  { id:'paras', name:'Paras', alias:'THE HEARTBREAKER', special:'Heart Ice Cream / TAPPU', stats:[73,92,74], color:'#ff73a9' },
  { id:'rudra', name:'Rudra', alias:'THE WILD CARD', special:'Hair Boomerang', stats:[72,94,89], color:'#00f5ff' },
  { id:'diku', name:'Diku', alias:'THE STORM', special:'Tornado Clothesline', stats:[88,88,75], color:'#ffd600' },
  { id:'abhinav', name:'Abhinav', alias:'THE TOXIC ONE', special:'Toxic Slip Puddle', stats:[71,99,68], color:'#ccff00' },
  { id:'inder', name:'Inder', alias:'THE SABOTEUR', special:'Banana Trap / Earphone Stun', stats:[66,93,84], color:'#ffa751' },
  { id:'bhullar', name:'Bhullar', alias:'THE UNDEAD', special:'Bottle Zombie Frenzy', stats:[96,90,57], color:'#ba93ff' },
  { id:'abhishek', name:'Abhishek', alias:'THE GREEN GALE', special:'Green Leaf Tornado', stats:[75,87,92], color:'#80ff66' },
  { id:'harshit', name:'Harshit', alias:'THE SHOCKWAVE', special:'Belly Splash', stats:[99,81,49], color:'#ff8b45' },
  { id:'kavya', name:'Kavya', alias:'THE STAMPEDE', special:'Horse Charge', stats:[86,70,98], color:'#00ebae' },
] as const
export type Fighter = typeof fighters[number]
export const animations = ['idle','attack','special','hit','run','push','runtoroll'] as const
export type Move = typeof animations[number]
export const modelUrl = (id: string) => '/models/' + (id === 'diku' ? 'dikshant' : id) + '.glb'
async function fetchAsset(url:string, wait=8000) {
  const controller = new AbortController()
  const deadline = setTimeout(() => controller.abort(), wait)
  try {
    const response = await fetch(url, {signal:controller.signal})
    if (!response.ok || response.headers.get('content-type')?.includes('text/html')) return
    return await response.arrayBuffer()
  } catch {
    return undefined
  } finally {
    clearTimeout(deadline)
  }
}
const files = new Map<string, Promise<ArrayBuffer | undefined>>()
export function asset(url: string) {
  let pending = files.get(url)
  if (!pending) {
    pending = fetchAsset(url)
    files.set(url,pending)
    void pending.then(data=>{if(!data) files.delete(url)})
  }
  return pending
}
function loadImage(url:string) {
  return new Promise<boolean>(resolve=>{
    const image = new Image()
    function finish(ok:boolean) {
      clearTimeout(timeout)
      image.onload = image.onerror = null
      if(!ok) image.removeAttribute('src')
      resolve(ok)
    }
    const timeout=setTimeout(()=>finish(false),3500)
    image.onload=()=>finish(true)
    image.onerror=()=>finish(false)
    image.src=url
  })
}
const portraits = new Map<string, Promise<string | undefined>>()
export function portrait(id: string) {
  if (!portraits.has(id)) portraits.set(id, (async () => {
    const deadline=performance.now()+8000
    const names=id==='diku' ? ['diku','dikshant'] : [id]
    for (const name of names) for (const ext of ['jpeg','jpg','png','webp']) {
      const remaining=deadline-performance.now()
      if(remaining<=0) return
      const data = await fetchAsset('/portraits/'+name+'.'+ext,Math.min(2600,remaining))
      if (!data?.byteLength) continue
      const url=URL.createObjectURL(new Blob([data],{type:'image/'+ext.replace('jpg','jpeg')}))
      if(await loadImage(url)) return url
      URL.revokeObjectURL(url)
    }
  })().catch(()=>undefined))
  return portraits.get(id)!
}
export const environmentFiles=['dikhololo_night_1k.hdr','urban_street_01_1k.hdr','asphalt_02_diff_1k.jpg','asphalt_02_nor_gl_1k.jpg','asphalt_02_rough_1k.jpg'].map(name=>'/env/'+name)
export async function preload(progress: (n: number) => void) {
  const tasks = [...environmentFiles.map(asset),...fighters.map(f => asset(modelUrl(f.id))), ...animations.map(a => asset('/anims/' + a + '.fbx')), ...[...fighters.map(f => f.id), 'groupphoto'].map(portrait)]
  let done = 0
  await Promise.allSettled(tasks.map(task => task.finally(() => progress(++done / tasks.length))))
}
export const stages = [
  {name:'BUS RING BRAWL', sub:'BEST OF 3 · WWE RULES', color:'#ff1744', icon:'✷'},
  {name:'HIGHWAY SPRINT', sub:'ROOFTOP CHASE · 45 SEC', color:'#ffd600', icon:'◈'},
  {name:'FACE-OFF BLITZ', sub:'PORTRAIT SHOWDOWN · 30 SEC', color:'#00f5ff', icon:'▦'},
  {name:'BUS ROOF SUMO', sub:'BEST OF 5 · RHYTHM OVERDRIVE', color:'#ccff00', icon:'↯'},
  {name:'SHOOT & HIDE', sub:'NEON TAG · TWO HEATS', color:'#c07dff', icon:'◎'},
] as const
