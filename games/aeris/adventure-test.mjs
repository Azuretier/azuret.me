import {chromium} from './browser.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const live=process.argv.includes('--prod'),edge=process.argv.includes('--edge')
const url=live?'https://azuret.me/aeris':pathToFileURL(process.cwd()+'/dist/AERIS.html').href
const browser=await chromium.launch({channel:edge?'msedge':'chrome',args:['--enable-unsafe-swiftshader']})
const key='aeris:amber-cove:1'
const errors=[]
const hash=data=>createHash('sha256').update(data).digest('hex')
async function boot(w,h,mobile=false){
  const p=await browser.newPage({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile})
  p.setDefaultTimeout(14000)
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,400))})
  // Isolate simulated aim from the host's movements during pointer lock.
  await p.addInitScript(k=>{
    if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({edits:[[546104,8]],sound:false}))
    for(const type of ['pointermove','mousemove'])document.addEventListener(type,e=>{
      if(document.pointerLockElement&&e.isTrusted)e.stopImmediatePropagation()
    },true)
  },key)
  const art=live?p.waitForResponse(r=>r.url().endsWith('/art/aeris.html')):null
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:20000})
  if(live)assert.equal(hash(await (await art).body()),hash(fs.readFileSync('dist/AERIS.html')))
  const f=live?p.frames().find(f=>f.url().endsWith('/art/aeris.html')):p.mainFrame()
  await f.locator('#loading').waitFor({state:'hidden'})
  const wait=t=>p.waitForTimeout(t)
  const click=async s=>{await (mobile?f.tap(s):f.click(s))}
  const shot=async n=>{
    await wait(225)
    await p.screenshot({path:(live?'live-':'')+n+'.jpg',quality:92})
  }
  return {f,p,click,shot,wait,get:()=>f.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)}
}
try{
  if(!process.argv.includes('--touch')){
    const {f,p,wait,shot,click,get}=await boot(1440,900)
    const press=k=>p.keyboard.press(k)
    await shot('new-home')
    await click('#start')
    await press('v')
    await shot('new-back')
    await press('v')
    await shot('new-face')
    await press('j')
    await click('[data-mode=survival]')
    await shot('new-menu')
    let save=await get()
    assert.ok(save.survival&&!save.rift&&save.camera===2)
    assert.deepEqual(save.edits,[[546104,8]])
    assert.deepEqual(save.wild,[])
    await click('#travel')
    await f.waitForSelector('body.rift.playing')
    await press('v');await press('v')
    await press('l')
    await p.keyboard.down('c')
    await wait(360)
    await p.keyboard.up('c')
    assert.equal(parseInt(await f.locator('#bossHP').innerText()),240,'C is retired')
    await p.mouse.click(720,450,{button:'right'})
    await f.waitForFunction(()=>parseInt(document.querySelector('#bossHP').textContent)<240)
    await shot('new-boss')
    console.log('Attack',await f.locator('#bossHP').innerText())
    assert.ok(parseInt(await f.locator('#bossHP').innerText())<240)
    await press('f')
    assert.equal(await f.locator('#flight').isVisible(),false)
    await press('F2')
    await shot('new-beauty')
    await press('F2')
    await press('j')
    await f.locator('#travel').waitFor()
    await click('#travel')
    await wait(150)
    await press('r')
    await f.waitForSelector('body.rift')
    await wait(80)
    await press('r')
    await f.waitForSelector('body:not(.rift)')
    save=await get()
    assert.ok(save.survival&&!save.rift)
    assert.deepEqual(save.edits,[[546104,8]])
    await press('j')
    await click('[data-mode=free]')
    await click('#resume')
    await wait(160)
    assert.equal((await get()).survival,false)
    await press('Escape')
    await f.locator('#shade').waitFor()
    console.log('Desktop adventure PASS',url)
    await p.close()
  }
  if(!edge){
    const {f,p,wait,shot,click,get}=await boot(844,390,true)
    await click('#journey')
    await click('[data-mode=survival]')
    await click('#travel')
    await f.waitForSelector('body.rift.playing')
    await click('[data-move=lock]')
    await click('[data-move=spell]')
    await f.waitForFunction(()=>parseInt(document.querySelector('#bossHP').textContent)<240)
    assert.ok(parseInt(await f.locator('#bossHP').innerText())<240)
    await click('#view')
    await shot('new-mobile')
    await p.setViewportSize({width:390,height:844})
    await shot('new-portrait')
    await click('#journey')
    await click('#travel')
    assert.equal((await get()).rift,false)
    console.log('Touch adventure PASS')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
