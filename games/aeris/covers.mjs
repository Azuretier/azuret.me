import {stage} from './stage.mjs'
import fs from 'node:fs'
import path from 'node:path'
const dir=process.argv[2]||'covers'
fs.mkdirSync(dir,{recursive:true})
const {page,finish}=await stage({width:1536,height:864})
try{
  for(const [i,job,ore,yaw,pitch,z,camera] of [
    [0,0,0,-.014,-.092,29.5,1],
    [1,1,1,-.016,-.133,28.67,1],
    [2,3,15,-.035,-.112,28.8,1],
    [3,5,10,-.025,-.096,28.61,1],
    [4,0,2,-.031,-.138,28.87,1],
  ]){
    const raw=await page.evaluate(async args=>{
      const [job,ore,yaw,pitch,z,camera]=args
      const s=window.__rehearsal,{player:p,run}=s
      run.won=ore===2
      p.crowned=run.won
      s.wear(job,ore)
      Object.assign(p,{yaw,pitch,z,camera})
      for(let n=0;n<10;n++)s.advance(.042)
      const full=s.frame(.974)
      const small=document.createElement('canvas')
      small.width=960;small.height=540
      const ctx=small.getContext('2d')
      ctx.imageSmoothingQuality='high'
      ctx.drawImage(s.canvas,0,0,960,540)
      return [full,small.toDataURL('image/jpeg',.939).split(',')[1]]
    },[job,ore,yaw,pitch,z,camera])
    for(const [key,data] of raw.entries())fs.writeFileSync(path.join(dir,'scene-'+i+(key?'-small':'')+'.jpg'),Buffer.from(data,'base64'))
  }
}finally{await finish()}
