import test from 'node:test'
import assert from 'node:assert/strict'
import {Journey,validSave} from './src/journey.js'
import {recipes,BLOCK_COUNT} from './src/blocks.js'
import {SIZE,HEIGHT} from './src/world.js'

const key='aeris:amber-cove:1',layer=SIZE*SIZE
const world=rows=>({edits:new Map(rows)})

test('Legacy builds migrate to v6 without opening or overwriting retired worlds',()=>{
  const legacy={format:key,edits:[[layer,1]],ash:[[layer,2]],wild:[[layer,3]],depths:[[layer,4]],
    survival:true,rift:true,hp:43,food:57,rations:6,inventory:[0,8],kits:[{},{},{}],upgrade:true}
  for(const version of [2,3,4,5]){
    const data={...legacy,version}
    if(version===2)delete data.kits
    assert.ok(validSave(data,key))
    const run=new Journey(data)
    assert.deepEqual([run.mode,run.index,run.mortal],[1,2,true])
    assert.deepEqual(run.maps[run.index],legacy.wild)
    run.capture(world([[layer,0]]))
    run.survival=false
    assert.deepEqual([run.mode,run.index,run.mortal],[0,0,false])
    assert.deepEqual(run.maps[run.index],legacy.edits)
    const disk=JSON.parse(JSON.stringify({format:key,...run.serialize(world([[layer,16]]))}))
    assert.ok(validSave(disk,key))
    assert.equal(disk.version,6)
    for(const field of ['kits','upgrade','adventure','rift'])assert.ok(!(field in disk))
    const restored=new Journey(disk)
    assert.deepEqual(restored.maps,[[[layer,16]],legacy.ash,[[layer,0]],legacy.depths])
    assert.deepEqual([restored.hp,restored.food,restored.rations,restored.inventory[1]],[43,57,6,8])
    const returning=new Journey({...data,adventure:true,survival:false})
    assert.equal(returning.mode,0)
    assert.deepEqual(returning.maps[returning.index],legacy.edits)
  }
})

test('Import validates every map including archives and clamps survival budgets',()=>{
  const run=new Journey({hp:300,food:-42,rations:Infinity,inventory:[0,-3,3700,2.8,NaN]})
  assert.deepEqual([run.hp,run.food,run.rations],[100,0,3])
  assert.deepEqual(run.inventory.slice(0,5),[0,0,999,2,0])
  const legacy={format:key,edits:[[layer,3]]}
  assert.ok(validSave(legacy,key))
  assert.equal(validSave(legacy,'other'),false)
  assert.deepEqual(new Journey(legacy).maps,[legacy.edits,[],[],[]])
  assert.equal(validSave({...legacy,version:2},key),false)
  const data={format:key,...run.serialize(world(legacy.edits))}
  assert.equal(validSave({...data,version:7},key),false)
  assert.equal(validSave({...data,version:5,edits:[[layer,17]]},key),false)
  for(const field of ['edits','ash','wild','depths']){
    for(const row of [[0,1],[layer*HEIGHT,2],[layer,-1],[layer,33],[layer,2.5],null]){
      assert.equal(validSave({...data,[field]:[row]},key),false)
    }
  }
})

test('Creative building leaves survival stock intact. Invalid IDs and full stacks cannot consume items',()=>{
  const run=new Journey()
  run.harvest(5)
  assert.ok(run.spend(7))
  assert.equal(run.inventory[5],0)
  assert.equal(run.recipe('planks'),false)
  run.survival=true
  assert.equal(run.spend(7),false)
  for(const id of [-1,0,33,3.5,'5']){
    run.harvest(id)
    assert.equal(run.spend(id),false)
  }
  assert.deepEqual(run.inventory,Array(33).fill(0))
  run.harvest(5)
  run.inventory[7]=996
  assert.equal(run.recipe('planks'),false)
  assert.equal(run.inventory[5],1)
  assert.ok(run.spend(7))
  assert.ok(run.recipe('planks'))
  run.harvest(7)
  assert.deepEqual([run.inventory[5],run.inventory[7]],[0,999])
  for(const id of [3,11,11])run.harvest(id)
  assert.equal(run.recipe('focus'),false)
  assert.deepEqual([3,7,11].map(id=>run.inventory[id]),[1,999,2])
})

