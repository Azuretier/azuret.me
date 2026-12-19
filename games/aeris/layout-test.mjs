import {chromium} from './browser.mjs'
import {BLOCK_COUNT,names,recipes} from './src/blocks.js'
import {openGame,saveKey} from './sandbox-browser.mjs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const sizes=[[390,844],[320,517],[320,568],[360,635],[375,667],[393,700],[430,879],[515,703],[568,261],[568,320],[667,316],[667,375],[844,331],[844,390],[910,563],[922,630],[1024,768],[768,1024],[1280,853]]
const legacy={version:4,adventure:true,rift:true,food:48,camera:0,quality:'low',sound:false,armed:true,
  edits:[[546104,8]],ash:[[546105,9]],wild:[[546106,7]],depths:[],kits:[{},{},{}],inventory:[0,0,0,1,1,1,2]}
const errors=[]
async function boot(touch){
  const viewport=touch?{width:390,height:844}:{width:1280,height:853}
  const page=await browser.newPage({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:.5})
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(({saveKey,legacy})=>{
    localStorage.setItem(saveKey,JSON.stringify(legacy))
    // After boot freeze animation while checking the DOM at different sizes.
    const raf=window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame=cb=>window.freezeFrames?0:raf(cb)
  },{saveKey,legacy})
  await openGame(page)
  await page.locator('#loading').waitFor({state:'hidden'})
  await page.evaluate(async()=>{window.freezeFrames=true;await document.fonts.ready})
  return page
}

async function checkPalette(page,touch){
  const result=await page.evaluate(touch=>{
    const el=s=>document.querySelector(s)
    el(touch?'#blocksMobile':'#materials').click()
    const panel=el('[data-page=blocks]'),grid=el('#palette')
    for(const a of panel.getAnimations())a.finish()
    const buttons=[...grid.querySelectorAll(':scope > button')]
    const clipped=[]
    for(const button of buttons){
      const label=button.querySelector('span')
      if(!label){clipped.push(button.textContent);continue}
      const range=document.createRange()
      range.selectNodeContents(label)
      const box=button.getBoundingClientRect(),name=range.getBoundingClientRect()
      if(!name.width||name.left<box.left-1||name.right>box.right+1||name.top<box.top-1||name.bottom>box.bottom+1)clipped.push(label.textContent)
    }
    const last=buttons.at(-1)
    // Move down the column using the same handler as the gamepad, even when
    // the following row would be hidden behind the menu footer.
    const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length
    const first=(buttons.length-1)%columns
    buttons[first].focus()
    for(let i=first+columns;i<buttons.length;i+=columns){
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowDown',bubbles:true}))
      if(document.activeElement!==buttons[i])throw Error('Failed to navigate to block '+(i+1))
    }
    const rect=last.getBoundingClientRect(),area=panel.getBoundingClientRect()
    const x=rect.left+rect.width/2,y=rect.top+rect.height/2
    return {ids:buttons.map(b=>+b.dataset.tile),clipped,label:last.querySelector('span').textContent,x,y,
      overflow:Math.max(panel.scrollWidth-panel.clientWidth,grid.scrollWidth-grid.clientWidth),
      accessible:!last.disabled&&rect.left>=area.left&&rect.right<=area.right&&rect.top>=area.top&&rect.bottom<=area.bottom&&last.contains(document.elementFromPoint(x,y))}
  },touch)
  const size=JSON.stringify(page.viewportSize())
  assert.deepEqual(result.ids,Array.from({length:32},(_,i)=>i+1),size)
  assert.ok(result.overflow<=1,'Palette overflow at '+size)
  assert.deepEqual(result.clipped,[],'Clipped names at '+size)
  assert.equal(result.label,'モザイク')
  assert.ok(result.accessible,'Last palette entry unreachable at '+size)
  // The render loop is frozen. Send input directly to the measured position.
  if(touch)await page.touchscreen.tap(result.x,result.y)
  else await page.mouse.click(result.x,result.y)
  assert.ok(await page.evaluate(()=>document.body.matches('.playing')&&document.querySelector('#bar button.selected').dataset.tile==='32'),size)
}

