import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,MeshBasicMaterial,Vector3} from 'three'
import {World} from './src/mesh.js'
import {Journey} from './src/journey.js'
import {SIZE,HALF,generate} from './src/world.js'
import {paintBlock} from './src/patterns.js'
import {GRASS_SIDE,LOG_END,BLOCK_COUNT,faceTile,colors} from './src/blocks.js'
import {buildHarbor} from './src/harbor.js'

test('Terrain keeps solid grass, trees, lamps and corner shading without crossed plant sprites',()=>{
  const world=new World()
  world.createMeshes(new Group(),new MeshBasicMaterial())
  const tiles=new Set(),shades=new Set()
  for(const {geometry} of world.chunks){
    const {position,info}=geometry.attributes
    assert.ok(position.array.every(Number.isInteger),'all vertices lie on voxel corners')
    for(let i=0;i<info.count;i++){
      tiles.add(info.getX(i))
      shades.add(info.getZ(i))
      if(info.getY(i)>5)assert.fail('unexpected face outside the six cube directions')
    }
  }
  assert.ok([...tiles].every(id=>id>=1&&id<=16||id===GRASS_SIDE||id===LOG_END),'only solid block textures')
  for(const id of [1,GRASS_SIDE,5,LOG_END,6,8])assert.ok(tiles.has(id),'missing tile '+id)
  assert.ok(shades.size>1,'ambient occlusion still shades exposed and sheltered corners')

  // A newly placed block in open air contributes exactly six quads, even when it is a grass block.
  const indices=()=>world.chunks.reduce((n,m)=>n+m.geometry.index.count,0)
  const before=indices(),y=world.height-2
  assert.ok(world.edit(3,y,3,1))
  assert.equal(indices(),before+36)
  assert.ok(world.edit(3,y,3,8))
  const center=new Vector3(3.5,y+.5,3.5),light=new Vector3()
  world.lightsNear(center,[light])
  assert.deepEqual(light,center)
  assert.equal(indices(),before+36)
})

test('Saved builds take priority per island and a remodeled lighthouse survives reload',()=>{
  const lamp=(28*SIZE-16+HALF)*SIZE+2+HALF
  const open=run=>new World(run.maps[run.index],run.harbors[run.mode])
  const run=new Journey({edits:[[lamp,7]],wild:[[lamp+40,9]]})
  const old=open(run)
  assert.equal(old.harbor,null)
  assert.equal(old.get(2,28,-16),7)
  run.capture(old)
  run.survival=true
  const island=open(run)
  assert.equal(island.get(42,28,-16),9)
  assert.equal(island.get(2,28,-16),8)
  assert.ok(island.edit(2,28,-16,0))
  assert.ok(!island.harbor.has(lamp))
  const saved=JSON.parse(JSON.stringify(run.serialize(island)))
  assert.deepEqual(saved.harbors,[false,true])
  assert.equal(saved.wild.length,2,'generated blocks stay out of the save')
  const restored=new Journey(saved)
  assert.deepEqual(open(restored).blocks,island.blocks)
  restored.survival=false
  assert.deepEqual(open(restored).blocks,old.blocks)
})

test('A harbor that would exceed the shared map limit leaves the old island intact',()=>{
  const {blocks}=generate()
  const before=blocks.slice()
  const size=buildHarbor(before.slice()).size
  assert.equal(buildHarbor(blocks,size-1),null)
  assert.deepEqual(blocks,before)
  assert.equal(buildHarbor(blocks,size).size,size)
})

test('Both lookouts are reachable from the landing on foot with one-block jumps',()=>{
  const world=new World()
  const clear=(x,y,z,h)=>Array.from({length:h},(_,i)=>world.get(x,y+1+i,z)).every(id=>!id)
  const todo=[[-13,6,-5]],visited=new Set()
  for(const [x,y,z] of todo){
    visited.add([x,y,z].join())
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      for(const lift of [0,1]){
        const next=[x+dx,y+lift,z+dz]
        if(visited.has(next.join())||!world.get(...next))continue
        if(lift&&!clear(x,y,z,4))continue
        if(!clear(...next,lift?3:2))continue
        visited.add(next.join())
        todo.push(next)
      }
    }
  }
  assert.ok(visited.has('3,25,-13'),'lighthouse gallery')
  assert.ok(visited.has('-20,22,-19'),'west lookout')
})

test('Additional block IDs round-trip, with grass, log ends and shelf boards mapped to separate faces',()=>{
  const world=new World()
  const y=world.height-1
  for(let id=17;id<=BLOCK_COUNT;id++)assert.ok(world.edit(id,y,0,id))
  for(const id of [GRASS_SIDE,LOG_END,33.5,-1])assert.equal(world.edit(32,y,0,id),false)
  const restored=new World([...world.edits])
  for(let id=17;id<=BLOCK_COUNT;id++){
    assert.equal(restored.get(id,y,0),id)
    assert.equal(faceTile(id,2),id)
    assert.equal(faceTile(id,0),id===28?7:id)
  }
  assert.equal(faceTile(1,2),GRASS_SIDE)
  assert.equal(faceTile(5,0),LOG_END)
  assert.ok(GRASS_SIDE>BLOCK_COUNT&&LOG_END>BLOCK_COUNT)
})

test('The sixteen building patterns fill their tiles and have distinct detailing without noise',()=>{
  const patterns=new Set()
  for(let id=17;id<=BLOCK_COUNT;id++){
    const pixels=new Map()
    paintBlock(id,colors[id],(x,y,color,brightness)=>{
      assert.ok(x>=0&&x<16&&y>=0&&y<16)
      assert.match(color,/^[0-9a-f]{6}$/)
      assert.ok(Number.isFinite(brightness))
      pixels.set(y*16+x,color+':'+brightness)
    },()=>.5)
    assert.equal(pixels.size,256)
    assert.ok(new Set(pixels.values()).size>=3,'unique shading on '+id)
    patterns.add([...pixels.values()].join(','))
  }
  assert.equal(patterns.size,16)
})
