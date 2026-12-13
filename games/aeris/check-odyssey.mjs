import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3 as V,PerspectiveCamera} from 'three'
import {Journey,validSave} from './src/journey.js'
import {jobs,ores,relics,gearId} from './src/catalog.js'
import {Encounter} from './src/encounter.js'
import {Player} from './src/player.js'
import {World} from './src/mesh.js'
import {Avatar} from './src/avatar.js'
import {Equipment} from './src/equipment.js'
import {altars} from './src/ruins.js'
import {syncArena,arena,progress,adopt,mapChunk} from './src/sync.js'
import {Peer,validPose} from './src/peer.js'
import {windup,insideMark} from './src/patterns.js'
import {tension,flex} from './src/grip.js'
import {finales} from './src/hero.js'
import {inPress,windTime,dodgeTime,recovery} from './src/wingpress.js'
import {Wyrm} from './src/wyrm.js'
import {beginTrial,finishTrial,trialOpen,clock} from './src/trials.js'

globalThis.window=new EventTarget()
globalThis.document=new EventTarget()
const dt=1/60
test('Host derives guest fall damage from descent and skips transfers, swimming and plunge landings',t=>{
  const {view,e,r}=scene(t,{survival:true})
  const guest=Object.assign(Object.create(Peer.prototype),{view,enc:e,dest:new V(),visual:{},sessions:[],remote:true,keys:new Set()})
  guest.init(r,true)
  const run=guest.hero.run
  const step=(y,flag=0,snap=false)=>{
    assert.ok(guest.accept([.5,y,27.5,0,0,0,flag,0],null,null,snap))
    run.update(guest,dt)
    guest.impactSpeed=0
  }
  step(22,1,true);step(20);step(16);step(13,1)
  assert.ok(run.hp<75)
  assert.equal(run.reason,'高い場所から落ちた')
  run.revive()
  step(21,1,true);step(17);step(13,1,true)
  step(21,1,true);step(17)
  guest.motion={type:'plunge'}
  step(13,1)
  guest.motion=null
  step(21,1,true);step(17);step(16)
  assert.ok(guest.hero.dodge(guest))
  step(13,1)
  guest.landing(4,true,false)
  assert.equal(guest.impactSpeed,0)
  assert.equal(run.hp,100)
})
test('Aster wing seams stay closed and all joints clear the caldera on landing',()=>{
  const model=new Wyrm(new Group())
  const {position,joint}=model.root.geometry.attributes
  const a=new V(),b=new V()
  let bottom=Infinity
  for(let i=0;i<=120;i++){
    const t=i/30
    const y=i<24?11.78+4*(1-i/24):11.78
    model.update(0,y,0,.72,t,0,0,2,0,Math.max(0,3.25-t),10)
    for(const side of [1,-1]){
      const bone=side>0?4:6
      for(const [h,z] of [[2.75,-1.32],[-1.18,3.4]]){
        a.set(4.47*side,h,z);b.copy(a)
        a.applyMatrix4(model.pose[bone]);b.applyMatrix4(model.pose[bone+1])
        assert.ok(a.distanceTo(b)<1e-6)
      }
    }
    for(let j=0;j<position.count;j++){
      a.fromBufferAttribute(position,j).applyMatrix4(model.pose[joint.getX(j)])
      bottom=Math.min(bottom,y+a.y)
    }
  }
  assert.ok(bottom>=10,'low point '+bottom)
})
function scene(t,data={adventure:true}){
  const r=new Journey(data),w=new World([],r.rift,r.adventure)
  const view={world:w,actors:new Group(),u:{},camera:new PerspectiveCamera(67,16/9,.05,160),burst(){}}
  const messages=[]
  const e=new Encounter(view,{effect:x=>messages.push(x)},msg=>messages.push(msg),()=>messages.push('won'))
  e.enter(r)
  const p=new Player({world:w,canvas:new EventTarget()})
  p.survival=r.mortal;p.equipment=r.relic;p.start(false)
  p.onLeap=()=>e.hero.leap(p)
  p.onCombat=action=>e.hero.act(p,action)
  t.after(()=>p.destroy())
  const tick=(steps=1)=>{
    for(let i=0;i<steps;i++){
      p.update(dt);r.update(p,dt);e.update(p,dt)
      assert.ok([p.x,p.y,p.z,p.vy,p.speed,r.hp,r.mana,r.resonance].every(Number.isFinite))
    }
  }
  const go=(x,z)=>{
    let frames=0
    p.setKey('KeyW',true)
    while(Math.hypot(p.x-x,p.z-z)>.31&&frames++<720){
      p.yaw=Math.atan2(p.x-x,p.z-z)
      tick()
    }
    p.setKey('KeyW',false);tick(12)
    assert.ok(Math.hypot(p.x-x,p.z-z)<.5,'blocked on route to '+[x,z]+' at '+[p.x,p.y,p.z])
  }
  const job=(j,material=0)=>{
    r.changeJob(j)
    if(material){
      r.gather(material,6);r.forge(gearId(j,material));r.equip(gearId(j,material))
    }
    p.equipment=r.relic;tick(2)
  }
  return {p,r,e,w,tick,go,job,messages,view}
}

