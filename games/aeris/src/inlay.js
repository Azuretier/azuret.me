import * as T from 'three'

// Decorative parts share one cube, a transform and four surface bytes per part.
// The rippled face lighting is in object space, so it stays put during motion.
const vertexShader=`
  attribute float lumen;
  uniform float uDusk,uNight,uRift;
  varying vec3 paint;
  varying vec2 tile;
  varying float light;
  void main(){
    mat4 transform=modelMatrix*instanceMatrix;
    vec3 n=normalize(mat3(transform)*normal);
    vec3 p=(transform*vec4(position,1.)).xyz;
    vec3 sun=normalize(vec3(-.51,.80,.44));
    float slope=dot(n,sun);
    float rim=pow(clamp(1.-abs(dot(normalize(cameraPosition-p),n)),0.,1.),3.);
    vec3 shade=vec3(.71,.69,.78)+.36*max(0.,slope)+.14*n.y;
    shade*=mix(vec3(1.),vec3(.58,.69,.99),uNight);
    shade+=vec3(.18,.05,.0)*uDusk+vec3(.21,.01,.12)*uRift;
    vec3 sheen=vec3(1.,.75,.58)*(.10*rim+.14*max(0.,n.y));
    paint=mix(instanceColor*shade+sheen,instanceColor*1.32,lumen);
    vec3 fog=mix(vec3(.91,.73,.64),vec3(.29,.34,.61),uNight);
    paint=mix(paint,fog,smoothstep(6.,54.,length(cameraPosition-p))*.72);
    light=lumen;
    tile=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`
const fragmentShader=`
  varying vec3 paint;
  varying vec2 tile;
  varying float light;
  void main(){
    vec2 q=floor(tile*8.);
    float d=fract(sin(dot(q,vec2(6.87,1.91)))*183.25);
    float shine=step(7.,q.y)*.07-.11*step(q.y,0.)+.034*step(q.x,0.);
    gl_FragColor=vec4(paint*(1.+(shine-.075*d)*(1.-light)),1.);
  }`

export class Inlay {
  constructor(parent,capacity,u={}){
    const g=new T.BoxGeometry()
    this.lumen=new T.InstancedBufferAttribute(new Uint8Array(capacity),1,true)
    g.setAttribute('lumen',this.lumen)
    const uniforms={uDusk:u.uDusk||{value:0},uNight:u.uNight||{value:0},uRift:u.uRift||{value:0}}
    const m=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms})
    const mesh=this.mesh=new T.InstancedMesh(g,m,capacity)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3)
    for(const a of [mesh.instanceMatrix,mesh.instanceColor,this.lumen])a.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.count=0
    parent.add(mesh)
    this.frame=new T.Object3D()
    this.part=new T.Object3D()
    this.tmp=new T.Matrix4()
    this.c=new T.Color()
  }
  reset(){
    this.mesh.count=0
  }
  at(x,y,z,yaw=0,pitch=0,roll=0,unit=1){
    this.frame.position.set(x,y,z)
    this.frame.scale.setScalar(unit)
    this.frame.rotation.set(pitch,yaw,roll,'YXZ')
    this.frame.updateMatrix()
  }
  box(x,y,z,w,h,d,hex,light=0,roll=0,yaw=0,pitch=0){
    const {mesh,frame,part,tmp}=this
    if(mesh.count>=mesh.instanceMatrix.count)return
    const i=mesh.count++
    part.position.set(x,y,z);part.scale.set(w,h,d)
    part.rotation.set(pitch,yaw,roll,'YXZ')
    part.updateMatrix()
    mesh.setMatrixAt(i,tmp.multiplyMatrices(frame.matrix,part.matrix))
    mesh.setColorAt(i,this.c.setHex(hex,T.LinearSRGBColorSpace))
    this.lumen.array[i]=255*light
  }
  finish(){
    const m=this.mesh
    m.visible=m.count>0
    if(!m.visible)return
    for(const a of [m.instanceMatrix,m.instanceColor,this.lumen]){
      a.clearUpdateRanges();a.addUpdateRange(0,m.count*a.itemSize)
      a.needsUpdate=true
    }
  }
}
