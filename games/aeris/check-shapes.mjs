import test from 'node:test'
import assert from 'node:assert/strict'
import {BLOCK_COUNT,blockId,names,recipes,shapeOf} from './src/blocks.js'
import {World} from './src/mesh.js'
import {UPPER,DOUBLE,OPEN,validState,validDoorPairs,planEdit,canMerge,intersectsChanges,boxesFor} from './src/shapes.js'

function apply(world,plan){
  assert.ok(plan)
  for(const change of plan.changes)assert.ok(world.edit(...change))
}

test('Every material has a unique name and survives the world grid and edit journal',()=>{
  assert.equal(BLOCK_COUNT,600)
  assert.equal(new Set(names.slice(1)).size,BLOCK_COUNT)
  assert.equal(new Set([...recipes.values()].map(r=>r.id)).size,recipes.size)
  const world=new World()
  for(let id=1;id<=BLOCK_COUNT;id++){
    const x=id%40-20,z=Math.floor(id/40)
    apply(world,planEdit(world,'place',x,58,z,id,0))
  }
  assert.ok(validDoorPairs(world.edits))
  const restored=new World([...world.edits])
  for(let id=1;id<=BLOCK_COUNT;id++){
    assert.equal(restored.get(id%40-20,58,Math.floor(id/40)),id)
  }
})

test('Placement reserves both door cells, toggles from either side, and drops one item',()=>{
  const w=new World(),y=w.height-2
  const door=(height=y)=>planEdit(w,'place',0,height,0,105,Math.PI/2)
  assert.equal(door(y+1),null)
  w.edit(0,y+1,0,33)
  assert.equal(door(),null)
  assert.equal(w.get(0,y,0),0)
  w.edit(0,y+1,0,0)
  const plan=door()
  assert.equal(plan.spend,105)
  assert.equal(intersectsChanges(w,plan.changes,{x:.1,y:y+1,z:.5}),true)
  assert.equal(intersectsChanges(w,plan.changes,{x:.8,y:y+1,z:.5}),false)
  apply(w,plan)
  const lower=w.get(0,y,0)
  assert.equal(lower,105|1024)
  assert.equal(w.get(0,y+1,0),lower|UPPER)
  assert.ok(validDoorPairs(w.edits))
  for(const at of [y+1,y]){
    const use=planEdit(w,'use',0,at,0,0)
    assert.equal(use.drop+use.spend,0)
    apply(w,use)
    assert.equal(w.get(0,y,0),at===y?lower:lower|OPEN)
    assert.ok(validDoorPairs(w.edits))
  }
  const dig=planEdit(w,'dig',0,y+1,0,0)
  assert.equal(dig.drop,105)
  assert.equal(dig.count,1)
  apply(w,dig)
  assert.equal(w.get(0,y,0)+w.get(0,y+1,0),0)
  w.edit(0,y,0,lower)
  w.edit(0,y+1,0,33)
  assert.equal(planEdit(w,'dig',0,y,0,0),null)
  assert.equal(planEdit(w,'use',0,y,0,0),null)
  assert.equal(validDoorPairs(w.edits),false)
})

test('A matching slab merges from its free face, blocks occupied space, and returns both pieces',()=>{
  const w=new World()
  for(const upper of [true,false]){
    const place=id=>planEdit(w,'place',0,55,0,id,0,upper)
    apply(w,place(41))
    const id=w.get(0,55,0),ny=upper?-1:1
    assert.equal(id,upper?41|UPPER:41)
    assert.ok(canMerge({id,ny},41))
    assert.ok(!canMerge({id,ny:-ny},41))
    assert.ok(!canMerge({id,ny},42))
    assert.equal(place(42),null)
    const merge=place(41)
    assert.equal(merge.spend,41)
    assert.ok(intersectsChanges(w,merge.changes,{x:.5,y:55.5,z:.5}))
    assert.ok(!intersectsChanges(w,merge.changes,{x:.5,y:56,z:.5}))
    apply(w,merge)
    assert.equal(w.get(0,55,0),41|DOUBLE)
    assert.equal(place(41),null)
    const dig=planEdit(w,'dig',0,55,0,0)
    assert.equal(dig.drop,41)
    assert.equal(dig.count,2)
    apply(w,dig)
  }
})

test('Stairs face all four headings, including inverted placement. Invalid flags stay out of saves',()=>{
  const world=new World(),high=[[.5,.25],[.25,.5],[.5,.75],[.75,.5]]
  for(let turn=0;turn<4;turn++){
    for(const upper of [true,false]){
      const plan=planEdit(world,'place',0,60,0,65,turn*Math.PI/2,upper)
      const state=plan.changes[0][3]
      assert.ok(validState(state))
      assert.equal(blockId(state),65)
      assert.equal(shapeOf(state),'stairs')
      const [x,y,z,X,Y,Z]=boxesFor(world,0,60,0,state)[1]
      assert.deepEqual([(x+X)/2,(z+Z)/2],high[turn])
      assert.equal((y+Y)/2,upper?.25:.75)
    }
  }
  for(const bad of [601,1024,1|OPEN,65|OPEN,41|UPPER|DOUBLE,89|UPPER,33|DOUBLE,105|32768,65537]){
    assert.equal(validState(bad),false)
    assert.equal(world.edit(0,60,0,bad),false)
  }
})

test('A new fence cannot extend a neighboring rail through a player',()=>{
  const world=new World()
  world.edit(0,60,0,89)
  const {changes}=planEdit(world,'place',1,60,0,89,0)
  assert.equal(intersectsChanges(world,changes,{x:.94,y:60,z:.5}),true)
  assert.equal(intersectsChanges(world,changes,{x:.94,y:61,z:.5}),false)
  assert.equal(world.get(1,60,0),0)
})

test('Removing the last pane connection checks the space taken by the remaining pane',()=>{
  const world=new World()
  world.edit(0,60,0,129)
  world.edit(0,60,1,129)
  const {changes}=planEdit(world,'dig',0,60,1,0)
  assert.ok(intersectsChanges(world,changes,{x:.1,y:60,z:.45}))
  assert.ok(!intersectsChanges(world,changes,{x:.1,y:60,z:1.4}))
})
