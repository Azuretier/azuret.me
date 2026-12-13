import {windTime,recovery} from './wingpress.js'
import {Journey} from './journey.js'
import {q,xyz,num,int,point,validVec} from './peer.js'
import {SIZE,HEIGHT} from './world.js'

const layer=SIZE*SIZE
export const maxEdits=460000
export function mapChunk(rows){
  if(!Array.isArray(rows)||rows.length>720||!rows.every(n=>int(n,layer*32,layer*HEIGHT*32-1)&&n%32<=16))throw Error('map')
  return rows.map(n=>[n>>>5,n%32])
}
export function progress(run){
  const {mode,rift,won,xp,beacons,upgrade}=run
  const kit=run.kit.toJSON()
  // Keep periodic pose packets responsible for the running clock.
  if(run.tier&&run.quest<5)kit.timer=0
  return {mode,rift,won,xp,beacons,upgrade,kit}
}
export function loadProgress(g){
  if(!g||!int(g.mode,0,2)||typeof g.rift!=='boolean'||!g.kit||!Array.isArray(g.kit.bag)||g.kit.bag.length!==24||
    !Array.isArray(g.kit.slots)||g.kit.slots.length!==6||!Array.isArray(g.kit.owned)||g.kit.owned.length>144)throw Error('data')
  const save=new Journey({adventure:g.mode===2,survival:g.mode===1,rift:g.rift,beacons:g.beacons,upgrade:g.upgrade,
    kits:{[g.mode]:g.kit},mastery:{[g.mode]:g.xp},victories:{[g.mode]:g.won}})
  return save
}
export function adopt(run,g){
  const copy=loadProgress(g)
  if(copy.mode!==run.mode||copy.rift!==run.rift||copy.tier!==run.tier)throw Error('mismatch')
  run.won=copy.won;run.beacons=copy.beacons;run.mastery=copy.mastery
  run.upgrade=copy.upgrade;run.quest=copy.quest
  run.kit.bag=copy.kit.bag;run.kit.coin=copy.kit.coin
  run.kit.crafted=copy.kit.crafted
  run.kit.records=copy.kit.records
  if(run.quest===5)run.kit.timer=copy.kit.timer
}
export function stats(peer){
  const run=peer.hero.run
  return [q(run.hp),q(run.mana),q(run.resonance),q(run.food),q(run.air),run.rations,run.inventory,q(peer.hero.perfect),peer.hero.chain,q(peer.hero.relay),run.satchel.packet(),peer.hero.charges.map(q)]
}
export function applyStats(p,h,data){
  const run=h.run
  if(!Array.isArray(data)||data.length!==12||!Array.isArray(data[11])||data[11].length!==6||!data[11].every(t=>Number.isFinite(t)&&t>=0&&t<=10)||!Array.isArray(data[6])||data[6].length!==17||
     !data[6].every(n=>int(n,0,999)))throw Error('stats')
  const [hp,mp,res,food,air,rations,bag,perfect,chain]=data
  run.satchel.accept(data[10])
  for(let i=0;i<6;i++)h.charges[i]=data[11][i]
  if(run.hp>hp)run.flash=.35
  run.hp=num(hp,0,100,100)
  run.mana=num(mp,0,100,100);run.resonance=num(res,0,100)
  run.food=num(food,0,100,100);run.air=num(air,0,12,12)
  run.rations=int(rations,0,99)?rations:0;run.inventory=bag
  h.perfect=num(perfect,0,1.5);h.chain=num(chain,0,500)
  h.relay=num(data[9],0,4.2)
  if(h.chain)h.surge=1
  p.crowned=run.won
}
export function arena(e){
  return {
    timer:e.save.tier?q(e.save.kit.timer):0,
    a:e.area.list.map(s=>[xyz(s.pos),s.life,q(s.yaw),q(s.hit),q(s.wind),q(s.cast||0),q(s.down),q(s.stagger),q(s.anger),xyz(s.aim),q(s.radius),s.pattern]),
    n:e.area.nodes.map(n=>q(n.wait)),
    s:e.spirits.list.map(s=>[xyz(s.pos),s.life,q(s.hit),q(s.yaw),q(s.wind),q(s.dive),q(s.anger),!!s.hidden]),
    d:e.save.rift?[e.hp,xyz(e.center),q(e.yaw),q(e.clock),q(e.charge),q(e.hit),q(e.death),q(e.dragon.down),q(e.dragon.stagger)]:null,
    press:e.press?[q(e.press.x),q(e.press.y),q(e.press.z),q(e.press.left)]:null,
    b:e.shots.map(s=>[xyz(s.pos),xyz(s.velocity),q(s.life)]),
    z:e.zones.map(s=>[q(s.x),q(s.y),q(s.z),q(s.r),q(s.life)])
  }
}
export function syncArena(e,data){
  const {a,n,s,d,b,z}=data
  if(e.save.tier)e.save.kit.timer=num(data.timer,0,359999)
  if(![a,n,s,b,z].every(Array.isArray)||a.length!==e.area.list.length||n.length!==e.area.nodes.length||
     s.length!==e.spirits.list.length||b.length>16||z.length>12)throw Error('arena')
  for(const [i,row] of a.entries()){
    const [pos,life,yaw,hit,wind,cast,down,stagger,anger,aim,radius,pattern]=row
    if(!validVec(pos)||!validVec(aim))throw Error('warden')
    const w=e.area.list[i]
    w.pos.fromArray(pos);w.aim.fromArray(aim);w.life=num(life,0,w.max)
    w.yaw=num(yaw,-4,4);w.hit=num(hit,0,1);w.wind=num(wind,0,2);w.cast=num(cast,.1,2,.9)
    w.down=num(down,0,4);w.stagger=num(stagger,0,w.endurance);w.anger=num(anger,0,10);w.radius=num(radius,0,8)
    w.pattern=int(pattern,0,2)?pattern:0
  }
  for(const [i,t] of n.entries())e.area.nodes[i].wait=num(t,0,25)
  for(const [i,row] of s.entries()){
    const [pos,life,hit,yaw,wind,dive,anger,hidden]=row
    if(!validVec(pos))throw Error('spirit')
    const w=e.spirits.list[i]
    w.pos.fromArray(pos);w.life=num(life,0,32);w.hit=num(hit,0,1);w.yaw=num(yaw,-4,4)
    w.wind=num(wind,0,1);w.dive=num(dive,0,1);w.anger=num(anger,0,10);w.hidden=hidden===true
  }
  if(e.save.rift){
    const [hp,pos,yaw,clock,charge,hit,death,down,stagger]=d
    if(!validVec(pos))throw Error('wyrm')
    e.hp=e.dragon.life=num(hp,0,e.maximum);e.center.fromArray(pos);e.yaw=num(yaw,-8,8)
    e.clock=num(clock,0,1e8);e.charge=num(charge,0,1);e.hit=num(hit,0,1)
    e.death=num(death,0,1);e.dragon.down=num(down,0,4);e.dragon.stagger=num(stagger,0,e.endurance)
    const m=data.press
    e.press=Array.isArray(m)&&m.length===4&&m.every(Number.isFinite)&&e.hp&&!e.dragon.down?
      {x:num(m[0],-108,108),y:num(m[1],0,64),z:num(m[2],-108,108),left:num(m[3],-recovery,windTime)}:null
    e.pose()
  }
  e.shots=b.filter(([v,d])=>validVec(v)&&validVec(d)).map(([v,d,t])=>({pos:point(v),velocity:point(d),life:num(t,0,6)}))
  e.zones=z.filter(row=>Array.isArray(row)&&row.length===5&&row.every(Number.isFinite)).map(([x,y,z,r,life])=>({
    x:num(x,-108,108),y:num(y,0,64),z:num(z,-108,108),r:num(r,0,6),life:num(life,0,2)
  }))
  e.gate.root.visible=e.save.canTravel()
}
