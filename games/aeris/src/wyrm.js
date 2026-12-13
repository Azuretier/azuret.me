import * as T from 'three'

// A single draw for the entire creature. Each faceted plate is rigidly
// attached to one joint. The two folds of each wing share a hinge line.
const BODY=0, HEAD=1, JAW=2, HEART=3, WINGS=4, TAIL=8, SEGMENTS=10
const V=T.Vector3
// Both endpoints of the wrist seam have to stay fixed through every fold.
const hinge=new V(0,-3.93,4.72).normalize()
const ease=n=>n<=0?0:n>=1?1:n*n*(3-2*n)
const grounded=(down,lag)=>ease((3.25-down-lag)/.4)*ease((down-.04-lag)/.46)
const ink=0x18142e, plum=0x342450, scale=0x503970, edge=0x8460a0
const amber=0xdf7631, gold=0xffbe53, ivory=0xffefaa
const aqua=0x37fce3, frost=0xc9ffff, teal=0x167b96
const vertexShader=`
  uniform mat4 joints[${TAIL+SEGMENTS}];
  attribute vec3 tint;
  attribute float joint, glow;
  varying vec3 vTint, vLocal, vPos;
  varying float vGlow,vPlume;
  void main() {
    vec4 p=modelMatrix*joints[int(joint)]*vec4(position,1.);
    vLocal=position;
    vTint=tint;
    vPos=p.xyz;
    vGlow=glow;
    vPlume=step(3.5,joint)*step(joint,7.5);
    gl_Position=projectionMatrix*viewMatrix*p;
  }`
const fragmentShader=`
  uniform float charge, hurt, fury, death, beat;
  uniform vec3 sigil;
  varying vec3 vTint, vLocal, vPos;
  varying float vGlow,vPlume;
  void main() {
    vec3 n=normalize(cross(dFdx(vPos),dFdy(vPos)));
    vec3 eye=normalize(cameraPosition-vPos);
    float sun=max(0.,dot(n,vec3(-.64,.72,-.26)));
    float rim=pow(1.-max(0.,min(1.,dot(n,eye))),3.);
    vec3 heat=vec3(1.,.25,.065)*max(0.,-n.y);
    vec3 fleck=floor(vLocal*7.);
    float patina=fract(dot(fleck,vec3(.73,.32,.931))+.16*fleck.x*fleck.y);
    vec3 color=vTint*(vec3(.69,.60,.83)+sun*.66+heat*.54)*(.91+.21*patina);
    if(vPlume>.5&&vGlow<.01&&vTint.b>.4){
      // Stepped star charts across the wing membranes. Their origin sits
      // on the hinge so the painted pattern survives the outer wing fold.
      vec3 q=floor(vec3(abs(vLocal.x),vLocal.yz)*6.)/6.-vec3(4.47,2.75,-1.32);
      float d=length(q);
      float rows=fract(d*.62+sin(4.*q.x)*.072);
      float star=step(.96,patina)*step(.91,fract(patina*7.));
      float seam=step(rows,.095)+.5*step(abs(rows-.21),.025);
      color+=vec3(.17,.13,.27)*seam;
      color+=vec3(.06,.2,.31)*smoothstep(2.7,4.8,d);
      color+=vec3(.55,.85,1.)*star*(.46+.54*beat);
      color+=vec3(.48,.12,.03)*fury*step(.58,rows);
    }
    color+=rim*vec3(.23,.20,.36)+heat*.09;
    color+=fury*vec3(.2,.025,.023)*(.32+rim);
    vec3 light=vTint*(1.+beat*.12+charge*.48);
    if(vGlow>.0){
      light=mix(light,vec3(1.,.92,.55),charge*.6);
      color=mix(color,light,vGlow);
    }
    color+=vec3(.23,.067,.017)*charge;
    if(hurt>.001){
      // A pulse runs out from the exposed star. Keep the wing markings,
      // silhouette and the encounter floor readable during rapid combos.
      float d=distance(sigil,vPos);
      float travel=(1.-hurt)*7.;
      float ripple=1.-smoothstep(.04,.59,abs(d-travel));
      float hot=1.-smoothstep(.28,2.87,d);
      float flash=hurt*hurt*(.12+.33*hot+.07*rim)*(1.-.8*vPlume);
      color=mix(color,vec3(1.,.72,.39),flash);
      vec3 pulse=mix(vec3(.24,.94,1.),vec3(1.,.39,.10),fury);
      color+=pulse*(.42*ripple+.11*rim)*hurt;
    }
    if(death>0.){
      vec3 grain=fract(floor(vLocal*4.)*vec3(.1031,.1030,.0973));
      grain+=dot(grain,grain.yzx+33.33);
      float cut=fract((grain.x+grain.y)*grain.z)-death;
      if(cut<0.)discard;
      color+=vec3(1.,.65,.22)*(1.-smoothstep(.0,.17,cut));
    }
    gl_FragColor=vec4(color,1.);
  }`

