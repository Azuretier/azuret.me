import {Quaternion} from 'three'

const tau=Math.PI*2
const upper=10.32,shin=7.42,sole=2.26,reach=upper+shin
const sat=x=>Math.max(0,Math.min(1,x))
const ease=x=>x*x*(3-2*x)
const cadence=speed=>Math.min(speed*1.86,1.22+.525*speed)

// Feet move back at travel speed for the planted part of the cycle.
// A cubic return keeps the velocity continuous at toe-off and touch-down.
function trace(leg,phase,duty,extent,pace){
  const u=sat((phase-duty)/(1-duty))
  const turn=2*(1-duty)/duty
  const d=phase<duty?1-2*phase/duty:2*ease(u)-1-turn*u*(1-u)*(1-2*u)
  const wave=Math.sin(Math.PI*u)
  leg.travel=d*extent
  leg.lift=(4.7+4.2*pace)*wave*wave
  leg.roll=-.6*wave*wave*Math.sin(tau*u)
  leg.planted=phase<duty
}

// Solve an articulated leg without stretching the hip-to-knee or shin.
// Boot pitch is independent of knee flex so a planted sole stays level.
function legPose(leg,drop,amount){
  const {thigh,knee,ankle,travel,lift,roll}=leg
  const h=drop-lift
  const d=Math.max(upper-shin+.01,Math.min(reach,Math.hypot(h,travel)))
  const beta=-Math.acos(Math.max(-1,Math.min(1,(d*d-upper*upper-shin*shin)/(2*upper*shin))))
  const alpha=Math.atan2(travel,h)-Math.atan2(shin*Math.sin(beta),upper+shin*Math.cos(beta))
  thigh.rotation.x+=(alpha-thigh.rotation.x)*amount
  knee.rotation.x+=(beta-knee.rotation.x)*amount
  ankle.rotation.x=(roll-alpha-beta)*amount
}

