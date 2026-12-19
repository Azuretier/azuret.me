import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,MeshBasicMaterial,Triangle,Vector3} from 'three'
import {World} from './src/mesh.js'
import {OPEN,UPPER,DOUBLE} from './src/shapes.js'
import {faceTile,shapeOf,finishOf,names} from './src/blocks.js'

function emptyWorld(){
  const world=new World([],false)
  world.blocks.fill(0)
  world.lights.clear()
  const glass=new MeshBasicMaterial({transparent:true,depthWrite:false})
  world.createMeshes(new Group(),new MeshBasicMaterial(),glass)
  return world
}

// Count true exposed surface, independent of how the mesher splits a rectangle.
function area(world,glass=false){
  let total=0
  const tri=new Triangle()
  for(const mesh of world.chunks){
    const geom=(glass?mesh.glass:mesh)?.geometry
    if(!geom)continue
    const {index,attributes:{position}}=geom
    for(let i=0;i<index.count;i+=3){
      tri.a.fromBufferAttribute(position,index.getX(i))
      tri.b.fromBufferAttribute(position,index.getX(i+1))
      tri.c.fromBufferAttribute(position,index.getX(i+2))
      total+=tri.getArea()
    }
  }
  return total
}

test('Culling across a chunk seam clips only the covered half, including after edits',()=>{
  const world=emptyWorld()
  world.edit(-1,10,2,1)
  world.edit(0,10,2,41)
  assert.equal(area(world),9)
  world.edit(-1,10,2,41)
  assert.equal(area(world),7)
  world.edit(0,10,2,41|UPPER)
  assert.equal(area(world),8)
  world.edit(0,10,2,0)
  assert.equal(area(world),4)
  world.edit(-1,10,2,41|DOUBLE)
  assert.equal(area(world),6)
  world.edit(-1,10,2,65)
  assert.equal(area(world),5.5,'the two halves of a stair have no internal faces')
})

test('Glass batches by chunk, removes shared faces and keeps adjacent opaque surfaces',()=>{
  const world=emptyWorld()
  world.edit(1,10,2,33)
  world.edit(2,10,2,33)
  assert.equal(area(world,true),10)
  assert.equal(area(world),0)
  const batches=world.chunks.filter(chunk=>chunk.glass)
  assert.equal(batches.length,1)
  assert.equal(batches[0].glass.material,world.glassMaterial)
  world.edit(2,10,2,1)
  assert.equal(area(world),6)
  assert.equal(area(world,true),5)
  world.edit(1,10,2,0)
  assert.equal(batches[0].glass,null)
})

test('Packed door states retain both atlas entries and turn the mesh on opening',()=>{
  const world=emptyWorld()
  const panel=flags=>{
    for(const half of [0,1])assert.ok(world.edit(3,10+half,3,105|flags|(half?UPPER:0)))
    return world.chunks.find(m=>m.geometry.index.count).geometry
  }
  const closed=panel(0)
  const tiles=new Set()
  const info=closed.attributes.info
  for(let i=0;i<info.count;i++)tiles.add(info.getX(i))
  assert.ok(tiles.has(faceTile(105,4)))
  assert.ok(tiles.has(faceTile(105|UPPER,4)))
  const opened=panel(OPEN)
  assert.notEqual(closed.boundingBox.max.x-closed.boundingBox.min.x,opened.boundingBox.max.x-opened.boundingBox.min.x)
  assert.equal(world.get(3,11,3),105|OPEN|UPPER)
  assert.equal(world.edit(3,11,3,65536),false)
})

test('Fence rails and glass panes connect and detach across chunk edges',()=>{
  const world=emptyWorld()
  const pane=names.findIndex((_,id)=>id>0&&shapeOf(id)==='pane')
  assert.ok(pane>0)
  for(const id of [89,pane]){
    const glass=id===pane
    world.edit(-1,10,0,id)
    const single=area(world,glass)
    world.edit(0,10,0,id)
    const connected=area(world,glass)
    if(glass)assert.ok(connected<single*2,'no hidden end caps')
    else assert.ok(connected>single*2,'both posts have rails')
    world.edit(0,10,0,0)
    assert.equal(area(world,glass),single)
    world.edit(-1,10,0,0)
  }
})

test('A saved high-ID lamp lights nearby blocks and rejects invalid flags',()=>{
  const world=emptyWorld()
  const lamp=names.findIndex((_,id)=>id>255&&finishOf(id)==='lamp')
  assert.ok(world.edit(2,52,2,lamp))
  const info=world.chunks.find(chunk=>chunk.geometry.index.count).geometry.attributes.info
  assert.equal(info.getX(0),lamp)
  assert.ok(info.getW(0)>=256)
  const index=[...world.edits.keys()][0]
  const saved=new World([[index,lamp],[index,OPEN|lamp]],false)
  assert.equal(saved.get(2,52,2),lamp)
  const here=new Vector3(2.5,52.5,2.5),light=new Vector3()
  saved.lightsNear(here,[light])
  assert.deepEqual(light,here)
  saved.edit(2,52,2,7)
  assert.ok(!saved.lights.has(index))
})
