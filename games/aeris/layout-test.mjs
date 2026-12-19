import {chromium} from './browser.mjs'
import {openGame,saveKey} from './sandbox-browser.mjs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const sizes=[[390,844],[320,517],[320,568],[360,635],[375,667],[393,700],[430,879],[515,703],[568,261],[568,320],[667,316],[667,375],[844,331],[844,390],[910,563],[922,630],[1024,768],[768,1024],[1280,853]]
const legacy={version:4,adventure:true,rift:true,food:48,camera:0,quality:'low',sound:false,armed:true,
  edits:[[546104,8]],ash:[[546105,9]],wild:[[546106,7]],depths:[],kits:[{},{},{}],inventory:[0,0,0,0,0,1,2]}
try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:.5})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(({saveKey,legacy})=>{
    localStorage.setItem(saveKey,JSON.stringify(legacy))
    // After boot freeze animation while checking the DOM at different sizes.
    const raf=window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame=cb=>window.freezeFrames?0:raf(cb)
  },{saveKey,legacy})
  await openGame(page)
  await page.locator('#loading').waitFor({state:'hidden'})
  await page.evaluate(()=>window.freezeFrames=true)
  const state=await page.evaluate(key=>{
    const el=s=>document.querySelector(s)
    const click=s=>el(s).click()
    const mode=el('#modeName').textContent
    click('#journey')
    click('[data-mode=survival]')
    click('[data-recipe=planks]')
    click('#eat')
    click('#resume')
    for(const code of ['KeyC','KeyO','KeyI','KeyR','KeyU','KeyL','KeyX','KeyG','Digit9']){
      window.dispatchEvent(new KeyboardEvent('keydown',{code}))
    }
    click('#gear') // Pause flushes any pending inventory changes.
    click('#resume')
    return {mode,backup:JSON.parse(localStorage.getItem(key+':legacy')),save:JSON.parse(localStorage.getItem(key)),
      slots:el('#bar').children.length,active:document.body.matches('.playing.survival')}
  },saveKey)
  assert.equal(state.mode,'クリエイティブ')
  assert.deepEqual(state.backup,legacy)
  assert.equal(state.save.version,5)
  assert.equal(state.save.inventory[7],4)
  assert.equal(state.save.rations,2)
  assert.equal(state.save.food,88)
  assert.equal(state.slots,8)
  assert.ok(state.active)
  assert.deepEqual(state.save.ash,legacy.ash)
  assert.deepEqual(state.save.edits,legacy.edits)
  assert.deepEqual(state.save.wild,legacy.wild)
  assert.equal(await page.locator('#abilities,#boss,#equip,#flasks,#squad,[data-mode=story]').count(),0)
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    const issues=await page.evaluate(()=>{
      const wrong=[]
      const elements=['#bar','#supply','#stick','.touchActions','#blocksMobile','.tools','#paths']
      const rect=s=>document.querySelector(s).getBoundingClientRect()
      for(const [i,s] of elements.entries()){
        const a=rect(s)
        if(!a.width||a.left<0||a.top<0||a.right>innerWidth+.5||a.bottom>innerHeight+.5)wrong.push(s)
        for(const other of elements.slice(i+1)){
          const b=rect(other)
          if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)wrong.push([s,other])
        }
      }
      return wrong
    })
    if(issues.length)errors.push({width,height,issues})
  }
  assert.deepEqual(errors,[])
  console.log('Legacy save migration, two worlds, crafting and',sizes.length,'touch layouts passed')
}finally{await browser.close()}
