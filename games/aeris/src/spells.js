import {Vector3 as V} from 'three'
import {relics,ores,damage,jobs} from './catalog.js'
import {unobstructed} from './spirits.js'

// Slots follow the six stable role ids. The clip, visual cues and collision
// share the same contact times, including when a frame spans two contacts.
export const tomes=[
  {name:'日輪結界',text:'前方に光輪を放つ。近くの火球を消し、短い間ダメージを防ぐ。',time:.86,frames:[.32,.57],cost:25,cd:4.6,power:1.44,range:46,angle:.72},
  {name:'星鎖雷',text:'雷が近くの敵へ連鎖する。敵が1体なら同じ場所に再び落雷する。',time:1.06,frames:[.29,.46,.63,.8],cost:32,cd:5.2,power:1.07,range:56,angle:.76},
  {name:'残月刻',text:'標的に刻印を付け、影が3度追撃する。最後の一撃で体力を吸収。',time:.88,frames:[.22,.38,.55,.74],cost:24,cd:4.1,power:.92,range:42,angle:.77},
  {name:'蒼天穿',text:'一直線に敵を貫く。弱点への命中で体勢を大きく崩す。',time:.97,frames:[.47],cost:28,cd:4.7,power:2.87,range:61,angle:.85},
  {name:'星核震',text:'大地に星核を落とし、同じ地点で2回、広い範囲に衝撃波を起こす。',time:1.2,frames:[.44,.72],cost:34,cd:6,power:1.39,range:43,angle:.68},
  {name:'翠雨',text:'魔法の矢を3度放つ。複数の敵を追尾し、標的が1体なら集中する。',time:1.07,frames:[.26,.5,.74],cost:27,cd:4.8,power:1.21,range:62,angle:.64}
]
export const spells=relics.map(item=>{
  const {job,ore,perk}=item,base=tomes[job]
  const a=jobs[job].tint,b=ores[ore].gem
  let color=0
  for(const k of [0,8,16])color|=Math.round(((a>>k)&255)*.57+((b>>k)&255)*.43)<<k
  return {...base,color,cost:base.cost-(perk===0?4:0),cd:+(base.cd*(perk===2?.82:1)).toFixed(2)}
})
export function beginSpell(h,p){
  const {enc,run}=h,job=run.role,s=spells[p.equipment]
  if(!s||p.world.sea-p.y>1)return false
  if(h.spellCD>0||run.mana<s.cost){
    if(!p.remote)enc.notify(h.spellCD>0?s.name+'　あと '+h.spellCD.toFixed(1)+' 秒':'星力が足りません　必要 '+s.cost)
    return false
  }
  run.mana-=s.cost
  h.charges[job]=s.cd
  h.start(p,'spell',s.time,2,s.frames)
  h.motion.gear=p.equipment
  enc.emit(p,'weave',new V(p.x,p.y+.1,p.z),s.color,job,s.time)
  if(job===0)h.invulnerable=Math.max(h.invulnerable,.82)
  if(job===2)h.invulnerable=Math.max(h.invulnerable,.22)
  if(!p.remote){enc.notify(s.name,720);enc.sound.effect('weave',job)}
  return true
}
const distance=(a,b)=>a.distanceToSquared(b)
function aim(p,depth){
  const v=new V(p.x,p.eyeY,p.z)
  const ray=new V(-Math.sin(p.yaw)*Math.cos(p.pitch),Math.sin(p.pitch),-Math.cos(p.yaw)*Math.cos(p.pitch))
  for(let i=1;i<=depth*3;i++){
    v.addScaledVector(ray,1/3)
    if(p.world.get(Math.floor(v.x),Math.floor(v.y),Math.floor(v.z))){v.addScaledVector(ray,-1/3);break}
  }
  return v
}
function column(h,p,o,end,hits){
  const ray=new V().subVectors(end,o).normalize()
  return h.targets(p,hits,.05).filter(({pos,foe})=>{
    const v=new V().subVectors(pos,o),along=v.dot(ray)
    return along>0&&v.lengthSq()-along*along<(foe.king?2.25:1.46)**2
  }).slice(0,8)
}
// Impact is evaluated on the host, from the caster position at contact.
// The client never specifies a damage value, target position or effect.
export function resolveSpell(h,p,m){
  const {enc,run}=h,id=p.equipment,s=spells[id],g=relics[id]
  if(!s||id!==m.gear||g.job!==m.job)return false
  const {job,hit}=m,eye=new V(p.x,p.eyeY,p.z)
  const from=eye.clone().add(new V(.23*Math.cos(p.yaw),-.22,-.23*Math.sin(p.yaw)))
  const shoot=(a,b)=>enc.traceMagic(p,a,b,s.color,job,hit)
  const candidates=h.targets(p,s.range,s.angle)
  let primary=candidates[0],list=primary?[primary]:[],origin=from
  if(job===0){
    if(enc.parry(p,6.8,true))run.mana=Math.min(100,run.mana+12)
    list=candidates.slice(0,4)
  }else if(job===1){
    m.visited??=new Set()
    if(m.lastPoint){
      origin=m.lastPoint
      const near=h.targets(p,s.range,-1).filter(t=>distance(t.pos,origin)<13**2&&unobstructed(p.world,origin,t.pos))
      near.sort((a,b)=>distance(origin,a.pos)-distance(origin,b.pos))
      primary=near.find(t=>!m.visited.has(t.foe))||near.find(t=>t.foe===m.first)||near[0]
      list=primary?[primary]:[]
    }
    if(primary){
      m.first??=primary.foe;m.visited.add(primary.foe)
      m.lastPoint=primary.pos.clone()
    }
  }else if(job===2){
    if(hit===1)m.mark=primary?.foe
    primary=m.mark&&h.targets(p,s.range,-1).find(t=>t.foe===m.mark)
    list=primary?[primary]:[]
    if(hit>1&&primary){
      const a=hit*2.4
      origin=primary.pos.clone().add(new V(Math.cos(a)*1.7,.35+Math.sin(a),Math.sin(a)*1.7))
    }
  }else if(job===3){
    const end=primary?.pos||aim(p,s.range)
    list=column(h,p,eye,end,s.range)
    const tail=list.at(-1)
    if(primary&&!list.some(t=>t.foe===primary.foe))list.unshift(primary)
    shoot(from,(tail&&(!primary||tail.d>primary.d))?tail.pos:end)
  }else if(job===4){
    m.center??=primary?.pos.clone()||aim(p,7)
    const center=m.center
    if(!unobstructed(p.world,eye,center))return false
    list=h.targets(p,s.range+7,-1).filter(t=>distance(t.pos,center)<=6.8**2&&unobstructed(p.world,center,t.pos)).slice(0,8)
    shoot(hit===1?from:center.clone().add(new V(0,4,0)),center)
  }else{
    list=candidates.slice(0,5)
    origin=from.clone().add(new V((hit-2)*.69,.32,0))
  }
  if(job!==3&&job!==4&&!list.length){
    if(hit===1||job===0||job===5)shoot(from,aim(p,Math.min(s.range,24)))
    return false
  }
  for(const {foe,pos,weak} of list){
    if(!foe.life)continue
    if(job!==3&&job!==4)shoot(origin,pos)
    const critical=!!(weak||foe.down)
    const bonus=run.survival&&run.upgrade&&job!==1?5:0
    const base=damage(run,id)+bonus+(weak?4:0)
    const amount=Math.max(1,Math.round(base*s.power*(job===2&&hit===4?1.85:1)*
      (critical&&g.perk===4?1.22:1)*(foe.down?1.34:1)*run.satchel.power))
    const poise=amount*(job===4?1.85:job===3&&weak?1.92:job===3?1.42:.66)*(g.perk===1?1.35:1)
    enc.deal(foe,pos,amount,poise,critical)
    enc.emit(p,'hit',pos,s.color,job,2)
  }
  if(!list.length)return false
  if(run.mortal&&((job===2&&hit===4)||(!m.landed&&g.perk===3))){
    const heal=job===2&&hit===4?10:5
    run.hp=Math.min(100,run.hp+heal)
    enc.label(eye,'＋'+heal,'guard')
  }
  return true
}
