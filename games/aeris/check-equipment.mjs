import test from 'node:test'
import {createHash} from 'node:crypto'
import {gearId,jobs,ores,roleOf,cost,price} from './src/catalog.js'
import assert from 'node:assert/strict'
import {Group,Vector3 as V} from 'three'
import {Encounter,MAX_HP} from './src/encounter.js'
import {Journey} from './src/journey.js'
import {itemGeometry,cutAngle} from './src/equipment.js'
import {relief,relics,itemPixels} from './src/relics.js'
import {unobstructed} from './src/spirits.js'
import {World} from './src/mesh.js'

function game(rift=false,survival=true){
  const world=new World([],rift)
  const [x,y,z]=world.spawn
  const p={x,y,z,eyeY:y+1.625,pitch:rift?.154:-.155,yaw:0,camera:0,world,equipment:0,speed:0,grounded:true,keys:new Set()}
  const save=new Journey({rift,survival})
  const events=[]
  const view={world,actors:new Group(),burst(){events.push('burst')}}
  const e=new Encounter(view,{effect:v=>events.push(v)},v=>events.push(v),()=>events.push('clear'),()=>events.push('save'))
  e.enter(save)
  function tick(n){
    for(let i=0;i<n;i++){
      save.update(p,.02)
      e.update(p,.02)
    }
  }
  return {world,p,e,save,events,tick}
}
function addCover(w){
  const get=w.get.bind(w)
  w.get=(x,y,z)=>z===26&&y>=11&&y<18&&x>=-3&&x<=2?7:get(x,y,z)
}

test('V2 saves keep edits, grant the two starting items and reward existing clears in their own mode',()=>{
  const data={edits:[[256000,1]],victories:[true,false]}
  const j=new Journey(data)
  assert.deepEqual(j.maps[0],data.edits)
  assert.equal(j.relic,0)
  assert.equal(j.level,1)
  assert.ok(j.equip(2))
  assert.ok(j.award(248))
  assert.equal(j.level,3)
  j.survival=true
  assert.equal(j.equip(2),false)
  assert.equal(j.equip(100),false)
  assert.equal(j.equip(1),false)
  assert.ok(j.changeJob(1));assert.ok(j.equip(1))
  assert.equal(j.xp,0)
  const disk=new Journey(j.serialize({edits:new Map()}))
  assert.equal(disk.relic,1)
  disk.survival=false
  assert.equal(disk.relic,2)
  assert.equal(disk.level,3)
  assert.ok(disk.award(900))
  assert.equal(disk.level,10)
  assert.equal(disk.award(100),false)
  assert.equal(disk.xp,900)
  const dirty=new Journey({mastery:[-1,NaN],relics:[2,3]})
  assert.deepEqual(dirty.mastery,[0,0,0])
  assert.deepEqual(dirty.relics,[0,0,0])
})

test('All reliefs have unique pixels, finite outward-facing triangles and consistent vertex counts',()=>{
  const hashes=new Set()
  for(const [id,meta] of relics.entries()){
    const cells=relief(id)
    assert.ok(cells.length>=(meta.job===2?190:220),meta.id)
    assert.equal(cells.length,new Set(cells.map(v=>v.x+64*v.y)).size)
    const g=itemGeometry(id)
    const {position,normal,tint,facet}=g.attributes
    for(const a of [normal,tint,facet]){
      assert.equal(a.count,position.count)
      assert.ok(a.array.every(Number.isFinite))
    }
    assert.ok(position.array.every(Number.isFinite))
    const idx=g.index.array
    const vertex=i=>new V().fromBufferAttribute(position,i)
    for(let k=0;k<idx.length;k+=3){
      const a=vertex(idx[k]),b=vertex(idx[k+1]),c=vertex(idx[k+2])
      assert.ok(b.sub(a).cross(c.sub(a)).dot(new V().fromBufferAttribute(normal,idx[k]))>0,meta.id)
    }
    hashes.add(createHash('sha256').update(itemPixels(id)).digest('hex'))
    g.dispose()
  }
  assert.equal(hashes.size,144)
  assert.equal(cutAngle(0),0)
  assert.ok(Math.abs(cutAngle(1))<1e-8)
})

