import {Vector3 as V} from 'three'
import {Avatar} from './avatar.js'
import {Journey} from './journey.js'
import {GRAVITY,TERMINAL_SPEED} from './player.js'
import {HALF,HEIGHT} from './world.js'
const tau=Math.PI*2
export const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b
export const q=x=>Math.round(x*1000)/1000
const xyz=v=>[q(v.x),q(v.y),q(v.z)]
const name=seat=>seat===1?'ホスト':'旅人 '+seat
const el=(type,style,parent)=>{
  const node=document.createElement(type);node.className=style;parent.append(node)
  return node
}
export const pose=p=>[...xyz(p),q(p.yaw%tau),q(p.pitch),q(p.speed),+p.grounded+2*p.flying,q(p.actionTime)]
export function validPose(data){
  if(!Array.isArray(data)||data.length!==8||!data.every(Number.isFinite))return false
  const [x,y,z,yaw,pitch,speed,flags,action]=data
  return Math.abs(x)<HALF&&Math.abs(z)<HALF&&y>=0&&y<=HEIGHT+12&&Math.abs(yaw)<=tau+.001&&Math.abs(pitch)<1.58&&
    speed>=0&&speed<=64&&int(flags,0,3)&&action>=0&&action<=.34
}
export function intersects(p,x,y,z){
  return Math.abs(p.x-x-.5)<.804&&Math.abs(p.z-z-.5)<.804&&p.y+1.8>y&&p.y<y+1
}
// The host keeps independent inventories and survival state for each visitor.
export class Peer{
  constructor(seat,view,run,authority){
    this.id=seat;this.view=view;this.remote=true
    this.avatar=new Avatar(view.actors,view.u)
    this.tag=el('div','ally',document.getElementById('hud'))
    this.tag.hidden=true
    this.tag.textContent=name(seat)
    this.dest=new V();this.labelPt=new V()
    this.visual=Object.create(this)
    this.sessions=[]
    this.init(run,authority)
  }
  init(run,authority){
    this.authority=authority;this.world=this.view.world
    this.initial=false;this.avatar.root.visible=false;this.tag.hidden=true
    ;[this.x,this.y,this.z]=this.world.spawn
    this.dest.set(this.x,this.y,this.z)
    this.apex=this.y;this.impactSpeed=0
    this.speed=this.yaw=this.pitch=this.yawGoal=this.pitchGoal=this.actionTime=0
    this.grounded=true;this.flying=false
    this.run=this.sessions[run.mode]??=new Journey({survival:run.survival})
    this.run.resetHazards()
    this.at=performance.now();this.nextEdit=0
    this.ready=false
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
    const speed=Math.min(TERMINAL_SPEED,Math.sqrt(2*GRAVITY*height))
    this.impactSpeed=Math.max(this.impactSpeed,speed)
  }
  accept(data,snap=false){
    if(!validPose(data))return false
    const [x,y,z,yaw,pitch,speed,flags,action]=data
    if(this.authority&&this.run.survival&&(flags&2))return false
    if(this.authority&&snap&&Math.hypot(x-this.world.spawn[0],z-this.world.spawn[2])>3)return false
    const now=performance.now()
    if(this.authority&&this.initial&&!snap){
      const dt=Math.min(2.5,(now-this.at)*.001)
      if(Math.hypot(this.dest.x-x,this.dest.y-y,this.dest.z-z)>dt*46+4.6)return false
    }
    if(this.authority&&(this.world.get(Math.floor(x),Math.floor(y+.1),Math.floor(z))||
        this.world.get(Math.floor(x),Math.floor(y+1.37),Math.floor(z))))return false
    if(this.authority)this.landing(y,!!(flags&1),snap)
    this.at=now
    this.dest.set(x,y,z);this.yawGoal=yaw;this.pitchGoal=pitch
    this.grounded=!!(flags&1);this.flying=!!(flags&2)
    this.speed=speed;this.actionTime=action
    if(!this.initial||snap||Math.hypot(x-this.x,y-this.y,z-this.z)>8){
      Object.assign(this.visual,{x,y,z,yaw,pitch})
    }
    if(this.authority||!this.initial||snap||Math.hypot(x-this.x,y-this.y,z-this.z)>8){
      this.x=x;this.y=y;this.z=z;this.yaw=yaw;this.pitch=pitch
    }
    this.initial=true
    return true
  }
  update(dt,t){
    if(!this.initial)return
    this.actionTime=Math.max(0,this.actionTime-dt)
    // Keep authoritative coordinates exact for edits while smoothing the rig
    // on the host as well as all other participants.
    const v=this.authority?this.visual:this
    const s=1-Math.exp(-dt*20)
    v.x+=(this.dest.x-v.x)*s;v.y+=(this.dest.y-v.y)*s;v.z+=(this.dest.z-v.z)*s
    v.pitch+=(this.pitchGoal-v.pitch)*s
    v.yaw+=Math.atan2(Math.sin(this.yawGoal-v.yaw),Math.cos(this.yawGoal-v.yaw))*s
    const cam=this.view.camera
    const far=cam.position.distanceToSquared(this.dest)>68*68
    const show=!far&&Math.hypot(cam.position.x-v.x,cam.position.z-v.z,cam.position.y-v.eyeY)>.55
    this.avatar.root.visible=show
    this.avatar.update(v,dt,t,show)
    this.labelPt.set(v.x,v.y+2.26,v.z).project(cam)
    const {x,y,z}=this.labelPt
    this.tag.hidden=!show||z>=1||z<0||Math.abs(x)>.95||Math.abs(y)>.91
    if(!this.tag.hidden){
      this.tag.style.transform='translate('+Math.round((1+x)*innerWidth*.5)+'px,'+Math.round((1-y)*innerHeight*.5)+'px) translate(-50%,-100%)'
    }
  }
  destroy(){
    this.tag.remove()
    this.avatar.dispose()
  }
}
