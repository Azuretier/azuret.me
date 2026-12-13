import {chromium} from './browser.mjs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

const flag=s=>process.argv.includes('--'+s)
const pad=flag('pad'),touch=flag('touch'),live=flag('site')||flag('prod')
const url=flag('site')?'http://127.0.0.1:38129/aeris':live?'https://azuret.me/aeris':pathToFileURL(process.cwd()+'/dist/AERIS.html').href
const key='aeris:amber-cove:1'
const browser=await chromium.launch({channel:flag('edge')?'msedge':'chrome',args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1366,height:768},isMobile:touch,hasTouch:touch})
const errors=[]
p.setDefaultTimeout(13000)
p.on('dialog',d=>{errors.push('Native dialog '+d.type());d.dismiss()})
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
p.on('console',m=>{if(m.type()==='error'&&/THREE|Uncaught|Shader/i.test(m.text()))errors.push(m.text().slice(0,160))})
await p.addInitScript(({key,pad})=>{
  for(const type of ['mousemove','pointermove'])document.addEventListener(type,e=>{
    if(e.isTrusted&&document.pointerLockElement)e.stopImmediatePropagation()
  },true)
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({version:3,quality:'low',sound:false,survival:true,hp:32,food:49,camera:1}))
  if(!pad)return
  window.pad={index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
  Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]})
},{key,pad})
const wait=ms=>p.waitForTimeout(ms),press=s=>p.keyboard.press(s)
const shot=async name=>{await wait(280);await p.screenshot({path:(live?'live-':'')+'dawn-'+(touch?'phone-':pad?'pad-':'')+name+'.jpg',quality:95})}
const hash=b=>createHash('sha256').update(b).digest('hex')
const art=live?p.waitForResponse(r=>r.url().endsWith('/art/aeris.html')):null
let f
try{
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:30000})
  if(live)assert.equal(hash(await (await art).body()),hash(readFileSync('dist/AERIS.html')))
  f=live?p.frames().find(f=>f.url().endsWith('/art/aeris.html')):p.mainFrame()
  const click=s=>touch?f.tap(s):f.click(s)
  const text=s=>f.locator(s).textContent()
  const data=()=>f.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const exists=s=>f.locator(s).waitFor()
  const hidden=s=>f.locator(s).waitFor({state:'hidden'})
  const step=(index,value)=>f.evaluate(async ([i,v])=>{
    if(i<0)window.pad.axes[-1-i]=v
    else Object.assign(window.pad.buttons[i],{pressed:!!v,value:v})
    await new Promise(r=>requestAnimationFrame(r))
  },[index,value])
  const hit=async i=>{await step(i,1);await step(i,0)}
  await hidden('#loading')
  await exists('body.title')
  assert.equal(await text('#saveTitle'),'サバイバル')
  if(pad){
    await hit(3)
    await exists('#fitting')
    await hit(2)
    await exists('#fitting[data-motion=spell]')
    await hit(5)
    await hit(1)
    await exists('#panel[data-section=items]')
    await hit(5)
    await exists('#panel[data-section=alchemy]')
    await hit(1)
    await exists('body.title')
    await hit(0)
    await exists('body.playing.padControl')
    const dial=()=>f.locator('#dial').evaluate(e=>e.style.transform)
    const start=await dial()
    await step(-3,.85);await wait(155);await step(-3,0)
    assert.notEqual(await dial(),start)
    await shot('field')
  }else{
    if(!touch){
      await f.hover('#gear')
      await exists('#controlHint')
      assert.match(await text('#controlHint'),/設定/)
    }
    await click('#titleArmory')
    await exists('#panel[data-section=items]')
    await click('#close')
    await exists('body.title')
    if(!touch){
      const look=await text('#tryLook strong')
      await press('ArrowRight')
      assert.notEqual(await text('#tryLook strong'),look)
      await press('ArrowLeft')
    }
    await click('#start')
  }
  await exists('body.playing')
  await wait(360)
  assert.equal(await text('#flaskCount'),'3')
  const ruby='.ruby'
  const hp=()=>f.locator(ruby).getAttribute('aria-valuenow')
  assert.equal(await hp(),'32')
  if(!touch&&!pad){
    await press('c')
    await wait(200)
    assert.equal(await text('[data-move=spell] b'),'')
  }
  const cast=async()=>{
    if(pad)await hit(5)
    else if(touch)await click('[data-move=spell]')
    else await p.mouse.click(480,310,{button:'right'})
    await f.waitForFunction(()=>document.querySelector('[data-move=spell] b').textContent)
  }
  const drink=()=>pad?hit(12):touch?click('#quick'):press('g')
  await drink()
  await f.waitForFunction(()=>document.querySelector('.ruby').getAttribute('aria-valuenow')==='74')
  await drink()
  assert.equal(await text('#flaskCount'),'2')
  assert.equal(await hp(),'74')
  let release
  if(pad){
    await step(12,1)
    await exists('#tonicWheel')
    await step(-3,1)
    release=async()=>{await step(-3,0);await step(12,0)}
  }else if(touch){
    const control=await f.locator('#quick').boundingBox()
    const cdp=await p.context().newCDPSession(p)
    const x=Math.round(control.x+control.width/2),y=Math.round(control.y+control.height/2)
    const send=(type,offset=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x+offset,y}]})
    await send('touchStart')
    await exists('#tonicWheel')
    await send('touchMove',40)
    release=()=>send('touchEnd')
  }else{
    await p.keyboard.down('g')
    await exists('#tonicWheel')
    await press('ArrowRight')
    release=()=>p.keyboard.up('g')
  }
  assert.equal(await text('#wheelName'),'潮騒')
  await shot('wheel')
  await release()
  await hidden('#tonicWheel')
  await f.waitForFunction(()=>document.querySelector('#quick').getAttribute('aria-label').includes('潮騒'))
  await f.waitForFunction(()=>!document.querySelector('#flaskTimer').textContent,null,{timeout:23000})
  const state=await data()
  assert.equal(state.version,4)
  assert.equal(state.hp,74)
  assert.equal(state.satchels[1].chosen,1)
  assert.deepEqual(state.satchels[1].stock,[2,2,1,1])
  if(pad){
    await cast()
    await hit(9)
    await exists('#panel[data-section=settings]')
    await hit(5);await hit(5);await hit(5)
    await exists('#panel[data-section=alchemy]')
    await hit(1)
    await exists('body.playing.padControl')
    await f.evaluate(()=>window.pad.connected=false)
    await exists('#panel[data-section=settings]')
    assert.equal(await f.locator('body.padControl').count(),0)
    console.log('Standard virtual gamepad: fitting, tabs, camera, spell, potion, resume and disconnect PASS')
  }else{
    if(touch){await click('#gear');await click('[data-tab=alchemy]')}
    else await press('o')
    await click('[data-flask="3"]')
    await click('#flaskBrew')
    await click('#flaskChoose')
    await shot('brew')
    await click('#flaskDrink')
    await click('#close')
    await exists('#tonicMight')
    await wait(600)
    const saved=await data(),bag=saved.satchels[1]
    assert.deepEqual(bag.stock,[2,2,1,1])
    assert.equal(bag.chosen,3)
    assert.equal(bag.dew,state.satchels[1].dew-3)
    assert.ok(bag.flare>0&&bag.cool>0)
    assert.equal(saved.satchels[2].dew,6)
    if(!touch){
      await press('F2')
      await exists('body.cinematic')
      await press('F2')
      await press('Escape')
      await exists('#panel[data-section=settings]')
      await f.setInputFiles('#readSave',{name:'unrelated.json',mimeType:'application/json',buffer:Buffer.from('{}')})
      await exists('#choice[open]')
      assert.equal(await text('#choiceTitle'),'読み込めませんでした')
      await click('#choiceYes')
      const backup={name:'world.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:key,...saved,hp:7}))}
      await f.setInputFiles('#readSave',backup)
      await click('#choiceNo')
      assert.equal((await data()).hp,74)
      await click('#toTitle')
      await exists('body.title')
    }
    await p.reload()
    if(live)f=p.frames().find(f=>f.url().endsWith('/art/aeris.html'))
    await hidden('#loading')
    await click('#start')
    await exists('#tonicMight')
    assert.equal(await hp(),'74')
    assert.equal(await text('#flaskCount'),'1')
    await cast()
    console.log('v3 migration, C inert, weapon spell, potion wheel, brew, cooldown, persistence PASS',touch?'touch':'desktop')
  }
  assert.deepEqual(errors,[])
}catch(e){
  if(f)console.error(await f.evaluate(()=>[document.body.className,document.querySelector('#panel')?.dataset.section,document.activeElement?.id,document.querySelector('#toast')?.textContent]).catch(()=>[]))
  await shot('error').catch(()=>{})
  throw e
}finally{await browser.close()}
