// Recreate the menu art from the actual playable maps. No remote images.
import {stage} from './stage.mjs'
import fs from 'node:fs'
const {page,finish}=await stage({width:900,height:478})
const base=process.argv[2]||'src/art'
fs.mkdirSync(base,{recursive:true})
try{
  for(const mode of ['free','survival','story','caldera']){
    const bytes=await page.evaluate(mode=>{
      const s=window.__rehearsal
      const rift=mode==='caldera'
      s.changeWorld(mode==='survival',rift,s.run,mode==='story')
      const {player:p,view,run}=s
      view.setPreset(mode==='free'?1:mode==='survival'?0:mode==='story'?1:0)
      p.camera=0
      if(mode==='free'){
        Object.assign(p,{x:2,y:p.y+6.1,yaw:-.41,pitch:-.41})
      }else if(mode==='survival'){
        Object.assign(p,{x:.6,y:p.y+1,yaw:.51,pitch:-.14})
      }else if(mode==='story'){
        Object.assign(p,{z:26,y:p.y+1.42,yaw:-.04,pitch:-.045})
      }else Object.assign(p,{yaw:0,pitch:.141})
      p.equipment=-1
      s.encounter.draw(7.3,p)
      for(let i=0;i<4;i++)view.draw(p,.04,7.3)
      const cv=document.createElement('canvas')
      cv.width=rift?508:354;cv.height=rift?270:188
      const ctx=cv.getContext('2d')
      ctx.imageSmoothingQuality='high'
      ctx.drawImage(s.canvas,0,0,cv.width,cv.height)
      return cv.toDataURL('image/webp',.76).split(',')[1]
    },mode)
    const buf=Buffer.from(bytes,'base64')
    fs.writeFileSync(base+'/'+mode+'.webp',buf)
    console.log(mode,buf.length)
  }
}finally{await finish()}
