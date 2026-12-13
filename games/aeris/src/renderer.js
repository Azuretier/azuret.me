import * as T from 'three'
import {screenVS,skyVS,skyFS,terrainVS,terrainFS,shadowVS,shadowFS} from './shaders.js'
import {glowFS,waterFS} from './water.js'
import {colors} from './tiles.js'
import {cameraPose} from './camera.js'
import {sample} from './motion.js'
import {relics,ores,jobs} from './catalog.js'
import {Avatar} from './avatar.js'
import {Afterimage} from './afterimage.js'
import {Equipment} from './equipment.js'
import {Starlight} from './star.js'

function noiseTexture(){
  let seed=56321
  const pixels=Uint8Array.from({length:65536},()=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return seed>>>24
  })
  const tex=new T.DataTexture(pixels,256,256,T.RedFormat)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.needsUpdate=true
  return tex
}
function target(depth=true){
  const rt=new T.WebGLRenderTarget(16,16,{depthBuffer:depth})
  return rt
}
function screenQuad(material){
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
  mesh.frustumCulled=false
  return mesh
}
const V=T.Vector3, M=T.Matrix4
const suns=[[.196,.18,-1],[-.62,1.24,-.54],[.21,.26,-1]]

export class Renderer{
  constructor(canvas,world,atlas,options) {
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',stencil:false})
    if(!gl)throw Error('WebGL 2')
    const r=this.r=new T.WebGLRenderer({canvas,context:gl,antialias:false,alpha:false})
    r.autoClear=true
    r.info.autoReset=false
    this.world=world
    this.scene=new T.Scene()
    this.terrain=new T.Group()
    this.scene.add(this.terrain)
    this.actors=new T.Group()
    this.scene.add(this.actors)
    this.camera=new T.PerspectiveCamera(67,1,.05,300)
    this.mirrorCamera=this.camera.clone()
    this.light=new T.OrthographicCamera(-144,144,126,-126,.1,434)
    this.shadow=target()
    this.shadow.texture.format=T.RedFormat
    this.shadow.depthTexture=new T.DepthTexture(16,16)
    this.shadow.depthTexture.minFilter=this.shadow.depthTexture.magFilter=T.LinearFilter
    this.shadow.depthTexture.compareFunction=T.LessEqualCompare
    this.main=target()
    this.main.depthTexture=new T.DepthTexture(16,16)
    this.mirror=target()
    this.glow=target(false)
    const values={
      uTime:0,uSun:new V(),uDusk:1,uNight:0,uNoise:noiseTexture(),uLow:0,uRift:0,
      uShadow:this.shadow.depthTexture,uShadowMatrix:new M(),uTexel:new T.Vector2(),
      uLightScreen:new V(),uRes:new T.Vector2(),uRay:new T.Matrix3(),uEye:this.camera.position,
      uLamp:Array.from({length:4},()=>new V(999,999,999)),uAtlas:atlas,uReflect:0,
      uHand:new V(),uRelic:new V(),uGate:new V(),uSurge:new T.Vector4(0,0,0,0),
      uHit:new V(999,999,999),uScene:this.main.texture,uMirror:this.mirror.texture,
      uDepth:this.main.depthTexture,uGlow:this.glow.texture
    }
    const uniforms=this.u=Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]))
    this.avatar=new Avatar(this.actors,uniforms)
    this.echoes=new Afterimage(this.actors)
    this.equipment=new Equipment(this.actors,uniforms)
    this.magic=new Starlight(this.actors,uniforms.uRes)
    const mat=(vertexShader,fragmentShader,extra)=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,...extra})
    this.opaque=mat(terrainVS,terrainFS,{side:T.FrontSide})
    this.depthMat=mat(shadowVS,shadowFS,{colorWrite:false,side:T.FrontSide})
    this.sky=screenQuad(mat(skyVS,skyFS,{depthWrite:false}))
    this.sky.renderOrder=5
    this.scene.add(this.sky)
    this.post=screenQuad(mat(screenVS,waterFS,{depthTest:false,depthWrite:false}))
    this.lightPass=screenQuad(mat(screenVS,glowFS,{depthTest:false,depthWrite:false}))
    this.postCamera=new T.Camera()
    world.createMeshes(this.terrain,this.opaque)
    this.setupParticles()
    this.scale=1
    this.setPreset(options.preset)
    this.setQuality(options.quality)
    this.frame=0
    this.lastReflect=new V(999,999,999)
    this.avg=0;this.samples=0
  }
  replaceWorld(world){
    this.echoes.reset()
    const fresh=new T.Group()
    world.createMeshes(fresh,this.opaque)
    this.scene.remove(this.terrain)
    for(const chunk of this.world.chunks)chunk.geometry.dispose()
    this.world=world
    this.terrain=fresh
    this.scene.add(fresh)
    this.debris.length=0
    this.invalidate()
  }
  setPreset(index){
    const hot=this.world.rift
    this.u.uRift.value=hot?1:0
    this.u.uSun.value.set(...(hot?[.265,.37,-1]:suns[index])).normalize()
    this.u.uNight.value=!hot&&index===2?1:0
    this.u.uDusk.value=!hot&&index===0?1:0
    this.invalidate()
  }
  setQuality(level){
    this.quality=level
    this.scale=level==='low'?.75:level==='high'?1.25:1
    this.resize()
  }
  resize(){
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
    const low=this.quality==='low'||this.scale<.79
    const high=this.quality==='high'
    const maxPixels=high?4100000:low?950000:2350000
    const ratio=Math.min(devicePixelRatio*(high?1.25:1),1.65,this.scale*Math.min(1.3,devicePixelRatio),Math.sqrt(maxPixels/(w*h)))
    const width=Math.max(2,Math.round(w*ratio)),height=Math.max(2,Math.round(h*ratio))
    this.r.setSize(width,height,false)
    const samples=high?Math.min(this.r.capabilities.maxSamples,4):0
    if(samples!==this.main.samples)this.main.dispose()
    this.main.samples=samples
    this.main.setSize(width,height)
    const factor=high?.8:low?.335:.56
    this.mirror.setSize(Math.max(1,Math.floor(width*factor)),Math.max(1,Math.floor(height*factor)))
    this.glow.setSize(Math.max(1,width>>2),Math.max(1,height>>2))
    const mapSize=Math.min(this.r.capabilities.maxTextureSize,high?4096:low?1280:2304)
    this.shadow.setSize(mapSize,mapSize)
    this.u.uTexel.value.set(1/mapSize,1/mapSize)
    this.u.uRes.value.set(width,height)
    this.u.uLow.value=low?1:0
    this.camera.aspect=w/h
    this.camera.updateProjectionMatrix()
    this.mirrorCamera.copy(this.camera)
    this.invalidate()
  }
  invalidate(){
    this.needShadow=this.needLights=this.needMirror=true
  }
  releaseContext(){
    // Detach disposal listeners while the old WebGL context is still lost.
    // The CPU-side arrays stay intact and Three uploads them to the restored
    // context. Otherwise a later chunk edit tries deleting old buffers again.
    const resources=new Set()
    const {scene,equipment,post,lightPass}=this
    for(const root of [scene,equipment.overlay,post,lightPass])root.traverse(o=>{
      if(o.isInstancedMesh)resources.add(o)
      if(o.geometry)resources.add(o.geometry)
      if(o.material)resources.add(o.material)
    })
    for(const item of equipment.cache)if(item)resources.add(item)
    for(const resource of resources)resource.dispose()
    for(const r of [this.main,this.mirror,this.shadow,this.glow,this.depthMat,this.u.uAtlas.value,this.u.uNoise.value])r.dispose()
  }
  restoreContext(){
    this.u.uAtlas.value.needsUpdate=true
    this.u.uNoise.value.needsUpdate=true
    this.resize()
  }
  drawShadow(){
    const {light,scene,r,u}=this
    light.position.copy(u.uSun.value).multiplyScalar(213)
    light.position.y+=16
    light.lookAt(0,16,0)
    light.updateMatrixWorld()
    u.uShadowMatrix.value.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)
    this.sky.visible=this.particles.visible=this.actors.visible=false
    for(const chunk of this.world.chunks)chunk.visible=true
    scene.overrideMaterial=this.depthMat
    r.setRenderTarget(this.shadow)
    r.render(scene,light)
    scene.overrideMaterial=null
    this.sky.visible=this.actors.visible=true
    this.needShadow=false
  }
  setupParticles(){
    const points=this.particles=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),200)
    points.frustumCulled=false
    points.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.dust=Array.from({length:120},(_,i)=>({x:Math.random()*40,y:Math.random()*17,z:Math.random()*40,r:.012+Math.random()*.025,t:Math.random()*6.28}))
    this.debris=[]
    this.scene.add(points)
    this.box=new T.Object3D()
    this.tint=new T.Color()
  }
  burst(x,y,z,id,arcane=false){
    for(let i=0;i<11;i++)this.debris.push({x:x+.1+.8*Math.random(),y:y+.1+.8*Math.random(),z:z+.1+.8*Math.random(),vx:Math.random()*4-2,vy:Math.random()*4.5,vz:Math.random()*4-2,age:.32+Math.random()*.32,id,arcane,
      color:arcane?(i%4===0?0xfffae4:id===8?0xffbf39:id===12?0xff5b30:0x53fce5):parseInt(colors[id],16)})
    if(this.debris.length>75)this.debris.splice(0,this.debris.length-75)
  }
  animateParticles(p,dt,t){
    const {particles,box,tint}=this
    let count=0
    if(!this.u.uLow.value)for(const flake of this.dust){
      const dx=((flake.x-p.x+t*.42+140)%40)-20,dz=((flake.z-p.z+140)%40)-20
      const y=this.world.rift?8+((flake.y+t*1.4)%17):5.8+((flake.y-t*.31+170000)%17)
      const size=flake.r*Math.max(0,1-(dx*dx+dz*dz)*.0025)
      if(y>p.eyeY+11||size<.007)continue
      box.position.set(p.x+dx+Math.sin(t*.61+flake.t)*.54,y,p.z+dz)
      box.scale.set(size*1.55,size*.38,size)
      box.rotation.set(t+flake.t,t*.38,flake.t)
      box.updateMatrix()
      particles.setMatrixAt(count,box.matrix)
      particles.setColorAt(count++,tint.setHex(this.world.rift?(flake.x>22?0xff7632:0xffca54):this.u.uNight.value?0x78ffbc:flake.x>17?0xffc656:0xfff8a6,T.LinearSRGBColorSpace))
    }
    for(let i=this.debris.length-1;i>=0;i--){
      const b=this.debris[i]
      b.age-=dt
      if(b.age<=0){this.debris.splice(i,1);continue}
      b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.vy-=13*dt
      box.position.set(b.x,b.y,b.z)
      box.rotation.set(b.age*7,b.age*2,i)
      if(b.arcane){
        const width=Math.min(.061,b.age*.23)
        box.scale.set(width,width*1.8,width)
      }else box.scale.setScalar(Math.min(.115,b.age*.6))
      box.updateMatrix()
      particles.setMatrixAt(count,box.matrix)
      particles.setColorAt(count++,tint.setHex(b.color,T.LinearSRGBColorSpace))
    }
    particles.count=count
    particles.visible=count>0
    particles.instanceMatrix.needsUpdate=true
    if(particles.instanceColor)particles.instanceColor.needsUpdate=true
  }
  sample(seconds){
    if(this.quality!=='auto'||seconds<=0)return
    this.samples++;this.avg+=Math.min(seconds,.25)
    if(this.samples>64||this.avg>1.8){
      const avg=this.avg/this.samples
      const scale=this.scale
      if(avg>.025&&scale>.63)this.scale=Math.max(.62,this.scale-.14)
      if(avg<.0175&&scale<1)this.scale=Math.min(1,this.scale+.08)
      if(scale!==this.scale)this.resize()
      this.avg=this.samples=0
    }
  }
  draw(p,dt,t,overlay=null){
    const {r,scene,camera:cam,mirrorCamera:mc,u}=this
    this.frame++
    r.info.reset()
    u.uTime.value=t
    const move=this.steady?null:sample(p.motion)
    const surge=move?.superMove?Math.sin(Math.PI*move.t)**2:0
    const cast=surge&&p.camera===1?Math.sin(Math.PI*Math.pow(move.t,.69))**2:0
    const pose=cameraPose(p,cast,move?.job)
    if(surge){
      const rgb=jobs[move.job].tint
      u.uSurge.value.set((rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255,surge)
    }else u.uSurge.value.w=0
    const kick=this.steady?0:p.kick||0
    const push=move?move.dodge?7*move.hold:move.superMove?5*move.impact-4*move.prep:move.impact*1.65:0
    const target=67+push+kick*2-5*cast
    if(Math.abs(target-cam.fov)>.013){
      cam.fov+=(target-cam.fov)*(1-Math.exp(-dt*15))
      if(Math.abs(target-cam.fov)<.02)cam.fov=target
      cam.updateProjectionMatrix()
      mc.fov=cam.fov;mc.updateProjectionMatrix()
    }
    cam.position.set(pose.cx,pose.cy,pose.cz)
    const roll=move?(move.dodge?-.029*move.turn*move.hold:.008*move.swing+.023*cast*move.side):0
    cam.rotation.set(pose.pitch+kick*.012,pose.yaw,roll,'YXZ')
    this.avatar.update(p,dt,t,pose.show,p.crowned)
    this.echoes.update(this.avatar,p,dt,pose.show&&!this.steady,u.uLow.value>.5)
    this.equipment.update(p,this.avatar,pose.show,cam.aspect,dt,t,!pose.show&&this.hideTarget)
    const light=u.uRelic.value
    if(this.equipment.item?.visible&&(relics[p.equipment].rank>0||move)){
      if(p.equipment===1)light.set(.14,.91,1)
      else if(p.equipment===2)light.set(1,.24,.056)
      else {const c=ores[relics[p.equipment].ore].gem;light.set((c>>16)/255,((c>>8)&255)/255,(c&255)/255).multiplyScalar(.63)}
      light.multiplyScalar(.77+.09*Math.sin(t*3.2)+this.equipment.material.uniforms.hot.value*.46)
      if(pose.show)u.uHand.value.set(0,23,0).applyMatrix4(this.equipment.item.matrixWorld)
      else u.uHand.value.set(p.x+.39*Math.cos(p.yaw)+.52*pose.dx,p.eyeY-.14+.52*pose.dy,p.z-.39*Math.sin(p.yaw)+.52*pose.dz)
    }else light.setScalar(0)
    cam.updateMatrixWorld()
    this.magic.update(this.beam,cam,this.equipment,pose,p)
    const mw=cam.matrixWorld.elements,proj=cam.projectionMatrix.elements
    u.uRay.value.set(mw[0]/proj[0],mw[4]/proj[5],-mw[8],mw[1]/proj[0],mw[5]/proj[5],-mw[9],mw[2]/proj[0],mw[6]/proj[5],-mw[10])
    const l=u.uLightScreen.value
    l.copy(u.uSun.value).multiplyScalar(100).add(cam.position).project(cam)
    l.set(l.x*.5+.5,l.y*.5+.5,l.z<1?1:-1)
    if(this.needLights||this.frame%27===0){
      this.world.lightsNear(cam.position,u.uLamp.value)
      this.needLights=false
    }
    if(this.needShadow)this.drawShadow()
    const low=u.uLow.value>.5
    for(const chunk of this.world.chunks){
      chunk.visible=!low||chunk.geometry.boundingBox.distanceToPoint(cam.position)<114
    }
    const hit=!this.hideTarget&&p.active&&p.camera!==2&&p.equipment<0&&p.target
    if(hit)u.uHit.value.set(hit.x+.5,hit.y+.5,hit.z+.5)
    else u.uHit.value.set(999,999,999)
    if (!this.world.rift&&cam.position.y>=this.world.sea&&pose.pitch<.60&&(this.needMirror||this.frame%6===0||this.lastReflect.distanceToSquared(cam.position)>.00001||Math.abs(mc.rotation.y-pose.yaw)+Math.abs(mc.rotation.x+pose.pitch)>.0002)){
      this.particles.visible=this.actors.visible=false
      this.lastReflect.copy(cam.position)
      mc.position.set(cam.position.x,2*this.world.sea-cam.position.y,cam.position.z)
      mc.rotation.set(-pose.pitch,pose.yaw,0,'YXZ')
      u.uReflect.value=1
      r.setRenderTarget(this.mirror)
      r.render(scene,mc)
      this.actors.visible=true
      u.uReflect.value=0
      this.needMirror=false
    }
    this.animateParticles(p,dt,t)
    r.setRenderTarget(this.main)
    r.render(scene,cam)
    overlay?.(r)
    r.setRenderTarget(this.glow)
    r.render(this.lightPass,this.postCamera)
    r.setRenderTarget(null)
    r.render(this.post,this.postCamera)
    this.equipment.draw(r)
  }
}
