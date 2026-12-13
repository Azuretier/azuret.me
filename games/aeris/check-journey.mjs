import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {Journey,validSave} from './src/journey.js'
import {SIZE,HEIGHT,HALF} from './src/world.js'
import {World} from './src/mesh.js'
import {Player} from './src/player.js'
import {cameraPose} from './src/camera.js'
import {Encounter,MAX_HP} from './src/encounter.js'

globalThis.window=new EventTarget()
globalThis.document=new EventTarget()
const key='aeris:amber-cove:1'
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

test('Creative building leaves survival stock untouched. Crafting is atomic and respects caps',()=>{
  const save=new Journey()
  assert.ok(save.spend(7))
  save.harvest(5)
  assert.equal(save.inventory[5],0)
  assert.equal(save.recipe('planks'),false)
  save.survival=true
  assert.equal(save.spend(7),false)
  save.harvest(5)
  assert.ok(save.recipe('planks'))
  assert.equal(save.inventory[5],0)
  assert.equal(save.inventory[7],4)
  assert.equal(save.recipe('focus'),false)
  assert.equal(save.inventory[7],4)
  for(const id of [3,11,11])save.harvest(id)
  assert.ok(save.recipe('focus'))
  assert.equal(save.upgrade,true)
  assert.deepEqual([3,7,11].map(id=>save.inventory[id]),[0,0,0])
  for(const id of [5,3,3,3,6,13])save.harvest(id)
  save.recipe('planks')
  assert.equal(save.recipe('focus'),false)
  assert.equal(save.inventory[7],4)
  assert.ok(save.spend(7))
  assert.equal(save.inventory[7],3)
  assert.ok(save.recipe('meal'))
  assert.equal(save.herbs,0)
  assert.equal(save.rations,4)
  assert.equal(save.eat(),false)
  save.hp=83;save.food=40
  assert.ok(save.eat())
  assert.deepEqual([save.rations,save.hp,save.food],[3,100,80])
  save.inventory[7]=998
  save.harvest(5)
  assert.equal(save.recipe('planks'),false)
  assert.equal(save.inventory[5],1)
  save.harvest(7);save.harvest(7)
  assert.equal(save.inventory[7],999)
})

test('Survival budgets clamp invalid save values and reject broken or out-of-bounds map entries',()=>{
  const save=new Journey({hp:300,food:-42,rations:Infinity,inventory:[0,-3,3700,2.8,NaN]})
  assert.deepEqual([save.hp,save.food,save.rations],[100,0,3])
  assert.deepEqual(save.inventory.slice(0,5),[0,0,999,2,0])
  const legacy={format:key,edits:[[SIZE*SIZE,3]]}
  assert.ok(validSave(legacy,key))
  assert.equal(validSave(legacy,'other'),false)
  assert.deepEqual(new Journey(legacy).maps,[legacy.edits,[],[],[]])
  assert.equal(validSave({...legacy,version:2},key),false)
  const current={...legacy,version:2,ash:[],wild:[],depths:[]}
  for(const row of [[0,1],[SIZE*SIZE*HEIGHT,2],[SIZE*SIZE,-1],[SIZE*SIZE,17],[SIZE*SIZE,2.5],null]){
    assert.equal(validSave({...current,depths:[row]},key),false)
  }
})

test('All four world layers retain independent edits and each mode remembers its own victory',()=>{
  const slot=(HEIGHT-1)*SIZE*SIZE+HALF*SIZE+HALF
  const save=new Journey()
  for(let i=0;i<4;i++){
    save.survival=i>=2
    save.rift=!!(i&1)
    assert.equal(save.index,i)
    save.capture({edits:new Map([[slot,i+1]])})
  }
  save.won=true
  save.harvest(5)
  save.hp=69
  const payload={format:key,...save.serialize(new World(save.maps[3],true))}
  const disk=JSON.parse(JSON.stringify(payload))
  assert.ok(validSave(disk,key))
  const read=new Journey(disk)
  assert.deepEqual([read.survival,read.rift,read.hp,read.inventory[5]],[true,true,69,1])
  for(let i=0;i<4;i++){
    read.survival=i>=2
    read.rift=!!(i&1)
    const world=new World(read.maps[read.index],read.rift)
    assert.equal(world.get(0,HEIGHT-1,0),i+1)
    assert.equal(read.won,read.survival)
  }
})

test('Damage, invulnerability, starvation, oxygen, lava, recovery and respawning',()=>{
  const save=new Journey()
  const p={world:flat(),y:10,underwater:false,speed:0,impactSpeed:0}
  const tick=n=>{for(let i=0;i<n;i++)save.update(p,.1)}
  save.hurt(20,'hit')
  assert.equal(save.hp,100)
  save.survival=true
  save.hurt(20,'hit')
  save.hurt(90,'second')
  assert.equal(save.hp,80)
  tick(59)
  assert.equal(save.hp,80)
  tick(4)
  assert.ok(save.hp>80&&save.food<100)
  save.revive()
  save.food=.01
  tick(1)
  assert.equal(save.hp,97)
  save.revive()
  p.y=3;p.underwater=true
  tick(119)
  assert.equal(save.hp,100)
  tick(2)
  assert.equal(save.hp,91)
  p.underwater=false;p.y=10
  tick(30)
  assert.equal(save.air,12)
  save.rift=true
  p.y=5
  tick(1)
  assert.equal(save.hp,73)
  tick(42)
  assert.equal(save.hp,0)
  save.revive()
  assert.deepEqual([save.hp,save.food,save.immune,save.air],[100,85,0,12])
})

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

