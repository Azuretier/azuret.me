import * as T from 'three'
import {sorcery} from './sorcery.js'
import {signature} from './signature.js'

const pi=Math.PI,turn=pi*2,cos=Math.cos,sin=Math.sin
const V=T.Vector3,tint=new T.Color()
const a=new V(),b=new V(),c=new V(),d=new V(),u=new V(),v=new V(),dir=new V(),axis=new V(0,1,0)
const smooth=t=>t*t*(3-2*t)
const sat=n=>Math.min(1,Math.max(0,n))
const max=12288
// One additive triangle stream for world-space trails. It uses depth from
// terrain and actors, so a large arc can wrap around the hero or a pillar.
export class ActionFX{
  constructor(view){
    this.camera=view.camera;this.events=[]
    const g=new T.BufferGeometry()
    this.position=new T.BufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage)
    this.rgba=new T.BufferAttribute(new Float32Array(max*4),4).setUsage(T.DynamicDrawUsage)
    g.setAttribute('position',this.position);g.setAttribute('tint',this.rgba)
    const mat=new T.ShaderMaterial({
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
      vertexShader:`attribute vec4 tint;
        varying vec4 shade;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          shade=tint;
          shade.a*=smoothstep(.24,1.44,-p.z);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`varying vec4 shade;
        void main(){gl_FragColor=shade;}`
    })
    mat.forceSinglePass=true
    this.mesh=new T.Mesh(g,mat)
    this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.renderOrder=4
    view.actors.add(this.mesh)
  }
  add(type,pos,color,yaw=0,n=0,m=0,k=0,end=null){
    const duration={weave:m,magic:n===4?.64:n===1?.29:.43,tonic:.89,hit:.33,cut:.32,counter:.59,super:1.31,skill:m,slam:.52,dash:.43,arrow:.24,wand:.31,ring:m}[type]||.41
    if(this.events.length>=48)this.events.shift()
    this.events.push({type,pos:pos.clone(),end:end?.clone(),color,yaw,n,m,k,duration,age:0})
  }
  ring(pos,color,radius,duration){this.add('ring',pos,color,0,radius,duration)}
  update(dt){
    for(let i=this.events.length-1;i>=0;i--){
      const e=this.events[i]
      if((e.age+=dt)>=e.duration)this.events.splice(i,1)
    }
  }
  point(p,alpha){
    const i=this.i++
    this.position.setXYZ(i,p.x,p.y,p.z)
    this.rgba.setXYZW(i,tint.r,tint.g,tint.b,alpha)
  }
  quad(la,lb,lc,ld){
    if(this.i>max-6)return
    this.point(a,la);this.point(b,lb);this.point(c,lc)
    this.point(c,lc);this.point(d,ld);this.point(a,la)
  }
  hoop(o,r,w,oY,light,angle=0,count=36,breaks=0){
    for(let i=0;i<count;i++){
      const q=turn*i/count+angle,p=q+turn/count*(1-breaks)
      a.set(o.x+cos(q)*r,o.y+oY,o.z+sin(q)*r)
      b.set(o.x+cos(q)*(r-w),o.y+oY,o.z+sin(q)*(r-w))
      c.set(o.x+cos(p)*(r-w),o.y+oY,o.z+sin(p)*(r-w))
      d.set(o.x+cos(p)*r,o.y+oY,o.z+sin(p)*r)
      this.quad(light,light*.16,light*.16,light)
    }
  }
  glint(x,y,z,s,r,l){
    a.set(x-u.x*s,y-u.y*s,z-u.z*s)
    b.set(x+v.x*r,y+v.y*r,z+v.z*r)
    c.set(x+u.x*s,y+u.y*s,z+u.z*s)
    d.set(x-v.x*r,y-v.y*r,z-v.z*r)
    this.quad(l*.2,l,l*.2,l)
  }
  lance(o,e,w,l){
    dir.subVectors(e,o)
    axis.subVectors(this.camera?.position||o,o).cross(dir).normalize().multiplyScalar(w)
    a.copy(o).sub(axis)
    b.copy(o).add(axis)
    c.copy(e).add(axis)
    d.copy(e).sub(axis)
    this.quad(l*.15,l*.15,l,l)
  }
  draw(){
    this.i=0
    this.mesh.visible=this.events.length>0
    if(!this.mesh.visible)return
    const cam=this.camera?.matrixWorld
    if(cam){u.setFromMatrixColumn(cam,0);v.setFromMatrixColumn(cam,1)}
    else{u.set(1,0,0);v.set(0,1,0)}
    for(const e of this.events){
      if(this.i>=max)break
      const {type,pos:o,color,yaw,n,m,k,end}=e
      const x=e.age/e.duration,j=1-x,h=1-j*j,rise=smooth(sat(x*5)),fade=sat(j*1.65)
      tint.setHex(color)
      if(type==='weave'||type==='magic'||type==='tonic'){sorcery(this,e,x);continue}
      if(type==='super'||type==='skill')signature(this,e,x)
      if(type==='skill')continue
      if(type==='cut'){
        const side=(m+k)%2?1:-1
        const tilt=(m===3?.24:m===2?.66:.38)*(n===3?1.4:1)
        const radius=(n===2?1.65:n===3?2.62:2.15)+h*.93
        const arc=(point,f,edge)=>{
          const w=(f-.5)*3.48
          const q=yaw+side*(w+(h-.37)*1.5)
          const profile=sin(pi*f)
          const r=radius-edge*profile
          point.set(o.x-r*sin(q),o.y+tilt*sin(w)-.26*j+.21*side,o.z-r*cos(q))
        }
        for(const w of [.45,.09])for(let i=0;i<22;i++){
          const t=i/22,next=(i+1)/22
          arc(a,t,0);arc(b,t,w);arc(c,next,w);arc(d,next,0)
          const peak=w<.1?2.12:.85
          this.quad(j*peak*sin(t*pi),0,0,j*peak*sin(next*pi))
        }
      }else if(type==='arrow'||type==='wand'){
        const t=sat(x*3.2)
        const from=o.clone().lerp(end,sat((x-.25)*1.34)),to=o.clone().lerp(end,t)
        this.lance(from,to,.093*fade,.62*fade)
        this.lance(from,to,.032*fade,1.9*fade)
        this.glint(to.x,to.y,to.z,.23*fade,.07,1.45)
        if(type==='arrow')this.glint(to.x,to.y,to.z,.057,.28*fade,1.7)
      }else if(type==='hit'||type==='dash'){
        const hit=type==='hit'
        for(let i=0;i<(hit?11:17);i++){
          const q=i*2.4,r=h*(.42+(i%6)*.12),width=.11*(1-x*x)
          const dx=hit?cos(q)*r:cos(yaw)*sin(i*4.5)*.51-h*3.8*sin(yaw)
          const y=hit?sin(q)*r*.86+.07:sin(i*2.45)*.53+h*.25
          const dz=hit?sin(q*1.5)*r:sin(yaw)*sin(i*4.5)*-.51-h*3.8*cos(yaw)
          this.glint(o.x+dx,o.y+y,o.z+dz,width,.55*width,fade*1.32)
        }
        if(hit){
          this.glint(o.x,o.y,o.z,.95*j*j,.078*j,2.3)
          this.glint(o.x,o.y,o.z,.076*j,1.14*j*j,1.8)
        }
      }else{
        const large=type==='super',shock=type==='slam'
        const y=shock?-.91:type==='counter'?-.74:0,r=large?3.5*h:shock?5*h:type==='ring'?n*h:2.6*h
        this.hoop(o,r,.26*j,y+.09,1.55*fade)
        this.hoop(o,r*.89,.08*j,y+.11,fade,x*2,24,.17)
        if(large){
          this.hoop(o,r*.67,.3*j,y+.13,fade*2,-x*2,6,.03)
          this.hoop(o,r*.45,.13*j,y+.09,fade*1.7,x*3,12,.17)
        }
        for(let i=0;i<(large?23:10);i++){
          const q=turn*i/(large?23:10)+x*1.5,rr=r*(.85+.2*sin(i*3.9))
          const h=rise*(.51+i%4*.21)*(large?3.1:1)
          const w=.14*j
          const px=o.x+cos(q)*rr,py=o.y+y+h,pz=o.z+sin(q)*rr
          this.glint(px,py,pz,w,.25*j,1.59*fade)
          if(large||shock)this.glint(px,py-.06,pz,w*.51,h,large?.37*j:.73*j)
        }
      }
    }
    this.mesh.geometry.setDrawRange(0,this.i)
    for(const a of [this.position,this.rgba]){
      a.clearUpdateRanges();a.addUpdateRange(0,this.i*a.itemSize);a.needsUpdate=true
    }
  }
}
