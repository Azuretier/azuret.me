import {Vector3 as V,Matrix4,Quaternion,Euler} from 'three'

const up=new V(0,1,0),bone=new V(),pole=new V(),normal=new V(),third=new V()
const upper=new V(),lower=new V(),matrix=new Matrix4()
const armQ=new Quaternion(),elbowQ=new Quaternion(),relative=new Quaternion(),itemQ=new Quaternion()
const left=new V(),right=new V(),shaft=new V(),orientation=new Euler()
const clamp=n=>Math.min(1,Math.max(0,n))
const smooth=n=>{const t=clamp(n);return t*t*(3-2*t)}

// Each contact in a multi-shot clip pulls the string and releases on its
// hit frame. The same continuous curve drives the skeleton and the mesh.
export function tension(m){
  if(!m||m.job!==5||!m.frames?.length)return 0
  const {t,frames}=m
  let draw=0,previous=0
  for(const at of frames){
    const width=Math.max(.018,at-previous)
    draw=Math.max(draw,smooth((t-previous)/width*1.24)*(1-smooth((t-at+.007)/Math.min(.077,width*.5))))
    previous=at
  }
  return draw
}
export function flex(x,y){
  return 12*Math.max(0,1-Math.abs(y)/23)*Number(x<=-11.4)+2.2*smooth((Math.abs(y)/27-.4)/.6)
}

// Solve shoulder, elbow and wrist in chest-local units. The elbow pole
// keeps the joints on the outside of the coat when the wrist crosses the
// chest. Never stretch the segments or snap through full extension.
function reach({arm,elbow,s},target,amount){
  const a=7.95,b=7.38
  bone.subVectors(target,arm.position)
  const length=Math.min(a+b-.05,Math.max(.74,bone.length()))
  bone.normalize()
  const projection=(length*length+a*a-b*b)/(2*length)
  const height=Math.sqrt(Math.max(0,a*a-projection*projection))
  pole.set(s*.84,-1,.37)
  pole.addScaledVector(bone,-pole.dot(bone)).normalize()
  upper.copy(bone).multiplyScalar(projection).addScaledVector(pole,height)
  lower.copy(bone).multiplyScalar(length).sub(upper).normalize()
  upper.normalize()
  normal.crossVectors(upper,lower).normalize()
  third.crossVectors(normal,upper.negate())
  armQ.setFromRotationMatrix(matrix.makeBasis(normal,upper,third))
  third.crossVectors(normal,lower.negate())
  elbowQ.setFromRotationMatrix(matrix.makeBasis(normal,lower,third))
  relative.copy(armQ).invert().multiply(elbowQ)
  arm.quaternion.slerp(armQ,amount)
  elbow.quaternion.slerp(relative,amount)
}
export function coordinate(avatar,m,q,pitch){
  const {job,hold,dodge,follow,dive,prep,impact,plunge,special,index}=q
  if(!hold||dodge||!(job===5||job===3||job===4))return
  if(job===5){
    const pull=tension(m)
    right.set(14.1,14.64+3.4*pitch+.4*impact,-9.73-.85*pull)
    itemQ.setFromEuler(orientation.set(.08,.62,.44*pitch-.05,'YXZ'))
    left.set(-.84*(12+12*pull),0,0).applyQuaternion(itemQ).add(right)
  }else{
    if(job===4||plunge){
      const fall=plunge?dive:follow
      const a=fall*1.97-.37
      shaft.set(-.46,Math.cos(a),-Math.sin(a)).normalize()
      right.set(2.4,15.1+prep*3.2-4.9*fall,-6.8+2.92*fall)
      left.copy(right).addScaledVector(shaft,7.35)
    }else{
      const sweep=index===1?1.08*(.54-follow):0
      shaft.set(-.49+sweep,special?.03+.98*follow:pitch+.12*prep,-1).normalize()
      right.set(2.45-1.26*impact,12.07+1.95*impact,-1.96-2.09*impact+prep*2.15)
      left.copy(right).addScaledVector(shaft,9.4)
    }
    itemQ.setFromUnitVectors(up,shaft)
  }
  reach(avatar.limbs[0],left,hold)
  reach(avatar.limbs[1],right,hold)
  relative.copy(elbowQ).invert().multiply(itemQ)
  avatar.grip.quaternion.slerp(relative,hold)
}
