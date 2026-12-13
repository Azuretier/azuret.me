import {Vector3 as V} from 'three'
import {Avatar} from './avatar.js'
import {advanceSip} from './vials.js'
import {Equipment} from './equipment.js'
import {Journey} from './journey.js'
import {relics,roleOf,jobs} from './catalog.js'
import {Hero} from './hero.js'
import {GRAVITY,TERMINAL_SPEED} from './player.js'
import {HALF,HEIGHT} from './world.js'
const tau=Math.PI*2
const motions=['attack','dodge','skill','counter','burst','plunge','relay','spell']
export const num=(x,a,b,fallback=0)=>Number.isFinite(x)?Math.min(b,Math.max(a,x)):fallback
export const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b
export const q=x=>Math.round(x*1000)/1000
export const xyz=v=>[q(v.x),q(v.y),q(v.z)]
export const validVec=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<240)
export const point=v=>new V(...v)
const name=seat=>seat===1?'ホスト':'旅人 '+seat
const el=(type,style,parent)=>{
  const node=document.createElement(type);node.className=style;parent.append(node)
  return node
}
export const pose=p=>[...xyz(p),q(p.yaw%tau),q(p.pitch),q(p.speed),+p.grounded+2*p.flying,p.equipment]
export function packMotion(m){
  return !m?null:[motions.indexOf(m.type),q(m.t),m.duration,m.step,m.job,q(m.dir%tau),m.frames]
}
function animation(data){
  if(!Array.isArray(data))return null
  const [type,t,duration,step,job,dir,frames]=data
  if(!int(type,0,motions.length-1)||!int(step,0,3)||!int(job,0,5)||!Array.isArray(frames)||frames.length>8||!frames.every(n=>Number.isFinite(n)&&n>=0&&n<=1))return null
  return {type:motions[type],t:num(t,0,1),duration:num(duration,.15,2,.5),step,job,dir:num(dir,-tau,tau),frames}
}
export function validPose(data){
  if(!Array.isArray(data)||data.length!==8||!data.every(Number.isFinite))return false
  const [x,y,z,yaw,pitch,speed,flags,equip]=data
  return Math.abs(x)<HALF&&Math.abs(z)<HALF&&y>=0&&y<=HEIGHT+12&&Math.abs(yaw)<=tau+.001&&Math.abs(pitch)<1.58&&
    speed>=0&&speed<=64&&int(flags,0,3)&&int(equip,-1,relics.length-1)
}
export function intersects(p,x,y,z){
  return Math.abs(p.x-x-.5)<.804&&Math.abs(p.z-z-.5)<.804&&p.y+1.8>y&&p.y<y+1
}
// Each guest has a separate character sheet for health, energy and consumed
// blocks. The host owns the shared progression, quest, and recipe unlocks.
export function inherit(run,visitor){
  const id=visitor.equipment
  const local=visitor.hero.run
  local.victories=run.victories;local.mastery=run.mastery
  local.upgrade=run.upgrade
  local.kit.crafted=run.kit.crafted
  if(id>=0&&local.owns(id)){local.changeJob(roleOf(id));local.equip(id)}
}
export class Peer{
  constructor(seat,view,enc,run,authority){
    this.id=seat;this.view=view;this.enc=enc;this.remote=true
    this.avatar=new Avatar(view.actors,view.u)
    this.gear=new Equipment(view.actors,view.u)
    this.camera=0;this.keys=new Set()
    this.tag=el('div','ally',document.getElementById('hud'))
    this.tag.hidden=true
    this.tagName=el('span','',this.tag)
    this.hpBar=el('b','',this.tag)
    this.dest=new V();this.labelPt=new V()
    this.visual=Object.create(this)
    this.sessions=[]
    this.init(run,authority)
  }
  init(run,authority){
    this.run=run;this.authority=authority;this.world=this.view.world
    this.initial=false;this.health=100
    ;[this.x,this.y,this.z]=this.world.spawn
    this.dest.set(this.x,this.y,this.z)
    this.apex=this.y;this.impactSpeed=0
    this.speed=this.vy=this.yaw=this.pitch=this.yawGoal=this.pitchGoal=this.actionTime=this.slashTime=this.bob=0
    this.gait=0;this.sip=null;this.motion=null;this.grounded=true;this.flying=false
    this.equipment=0;this.crowned=run.won
    const sheet=this.sessions[run.mode]??=new Journey({adventure:run.adventure,survival:run.survival})
    sheet.rift=run.rift;sheet.resetHazards()
    this.hero=new Hero(this.enc,sheet)
    inherit(run,this)
    this.at=performance.now();this.nextEdit=0
    this.airJump=true;this.ready=false;this.recall=0
  }
  get eyeY(){return this.y+1.625}
  get underwater(){return this.eyeY<this.world.sea}
  landing(y,onGround,snap){
    // Derive the impact from the descent, independent of network jitter.
    // The client never supplies damage or an impact velocity.
    if(snap||!this.initial||y<this.world.sea||this.flying){
      this.apex=y;this.impactSpeed=0
      return
    }
    if(this.grounded)this.apex=this.y
    if(y>this.y+.001)this.apex=y
    if(!onGround)return
    const height=Math.max(0,this.apex-y)
    this.apex=y
    if(this.motion?.type==='plunge')return
    const speed=Math.min(TERMINAL_SPEED,Math.sqrt(2*GRAVITY*height))
    this.impactSpeed=Math.max(this.impactSpeed,speed)
  }
  accept(data,clip,health,snap=false){
    if(!validPose(data))return false
    const [x,y,z,yaw,pitch,speed,flags,equip]=data
    if(this.authority&&(!this.run.owns(equip)&&equip!==-1||this.run.mortal&&(flags&2)))return false
    if(this.authority&&snap&&Math.hypot(x-this.world.spawn[0],z-this.world.spawn[2])>3)return false
    const now=performance.now()
    if(this.authority&&this.initial&&!snap){
      const dt=Math.min(2.5,(now-this.at)*.001)
      if(Math.hypot(this.dest.x-x,this.dest.y-y,this.dest.z-z)>dt*46+4.6)return false
      this.vy=(y-this.dest.y)/Math.max(.02,dt)
    }
    if(this.authority&&(this.world.get(Math.floor(x),Math.floor(y+.1),Math.floor(z))||
        this.world.get(Math.floor(x),Math.floor(y+1.37),Math.floor(z))))return false
    if(this.authority)this.landing(y,!!(flags&1),snap)
    this.at=now
    this.dest.set(x,y,z);this.yawGoal=yaw;this.pitchGoal=pitch
    this.grounded=!!(flags&1);this.flying=!!(flags&2)
    this.speed=speed;this.equipment=equip;this.crowned=this.run.won
    if(equip>=0)this.role=roleOf(equip)
    if(!this.initial||snap||Math.hypot(x-this.x,y-this.y,z-this.z)>8){
      Object.assign(this.visual,{x,y,z,yaw,pitch})
    }
    if(this.authority||!this.initial||snap||Math.hypot(x-this.x,y-this.y,z-this.z)>8){
      this.x=x;this.y=y;this.z=z;this.yaw=yaw;this.pitch=pitch
    }
    if(this.authority)inherit(this.run,this)
    else{
      this.motion=animation(clip);this.health=num(health,0,100,100)
    }
    this.initial=true
    return true
  }
  update(dt,t){
    if(!this.initial)return
    this.actionTime=Math.max(0,this.actionTime-dt)
    this.gait+=Math.min(this.speed,8)*dt*2.4
    // Keep authoritative coordinates exact for hits while smoothing the rig
    // on the host as well as all other participants.
    advanceSip(this,dt)
    const v=this.authority?this.visual:this
    const s=1-Math.exp(-dt*20)
    v.x+=(this.dest.x-v.x)*s;v.y+=(this.dest.y-v.y)*s;v.z+=(this.dest.z-v.z)*s
    v.pitch+=(this.pitchGoal-v.pitch)*s
    v.yaw+=Math.atan2(Math.sin(this.yawGoal-v.yaw),Math.cos(this.yawGoal-v.yaw))*s
    if(!this.authority){
      if(this.motion)this.motion.t=Math.min(1,this.motion.t+dt/this.motion.duration)
    }else this.health=this.hero.run.hp
    const cam=this.view.camera
    const far=cam.position.distanceToSquared(this.dest)>68*68
    const show=!far&&Math.hypot(cam.position.x-v.x,cam.position.z-v.z,cam.position.y-v.eyeY)>.55
    this.avatar.update(v,dt,t,show,this.crowned)
    this.gear.update(v,this.avatar,show,cam.aspect,dt,t,!show)
    this.labelPt.set(v.x,v.y+2.26,v.z).project(cam)
    const {x,y,z}=this.labelPt
    this.tag.hidden=!show||z>=1||z<0||Math.abs(x)>.95||Math.abs(y)>.91
    if(!this.tag.hidden){
      const text=name(this.id)+'　'+(jobs[roleOf(this.equipment)]?.name||'建築')
      if(this.tagName.textContent!==text)this.tagName.textContent=text
      this.tag.style.transform='translate('+Math.round((1+x)*innerWidth*.5)+'px,'+Math.round((1-y)*innerHeight*.5)+'px) translate(-50%,-100%)'
      this.hpBar.style.transform='scaleX('+this.health/100+')'
    }
  }
  destroy(){
    this.tag.remove()
    const parts=[this.avatar.mesh,this.avatar.shadow,this.gear.glove,this.gear.item,this.gear.vial,this.gear.ribbon.mesh]
    const materials=new Set([this.gear.material])
    for(const obj of parts)if(obj){
      obj.removeFromParent()
      if(obj.isInstancedMesh)obj.dispose()
      if(obj!==this.gear.item)obj.geometry.dispose()
      materials.add(obj.material)
    }
    for(const item of this.gear.cache)item?.dispose()
    for(const m of materials)m.dispose()
  }
}
