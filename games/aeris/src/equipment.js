import * as T from 'three'
import {vialGeometry} from './vials.js'
import {relief} from './relics.js'
import {roleOf,relics,jobs} from './catalog.js'
import {sample} from './motion.js'
import {tension} from './grip.js'

// Build only the exposed faces of the relief, including the short risers
// between the different heights of the wood grain, gilding and gemstones.
export function itemGeometry(kind){
  const positions=[],normals=[],colors=[],facets=[],indices=[]
  const cells=relief(kind)
  const map=new Map(cells.map(v=>[v.y*64+v.x,v]))
  const quad=(x,y,z,u,v,color,light,shade)=>{
    const k=positions.length/3
    const nx=u[1]*v[2]-v[1]*u[2],ny=u[2]*v[0]-v[2]*u[0],nz=u[0]*v[1]-v[0]*u[1]
    const inv=1/Math.hypot(nx,ny,nz)
    for(let i=0;i<4;i++){
      const a=i===1||i===2?.5:-.5,b=i>1?.5:-.5
      positions.push(x+u[0]*a+v[0]*b,y+u[1]*a+v[1]*b,z+u[2]*a+v[2]*b)
      normals.push(nx*inv,ny*inv,nz*inv)
      colors.push(color>>16,(color>>8)&255,color&255)
      facets.push(light,shade)
    }
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  for(const {x,y,color,depth,light} of cells){
    const exposed=(dx,dy)=>map.get((y+dy)*64+x+dx)?.depth||0
    const ao=Math.min(1,Math.max(0,exposed(0,1)-depth))
    const speck=((x*97+y*13)&7)*.007
    for(const sign of [-1,1]){
      quad(x,y,sign*depth,[sign,0,0],[0,1,0],color,light,1.02-speck-.24*ao)
      for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
        const other=exposed(dx,dy)
        if(other>=depth)continue
        quad(x+dx*.5,y+dy*.5,sign*(other+depth)*.5,[-dy,dx,0],[0,0,depth-other],color,light,other?.72:dy>0?1.08:.81)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('tint',new T.Uint8BufferAttribute(colors,3,true))
  geo.setAttribute('facet',new T.Float32BufferAttribute(facets,2))
  geo.setIndex(indices)
  return geo
}

const itemVS=`
  attribute vec3 tint;
  attribute vec2 facet;
  uniform float uTime,uNight,uRift,uDusk,hot,pull;
  varying vec3 paint;
  void main(){
    vec3 n=normalize(normalMatrix*normal);
    vec3 key=normalize(vec3(-.56,.76,.66));
    vec3 light=vec3(.75,.72,.79)+vec3(.36,.33,.28)*max(0.,dot(n,key))+.145*n.y;
    light*=mix(vec3(1.),vec3(.67,.83,1.),uNight);
    light+=vec3(.12,.035,.0)*uDusk;
    light+=vec3(.24,.045,.18)*uRift;
    float edge=pow(1.-abs(n.z),3.);
    float pulse=.87+.13*sin(uTime*3.4+position.y*.13);
    vec3 albedo=tint*facet.y;
    float shine=max(0.,1.-abs(mod(position.y+position.x*.75-17.*uTime,106.)-54.)*.18);
    paint=albedo*light+.095*edge*vec3(1.,.84,.74);
    paint=mix(paint,tint*(pulse+.48),facet.x);
    paint+=shine*albedo*albedo*.28+vec3(.21,.17,.09)*hot*step(5.,position.y);
    vec3 bent=position;
    float cord=max(0.,1.-abs(position.y)/23.)*step(11.4,-position.x);
    bent.x-=pull*(12.*cord+2.2*smoothstep(.4,1.,abs(position.y)/27.));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(bent,1.);
  }
`
const itemFS=`varying vec3 paint;void main(){gl_FragColor=vec4(paint,1.);}`

function gauntlet(mat){
  const geo=new T.BoxGeometry()
  const pieces=[
    // A short perspective forearm, cuff, thumb and overlapping knuckles.
    [2.6,-10,6.2,9.8,13,11,0x143e56],
    [2.4,-7.8,6,10.3,3.7,11.6,0x147882],
    [2.2,-6.9,6.2,10.6,.92,11.5,0x51cac0],
    [2.1,-5.3,5.8,10.1,2.1,11.3,0x5c3440],
    [2,-4.1,5.5,10.5,1.3,11.8,0xf09a3d],
    [2,-3.35,5.5,10.7,.62,12,0xffdf7d],
    [.7,-1.7,3.5,8.9,5.7,7.4,0x5a3140],
    [.3,-1,7.55,7.6,4.3,1.5,0x9e5233],
    [-.4,.62,8.4,5,1.1,.7,0xd87a44],
    [2.85,.26,.7,3.3,6.45,5.4,0x8c482f],
    [-2.9,1.65,2,3.6,3.43,6.16,0xb8663a],
    [-3.2,3.15,2,3.3,.57,6.1,0xe5954d],
    [1,-5.36,12.27,2.7,2.7,.5,0x703328,1],
    [1,-5.36,12.59,2.31,2.31,.42,0xffcb60,1],
    [1,-5.36,12.9,1.53,1.53,.45,0x0a515c,1],
    [1,-5.36,13.18,1.05,1.05,.42,0x37fede,1,1],
    [.8,-5,13.46,.46,.44,.3,0xdefff9,1,1],
    [2.42,-9.28,6.05,10.44,.78,11.86,0x134456],
    [2.36,-9.82,6.1,10.58,.39,11.94,0xffaf49],
    [2.1,-5.28,11.65,10,.56,.49,0x241a2c],
    [-1.63,-.51,8.44,.99,2.47,.61,0xb06137],
    [.25,-.51,8.44,.99,2.47,.61,0xc57541],
    [2.1,-.51,8.44,.99,2.47,.61,0xb06137],
    [.22,-2.18,8.53,7.48,.56,.55,0x77392e],
    [-3.31,.68,5.09,3.41,.45,.25,0x91442b],
    [-3.33,1.22,5.23,3.44,.46,.23,0xe5924a],
    [-1.83,-5.25,12.19,.64,.64,.3,0xffce74,1],
    [3.76,-5.25,12.19,.64,.64,.3,0xffce74,1]
  ]
  geo.setAttribute('tint',new T.InstancedBufferAttribute(Uint8Array.from(pieces.flatMap(v=>[v[6]>>16,(v[6]>>8)&255,v[6]&255])),3,true))
  geo.setAttribute('facet',new T.InstancedBufferAttribute(Float32Array.from(pieces.flatMap(v=>[v[8]||0,1])),2))
  const handMat=new T.ShaderMaterial({uniforms:mat.uniforms,
    vertexShader:itemVS.replace('normalMatrix*normal','normalMatrix*mat3(instanceMatrix)*normal')
      .replace('modelViewMatrix*vec4','modelViewMatrix*instanceMatrix*vec4'),fragmentShader:itemFS})
  const hand=new T.InstancedMesh(geo,handMat,pieces.length)
  hand.frustumCulled=false
  const temp=new T.Object3D()
  pieces.forEach(([x,y,z,w,h,d,,diamond],i)=>{
    temp.position.set(x,y,z);temp.scale.set(w,h,d)
    temp.rotation.set(0,0,diamond?Math.PI/4:0)
    temp.updateMatrix();hand.setMatrixAt(i,temp.matrix)
  })
  return hand
}

// Fading swept ribbon. Vertices follow the actual rendered blade at the
// hand and the point, so the same effect works on the hero and in first person.
class Ribbon {
  constructor(){
    const g=new T.BufferGeometry(),indices=[],uv=[]
    this.points=new T.BufferAttribute(new Float32Array(10*2*3),3)
    this.points.setUsage(T.DynamicDrawUsage)
    for(let i=0;i<10;i++){
      const j=i*2
      uv.push(i/9,0,i/9,1)
      if(i)indices.push(j-2,j-1,j,j-1,j,j+1)
    }
    g.setAttribute('position',this.points)
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({
      uniforms:{tint:{value:new T.Color()},power:{value:0}},
      transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader:`
      uniform vec3 tint;uniform float power;varying vec2 v;
      void main(){
        float rim=smoothstep(.8,.95,v.y);
        vec3 c=tint;
        c=mix(c,vec3(1.,.95,.70),rim);
        float a=(.19+rim*.52+.18*step(.68,v.y))*v.y*pow(1.-v.x,1.5);
        gl_FragColor=vec4(c,power*a);
      }`
    }))
    this.mesh.frustumCulled=false
    this.mesh.visible=false
    this.v=new T.Vector3()
    this.history=0
  }
  update(item,kind,power,dt){
    const {points,mesh,v}=this
    const job=roleOf(kind)
    if(power<.01||job===1||job===5){
      this.history=0;mesh.visible=false;return
    }
    if(dt>0||!this.history){
      points.array.copyWithin(6,0,54)
      v.set(0,9,0).applyMatrix4(item.matrixWorld)
      points.setXYZ(0,v.x,v.y,v.z)
      v.set(0,[37,29,23,48,27,27][job],0).applyMatrix4(item.matrixWorld)
      points.setXYZ(1,v.x,v.y,v.z)
      points.needsUpdate=true
      this.history=Math.min(this.history+1,10)
    }
    mesh.geometry.setDrawRange(0,(this.history-1)*6)
    mesh.material.uniforms.tint.value.setHex(relics[kind].ore===2?0xff6326:jobs[job].glint)
    mesh.material.uniforms.power.value=power
    mesh.visible=this.history>1
  }
}

export const cutAngle=f=>{
  if(f<.16)return .36*Math.sin(f/.16*Math.PI*.5)
  if(f<.54)return .36-2.3*(.5-.5*Math.cos((f-.16)/.38*Math.PI))
  return -1.94*(.5+.5*Math.cos((f-.54)/.46*Math.PI))
}
export class Equipment {
  constructor(parent,u){
    this.actor=parent
    this.overlay=new T.Scene()
    this.eye=new T.PerspectiveCamera(54,1,.08,10)
    this.eye.position.set(0,0,2)
    this.hand=new T.Group()
    this.overlay.add(this.hand)
    this.material=new T.ShaderMaterial({uniforms:{uNight:u.uNight,uDusk:u.uDusk,uRift:u.uRift,uTime:u.uTime,hot:{value:0},pull:{value:0}},vertexShader:itemVS,fragmentShader:itemFS})
    this.glove=gauntlet(this.material)
    this.hand.add(this.glove)
    this.cache=[];this.recent=[]
    this.ribbon=new Ribbon()
    this.progress=1
    this.wasOverlay=false
    this.scale=new T.Vector3()
  }

  potion(p,avatar,show,aspect,hide){
    const sip=p.sip
    const visible=!hide&&sip?.lift>.025
    if(this.left)this.left.visible=false
    if(this.vial)this.vial.visible=false
    this.sipping=visible&&!show
    if(!visible)return
    if(!this.vial){
      this.vial=new T.Mesh(vialGeometry(sip.index,true),this.material)
      this.vial.frustumCulled=false
      this.flavor=sip.index
    }else if(this.flavor!==sip.index){
      this.vial.geometry.dispose()
      this.vial.geometry=vialGeometry(sip.index,true)
      this.flavor=sip.index
    }
    const model=this.vial
    model.visible=true
    const {lift,tilt}=sip
    if(show){
      if(model.parent!==this.actor)this.actor.add(model)
      avatar.mesh.updateMatrix()
      model.matrixAutoUpdate=false
      model.matrix.multiplyMatrices(avatar.mesh.matrix,avatar.palm.matrixWorld)
      model.matrix.scale(this.scale.setScalar(.68*Math.min(1,lift*3)))
      model.matrixWorldNeedsUpdate=true
    }else{
      if(!this.left){
        this.left=new T.Group()
        this.left.add(this.glove.clone())
        this.overlay.add(this.left)
      }
      if(this.eye.aspect!==aspect){this.eye.aspect=aspect;this.eye.updateProjectionMatrix()}
      if(model.parent!==this.left){
        this.left.add(model)
        model.matrixAutoUpdate=true
        model.position.set(.5,1.5,0);model.rotation.set(0,0,0)
        model.scale.setScalar(1.16)
      }
      const scale=Math.min(1,Math.max(.6,aspect*.91))
      const size=scale*(.035+.009*tilt)
      this.left.visible=true
      this.left.scale.set(-size,size,size)
      this.left.position.set(-Math.min(1.1,aspect*.69)*(1-.42*lift-.19*tilt),
        -1.69+lift*1.13+tilt*.08,.14+.23*tilt)
      this.left.rotation.set(-.19+tilt*.91,-.33+.24*tilt,.07-.76*tilt,'ZXY')
    }
  }
  update(p,avatar,show,aspect,dt,t,hide){
    const kind=p.equipment??-1
    const wanted=kind>=0&&!hide
    this.hand.visible=wanted&&!show
    this.potion(p,avatar,show,aspect,hide)
    if(!wanted){
      this.wasOverlay=false
      if(this.item)this.item.visible=false
      this.ribbon.mesh.visible=false;this.ribbon.history=0
      this.progress=0;return
    }
    const job=roleOf(kind),q=sample(p.motion)
    if(this.recent.at(-1)!==kind){
      const ix=this.recent.indexOf(kind)
      if(ix>=0)this.recent.splice(ix,1)
      this.recent.push(kind)
      if(this.recent.length>6){
        const old=this.recent.shift()
        this.cache[old].dispose();this.cache[old]=null
      }
    }
    if(!this.cache[kind])this.cache[kind]=itemGeometry(kind)
    if(!this.item){
      this.item=new T.Mesh(this.cache[kind],this.material)
      this.item.frustumCulled=false
    }
    const item=this.item
    item.visible=true
    if(item.geometry!==this.cache[kind]||this.wasOverlay===show){
      this.progress=0
      this.ribbon.history=0
    }
    item.geometry=this.cache[kind]
    this.progress=Math.min(1,this.progress+dt*6)
    const action=p.slashTime>0?1-p.slashTime/.4:0
    const flash=q?q.impact*.74+q.hold*.26:action?Math.sin(Math.PI*action):0
    const spell=job===1?q?q.hold:Math.sin(Math.PI*Math.min(1,p.actionTime/.34)):0
    this.material.uniforms.hot.value=flash+spell
    this.material.uniforms.pull.value=job===5?tension(p.motion):0
    this.wasOverlay=!show
    if(show){
      if(item.parent!==this.actor)this.actor.add(item,this.ribbon.mesh)
      item.matrixAutoUpdate=false
      avatar.mesh.updateMatrix()
      item.matrix.multiplyMatrices(avatar.mesh.matrix,avatar.grip.matrixWorld)
      item.matrix.scale(this.scale.setScalar([.95,1.06,1.04,.93,1,.84][job]))
      item.matrixWorldNeedsUpdate=true
    }else{
      if(item.parent!==this.hand){
        this.hand.add(item);this.overlay.add(this.ribbon.mesh)
        item.matrixAutoUpdate=true
        item.position.set(0,0,0)
        item.rotation.set(0,0,0)
        item.scale.setScalar(1)
      }
      if(this.eye.aspect!==aspect){this.eye.aspect=aspect;this.eye.updateProjectionMatrix()}
      const walk=Math.min(1,p.speed*.14)
      const swing=q?job===1||job===5||q.dodge||q.plunge?0:-q.swing:cutAngle(action),bob=walk*Math.sin(p.gait)*.019
      const scale=Math.min(1,Math.max(.60,aspect*.92))
      const rise=1-(1-this.progress)**2
      const staff=job===1
      const portrait=Math.min(1,Math.max(0,(.92-aspect)*2.8))
      const side=aspect*(.565-.165*portrait)
      this.hand.position.set(side+scale*(bob+Math.min(0,swing)*.28),
        (staff?-.68:-.66)+.135*portrait-.58*(1-rise)-.18*flash+spell*.11+bob+Math.sin(t*2.5)*.009,
        .095*flash-.16*spell)
      this.hand.rotation.set(-.27-.28*flash-.48*spell+walk*.025*Math.cos(p.gait),
        -.54-.23*flash+Math.sin(t*1.4)*.047,
        (staff?-.22:-.375)+.12*portrait-swing*.93+.16*spell+bob,'ZXY')
      if(job===5)this.hand.position.y+=.28*scale
      if(job===2)this.hand.position.y+=.07*scale
      this.hand.scale.setScalar(scale*[.030,.035,.037,.024,.028,.024][job])
      if(q){
        const {dodge,hold,turn,follow,prep,impact,plunge,dive,superMove}=q
        if(dodge){
          this.hand.position.x+=turn*.11*hold
          this.hand.position.y-=.23*hold
          this.hand.rotation.z+=.31*hold
        }else if(job===5){
          this.hand.position.x-=.22*scale*hold
          this.hand.position.y+=(.11*hold+.064*impact)*scale
          this.hand.position.z-=.32*hold
          this.hand.rotation.z+=.39*hold
          this.hand.rotation.y-=.34*hold
        }else if(job===4||plunge){
          const drop=plunge?dive:follow
          this.hand.position.y+=(.45-.67*drop)*hold*scale
          this.hand.position.x-=.17*drop*scale*hold
          this.hand.rotation.x+=hold*(.8-1.43*drop)
        }else if(job===3){
          this.hand.position.z-=.74*impact-.19*prep
          this.hand.rotation.x-=.82*impact
          this.hand.position.x-=.12*hold*scale
        }else{
          this.hand.position.y+=.14*scale*(prep+impact)
          this.hand.position.z-=impact*.14
          this.hand.rotation.z+=.13*hold*Math.sin(q.t*9)
        }
        if(q.spell){
          this.hand.position.x-=.16*scale*hold
          this.hand.position.y+=scale*hold*(.12*prep+.06*Math.sin(q.t*6.28))
          this.hand.rotation.y+=hold*(.5*prep-.19*impact)
          this.hand.rotation.z+=hold*[.53,.29,-.52,.11,.24,-.18][job]*Math.sin(q.t*6.28)
        }
        if(superMove)this.hand.rotation.y+=.57*Math.sin(q.t*Math.PI*2)
      }
    }
    item.updateWorldMatrix(true,false)
    this.ribbon.update(item,kind,q&&!q.dodge||action>.08?flash:0,dt)
  }
  draw(r){
    if(!this.wasOverlay&&!this.sipping)return
    r.autoClear=false
    r.clearDepth()
    r.render(this.overlay,this.eye)
    r.autoClear=true
  }
}
