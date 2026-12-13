import {Vector3 as V} from 'three'
import {Inlay} from './inlay.js'
import {trace} from './player.js'

const nests=[[-1.25,14.5,24.2],[8.6,9,9.4],[-7.9,9.15,6],[12.4,9.2,-16],[.4,15.05,34.5]]
const maxLife=32
const temp=new V(),toHero=new V(),rest=new V()
const floor=Math.floor
const free=(world,p)=>!world.get(floor(p.x),floor(p.y),floor(p.z))
export function unobstructed(world,a,b){
  return free(world,a)&&!trace(world,a.x,a.y,a.z,b.x-a.x,b.y-a.y,b.z-a.z,1)
}

// Small clockwork spirits guard the cove. They ignore builders until struck.
// A spirit winds up in place before committing to a short, dodgeable dive.
export class Spirits {
  constructor(view){
    this.paint=new Inlay(view.actors,448,view.u)
    this.camera=view.camera
    this.list=[]
  }
  perchX(){
    // Keep the first spirit in the player's view in portrait, too. Changing
    // aspect only moves its idle perch, never a dive already in progress.
    const aspect=this.camera?.aspect||1.6
    return .5-Math.min(1.75,aspect*1.35)
  }
  reset(active){
    this.list=active?nests.map(([x,y,z],i)=>({
      home:new V(x,y,z),pos:new V(x,y,z),velocity:new V(),i,life:maxLife,
      anger:0,dive:0,wind:0,recover:0,hit:0,asleep:0,yaw:0,hidden:false
    })):[]
    if(active)this.list[0].pos.x=this.list[0].home.x=this.perchX()
  }
  damage(s,amount){
    s.hit=1
    s.life=Math.max(0,s.life-amount)
    if(s.life===0){
      s.asleep=26
      s.dive=s.anger=s.wind=s.recover=0
      return true
    }
    if(!s.anger)s.recover=.6
    s.anger=8
    return false
  }
  tick(p,run,t,dt,enc=null){
    const w=p.world
    const host=p
    for(const s of this.list){
      p=enc?.closest(s.pos,host)||host
      toHero.set(p.x,p.y+1.18,p.z)
      if(s.asleep>0){
        if((s.asleep-=dt)>0)continue
        s.life=maxLife;s.hit=0;s.pos.copy(s.home)
      }
      const {pos,home,i}=s
      if(i===0&&!s.anger&&!s.dive)home.x=this.perchX()
      if(!free(w,pos)){
        // Building on a perch must never trap an invulnerable attacker.
        pos.copy(home)
        for(let k=0;k<8&&!free(w,pos);k++)pos.y+=1
        s.hidden=!free(w,pos)
        s.anger=s.dive=s.wind=0
        if(s.hidden)continue
      }else s.hidden=false
      s.hit=Math.max(0,s.hit-dt*4)
      const d=pos.distanceTo(toHero)
      if(s.anger>0)s.anger=d>12||home.distanceTo(toHero)>14?0:Math.max(0,s.anger-dt)
      const attention=s.anger>0
      if(s.dive>0){
        const left=Math.min(s.dive,dt)
        s.dive=Math.max(0,s.dive-dt)
        const steps=Math.ceil(left*68)
        for(let k=0;k<steps;k++){
          temp.copy(pos).addScaledVector(s.velocity,left/steps)
          if(!unobstructed(w,pos,temp)){s.dive=0;break}
          pos.copy(temp)
          if(pos.distanceToSquared(toHero)<.85&&unobstructed(w,pos,toHero)){
            if(enc)enc.injure(p,7,'灯霊の突進に当たった')
            else run.hurt(7,'灯霊の突進に当たった')
            s.dive=0;break
          }
        }
        if(s.dive===0)s.recover=1.42
        continue
      }
      s.yaw=Math.atan2(p.x-pos.x,p.z-pos.z)
      if(!attention)s.wind=0
      if(s.wind>0){
        s.wind=Math.max(0,s.wind-dt)
        if(s.wind===0&&d<6.5&&unobstructed(w,pos,toHero)){
          s.velocity.subVectors(toHero,pos).normalize().multiplyScalar(10)
          s.dive=.48
        }
        continue
      }
      s.recover=Math.max(0,s.recover-dt)
      if(attention&&d<4.3&&s.recover===0&&unobstructed(w,pos,toHero)){
        s.wind=.68
        continue
      }
      const a=t*.92+i*2.4
      if(attention&&s.recover===0){
        rest.copy(toHero);rest.y+=.4
      }else{
        rest.copy(home)
        rest.x+=.13*Math.sin(a)
        rest.y+=.11*Math.sin(a*2.35)
        rest.z+=.1*Math.cos(a*.89)
      }
      temp.subVectors(rest,pos).clampLength(0,2.45*dt).add(pos)
      if(unobstructed(w,pos,temp))pos.copy(temp)
    }
  }
  draw(t){
    const b=this.paint
    b.reset()
    for(const s of this.list){
      if(!s.life||s.hidden)continue
      const {x,y,z}=s.pos
      const a=t*2.1+s.i*2.4,flick=Math.sin(a*4.2)
      const warn=s.dive||s.wind
      const pearl=warn?0xffedd1:0xe6fffc,shine=warn?0xff7733:0x4cfff2
      const dark=warn?0x83283c:s.i%2?0x482956:0x114461,sea=warn?0xdc4b39:s.i%2?0x9657b5:0x138c99
      const cut=0x211a38,bronze=0x934524,gold=0xf7a237,light=0xffde6d
      const size=.034*(1+.08*s.hit+.16*s.wind)
      b.at(x,y+.018*Math.sin(a),z,s.yaw+.07*Math.sin(a*.5),-.13+.18*s.hit+.42*Math.min(1,s.dive*5),.08*Math.cos(a)+s.hit*.31,size)
      // Hood with a gold diadem, a glowing visor and a dangling crystal.
      b.box(0,0,0,11,9,9,cut)
      b.box(0,1,-.3,12,6,8,dark)
      b.box(0,.2,3.2,10,7,4,0x161933)
      b.box(0,4,0,10,3,8.8,sea)
      b.box(0,5.5,0,7.2,1.45,7.8,dark)
      b.box(0,4.6,4.64,7,1.5,1,gold)
      b.box(0,4.4,5.24,2.7,2.7,1.4,bronze,0,.785)
      b.box(0,4.4,6,1.96,1.96,.6,light,.36,.785)
      b.box(0,4.4,6.44,1.18,1.18,.48,pearl,1,.785)
      b.box(0,-4.38,0,9.5,1.45,8.85,gold)
      b.box(0,-5.66,0,7.3,1.34,7.14,bronze)
      b.box(0,-6.8,0,4.4,1.2,5.5,cut)
      b.box(0,-8+.33*flick,0,2.95,2.95,2.95,shine,.85,.785,a)
      b.box(0,-8.3+.33*flick,1.7,1.6,1.6,1.6,pearl,1,.785,a)
      b.box(0,-2.1,5.7,1.88,1.55,1.3,gold,.13,.785)
      const blink=1-.88*Math.max(0,1-Math.abs((t+s.i)%4-2)*11)
      for(const side of [-1,1]){
        const f=side
        b.box(f*4.94,.3,3.94,1.25,7,2.7,sea)
        b.box(f*5,2.9,4.5,2,2.35,2.5,light)
        b.box(f*5,-2.9,4.45,1.62,1.65,2.3,bronze)
        b.box(f*4.91,5.5,0,2.05,4.6,3.7,gold,0,-f*.39)
        b.box(f*6.45,7.9,0,1.81,2.72,2.8,light,.27,-f*.66)
        b.box(f*2.31,.3,5.41,2.4,3.76*blink,.48,dark)
        b.box(f*2.31,.36,5.8,1.73,2.93*blink,.5,shine,.86,s.anger?f*.34:0)
        b.box(f*2.31,.91,6.15,1.3,1.66*blink,.28,pearl,1,s.anger?f*.34:0)
        // Three overlapping feather plates each rotate about the wing root.
        b.box(f*6.47,.15,0,2.5,4.7,4.7,bronze)
        b.box(f*6.4,.48,.4,2.78,3.8,4.8,gold)
        for(let n=0;n<3;n++){
          const angle=.52+.53*flick-.33*n
          const len=6.3-1.23*n
          const xx=f*(7.4+Math.cos(angle)*len*.5)
          const yy=1.5-1.75*n+Math.sin(angle)*len*.5
          b.box(xx,yy,-1.2+n*.73,len,2.36,2.15,n===0?sea:dark,.06,f*angle)
          b.box(xx,yy+.32,.02+n*.73,len-.82,1.06,.46,n===0?pearl:shine,.64,f*angle)
        }
      }
      for(let i=0;i<4;i++){
        const phase=(t*.53+i*.25)%1
        b.box(Math.sin(i*2.4+a)*5*phase,-7-12*phase,Math.cos(i+a)*3,1.26*(1-phase),1.53*(1-phase),1.26*(1-phase),i%2?light:shine,.88,.785,t+i)
      }
      if(s.hit>.42)b.box(0,0,0,11.2,9.1,10.7,0xffd58a,.9)
      if(s.anger>0){
        b.box(0,12,0,14,1.64,1,cut)
        b.box(-6.5*(1-s.life/maxLife),12,.67,13*s.life/maxLife,.9,.54,warn?0xff603f:0xffbe47,.76)
      }
    }
    b.finish()
  }
}
