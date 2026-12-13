import {chromium} from './browser.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
const p=await b.newPage({viewport:{width:1440,height:900}})
p.on('pageerror',e=>errors.push(e.message))
await p.goto(pathToFileURL(process.cwd()+'/dist/AERIS.html').href)
await p.waitForSelector('#loading',{state:'hidden'})
await p.click('#titleArmory')
await p.addStyleTag({content:'*,*:before,*:after{animation:none!important;transition:none!important}'})
for(const [width,height] of [[1920,1080],[1600,900],[1440,900],[1536,864],[1366,768],[1280,720],[1280,800],[1136,640],[1024,768],[960,540],[768,1024],[390,844],[360,740],[320,568],[812,375],[568,280]]){
  await p.setViewportSize({width,height})
  const data=await p.evaluate(()=>{
    const $=s=>document.querySelector(s)
    const result={}
    for(const button of document.querySelectorAll('[data-tab]')){
      button.click()
      const tab=button.dataset.tab
      const page=$('[data-page='+tab+']')
      page.scrollTop=0
      const overflow=page.scrollHeight-page.clientHeight
      const clip=Array.from(page.querySelectorAll('button:not([hidden]),label,strong')).filter(el=>{
        if(!el.offsetWidth||el.scrollWidth-el.clientWidth<=4||getComputedStyle(el).overflowX!=='hidden')return false
        const range=document.createRange()
        range.selectNodeContents(el)
        return Array.from(range.getClientRects()).some(r=>r.width>el.getBoundingClientRect().width+2)
      }).map(el=>el.id||el.textContent?.slice(0,9)).slice(0,5)
      const rect=page.getBoundingClientRect()
      const below=s=>Math.round($(s).getBoundingClientRect().bottom-rect.bottom)
      if(tab==='items')result[tab]=[overflow,below('#wear'),below('#oreSource'),below('#matGrid'),below('#rankInfo')]
      else if(overflow)result[tab]=overflow
      if(clip.length)(result.clipped??=[]).push(tab+':'+clip.join('/'))
    }
    return result
  })
  console.log(width,height,JSON.stringify(data))
  if(width>=1280&&height>=720&&data.items[1]>1)errors.push('equip outside visible area at '+width+'x'+height)
}
}finally{await b.close()}
assert.deepEqual(errors,[])
