import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {gzipSync} from 'node:zlib'
import {chromium} from './browser.mjs'
import assert from 'node:assert/strict'
const key='aeris:amber-cove:1'
const b=await chromium.launch({channel:process.argv.includes('--edge')?'msedge':'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
const files=process.argv.filter(v=>/\.html$/.test(v))
if(!files.length)files.push('dist/AERIS.html')
async function exercise(file){
  const size=fs.readFileSync(file)
  const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
  p.setDefaultTimeout(16000)
  p.on('console',m=>{if(m.type()==='error'||/WebGL: INVALID/.test(m.text()))errors.push(m.text().slice(0,320))})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await p.addInitScript(k=>{
    localStorage.setItem(k,JSON.stringify({quality:'auto',sound:false}))
    for(const type of ['pointermove','mousemove'])document.addEventListener(type,e=>{
      if(document.pointerLockElement&&e.isTrusted)e.stopImmediatePropagation()
    },true)
  },key)
  await p.goto(pathToFileURL(process.cwd()+'/'+file).href)
  await p.locator('#loading').waitFor({state:'hidden'})
  console.log(file,size.length,'bytes',gzipSync(size).length,'gzip',Math.round(await p.evaluate(()=>performance.now())),'ms to ready')
  const measure=async label=>{
    const info=await p.evaluate(async()=>{
      const gl=document.querySelector('#game').getContext('webgl2')
      const values=[]
      let before
      for(let i=0;i<=150;i++){
        const now=await new Promise(r=>requestAnimationFrame(r))
        if(i>30)values.push(now-before)
        before=now
      }
      values.sort((a,b)=>a-b)
      return {fps:Math.round(1000*values.length/values.reduce((a,b)=>a+b)),p95:+values[Math.floor(values.length*.95)].toFixed(1),size:gl.drawingBufferWidth+'x'+gl.drawingBufferHeight,error:gl.getError()}
    })
    console.log(label,info)
    assert.ok(info.fps>0)
    assert.equal(info.error,0)
  }
  await p.click('#start')
  await measure('auto')
  await p.keyboard.press('v')
  await measure('third')
  for(const q of ['high','low']){
    await p.keyboard.press('Escape')
    await p.click('#quality [data-value='+q+']')
    await p.click('#resume')
    await measure(q)
  }
  await p.keyboard.press('v')
  await p.keyboard.press('v')
  if(await p.locator('#armory').count()){
    await p.keyboard.press('i')
    await p.click('#armoryGrid button:nth-child(2)')
    await p.click('#wear')
    await p.keyboard.press('t')
    await p.waitForTimeout(420)
    await p.screenshot({path:'night-test.jpg',quality:95})
  }
  await p.keyboard.press('r')
  await p.locator('#boss').waitFor()
  await p.keyboard.press('l')
  await p.mouse.click(640,360,{button:'right'})
  await measure('caldera low')
  const recover=await p.evaluate(async()=>{
    const c=document.querySelector('#game'),gl=c.getContext('webgl2')
    const ext=gl.getExtension('WEBGL_lose_context')
    if(!ext)return false
    return new Promise(resolve=>{
      const timer=setTimeout(()=>resolve(false),6000)
      c.addEventListener('webglcontextrestored',()=>{clearTimeout(timer);resolve(true)},{once:true})
      c.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),110),{once:true})
      ext.loseContext()
    })
  })
  assert.ok(recover)
  await p.locator('#loading').waitFor({state:'hidden'})
  await p.click('#start')
  await p.mouse.click(640,360,{button:'right'})
  await p.waitForTimeout(750)
  await p.keyboard.press('r')
  await p.waitForSelector('body:not(.rift)')
  await p.waitForTimeout(420)
  await measure('after recovery')
  await p.close()
  console.log('Offline, shader compilation, quality switching, context restoration and realm reload PASS')
}
try{
  for(const file of files)await exercise(file)
  assert.deepEqual([...new Set(errors)],[])
}finally{await b.close()}
