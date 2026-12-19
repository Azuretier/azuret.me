import assert from 'node:assert/strict'
import test from 'node:test'
import {Player,trace} from './src/player.js'
import {cameraPose} from './src/camera.js'
import {OPEN,UPPER} from './src/shapes.js'

globalThis.window=new EventTarget()
globalThis.document=new EventTarget()

function scene(t){
  const blocks=new Map()
  const world={
    spawn:[.5,10,.5],half:16,height:24,sea:2,
    get(x,y,z){return y<10?1:blocks.get([x,y,z].join(','))||0},
    set(x,y,z,id){blocks.set([x,y,z].join(','),id)}
  }
  const actions=[],picks=[]
  const p=new Player({canvas:new EventTarget(),world,
    onAction:(...args)=>actions.push(args),onPick:id=>picks.push(id)})
  p.start(false)
  t.after(()=>p.destroy())
  const walk=n=>{
    p.setKey('KeyW',true)
    for(let i=0;i<n;i++)p.update(1/60)
  }
  return {world,p,actions,picks,walk}
}

test('Reticle passes over lower slabs and returns the packed state and actual surface height',t=>{
  const {world}=scene(t)
  world.set(0,10,-1,41)
  world.set(0,10,-2,33)
  const hit=trace(world,.5,10.75,.5,0,0,-1,2)
  assert.deepEqual(hit,{x:0,y:10,z:-2,nx:0,ny:0,nz:1,id:33})
  assert.equal(hit.fy,.75)
  const top=trace(world,.5,10.75,-.5,0,-1,0,.25)
  assert.equal(top.fy,.5)
  assert.equal(top.ny,1)
  world.set(0,10,-1,41|UPPER)
  const bottom=trace(world,.5,10.25,-.5,0,2,0,1)
  assert.equal(bottom.id,41|UPPER)
  assert.equal(bottom.ny,-1)
  assert.equal(bottom.fy,.5)
  assert.equal(trace(world,.5,10.25,-.5,0,2,0,.12),null)
})

test('The top step has its own riser normal, and the fence post leaves space beside it',t=>{
  const {world}=scene(t)
  world.set(0,10,0,65)
  const hit=trace(world,.5,10.75,.9,0,0,-.5,1)
  assert.equal(hit.id,65)
  assert.equal(hit.nz,1)
  assert.equal(trace(world,.5,10.75,.9,0,0,-.3,1),null)
  world.set(0,10,0,89)
  assert.equal(trace(world,.01,10.72,1.1,0,0,-1,1.2),null)
  assert.equal(trace(world,.5,10.72,1.1,0,0,-1,1.2).id,89)
})

test('Walk up two half-steps but stop at a full block or low ceiling',t=>{
  for(const [id,ceiling,canClimb] of [[41,false,true],[65,false,true],[33,false,false],[41,true,false]]){
    const {world,p,walk}=scene(t)
    for(let z=-1;z>=-3;z--){
      world.set(0,10,z,id)
      if(ceiling)world.set(0,12,z,1)
    }
    walk(22)
    if(canClimb){
      assert.ok(p.z<-.6)
      assert.equal(p.y,id===41?10.5:11)
    }else{
      assert.equal(p.z,.304)
      assert.equal(p.y,10)
    }
    assert.ok(!p._solid(p.x,p.y,p.z))
    assert.ok(p.grounded)
  }
})

test('Long frames land on a half slab and an upper slab leaves headroom beneath it',t=>{
  const {world,p}=scene(t)
  world.set(0,10,0,41)
  p.y=15
  p.grounded=false
  p.vy=-30
  p.update(.2)
  assert.equal(p.y,10.5)
  assert.ok(p.grounded&&p.impactSpeed>=30)
  world.set(0,12,0,41|UPPER)
  p.setKey('Space',true)
  let highest=p.y
  for(let i=0;i<10;i++){
    p.update(1/90)
    highest=Math.max(highest,p.y)
    assert.ok(!p._solid(p.x,p.y,p.z))
  }
  assert.equal(highest,10.7)
})

test('Closed doors stop the camera and body at the panel, open doors let both through',t=>{
  const {world,p,walk}=scene(t)
  p.camera=2
  p.pitch=0
  for(let y=10;y<=11;y++)world.set(0,y,-1,105|(y===11?UPPER:0))
  const closed=cameraPose(p)
  assert.ok(closed.cz>-1)
  walk(24)
  assert.ok(p.z<-.1&&p.z>-1)
  assert.ok(p.wall)
  for(let y=10;y<=11;y++)world.set(0,y,-1,105|OPEN|(y===11?UPPER:0))
  assert.ok(cameraPose(p).cz<-2)
  walk(24)
  assert.ok(p.z<-1.5)
})

test('Use a door once per press, pick the base ID and pass the actual hit to placement',t=>{
  const {world,p,actions,picks}=scene(t)
  world.set(0,11,-1,105|UPPER)
  p.pitch=0
  assert.ok(p.interact('pick'))
  assert.deepEqual(picks,[105])
  p.hold={action:'place',delay:0}
  p.update(.1)
  p.update(.2)
  assert.equal(actions.length,1)
  assert.deepEqual(actions[0].slice(0,5),['use',0,11,-1,105|UPPER])
  world.set(0,11,-1,0)
  world.set(0,10,-1,41)
  p.pitch=-Math.PI/4
  p.canMerge=hit=>hit.ny===1
  assert.ok(p.interact('place'))
  assert.deepEqual(actions[1].slice(0,5),['place',0,10,-1,41])
  assert.equal(actions[1][5].fy,.5)
  p.canMerge=()=>false
  assert.ok(p.interact('place'))
  assert.deepEqual(actions[2].slice(0,5),['place',0,11,-1,41])
})

test('A gate rail and a low trapdoor can be toggled without placing an adjacent block',t=>{
  const {world,p,actions}=scene(t)
  for(const [id,pitch] of [[113,.15],[121,-.44]]){
    world.set(0,11,-1,id)
    p.pitch=pitch
    assert.ok(p.interact('place'))
    assert.deepEqual(actions.at(-1).slice(0,5),['use',0,11,-1,id])
  }
})
