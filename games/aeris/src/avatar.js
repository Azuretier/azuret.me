import * as T from 'three'
import {cutAngle} from './equipment.js'
import {roleOf} from './catalog.js'
import {animate,palette} from './motion.js'
import {Stride,Transition} from './stride.js'
import {wardrobe} from './wardrobe.js'

// A small transform rig drives one instanced mesh, including the scarf,
// compass and crown. Model coordinates are 32 units per world block.
const vertexShader = `
  attribute float radiance;
  uniform vec3 uSun;
  uniform float uNight,uDusk,uRift;
  varying vec3 tint;
  varying vec3 local;
  varying float faceSize;
  void main(){
    mat4 transform=modelMatrix*instanceMatrix;
    vec4 pos=transform*vec4(position,1.);
    vec3 n=normalize(mat3(transform)*normal);
    float key=max(0.,dot(n,uSun));
    vec3 fill=vec3(.72,.75,.88)+.17*n.y+.084*n.x;
    vec3 sun=mix(vec3(.39,.36,.29),vec3(.58,.37,.14),uDusk);
    vec3 light=mix(fill+sun*key,fill*vec3(.65,.83,.99)+vec3(.21,.32,.44)*key,uNight);
    float rim=1.-abs(dot(n,normalize(cameraPosition-pos.xyz)));
    light+=uRift*(vec3(.26,.014,.052)*(1.-n.y)+vec3(.09,0.,.18)*rim);
    tint=instanceColor*mix(light,vec3(1.26),radiance)+mix(vec3(.20,.20,.19),vec3(.47,.16,.25),uRift)*rim*rim*rim;
    local=position;
    faceSize=length(instanceMatrix[0].xyz)+length(instanceMatrix[1].xyz)+length(instanceMatrix[2].xyz);
    gl_Position=projectionMatrix*viewMatrix*pos;
  }`
const fragmentShader = `
  varying vec3 tint;
  varying vec3 local;
  varying float faceSize;
  void main(){
    vec3 cell=floor(local*max(3.,floor(faceSize*.32)));
    float hue=fract(dot(cell,vec3(.45,.767,.611)));
    vec3 a=abs(local);
    float edge=max(min(a.x,a.y),min(a.z,max(a.x,a.y)));
    float shade=1.-smoothstep(.444,.5,edge)*.13;
    gl_FragColor=vec4(tint*shade*(.966+.066*hue),1.);
  }`

// One plane per supporting voxel prevents a floating shadow on cliff edges.
function contactShadow(){
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{feet:{value:new T.Vector3()}},
    vertexShader:`
      varying vec3 delta;
      uniform vec3 feet;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        delta=feet-p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 delta;
      void main(){
        float h=max(0.,delta.y);
        float r=length(delta.xz)/(.49+.09*h);
        float a=(1.-smoothstep(.0,1.,r))*.48/(1.+h*1.8);
        gl_FragColor=vec4(.041,.054,.108,a*(1.-smoothstep(2.,4.,h)));
      }`
  })
  const shade=new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI/2),mat,9)
  shade.frustumCulled=false
  shade.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return shade
}

const brass=0xf8b644, gold=0xffdf80, copper=0xc3662f, strap=0x693d35, leather=0x965134
const ink=0x182138, navy=0x243453, slate=0x3c5271, ivory=0xffeed0
const teal=0x128792, mint=0x36d4bf, petrol=0x155364, silk=0xff8b24, gem=0x5ffffb
const hair=0x302638, lock=0x493247, glint=0x704358, skin=0xf7b87e
const joint=(parent,x,y,z)=>{
  const j=new T.Object3D()
  j.position.set(x,y,z)
  parent.add(j)
  return j
}
const ease=(a,b,s)=>a+(b-a)*s

