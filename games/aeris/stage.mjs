// Local render harness for deterministic browser tests and gameplay footage.
// The build entry point never imports this file or enables time control.
import {build} from 'esbuild'
import {chromium} from './browser.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
export async function stage({width=960,height=540,scale=1,quality='high',edge=false,save={}}={}){
  const doc=fs.readFileSync('dist/AERIS.html','utf8')
  const main=fs.readFileSync('src/main.js','utf8')
  assert.ok(!doc.includes('__rehearsal'))
  const instrumented="import {gearId} from './catalog.js'\n"+main.replaceAll('requestAnimationFrame(tick)','void 0').replace('  let resizeFrame',`
  const events=[]
  const effect=sound.effect.bind(sound)
  sound.effect=(name,id)=>{events.push([time,name,id]);effect(name,id)}
  window.__rehearsal={
    cfg,player:p(),view,encounter,party,gearId,jobs,select,act,camera,canvas,body,changeWorld,
    talk,travel,menu,cycleJob,refresh,closeMenu,adventure,events,flasks,flask,consume,screen,
    get run(){return run},get world(){return world},get time(){return time},
    begin(){closeMenu();screen.home(false);started=true;player.start(false);body.classList.add('playing');view.hideTarget=true},
    advance(dt){tick(last+dt*1000)},
    wear(job,ore=0){
      run.changeJob(job)
      const id=gearId(job,ore)
      if(!run.owns(id)){run.gather(ore,6);run.forge(id)}
      if(!run.equip(id))throw Error('equipment')
      select(8)
    },
    frame(quality=.97){return canvas.toDataURL('image/jpeg',quality).split(',')[1]}
  }
  function p(){return player}
  let resizeFrame`)
  const compiled=await build({stdin:{contents:instrumented,resolveDir:path.resolve('src')},bundle:true,minify:true,write:false,legalComments:'none',format:'iife',target:['es2020']})
  const result=doc.replace(/<script>[\s\S]*?<\/script>/,()=>'<script>'+compiled.outputFiles[0].text+'</script>')
  const browser=await chromium.launch({channel:edge?'msedge':'chrome',args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:scale})
  const errors=[]
  page.on('pageerror',e=>{console.error(e.stack?.slice(0,600));errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,300));console.warn(m.text().slice(0,300))}})
  try{
    await page.addInitScript(data=>localStorage.setItem('aeris:amber-cove:1',JSON.stringify(data)),{adventure:true,sound:false,camera:1,quality,...save})
    const file=pathToFileURL(path.resolve('dist/AERIS.html')).href
    await page.route('**/AERIS.html',r=>r.fulfill({body:result,contentType:'text/html; charset=utf-8'}))
    await page.goto(file)
    await page.waitForFunction(()=>window.__rehearsal,null,{timeout:6500})
    const info=await page.evaluate(async()=>{
      const s=window.__rehearsal
      s.begin()
      await document.fonts.ready
      const gl=s.view.r.getContext()
      return [gl.drawingBufferWidth,gl.drawingBufferHeight,gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)]
    })
    return {browser,page,info,errors,async finish(){
      await browser.close()
      assert.deepEqual(errors,[])
    }}
  }catch(e){await browser.close();throw e}
}