export class Stride{
  constructor(){
    this.turn=0;this.sign=1
    this.x=this.y=this.z=0
    this.weight=this.land=this.fall=this.rise=this.twist=0
    this.airtime=0
  }
  update(avatar,p,dt,first){
    const speed=Math.min(8,p.speed),rate=cadence(speed)
    const x=Number.isFinite(p.vx)?p.vx:p.x-this.x
    const z=Number.isFinite(p.vz)?p.vz:p.z-this.z
    const vy=p.remote?first||!dt?0:(p.y-this.y)/dt:p.vy||0
    this.x=p.x;this.y=p.y;this.z=p.z
    const length=Math.hypot(x,z)
    const k=first||!dt?1:1-Math.exp(-dt*16)
    const active=sat(speed/.55)*sat(1-avatar.air-avatar.fly-avatar.swim)
    let goal=0
    if(active>.005&&length>.0001&&!(p.remote&&first)){
      const dx=(x*Math.cos(p.yaw)-z*Math.sin(p.yaw))/length
      const fwd=(-z*Math.cos(p.yaw)-x*Math.sin(p.yaw))/length
      // A backwards step is preferable to a full turn. Hysteresis prevents
      // strafe inputs near a right angle from constantly swapping feet.
      if(fwd<-.32)this.sign=-1
      else if(fwd>.14)this.sign=1
      goal=Math.atan2(-dx*this.sign,fwd*this.sign)
    }else if(speed<.05)this.sign=1
    this.turn+=(goal*active-this.turn)*k
    this.weight+=(active-this.weight)*k
    const inAir=!p.grounded&&!p.flying&&p.world.sea-p.y<=1
    this.airtime=inAir?this.airtime+dt:0
    const extra=inAir&&(p.airJump===false||p.remote&&this.airtime>.32&&vy>3)
    this.twist+=((extra?1:0)-this.twist)*k
    this.rise+=(Math.min(1,Math.max(-1,vy/9))-this.rise)*k
    if(first||dt===0)this.land=this.fall=0
    else if(inAir)this.fall=Math.max(0,-vy)
    else if(p.grounded&&this.fall>3){
      this.land=sat((this.fall-3)/14);this.fall=0
    }else this.fall=0
    this.land*=Math.exp(-dt*11)
    avatar.step+=dt*rate*Math.PI
    if(rate>.02){
      this.duty=Math.min(.54,Math.max(.2,(.36+.24*sat(speed/5))*rate/(2*speed)))
      this.extent=this.sign*speed*32*this.duty/rate
    }
  }
  pose(avatar,q){
    const {hips,chest,head,limbs}=avatar
    const free=1-(q?.hold||0)
    const air=avatar.air*free
    if(air>.001){
      const tuck=sat((this.rise+.73)*.86)
      const coil=this.twist*tuck*air
      hips.rotation.y+=.82*coil
      hips.rotation.z-=.19*coil
      chest.rotation.x-=(.22*this.rise+.13*tuck)*air
      chest.rotation.y-=.53*coil
      head.rotation.y-=.29*coil
      head.rotation.x+=.15*air*this.rise
      for(const {s,thigh,knee,ankle,arm} of limbs){
        thigh.rotation.x+=air*((s===1?.53:.25)*tuck-.18)+coil*.27
        knee.rotation.x-=air*(.52*tuck-.21)+coil*.23
        ankle.rotation.x+=air*(.09+.21*this.rise)
        if(s<0)arm.rotation.z-=air*(.38-.21*this.rise)
      }
    }
    const weight=this.weight*free
    if(weight<.001&&!this.land)return
    const twist=(this.turn-hips.rotation.y*.84)*weight
    hips.rotation.y+=twist
    chest.rotation.y-=twist*.69
    head.rotation.y-=twist*.31
    const lean=weight*Math.sin(twist)*.13
    chest.rotation.z+=lean
    head.rotation.z-=lean*.75
    const duty=this.duty||.5,extent=this.extent||0,pace=avatar.run
    const cycle=avatar.step/tau+.5*duty
    const landing=this.land*free
    const amount=Math.max(weight,landing)
    let drop=reach-.67-1.62*pace+Math.cos(2*avatar.step)*.79*pace-2.6*landing
    for(const leg of limbs){
      trace(leg,(cycle+(leg.s===1?.5:0))%1,duty,extent,pace)
      leg.lift*=weight
      leg.travel*=weight
      leg.roll*=weight
      drop=Math.min(drop,Math.sqrt(Math.max(.01,reach*reach-leg.travel*leg.travel))+.75*leg.lift-.08)
    }
    hips.position.y+=(drop+sole-hips.position.y)*amount
    chest.rotation.x-=.15*landing
    for(const leg of limbs)legPose(leg,drop,amount)
  }
}

// Save only the last displayed joint rotations when an action is cancelled
// or chained. No pose history is needed on regular animation frames.
export class Transition{
  constructor(avatar){
    this.joints=[avatar.hips,avatar.chest,avatar.head,avatar.grip,...avatar.ribbon,...avatar.coat]
    for(const leg of avatar.limbs)this.joints.push(leg.arm,leg.elbow,leg.thigh,leg.knee,leg.ankle)
    this.source=this.joints.map(()=>new Quaternion())
    this.duration=this.left=0
  }
  start(p,avatar,dt,first){
    const m=p.motion
    const changed=m?.type!==this.type||m?.job!==this.job||m?.step!==this.step||
      p.equipment!==this.gear||m&&m.t<this.time-.14
    if(first||dt===0||dt>.11)this.left=0
    else if(changed){
      for(let i=0;i<this.joints.length;i++)this.source[i].copy(this.joints[i].quaternion)
      this.height=avatar.hips.position.y
      this.duration=this.left=m?Math.min(.092,m.duration*(m.frames?.[0]??.17)*.81):.092
    }
    this.type=m?.type;this.job=m?.job;this.time=m?.t;this.step=m?.step;this.gear=p.equipment
  }
  apply(avatar,dt){
    if(this.left<=0)return
    this.left=Math.max(0,this.left-dt)
    const mix=ease(this.left/this.duration)
    for(let i=0;i<this.joints.length;i++)this.joints[i].quaternion.slerp(this.source[i],mix)
    avatar.hips.position.y+=(this.height-avatar.hips.position.y)*mix
  }
}
