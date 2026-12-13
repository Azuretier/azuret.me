import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {stage} from './stage.mjs'
const dir=process.argv[2]||'rehearsal'
fs.mkdirSync(dir,{recursive:true})
const {browser,page,info,finish}=await stage({width:864,height:486})
console.log(info)
try{
  const pictures=[]
  for(let job=0;job<6;job++){
    const r=await page.evaluate(job=>{
      const s=window.__rehearsal,{encounter:e,view:v,player:p,run}=s
      p.reset()
      e.enter(run)
      v.echoes.reset()
      s.wear(job,[0,1,23,15,16,10][job])
      Object.assign(p,{x:.5,z:6.5,y:13,pitch:-.16,yaw:0,grounded:true})
      for(let i=0;i<4;i++)s.advance(1/30)
      run.resonance=100
      if(!s.act('burst'))throw Error('no burst')
      const gl=v.r.getContext()
      let calls=0,triangles=0
      const errors=[],shots=[]
      for(let i=1;i<=25;i++){
        s.advance(1/16)
        if(gl.getError())errors.push(i)
        if([6,12].includes(i))shots.push(s.frame())
        calls=Math.max(calls,v.r.info.render.calls)
        triangles=Math.max(triangles,v.r.info.render.triangles)
        if(!v.camera.matrixWorld.elements.every(Number.isFinite))errors.push('camera')
      }
      return {shots,errors,calls,triangles,done:!p.motion,role:s.jobs[job].name}
    },job)
    assert.deepEqual(r.errors,[])
    assert.ok(r.done)
    console.log(r.role,'draws',r.calls,'triangles',r.triangles)
    for(const [i,data] of r.shots.entries()){
      const bytes=Buffer.from(data,'base64')
      fs.writeFileSync(path.join(dir,'job-'+job+'-'+i+'.jpg'),bytes)
      if(!i)pictures.push(data)
    }
  }
  const sheet=await browser.newPage()
  await sheet.setViewportSize({width:1536,height:576})
  await sheet.setContent('<style>body{margin:0;display:grid;grid-template-columns:repeat(3,1fr)}img{width:512px;height:288px}</style>'+pictures.map(data=>'<img src="data:image/jpeg;base64,'+data+'">').join(''))
  await sheet.screenshot({path:path.join(dir,'actions.jpg'),quality:96})
}finally{await finish()}