test('Three cuts from spawn defeat one spirit, pay XP once and never edit blocks',()=>{
  const {world,save,p,e,events,tick}=game()
  save.mana=10
  const s=e.spirits.list[0]
  tick(120)
  assert.equal(save.hp,100)
  assert.equal(s.anger,0)
  const before=save.mana
  assert.ok(e.attack(p))
  assert.equal(p.motion.step,0)
  assert.equal(s.life,32,'contact is delayed until the windup ends')
  tick(7)
  assert.equal(s.life,20)
  assert.ok(save.mana>=before+11&&save.mana<=100)
  assert.ok(e.attack(p))
  assert.equal(s.life,20,'Cooldown')
  tick(17);e.attack(p);tick(9)
  assert.equal(s.life,7)
  tick(12);e.attack(p);tick(9)
  assert.equal(s.life,0)
  assert.equal(save.xp,34)
  assert.ok(e.labels.some(l=>l.type==='reward'))
  tick(26);e.attack(p)
  assert.ok(events.includes('save'))
  assert.equal(save.kit.bag[1],3)
  assert.equal(save.xp,34)
  assert.equal(world.edits.size,0)
  assert.equal(save.hp,100)
  tick(1320)
  assert.equal(s.life,32)
  p.equipment=-1
  assert.equal(e.attack(p),false)
})

test('Passive builders are safe. Striking a spirit telegraphs a dive. Cover and creative mode prevent damage',()=>{
  for(const mode of ['survival','creative','cover']){
    const {world,p,e,save,tick}=game(false,mode!=='creative')
    const s=e.spirits.list[0]
    tick(240)
    assert.equal(save.hp,100)
    e.attack(p)
    tick(45)
    assert.ok(s.wind>0)
    assert.equal(save.hp,100)
    if(mode==='cover')addCover(world)
    tick(59)
    assert.equal(save.hp,mode==='survival'?93:100,mode)
  }
})

test('A blocked hit cannot cut through walls and a miss will not change the world',()=>{
  const {p,e,tick,world,save}=game()
  const s=e.spirits.list[0]
  p.yaw=Math.PI
  e.attack(p)
  assert.equal(s.life,32)
  tick(25)
  p.yaw=0
  addCover(world)
  assert.equal(unobstructed(world,new V(p.x,p.eyeY,p.z),s.pos),false)
  const edits=world.edits.size
  e.attack(p)
  assert.equal(s.life,32)
  tick(25)
  save.changeJob(1);p.equipment=1
  e.attack(p);tick(7)
  assert.equal(s.life,32)
  assert.equal(e.beams.length,1)
  assert.equal(world.edits.size,edits)
  // A sliver of a single cell is enough to obstruct the spell.
  assert.equal(unobstructed({half:10,height:10,get:(x,y,z)=>+(x===1&&z===0)},new V(0,1,0),new V(2,1,1.998)),false)
})

test('The staff casts on the island. Insufficient mana, recovery, upgrades and critical shots behave consistently',()=>{
  const {e,p,save,tick}=game()
  save.changeJob(1);p.equipment=1
  save.mana=7
  assert.ok(e.attack(p))
  assert.equal(e.beams.length,0)
  assert.equal(save.mana,7)
  tick(10)
  const before=save.mana
  e.attack(p)
  assert.equal(save.mana,before-8)
  tick(7)
  assert.equal(e.spirits.list[0].life,21)
  e.draw(.2)
  assert.equal(e.fx.visible,true)
  assert.equal(e.root.visible,false)
  tick(24);e.draw(.68)
  assert.equal(e.fx.visible,false)
  const caldera=game(true)
  caldera.save.changeJob(1);caldera.p.equipment=1
  caldera.save.upgrade=true
  caldera.e.attack(caldera.p)
  assert.equal(caldera.save.mana,92)
  caldera.tick(7)
  assert.equal(caldera.e.hp,MAX_HP-22)
  assert.equal(caldera.e.labels[0].type,'critical')
})