function buildGeometry(){
  const positions=[],colors=[],bones=[],glow=[]
  let part=BODY
  function tri(a,b,c,color,light=0){
    for(const p of [a,b,c]){
      positions.push(p[0],p[1],p[2])
      colors.push(color>>16,(color>>8)&255,color&255)
      bones.push(part)
      glow.push(light)
    }
  }
  function quad(a,b,c,d,color,light){
    tri(a,b,d,color,light)
    tri(d,b,c,color,light)
  }
  // Tapered spars, tusks, crystals and beveled armor. A flat pair of
  // facets at the top and bottom keeps the stepped voxel silhouette.
  function spar(start,end,w,h,tip,color,light=0,n=6){
    const a=new V(...start),b=new V(...end)
    const axis=b.clone().sub(a).normalize()
    const right=new V().crossVectors(axis,Math.abs(axis.y)>.95?new V(0,0,1):new V(0,1,0)).normalize()
    const up=new V().crossVectors(right,axis)
    const near=[],far=[]
    for(let i=0;i<n;i++){
      const angle=(i+.5)*Math.PI*2/n
      const off=right.clone().multiplyScalar(w*Math.sin(angle)).addScaledVector(up,h*Math.cos(angle))
      near.push(off.clone().add(a).toArray())
      far.push(off.multiplyScalar(tip).add(b).toArray())
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      if(tip===0)tri(near[i],near[j],end,color,light)
      else quad(near[i],near[j],far[j],far[i],color,light)
    }
    for(let i=2;i<n;i++){
      tri(near[0],near[i-1],near[i],color,light)
      if(tip)tri(far[0],far[i-1],far[i],color,light)
    }
  }
  function gem(x,y,z,r,h,d,color,light=0){
    const points=[[x+r,y,z],[x,y+h,z],[x-r,y,z],[x,y-h,z]]
    for(let i=0;i<4;i++)for(const s of [-1,1]){
      tri(points[i],points[(i+1)%4],[x,y,z+s*d],color,light)
    }
  }
  // Rigid squares and inlaid steps in the same joint buffer as the wings.
  function plate(x,y,z,w,h,d,c,light=0){
    const p=[]
    for(let k=0;k<8;k++)p.push([x+(k&1?w:-w)*.5,y+(k&2?h:-h)*.5,z+(k&4?d:-d)*.5])
    for(const [a,b,c1,e] of [[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]]){
      quad(p[a],p[b],p[c1],p[e],c,light)
    }
  }
  // Breastplate and raised neck. The open throat leaves the heart visible
  // even when the head dips during the charge.
  spar([0,0,-1.08],[0,0,1.35],1.50,1.49,.75,plum,0,8)
  spar([0,.12,-.56],[0,1.17,-2.2],1.27,1.06,.62,ink,0,8)
  spar([0,1.17,-2.02],[0,1.25,-3.41],.82,.78,.88,plum,0,8)
  for(let i=0;i<5;i++){
    const z=-2.65+i*.78, y=i<2?1.81:1.39-(i-2)*.18
    spar([0,y-.34,z],[0,y+.86,z+.64],.32,.49,0,scale)
    spar([0,y+.15,z+.27],[0,y+.91,z+.66],.19,.3,0,aqua,.66)
  }
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const x=s*(1.27+.24*j),y=.89-j*.35
      plate(x,y,-1.02,.68,.48,.93,ink)
      plate(x,y+.18,-1.055,.72,.12,1.02,j===0?gold:edge,.18)
      plate(x,y-.04,-1.52,.4,.17,.19,j===0?aqua:scale,j===0?.89:0)
    }
    spar([s*.88,.3,-1.15],[s*1.18,.34,1.12],.61,.89,.79,scale)
    spar([s*.98,.33,-1.28],[s*1.72,.94,.15],.48,.4,0,edge)
    spar([s*1.02,.03,-1.29],[s*1.7,.49,.51],.22,.2,0,gold,.35)
    spar([s*1.1,-.11,-.95],[s*1.67,-.67,.1],.42,.44,.77,ink)
    spar([s*1.67,-.67,.1],[s*1.27,-1.18,-.17],.36,.36,.83,plum)
    for(let j=-1;j<=1;j++){
      const x=s*(1.27+j*.19)
      spar([x,-1.17,-.18],[x-s*.24,-1.66-j*.07,-.53],.127,.16,0,gold,.42)
    }
    // Small plated gills beneath the cheek.
    for(let j=0;j<3;j++){
      const z=-2.7+j*.5, y=1.14-j*.13
      spar([s*.53,y,z],[s*(1.35+j*.08),y+.12,z+.85],.34,.39,0,scale)
      spar([s*.73,y-.19,z],[s*1.3,y-.04,z+.7],.092,.08,0,aqua,.85)
    }
  }
  part=HEART
  spar([0,0,.33],[0,0,-.08],1.03,1.03,.94,ink,0,8)
  spar([0,0,-.07],[0,0,-.16],.9,.9,.965,gold,.36,8)
  spar([0,0,-.15],[0,0,-.21],.77,.77,1,teal,.32,8)
  gem(0,0,-.23,.66,.81,.34,aqua,.79)
  gem(0,0,-.48,.36,.48,.2,frost,1)
  for(const s of [-1,1]){
    gem(s*.96,0,-.16,.15,.32,.14,ivory,.66)
    for(let i=0;i<4;i++){
      const x=.18+i*.2,y=.9-i*.165
      plate(s*x,y,-.167,.22,.26,.18,amber,.35)
      plate(s*x,-y,-.167,.22,.26,.18,gold,.52)
      plate(s*x,-y,-.278,.11,.12,.1,ivory,.72)
    }
  }

  part=HEAD
  spar([0,0,-.81],[0,0,.86],1.02,.86,.9,plum,0,8)
  spar([0,-.11,-.67],[0,-.15,-1.64],.84,.5,.71,scale,0,8)
  spar([0,-.16,-1.63],[0,-.22,-1.83],.59,.33,.86,ink,0,8)
  gem(0,.63,-.79,.32,.55,.28,gold,.36)
  gem(0,.63,-1,.15,.26,.13,frost,1)
  plate(0,-.21,-1.51,1.32,.44,.62,ink)
  plate(0,.025,-1.47,1.28,.13,.64,scale)
  plate(0,.15,-1.11,.41,.25,.69,edge)
  plate(0,.34,-1.15,.22,.162,.35,gold,.38)
  spar([0,.68,-.21],[0,1.7,.28],.28,.31,0,ivory,.56)
  for(const s of [-1,1]){
    // Double swept antlers and a second ridge curling up from the jaw.
    plate(s*.91,.87,.45,.54,.47,.77,amber,.36)
    plate(s*1.26,1.18,.64,.48,.46,.62,gold,.41)
    plate(s*1.48,1.6,.97,.35,.52,.48,ivory,.6)
    plate(s*1.5,1.91,1.2,.23,.31,.39,gold,.6)
    plate(s*1.24,1.36,.26,.18,.17,.22,aqua,.86)
    spar([s*.63,.47,.19],[s*1.37,1.18,.67],.33,.36,.73,amber,.31)
    spar([s*1.36,1.15,.66],[s*1.5,1.77,1.11],.256,.27,.58,gold,.59)
    spar([s*1.49,1.73,1.08],[s*1.34,2.35,1.53],.163,.17,0,ivory,.79)
    spar([s*.93,.76,.3],[s*1.6,1.4,.05],.2,.21,0,ivory,.58)
    spar([s*.71,-.24,.01],[s*1.53,.07,1.4],.4,.48,0,edge)
    spar([s*.82,-.32,.12],[s*1.79,.26,.86],.16,.23,0,gold,.49)
    // Recessed slanted eyes, bright pupils and overhanging brows.
    spar([s*.21,.12,-.94],[s*.94,.27,-.67],.183,.23,1,ink,0,4)
    spar([s*.29,.14,-1.065],[s*.98,.285,-.76],.086,.13,1.22,aqua,1,4)
    gem(s*.57,.208,-.988,.105,.16,.07,frost,1)
    plate(s*.68,.2,-.947,.56,.355,.33,ink)
    plate(s*.685,.216,-1.136,.41,.17,.09,aqua,1)
    plate(s*.623,.223,-1.196,.13,.2,.05,frost,1)
    plate(s*.945,.33,-.945,.2,.18,.22,gold,.64)
    plate(s*.38,-.139,-1.834,.19,.095,.076,teal,.65)
    spar([s*.12,.24,-.98],[s*1.18,.64,-.54],.186,.16,1.07,gold,.39,4)
    spar([s*1.12,.61,-.54],[s*1.69,.95,.41],.22,.21,0,ivory,.57)
    gem(s*.32,-.175,-1.83,.09,.05,.045,teal,.39)
    for(let i=0;i<4;i++){
      const z=-1.59+i*.26,x=s*(.49+.059*i)
      spar([x,-.34,z],[x,-.72+(i%2)*.13,z+.06],.108,.11,0,ivory,.47,4)
    }
  }
  part=JAW
  spar([0,0,.12],[0,0,-1.54],.82,.31,.68,ink,0,8)
  spar([0,.18,-.1],[0,.16,-1.54],.56,.16,.77,aqua,.8)
  gem(0,-.21,-1.34,.24,.45,.35,gold,.33)

  // Membrane panels meet at a raised wrist. Each scallop has a recessed
  // center, a light-catching trailing edge and a tapering finger spar.
  for(const s of [-1,1]){
    const point=(x,y,z)=>[x*s,y,z]
    const wrist=point(4.47,2.75,-1.32)
    const inner=WINGS+(s>0?0:2)
    const tips=[
      point(.79,.02,1.6),point(2.46,-.82,2.98),point(4.47,-1.18,3.4),
      point(6.44,-1.23,2.86),point(8.14,-.88,1.46),point(9.36,.32,-.33)
    ]
    const base=point(.9,.51,-.82)
    part=inner
    tri(base,wrist,tips[0],plum)
    spar(base,wrist,.4,.45,.68,plum)
    spar(point(1.02,.72,-1.04),point(4.46,2.92,-1.47),.16,.17,.52,gold,.38)
    for(let k=0;k<8;k++){
      const x=1.19+k*.426,y=.72+k*.273,z=-1.11-k*.057
      plate(s*x,y,z,.49,.46,.39,ink)
      plate(s*x,y+.195,z-.023,.51,.14,.45,k%2?amber:gold,.48)
      if(k%2)plate(s*x,y-.026,z-.2,.23,.11,.088,aqua,.82)
    }
    for(let i=0;i<5;i++){
      part=inner+(i>=2?1:0)
      const a=tips[i],b=tips[i+1]
      const mid=a.map((v,k)=>(v+b[k])*.5)
      const notch=mid.map((v,k)=>v*.82+wrist[k]*.18)
      const crease=mid.map((v,k)=>v*.54+wrist[k]*.46)
      crease[1]+=.33
      const vein=notch.map((v,k)=>v*.9+wrist[k]*.1)
      tri(wrist,a,crease,0x45247a)
      tri(wrist,crease,b,0x612f95)
      tri(a,crease,vein,0x2d407b)
      tri(vein,crease,b,0x365597)
      tri(a,vein,notch,teal,.47)
      tri(notch,vein,b,aqua,.66)
      spar(wrist,a,.21,.18,.23,ink)
      spar(a,notch,.07,.07,.93,teal,.5,4)
      spar(notch,b,.07,.07,.85,aqua,.68,4)
      const spur=a.map((v,k)=>v*1.12-wrist[k]*.12)
      spar(a,spur,.115,.132,0,aqua,.82)
      for(let j=0;j<5;j++){
        const d=.32+.142*j
        const q=a.map((v,k)=>wrist[k]*(1-d)+v*d)
        const w=.29-.029*j
        plate(q[0],q[1],q[2]-.1,w,w,.23,j===3?gold:scale,j===3?.47:0)
      }
      const badge=notch.map((v,k)=>v*.765+wrist[k]*.235)
      gem(badge[0],badge[1],badge[2]-.14,.139,.24,.18,teal,.52)
      gem(badge[0],badge[1],badge[2]-.28,.087,.155,.08,frost,.91)
    }
    spar(wrist,tips[5],.36,.32,.08,plum)
    spar(point(4.47,2.91,-1.47),point(9.42,.32,-.39),.16,.17,0,gold,.63)
    plate(s*4.47,2.75,-1.32,.82,.73,.78,ink)
    plate(s*4.47,2.75,-1.73,.76,.63,.19,amber,.34)
    plate(s*4.47,2.75,-1.78,.58,.82,.18,gold,.42)
    gem(s*4.47,2.75,-1.94,.255,.31,.24,aqua,.86)
    gem(s*4.47,2.75,-2.1,.148,.19,.19,frost,.95)
    for(let k=0;k<8;k++){
      const x=5.05+k*.52,y=2.5-k*.262,z=-1.45+k*.104
      plate(s*x,y,z,.56,.31,.37,ink)
      plate(s*x,y+.148,z-.022,.58,.12,.39,k%2?amber:gold,.43)
    }
    spar(wrist,point(4.97,3.81,-1.63),.25,.29,0,ivory,.58)
    spar(point(5.04,2.47,-1.16),point(6.8,2.56,-1.03),.24,.23,0,gold,.59)
  }
  for(let i=0;i<SEGMENTS;i++){
    part=TAIL+i
    const r=.94-.074*i
    spar([0,0,-.21],[0,0,.86],r,r,.89,i%2?plum:ink,0,8)
    spar([0,0,.02],[0,0,.15],r*1.035,r*1.035,.96,i%3===0?gold:teal,.5,8)
    spar([0,r*.55,0],[0,r*1.72,.74],r*.37,r*.4,0,edge)
    for(const s of [-1,1]){
      spar([s*r*.75,r*.12,.16],[s*r*1.3,r*.25,.87],r*.2,r*.16,0,aqua,.75)
    }
  }
  gem(0,0,.69,.48,.45,1.19,gold,.54)
  for(const s of [-1,1])spar([0,0,.4],[s*.95,.29,1.73],.3,.32,0,aqua,.85)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('tint',new T.Uint8BufferAttribute(colors,3,true))
  geo.setAttribute('joint',new T.Uint8BufferAttribute(bones,1))
  geo.setAttribute('glow',new T.Float32BufferAttribute(glow,1))
  // Include the extended tail and wings in every pose. The CPU-side vertex
  // positions are joint-local and cannot give a valid automatic bound.
  geo.boundingSphere=new T.Sphere(new V(),11)
  return geo
}

