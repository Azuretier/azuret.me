import {chromium} from './browser.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const live=process.argv.includes('--prod')||process.argv.includes('--site'),edge=process.argv.includes('--edge'),touch=process.argv.includes('--touch')
const url=process.argv.includes('--site')?'http://127.0.0.1:38129/aeris':live?'https://azuret.me/aeris':pathToFileURL(process.cwd()+'/dist/AERIS.html').href
const key='aeris:amber-cove:1'
const browser=await chromium.launch({channel:edge?'msedge':'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
const hash=data=>createHash('sha256').update(data).digest('hex')
const p=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1536,height:902},isMobile:touch,hasTouch:touch})
p.setDefaultTimeout(9000)
p.on('pageerror',e=>{errors.push(e.stack);console.warn(e.stack)})
p.on('console',m=>{if(m.type()==='error'&&/THREE|Shader|WebGL|Uncaught/i.test(m.text()))errors.push(m.text().slice(0,410))})
await p.addInitScript(k=>{
  for(const type of ['pointermove','mousemove'])document.addEventListener(type,e=>{
    if(document.pointerLockElement&&e.isTrusted)e.stopImmediatePropagation()
  },true)
  if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({sound:false,camera:1}))
},key)
const art=live?p.waitForResponse(r=>r.url().endsWith('/art/aeris.html')):null
const wait=t=>p.waitForTimeout(t)
const press=s=>p.keyboard.press(s)
const shot=async (name,delay=255)=>{
  await wait(delay)
  await p.screenshot({path:(live?'live-':'')+(touch?'phone-':'')+'fitting-'+name+'.jpg',quality:96})
}
try{
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:25000})
  if(live)assert.equal(hash(await (await art).body()),hash(fs.readFileSync('dist/AERIS.html')))
  const f=live?p.frames().find(f=>f.url().endsWith('/art/aeris.html')):p.mainFrame()
  const click=async s=>touch?f.tap(s):f.click(s)
  const get=()=>f.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  await f.locator('#loading').waitFor({state:'hidden'})
  await click('#journey')
  // Serialize the live state before and after the preview. A pristine creative
  // world otherwise skips autosave until its first real change.
  const flush=async()=>{
    await click('[data-tab=settings]')
    await click('#statsToggle')
    await click('#statsToggle')
    await wait(485)
    return get()
  }
  const before=await flush()
  assert.equal(before.kits.length,3)
  await click('[data-tab=items]')
  await click('[data-job=spear]')
  await click('[data-ore="6"]')
  await shot('gear')
  await click('#inspectGear')
  await f.waitForSelector('#turntable')
  await shot('spear',535)
  assert.equal(await f.locator('#tryTitle').textContent(),'鉄の槍')
  await click('[data-fit-job=dagger]')
  await click('#previousOre')
  await shot('dagger')
  await click('[data-clip=burst]')
  await shot('burst',417)
  await click('#fitAll')
  await f.waitForSelector('#stoneDialog[open]')
  await shot('picker')
  await click('#stoneDialog [data-fit-ore="23"]')
  assert.equal(await f.locator('#tryTitle').textContent(),'虚星の短剣')
  await click('[data-clip=attack]')
  await wait(227)
  await click('#fitPause')
  const line=()=>f.locator('#fitLine i').evaluate(el=>el.style.transform)
  const paused=await line()
  await wait(270)
  assert.equal(await line(),paused)
  await click('#fitSpeed')
  assert.equal(await f.locator('#fitSpeed').textContent(),'0.5×')
  await click('#fitSpin')
  await wait(475)
  const rect=await f.locator('#turntable').boundingBox()
  const x=rect.x+rect.width*.5,y=rect.y+rect.height*.45
  if(touch)await p.touchscreen.tap(x,y)
  else{
    await p.mouse.move(x,y)
    await p.mouse.down()
    await p.mouse.move(x+55,y+25,{steps:6})
    await p.mouse.up()
    await p.mouse.wheel(0,-108)
    await p.mouse.dblclick(x,y)
  }
  assert.equal(await f.locator('#fitSpin').getAttribute('aria-pressed'),'false')
  await click('#fitPause')
  await wait(210)
  assert.notEqual(await line(),paused)
  await click('[data-clip=skill]')
  assert.equal(await f.locator('#fitMotion').textContent(),'宵渡り')
  await shot('skill',490)
  await click('[data-clip=idle]')
  await click('[data-fit-job=wand]')
  await shot('astralist',850)
  await click('[data-fit-job=bow]')
  await shot('ranger',560)
  await click('[data-fit-job=hammer]')
  await shot('breaker',560)
  const layout=async()=>{
    const issues=await f.evaluate(()=>{
      const ids=['#outfits button','#fitting header button','#fitLabel','#fitPicker button','#fitStones button','#fitClips button','#fitMotion']
      const rects=[],fail=[]
      for(const el of document.querySelectorAll(ids.join(','))){
        const {left:x,right:r,top:y,bottom:b,width,height}=el.getBoundingClientRect()
        if(!width||!height)continue
        const id=el.id||el.textContent
        if(x<-.6||y<-.6||r>innerWidth+.6||b>innerHeight+.6)fail.push(id+' outside')
        for(const q of rects)if(q.x<r-1&&q.r>x+1&&q.y<b-1&&q.b>y+1)fail.push(id+' overlaps '+q.id)
        rects.push({x,r,y,b,id})
      }
      if(document.querySelector('#turntable').clientHeight<112)fail.push('insufficient stage')
      return fail
    })
    assert.deepEqual(issues,[],JSON.stringify(p.viewportSize()))
  }
  await layout()
  if(touch){
    for(const [width,height] of [[320,568],[360,640],[390,844],[568,320],[667,375],[740,390],[844,390],[920,600],[768,1024],[1024,768],[1280,720]]){
      await p.setViewportSize({width,height})
      await f.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      if([320,568,844].includes(width))await shot('size-'+width)
      await layout()
    }
    await p.setViewportSize({width:390,height:844})
  }
  if(!touch){
    const ids=await f.evaluate(async()=>{
      const buttons=s=>[...document.querySelectorAll(s)]
      const all=new Set(),names=new Set()
      const tick=()=>new Promise(r=>requestAnimationFrame(r))
      for(const role of buttons('#outfits button')){
        role.click()
        for(const ore of buttons('#fitStones button')){
          ore.click()
          await tick()
          await tick()
          all.add(document.querySelector('#fitting').dataset.gear)
          const name=document.querySelector('#tryTitle').textContent
          if(!name.startsWith(ore.dataset.tip+'の'))throw Error(name)
          names.add(name)
        }
        if(buttons('#fitClips button').length!==5)throw Error('Expected 5 animations per class')
        for(const c of buttons('#fitClips button')){
          c.click()
          await new Promise(r=>setTimeout(r,227))
        }
      }
      return [all.size,names.size]
    })
    assert.deepEqual(ids,[144,144])
    console.log('144/144 models, unique IDs, names, 30 clips')
    await press('1')
    await press('q')
    assert.equal(await f.locator('#fitMotion').textContent(),'流星斬')
    await press('u')
    assert.equal(await f.locator('#fitMotion').textContent(),'天光一閃')
  }
  await click('[data-clip=idle]')
  await click('[data-fit-job=sword]')
  await click('#fitAll')
  await click('#stoneDialog [data-fit-ore="2"]')
  await shot('ember')
  assert.equal(await f.locator('#tryTitle').textContent(),'熔星の剣')
  if(touch)await click('#lookBack')
  else await press('Escape')
  await f.locator('#fitting').waitFor({state:'hidden'})
  assert.equal(await f.locator('#itemName').textContent(),'熔星の剣')
  assert.equal(await f.locator('#wear').isDisabled(),true)
  for(let i=0;i<3;i++){
    await click('#inspectGear')
    await click('[data-fit-job=wand]')
    await click('#lookBack')
    assert.equal(await f.locator('#wear').isDisabled(),true)
  }
  const after=await flush()
  assert.deepEqual(after.kits,before.kits)
  assert.deepEqual(after.inventory,before.inventory)
  assert.equal(after.armed,before.armed)
  await click('#resume')
  await wait(700)
  assert.ok(await f.locator('body.playing').count())
  assert.equal(await f.evaluate(()=>document.querySelector('#game').getContext('webgl2').getError()),0)
  assert.deepEqual(errors,[])
  console.log('Fitting PASS',url,touch?'touch':'desktop')
}finally{
  if(errors.length)console.warn(errors.slice(0,6))
  await browser.close()
}