test('Directional parry clears only incoming objects in the arc. The ember relic reaches further and scales',()=>{
  const {p,e,save,tick,events}=game(true)
  const shot=z=>({pos:new V(p.x,p.eyeY,z),velocity:new V(0,0,1),life:1})
  e.shots=[shot(p.z-3),shot(p.z+2),shot(p.z-6)]
  save.mana=0
  e.attack(p);tick(7)
  assert.ok(events.includes('parry'))
  assert.equal(e.shots.length,2)
  assert.ok(save.mana>=18&&save.mana<23)
  assert.equal(e.hp,MAX_HP)
  const cove=game()
  const s=cove.e.spirits.list[0]
  s.pos.set(cove.p.x,cove.p.eyeY,cove.p.z-4.8)
  cove.e.attack(cove.p)
  assert.equal(s.life,32)
  cove.tick(21)
  cove.save.won=true;cove.save.award(200)
  cove.save.equip(2);cove.p.equipment=2
  s.pos.set(cove.p.x,cove.p.eyeY,cove.p.z-4.8)
  cove.e.attack(cove.p);cove.tick(8)
  assert.equal(s.life,8)
  tick(50)
  assert.equal(save.hp,100)
})

test('Instanced ornaments stay within their allocation. Travel clears all cove combat effects',()=>{
  const {e,p,tick,save}=game()
  for(const s of e.spirits.list)e.spirits.damage(s,5)
  e.attack(p);tick(3)
  e.draw(3)
  for(const b of [e.gate.frame,e.spirits.paint]){
    assert.ok(b.mesh.count>0&&b.mesh.count<=b.mesh.instanceMatrix.count)
    assert.ok(b.mesh.instanceMatrix.array.every(Number.isFinite))
  }
  save.rift=true
  e.enter(save)
  e.draw(4)
  assert.equal(e.spirits.paint.mesh.visible,false)
  assert.equal(e.labels.length,0)
  assert.equal(e.wyrm.root.visible,true)
  assert.equal(e.spirits.list.length,0)
})

test('Six distinct classes, 24 materials, 144 original names, exclusive slots and atomic crafting',()=>{
  assert.deepEqual(new Set(jobs.map(j=>j.id)),new Set(['dagger','sword','spear','wand','hammer','bow']))
  assert.equal(ores.length,24)
  assert.equal(new Set(relics.map(g=>g.name)).size,144)
  const run=new Journey({adventure:true})
  for(const [job,j] of jobs.entries()){
    assert.ok(run.changeJob(job))
    for(const ore of ores){
      const id=gearId(job,ore.id),g=relics[id]
      assert.equal(roleOf(id),job)
      assert.equal(g.name,ore.name+'の'+j.weapon)
      if(ore.id===2){
        assert.equal(run.forge(id),false)
        run.won=true
        assert.ok(run.owns(id))
        run.won=false
        continue
      }
      if(!run.owns(id)){
        assert.equal(run.forge(id),false)
        run.kit.coin=price(ore.id)
        assert.ok(run.trade(ore.id))
        assert.equal(run.kit.coin,0)
        if(cost(ore.id)>1)assert.ok(run.gather(ore.id,cost(ore.id)-1))
        assert.ok(run.forge(id))
        assert.equal(run.kit.bag[ore.id],0)
        assert.equal(run.forge(id),false)
      }
      assert.ok(run.equip(id))
      assert.ok(run.changeJob((job+1)%6))
      assert.equal(run.equip(id),false)
      assert.ok(run.changeJob(job))
      assert.equal(run.relic,id)
    }
  }
  const next=new Journey(JSON.parse(JSON.stringify(run.serialize({}))))
  assert.deepEqual(next.kit.toJSON(),run.kit.toJSON())
  assert.equal(next.kits[0].crafted.size,0)
})
