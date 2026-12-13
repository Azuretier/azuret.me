import {Vector3 as V} from 'three'
import {relics,jobs,damage} from './catalog.js'
import {beginSpell,resolveSpell} from './spells.js'
import {unobstructed} from './spirits.js'

const to=new V(),eye=new V(),dir=new V()
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
const jobsRange=[8,46,9,9,7,51]
const strength=[2.18,1.05,.95,2.16,2.45,1.64]
// Wind-up and contact frames, normalized to a motion clip. Damage follows
// the contact frame, never the initial input. Sub-frame crossings are kept.
export const hits=[
  [[.32],[.39],[.25,.59],[.47]],
  [[.31],[.36],[.23,.56],[.45]],
  [[.28],[.28],[.22,.53],[.26,.58]],
  [[.32],[.36],[.4],[.28,.57]],
  [[.44],[.49],[.36],[.53]],
  [[.39],[.36],[.46],[.23,.53]]
]
export const specials=[[.27,.53],[.24,.42,.62,.8],[.22,.38,.55,.7],[.34],[.48],[.33,.58]]
export const finales=[[.23,.36,.52,.67],[.19,.29,.4,.52,.65,.75],[.14,.22,.31,.4,.49,.58,.72],[.32,.59],[.45,.61],[.26,.38,.51,.64,.76]]
export const skillTimes=[.77,.97,.72,.69,.92,.78]
export const comboTime=(job,step)=>jobs[job].tempo*[1,.95,1.11,1.41][step]
export const burstTime=1.43
const easeOut=n=>1-(1-n)**3
export function turnTo(p,v,dt){
  const dx=p.x-v.x,dz=p.z-v.z
  const r=Math.hypot(dx,dz)
  const yaw=Math.atan2(dx,dz)
  const k=1-Math.exp(-dt*11)
  const pitch=clamp(Math.atan2(v.y-p.eyeY-(p.camera===1?.31:0),r),-1.22,1.22)
  p.pitch+=k*(pitch-p.pitch)
  if(r>.44)p.yaw+=k*Math.atan2(Math.sin(yaw-p.yaw),Math.cos(yaw-p.yaw))
}
export class Hero{
  constructor(enc,run){
    this.enc=enc;this.run=run
    this.reset()
  }
  reset(p){
    this.lock=null
    this.motion=null
    this.index=this.chain=this.chainTTL=this.perfect=this.invulnerable=this.dodgeCD=this.burstCD=this.lost=0
    this.cooldowns=jobs.map(()=>0)
    this.charges=jobs.map(()=>0)
    this.buffer=null;this.last=-1;this.surge=this.relay=this.linkHits=0
    if(p){p.motion=null;p.burstMove=null;p.slashTime=p.actionTime=0}
  }
  get spellCD(){return this.charges[this.run.role]}
  get skillCD(){return this.cooldowns[this.run.role]}
  get busy(){return this.motion&&this.motion.t<.8}
  setLock(p){
    if(this.lock){this.lock=null;return}
    const candidates=this.targets(p,62,.05,true)
    const s=candidates[0]?.foe
    if(!s)return this.enc.notify('視界の中に敵がいません')
    this.lock=s
    this.lost=0
    this.enc.sound.effect('select')
  }
  targets(p,range,limit,ignoreLock=false){
    const res=[]
    eye.set(p.x,p.eyeY,p.z)
    dir.set(-Math.sin(p.yaw)*Math.cos(p.pitch),Math.sin(p.pitch),-Math.cos(p.yaw)*Math.cos(p.pitch))
    for(const foe of this.enc.foes){
      if(!foe.life||foe.hidden)continue
      const dragon=foe===this.enc.dragon
      const pinned=foe===this.lock&&!ignoreLock
      const points=dragon?[this.enc.wyrm.core,this.enc.wyrm.head,foe.pos]:[foe.pos]
      let best
      for(let i=0;i<points.length;i++){
        const pos=points[i]
        to.subVectors(pos,eye)
        const d=Math.max(.01,to.length()),dot=dir.dot(to)/d
        const radius=dragon?[.94,1.55,2.45][i]:foe.king?1.12:foe.home&&foe.max?.68:.39
        if(d>range+radius||!pinned&&dot+radius/d<limit)continue
        const weak=dragon&&i===0&&(pinned||limit<=.7||dot>.997||!!foe.down)
        const score=dot*6-d*.069+(pinned?20:0)+(weak?2.1:0)+(dragon&&i===2?-.45:0)
        if(best&&score<=best.score||!unobstructed(p.world,eye,pos))continue
        best={foe,score,pos,weak,d}
      }
      if(best)res.push(best)
    }
    return res.sort((a,b)=>b.score-a.score)
  }
  leap(p){
    if(this.motion?.type==='plunge'||this.motion?.type==='burst'||p.flying)return false
    this.enc.fxAnim.ring(new V(p.x,p.y+.1,p.z),jobs[this.run.role].tint,1.34,.34)
    this.enc.sound.effect('stepwind')
    return true
  }
  kick(p,distance,total,heading=p.yaw){
    if(p.flying||p.world.sea-p.y>1||p.remote)return
    p.burstMove={x:-Math.sin(heading)*distance,z:-Math.cos(heading)*distance,total,left:total}
  }
  dodge(p,heading){
    if(this.dodgeCD>0||p.flying||p.world.sea-p.y>1||this.motion?.type==='burst')return false
    const {run,enc}=this
    const cost=relics[p.equipment]?.perk===2?17:23
    if(run.mana<cost){if(!p.remote)enc.notify('星力が足りません');return false}
    run.mana-=cost
    this.invulnerable=.34;this.dodgeCD=.66
    const keys=p.keys
    const x=+keys.has('KeyD')-keys.has('KeyA')+(p.padRight||0),z=+keys.has('KeyW')-keys.has('KeyS')+(p.padForward||0)
    const yaw=heading??(x||z?p.yaw-Math.atan2(x,z):p.yaw+Math.PI)
    this.kick(p,3.95,.3,yaw)
    if(!p.grounded){
      p.vy=Math.max(0,p.vy)
      if(p.remote)p.apex=p.y
    }
    this.start(p,'dodge',.42,0,[],yaw-p.yaw)
    enc.sound.effect('stepwind')
    enc.emit(p,'dash',new V(p.x,p.y+.6,p.z),jobs[run.role].tint,yaw)
    if(enc.imminent(p))this.counter(p)
    return true
  }
  counter(p){
    if(this.perfect>1.1)return
    const {enc,run}=this
    this.perfect=1.45;this.invulnerable=Math.max(.43,this.invulnerable)
    run.resonance=Math.min(100,run.resonance+21)
    run.mana=Math.min(100,run.mana+16)
    if(!p.remote){enc.slow=.34;enc.notify('極限回避　攻撃で反撃',1150)}
    enc.sound.effect('parry')
    enc.emit(p,'counter',new V(p.x,p.y+.86,p.z),0xa5fcff,3)
    enc.label(new V(p.x,p.y+1.7,p.z),'PERFECT','guard')
  }
  start(p,type,duration,step,frames,dir=0){
    this.last=p.equipment
    this.buffer=null
    p.slashTime=p.actionTime=0
    p.motion=this.motion={type,duration,step,job:this.run.role,dir,t:0,frames,hit:0,landed:false,age:0}
  }
  act(p,type='attack',heading){
    const {run,enc}=this
    if(p.equipment<0||run.relic!==p.equipment||!run.owns(p.equipment))return false
    if(type==='relay'){
      if(!this.relay||relics[this.last]?.job===run.role)return false
      this.relay=this.linkHits=0
      this.index=this.chainTTL=0
      this.invulnerable=.38
      this.start(p,'relay',.68,3,[.26,.49])
      enc.emit(p,'super',new V(p.x,p.y+.11,p.z),jobs[run.role].tint,run.role)
      enc.sound.effect('resonate',run.role)
      return true
    }
    if(this.last!==p.equipment){
      this.motion=p.motion=this.buffer=null
      this.index=this.chainTTL=0
      this.last=p.equipment
    }
    if(type==='dodge')return this.dodge(p,heading)
    if(type==='lock'){this.setLock(p);return true}
    if(!['attack','skill','burst','spell'].includes(type))return false
    const job=run.role,j=jobs[job]
    const m=this.motion
    if(m&&m.t<(m.type==='dodge'?.48:m.type==='burst'?.9:.81)){
      if((m.duration*(1-m.t)<.32||m.type==='dodge')&&(!this.buffer||type!=='attack'))this.buffer={type,left:.29}
      return true
    }
    if(type==='spell')return beginSpell(this,p)
    if(type==='burst'){
      if(run.resonance<100||this.burstCD>0){
        if(!p.remote)enc.notify(this.burstCD>0?'奥義の再使用まで '+Math.ceil(this.burstCD)+' 秒':'命中と極限回避で奥義を蓄積　'+Math.floor(run.resonance)+'%')
        return true
      }
      run.resonance=0
      this.invulnerable=1.2;this.burstCD=7
      this.start(p,type,burstTime,3,finales[job])
      enc.emit(p,'super',new V(p.x,p.y+.18,p.z),j.tint,job)
      enc.sound.effect('super',job)
      if(!p.remote)enc.notify(j.ultimate,1200)
      if(job===1)enc.healParty(p,36)
      return true
    }
    if(type==='skill'){
      if(this.skillCD>0||run.mana<j.cost){
        if(!p.remote)enc.notify(this.skillCD>0?j.skill+'　あと '+this.skillCD.toFixed(1)+' 秒':'星力が足りません')
        return true
      }
      run.mana-=j.cost;this.cooldowns[job]=j.cd
      this.start(p,type,skillTimes[job],2,specials[job])
      enc.emit(p,'skill',new V(p.x,p.y+.18,p.z),j.tint,job,skillTimes[job])
      const target=this.targets(p,10,.35)[0]
      const dist=target?Math.max(0,target.d-2.2):Infinity
      if(job===0||job===2)this.kick(p,Math.min(dist,job===0?3.65:5.6),.23)
      if(job===2)this.invulnerable=.31
      if(!p.remote&&(job===3||job===5)&&!p.flying){
        p.vy=job===3?12.6:6.65
        p.grounded=false;p.grace=p.jumpBuffer=0
        if(job===5)this.kick(p,-3.45,.34)
      }
      enc.sound.effect('resonate',job)
      return true
    }
    if(this.perfect>0){
      this.perfect=0
      this.invulnerable=.66
      this.start(p,'counter',.62,3,[.25,.47])
      enc.sound.effect('resonate',job)
      return true
    }
    if(!p.grounded&&p.vy!==undefined&&!p.flying&&p.y>p.world.sea-.2&&(p.vy<.5||!p.airJump||p.vy>8.9)&&job!==5&&job!==1){
      p.vy=-23
      p.jumpBuffer=0
      p.blockJump=p.keys?.has('Space')
      this.start(p,'plunge',.59,3,[.52])
      this.invulnerable=.34
      enc.sound.effect('stepwind')
      return true
    }
    const step=this.chainTTL>0?this.index:0
    if(job===1&&!run.channel(true))return true
    this.chainTTL=1.03+j.tempo;this.index=(step+1)%4
    this.start(p,type,comboTime(job,step),step,hits[job][step])
    if(job!==1&&job!==5){
      const target=this.targets(p,j.range+1.2,.68)[0]
      if(target)this.kick(p,Math.min(Math.max(0,target.d-2.5),step===3?.93:.37),.15)
      enc.sound.effect('swing',job)
    }else enc.sound.effect(job===5?'arrow':'spark')
    return true
  }
  impact(p,m){
    const {enc,run}=this,kind=p.equipment,g=relics[kind]
    if(!g||g.job!==m.job)return
    if(m.type==='spell'){
      if(resolveSpell(this,p,m))this.rewardHit(p,m,g)
      return
    }
    const {job,step,type}=m
    const j=jobs[job],ranged=job===1||job===5
    const ultimate=type==='burst',skill=type==='skill',counter=type==='counter'||type==='relay',plunge=type==='plunge'
    const radius=ultimate?(ranged?58:14):counter?16:plunge?6:skill?jobsRange[job]:j.range+(g.ore===2?.95:0)
    const area=ultimate||counter||plunge||job===4&&(skill||step===3)
    const targets=this.targets(p,radius,area?-1:ranged?(skill?.53:.883):job===3?.54:.49)
    const count=area?8:ranged?skill?4:1:4
    const color=kind===2?0xff752a:j.tint
    const origin=new V(p.x,p.y+.99,p.z)
    if(job===0||!ranged&&!skill||ultimate){
      if(enc.parry(p,ultimate?8:skill?6:j.range,area)){
        run.mana=Math.min(100,run.mana+18)
        run.resonance=Math.min(100,run.resonance+12)
      }
    }
    const scale=ultimate?(5.6/m.frames.length):counter?1.55*(g.perk===4?1.4:1):plunge?2.24:
      skill?strength[job]*(job===0?.77:1):[1,1.12,1.34,1.92][step]/m.frames.length
    if(!ranged)enc.emit(p,plunge||job===4&&(step===3||skill)?'slam':'cut',origin,color,job,step,m.hit)
    const start=new V(p.x+.29*Math.cos(p.yaw),p.eyeY-.3,p.z-.29*Math.sin(p.yaw))
    if(ranged&&!targets.length){
      const end=start.clone()
      for(let i=0;i<radius*3;i++){
        end.addScaledVector(dir,1/3)
        if(p.world.get(Math.floor(end.x),Math.floor(end.y),Math.floor(end.z)))break
      }
      enc.project(p,start,end,color,job,false)
    }
    let success=false
    for(const hit of targets.slice(0,count)){
      const {foe,pos,weak}=hit
      if(!foe.life)continue
      const crit=weak||foe.down>0
      const amount=Math.max(1,Math.round((damage(run,kind)+(weak?6:0))*scale*run.satchel.power*(foe.down?1.48:1)))
      const poise=(job===4?1.8:1)*(g.perk===1?1.35:1)*(skill?1.5:1)*amount*.65
      if(ranged||counter||ultimate)enc.project(p,start,pos,color,job,crit)
      enc.deal(foe,pos,amount,poise,crit)
      enc.emit(p,'hit',pos,color,job,step)
      success=true
    }
    if(success)this.rewardHit(p,m,g)
  }
  rewardHit(p,m,g){
    const {enc,run}=this,{job,step,type}=m
    const ultimate=type==='burst',skill=type==='skill'||type==='spell'
    const counter=type==='counter'||type==='relay'
    this.chain++
    this.surge=2.7
    if(!ultimate&&type!=='relay'&&!this.relay&&++this.linkHits>=4){
      this.relay=4.2
      enc.sound.effect('craft')
    }
    if(!m.landed){
      m.landed=true
      if(!ultimate)run.resonance=Math.min(100,run.resonance+(skill?18:counter?14:10)*(g.perk===5?1.3:1))
      run.mana=Math.min(100,run.mana+(job===1?0:7)+(g.perk===0?4:0))
      if(run.mortal&&step===3&&g.perk===3&&type==='attack')run.hp=Math.min(100,run.hp+4)
      if(!p.remote){
        enc.kick=ultimate||step===3?.81:.34
        enc.halt=ultimate||step===3?.057:.032
      }
    }
  }
  tick(p,dt){
    const {enc}=this
    if(this.last!==p.equipment&&this.motion){
      this.motion=p.motion=this.buffer=null
      this.index=this.chainTTL=0
    }
    for(let i=0;i<this.cooldowns.length;i++){
      this.cooldowns[i]=Math.max(0,this.cooldowns[i]-dt)
      this.charges[i]=Math.max(0,this.charges[i]-dt)
    }
    this.chainTTL=Math.max(0,this.chainTTL-dt)
    this.burstCD=Math.max(0,this.burstCD-dt)
    this.dodgeCD=Math.max(0,this.dodgeCD-dt)
    this.invulnerable=Math.max(0,this.invulnerable-dt)
    this.perfect=Math.max(0,this.perfect-dt)
    this.surge=Math.max(0,this.surge-dt)
    this.relay=Math.max(0,this.relay-dt)
    if(!this.relay&&!this.surge)this.linkHits=0
    if(!this.surge)this.chain=0
    if(this.lock&&!p.remote){
      const pos=this.lock.pos
      if(!this.lock.life||p.equipment<0||this.lock.hidden||p.camera===2)this.lock=null
      else if(eye.set(p.x,p.eyeY,p.z).distanceTo(pos)>66||!unobstructed(p.world,eye,pos)){
        if((this.lost+=dt)>.47)this.lock=null
      }else{this.lost=0;turnTo(p,pos,dt)}
    }
    const m=this.motion
    if(!m)return
    m.age+=dt
    m.t=Math.min(1,m.t+dt/m.duration)
    if(m.type==='plunge'){
      if(!p.grounded&&m.age<1.34&&p.y>p.world.sea-1)m.t=Math.min(m.t,.42)
      else if(!m.hit){m.t=.54;this.invulnerable=.26;p.impactSpeed=0}
    }
    if(!p.remote&&m.type==='dodge'&&m.t<.78)p.bob-=.025*easeOut(m.t)
    while(m.hit<m.frames.length&&m.t>=m.frames[m.hit]){
      m.hit++
      if(!enc.replica)this.impact(p,m)
    }
    if(m.t===1)this.motion=p.motion=null
    if(this.buffer){
      if((this.buffer.left-=dt)<0)this.buffer=null
      else if(!this.motion||m.t>=(m.type==='dodge'?.48:m.type==='burst'?.9:.81)){
        const next=this.buffer.type;this.buffer=null;this.act(p,next)
      }
    }
  }
}