// Two-link solve in chest space. The open rim follows the mouth while
// head tracking, locomotion and blending into another action remain live.
const up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0)
const reach=new T.Vector3(),pole=new T.Vector3(),neck=new T.Vector3()
const elbowAt=new T.Vector3(),lower=new T.Vector3()
const upperQ=new T.Quaternion(),lowerQ=new T.Quaternion(),gripQ=new T.Quaternion()
function drinkPose(rig,sip){
  const {arm,elbow}=rig.limbs[0],{head,palm}=rig,{lift,tilt}=sip
  head.rotation.x+=.16*tilt
  head.rotation.y+=.14*lift
  const a=-elbow.position.y,b=-palm.position.y
  neck.set(.42+.32*tilt,.96-.98*tilt,.35+.34*tilt).normalize()
  reach.set(-.32,2.32,-7.22).applyQuaternion(head.quaternion).add(head.position)
  reach.x-=2.7*(1-tilt)
  reach.y-=2*(1-tilt)
  reach.z-=2.6*(1-tilt)
  reach.addScaledVector(neck,-.68*10.13).sub(arm.position)
  const d=T.MathUtils.clamp(reach.length(),Math.abs(a-b)+.01,a+b-.015)
  reach.normalize()
  const along=(a*a-b*b+d*d)/(2*d)
  pole.set(-.88,-.86,-.52)
  pole.addScaledVector(reach,-pole.dot(reach)).normalize()
  elbowAt.copy(reach).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
  lower.copy(reach).multiplyScalar(d).sub(elbowAt).normalize()
  upperQ.setFromUnitVectors(down,elbowAt.normalize())
  lowerQ.setFromUnitVectors(down,lower)
  gripQ.setFromUnitVectors(up,neck)
  arm.quaternion.slerp(upperQ,lift)
  elbow.quaternion.slerp(upperQ.invert().multiply(lowerQ),lift)
  palm.quaternion.identity().slerp(lowerQ.invert().multiply(gripQ),lift)
}

