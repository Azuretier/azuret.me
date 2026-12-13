import {Vector3 as V} from 'three'

// Rune strokes and trails share the existing depth-tested, additive batch.
// World points are reused across effects, including four-player encounters.
const {sin,cos,PI}=Math,tau=PI*2
const a=new V(),b=new V(),c=new V(),d=new V(),side=new V(),up=new V(),axis=new V()
const sat=x=>Math.max(0,Math.min(1,x)),ease=x=>1-(1-sat(x))**3
const point=(q,o,x,y,z)=>q.copy(o).addScaledVector(side,x).addScaledVector(up,y).addScaledVector(axis,z)
const flash=(fx,o,w,light)=>{
  fx.glint(o.x,o.y,o.z,w,w*.07,light)
  fx.glint(o.x,o.y,o.z,w*.08,w*.75,light)
}
function glyph(fx,o,r,spin,light,n,star){
  for(let i=0;i<n;i++){
    const t=tau*i/n+spin,u=tau*(i+1)/n+spin
    point(a,o,cos(t)*r,sin(t)*r,0)
    point(b,o,cos(u)*r,sin(u)*r,0)
    fx.lance(a,b,.025*r,light)
    if(star){
      point(b,o,cos(t+tau*2/n)*r*.85,sin(t+tau*2/n)*r*.85,0)
      fx.lance(a,b,.014*r,light*.68)
    }
    flash(fx,a,.12*r,light*1.49)
  }
}
export function sorcery(fx,e,x){
  const {type,pos:o,n:job,m:hit,end,yaw}=e
  const fall=1-x,t=ease(x*2.14),br=Math.min(1,fall*1.76)
  if(type==='tonic'){
    fx.hoop(o,.76*t,.064,.1+1.63*x,1.4*br,0,24,.08)
    fx.hoop(o,.86*t,.115,.02,.77*br)
    for(let i=0;i<16;i++){
      const h=(x+i/16)%1,q=i*2.4+x*3,w=.052+.044*h
      c.set(o.x+sin(q)*(.52+.16*h),o.y+.12+h*2,o.z+cos(q)*(.52+.16*h))
      if(job===0)flash(fx,c,w*1.42,br*2)
      else fx.glint(c.x,c.y,c.z,w,w*1.9,1.8*br)
    }
    return
  }
  side.set(cos(yaw),0,-sin(yaw))
  up.set(0,1,0);axis.set(-sin(yaw),0,-cos(yaw))
  if(type==='weave'){
    const k=sin(PI*x),r=(.68+.37*k)*ease(x*7)
    fx.hoop(o,r,.067,.012,1.7*br,x*1.5,30,.089)
    fx.hoop(o,r*1.17,.085,.025,k,-4*x,10,.4)
    point(c,o,0,1.08,job===1?-.45:.51)
    if(job===0||job===1)glyph(fx,c,r*(job===0?1.18:.92),x*1.38,.83*k,job===0?8:6,true)
    for(let i=0;i<10;i++){
      const q=tau*i/10+2.26*x,h=(i*.27+x*1.33)%1
      const w=r*(1-.46*h)
      point(a,o,sin(q)*w,h*1.89,cos(q)*w)
      point(b,o,sin(q+.28)*w,h*1.89+.17,cos(q+.28)*w)
      fx.lance(a,b,.027,k)
      fx.glint(b.x,b.y,b.z,.057,.115,k*1.8)
    }
    return
  }
  if(!end||!Number.isInteger(job)||job>5||job<0)return
  axis.subVectors(end,o).normalize()
  if(axis.lengthSq()<.5)return
  side.crossVectors(up,axis)
  if(side.lengthSq()<.01)side.set(cos(yaw),0,-sin(yaw))
  else side.normalize()
  up.crossVectors(axis,side).normalize()
  const bright=1.54*br,head=ease(x*4)
  c.lerpVectors(o,end,head)
  if(job===0){
    // Two solar crescents, counter-rotating around the line of sight.
    const s=hit===1?1:-1
    for(let i=0;i<=23;i++){
      const f=i/23,q=(f-.5)*2.8+s*(.56+x*1.76),w=sin(PI*f)
      point(b,c,sin(q)*2.35,cos(q)*1.46-.69,-1.7*(1-w))
      if(i)fx.lance(a,b,.034+w*.115,bright*w)
      a.copy(b)
    }
    glyph(fx,c,1.06*t,-s*x*3,br,8,false)
  }else if(job===1){
    // Branches stay attached to both contacts while the arc flickers.
    const phase=Math.floor(x*9)*1.93+hit*13
    for(let n=0;n<2;n++){
      a.copy(o)
      for(let i=1;i<=17;i++){
        const f=i/17,k=sin(f*PI)*(.16+n*.38)
        b.lerpVectors(o,end,f).addScaledVector(side,sin(i*87+phase+n)*k)
          .addScaledVector(up,cos(i*23+phase)*k+.43*sin(PI*f))
        fx.lance(a,b,n?.042:.087,br*(n?1.18:2.3))
        if(n&&i%4===0)flash(fx,b,.21,1.63*br)
        a.copy(b)
      }
    }
    fx.hoop(end,1.85*t,.24,.04,br,x*6,12,.23)
  }else if(job===2){
    const q=hit*2.34,z=hit===4?2:1.27
    if(hit===1)fx.lance(o,c,.056,bright)
    glyph(fx,end,(1.12-.73*x)*z,q+x*2,br,4,false)
    for(let i=0;i<3;i++){
      const y=q+i*.32
      point(a,end,cos(y)*z,sin(y)*z,.13)
      point(b,end,-cos(y)*z,-sin(y)*z,-.13)
      fx.lance(a,b,i===1?.11:.032,i===1?bright*1.52:br)
    }
  }else if(job===3){
    fx.lance(o,c,.12*br,2.34*br)
    for(let k=0;k<2;k++){
      for(let i=0;i<=27;i++){
        const f=i/27,q=k*PI+f*13.4-6*x
        b.lerpVectors(o,c,f).addScaledVector(side,sin(q)*.38).addScaledVector(up,cos(q)*.38)
        if(i)fx.lance(a,b,.034,bright)
        a.copy(b)
      }
    }
    for(let i=1;i<4;i++){
      d.lerpVectors(o,c,.25*i)
      glyph(fx,d,(.51+i*.15)*t,x+i*1.12,.87*br,6,false)
    }
  }else if(job===4){
    const r=(hit===1?4.3:6.6)*ease(1.2*x)
    d.copy(end);d.y-=.66
    fx.hoop(d,r,.23,.08,bright)
    fx.hoop(d,r*.93,.15,.17,br,x,24,.14)
    for(let i=0;i<12;i++){
      const q=i*2.4,w=(.41+.44*sin(i*3.5))*r
      a.set(d.x+w*sin(q),d.y,d.z+w*cos(q))
      b.copy(a);b.y+=sin(x*PI)*(1.6+.78*cos(q))
      fx.lance(a,b,.15*fall,bright)
      fx.glint(b.x,b.y,b.z,.18*fall,.31*fall,br*1.74)
    }
    a.copy(d);a.y+=5*fall
    fx.lance(a,d,.38*br,bright)
  }else{
    for(let k=-1;k<=1;k++){
      for(let i=0;i<=11;i++){
        const f=head*i/11,w=sin(PI*f)
        b.lerpVectors(o,end,f).addScaledVector(side,k*w*1.68).addScaledVector(up,(1.24+.92*Math.abs(k))*w)
        if(i)fx.lance(a,b,.043,bright*i/11)
        a.copy(b)
      }
      flash(fx,b,.36,bright)
    }
  }
  flash(fx,c,(job===4?2.2:1.24)*fall,bright*1.34)
  for(let i=0;i<9;i++){
    const q=i*2.4,r=t*(.42+i*.13)
    point(a,end,cos(q)*r,sin(q)*r,-.6*r)
    fx.glint(a.x,a.y,a.z,.081*fall,.2*fall,bright)
  }
}
