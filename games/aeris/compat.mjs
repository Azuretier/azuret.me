// Optional compatibility checks. Install the two browser builds with
// node node_modules/playwright-core/cli.js install firefox webkit
import {firefox,webkit} from 'playwright-core'
import assert from 'node:assert/strict'
import {openGame,saveKey} from './sandbox-browser.mjs'

for(const [name,provider] of [['firefox',firefox],['webkit',webkit]]){
  if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue
  let browser
  const errors=[]
  try{
    browser=await provider.launch({headless:true,timeout:25000})
    const p=await browser.newPage({viewport:{width:1240,height:740}})
    p.setDefaultTimeout(45000)
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
    p.on('pageerror',e=>errors.push(e.message))
    await p.addInitScript(key=>{
      if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quality:'low',sound:false,camera:1}))
      for(const type of ['mousemove','pointermove'])document.addEventListener(type,e=>{
        if(e.isTrusted&&document.pointerLockElement)e.stopImmediatePropagation()
      },true)
    },saveKey)
    await openGame(p)
    await p.waitForFunction(()=>document.querySelector('#loading').hidden||/WebGL 2|利用できません|失敗/.test(document.querySelector('#status').textContent))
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
    await p.click('#start')
    await p.keyboard.press('Digit6')
    await p.keyboard.press('e')
    await p.click('#palette button:nth-child(13)')
    assert.equal(await p.locator('#selected').textContent(),'黄葉')
    await p.keyboard.press('v')
    await p.keyboard.press('v')
    await p.keyboard.press('j')
    await p.click('[data-mode=survival]')
    await p.click('#resume')
    await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).survival,saveKey)
    await p.screenshot({path:'compat-'+name+'.jpg',quality:89})
    await p.reload({waitUntil:'domcontentloaded'})
    await p.locator('#loading').waitFor({state:'hidden'})
    assert.equal(await p.locator('#selected').textContent(),'黄葉')
    assert.equal(await p.evaluate(key=>JSON.parse(localStorage.getItem(key)).survival,saveKey),true)
    assert.equal(await p.evaluate(()=>document.querySelector('#game').getContext('webgl2').getError()),0)
    assert.deepEqual(errors,[])
    console.log(name,'PASS palette, camera, mode switch and reload')
  }catch(e){console.error(name,e.message.slice(0,800),errors.slice(0,4));process.exitCode=1}
  finally{await browser?.close()}
}
