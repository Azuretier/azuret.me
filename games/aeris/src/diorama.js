import * as T from 'three'
import {Avatar} from './avatar.js'
import {Equipment} from './equipment.js'
import {Inlay} from './inlay.js'
import {relics,jobs} from './catalog.js'

const {sin,cos,PI}=Math
const fract=x=>x-Math.floor(x)
const noise=i=>fract(sin(i*13.547)*24518.2)

// A small living diorama in front of the current world. It shares the
// color buffer and bloom pass with the world but never edits its voxels.
export class Diorama{
  constructor(view){
    this.scene=new T.Scene()
    this.camera=new T.PerspectiveCamera(32,1,.08,70)
    this.w=0;this.h=0
    const u={...view.u,uDusk:{value:.55},uNight:{value:.06},uRift:{value:0},uSun:{value:new T.Vector3(.43,.82,-.67).normalize()}}
    this.hero=new Avatar(this.scene,u)
    this.gear=new Equipment(this.scene,u)
    this.stone=new Inlay(this.scene,640,u)
    this.wisp=new Inlay(this.scene,150,u)
    this.player={x:0,y:0,z:0,yaw:0,pitch:0,actionTime:0,slashTime:0,grounded:true,flying:false,
      speed:0,vx:0,vy:0,vz:0,equipment:0,role:0,world:{sea:-8,get:(x,y)=>y<0?3:0}}
    this.time=0;this.enter=0
    this.makeBase()
  }
  makeBase(){
    const s=this.stone
    const block=(...a)=>s.box(...a)
    s.at(0,0,0)
    for(let i=-4;i<=4;i++)for(let j=-3;j<=2;j++){
      const n=(i+5)*12+j+5,r=noise(n),x=i*.58,z=j*.58
      if(Math.hypot(i*.74,j)>3.33+r*.81)continue
      const h=Math.hypot(i,j)<1.55?0:-.11-.16*Math.floor(r*3)
      block(x,h-.79,z,.582,1.4,.582,r>.53?0x334572:0x565a83)
      block(x,h-.107,z,.583,.143,.583,r<.3?0x1a5364:0x448787)
      block(x,h-.032,z,.585,.064,.585,r>.48?0x61bf71:0x83ce77)
      if(h===0)continue
      for(let k=0;k<4;k++){
        const a=x+(noise(n*2+k)-.5)*.47,b=z+(noise(n*3-k)-.5)*.47
        const d=noise(n*4+k)
        block(a,h+d*.081,b,.041+.07*d,.03+d*.17,.047,d>.5?0xb1ef75:0x51ac72,.1,-.24+d*.54,d)
        if(k<2&&d>.42){
          block(a,h+.21*d,b,.086,.073,.084,k?0xffb637:0xff759e,.51)
          block(a-.032,h+.21*d+.036,b,.038,.037,.036,0xfff9c2,.8)
        }
      }
    }
    // A broken prism waystone, brass bands and a ring of inlaid runes.
    for(const [i,j,r] of [[-1.4,.48,1.22],[1.18,.85,.86],[-.97,-.69,.52],[1.63,-.25,.42]]){
      s.at(i,-.26,j,.31,0,0,r)
      block(0,.03,0,.49,.38,.5,0x303660)
      block(0,.2,0,.51,.05,.52,0xfec65c)
      block(0,.27,0,.405,.1,.41,0x215575)
      for(const k of [-1,0,1]){
        const h=k?.18:.36
        block(k*.12,.31+h*.46,0,.115,h,.129,k===0?0x0be8e0:0x178bc9,.53,-k*.27,.785)
        block(k*.14,.32+h,0,.079,.08,.084,0xa4fff0,.92,PI*.25)
      }
    }
    s.at(0,0,0)
    for(let k=0;k<24;k++){
      const angle=k*PI/12
      block(.67*sin(angle),.003,.67*cos(angle),.13,.008,.042,k%3?0xffefa6:0x89fff4,.52,0,angle)
    }
    s.finish()
  }
  companion(t,tint,compact){
    const s=this.wisp
    s.reset()
    const phi=t*.88
    const float=1.7+.088*sin(phi*2.1)
    s.at(-.8+.072*sin(phi),float,-.14+.12*cos(phi),-.58+.25*cos(phi),.12,.08*sin(2*phi),compact?.85:1)
    const box=(...a)=>s.box(...a)
    const gold=0xffbc43,blue=0x122447,brass=0x9c5033
    box(0,0,0,.283,.278,.26,blue)
    box(0,-.01,-.14,.241,.162,.066,0x186186)
    box(0,0,-.17,.19,.114,.031,0x08203e)
    box(0,-.14,0,.25,.056,.21,brass)
    box(0,-.13,-.005,.29,.026,.246,gold)
    box(0,.16,0,.278,.07,.265,brass)
    box(0,.13,0,.32,.045,.28,gold)
    box(0,.134,-.16,.116,.116,.03,0xffec9a,.38,PI/4)
    box(0,.134,-.182,.066,.066,.021,tint,.88,PI/4)
    box(0,.21,0,.104,.08,.123,0x249ac4)
    box(.042,.269,0,.053,.116,.055,0x8dffed,.56,-.72)
    box(0,-.214,0,.09,.09,.08,tint,1,PI/4)
    for(const side of [-1,1]){
      box(.049*side,0,-.19,.034,.07,.033,0x90fff9,1)
      const angle=.39+.37*sin(t*7.35)
      for(let j=0;j<3;j++){
        const a=angle-j*.47
        const x=side*(.143+.129*cos(a)),y=.025+.124*sin(a)-j*.018
        box(x,y,0,.25-j*.041,.05,.075,j?0x2ee8fe:0xfaffed,.76,side*a)
        box(x+side*.09*cos(a),y+.094*sin(a),0,.067,.058,.073,j?0x8bfcec:gold,.92,side*a)
      }
      box(.154*side,.024,0,.086,.117,.182,gold,.22,.43*side)
    }
    s.at(0,0,0)
    for(let j=0;j<34;j++){
      const q=j*2.4+.116*t,h=fract(noise(j*7)+t*(.059+.021*noise(j+6)))
      const size=.006+.027*sin(PI*h)
      const r=.76+noise(j)*1.04
      box(cos(q)*r,h*2.58,sin(q)*r,size,size*1.4,size,j%2?tint:0xffdd72,.95,t+j,t)
    }
    s.finish()
  }
  draw(renderer,dt,t,id,won,steady){
    if(this.id!==id){this.id=id;this.enter=steady?1:0}
    this.enter=Math.min(1,this.enter+dt*2.9)
    const player=this.player,job=relics[id].job
    const w=innerWidth,h=innerHeight,compact=w/h<1.03
    const size=Math.max(1,compact?Math.min(h*.345,w*.634):Math.min(h*.606,w*.422))
    const cx=w*(compact?.636:.721),cy=h*(compact?.414:.452)
    const cam=this.camera,dist=h*1.085/(Math.tan(PI*16/180)*size)
    this.time+=dt
    const q=steady?1.7:this.time,angle=-.39+.047*sin(.62*q),alpha=.093+.018*sin(.38*q)
    cam.position.set(dist*sin(angle),1+dist*alpha,-dist*cos(angle))
    cam.lookAt(0,1,0)
    if(w!==this.w||h!==this.h){
      cam.setViewOffset(w,h,w*.5-cx,h*.5-cy,w,h)
      this.w=w;this.h=h
    }
    player.yaw=.062+.037*cos(q*.59)+.73*(1-this.enter)**3
    player.pitch=-.045+.03*sin(q*.91)
    player.role=job;player.equipment=id
    this.hero.update(player,dt,t,true,won)
    this.gear.update(player,this.hero,true,cam.aspect,dt,t,false)
    this.companion(q,jobs[job].glint,compact)
    // Keep the distant terrain's depth for the water composite. Reserve
    // a near slice only at pixels actually covered by the foreground.
    const gl=renderer.getContext()
    renderer.autoClear=false
    gl.depthRange(0,.18)
    try{renderer.render(this.scene,cam)}
    finally{gl.depthRange(0,1);renderer.autoClear=true}
  }
  dispose(){
    const all=new Set(this.gear.cache.filter(Boolean))
    for(const tree of [this.scene,this.gear.overlay])tree.traverse(o=>{
      if(o.isInstancedMesh)all.add(o)
      if(o.geometry)all.add(o.geometry)
      if(o.material)all.add(o.material)
    })
    for(const resource of all)resource.dispose()
  }
}
