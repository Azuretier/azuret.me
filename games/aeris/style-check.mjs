import {chromium} from './browser.mjs'
import {pathToFileURL} from 'node:url'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const flags=process.argv.slice(2)
const has=s=>flags.includes(s)
const url=has('prod')?'https://azuret.me/art/aeris.html':pathToFileURL(process.cwd()+'/dist/AERIS.html').href
const errors=[]
try{
for(const [mode,width,height] of [['wide',1440,900],['phone',390,844],['short',568,280],['tablet',768,1024],['small',320,517],['wide2',1280,720]]){
 if(!has(mode)&&flags.length)continue
 const touch=!mode.startsWith('wide')
 const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
 p.setDefaultTimeout(4800)
 p.on('pageerror',err=>{console.log(err.stack?.slice(0,420));errors.push(err.message)})
 p.on('console',m=>{if(m.type()==='error')console.warn(m.text().slice(0,450))})
 await p.addInitScript(()=>{
   for(const type of ['mousemove','pointermove'])document.addEventListener(type,e=>{if(document.pointerLockElement&&e.isTrusted)e.stopImmediatePropagation()},true)
   localStorage.setItem('aeris:amber-cove:1',JSON.stringify({sound:false,camera:1}))
 })
 const shot=async s=>{await p.waitForTimeout(470);await p.screenshot({path:'ui-'+mode+'-'+s+'.jpg',quality:93})}
 await p.goto(url)
 await p.waitForSelector('#loading',{state:'hidden'})
 await shot('title')
 if(has('menus')){
   await p.click('#journey')
   await shot('journey')
   for(const name of ['settings','items','alchemy','online','blocks','keys']){
     await p.click('[data-tab='+name+']')
     await shot(name)
   }
   await p.click('#resume')
   await shot('world')
   await p.keyboard.press('j')
   await p.click('[data-mode=story]')
   await p.click('#resume')
   await shot('story')
   await p.keyboard.down('g')
   await shot('wheel')
   await p.keyboard.up('g')
 }
 console.log(mode,'done')
 await p.close()
}
}finally{await b.close()}
if(errors.length)throw Error(errors.join(' | '))