function arena(t,world=new World([],true)){
  const p=spawn(t,world)
  const save=new Journey({survival:true,rift:true})
  const events=[]
  const view={actors:new Group(),burst(){}}
  const boss=new Encounter(view,{effect:name=>events.push(name)},msg=>events.push(msg),()=>events.push('won'))
  boss.enter(save)
  function tick(n){
    for(let i=0;i<n;i++){
      boss.update(p,.1)
      save.update(p,.1)
    }
  }
  function aim(point){
    const dx=point.x-p.x,dz=point.z-p.z
    p.yaw=Math.atan2(-dx,-dz)
    p.pitch=Math.atan2(point.y-p.eyeY,Math.hypot(dx,dz))
  }
  return {p,save,events,boss,tick,aim}
}

test('Both gates are walkable at their center and away from spawn',t=>{
  const {boss,save}=arena(t)
  for(const rift of [false,true]){
    save.rift=rift
    boss.enter(save)
    const world=new World([],rift)
    const p=spawn(t,world)
    assert.ok(p.grounded)
    assert.equal(boss.gate.inside(p),false)
    const {x,y,z}=boss.gate.root.position
    let floor=Math.floor(y)
    while(floor>0&&!world.get(Math.floor(x),floor,Math.floor(z)))floor--
    assert.ok(boss.gate.inside({x,y:floor+1,z}),'Gate center unreachable on '+(rift?'caldera':'island'))
  }
})

test('The first volley telegraphs, impacts, then a marked zone announces damage in advance',t=>{
  const {p,boss,save,events,tick}=arena(t)
  tick(40)
  assert.ok(boss.charge>0&&boss.charge<1)
  assert.equal(boss.shots.length,0)
  tick(9)
  assert.equal(boss.shots.length,1)
  assert.equal(save.hp,100)
  tick(22)
  assert.equal(save.hp,84)
  assert.equal(boss.shots.length,0)
  tick(18)
  assert.equal(boss.zones.length,1)
  assert.ok(events.includes('warn'))
  boss.draw(9)
  assert.equal(boss.rings.count,2)
  assert.equal(save.hp,84)
  tick(14)
  assert.equal(save.hp,61)
  assert.equal(boss.zones.length,0)
  boss.mark(p)
  p.x+=4
  tick(16)
  assert.equal(save.hp,61,'Running out of the marked area avoids damage')
})

test('Solid cover stops a spell and an incoming volley without tunnelling',t=>{
  const world=flat()
  world.spawn=[.5,10,21.5]
  const {p,boss,save,tick,aim}=arena(t,world)
  save.changeJob(3);p.equipment=save.relic
  aim(boss.wyrm.core)
  assert.ok(boss.hero.targets(p,61,.85)[0]?.weak)
  world.wall=17
  assert.equal(boss.hero.targets(p,61,.85).length,0)
  assert.ok(boss.hero.act(p,'spell'))
  tick(10)
  assert.equal(boss.hp,MAX_HP)
  boss.volley(p)
  tick(24)
  assert.equal(boss.shots.length,0)
  assert.equal(save.hp,100)
  world.wall=null
  boss.volley(p)
  tick(21)
  assert.equal(save.hp,84)
})

test('Aiming away misses. A direct core hit beats a head hit',t=>{
  const strike=where=>{
    const {p,boss,save,aim}=arena(t)
    save.changeJob(3);p.equipment=save.relic
    if(where)aim(boss.wyrm[where])
    else p.yaw=Math.PI
    assert.ok(boss.hero.act(p,'spell'))
    for(let i=0;i<7;i++)boss.hero.tick(p,.1)
    return MAX_HP-boss.hp
  }
  assert.equal(strike(null),0)
  const head=strike('head')
  assert.ok(head>0)
  assert.ok(strike('core')>head)
})

test('Critical damage, cooldown, second phase, victory, rematch and cleanup',t=>{
  const {p,boss,save,tick,aim,events}=arena(t)
  save.changeJob(3);p.equipment=save.relic
  aim(boss.wyrm.core)
  assert.ok(boss.hero.targets(p,61,.85)[0]?.weak)
  const cast=()=>{
    aim(boss.wyrm.core)
    assert.ok(boss.hero.act(p,'spell'))
    for(let i=0;i<10;i++)boss.hero.tick(p,.1)
  }
  cast()
  const initial=MAX_HP-boss.hp
  assert.ok(initial>0)
  assert.equal(boss.hero.act(p,'spell'),false)
  assert.equal(boss.hp,MAX_HP-initial)
  for(let n=0;n<48;n++)boss.hero.tick(p,.1)
  save.upgrade=true
  cast()
  assert.ok(MAX_HP-boss.hp>initial*2)
  for(let n=0;n<8&&boss.hp>0;n++){
    save.mana=100
    for(let i=0;i<48;i++)boss.hero.tick(p,.1)
    cast()
  }
  assert.equal(events.filter(name=>name.includes('第 2 形態')).length,1)
  assert.equal(boss.hp,0)
  assert.equal(save.won,true)
  assert.equal(boss.shots.length+boss.zones.length,0)
  assert.equal(boss.hero.targets(p,61,.8).length,0)
  assert.equal(events.filter(name=>name==='won').length,1)
  tick(20)
  assert.equal(boss.wyrm.root.visible,false)
  boss.enter(save)
  assert.equal(boss.hp,0)
  boss.enter(save,true)
  assert.equal(boss.hp,MAX_HP)
  assert.equal(boss.wyrm.root.visible,true)
  boss.hp=MAX_HP/2
  boss.volley(p);boss.mark(p)
  assert.deepEqual([boss.phase,boss.shots.length,boss.zones.length],[2,3,5])
  save.rift=false
  boss.enter(save)
  assert.equal(boss.root.visible,false)
  assert.equal(boss.shots.length+boss.zones.length+boss.beams.length,0)
})
