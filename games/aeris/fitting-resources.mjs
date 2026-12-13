import {stage} from './stage.mjs'
import assert from 'node:assert/strict'

// Exercise the actual Three.js renderer. This harness is omitted from the game.
const test=await stage({width:960,height:580,quality:'auto',edge:process.argv.includes('--edge')})
try{
  const {page}=test
  const data=await page.evaluate(()=>{
    const s=window.__rehearsal
    const renderer=s.view.r,gl=renderer.getContext(),$=q=>document.querySelector(q)
    const sample=()=>[renderer.info.memory.geometries,renderer.info.memory.textures,renderer.info.programs.length]
    const cycles=[]
    const original=s.run.relic
    s.menu('items')
    const garbage=()=>{
      const m=sample()
      if(gl.getError())throw Error('GL error')
      return m
    }
    for(const quality of ['auto','low','high']){
      s.view.setQuality(quality)
      s.advance(.11)
      const before=garbage()
      let peak=0,calls=0
      const resting=[]
      for(let i=0;i<5;i++){
        $('#inspectGear').click()
        $('[data-clip=burst]').click()
        const roles=[...document.querySelectorAll('#outfits button')]
        roles[i].click()
        for(const b of document.querySelectorAll('#fitStones button')){
          b.click()
          s.advance(.094)
          calls=Math.max(calls,renderer.info.render.calls)
          peak=Math.max(peak,sample()[0]-before[0])
        }
        roles[5].click()
        for(let j=0;j<12;j++)s.advance(.062)
        $('#lookBack').click()
        s.advance(.11)
        resting.push(garbage())
        if(s.run.relic!==original)throw Error('gear changed')
      }
      cycles.push({quality,peak,calls,before,resting})
    }
    return cycles
  })
  for(const {quality,peak,calls,before,resting} of data){
    console.log(quality,{peak,calls,before,after:resting.at(-1)})
    for(const entry of resting)assert.deepEqual(entry,before)
    assert.ok(peak<=18)
    assert.ok(calls<=12)
  }
  const recovered=await page.evaluate(async()=>{
    const s=window.__rehearsal
    const c=s.canvas,ext=s.view.r.getContext().getExtension('WEBGL_lose_context')
    document.querySelector('#inspectGear').click()
    document.querySelector('#fitAll').click()
    return new Promise(resolve=>{
      const timer=setTimeout(()=>resolve(false),7000)
      c.addEventListener('webglcontextrestored',()=>{
        clearTimeout(timer)
        s.advance(.11)
        resolve(!document.body.classList.contains('fitting')&&!document.querySelector('#stoneDialog').open)
      },{once:true})
      c.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),140),{once:true})
      ext.loseContext()
    })
  })
  assert.ok(recovered)
  await page.evaluate(()=>{
    const s=window.__rehearsal
    s.menu('items')
    document.querySelector('#inspectGear').click()
    s.advance(.07)
    document.querySelector('#lookBack').click()
    s.begin()
    s.advance(.08)
    if(!s.player.active||s.view.r.getContext().getError())throw Error('Restore failed')
  })
  console.log('Fitting GPU resource and context recovery PASS')
}finally{await test.finish()}
