import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
const base=process.env.GAME_TEST_URL||'http://127.0.0.1:5173'
const output=process.env.GAME_TEST_OUTPUT||'/workspace/scratch'
await mkdir(output,{recursive:true})
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const page=await browser.newPage({viewport:{width:1440,height:900}})
const errors=[]
page.on('response',response=>{if(response.status()>=400)console.log('HTTP',response.status(),response.url())})
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')console.log('console:',m.text().slice(0,200))})
await page.addInitScript(()=>{
 window.avatarEvidence=[]
 window.addEventListener('aa-avatar-rendered',e=>window.avatarEvidence.push(e.detail))
})
try{
 await page.goto(base+'/',{waitUntil:'networkidle'})
 await page.getByLabel('Game passcode').fill('arsh#122')
 await page.getByRole('button',{name:'ENTER',exact:true}).click()
 await page.getByRole('button',{name:/START GAME/}).waitFor({timeout:15000})
 assert.ok(await page.locator('video').getAttribute('src')==='/video/introvideo.mp4')
 await page.getByRole('button',{name:/START GAME/}).click()
 await page.getByRole('button',{name:/Arcade Gauntlet/}).click()
 await page.waitForFunction(()=>window.avatarEvidence.some(x=>x.id==='arsh'&&x.skinnedMeshes>0)&&window.avatarEvidence.some(x=>x.id==='rudra'&&x.skinnedMeshes>0),null,{timeout:60000})
 assert.equal(await page.locator('.console-select select').count(),0)
 assert.equal(await page.getByText('Upload GLB',{exact:true}).count(),0)
 assert.equal(await page.locator('.console-select').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(9, 11, 16)')
 const stage=await page.locator('.console-select canvas').boundingBox()
 assert.ok(stage&&stage.width===1440&&stage.height===900)
 await page.screenshot({path:output+'/editorial-select.png'})
 await page.getByRole('button',{name:'LOCK IN P1',exact:true}).click()
 await page.getByRole('button',{name:'LOCK IN P2',exact:true}).click()
 await page.getByRole('button',{name:'FIGHT!',exact:true}).click()
 await page.getByLabel('Round timer').waitFor({timeout:30000})
 await page.waitForTimeout(7000)
 await page.screenshot({path:output+'/editorial-arena.png'})
 const evidence=await page.evaluate(()=>({avatars:window.avatarEvidence,canvas:!!document.querySelector('canvas'),background:getComputedStyle(document.body).backgroundColor}))
 assert.ok(evidence.avatars.some(x=>x.id==='arsh'&&x.skinnedMeshes>0&&x.clips>0))
 assert.ok(evidence.avatars.some(x=>x.id==='rudra'&&x.skinnedMeshes>0&&x.clips>0))
 assert.deepEqual(errors,[])
 await writeFile(output+'/editorial-evidence.json',JSON.stringify(evidence,null,2))
 console.log(JSON.stringify(evidence))
}finally{await browser.close()}
