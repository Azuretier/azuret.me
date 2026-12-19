import {chromium,localGame} from './browser.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const prod=process.argv.includes('--prod')
const isolated=process.argv.includes('--isolated')
const local=prod?null:await localGame(process.env.AERIS_TEST_HTTP==='1')
const url=prod?'https://azuret.me/aeris':local.url
const hash=b=>createHash('sha256').update(b).digest('hex')
const b=await chromium.launch({args:['--enable-unsafe-swiftshader'],channel:process.argv.includes('--edge')?'msedge':'chrome'})
const p=await b.newPage({viewport:{width:1440,height:900}})
p.setDefaultTimeout(30000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
try{
 // A physical mouse on the same desktop can also send raw input to a
 // headless instance. Isolate scripted deltas for the exact-angle test,
 // while keeping the real Pointer Lock API and menu transitions.
 if(isolated)await p.addInitScript(()=>{
   for(const type of ['mousemove','pointermove'])document.addEventListener(type,e=>{
     if(e.isTrusted&&document.pointerLockElement)e.stopImmediatePropagation()
   },true)
 })
 const response=prod?p.waitForResponse(r=>r.url().endsWith('/art/aeris.html')):null
 const res=await p.goto(url,{waitUntil:'domcontentloaded'})
 if(prod){
   assert.equal(res.status(),200)
   const g=await response
   assert.equal(g.status(),200)
   const actual=hash(await g.body())
   console.log('Live hash:',actual)
   assert.equal(actual,hash(readFileSync('dist/AERIS.html')))
 }
 const frame=prod?p.frames().find(f=>f.url().includes('/art/aeris.html')):p.mainFrame()
 const wait=async()=>frame.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 const bearing=async()=>{await wait();return frame.locator('#dial').evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).m41)}
 const near=(v,expected,msg)=>assert.ok(Math.abs(v-expected)<.012,msg+' '+v+' expected '+expected)
 const mouse=async(x,y)=>frame.evaluate(([x,y])=>{document.dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y}))},[x,y])
 let px,py
 const move=async(x,y)=>{
   if(isolated){await mouse(x-px,y-py);px=x;py=y}
   else await p.mouse.move(x,y)
   await wait()
 }
 await frame.locator('#loading').waitFor({state:'hidden'})
 const start=frame.locator('#start')
 const box=await start.boundingBox()
 const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2)
 px=x;py=y
 await p.mouse.click(x,y)
 await frame.waitForFunction(()=>!!document.pointerLockElement)
 const k=-2.2*.0022*180/Math.PI
 const yaw0=await bearing()
 await mouse(900,700)
 near(await bearing(),yaw0,'Large step on lock')
 await move(x+4,y)
 near(await bearing(),yaw0+4*k,'First small move')
 await p.waitForTimeout(150)
 await mouse(-600,300)
 await mouse(110,0)
 await move(x+11,y)
 const baseline=await bearing()
 near(baseline,yaw0+11*k,'Small motion amid jumps')
 await p.keyboard.press('e')
 const slot=frame.locator('#palette button').first()
 await slot.click()
 await frame.waitForFunction(()=>!!document.pointerLockElement)
 if(isolated)await frame.evaluate(()=>{
   for(const [movementX,movementY] of [[191,197],[80,49]])document.dispatchEvent(new MouseEvent('mousemove',{movementX,movementY}))
 })
 await move(x+11,y)
 near(await bearing(),baseline,'Reacquisition after palette')
 await move(x+16,y+1)
 near(await bearing(),baseline+5*k,'Small move after palette')
 await p.keyboard.press('h')
 await frame.locator('#resume').click()
 await frame.waitForFunction(()=>!!document.pointerLockElement)
 await mouse(720,420)
 near(await bearing(),baseline+5*k,'Resume after menu')
 for(let i=0;i<12;i++){await mouse(17,0);await wait()}
 near(await bearing(),baseline+209*k,'Continuous sweep')
 console.log('PASS: lock, movement, outliers, palette, resume and continuous turn',url,isolated?'scripted':'native')
 await p.keyboard.press('Escape')
 await frame.locator('#shade').waitFor()
 assert.deepEqual(errors,[])
} finally {await p.evaluate(()=>document.exitPointerLock()).catch(()=>{});await b.close();local?.close()}