export class Avatar{
  constructor(scene,u={}){
    const parts=this.parts=[]
    const temp=new T.Object3D()
    const box=(parent,x,y,z,w,h,d,color,roll=0,shine=0)=>{
      temp.position.set(x,y,z)
      temp.scale.set(w,h,d)
      temp.rotation.z=roll
      temp.updateMatrix()
      parts.push({parent,local:temp.matrix.clone(),color,shine})
    }
    const hips=this.hips=new T.Object3D()
    const chest=this.chest=joint(hips,0,0,0)
    const head=this.head=joint(chest,0,21,0)
    const eyes=this.eyes=joint(head,0,6.4,-7.02)
    const crown=this.crown=joint(head,0,20,0)
    this.limbs=[]

    // Copper goggles and swept fringe above a blinking, two-tone iris.
    box(head,0,7,0,16,14,14,skin)
    box(head,0,14.2,.1,17.6,5.4,16.1,hair)
    box(head,-1,16.95,0,13,1.8,12,lock)
    box(head,-3,18,1,6.7,1.52,7.2,hair)
    box(head,-3,18.55,.3,1.7,.64,6.3,glint)
    box(head,3.45,17.66,1.1,4.1,1.7,8,hair)
    box(head,5.42,12.5,8.55,2.16,7.95,1.1,lock,-.12)
    box(head,-3.74,14,8.29,3.6,5.76,1.09,lock,.09)
    box(head,-2.87,14.91,8.84,.98,1.94,.43,glint)
    box(head,1,8.45,8.69,3.98,4.06,.93,lock)
    box(head,0,8,6.6,17.6,11,3.4,hair)
    box(head,-2,3,7.3,6,3,2.4,hair)
    box(head,2.7,4.4,8.1,3.6,5,1.1,lock)
    box(head,-5.4,7.3,8.2,2.8,6,1.2,lock)
    box(head,0,11.6,8.45,17.8,2.1,.8,strap)
    box(head,0,11.6,8.96,3.4,2.5,.75,brass)
    box(head,0,11.6,9.36,1.7,1.15,.28,strap)
    box(head,-2.2,11.5,-7,4,5.3,2.4,lock,-.14)
    box(head,.5,12,-7.6,2.3,3,1.5,hair,.12)
    box(head,0,14.3,-8.4,5,1.4,1.1,brass)
    box(head,-.3,2.3,-7.06,2.6,.58,.22,0x9e4c49,.065)
    for(const s of [-1,1]){
      box(head,s*8.15,10,.5,1.8,11,14.9,hair)
      box(head,s*7.5,8,-6.65,2.5,8.4,3.1,lock)
      box(head,s*6.2,10.9,-7.7,2,4.6,1.2,hair)
      box(head,s*8.5,5,-2.4,1.8,3.3,3.1,skin)
      box(head,s*9.1,11.6,0,.9,2.1,17,strap)
      box(head,s*9.55,11.6,-3.6,.66,3.3,3.4,brass)
      box(head,s*4.25,14.45,-8.75,6.3,5.1,2.2,brass)
      box(head,s*4.25,14.45,-9.9,5,3.9,.5,petrol)
      box(head,s*4.25,14,-10.21,4.4,2.1,.21,teal)
      box(head,s*4.25-.84,15,-10.4,1.9,.8,.25,gem,0,.56)
      box(head,s*3.72,8.84,-7.19,3.5,.82,.42,hair,s*.08)
      box(eyes,s*3.75,0,0,3.3,2.88,.25,ivory)
      box(eyes,s*3.42,0,-.18,2.16,3.15,.36,ink)
      box(eyes,s*3.42,-.98,-.39,2.16,.84,.15,teal)
      box(eyes,s*3.42-.43,.71,-.45,.78,.78,.15,ivory,0,.5)
      box(head,s*5,4.05,-7.09,2.5,.74,.24,0xe6886e)
    }
    box(head,9.1,3.19,-2.2,1,2,1.4,gold)
    for(let i=0;i<8;i++){
      const socket=joint(crown,0,0,0)
      socket.rotation.y=i*Math.PI/4
      box(socket,0,0,7,5.96,1.15,1.24,gold,0,.85)
      box(socket,0,1.2,7,2.36,2.36,1.27,brass,.785,.85)
      if(!(i%2))box(socket,0,3.75,7,2.06,2.06,1.6,gem,.785,1)
    }

    // Travelling coat with folded collar, hip pouches and brass fasteners.
    box(chest,0,8.7,0,13.9,17.8,8.7,teal)
    box(chest,0,10.6,-4.46,3.9,11.7,.64,petrol)
    box(chest,0,10.4,-4.88,.6,11,.32,brass)
    box(chest,0,1,0,14.9,5,9.3,petrol)
    box(chest,0,3,0,15.14,2.8,9.8,strap)
    box(chest,0,3,-5.04,3.8,2.9,.84,brass)
    box(chest,0,3,-5.54,2,1.35,.3,strap)
    box(chest,0,18,0,16.3,5.2,12.1,silk)
    box(chest,0,19.6,0,16.95,2.05,12.72,brass)
    box(chest,-1.8,16,-6.04,6,5,1.34,silk,.62)
    box(chest,3.2,16.95,-6.59,2.95,2.95,1.4,gold,.785)
    box(chest,3.2,16.95,-7.5,1.72,1.72,.63,gem,.785,.72)

    // Rucksack with an enamel compass rose and a strapped canvas roll.
    box(chest,0,8.8,7.4,12.7,12.4,6.3,strap)
    box(chest,0,7.9,8,11.82,9.34,6.4,leather)
    box(chest,0,11.5,9,12.2,4.37,5,copper)
    box(chest,0,14.8,8.98,14.5,3.95,4.7,ivory)
    box(chest,0,8.3,11.6,5.7,5.7,.8,brass,.785)
    box(chest,0,8.3,12.1,4.5,4.5,.5,navy,.785)
    box(chest,0,8.3,12.52,1.36,4.4,.59,gem,0,.84)
    box(chest,0,8.3,12.53,3.36,1.4,.64,gem,0,.84)
    for(const s of [-1,1]){
      box(chest,s*4.6,10.1,-4.54,2.08,11.44,1.36,strap,-s*.09)
      box(chest,s*4.6,9.8,-5.29,2.28,1.12,.5,brass)
      box(chest,s*5.8,2.82,-5.5,3.83,4.7,2.75,leather)
      box(chest,s*5.8,3.63,-6.91,3.88,1.73,.51,copper)
      box(chest,s*4.06,14.8,8.99,1.03,4.36,5.17,strap)
      box(chest,s*4.19,8.35,11.39,1.18,9.8,.74,strap)
      box(chest,s*4.19,8.6,11.92,1.57,1.5,.54,gold)
      box(chest,s*7.03,7.51,7.71,2.67,6.86,3.8,petrol)
      box(chest,s*7.03,10.59,7.71,2.89,1.61,4.11,mint)

      const arm=joint(chest,s*10.03,15.6,0)
      const elbow=joint(arm,0,-7.95,0)
      const thigh=joint(hips,s*3.55,0,0)
      const knee=joint(thigh,0,-10.32,0)
      const ankle=joint(knee,0,-7.42,0)
      this.limbs.push({s,arm,elbow,thigh,knee,ankle})
      box(arm,0,-2.66,0,5.93,9.35,7.5,teal)
      // Layered enamel shoulder armour with a raised amber boss.
      box(arm,0,-.7,0,7.16,5.09,9.08,ink)
      box(arm,0,1.06,0,7.43,3.24,9.49,petrol,-s*.1)
      box(arm,0,2.73,0,6.92,.74,9.12,brass,-s*.1)
      box(arm,.25*s,3.53,0,5.2,1.1,7.74,slate,-s*.1)
      box(arm,.43*s,-2.34,0,7.32,1.73,9.2,teal,-s*.1)
      box(arm,.43*s,-3.37,0,7.28,.72,9.21,brass,-s*.1)
      box(arm,s*4.04,-.63,0,.81,2.9,3.44,brass)
      box(arm,s*4.47,-.63,0,.31,1.65,1.71,gem,0,.74)
      for(const z of [-1,1]){
        box(arm,.53*s,-.26,4.86*z,3.34,3.34,.65,brass,.785)
        box(arm,.53*s,-.26,5.32*z,2.38,2.38,.51,ink,.785)
        box(arm,.53*s,-.26,5.66*z,1.39,1.39,.33,mint,.785,.42)
      }
      box(arm,0,-6.6,0,6.06,1.27,7.64,ivory)
      box(elbow,0,-2,0,4.94,6,5.31,navy)
      box(elbow,0,-3.49,0,5.52,4.1,6.02,leather)
      box(elbow,s*2.7,-2.31,0,1.35,5,5.28,slate)
      box(elbow,s*3.42,-2.31,0,.39,2.26,2.26,brass)
      box(elbow,0,-5.51,0,5.73,1.21,6.26,brass)
      box(elbow,0,-7.36,0,5.04,3.88,5.27,strap)
      box(elbow,-s*2.05,-7.38,-2.44,2.17,2.72,1.75,copper)
      box(thigh,0,-4.35,0,6.33,11.55,7.56,navy)
      box(thigh,s*2.99,-5.54,0,1.22,4.47,5.17,slate)
      box(thigh,0,-9.5,-3.18,5.5,4.16,2.4,slate)
      box(knee,0,-2.25,0,5.98,6.6,6.27,navy)
      box(knee,0,-5.55,0,6.34,6.84,7.32,strap)
      box(knee,0,-3.1,0,6.73,1.92,7.67,leather)
      box(knee,s*3.32,-3.19,0,.67,1.42,2.57,brass)
      box(ankle,0,0,-1.26,6.5,2.98,9.9,leather)
      box(ankle,0,-1.62,-1.26,6.59,1.28,10.02,ink)
      if(s===-1)this.palm=joint(elbow,0,-7.58,0)
      if(s===1){
        this.grip=joint(elbow,0,-7.38,-.7)
        this.spark=joint(elbow,0,-8,-5)
        box(this.spark,0,0,0,3.6,3.6,3.6,gem,.785,1)
      }
    }
    this.ribbon=[]
    let link=joint(chest,-6,18.4,5.92)
    box(link,0,0,0,4.65,3.8,3.75,brass)
    for(let i=0;i<4;i++){
      link=joint(link,0,0,i?5:1.22)
      this.ribbon.push(link)
      box(link,0,0,2.5,4.66-i*.22,.97,5.36,i===3?brass:silk)
      box(link,-1.55+i*.1,0,2.5,.44,1.05,5.4,gold)
    }

    this.looks=wardrobe(this,parts,box,joint)
    this.base=parts.length
    const capacity=this.base+Math.max(...this.looks.map(row=>row.length))
    const geometry=new T.BoxGeometry()
    const radiance=new Float32Array(capacity)
    parts.forEach(({shine},i)=>radiance[i]=shine)
    geometry.setAttribute('radiance',new T.InstancedBufferAttribute(radiance,1))
    const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{
      uSun:u.uSun||{value:new T.Vector3(.19,.18,-.96)},
      uNight:u.uNight||{value:0},uDusk:u.uDusk||{value:1},uRift:u.uRift||{value:0}
    }})
    const mesh=this.mesh=new T.InstancedMesh(geometry,material,capacity)
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const c=new T.Color()
    parts.forEach(({color},i)=>mesh.setColorAt(i,c.setHex(color,T.LinearSRGBColorSpace)))
    this.shadow=contactShadow()
    mesh.visible=this.shadow.visible=false
    scene.add(mesh,this.shadow)
    this.temp=new T.Matrix4()
    this.tintColor=new T.Color()
    this.step=this.run=this.air=this.fly=this.swim=0
    this.stride=new Stride()
    this.transition=new Transition(this)
    this.dress(0)
  }

  dress(job){
    if(job===this.outfit)return
    this.outfit=job
    this.parts.length=this.base
    this.parts.push(...this.looks[job])
    this.mesh.count=this.parts.length
    const attr=this.mesh.geometry.getAttribute('radiance')
    for(let i=this.base;i<this.parts.length;i++){
      attr.setX(i,this.parts[i].shine)
      this.mesh.setColorAt(i,this.tintColor.setHex(this.parts[i].color,T.LinearSRGBColorSpace))
    }
    attr.needsUpdate=true
    palette(this,job)
  }

  update(p,dt,t,visible,won){
    const {mesh,hips,chest,head,shadow,temp}=this
    const first=!mesh.visible
    mesh.visible=shadow.visible=visible
    if(!visible)return
    const job=roleOf(p.equipment)
    this.dress(job<0?p.role||0:job)
    this.transition.start(p,this,dt,first)
    hips.rotation.x=hips.rotation.z=0
    const afloat=!p.flying&&p.world.sea-p.y>1
    const k=first?1:1-Math.exp(-dt*13)
    this.air=ease(this.air,+(!p.grounded&&!p.flying&&!afloat),k)
    this.fly=ease(this.fly,p.flying?1:0,k)
    this.swim=ease(this.swim,+afloat,k)
    this.run=ease(this.run,Math.min(1,p.speed/6),k)
    const {air,fly,swim,run}=this
    const stride=run*(1-air-fly-swim)
    this.stride.update(this,p,dt,first)
    const beat=Math.sin(this.step),breath=Math.sin(t*2.26)
    const cast=Math.sin(Math.PI*Math.min(1,(p.actionTime||0)/.34))
    const cut=p.slashTime>0?1-p.slashTime/.4:0
    const sweep=cutAngle(cut),slash=Math.sin(Math.PI*cut)
    const pitch=Math.max(-.69,Math.min(.72,p.pitch))
    hips.position.y=20+(1-Math.cos(2*this.step))*stride*.54+fly*(1+.56*breath)+swim*.75
    hips.rotation.y=-beat*stride*.127
    chest.rotation.set(-.16*stride-.75*swim-.29*fly*run-.12*cast+.015*breath,
      .26*beat*stride+.27*cast-.32*sweep,.06*beat*stride+.024*breath)
    head.rotation.set(pitch*.78-chest.rotation.x*.77+.017*breath,
      -hips.rotation.y-chest.rotation.y+.058*Math.sin(t*1.36)*(1-run),-.045*beat*stride)
    this.eyes.scale.y=1-.91*Math.max(0,1-Math.abs(t%4.6-2.5)*14)
    this.top.rotation.z=.018*Math.sin(t*3.3)+.028*beat*stride
    this.charms.rotation.z=t*.85
    this.crown.position.y=[22,30,25,24,25,24][this.outfit]+.74*Math.sin(t*2.73)
    this.crown.rotation.y=.61*t
    this.crown.scale.setScalar(won?1:0)
    this.spark.scale.setScalar(cast)
    this.spark.rotation.set(t*4,t*6,0)
    for(const {s,arm,elbow,thigh,knee,ankle} of this.limbs){
      ankle.rotation.x=0
      elbow.rotation.y=elbow.rotation.z=thigh.rotation.z=0
      const swing=s*beat*stride
      const use=s===1?cast:0
      const kick=Math.sin(t*6.5)*s*swim
      thigh.rotation.x=.84*swing+air*(.26+s*.41)-fly*run*(.26+s*.12)-swim*(.69+.27*kick)
      knee.rotation.x=-Math.max(0,-s*Math.cos(this.step))*stride*.82-.58*air-.2*fly-.35*swim
      arm.rotation.x=ease(-.78*swing-.12+air*(.2+s*.26)+swim*(1.43+kick*.65),1.5+pitch,use)
      arm.rotation.z=s*(.088+.025*breath+.39*air+1.17*fly+.47*swim)*(1-use)
      elbow.rotation.x=ease(.15+.47*stride+.44*swim,.18,use)
      if(s===1&&p.equipment>=0){
        const staff=roleOf(p.equipment)===1
        arm.rotation.set(.23-.28*swing+.75*slash+.41*cast,.28*slash,.16+.16*fly+.27*slash)
        elbow.rotation.x=.68+.26*cast+.36*slash
        this.grip.rotation.set((staff?-1.03:-1.46)+.59*pitch-.37*cast-.77*slash,
          .32-.26*sweep,(staff?-.38:-.87)-.95*sweep,'XZY')
      }else{
        arm.rotation.y=0
      }
    }
    for(let i=0;i<this.ribbon.length;i++){
      const link=this.ribbon[i]
      link.rotation.x=(i===0?-.08:i===1?.56-.49*run:.11-.074*run)+.102*Math.sin(t*4.7-i)
      link.rotation.y=(i===0?-.56:i===1?.39:.035)+.13*Math.sin(t*3.2-i*.83)
      link.rotation.z=.14*Math.sin(t*4.1-i*.66)
    }
    const move=animate(this,p,pitch)
    this.stride.pose(this,move)
    if(p.sip?.lift)drinkPose(this,p.sip)
    else this.palm.quaternion.identity()
    const wind=Math.min(1,p.speed/8)+.41*air+.62*fly
    for(const [n,link] of this.coat.entries()){
      link.rotation.x=n?-.055*wind+.06*Math.sin(t*5.5-n*.86):-.16-.64*wind
      link.rotation.y=.12*Math.sin(t*3-n*.65)-chest.rotation.y*.14
      link.rotation.z=.048*Math.sin(t*4-n*.7)
    }
    this.transition.apply(this,dt)
    hips.updateMatrixWorld(true)
    mesh.position.set(p.x,p.y,p.z)
    mesh.rotation.y=p.yaw
    mesh.scale.setScalar(1/32)
    for(let i=0;i<this.parts.length;i++){
      const {parent,local}=this.parts[i]
      mesh.setMatrixAt(i,temp.multiplyMatrices(parent.matrixWorld,local))
    }
    mesh.instanceMatrix.needsUpdate=true
    const x=Math.floor(p.x),z=Math.floor(p.z)
    shadow.material.uniforms.feet.value.set(p.x,p.y,p.z)
    shadow.count=0
    for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
      for(let y=Math.floor(p.y+.001)-1;y>=p.y-5;y--){
        if(!p.world.get(i,y,j))continue
        if(!p.world.get(i,y+1,j))shadow.setMatrixAt(shadow.count++,temp.makeTranslation(i+.5,y+1.005,j+.5))
        break
      }
    }
    shadow.visible=shadow.count>0
    shadow.instanceMatrix.needsUpdate=true
  }
}
