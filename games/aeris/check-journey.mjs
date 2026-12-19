import test from 'node:test'
import assert from 'node:assert/strict'
import {Journey} from './src/journey.js'
import {HEIGHT,HALF} from './src/world.js'
import {Player} from './src/player.js'
import {cameraPose} from './src/camera.js'

globalThis.window=new EventTarget()
globalThis.document=new EventTarget()
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
const flat=()=>({
  spawn:[.5,10,.5],half:HALF,height:HEIGHT,sea:5.72,
  wall:null,get(x,y,z){return y<10||z===this.wall?1:0}
})
function spawn(t,world=flat(),onAction){
  const p=new Player({world,canvas:new EventTarget(),onAction})
  p.start(false)
  t.after(()=>p.destroy())
  return p
}

test('A real fall damages once on landing and survival cannot start flying',t=>{
  const p=spawn(t)
  const save=new Journey({survival:true})
  p.survival=true
  p.toggleFlight()
  assert.equal(p.flying,false)
  p.y=19
  p.grounded=false
  let impacts=0
  for(let i=0;i<100;i++){
    p.update(.02)
    if(p.impactSpeed>15)impacts++
    save.update(p,.02)
  }
  assert.equal(impacts,1)
  assert.equal(p.y,10)
  assert.ok(save.hp<100&&save.hp>0)
})

test('Camera and block ray share a shoulder offset. Walls shorten both or restore first person',t=>{
  const world=flat()
  const base=world.get.bind(world)
  world.get=(x,y,z)=>z===-3&&x===1&&y===12?7:base(x,y,z)
  const p=spawn(t,world)
  p.pitch=0
  assert.equal(cameraPose(p).show,false)
  p.camera=1
  p.update(.016)
  const behind=cameraPose(p)
  assert.ok(behind.show&&behind.cz>p.z+4)
  near(behind.cx,behind.x)
  near(behind.cy,behind.y)
  assert.deepEqual([p.target.x,p.target.y,p.target.z,p.target.id],[1,12,-3,7])
  world.wall=3
  const close=cameraPose(p)
  assert.ok(close.show&&close.cz<3&&close.cz>p.z+1)
  assert.ok(close.x>p.x&&close.x<behind.x)
  world.wall=1
  const blocked=cameraPose(p)
  assert.equal(blocked.show,false)
  assert.deepEqual([blocked.cx,blocked.cy,blocked.cz],[p.x,p.eyeY,p.z])
  world.wall=null
  p.camera=2
  const face=cameraPose(p)
  near(face.yaw,p.yaw+Math.PI)
  assert.ok(face.show&&face.cz<p.z)
  world.wall=-1
  assert.equal(cameraPose(p).show,false)
})

test('A block between the shoulder and the camera cannot obscure the reticle',t=>{
  const world=flat()
  const base=world.get.bind(world)
  world.get=(x,y,z)=>x===1&&y===12&&z===1?3:base(x,y,z)
  const p=spawn(t,world)
  p.pitch=0
  p.camera=1
  const pose=cameraPose(p)
  // Both tracks from the eye are clear in this case. Sample the third
  // edge of the triangle to ensure the actual sight line is also clear.
  for(let i=0;i<=50;i++){
    const at=(a,b)=>Math.floor(a+(b-a)*i/50)
    const id=world.get(at(pose.cx,pose.x),at(pose.cy,pose.y),at(pose.cz,pose.z))
    assert.equal(id,0,'Reticle occluded between rear camera and interaction ray')
  }
})
