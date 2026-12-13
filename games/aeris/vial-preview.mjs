import {stage} from './stage.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const {page,finish}=await stage({width:960,height:540,save:{adventure:false,camera:0}})
try{
  for(const [kind,camera] of [[0,0],[1,1],[2,2],[3,0]]){
    const result=await page.evaluate(([kind,camera])=>{
      const s=window.__rehearsal
      s.view.hideTarget=false
      s.camera(camera)
      const bag=s.run.satchel
      bag.cool=0;s.run.resonance=0
      s.run.survival=true;s.run.hp=30
      if(kind===3)s.select(3)
      s.consume('drink',kind)
      for(let n=0;n<19;n++)s.advance(.02)
      const model=s.view.equipment.vial
      const v=s.view.r.getContext()
      const state={bytes:s.frame(),faces:model?.geometry.index.count/3,visible:model?.visible,error:v.getError()}
      for(let n=0;n<28;n++)s.advance(.02)
      state.hidden=!model?.visible
      return state
    },[kind,camera])
    fs.writeFileSync('sip-'+kind+'.jpg',Buffer.from(result.bytes,'base64'))
    assert.ok(result.visible&&result.hidden&&result.faces>100)
    assert.equal(result.error,0)
    console.log('Potion',kind,'view',camera,'triangles',result.faces,'PASS')
  }
}finally{await finish()}
