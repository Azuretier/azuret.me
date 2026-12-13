import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3 as V} from 'three'
import {Journey,validSave} from './src/journey.js'
import {Encounter} from './src/encounter.js'
import {Avatar} from './src/avatar.js'
import {vialGeometry,advanceSip,sipDuration} from './src/vials.js'
import {Equipment} from './src/equipment.js'
import {spells,tomes} from './src/spells.js'
import {tonics} from './src/elixirs.js'
import {relics,gearId} from './src/catalog.js'
import {stats,applyStats,adopt,progress} from './src/sync.js'
import {packMotion} from './src/peer.js'
globalThis.location=new URL('https://aeris.example/')
const {Party}=await import('./src/party.js')

const scene=(data={})=>{
  const world={half:100,height:70,sea:-8,edits:new Map(),get:(x,y,z)=>y<0||world.wall===z?1:0}
  const r=new Journey({survival:true,...data})
  const events=[],fx=[],hits=[]
  const view={actors:new Group(),burst(){},world,camera:new PerspectiveCamera(58,1.5,.03,140)}
  const e=new Encounter(view,{effect:kind=>events.push(kind)},msg=>events.push(msg),()=>events.push('won'))
  e.enter(r)
  const p={x:.5,y:0,z:.5,yaw:0,pitch:0,eyeY:1.6,grounded:true,world,equipment:r.relic,
    speed:0,vy:0,vx:0,vz:0,keys:new Set(),airJump:true,actionTime:0,slashTime:0}
  const set=(job,ore=0)=>{
    r.changeJob(job)
    const id=gearId(job,ore)
    if(!r.owns(id))r.kit.crafted.add(id)
    r.equip(id)
    p.equipment=r.relic
  }
  const foe=(x,z)=>({life:10000,pos:new V(x,1.2,z)})
  e.foes=[foe(.5,-8),foe(.5,-15),foe(5,-10),foe(-4,-12)]
  e.deal=(target,pos,amount,poise,crit)=>hits.push({id:e.foes.indexOf(target),amount,poise,crit})
  e.onFX=(...a)=>fx.push(a)
  const tick=n=>{for(let i=0;i<n;i++)e.hero.tick(p,.08)}
  return {p,r,e,world,events,fx,hits,tick,set}
}

test('Each of 144 weapons uses its own role, material cost, cooldown, and animated contact events',()=>{
  const {p,r,e,fx,hits}=scene({victories:[false,true,false]})
  const avatar=new Avatar(e.view.actors)
  const gear=new Equipment(e.view.actors,e.view.u||{uNight:{value:0},uTime:{value:0},uDusk:{value:0},uRift:{value:0}})
  assert.equal(new Set(tomes.map(s=>s.name)).size,6)
  assert.equal(spells.length,144)
  for(const [id,item] of relics.entries()){
    r.kit.crafted.add(id);r.changeJob(item.job);r.equip(id)
    p.equipment=id;p.role=item.job
    e.hero.reset(p);r.mana=100
    const spell=spells[id]
    hits.length=fx.length=e.fxAnim.events.length=0
    assert.ok(e.hero.act(p,'spell'))
    assert.equal(e.hero.spellCD,spell.cd)
    assert.equal(r.mana,100-spell.cost)
    assert.equal(hits.length,0)
    assert.equal(packMotion(p.motion)[0],7)
    for(let j=1;j<=18;j++){
      const dt=spell.time/18
      if(j===6)assert.ok(e.hero.act(p,'spell'))
      e.hero.tick(p,dt)
      avatar.update(p,dt,3+j*dt,true,false)
      gear.update(p,avatar,true,1.6,dt,3+j*dt,false)
      assert.ok(gear.item.matrix.elements.every(Number.isFinite))
      e.fxAnim.update(dt)
      e.fxAnim.draw()
      assert.ok(e.fxAnim.i<=e.fxAnim.position.count)
      assert.ok(e.fxAnim.position.array.subarray(0,e.fxAnim.i*3).every(Number.isFinite))
    }
    assert.ok(hits.length>0,item.name)
    assert.ok(hits.every(row=>row.amount>0&&Number.isFinite(row.poise)))
    assert.equal(fx.filter(row=>row[0]==='weave').length,1)
    assert.ok(fx.some(row=>row[0]==='magic'&&row[2]===spell.color))
    assert.ok(e.hero.spellCD>0)
    assert.equal(e.hero.act(p,'spell'),false)
  }
})

