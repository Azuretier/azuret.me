import {chromium,firefox} from './browser.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {server} from './network/test-server.mjs'
import {SIZE,HALF} from './src/world.js'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const flags=process.argv.slice(2),test=v=>flags.includes('--'+v)
const live=test('prod')||test('site'),manual=test('manual'),listed=test('public'),mobile=test('phone'),edge=test('edge')
if(listed&&test('prod'))throw Error('Only test public listings locally')
const srv=server()
if(!manual&&!live)await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve))
const url=manual?pathToFileURL(process.cwd()+'/dist/AERIS.html').href:test('site')?'http://127.0.0.1:38129/aeris':live?'https://azuret.me/aeris':'http://127.0.0.1:'+srv.address().port+'/aeris'
const key='aeris:amber-cove:1'
const browser=await chromium.launch({channel:edge?'msedge':'chrome',args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
const pages=[],errors=[]
let fox
const hash=data=>createHash('sha256').update(data).digest('hex')
const save={sound:false,quality:'low',camera:1,edits:[[546104,8]],mastery:[232,0,0],victories:[false,false,false]}
if(test('fall')){
  save.survival=true
  save.mastery[1]=232
  save.wild=Array.from({length:8},(_,i)=>[(((13+i)*SIZE+27+HALF)*SIZE+HALF),9])
}
const visiting={sound:false,quality:'low',camera:0,survival:true,food:68,hp:41,mastery:[0,115,0],wild:[[546104,7]]}
async function boot(index,fragment=''){
  const phone=mobile&&index>0
  const mix=index===0?test('firefox-host'):test('firefox-guest')
  if(mix&&!fox)fox=await firefox.launch({headless:true})
  const p=await (mix?fox:browser).newPage({viewport:phone?{width:390,height:844}:{width:1140,height:718},hasTouch:phone,isMobile:phone&&!mix})
  p.setDefaultTimeout(18000)
  p.on('pageerror',e=>{errors.push(e.message);console.log('error',e.stack?.slice(0,500))})
  p.on('response',r=>{if(r.url().endsWith('api/aeris')&&!r.ok())console.warn('API error',r.status())})
  p.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|Uncaught/i.test(m.text()))errors.push(m.text().slice(0,260))})
  await p.addInitScript(({key,data})=>{
    for(const type of ['pointermove','mousemove'])document.addEventListener(type,e=>{
      if(document.pointerLockElement&&e.isTrusted)e.stopImmediatePropagation()
    },true)
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(data))
  },{key,data:index?visiting:save})
  const art=live?p.waitForResponse(r=>r.url().endsWith('/art/aeris.html')):null
  await p.goto(url+fragment,{waitUntil:'domcontentloaded',timeout:25000})
  if(live)assert.equal(hash(await (await art).body()),hash(fs.readFileSync('dist/AERIS.html')))
  const f=live?p.frames().find(f=>f.url().endsWith('/art/aeris.html')):p.mainFrame()
  await f.locator('#loading').waitFor({state:'hidden'})
  const text=s=>f.locator(s).innerText()
  const wait=ms=>p.waitForTimeout(ms)
  const click=s=>phone?f.tap(s):f.click(s)
  const shot=async name=>{await wait(300);await p.screenshot({path:(live?'live-':'')+'network-'+name+'.jpg',quality:94})}
  const press=s=>p.keyboard.press(s)
  const data=()=>f.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const current={f,p,click,text,wait,shot,data,press}
  pages.push(current)
  if(!fragment)await click('#online')
  return current
}
try{
  const h=await boot(0)
  await h.shot('menu')
  let g
  if(manual){
    g=await boot(1)
    await g.click('#makeOffer')
    await g.f.waitForFunction(()=>document.querySelector('#signal').value.startsWith('AERIS-'))
    const offer=await g.f.inputValue('#signal')
    await h.f.fill('#signal',offer)
    await h.click('#makeAnswer')
    await h.f.waitForFunction(()=>document.querySelector('#signal').value.includes('-HOST-'))
    await g.f.fill('#signal',await h.f.inputValue('#signal'))
    await g.click('#applyAnswer')
  }else{
    if(listed)await h.click('#listed')
    await h.click('#hostRoom')
    await h.f.locator('#invite').waitFor()
    const code=await h.text('#invite')
    assert.match(code,/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/)
    if(listed){
      g=await boot(1)
      await g.click('#refreshRooms')
      await g.click('#listing button')
      await h.f.locator('#requests button').first().waitFor()
      await h.shot('approve')
      await h.click('#requests button:first-of-type')
    }else{
      g=await boot(1,'#join='+code.replaceAll('-',''))
      assert.equal(await g.f.inputValue('#code'),code)
      await g.click('#joinRoom')
    }
  }
  await g.f.waitForFunction(()=>document.querySelector('#connection').textContent.includes('参加中です'))
  await h.f.locator('#members button').waitFor()
  console.log('WebRTC connected',manual,live,listed)
  assert.equal(await g.text('#realm'),'琥珀の入り江')
  const before=await g.data()
  assert.deepEqual(before,visiting)
  await h.shot('roster')
  if(listed){
    await h.click('#visibleRoom')
    await h.wait(1260)
    const code=await h.text('#invite')
    const pending=await boot(2,'#join='+code.replaceAll('-',''))
    await pending.click('#joinRoom')
    await h.f.locator('#requests button').first().waitFor()
    await h.click('#requests button:last-of-type')
    await pending.f.waitForFunction(()=>document.querySelector('#connection').textContent.includes('承認されません'))
    assert.equal(await h.f.locator('#members button').count(),1)
    console.log('Previously listed code still requires approval after unlisting')
    await pending.p.close()
    pages.pop()
  }
  if(!test('edits'))await h.click('#allowBuild')
  await h.click('#resume')
  await g.click('#resume')
  await g.wait(920)
  await h.shot('together')
  await g.shot('guest')
  assert.equal(await g.f.locator('.ally').count(),1)
  assert.equal(await h.f.locator('.ally').count(),1)
  if(mobile)await g.click('#rally')
  else await g.press('k')
  await h.f.locator('#meet').waitFor()
  assert.match(await h.text('#meet'),/旅人 2/)
  assert.equal(await g.f.locator('#level').getAttribute('data-value'),'3')
  if(test('edits')){
    await g.press('Digit8')
    await g.f.evaluate(async()=>{
      for(let i=0;i<9;i++){
        await new Promise(requestAnimationFrame)
        document.dispatchEvent(new MouseEvent('mousemove',{movementY:35}))
      }
    })
    const click=button=>g.p.mouse.click(555,345,{button})
    await click('right')
    await h.wait(600)
    assert.deepEqual((await h.data()).edits,save.edits)
    await h.press('p')
    await h.click('#allowBuild')
    await h.click('#resume')
    await g.wait(700)
    await click('right')
    await h.wait(860)
    assert.equal((await h.data()).edits.length,2)
    assert.equal((await h.data()).edits.at(-1)[1],8)
    await click('left')
    await h.wait(700)
    assert.equal((await h.data()).edits.at(-1)[1],0)
    assert.deepEqual(await g.data(),before)
    console.log('Default deny, explicit grant, placing and removal PASS')
  }
  if(test('four')){
    const code=await h.f.locator('#invite').textContent()
    const extras=await Promise.all([2,3].map(i=>boot(i,'#join='+code.replaceAll('-',''))))
    await Promise.all(extras.map(other=>other.click('#joinRoom')))
    await Promise.all(extras.map(other=>other.f.waitForFunction(()=>document.querySelector('#connection').textContent.includes('参加中です'),null,{timeout:31000})))
    for(const other of extras)await other.click('#resume')
    await h.wait(1200);await h.shot('four')
    assert.equal(await h.f.locator('.ally').count(),3)
    for(const {f} of pages)assert.equal(await f.locator('.ally').count(),3)
    console.log('Four seats connected')
  }
  await g.press('Tab')
  await g.wait(950)
  const title=await h.f.locator('.ally span').first().textContent()
  console.log('Guest visible as',title)
  assert.match(title,/影使い/)
  if(test('fall')){
    const hp=x=>x.f.locator('.ruby').getAttribute('aria-valuenow')
    assert.equal(await hp(g),'100')
    await g.p.keyboard.down('w')
    await g.wait(485)
    await g.p.keyboard.up('w')
    await g.f.waitForFunction(()=>Number(document.querySelector('.ruby').getAttribute('aria-valuenow'))<90)
    const remaining=Number(await hp(g))
    assert.ok(remaining>40&&remaining<90)
    assert.equal(await hp(h),'100')
    await g.shot('landing')
    await g.wait(840)
    assert.equal(Number(await hp(g)),remaining)
    console.log('Guest survival landing PASS',remaining,'host HP',await hp(h))
  }
  await h.press('r')
  await g.f.waitForFunction(()=>document.querySelector('#realm').textContent==='熔星のカルデラ')
  // Different renderers compile the realm shaders at different speeds.
  // Track the moving dragon instead of simply firing north from spawn.
  await g.f.waitForFunction(()=>parseInt(document.querySelector('#bossHP').textContent)>0)
  if(mobile)await g.click('[data-move=lock]')
  else await g.press('l')
  await g.f.locator('#aimMark').waitFor()
  await g.wait(460)
  await g.shot('boss')
  if(mobile)await g.click('[data-move=spell]')
  else await g.p.mouse.click(550,350,{button:'right'})
  await h.f.waitForFunction(()=>parseInt(document.querySelector('#bossHP').textContent)<240)
  await g.wait(1120)
  assert.ok(await g.f.locator('[data-move=spell] b').textContent(),'Spell cooldown')
  console.log('Boss HP',await h.text('#bossHP'),await g.text('#bossHP'))
  assert.equal(await h.text('#bossHP'),await g.text('#bossHP'))
  assert.ok(parseInt(await h.text('#bossHP'))<240)
  await h.press('r')
  await g.f.waitForFunction(()=>document.querySelector('#realm').textContent==='琥珀の入り江')
  assert.deepEqual(await g.data(),before)
  if(test('story')){
    await h.press('j')
    await h.click('[data-mode=story]')
    await h.click('#resume')
    await g.f.waitForFunction(()=>document.querySelector('#realm').textContent==='星環の遺跡')
    await g.f.locator('#talk').waitFor()
    if(test('fitting')){
      await h.press('i')
      await h.click('#inspectGear')
      await h.click('[data-fit-job=hammer]')
      await h.click('[data-clip=burst]')
      await h.f.locator('#fitting[data-motion=burst]').waitFor()
    }
    if(mobile)await g.click('#talk')
    else await g.press('n')
    const questVisible=({f})=>f.waitForFunction(()=>document.querySelector('#questNow').textContent.includes('三つ'))
    // While fitting, the host does not draw the world HUD. Confirm that the
    // guest's change reached the host save before returning to normal play.
    await Promise.all(pages.slice(1).map(questVisible))
    await h.f.waitForFunction(k=>{
      const kit=JSON.parse(localStorage.getItem(k)).kits?.[2]
      return kit?.quest===1&&kit.bag[6]===2
    },key)
    if(test('fitting')){
      assert.ok(await h.f.locator('#fitting').isVisible())
      await h.click('#lookBack')
      await h.click('#resume')
      await h.wait(650)
      assert.doesNotMatch(await h.text('#selected'),/ハンマー/)
      console.log('Host preview keeps guest actions live and equipped gear intact')
    }
    await questVisible(h)
    await h.wait(680)
    assert.equal((await h.data()).kits[2].bag[6],2)
    if(test('alchemy')){
      const stock=(await h.data()).satchels[2]
      await g.press('o')
      await g.click('[data-flask="3"]')
      await g.click('#flaskBrew')
      await g.f.waitForFunction(()=>document.querySelector('[data-flask="3"] small').textContent==='× 2')
      await g.click('#flaskChoose')
      await g.f.locator('[data-flask="3"].belt').waitFor()
      await g.click('#flaskDrink')
      await g.f.waitForFunction(()=>document.querySelector('[data-flask="3"] small').textContent==='× 1')
      await g.click('#resume')
      await g.f.locator('#tonicMight').waitFor()
      await g.wait(580)
      assert.deepEqual((await h.data()).satchels[2],stock)
      assert.equal(await g.text('#flaskCount'),'1')
      console.log('Host validated guest potion brewing, equip, use and independent stock')
    }
    await h.shot('party-story')
    assert.deepEqual(await g.data(),before)
    console.log('Guest initiation of shared quest and party marker PASS')
  }
  await g.press('p')
  await g.click('#disconnect')
  await g.wait(710)
  assert.ok((await g.f.locator('body').getAttribute('class')).includes('survival'))
  const after=await g.data()
  for(const prop of ['food','hp','survival','wild','mastery'])assert.deepEqual(after[prop],before[prop])
  await h.press('p')
  if(!manual)await h.click('#disconnect')
  else assert.ok(await h.f.locator('#disconnect').isHidden())
  await h.wait(860)
  assert.deepEqual(errors,[])
  console.log('Travel, co-op damage, guest save isolation and leave PASS')
}catch(e){
  for(const [i,x] of pages.entries()){
    try{console.warn(i,await x.f.locator('#connection').textContent(),await x.f.locator('#roomTitle').textContent())
    await x.shot('fail'+i)}catch{}
  }
  throw e
}finally{
  for(const x of pages)try{await x.f.evaluate(()=>document.getElementById('disconnect')?.click())}catch{}
  await fox?.close();await browser.close();srv.close()
}