test('Full story on foot, all three seals, stagger, open gate, Aster, delivery, and round-trip save',t=>{
  const {p,r,e,w,tick,go,job}=scene(t)
  assert.equal(r.canTravel(),false)
  assert.equal(e.gate.root.visible,false)
  assert.equal(w.edit(0,12,8,3),false)
  assert.equal(w.edits.size,0)
  assert.ok(e.area.activate(p));assert.equal(r.quest,1)
  assert.equal(r.kit.bag[6],2)
  assert.ok(r.forge(gearId(0,6)));assert.ok(r.equip(gearId(0,6)));p.equipment=r.relic
  go(.5,6.5)
  assert.ok(r.kit.bag.some(n=>n>0))
  const duel=(index)=>{
    const s=e.area.list[index]
    assert.ok(s.life>0)
    p.yaw=Math.atan2(p.x-s.pos.x,p.z-s.pos.z)
    p.pitch=0
    e.hero.lock=null;e.hero.setLock(p)
    assert.equal(e.hero.lock,s)
    let n=0
    while(s.life&&n++<840){
      if(n%9===1){
        if(e.hero.skillCD===0)e.hero.act(p,'skill')
        else p.interact('dig')
      }
      tick()
    }
    assert.equal(s.life,0,s.name+' did not fall')
    assert.ok(r.hp>0)
    tick(35)
  }
  for(let i=0;i<3;i++){
    const [x,z]=altars[i]
    go(.5+x*.73,i===2?-8.5:6.5)
    duel(i)
    go(x+.5,z+.5)
    assert.equal(r.beacons,(1<<(i+1))-1)
    if(i!==2)go(.5,6.5)
  }
  assert.equal(r.quest,2)
  assert.equal(r.canTravel(),false)
  assert.equal(e.area.list[3].life,210)
  job(4,21)
  go(.5,-32.5)
  duel(3)
  assert.equal(r.quest,3);assert.ok(r.canTravel())
  go(.5,-42.42)
  assert.ok(e.gate.inside(p))
  const file=r.serialize(w)
  assert.ok(validSave({format:'v',...file},'v'))
  const rift=scene(t,{...file,rift:true})
  rift.job(5,22)
  const archer=rift.e.hero
  archer.setLock(rift.p)
  assert.equal(archer.lock,rift.e.dragon)
  for(let step=0;rift.e.hp&&step<1080;step++){
    if(step%10===1)archer.act(rift.p,rift.r.resonance>=100?'burst':'attack')
    rift.tick()
  }
  assert.equal(rift.r.won,true)
  assert.equal(rift.r.quest,4)
  assert.ok(rift.r.hp>0)
  const back=scene(t,{...rift.r.serialize(rift.w),rift:false})
  assert.ok(back.e.area.activate(back.p))
  assert.equal(back.r.quest,5)
  assert.ok(back.r.kit.coin>=200)
  for(const [j] of jobs.entries())assert.ok(back.r.owns(gearId(j,2)))
  assert.equal(back.r.kits[1].coin,0)
  assert.equal(back.r.kits[0].quest,0)
})
test('A dodge on a warning frame grants immunity, time dilation and a follow-up counter',t=>{
  const {p,e,r,tick}=scene(t)
  e.area.activate(p)
  const s=e.area.list[0]
  p.x=s.home.x+2;p.z=s.home.z
  p.yaw=Math.PI/2
  tick(3)
  s.wind=.18;s.cast=.88;s.radius=4.8;s.aim.set(p.x,p.y,p.z)
  p.keys.add('KeyD')
  assert.ok(e.hero.act(p,'dodge'))
  assert.ok(e.hero.perfect>1);assert.ok(e.slow>0)
  assert.equal(e.hero.act(p,'dodge'),false,'no immediate recast')
  tick(14)
  assert.equal(r.hp,100)
  e.attack(p);assert.equal(p.motion.type,'counter')
  tick(24)
  assert.ok(s.life<s.max);assert.ok(r.resonance>25)
  assert.equal(r.hp,100)
})
test('Dashes stop at voxels and free air jumps cannot chain; plunges land without fall damage',t=>{
  const {p,e,r,w,tick}=scene(t)
  const get=w.get.bind(w)
  w.get=(x,y,z)=>z===27&&y>12&&y<19?11:get(x,y,z)
  p.keys.add('KeyW')
  assert.ok(e.hero.act(p,'dodge'))
  tick(32);assert.ok(p.z>=28.304-1e-5)
  p.keys.clear();w.get=get
  p.setKey('Space',true);tick(4);p.setKey('Space',false)
  tick(10)
  p.setKey('Space',true);tick();p.setKey('Space',false)
  assert.equal(p.airJump,false)
  const vy=p.vy
  tick(4)
  p.setKey('Space',true);tick();p.setKey('Space',false)
  assert.ok(p.vy<vy-1)
  e.attack(p);assert.equal(p.motion.type,'plunge')
  tick(42)
  assert.ok(p.grounded)
  assert.equal(r.hp,100)
  assert.ok(p.airJump)
})
test('Animation, geometry cache and skill costs remain stable for every role',t=>{
  const {p,e,r,tick,view,job}=scene(t)
  const avatar=new Avatar(view.actors),gear=new Equipment(view.actors,{uTime:{value:0},uNight:{value:0},uRift:{value:0},uDusk:{value:0}})
  const poses=new Set()
  for(let j=0;j<6;j++){
    job(j);e.hero.reset(p);p.reset();p.equipment=r.relic
    r.mana=100
    e.hero.act(p,'skill')
    assert.equal(r.mana,100-jobs[j].cost)
    assert.ok(e.hero.skillCD>0)
    for(let i=0;i<78;i++){
      tick()
      avatar.update(p,dt,i*dt,true,false)
      gear.update(p,avatar,true,1.5,dt,i*dt)
      assert.ok(gear.item.matrixWorld.elements.every(Number.isFinite))
      if(i===11)poses.add(gear.item.matrixWorld.elements.map(x=>x.toFixed(3)).join())
    }
    r.resonance=100
    e.hero.act(p,'burst');assert.equal(p.motion.type,'burst');assert.equal(r.resonance,0)
    tick(94)
    assert.equal(p.motion,null)
    assert.ok(avatar.mesh.instanceMatrix.array.every(Number.isFinite))
    for(const mat of ores){
      p.equipment=gearId(j,mat.id)
      gear.update(p,avatar,false,.54,dt,1)
      assert.ok(gear.cache.filter(Boolean).length<=6)
    }
  }
  assert.equal(poses.size,6)
  assert.equal(relics.length,144)
})
test('Replicated maps reject invalid IDs, out-of-bounds coordinates and invalid snapshots',t=>{
  const h=scene(t),g=scene(t)
  h.e.area.activate(h.p);h.tick(5)
  adopt(g.r,progress(h.r))
  syncArena(g.e,arena(h.e))
  assert.equal(g.r.quest,1)
  assert.equal(g.e.area.list[1].life,h.e.area.list[1].life)
  assert.equal(validPose([0,13,12,0,0,50,1,144]),false)
  assert.equal(validPose([110,13,12,0,0,3,0,1]),false)
  for(const row of [[-1],[0],[2**32],[208**2*32+17],['abc'],Array(721).fill(2**24)])assert.throws(()=>mapChunk(row))
  assert.throws(()=>syncArena(g.e,{...arena(h.e),z:Array(500)}))
  assert.throws(()=>adopt(g.r,{...progress(h.r),mode:1}))
})
test('Warning shapes and safe spaces agree across host and replica, even during jumps',t=>{
  const h=scene(t),g=scene(t)
  h.e.area.activate(h.p)
  h.tick(2)
  for(let i=0;i<3;i++){
    const s=h.e.area.list[i],other=g.e.area.list[i]
    const {x,z}=s.pos
    s.yaw=0
    windup(s,{x,y:13.1,z:z+4},4,h.w)
    assert.equal(s.pattern,i)
    syncArena(g.e,arena(h.e))
    for(const area of [s,other]){
      const y=area.aim.y
      assert.equal(insideMark(area,{x,y,z:z+4}),true)
      assert.equal(insideMark(area,{x,y:y+3,z:z+4}),false)
      assert.equal(insideMark(area,{x:x+8,y,z:z+4}),false)
      assert.equal(insideMark(area,{x,y,z:z+.25}),i===1)
    }
  }
  h.e.area.art.draw(h.e.area,9,h.p)
  const mesh=h.e.area.art.b.mesh
  assert.ok(mesh.count<mesh.instanceMatrix.count)
  assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
})
test('Foot planting follows forward, backward, side and diagonal travel at walk and sprint speeds',()=>{
  const v=new V()
  for(const [vx,vz] of [[0,-1],[0,-5],[0,-8],[0,5],[5,0],[-5,0],[3.54,-3.54]]){
    const a=new Avatar(new Group())
    const p={x:0,y:0,z:0,pitch:0,yaw:0,vx,vz,speed:Math.hypot(vx,vz),grounded:true,
      flying:false,world:{sea:0,get:()=>0},equipment:0}
    const lock=[null,null]
    let plants=0
    for(let i=0;i<100;i++){
      p.x+=vx*dt;p.z+=vz*dt
      a.update(p,dt,i*dt,true,false)
      for(const [index,leg] of a.limbs.entries()){
        v.set(0,-2.26,0).applyMatrix4(leg.ankle.matrixWorld).multiplyScalar(1/32)
        v.x+=p.x;v.z+=p.z
        assert.ok(v.y>-.001)
        if(!leg.planted){lock[index]=null;continue}
        if(!lock[index]){lock[index]=v.clone();plants++}
        assert.ok(Math.abs(v.y)<.001)
        assert.ok(v.distanceTo(lock[index])<.008)
      }
    }
    assert.ok(plants>2)
  }
})
test('Bow morph and hand positions remain synchronized during every contact',t=>{
  const {job,p,e,r,tick,view}=scene(t)
  const avatar=new Avatar(view.actors)
  job(5,10);r.resonance=100
  assert.ok(e.hero.act(p,'burst'))
  assert.equal(p.motion.frames,finales[5])
  assert.equal(flex(-12,0),12)
  assert.equal(flex(0,0),0)
  let checked=0
  for(let i=0;i<78;i++){
    tick()
    const pull=tension(p.motion)
    assert.ok(pull>=0&&pull<=1)
    avatar.update(p,dt,i*dt,true,false)
    if(pull>.68&&p.motion.t>.15&&p.motion.t<.75){
      const contact=new V(-.84*(12+pull*12),0,0).applyMatrix4(avatar.grip.matrixWorld)
      const hand=new V(0,-7.36,0).applyMatrix4(avatar.limbs[0].elbow.matrixWorld)
      assert.ok(hand.distanceTo(contact)<1.35,'gap '+hand.distanceTo(contact))
      checked++
    }
  }
  assert.ok(checked>8)
})
test('Four hits open a relay. Another class can follow up once and all clips recover.',t=>{
  const {p,e,r,tick,job}=scene(t)
  e.area.activate(p)
  const s=e.area.list[1]
  s.life=s.max=420
  p.x=s.pos.x;p.z=s.pos.z+3
  job(2)
  e.hero.lock=s
  for(let i=0;i<120&&!e.hero.relay;i++){
    if(!p.motion)e.hero.act(p)
    tick()
  }
  assert.ok(e.hero.chain>=4&&e.hero.relay>0)
  assert.equal(e.hero.act(p,'relay'),false)
  r.changeJob(3);p.equipment=r.relic
  assert.ok(e.hero.act(p,'relay'))
  assert.equal(e.hero.act(p,'relay'),false)
  const before=s.life
  tick(45)
  assert.ok(s.life<before);assert.equal(p.motion,null)
})
test('Optional repeat trials unlock in order, replicate encounter clocks, and keep the fastest valid time',t=>{
  const original=scene(t)
  assert.equal(beginTrial(original.r,1),false)
  original.r.quest=5;original.r.won=true
  const run=original.r
  run.award(600);run.changeJob(2);run.equip(gearId(2,2))
  assert.equal(beginTrial(run,3),false)
  assert.ok(beginTrial(run,1))
  assert.equal(run.quest,1)
  assert.equal(run.relic,gearId(2,2))
  const h=scene(t,run.serialize(original.w))
  assert.equal(h.e.area.list[3].max,357)
  h.tick(84)
  assert.equal(clock(h.r.kit.timer),'0:01.4')
  const other=scene(t,h.r.serialize(h.w))
  h.tick(120)
  syncArena(other.e,arena(h.e))
  assert.equal(clock(other.r.kit.timer),'0:03.4')
  h.r.quest=3;h.r.beacons=7
  const dragon=scene(t,{...h.r.serialize(h.w),rift:true})
  assert.equal(dragon.e.hp,408)
  assert.equal(finishTrial(dragon.r),false)
  dragon.e.strike({target:dragon.e.center,weak:true},500)
  const back=scene(t,{...dragon.r.serialize(dragon.w),rift:false})
  assert.equal(back.r.quest,4)
  assert.ok(back.e.area.activate(back.p))
  assert.equal(back.r.kit.records[0],3.4)
  assert.equal(back.r.quest,5)
  assert.equal(trialOpen(back.r.kit,2),true)
  assert.equal(trialOpen(back.r.kit,3),false)
  assert.ok(beginTrial(back.r,1))
  back.r.kit.timer=45;back.r.quest=4
  assert.equal(finishTrial(back.r),false)
  assert.equal(back.r.kit.records[0],3.4)
  assert.ok(beginTrial(back.r,2))
  assert.equal(back.r.kit.timer,0)
  assert.equal(back.r.kit.tier,2)
})