test('The six spells have different target, protection, and recovery rules',()=>{
  for(let job=0;job<6;job++){
    const {p,r,e,hits,tick,set}=scene()
    set(job)
    r.hp=46
    if(job===0)e.shots.push({pos:new V(1,1,-2)})
    assert.ok(e.hero.act(p,'spell'))
    if(job===0){e.injure(p,9,'test');assert.equal(r.hp,46)}
    tick(18)
    const targets=hits.map(v=>v.id)
    if(job===0){assert.equal(e.shots.length,0);assert.equal(targets.length,8)}
    if(job===1)assert.equal(new Set(targets).size,4)
    if(job===2){assert.deepEqual(targets,[0,0,0,0]);assert.equal(r.hp,56);assert.ok(hits[3].amount>hits[0].amount)}
    if(job===3)assert.deepEqual(targets,[0,1])
    if(job===4){assert.equal(hits.filter(row=>row.id===0).length,2);assert.ok(hits.every(row=>row.poise>row.amount))}
    if(job===5){assert.equal(targets.length,12);assert.equal(new Set(targets).size,4)}
  }
})
test('Cooldown survives swaps, casts need a weapon and charge, and walls stop all spell types',()=>{
  const {p,r,world,e,hits,tick,set}=scene()
  p.equipment=-1
  assert.equal(e.hero.act(p,'spell'),false)
  world.wall=-4
  for(let i=0;i<6;i++){
    e.hero.reset(p);set(i);r.mana=0
    assert.equal(e.hero.act(p,'spell'),false)
    assert.equal(e.hero.spellCD,0)
    r.mana=100
    assert.ok(e.hero.act(p,'spell'))
    tick(16)
    set((i+1)%6)
    assert.equal(e.hero.spellCD,0)
    set(i)
    assert.ok(e.hero.spellCD>0)
    assert.equal(hits.length,0)
  }
})

test('Tonics use personal supplies, shared cooldown, real timers and mode-local persistence',()=>{
  const {p,r,e,world,set,hits,tick}=scene()
  assert.equal(tonics.length,4)
  const sat=r.satchel
  assert.equal(e.drink(p,0),false)
  assert.deepEqual(sat.stock,[3,2,1,1])
  r.hurt(48,'test')
  assert.ok(e.drink(p,0))
  assert.equal(r.hp,94)
  assert.equal(sat.stock[0],2)
  assert.equal(e.drink(p,2),false)
  sat.tick(5)
  r.mana=9
  assert.ok(e.drink(p,1))
  assert.equal(r.mana,64)
  assert.equal(r.resonance,12)
  sat.tick(5)
  assert.ok(e.drink(p,2))
  r.immune=0
  r.hurt(40,'test')
  assert.equal(r.hp,74)
  sat.tick(5)
  assert.ok(sat.brew(2))
  assert.equal(e.drink(p,2),false)
  assert.equal(sat.stock[2],1)
  set(3)
  e.hero.act(p,'spell');tick(16)
  e.hero.reset(p)
  assert.ok(e.drink(p,3))
  e.hero.act(p,'spell');tick(16)
  assert.ok(hits[2].amount>hits[0].amount)
  r.harvest(6)
  assert.equal(sat.dew,4)
  const data=JSON.parse(JSON.stringify(r.serialize(world)))
  const loaded=new Journey(data)
  assert.equal(loaded.satchel.chosen,3)
  assert.deepEqual(loaded.satchel.packet(),sat.packet())
  loaded.adventure=true
  assert.deepEqual(loaded.satchel.stock,[3,2,1,1])
  loaded.adventure=false
  loaded.satchel.tick(16)
  assert.equal(loaded.satchel.power,1)
  assert.equal(loaded.satchel.defense,1)
  loaded.revive()
  assert.equal(loaded.satchel.stock[3],0)
  const legacy={...data,version:3,format:'legacy'}
  delete legacy.satchels
  assert.ok(validSave(legacy,'legacy'))
  assert.equal(new Journey(legacy).satchel.stock[0],3)
  const free=new Journey()
  assert.ok(free.satchel.drink(free,3))
  assert.equal(free.satchel.stock[3],1)
})

