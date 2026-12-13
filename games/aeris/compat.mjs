// Optional compatibility checks. Install the two browser builds with
// node node_modules/playwright-core/cli.js install firefox webkit
import {firefox,webkit} from 'playwright-core'
import assert from 'node:assert/strict'
import {server} from './network/test-server.mjs'
const s=server()
await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve))
const url='http://127.0.0.1:'+s.address().port+'/art/aeris.html'
try{
 for(const [name,provider] of [['firefox',firefox],['webkit',webkit]]){
  if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue
  let browser
  const errors=[]
  try{
   browser=await provider.launch({headless:true,timeout:25000})
   const p=await browser.newPage({viewport:{width:1240,height:740}})
   p.setDefaultTimeout(17000)
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
   p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(()=>{
    if(!localStorage.getItem('aeris:amber-cove:1'))localStorage.setItem('aeris:amber-cove:1',JSON.stringify({quality:'low',sound:false,camera:1}))
    for(const type of ['pointermove','mousemove'])document.addEventListener(type,e=>{
      if(e.isTrusted&&document.pointerLockElement)e.stopImmediatePropagation()
    },true)
   })
   await p.goto(url,{waitUntil:'domcontentloaded'})
   await p.waitForFunction(()=>document.querySelector('#loading').hidden||/利用できません|失敗/.test(document.querySelector('#status').textContent))
   const result=await p.evaluate(()=>{
     const gl=document.querySelector('#game').getContext('webgl2')
     return {webgl2:!!gl,rtc:typeof RTCPeerConnection==='function',loaded:document.querySelector('#loading').hidden,
       status:document.querySelector('#status').textContent,version:gl?.getParameter(gl.VERSION),glError:gl?.getError()}
   })
   console.log(name,browser.version(),result)
   if(!result.webgl2){
    assert.match(result.status,/WebGL 2/)
    console.log(name,'WebGL2 missing in test browser. Help message confirmed. Gameplay skipped.')
    continue
   }
   assert.ok(result.loaded)
   assert.equal(result.glError,0)
   await p.click('#expedition')
   await p.locator('#talk').waitFor()
   await p.keyboard.press('n')
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('aeris:amber-cove:1')).kits?.[2]?.quest===1)
   await p.keyboard.press('i')
   await p.click('[data-job=spear]')
   await p.click('[data-ore="6"]')
   await p.click('#inspectGear')
   await p.click('#fitAll')
   await p.click('#stoneDialog [data-fit-ore="21"]')
   await p.click('[data-clip=skill]')
   await p.waitForTimeout(290)
   assert.equal(await p.locator('#tryTitle').textContent(),'極光石の槍')
   await p.click('#lookBack')
   assert.equal(await p.locator('#wear').isDisabled(),true)
   await p.click('[data-ore="6"]')
   await p.click('#wear')
   assert.equal(await p.locator('#selected').textContent(),'鉄の槍')
   await p.keyboard.press('q')
   await p.waitForTimeout(340)
   await p.screenshot({path:'compat-'+name+'.jpg',quality:89})
   await p.keyboard.press('Digit6')
   await p.waitForFunction(()=>document.querySelector('#selected').textContent.endsWith('の弓'))
   await p.keyboard.press('v')
   await p.keyboard.press('v')
   await p.keyboard.press('v')
   await p.waitForTimeout(570)
   await p.reload({waitUntil:'domcontentloaded'})
   await p.locator('#loading').waitFor({state:'hidden'})
   assert.equal(await p.locator('#realm').textContent(),'星環の遺跡')
   assert.match(await p.locator('#selected').textContent(),/の弓$/)
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('aeris:amber-cove:1')).kits[2].quest),1)
   assert.equal(await p.evaluate(()=>document.querySelector('#game').getContext('webgl2').getError()),0)
   assert.deepEqual(errors,[])
   console.log(name,'PASS quest, fitting, forging, art, role swap, camera and reload')
  }catch(e){console.error(name,e.message.slice(0,800),errors.slice(0,4));process.exitCode=1}
  finally{await browser?.close()}
 }
}finally{s.closeAllConnections();s.close()}
