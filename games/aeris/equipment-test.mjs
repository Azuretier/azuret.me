import {chromium} from './browser.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const live=process.argv.includes('--prod'),edge=process.argv.includes('--edge')
const url=live?'https://azuret.me/aeris':pathToFileURL(process.cwd()+'/dist/AERIS.html').href
const key='aeris:amber-cove:1'
const browser=await chromium.launch({channel:edge?'msedge':'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
const hash=data=>createHash('sha256').update(data).digest('hex')
async function boot(mobile=false){
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile})
  p.setDefaultTimeout(15000)
  p.on('pageerror',e=>{errors.push(e.message);console.warn(e.message)})
  p.on('console',m=>{if(m.type()==='error'&&/THREE|Shader|WebGL|Uncaught/i.test(m.text()))errors.push(m.text().slice(0,410))})
  await p.addInitScript(k=>{
    for(const type of ['pointermove','mousemove'])document.addEventListener(type,e=>{
      if(document.pointerLockElement&&e.isTrusted)e.stopImmediatePropagation()
    },true)
    if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({sound:false}))
  },key)
  const art=live?p.waitForResponse(r=>r.url().endsWith('/art/aeris.html')):null
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:25000})
  if(live)assert.equal(hash(await (await art).body()),hash(fs.readFileSync('dist/AERIS.html')))
  const f=live?p.frames().find(f=>f.url().endsWith('/art/aeris.html')):p.mainFrame()
  await f.locator('#loading').waitFor({state:'hidden'})
  await f.locator('#equip canvas').waitFor({state:'attached'})
  const wait=t=>p.waitForTimeout(t)
  const click=async s=>{await (mobile?f.tap(s):f.click(s))}
  const shot=async (name,delay=195)=>{
    await wait(delay)
    await p.screenshot({path:(live?'live-':'')+'equipment-'+name+'.jpg',quality:97})
  }
  return {f,p,click,shot,wait,get:()=>f.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)}
}
async function layout(f){
  // Skip inactive controls. HUD buttons should remain fully inside the viewport.
  const bad=await f.evaluate(()=>{
    const query=s=>document.querySelector(s)
    const bounds=s=>query(s).getBoundingClientRect()
    const intersects=(s1,s2)=>{
      const a=bounds(s1),b=bounds(s2)
      return a.width>0&&b.width>0&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom
    }
    const issues=[]
    for(const item of ['#bar','#equip','#badge','.ruby','.azure','#boss','#supply','#stick','.touchActions','#guide','#abilities','#online']){
      const r=bounds(item)
      if(r.width&&(r.left<-.6||r.right>innerWidth+.6||r.bottom>innerHeight+.6||r.top<-.6))issues.push([item,r.toJSON()])
    }
    for(const [a,b] of [['#badge','.ruby'],['#badge','.azure'],['#bar','#equip'],['#stick','#bar'],['.touchActions','#equip'],['#supply','#boss'],['#boss','#blocksMobile'],['#blocksMobile','.touchActions'],['#combatHint','#badge'],['#boss','.brand'],['#boss','.tools'],['#supply','#stick'],['#journey','#stick'],['#abilities','.touchActions'],['#abilities','#blocksMobile'],['#abilities','#stick'],['#abilities','#equip'],['#abilities','#talk'],['#boss','#online']]){
      if(intersects(a,b))issues.push([a,b,'overlap'])
    }
    return issues
  })
  assert.deepEqual(bad,[])
}
try{
  if(!process.argv.includes('--touch')){
    const {f,p,click,shot,wait,get}=await boot()
    const press=k=>p.keyboard.press(k)
    const held=async name=>assert.equal(await f.locator('#selected').textContent(),name)
    await held('木の剣')
    await layout(f)
    await shot('home')
    await click('#titleArmory')
    await click('[data-ore="2"]')
    assert.ok(await f.isDisabled('#wear'))
    await click('[data-tab=journey]')
    await click('[data-mode=survival]')
    await click('#resume')
    await f.waitForSelector('body.playing')
    await shot('survival')
    await p.mouse.click(720,450)
    await f.waitForSelector('.pop.damage')
    await shot('strike',88)
    await f.waitForFunction(()=>parseInt(document.querySelector('#hpNo').dataset.value)<100)
    assert.ok(+await f.locator('#hpNo').getAttribute('data-value')<=93)
    await shot('hurt',75)
    await p.mouse.down()
    await f.waitForFunction(()=>document.querySelector('#xpTrack').getAttribute('aria-valuenow')==='34')
    await p.mouse.up()
    await shot('reward',40)
    await press('x')
    assert.equal(await f.locator('#equip').getAttribute('aria-pressed'),'false')
    await press('9');await held('木の剣')
    await press('2')
    assert.equal(await f.locator('#bar button:nth-child(2)').getAttribute('aria-pressed'),'true')
    await press('i')
    await f.locator('[data-page=items]').waitFor()
    const save=await get()
    assert.deepEqual(save.mastery,[0,34,0])
    assert.deepEqual(save.wild,[])
    await click('#armoryGrid button:nth-child(2)')
    await shot('armory')
    await click('#wear')
    await f.waitForSelector('body.playing')
    await held('星晶の杖')
    await wait(480)
    await p.mouse.click(720,450)
    await f.waitForFunction(()=>+document.querySelector('#mpNo').dataset.value<100)
    await f.waitForFunction(()=>+document.querySelector('#mpNo').dataset.value===100)
    await shot('staff')
    await press('v')
    await shot('rear')
    await press('v')
    await shot('hero')
    await press('v')
    await press('r')
    await f.locator('#boss').waitFor()
    await layout(f)
    await shot('boss')
    await p.mouse.click(720,450)
    await f.waitForFunction(()=>parseInt(document.querySelector('#bossHP').textContent)<240)
    assert.ok(parseInt(await f.locator('#bossHP').textContent())<=229)
    await shot('cast',30)
    await press('r')
    await press('i')
    assert.equal((await get()).relics[1],1)
    await p.reload({waitUntil:'domcontentloaded'})
    const after=live?p.frameLocator('iframe'):p.mainFrame()
    await after.locator('#equip canvas').waitFor({state:'attached'})
    assert.equal(await after.locator('#equip').getAttribute('data-id'),'1')
    assert.equal(await after.locator('#xpTrack').getAttribute('aria-valuenow'),'34')
    console.log('PASS desktop • sword, hurt, XP, gear, staff, caldera, reload')
    await p.close()
  }
  if(!edge){
    const {f,p,click,shot,wait}=await boot(true)
    await click('#start')
    await click('#badge')
    await click('#armoryGrid button:nth-child(2)')
    await click('#wear')
    await f.waitForSelector('body.playing')
    await shot('phone')
    await layout(f)
    await p.touchscreen.tap(190,360)
    await f.locator('.pop.damage').waitFor()
    await click('#equip')
    assert.equal(await f.locator('#equip').getAttribute('aria-pressed'),'false')
    await click('#equip')
    await click('#journey')
    await click('[data-mode=survival]')
    await click('#travel')
    await f.locator('#boss').waitFor()
    await shot('phone-boss')
    await layout(f)
    const screens=[[375,667],[320,568],[568,320],[667,375],[844,390],[1024,768]]
    if(!live)screens.push([320,517],[568,261],[667,316],[844,331])
    for(const [width,height] of screens){
      await p.setViewportSize({width,height})
      await wait(130)
      await shot('touch-'+width+'x'+height,30)
      await layout(f)
    }
    await click('#badge')
    await click('#armoryGrid button:nth-child(2)')
    await click('#wear')
    await f.locator('#equip[data-id="1"]').waitFor({state:'attached'})
    console.log('PASS touch • tap, crest, equipment, '+(screens.length+1)+' viewport sizes')
  }
  assert.deepEqual(errors,[])
}finally{
  if(errors.length)console.error(errors)
  await browser.close()
}
