import {chromium} from './browser.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const sizes=[[390,844],[320,517],[320,568],[360,635],[375,667],[393,700],[430,879],[515,703],[568,261],[568,320],[667,316],[667,375],[844,331],[844,390],[910,563],[922,630],[1024,768],[768,1024],[1280,853]]
const errors=[]
try{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>localStorage.setItem('aeris:amber-cove:1',JSON.stringify({adventure:true,sound:false,camera:1,quality:'low'})))
  await p.goto(pathToFileURL(process.cwd()+'/dist/AERIS.html').href)
  await p.waitForSelector('#start')
  await p.tap('#start')
  for(const [adventure,rift] of [[true,false],[true,true],[false,true],[false,false]]){
    for(const [width,height] of sizes){
      await p.setViewportSize({width,height})
      const wrong=await p.evaluate(async ([story,rift])=>{
        await new Promise(requestAnimationFrame)
        document.body.classList.toggle('story',story)
        document.body.classList.toggle('rift',rift)
        const $=s=>document.querySelector(s)
        $('#boss').hidden=!rift
        $('[data-action=eat]').hidden=story
        $('[data-action=fly]').hidden=!story?false:true
        $('#talk').hidden=!story||rift
        $('#questHud').hidden=!story||rift
        const els=[...document.querySelectorAll('#quick,#squad button,#abilities button,#stick,.touchActions button,#blocksMobile,#journey,#online,#boss,.tools button,#badge,#equip,#talk,#bar')]
        const seen=[],out=[]
        for(const el of els){
          const {x,y,right,bottom,width,height}=el.getBoundingClientRect()
          if(!width||!height||getComputedStyle(el).visibility==='hidden')continue
          const name=el.id||el.dataset.move||el.dataset.action||'slot'+el.dataset.role
          if(x<-.5||y<-.5||right>innerWidth+1||bottom>innerHeight+1)out.push([name,'edge'])
          for(const box of seen){
            const dx=Math.min(box.right,right)-Math.max(x,box.x),dy=Math.min(box.bottom,bottom)-Math.max(y,box.y)
            if(dx>1&&dy>1)out.push([name,box.name,Math.round(dx),Math.round(dy)])
          }
          seen.push({x,y,right,bottom,name})
        }
        return out
      },[adventure,rift])
      if(wrong.length)errors.push([width,height,adventure,rift,wrong])
    }
  }
  console.log('Touch bounds checked:',sizes.length*4)
  for(const e of errors)console.log(JSON.stringify(e))
  assert.equal(errors.length,0)
}finally{await browser.close()}
