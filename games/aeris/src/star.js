import * as T from 'three'
import {roleOf} from './catalog.js'

// The streaming core and both orbiting filaments share a single strip batch.
// Width is in screen pixels, while depth follows the 3D segment. Foreground
// blocks therefore cut the ribbon normally without it eclipsing the reticle.
const vs=`
  uniform vec3 start,finish;
  uniform vec2 uRes;
  uniform float age;
  varying vec3 v;
  void main(){
    float f=position.x;
    float wing=position.z;
    vec4 a=projectionMatrix*viewMatrix*vec4(start,1.);
    vec4 b=projectionMatrix*viewMatrix*vec4(finish,1.);
    vec2 line=(b.xy/max(.001,b.w)-a.xy/max(.001,a.w))*uRes;
    vec2 normal=normalize(vec2(-line.y,line.x)+vec2(.0001));
    float wave=sin(f*23.-age*11.);
    float pulse=sin(f*3.14159);
    float scale=clamp(uRes.y/800.,.66,1.65);
    float strand=abs(wing);
    float width=mix(9.,2.9,strand)*(.75+.42*(1.-f));
    float bend=pulse*(wing*wave*14.+2.6*sin(13.*f-age*4.));
    float offset=bend+position.y*width*(1.-.76*age);
    // Perspective-correct parameter for a constant on-screen sampling rate.
    float t=f*a.w/max(.0001,mix(b.w,a.w,f));
    vec4 p=mix(a,b,t);
    p.xy+=normal*offset*2.*scale/uRes*p.w;
    gl_Position=p;
    v=vec3(f*p.w,position.y,wing);
  }`
const fs=`
  uniform float age,gilded;
  varying vec3 v;
  void main(){
    float r=abs(v.y),s=abs(v.z);
    float core=1.-smoothstep(.05,.32,r);
    float halo=pow(max(0.,1.-r),2.);
    float speed=fract(v.x*gl_FragCoord.w*3.-age*4.);
    float spark=1.-smoothstep(.0,.17,abs(speed-.6));
    vec3 hue=mix(vec3(.06,.90,1.),vec3(1.,.57,.09),gilded);
    vec3 c=mix(hue,vec3(1.,1.,.88),.63*core+.22*spark);
    float a=(halo*.58+core*.54+halo*.44*spark)*(1.-.32*s)*(1.-smoothstep(.28,1.,age));
    gl_FragColor=vec4(c,a);
  }`

export class Starlight{
  constructor(parent,res){
    const xyz=[],index=[]
    for(const strand of [0,1,-1])for(let i=0;i<=48;i++){
      const k=xyz.length/3
      xyz.push(i/48,-1,strand,i/48,1,strand)
      if(i)index.push(k-2,k-1,k,k-1,k,k+1)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setIndex(index)
    this.u={uRes:res,start:{value:new T.Vector3()},finish:{value:new T.Vector3()},age:{value:1},gilded:{value:0}}
    this.mesh=new T.Mesh(geo,new T.ShaderMaterial({
      uniforms:this.u,vertexShader:vs,fragmentShader:fs,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,forceSinglePass:true
    }))
    this.mesh.frustumCulled=false
    this.mesh.visible=false
    parent.add(this.mesh)
    this.projected=new T.Vector3()
  }
  update(beam,camera,equipment,pose,p){
    const {u,mesh,projected}=this
    mesh.visible=false
    if(!beam)return
    const {start,end,life,weak,staff}=beam
    projected.copy(end).project(camera)
    if(projected.z>1||projected.z< -1||!Number.isFinite(projected.z))return
    const at=u.start.value
    const crystal=staff&&roleOf(p.equipment)===1&&equipment.item?.visible
    if(crystal){
      at.set(0,24,0).applyMatrix4(equipment.item.matrixWorld)
      if(!pose.show){
        // Convert the hand camera's crystal to the corresponding world ray.
        equipment.eye.updateMatrixWorld()
        at.project(equipment.eye)
        at.z=0
      }
    }else if(pose.show)at.copy(start)
    else at.set(-.44,-.62,0)
    if(!pose.show){
      at.unproject(camera).sub(camera.position).normalize().multiplyScalar(.52).add(camera.position)
    }
    if(projected.copy(at).project(camera).z>1)return
    u.finish.value.copy(end)
    u.age.value=1-life/.24
    u.gilded.value=+!!weak
    mesh.visible=true
  }
}