async function checkCatalog(page,touch){
  const queries=[['ガラス',33],['ハーフ',41],['階段',65],['フェンス',89],['ドア',105]]
  const result=await page.evaluate(({touch,queries,count})=>{
    const el=s=>document.querySelector(s)
    const ids=()=>[...document.querySelectorAll('#palette > button')].map(b=>+b.dataset.tile)
    const search=el('#blockSearch')
    const filter=value=>{
      search.value=value
      search.dispatchEvent(new Event('input',{bubbles:true}))
      return ids()
    }
    el(touch?'#blocksMobile':'#materials').click()
    el('#blockPrev').click()
    const last=ids()
    el('#blockNext').click()
    const pages=[]
    for(let i=0;i<count;i+=32){
      if(i)el('#blockNext').click()
      pages.push(ids())
    }
    const categories=document.querySelectorAll('#blockCategories button')
    categories[1].click()
    const category=ids()
    categories[2].click()
    const timberSteps=filter('ひのき')
    categories[0].click()
    const timber=ids()
    const first=filter('')
    const filtered=queries.map(([query])=>filter(query))
    el('#palette [data-tile="105"]').click()
    const door=el('#bar button.selected').dataset.tile
    el(touch?'#blocksMobile':'#materials').click()
    const reopened=ids()
    const reset=filter('')
    el('#palette [data-tile="32"]').click()
    return {last,pages,category,timberSteps,timber,first,filtered,door,reopened,reset}
  },{touch,queries,count:BLOCK_COUNT})
  const all=Array.from({length:BLOCK_COUNT},(_,i)=>i+1)
  const blockPage=id=>all.slice(Math.floor((id-1)/32)*32,Math.ceil(id/32)*32)
  assert.deepEqual(result.last,blockPage(BLOCK_COUNT))
  result.pages.forEach((ids,i)=>assert.deepEqual(ids,blockPage(1+i*32)))
  assert.ok(result.category.length>0&&result.category.length<=32)
  assert.notDeepEqual(result.category,result.first)
  assert.deepEqual(result.timberSteps,[489])
  assert.deepEqual(result.timber,all.filter(n=>names[n].includes('ヒノキ')))
  assert.deepEqual(result.first,blockPage(1))
  queries.forEach(([query,id],i)=>{
    assert.ok(result.filtered[i].includes(id),query)
    assert.deepEqual(result.filtered[i],all.filter(n=>names[n].includes(query)).slice(0,32))
  })
  assert.equal(result.door,'105')
  assert.deepEqual(result.reopened,blockPage(105))
  assert.deepEqual(result.reset,blockPage(1))
}

try{
  const page=await boot(true)
  const state=await page.evaluate(key=>{
    const el=s=>document.querySelector(s)
    const click=s=>el(s).click()
    const mode=el('#modeName').textContent
    click('#journey')
    click('[data-mode=survival]')
    const recipeKeys=()=>[...document.querySelectorAll('[data-recipe]')].map(b=>b.dataset.recipe)
    const initialRecipes=recipeKeys()
    click('[data-recipe=planks]')
    const search=el('#craftSearch')
    search.value='モザイク'
    search.dispatchEvent(new Event('input',{bubbles:true}))
    const filteredRecipes=recipeKeys()
    click('[data-recipe=mosaic]')
    click('#eat')
    click('#resume')
    for(const code of ['KeyC','KeyO','KeyI','KeyR','KeyU','KeyL','KeyX','KeyG','Digit9']){
      window.dispatchEvent(new KeyboardEvent('keydown',{code}))
    }
    click('#gear') // Pause flushes any pending inventory changes.
    click('#resume')
    return {mode,initialRecipes,filteredRecipes,backup:JSON.parse(localStorage.getItem(key+':legacy')),save:JSON.parse(localStorage.getItem(key)),
      slots:el('#bar').children.length,active:document.body.matches('.playing.survival')}
  },saveKey)
  assert.equal(state.mode,'クリエイティブ')
  assert.deepEqual(state.backup,legacy)
  assert.equal(state.save.version,7)
  for(const [key,recipe] of recipes)if(recipe.id<=32)assert.ok(state.initialRecipes.includes(key),key)
  assert.ok(state.filteredRecipes.includes('mosaic')&&!state.filteredRecipes.includes('planks'))
  assert.equal(state.save.inventory[3],0)
  assert.equal(state.save.inventory[4],0)
  assert.equal(state.save.inventory[32],2)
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
    if(width===320&&height===517||height===261)await checkPalette(page,true)
    if(width===320&&height===517)await checkCatalog(page,true)
  }
  const switched=await page.evaluate(key=>{
    const el=s=>document.querySelector(s)
    el('#journey').click()
    el('[data-mode=creative]').click()
    el('[data-mode=survival]').click()
    const saved=JSON.parse(localStorage.getItem(key))
    return [saved.slots[saved.selected],saved.inventory[32],el('#bar button.selected em').textContent]
  },saveKey)
  assert.deepEqual(switched,[32,2,'2'])
  await page.close()
  const desktop=await boot(false)
  await desktop.evaluate(()=>document.querySelector('#start').click())
  await checkPalette(desktop,false)
  await checkCatalog(desktop,false)
  assert.deepEqual(errors,[])
  console.log('Legacy save migration, two worlds, crafting,',BLOCK_COUNT,'blocks, desktop and',sizes.length,'touch layouts passed')
}finally{await browser.close()}