test('Twin wings cover both finite diagonals, leaving the cardinal gaps and high ground clear',()=>{
  const mark={x:0,y:10,z:0}
  const hits=(u,v,y=10)=>inPress(mark,{x:(u+v)/Math.SQRT2,y,z:(u-v)/Math.SQRT2})
  for(const sign of [-1,1]){
    assert.ok(hits(sign*8,0)&&hits(0,sign*8))
    assert.ok(!hits(sign*8.001,0)&&!hits(0,sign*8.001))
    assert.ok(hits(4,sign*1.35))
    assert.ok(!hits(4,sign*1.351))
  }
  assert.ok(!hits(3,3)&&!hits(0,0,13.21))
  assert.ok(hits(0,0,13.19))
})

function pressScene(t){
  const s=scene(t,{adventure:true,rift:true})
  s.tick(3)
  s.e.turn=2;s.e.cycle=windTime
  s.tick()
  assert.ok(s.e.press)
  return s
}
test('Crossing the impact frame hits once at the intersection and recovery ends before the next attack',t=>{
  const {e,p,r}=pressScene(t)
  e.press.left=.01
  e.update(p,.08)
  assert.equal(r.hp,79)
  e.update(p,.08)
  assert.equal(r.hp,79)
  e.deal(e.dragon,e.center,1,5,false)
  assert.equal(e.dragon.stagger,10)
  e.update(p,recovery)
  assert.equal(e.press,null)
  assert.equal(e.turn,3)
})
test('Wing lock survives snapshots, cancels on break, and never damages replica players',t=>{
  const {e,p,r}=pressScene(t)
  const guest=pressScene(t)
  guest.e.replica=true
  p.x+=4
  e.press.left=.04
  e.update(p,.01)
  assert.equal(e.imminent(p),false)
  syncArena(guest.e,arena(e))
  assert.equal(guest.e.press.left,.03)
  guest.e.update(guest.p,.1)
  assert.equal(guest.r.hp,100)
  e.deal(e.dragon,e.center,1,e.endurance,false)
  syncArena(guest.e,arena(e))
  assert.equal(guest.e.press,null)
  assert.equal(e.press,null)
  p.x-=4
  e.update(p,.1)
  assert.equal(r.hp,100)
})
test('Final quarter second of twin wings grants a perfect dodge and a reachable counter',t=>{
  const {e,p,r,tick}=pressScene(t)
  tick(70)
  e.press.left=dodgeTime+.001
  assert.equal(e.imminent(p),false)
  e.press.left=dodgeTime
  assert.ok(e.hero.act(p,'dodge'))
  assert.ok(e.hero.perfect>1)
  tick(17)
  assert.equal(r.hp,100)
  e.attack(p)
  assert.equal(p.motion.type,'counter')
  tick(22)
  assert.ok(e.hp<e.maximum)
})

