import assert from 'node:assert/strict'
import {chromium} from './browser.mjs'
import {openGame,saveKey} from './sandbox-browser.mjs'

const modes=[['wide',1440,900],['phone',390,844],['short',568,280],['tablet',768,1024],['small',320,517],['wide2',1280,720]]
const has=name=>process.argv.slice(2).includes(name)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  for(const [mode,width,height] of modes){
    if(modes.some(([name])=>has(name))&&!has(mode))continue
    const touch=!mode.startsWith('wide')
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
    page.on('pageerror',err=>errors.push(err.message))
    await page.addInitScript(key=>localStorage.setItem(key,JSON.stringify({sound:false,camera:1,quality:'low'})),saveKey)
    if(has('prod'))await page.goto('https://azuret.me/art/aeris.html')
    else await openGame(page)
    await page.locator('#loading').waitFor({state:'hidden'})
    const shot=async name=>{
      await page.screenshot({path:'ui-'+mode+'-'+name+'.jpg',quality:93,animations:'disabled'})
      const issues=await page.evaluate(()=>{
        const clipped=[]
        for(const el of document.querySelectorAll('#front button,nav button,#menuFoot button,[data-page]')){
          const r=el.getBoundingClientRect()
          if(!r.width)continue
          if(r.top<0||r.left<0||r.bottom>innerHeight+1||r.right>innerWidth+1||el.scrollWidth>el.clientWidth+1)
            clipped.push(el.id||el.dataset.tab||el.dataset.page)
        }
        return clipped
      })
      if(issues.length)errors.push({mode,name,issues})
    }
    await shot('title')
    if(has('menus')){
      await page.click('#journey')
      await shot('journey')
      await page.click('[data-mode=survival]')
      await shot('survival')
      for(const name of ['settings','online','blocks','keys']){
        await page.click('[data-tab='+name+']')
        await shot(name)
      }
      await page.click('#resume')
      await shot('world')
    }
    console.log(mode,'done')
    await page.close()
  }
}finally{await browser.close()}
assert.deepEqual(errors,[])