test('Guests have private stocks, server-approved drinks and personal spell timers',()=>{
  const host=scene(),guest=scene(),replica=scene()
  const sheet=guest.r,remote={hero:guest.e.hero,ready:true,accept:()=>true,remote:true,x:1,y:0,z:0}
  let ack
  const party=Object.assign(Object.create(Party.prototype),{
    revision:5,actor:new Map([[2,remote]]),ui:{get:()=>({enc:host.e})}
  })
  const receive=(key,i,rev=5)=>party.receiveGuest({id:2,send:data=>{ack=data}},['act',rev,null,key,i])
  receive('drink',15)
  receive('drink','0')
  receive('quick',0,4)
  receive('pulse',0)
  assert.equal(ack,undefined)
  receive('quick',3)
  assert.ok(ack[4])
  receive('drink',3)
  assert.ok(ack[4])
  receive('drink',3)
  assert.equal(ack[4],false)
  assert.equal(sheet.satchel.stock[3],0)
  assert.equal(host.r.satchel.stock[3],1)
  assert.equal(sheet.satchel.flare,12)
  receive('brew',3)
  assert.equal(sheet.satchel.stock[3],1)
  assert.equal(sheet.satchel.dew,3)
  guest.e.hero.charges[1]=3.14
  const data=stats(remote)
  applyStats(replica.p,replica.e.hero,data)
  adopt(replica.r,progress(host.r))
  assert.deepEqual(replica.r.satchel.packet(),sheet.satchel.packet())
  assert.equal(replica.e.hero.charges[1],3.14)
  assert.throws(()=>applyStats(replica.p,replica.e.hero,[...data.slice(0,10),[999],data[11]]))
  assert.throws(()=>applyStats(replica.p,replica.e.hero,[...data.slice(0,11),[0,0,0,-1,0,0]]))
  assert.equal(replica.r.satchel.stock[3],1)
})
test('Malformed old inventory and unavailable brews cannot create negative resources',()=>{
  const r=new Journey({survival:true,satchels:[null,{stock:[-1,27,0,NaN],cool:Infinity,dew:1,chosen:7}]})
  assert.deepEqual(r.satchel.stock,[3,9,0,1])
  assert.equal(r.satchel.cool,0)
  assert.equal(r.satchel.brew(4),false)
  assert.equal(r.satchel.brew(0),false)
  assert.equal(r.satchel.dew,1)
  assert.equal(r.satchel.select(-1),false)
  r.satchel.add(20)
  assert.equal(r.satchel.brew(1),false)
  assert.equal(r.satchel.dew,21)
})

test('Potion models and the off hand enter, tilt and exit in all views, including unarmed use',()=>{
  const {e,p,r}=scene()
  const avatar=new Avatar(e.view.actors)
  const gear=new Equipment(e.view.actors,{uNight:{value:0},uTime:{value:0},uDusk:{value:0},uRift:{value:0}})
  for(let index=0;index<4;index++){
    const g=vialGeometry(index)
    assert.ok(g.index.count>300)
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
    g.dispose()
    p.equipment=index%2===0?-1:r.relic
    p.gait=0;r.hp=36;r.mana=10
    r.satchel.cool=0
    assert.ok(e.drink(p,index))
    advanceSip(p,.46*sipDuration)
    assert.ok(p.sip.tilt>.8)
    for(const show of [true,false,true]){
      avatar.update(p,.016,1.2,show,false)
      gear.update(p,avatar,show,1.7,.016,1.2,false)
      assert.equal(gear.sipping,!show)
      assert.ok(gear.vial.visible)
      gear.vial.updateWorldMatrix(true,false)
      assert.ok(gear.vial.matrixWorld.elements.every(Number.isFinite))
      assert.equal(gear.vial.parent,show?gear.actor:gear.left)
      if(show){
        const lip=new V(-.3,2.3,-7.06).applyMatrix4(avatar.head.matrixWorld)
        const rim=new V(0,10.13*.68,0).applyMatrix4(avatar.palm.matrixWorld)
        assert.ok(lip.distanceTo(rim)<1.2,'contact in model units: '+lip.distanceTo(rim))
      }
    }
    advanceSip(p,.56*sipDuration)
    gear.update(p,avatar,false,1.7,.016,1.2,false)
    assert.equal(p.sip,null)
    assert.equal(gear.vial.visible,false)
    assert.equal(gear.left.visible,false)
  }
})
