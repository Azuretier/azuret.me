import * as T from 'three'
import {windTime,recovery,dodgeTime,inPress,pressPose,drawPress} from './wingpress.js'
import {Wyrm} from './wyrm.js'
import {Gate} from './gate.js'
import {cameraPose} from './camera.js'
import {Spirits,unobstructed} from './spirits.js'
import {tonics} from './elixirs.js'
import {Expedition} from './expedition.js'
import {ActionFX} from './actionfx.js'
import {Hero} from './hero.js'
import {insideMark} from './patterns.js'
import {multiplier,tickTrial} from './trials.js'

const V=T.Vector3
const clamp=n=>Math.min(1,Math.max(0,n))
export const MAX_HP=240
const starTime=1.55
const color=new T.Color(),obj=new T.Object3D(),axis=new V(0,1,0)
const temp=new V(),origin=new V(),direction=new V(),delta=new V()
const material=()=>new T.MeshBasicMaterial({toneMapped:false})
function batch(parent,geometry,capacity){
  const mesh=new T.InstancedMesh(geometry,material(),capacity)
  mesh.count=0
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(mesh)
  return mesh
}
function add(mesh,c){
  if(mesh.count>=mesh.instanceMatrix.count)return
  obj.updateMatrix()
  mesh.setMatrixAt(mesh.count,obj.matrix)
  mesh.setColorAt(mesh.count++,color.setHex(c,T.LinearSRGBColorSpace))
}
function finish(mesh){
  mesh.visible=mesh.count>0
  mesh.instanceMatrix.needsUpdate=true
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
}
function blocked(world,x,y,z){
  return world.get(Math.floor(x),Math.floor(y),Math.floor(z))
}

