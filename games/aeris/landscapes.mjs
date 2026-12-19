// Render the two mode cards and the site preview directly from the playable world.
import {build} from 'esbuild'
import {chromium} from './browser.mjs'
import {writeFileSync} from 'node:fs'

const source=await build({stdin:{contents:`
  import {World} from './mesh.js'
  import {Renderer} from './renderer.js'
  import {Player} from './player.js'
  import {makeTiles} from './tiles.js'
  const canvas=document.createElement('canvas')
  const world=new World()
  const p=new Player({world,canvas})
  const view=new Renderer(canvas,world,makeTiles().tex,{preset:0,quality:'high'})
  window.capture=(mode)=>{
    p.reset()
    p.camera=mode==='free'?0:1
    if(mode==='free')Object.assign(p,{x:2,y:p.y+6.1,yaw:-.41,pitch:-.41})
    view.setPreset(mode==='free'?1:0)
    view.draw(p,.04,7.3)
    const out=document.createElement('canvas')
    out.width=mode==='site'?960:448
    out.height=mode==='site'?540:252
    const ctx=out.getContext('2d')
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(canvas,0,0,out.width,out.height)
    return out.toDataURL(mode==='site'?'image/jpeg':'image/webp',mode==='site'?.94:.83).split(',')[1]
  }
`,resolveDir:process.cwd()+'/src'},bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:960,height:540}})
  await page.addScriptTag({content:source.outputFiles[0].text})
  for(const mode of ['free','survival','site']){
    const data=await page.evaluate(m=>window.capture(m),mode)
    writeFileSync(mode==='site'?'../../public/art/aeris.jpg':'src/art/'+mode+'.webp',Buffer.from(data,'base64'))
  }
}finally{await browser.close()}