export class Wyrm{
  constructor(scene){
    this.pose=Array.from({length:TAIL+SEGMENTS},()=>new T.Matrix4())
    this.core=new V()
    this.u={joints:{value:this.pose},sigil:{value:this.core},charge:{value:0},hurt:{value:0},fury:{value:0},death:{value:0},beat:{value:0}}
    const mat=new T.ShaderMaterial({uniforms:this.u,vertexShader,fragmentShader,side:T.DoubleSide})
    this.root=new T.Mesh(buildGeometry(),mat)
    this.head=new V()
    this.end=new V()
    this.rot=new T.Euler()
    this.offset=new T.Matrix4()
    scene.add(this.root)
    this.update(0,0,0,0,0,0,0,1,0)
  }
  update(x,y,z,yaw,t,charge,hurt,phase,death,down=0,floor=-Infinity,press=0,steady=false){
    const {root,pose,u,rot,end,offset}=this
    root.position.set(x,y,z)
    root.rotation.y=yaw
    root.updateMatrix()
    u.fury.value=phase===2?1:0
    u.charge.value=steady?charge*.55:charge
    u.hurt.value=hurt
    u.death.value=death
    u.beat.value=.5+.5*Math.cos(t*(phase===2?9:5))
    const flap=t*3.68
    const nod=Math.cos(flap-.43)
    // The outside folds land after the shoulders, and unfold before takeoff.
    // Evaluate from the fight clock so clients can skip a snapshot safely.
    const stagger=grounded(down,0),tip=grounded(down,.16)
    const low=1-ease((y-floor-1.86)/4.05)
    const recoil=Math.sin(Math.PI*hurt)*hurt
    pose[HEAD].makeRotationFromEuler(rot.set(-.34+nod*.054+charge*.16+.27*recoil-.32*stagger,.077*Math.sin(t*1.76),.06*Math.cos(t*1.26)+.12*stagger))
      .setPosition(0,1.22+.13*nod+.24*charge-.53*stagger,-3.36+.24*recoil+.23*stagger)
    pose[JAW].makeRotationX(-.105-.055*nod-charge*.52-.19*recoil).setPosition(0,-.53,-.17).premultiply(pose[HEAD])
    pose[HEART].makeRotationX(-.38).setPosition(0,-.43,-1.24)
    this.core.set(0,0,-.4).applyMatrix4(pose[HEART]).applyMatrix4(root.matrix)
    this.head.set(0,0,-.41).applyMatrix4(pose[HEAD]).applyMatrix4(root.matrix)
    for(let side=0;side<2;side++){
      const s=side?-1:1, inner=WINGS+side*2
      const sweep=.424*Math.sin(flap)+charge*.21-death*.72+.055*recoil
      const fold=.445*Math.sin(flap-.96)+.12*charge
      const landing=sweep*(1-low)+(.17+.135*Math.sin(flap))*low
      const wrist=fold*(1-low)+(.21+.16*Math.sin(flap-.96))*low
      const a=s*(press*.68+landing*(1-stagger)+(.115+.04*Math.sin(flap))*stagger)
      const b=s*(press*.32+wrist*(1-tip)+(1.29+.065*Math.sin(flap-.96))*tip)
      // Pivot around the shoulder, then flex the outer wing at the wrist.
      pose[inner].makeRotationZ(a).setPosition(s,.48,0).multiply(offset.makeTranslation(-s,-.48,0))
      pose[inner+1].makeRotationAxis(hinge,b).setPosition(s*4.47,2.75,-1.32)
        .multiply(offset.makeTranslation(-s*4.47,-2.75,1.32)).premultiply(pose[inner])
    }
    end.set(0,0,1.06)
    for(let i=0;i<SEGMENTS;i++){
      const wave=t*2.13-i*.54
      const bend=(i+1)/SEGMENTS
      pose[TAIL+i].makeRotationFromEuler(rot.set(.2+Math.sin(wave+.4)*.34-.29*low,.92*Math.cos(wave)*bend,.24*Math.sin(wave)))
        .setPosition(end)
      end.set(0,0,.78).applyMatrix4(pose[TAIL+i])
    }
  }
}