export class Encounter {
  constructor(view,sound,notify,victory,changed=()=>{}){
    this.view=view;this.sound=sound;this.notify=notify;this.victory=victory
    this.changed=changed
    this.gate=new Gate(view)
    this.spirits=new Spirits(view)
    this.root=new T.Group()
    view.actors.add(this.root)
    this.fx=batch(view.actors,new T.BoxGeometry(1,1,1),192)
    this.rings=batch(this.root,new T.RingGeometry(.94,1,48),12)
    this.rings.material.side=T.DoubleSide
    this.center=new V()
    this.fxAnim=new ActionFX(view)
    this.area=new Expedition(this,view)
    this.members=[];this.visitors=[]
    this.dragon={pos:this.center,life:0,down:0,stagger:0,name:'星竜 アステル'}
    this.shots=[];this.zones=[];this.beams=[];this.labels=[]
  }
  enter(journey,rematch=false){
    this.save=journey
    this.gate.set(journey.rift,journey.adventure)
    this.gate.root.visible=journey.canTravel()
    this.spirits.reset(!journey.rift&&!journey.adventure)
    this.area.reset(journey,this.view.world)
    this.hero=new Hero(this,journey)
    this.kick=this.halt=this.slow=0
    this.fxAnim.events.length=0
    this.members.length=0
    this.foes=journey.rift?[this.dragon]:[...this.spirits.list,...this.area.list]
    for(const s of this.area.list)s.hidden=journey.adventure&&!journey.quest
    this.root.visible=journey.rift
    this.shots.length=this.zones.length=this.beams.length=this.labels.length=0
    this.maximum=Math.round(MAX_HP*multiplier(journey.tier))
    this.endurance=66+22*journey.tier
    this.hp=journey.rift&&(!journey.won||rematch||journey.adventure&&journey.quest===3)?this.maximum:0
    this.dragon.life=this.hp
    this.dragon.down=this.dragon.stagger=0
    this.death=this.hp?0:1
    this.clock=this.hit=this.turn=this.charge=0
    this.press=null
    this.cycle=4.6
    if(!journey.rift)return
    this.wyrm??=new Wyrm(this.root)
    this.center.set(.5,16,-5)
    this.yaw=Math.PI
    this.pose()
  }
  get phase(){return this.hp>this.maximum/2?1:2}
  pose(){
    this.wyrm.root.visible=this.death<1
    if(this.death<1)this.wyrm.update(this.center.x,this.center.y+this.death*3,this.center.z,this.yaw,
      this.clock,this.charge,this.hit*(this.view.steady?.23:1),this.phase,this.death,this.dragon.down,10,this.press?pressPose(this.press.left):0,this.view.steady)
  }
  label(target,text,type){
    if(this.labels.length>=8)this.labels.shift()
    this.labels.push({target:target.clone(),text,type,age:0})
    if(!this.replica)this.onLabel?.(target,text,type)
  }
  closest(pos,p){
    let best=p,d=Infinity
    for(const a of this.members){
      const m=(a.x-pos.x)**2+(a.y+1-pos.y)**2+(a.z-pos.z)**2
      if(m<d){d=m;best=a}
    }
    return best
  }
  victim(p){return p.remote?p.hero:this.hero}
  injure(p,damage,reason){
    const h=this.victim(p)
    if(h.invulnerable>0){
      if(h.motion?.type==='dodge')h.counter(p)
      return
    }
    h.run.hurt(Math.round(damage*(1+.16*this.save.tier)),reason)
  }
  healParty(p,n){
    for(const member of this.members){
      if(Math.hypot(p.x-member.x,p.y-member.y,p.z-member.z)>22)continue
      const run=this.victim(member).run
      if(!run.mortal)continue
      run.hp=Math.min(100,run.hp+n)
      this.label(new V(member.x,member.y+1.6,member.z),'＋'+n,'guard')
    }
  }
  imminent(p){
    origin.set(p.x,p.y+1,p.z)
    return this.press?.left>0&&this.press.left<=dodgeTime&&inPress(this.press,p)
      ||this.zones.some(z=>z.life<.25&&Math.hypot(p.x-z.x,p.z-z.z)<z.r+.65&&Math.abs(p.y-z.y)<3.5)
      ||this.shots.some(s=>s.pos.distanceTo(origin)<3.8&&delta.subVectors(origin,s.pos).dot(s.velocity)>0)
      ||this.area.list.some(s=>s.wind>0&&s.wind<.25&&insideMark(s,p,.4))
      ||this.spirits.list.some(s=>s.life&&(s.dive>0||s.wind>0&&s.wind<.21)&&s.pos.distanceTo(origin)<4.5)
  }
  emit(p,type,pos,color,n,m,k){
    const heading=type==='dash'?n:p.yaw
    this.fxAnim.add(type,pos,color,heading,n,m,k)
    this.onFX?.(type,pos,color,heading,n,m,k,null,p.id)
  }
  project(p,start,end,color,job,weak){
    if(job===1)this.beams.push({start:start.clone(),end:end.clone(),staff:true,life:.24,weak})
    const type=job===5?'arrow':'wand'
    this.fxAnim.add(type,start,color,p.yaw,0,0,0,end)
    this.onFX?.(type,start,color,p.yaw,0,0,0,end)
  }
  parry(p,range,wide=false){
    const pose=cameraPose(p)
    origin.set(p.x,p.eyeY,p.z)
    direction.set(pose.dx,pose.dy,pose.dz)
    let landed=false
    for(let i=this.shots.length-1;i>=0;i--){
      const {pos}=this.shots[i]
      delta.subVectors(pos,origin)
      const d=delta.length()
      if(d>range+.42||!wide&&direction.dot(delta)<d*.47-.4||!unobstructed(p.world,origin,pos))continue
      this.view.burst(pos.x-.5,pos.y-.5,pos.z-.5,8,true)
      this.shots.splice(i,1)
      this.label(pos,'PARRY','guard')
      this.sound.effect('parry')
      landed=true
    }
    return landed
  }
  attack(p){return this.victim(p).act(p)}
  deal(foe,pos,dmg,poise,weak){
    if(foe===this.dragon){
      this.strike({target:pos,weak},dmg)
      if(!foe.down&&this.hp){
        foe.stagger+=poise*(this.press?.left<=0?2:1)
        if(foe.stagger>=this.endurance){
          foe.stagger=0;foe.down=3.25
          this.shots.length=this.zones.length=0
          this.cycle=3.1;this.charge=0;this.press=null
          this.label(pos,'BREAK','guard');this.sound.effect('parry')
        }
      }
    }else if(foe.max){
      this.hit=1
      this.label(pos,(weak?'✦ ':'')+dmg,weak?'critical':'damage')
      this.sound.effect(weak?'crit':'spark')
      this.area.damage(foe,dmg,poise)
    }else this.strike({target:pos,spirit:foe,weak},dmg)
  }
  grant(pos,n){
    const reward=Math.min(n,900-this.save.xp)
    if(reward)this.label(pos,'+'+reward+' XP','reward')
    if(this.save.award(reward)){
      this.notify('Lv. '+this.save.level+'　装備の威力が上がりました')
      this.sound.effect('craft')
    }
    this.changed()
  }
  traceMagic(p,start,end,color,job,index){
    this.fxAnim.add('magic',start,color,p.yaw,job,index,0,end)
    this.onFX?.('magic',start,color,p.yaw,job,index,0,end,p.id)
    if(this.spellSound!==this.clock){
      this.sound.effect('release',job)
      this.spellSound=this.clock
    }
  }
  drink(p,i){
    const run=this.victim(p).run
    if(!run.satchel.drink(run,i))return false
    p.sip={index:i,t:0}
    const tone=tonics[i]
    const pos=new V(p.x,p.y+.13,p.z)
    this.emit(p,'tonic',pos,parseInt(tone.color.slice(1),16),i,1)
    this.label(pos.clone().setY(p.y+1.86),tone.short,'guard')
    this.sound.effect('drink')
    if(!p.remote)this.changed()
    return true
  }
  strike({target,weak,spirit},dmg){
    const save=this.save
    this.label(target,(weak?'✦ ':'')+dmg,weak?'critical':'damage')
    this.hit=1
    this.sound.effect(weak?'crit':'spark')
    this.view.burst(target.x-.5,target.y-.5,target.z-.5,weak?8:10,true)
    if(spirit){
      if(this.spirits.damage(spirit,dmg)){
        this.grant(target,34)
        this.area.reward([1,10,11,12,13][spirit.i],3,target,12)
      }
      return
    }
    const before=this.phase
    this.dragon.life=this.hp=Math.max(0,this.hp-dmg)
    if(!this.hp){
      this.shots.length=this.zones.length=0
      this.press=null;this.charge=0
      save.won=true
      if(save.adventure&&save.quest<4)save.quest=4
      save.kit.coin=Math.min(9999,save.kit.coin+140)
      const reward=Math.min(100,900-save.xp)
      if(reward)this.label(target,'+'+reward+' XP','reward')
      save.award(reward)
      this.sound.effect('victory')
      this.victory()
    }else if(before!==this.phase){
      this.notify('第 2 形態　赤い予兆の外へ移動')
      this.sound.effect('roar')
    }
  }
  wingPress(p,dt){
    if(!this.press){
      let y=Math.floor(p.y+.07)
      while(y>1&&!blocked(p.world,p.x,y-1,p.z))y--
      this.press={x:p.x,y,z:p.z,left:windTime}
      this.sound.effect('warn')
    }
    const m=this.press,previous=m.left
    m.left-=dt
    const lift=pressPose(m.left)
    this.charge=clamp(1-m.left/windTime)*clamp(1+m.left/.28)
    temp.set(m.x,Math.max(11.9,m.y+2.45+1.9*lift),m.z-4-4*Math.max(0,lift))
    this.center.lerp(temp,1-Math.exp(-dt*(m.left<dodgeTime?18:5)))
    this.yaw=Math.atan2(this.center.x-m.x,this.center.z-m.z)
    if(previous>0&&m.left<=0){
      for(const a of this.members)if(inPress(m,a))this.injure(a,21,'双翼十字に当たった')
      this.sound.effect('roar')
    }
    if(m.left<=-recovery){
      this.press=null
      this.turn++
      this.cycle=2.4
    }
  }
  volley(p){
    const head=this.wyrm.head
    for(let i=1-this.phase;i<this.phase;i++){
      const velocity=new V(p.x,p.y+.75,p.z).sub(head).normalize().applyAxisAngle(axis,i*.24).multiplyScalar(this.phase===1?13:16)
      this.shots.push({pos:head.clone(),velocity,life:5})
    }
    this.sound.effect('roar')
  }
  mark(p){
    const n=this.phase===1?1:5
    for(let i=0;i<n;i++){
      const a=i*Math.PI*.5+this.turn*.65
      const x=p.x+(i?Math.sin(a)*5:0),z=p.z+(i?Math.cos(a)*5:0)
      let y=Math.min(63,Math.floor(p.y+1))
      while(y>0&&!blocked(p.world,x,y,z))y--
      this.zones.push({x,y:y+1.035,z,life:starTime,r:i?2.1:2.85})
    }
    this.sound.effect('warn')
  }
  update(p,dt){
    this.members=[p,...this.visitors]
    if(!this.replica)tickTrial(this.save,dt)
    this.clock+=dt
    this.kick=Math.max(0,this.kick-dt*5)
    this.fxAnim.update(dt)
    this.hero.tick(p,dt)
    this.area.tick(p,dt,!this.replica)
    if(this.area.ruins)for(const s of this.area.list)s.hidden=!this.save.quest
    this.hit=Math.max(0,this.hit-dt*5)
    for(let i=this.labels.length-1;i>=0;i--)if((this.labels[i].age+=dt)>.94)this.labels.splice(i,1)
    for(let i=this.beams.length-1;i>=0;i--)if((this.beams[i].life-=dt)<=0)this.beams.splice(i,1)
    if(this.replica)return
    for(const other of this.visitors)other.hero.tick(other,dt)
    if(!this.root.visible){
      this.spirits.tick(p,this.save,this.clock,dt,this)
      return
    }
    if(!this.hp){
      if(this.death<1){
        this.death=clamp(this.death+dt*.56)
        this.pose()
      }
      return
    }
    const t=this.clock
    const a=t*.42
    p=this.closest(this.center,p)
    if(this.dragon.down>0){
      this.dragon.down=Math.max(0,this.dragon.down-dt)
      temp.set(p.x-3*Math.sin(p.yaw),Math.max(11.78,p.y+1.78),p.z-3*Math.cos(p.yaw))
      this.center.lerp(temp,1-Math.exp(-dt*3.7))
      this.yaw=Math.atan2(this.center.x-p.x,this.center.z-p.z)
      this.pose();return
    }
    const near=Math.hypot(p.x-.5,p.z-.5)<40
    // Volley → falling stars → twin wings. Once locked, finish even if
    // the closest player changes or leaves the arena.
    const move=this.turn%3
    if(!this.press&&near)this.cycle-=dt
    if(this.press||(near&&move===2&&this.cycle<=windTime)){
      this.wingPress(p,this.press?dt:windTime-this.cycle)
    }else{
      const body=this.center
      const diving=move===1&&this.cycle>1.2
      temp.set(.5+Math.sin(a)*10*clamp(t/3),16+1.6*Math.sin(t*1.1)+1.1*Math.sin(2*a),.5-5.5*Math.cos(a*.88))
      if(diving)temp.set(p.x-3.6*Math.sin(p.yaw),Math.max(11.78,p.y+1.82),p.z-3.6*Math.cos(p.yaw))
      body.lerp(temp,1-Math.exp(-dt*(diving?2.75:3.9)))
      this.yaw=Math.atan2(body.x-p.x,body.z-p.z)
      if(near){
        this.charge=clamp(1-this.cycle/windTime)
        if(this.cycle<=0){
          this.turn++
          if(move===1)this.mark(p)
          else this.volley(p)
          this.cycle=(this.phase===1?3.9:2.85)-.21*this.save.tier
          if(move===1)this.cycle=Math.max(this.cycle,starTime+windTime+.2)
        }
      }else this.charge=0
    }
    this.pose()
    for(let i=this.shots.length-1;i>=0;i--){
      const {pos,velocity}=this.shots[i]
      const steps=Math.ceil(dt*64)
      let active=(this.shots[i].life-=dt)>0
      for(let s=0;active&&s<steps;s++){
        pos.addScaledVector(velocity,dt/steps)
        if(blocked(p.world,pos.x,pos.y,pos.z))active=false
        else for(const a of this.members)if(Math.hypot(pos.x-a.x,pos.z-a.z)<.93&&pos.y>a.y-.44&&pos.y<a.y+2.2){
          this.injure(a,16,'星竜の火球に当たった');active=false;break
        }
      }
      if(!active){
        this.view.burst(pos.x-.5,pos.y-.5,pos.z-.5,12,true)
        this.shots.splice(i,1)
      }
    }
    for(let i=this.zones.length-1;i>=0;i--){
      const zone=this.zones[i],{x,y,z,r}=zone
      if((zone.life-=dt)<=0){
        for(const a of this.members)if(Math.hypot(a.x-x,a.z-z)<r+.18&&Math.abs(a.y-y)<3.2)this.injure(a,23,'降り注ぐ星に当たった')
        this.view.burst(x-.5,y,z-.5,8,true)
        this.zones.splice(i,1)
      }
    }
  }
  draw(t,p=this.members[0]||{x:.5,y:13,z:27.5}){
    this.gate.draw(t)
    this.area.art.draw(this.area,t,p)
    this.fxAnim.draw()
    this.spirits.draw(t)
    const {fx,rings}=this
    fx.count=rings.count=0
    const orb=(x,y,z,s,hue)=>{
      obj.position.set(x,y,z);obj.scale.setScalar(s);obj.rotation.set(t*6,.8,t*4)
      add(fx,hue)
    }
    for(const {pos,velocity} of this.shots){
      for(let i=0;i<9;i++){
        temp.copy(pos).addScaledVector(velocity,-i*.036)
        orb(temp.x,temp.y,temp.z,.79-i*.079,i===0?0xfffaaa:i<4?0xff9a2d:0xff3929)
      }
    }
    for(const {x,y,z,r,life} of this.zones){
      obj.rotation.set(-Math.PI/2,0,0);obj.position.set(x,y,z)
      obj.scale.setScalar(r);add(rings,0xff392a)
      obj.scale.setScalar(r*life/starTime);add(rings,0xffec67)
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6+t
        orb(x+Math.sin(a)*r,y+.24+.21*Math.sin(i+t*6),z+Math.cos(a)*r,.21,0xff7238)
      }
      orb(x,y+life*life*8,z,1.2,0xff6935)
    }
    if(this.press)drawPress(this.press,(x,y,z,yaw,w,h,l,c)=>{
      obj.position.set(x,y,z);obj.rotation.set(0,yaw,0);obj.scale.set(w,h,l)
      add(fx,c)
    },this.view.steady)
    this.view.beam=this.beams[0]
    if(this.view.beam){
      const {end,life,weak}=this.view.beam
      const r=.03+(.24-life)*2.9
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4+t*3
        orb(end.x+Math.sin(a)*r,end.y+Math.cos(a)*r,end.z+.4*Math.sin(a*2)*r,life*.55,weak?0xffeb7e:0x76fffc)
      }
    }
    if(this.death>0&&this.death<1){
      for(let i=0;i<88;i++){
        const a=2.4*i,r=this.death*(2+i%9)
        orb(this.center.x+Math.sin(a)*r,this.center.y+(i%15-4)*this.death,this.center.z+Math.cos(a)*r,.4*(1-this.death),i%2?0xffe485:0x80ffff)
      }
    }
    finish(fx);finish(rings)
  }
}
