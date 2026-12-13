import {Vector3 as V} from 'three'

// World-space calligraphy. Reuse the existing triangle stream and scratch
// vectors, so the full cast and the small skill versions need no extra passes.
const prev=new V(),next=new V(),root=new V()
const {sin,cos,PI}=Math,turn=PI*2
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>x*x*(3-2*x)
const ease=x=>1-(1-clamp(x))**3
const phase=(x,begin,end)=>smooth(clamp((x-begin)/(end-begin)))
export function signature(fx,e,x){
  const {pos:o,yaw,n:job,type}=e,full=type==='super'
  if(!Number.isInteger(job)||job<0||job>5)return
  const size=full?1:.63,side=cos(yaw),forward=sin(yaw)
  const bright=phase(x,0,.13)*(1-phase(x,.68,1))*(full?1:.76)
  const put=(p,u,h,v)=>p.set(o.x+size*(u*side-v*forward),o.y+size*h,o.z-size*(u*forward+v*side))
  const light=(p,s,k)=>fx.glint(p.x,p.y,p.z,s,s*.41,k)
  const stroke=(w,k,tip)=>{
    fx.lance(prev,next,w,k)
    if(tip)light(next,w*2.35,k)
    prev.copy(next)
  }
  // Thin spiralling bands converge at the sword's final impact.
  if(job===0){
    for(let i=0;i<(full?4:2);i++){
      const t=clamp((x-.09*i)*1.56)
      if(t===0||t===1)continue
      const k=sin(t*PI)*1.7
      for(let n=0;n<=18;n++){
        const f=n/18,angle=PI*i*.5+turn*(t*.9+f*.29)
        const r=(2.9-1.1*t)*(.26+.74*ease(t*3))
        put(next,sin(angle)*r,.9+1.32*cos(angle*1.49+i)+t*.58,cos(angle)*r+1.32)
        if(n)stroke(.025+.043*f,k*f,n===18)
        else prev.copy(next)
      }
    }
  }else if(job===1){
    // A rotating orrery and a constellation above the caster.
    for(let i=0;i<(full?3:2);i++){
      const rot=turn*i/3+x*2.53
      for(let n=0;n<=32;n++){
        const a=turn*n/32+x*4+i,h=sin(a)*1.37
        const w=cos(a)*2.23*ease(x*5),z=sin(a)*1.12
        put(next,w*cos(rot)-z*sin(rot),2.1+h,w*sin(rot)+z*cos(rot))
        if(n)stroke(.022,bright*1.11,n===32)
        else prev.copy(next)
        if(n===1||n===16){
          fx.glint(next.x,next.y,next.z,.11,.37,bright*2.2)
          fx.glint(next.x,next.y,next.z,.32,.076,bright*1.84)
        }
      }
    }
    if(full){
      put(root,0,3.73+sin(x*PI)*.46,0)
      for(let i=0;i<8;i++){
        const a=x*3+i*PI/4
        next.set(root.x+cos(a)*1.1,root.y,root.z+sin(a)*1.1)
        fx.lance(root,next,.06,bright*1.27)
      }
    }
  }else if(job===2){
    // Crossing shadows. Each cut lands in a staggered rhythm.
    for(let i=0;i<(full?7:4);i++){
      const t=clamp((x-.095*i)*3.1)
      if(!t||t===1)continue
      const s=i%2?-1:1,h=(i%3-1)*.47,k=sin(t*PI)
      const line=(v,u)=>put(v,s*(2.54-u*5.08),.17+h+u*2.14,1+sin(u*PI)*1.6+i*.17)
      line(prev,t*t*.78)
      line(next,ease(t*1.32))
      fx.lance(prev,next,.19*k,k*.5)
      stroke(.037,k*2.05,true)
    }
  }else if(job===3){
    for(let i=0;i<(full?4:2);i++){
      const high=full?5.4:6.45
      const top=clamp(x*2.1),base=clamp(x*1.49-.42)
      for(let n=0;n<=18;n++){
        const f=n/18,t=base+(top-base)*f
        const a=turn*(t*.75+i/(full?4:2))+.74*x
        const r=(1.14+sin(t*PI)*.62)*(1-phase(t,.6,1))
        put(next,r*cos(a),high*t,r*sin(a)+t*.74)
        if(n)stroke(.06,bright*f*1.65,n===18)
        else prev.copy(next)
      }
    }
    if(full&&x>.39){
      const t=ease((x-.39)*2.95)
      put(prev,0,6,1.33);put(next,0,6-t*6,1.33)
      fx.lance(prev,next,.32,bright*.63)
      fx.lance(prev,next,.093,bright*2)
    }
  }else if(job===4){
    // A sequence of rising amber facets, brightest at the expanding edge.
    for(let i=0;i<(full?14:9);i++){
      const a=turn*i/(full?14:9)
      const t=clamp((x-.25-(i%3)*.036)*1.6)
      const h=sin(PI*t)*(.88+(i%4)*.42),r=.62+ease(t)*3.25
      if(h<.01)continue
      put(root,r*sin(a),0,r*cos(a))
      put(next,(r+.53)*sin(a),h,(r+.53)*cos(a))
      fx.lance(root,next,.21*bright,.67*bright)
      fx.lance(root,next,.059,bright*1.88)
      light(next,.14,bright*1.9)
    }
  }else{
    // A pair of articulated leaf-shaped wings sweep forward and dissipate.
    for(const s of [-1,1]){
      for(let i=0;i<(full?6:4);i++){
        const t=clamp((x-.035*i)*1.35)
        if(!t||t===1)continue
        const k=sin(t*PI),lift=.6+ease(t*3)
        const span=2.37+.24*i
        for(let n=0;n<=8;n++){
          const f=n/8,w=span*f*k
          put(next,s*(.36+w),.97+f*(lift*1.31-.55*i)+sin(PI*f)*.73,-f*(1.8-3.6*t)+t*t*5)
          if(n)stroke(.026+.086*sin(f*PI),k*(.31+.94*f),n===8)
          else prev.copy(next)
        }
      }
    }
  }
}
