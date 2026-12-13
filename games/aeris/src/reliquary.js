import {Inlay} from './inlay.js'
import {ores} from './catalog.js'
import {telegraph} from './patterns.js'

const ink=0x171930,slate=0x353962,iron=0x747294,white=0xfff4d8
const bronze=0x7d362f,copper=0xba5a26,gold=0xf4a031,lemon=0xffdc77,pearl=0xfff8dd
const blue=0x145385,sea=0x0f938c,mint=0x5dfff0,ruby=0xff4934
const pairs=[-1,1],pi4=Math.PI/4,pi2=Math.PI*2
const glow=[0xff8d42,0x8deeff,0xc18bff,0xff464b]
const hue=[0xa44235,0x157e96,0x59458d,0x7f2648]
// Articulated stone sentinels, the archivist, ore clusters and warning runes
// are one instanced draw even with every courtyard visible.
export class Reliquary{
  constructor(view){
    this.b=new Inlay(view.actors,1152,view.u)
  }
  draw(exp,t,p){
    const b=this.b
    b.reset()
    for(const n of exp.nodes){
      if(n.wait>0)continue
      const {x,y,z}=n.pos,ore=ores[n.ore]
      if((p.x-x)**2+(p.z-z)**2>42**2)continue
      b.at(x,y+.055,z,t*.36+n.i,0,0,.052)
      b.box(0,0,0,9,2,8,ink)
      b.box(0,1,0,7,1,7,ore.shade)
      for(let k=-1;k<=1;k++){
        const h=4+(k===0?4:k)
        b.box(k*3,h*.57,k,2.8,h,2.6,ore.mid,.18,-k*.32)
        b.box(k*3.7,h*.85,k+.83,2.4,h*.55,1.2,ore.edge,.4,-k*.32)
        b.box(k*4,h+.74,k,1.85,2.3,1.75,ore.gem,.82,pi4,-k*.62)
      }
      const a=n.i+t*2.5
      b.box(Math.cos(a)*2,13+Math.sin(a)*1.7,0,1.32,1.32,1.32,ore.gem,1,pi4,a)
    }
    if(exp.ruins){
      this.archivist(exp.npc,t,p,exp.run.quest)
      for(const [i,v] of exp.altars.entries()){
        const active=exp.run.beacons&(1<<i)
        const stone=active?mint:exp.list[i].life?glow[i]:lemon
        b.at(v.x,13,v.z,t,0,0,.05)
        for(let j=0;j<4;j++)b.box(0,j*2,0,17-2*j,2.2,17-2*j,j===0?ink:j===2?gold:slate,0,j*.16)
        const y=24+2*Math.cos(3*t+i)
        for(let j=-3;j<=3;j++){
          const width=13-3*Math.abs(j)
          b.box(0,y+j*3,0,width,3.05,width,Math.abs(j)===2?white:stone,.62,j*.14+t*.51)
        }
        for(let j=0;j<8;j++){
          const a=j*pi4
          b.box(15*Math.cos(a),y+Math.sin(a)*7,Math.sin(a)*15,2.4,2.4,2.4,lemon,1,pi4,a)
        }
        if(active){
          b.box(0,87,0,1.4,146,1.4,stone,1,0,pi4)
          for(let j=0;j<15;j++){
            const r=(t*.32+j*.31)%1
            b.box(8*Math.sin(t+j),38+90*r,8*Math.cos(t+j),2*(1-r),2.6,2*(1-r),stone,.95,pi4,t)
          }
        }
      }
    }
    for(const s of exp.list)if(s.life&&Math.hypot(s.pos.x-p.x,s.pos.z-p.z)<57)this.warden(s,t)
    b.finish()
  }
  archivist(v,t,p,q){
    const b=this.b
    const a=Math.atan2(p.x-v.x,p.z-v.z)
    b.at(v.x,v.y-1,v.z,a,0,0,.039)
    const hair=0x3e2547,braid=0x74394b,skin=0xffc28e
    for(const s of pairs){
      b.box(s*3.2,4,0,5.3,7,6,ink)
      b.box(s*3.2,2,1,5.7,4,7,bronze)
      b.box(s*3.2,3.5,1,5.9,1,7.3,gold)
    }
    b.box(0,11,0,15,11,10,blue)
    b.box(0,6,0,16,2,10.4,ink)
    b.box(0,7,0,16,1.1,11,lemon)
    b.box(0,20,0,13,13,9,sea)
    b.box(0,17,0,14,3,10,bronze)
    b.box(0,17,5.3,4,4,1,gold,0,pi4)
    b.box(0,24,0,16,4,10,white)
    b.box(0,24,5.5,3,3,1.5,mint,.7,pi4)
    b.box(0,33,0,15,14,13,hair)
    b.box(0,32,4,13,10,7,skin)
    b.box(0,37,4,14,4,9,braid)
    b.box(-4,35.4,7.4,5,3.2,2,hair,.02,.3)
    b.box(0,40,0,22,2,19,ink)
    b.box(0,41.2,0,20,1,18,lemon)
    b.box(0,43,0,15,3,14,sea)
    b.box(-1,46,0,12,3,12,blue)
    b.box(-3,49,0,8,3,9,ink)
    b.box(-5,51,0,4,2,5,gold)
    b.box(0,42,9,3.8,3.8,1.4,gold,0,pi4)
    b.box(0,42,10,2,2,.7,mint,.85,pi4)
    const wave=Math.sin(t*3)
    for(const s of pairs){
      b.box(3.5*s,32.8,7.68,1.7,2.85,.9,ink)
      b.box(3.5*s,33.6,8.2,.94,.8,.45,white,.74)
      b.box(4.2*s,30.6,7.7,2.2,.8,.5,0xea8358)
      b.box(7*s,30,4,2.3,12,5,braid)
      b.box(7*s,24.7,4,2.5,2,5.3,gold)
      b.box(8*s,21.4,0,5,6,8.6,blue,0,s*.22)
      b.box(8.3*s,19,4,5.2,6,7,gold,0,-s*.13)
      b.box(7.4*s,20,8.6,4.8,4.8,5,skin)
      // Open brass-bound atlas with moving pages.
      b.box(s*3.3,22+.44*wave,11,7,9,1.7,bronze,0,-s*.07,s*.42,-.36)
      b.box(s*3.2,22.8+.44*wave,10.8,6,8.4,2,white,0,-s*.07,s*.42,-.36)
      b.box(s*3.3,22+.44*wave,12.1,3.3,3.3,.82,lemon,.34,pi4,s*.42,-.36)
    }
    if(q===0||q===4){
      b.box(0,63+wave,0,7,7,2.6,gold,.87,pi4)
      b.box(0,63+wave,1.7,4.6,4.6,1.2,white,1,pi4)
      b.box(0,57+wave,0,2.2,2.2,2.2,lemon,1,pi4,t)
    }
  }
  warden(s,t){
    const {pos,i,king,down,hit,wind}=s,b=this.b
    const a=t*2.25+i*2
    const open=wind>0?1-wind/s.cast:0
    const dim=down?iron:glow[i],cloth=hue[i],accent=wind?ruby:dim
    const drift=Math.sin(a),lift=down?-.58:.10*drift+.28*open
    const angle=s.yaw
    b.at(pos.x,pos.y+lift,pos.z,angle,.18*hit+(down?.45:0)-.23*open,.1*hit,king?.087:.059)
    b.box(0,0,0,16,14,11,ink)
    b.box(0,.8,0,17,11,12.8,slate)
    b.box(0,2.8,5.6,11,11,3,bronze,0,pi4)
    b.box(0,2.8,7.5,8.9,8.9,2,gold,.09,pi4)
    b.box(0,2.8,9,6.4,6.4,2,ink,.04,pi4)
    b.box(0,2.8,10.5,4.9,4.9,3,accent,down?.14:.91,pi4,a)
    b.box(0,2.8,12.1,2.1,2.1,1.8,white,.87,pi4)
    b.box(0,-6,0,14,3.6,11.8,cloth)
    b.box(0,-7.8,0,12,1.9,11,gold)
    b.box(0,-10,0,10,3.2,8,ink)
    b.box(0,-13+drift,0,5.7,5.7,5.7,dim,.8,pi4,a)
    b.box(0,13,0,13,11,10,ink)
    b.box(0,12.5,1.8,11,8,8,cloth)
    b.box(0,12,5.55,10.2,4.4,1.9,ink)
    b.box(0,17,0,15,3,12,iron)
    b.box(0,18.6,0,13,1.9,10,slate)
    b.box(0,15,6.2,3.4,4.6,2,gold,.08,pi4)
    for(const d of pairs){
      b.box(d*2.3,12.35,6.88,3.4,down?.5:1.83,.68,accent,.94,d*.24)
      b.box(d*5.9,12.1,5.1,2,7.7,4,slate)
      b.box(d*6,8.6,5.2,2.2,1.8,4.1,lemon)
      b.box(d*7.3,17,1,3.8,6,6,gold,0,-d*.43)
      b.box(d*9.6,20.4,1,2.9,5.5,3.7,lemon,.1,-d*.55)
      if(king){
        b.box(d*11,24,1,2.2,5.6,3,accent,.94,-d*.31)
        for(let n=0;n<3;n++)b.box(d*(10+n*3),8+n*4,-5,3.5,13,3,cloth,.1,-d*.9)
      }
      const j=down?-3:1.58*Math.sin(a+d*.5)+open*8
      b.box(d*11,6+j*.6,0,8,8,10,ink,0,-d*.28)
      b.box(d*11.5,7+j*.6,.4,8.2,7.2,10.5,cloth,0,-d*.28)
      b.box(d*12.4,7+j*.6,5.95,5.8,5.8,2.8,iron,0,pi4)
      b.box(d*12.4,7+j*.6,7.7,3.5,3.5,1.2,accent,.64,pi4)
      const x=d*(14+j*.31),z=4+open*8
      b.box(x,j-3,z,8,10,9,ink,0,d*.23)
      b.box(x,j+.5,z,9,3,10,gold,.1,d*.23)
      b.box(x,j-4,z,8.6,5,9.5,slate,0,d*.23)
      for(let n=-1;n<=1;n++)b.box(x+n*2.5,j-5.5+d*n*.45,z+4.7,2.25,5,2.1,n===0?iron:cloth)
      b.box(x,j-1.5,z+5,8.2,1,1.3,accent,.8,d*.23)
    }
    if(hit>.36)b.box(0,0,0,17.2,14,13,pearl,.8)
    if(s.anger||s.life<s.max){
      b.at(pos.x,pos.y+lift+(king?2.82:1.7),pos.z,angle,0,0,king?.076:.05)
      const h=s.life/s.max,g=down?1:s.stagger/s.endurance
      b.box(0,0,0,27,3.3,1,ink)
      b.box(13*(h-1),.3,.72,26*h,1.5,.62,down?mint:ruby,.72)
      if(g)b.box(13*(g-1),-1,.72,26*g,.6,.72,lemon,1)
    }
    if(wind>0)telegraph(b,s,open)
  }
}
