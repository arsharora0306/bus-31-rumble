export const fighters = [
  { id:'arsh', name:'Arsh', alias:'THE CAPTAIN', special:'1.4× Slam', stats:[94,78,62], color:'#FF4D00' },
  { id:'paras', name:'Paras', alias:'THE HEARTBREAKER', special:'Heart Ice Cream / TAPPU', stats:[73,92,74], color:'#FF4D00' },
  { id:'rudra', name:'Rudra', alias:'THE WILD CARD', special:'Hair Boomerang', stats:[72,94,89], color:'#FF4D00' },
  { id:'diku', name:'Dikshant', alias:'THE STORM', special:'Tornado Clothesline', stats:[88,88,75], color:'#ffd600' },
  { id:'abhinav', name:'Abhinav', alias:'THE TOXIC ONE', special:'Toxic Slip Puddle', stats:[71,99,68], color:'#ccff00' },
  { id:'inder', name:'Inder', alias:'THE SABOTEUR', special:'Banana Trap / Earphone Stun', stats:[66,93,84], color:'#ffa751' },
  { id:'bhullar', name:'Bhullar', alias:'THE UNDEAD', special:'Bottle Zombie Frenzy', stats:[96,90,57], color:'#CCFF00' },
  { id:'abhishek', name:'Abhishek', alias:'THE GREEN GALE', special:'Green Leaf Tornado', stats:[75,87,92], color:'#80ff66' },
  { id:'harshit', name:'Harshit', alias:'THE SHOCKWAVE', special:'Belly Splash', stats:[99,81,49], color:'#ff8b45' },
  { id:'kavya', name:'Kavya', alias:'THE STAMPEDE', special:'Horse Charge', stats:[86,70,98], color:'#CCFF00' },
] as const
export type Fighter = typeof fighters[number]
export const animations = ['idle','attack','special','hit','run','push'] as const
export type Move = typeof animations[number] | 'guard' | 'down' | 'dash' | 'getup' | 'hitHeavy'
export const modelUrl = (id: string) => '/models/fighters/' + (id === 'diku' ? 'dikshant' : id) + '.glb'
async function fetchAsset(url:string, wait=25000) {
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