test('Host resolves the locked cross separately for four players, including a remote dodge',t=>{
  const {e,r,p,view}=pressScene(t)
  for(let i=0;i<3;i++){
    const guest=Object.assign(Object.create(Peer.prototype),{
      view,enc:e,dest:new V(),visual:{},sessions:[],remote:true,keys:new Set()
    })
    guest.init(r,true)
    e.visitors.push(guest)
  }
  const [safe,dodging,hit]=e.visitors
  safe.x+=4
  hit.x+=3;hit.z-=3
  e.press.left=.09
  assert.ok(dodging.hero.dodge(dodging))
  e.update(p,.1)
  assert.deepEqual([r.hp,...e.visitors.map(a=>a.hero.run.hp)],[79,100,100,79])
  assert.ok(dodging.hero.perfect>0)
  assert.equal(e.hero.perfect,0)
})

test('Fastest trial still clears the falling stars before the full wing warning',t=>{
  const {e,p,r}=scene(t,{adventure:true,rift:true})
  e.hp=e.dragon.life=e.maximum/2
  e.turn=1;e.cycle=.01
  r.kit.tier=3
  e.update(p,.02)
  assert.equal(e.zones.length,5)
  for(let i=0;i<80&&!e.press;i++)e.update(p,.05)
  assert.equal(e.zones.length,0)
  assert.ok(e.press.left>=windTime-.05)
  e.draw(e.clock)
  assert.ok(e.fx.count>0&&e.fx.count<e.fx.instanceMatrix.count)
  e.strike({target:e.center,weak:true},e.maximum)
  assert.equal(e.press,null)
})