test('Fruit drops replace leaves and food restores hunger without instant healing',()=>{
  const run=new Journey({survival:true,rations:98})
  run.harvest(6,()=>.2)
  assert.equal(run.inventory[6],1)
  assert.equal(run.recipe('meal'),false)
  assert.equal(run.harvest(13,()=>.19),'fruit')
  assert.equal(run.inventory[13],0)
  assert.equal(run.rations,99)
  run.harvest(16,()=>0)
  assert.equal(run.inventory[16],1)
  run.hp=83
  assert.equal(run.eat(),false)
  run.food=40
  assert.ok(run.eat())
  assert.deepEqual([run.rations,run.hp,run.food],[98,83,80])
})

test('Falling, starvation, drowning, healing and respawning only apply in survival',()=>{
  const run=new Journey()
  const p={world:{sea:5.72},y:10,underwater:false,speed:0,impactSpeed:19}
  const tick=n=>{for(let i=0;i<n;i++)run.update(p,.1)}
  tick(10)
  assert.deepEqual([run.hp,run.food],[100,100])
  run.survival=true
  tick(2)
  assert.equal(run.hp,80)
  p.impactSpeed=0
  tick(57)
  assert.equal(run.hp,80)
  tick(4)
  assert.ok(run.hp>80&&run.food<100)
  run.revive()
  run.food=.01
  tick(1)
  assert.equal(run.hp,97)
  run.revive()
  p.y=3;p.underwater=true
  tick(119)
  assert.equal(run.hp,100)
  tick(2)
  assert.equal(run.hp,91)
  p.underwater=false;p.y=10
  tick(30)
  assert.equal(run.air,12)
  run.harvest(7)
  run.hurt(100,'fall')
  assert.equal(run.hp,0)
  run.revive()
  assert.deepEqual([run.hp,run.food,run.immune,run.air,run.inventory[7]],[100,85,0,12,1])
})

test('All new materials can be crafted in survival without partial spending on failure',()=>{
  const run=new Journey({survival:true})
  const available=new Set(Array.from({length:16},(_,i)=>i+1))
  assert.equal(BLOCK_COUNT,32)
  for(const [key,{id,count,cost}] of recipes){
    assert.ok(cost.length>0&&count>=1&&id<=BLOCK_COUNT)
    assert.equal(new Set(cost.map(([input])=>input)).size,cost.length)
    const bag=run.inventory
    bag.fill(0)
    for(const [input,n] of cost){
      assert.ok(available.has(input)&&input!==id&&n>0)
      bag[input]=n
    }
    const last=cost.at(-1)[0]
    bag[last]--
    const short=bag.slice()
    assert.equal(run.recipe(key),false)
    assert.deepEqual(bag,short)
    bag[last]++
    bag[id]=1000-count
    const full=bag.slice()
    assert.equal(run.canCraft(key),false)
    assert.equal(run.recipe(key),false)
    assert.deepEqual(bag,full)
    bag[id]--
    assert.ok(run.recipe(key))
    assert.equal(bag[id],999)
    for(const [input] of cost)assert.equal(bag[input],0)
    assert.ok(run.spend(id))
    assert.equal(bag[id],998)
    available.add(id)
  }
  assert.equal(available.size,BLOCK_COUNT)
})

test('A v5 inventory expands with zero stock and a v6 export keeps both islands and all materials',()=>{
  const inventory=Array.from({length:17},(_,i)=>i*2)
  const run=new Journey({version:5,inventory,survival:true,harbors:[true,false]})
  assert.deepEqual(run.inventory,[...inventory,...Array(16).fill(0)])
  const edits=Array.from({length:16},(_,i)=>[layer+i,17+i])
  for(const [,id] of edits)run.harvest(id)
  run.capture(world(edits))
  run.survival=false
  const disk=JSON.parse(JSON.stringify({format:key,...run.serialize(world(edits.slice().reverse()))}))
  assert.ok(validSave(disk,key))
  const restored=new Journey(disk)
  assert.deepEqual(restored.maps[0],edits.slice().reverse())
  assert.deepEqual(restored.maps[2],edits)
  assert.deepEqual(restored.inventory,[...inventory,...Array(16).fill(1)])
})
