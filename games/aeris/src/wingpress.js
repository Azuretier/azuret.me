// Two perpendicular strips in a frame rotated 45 degrees around the lock point.
export const windTime=1.45, recovery=1.65, dodgeTime=.25
const reach=8, width=1.35
export function inPress(mark,p){
  const x=p.x-mark.x,z=p.z-mark.z
  const u=Math.abs(x+z)*Math.SQRT1_2,v=Math.abs(x-z)*Math.SQRT1_2
  return Math.abs(p.y-mark.y)<3.2&&Math.max(u,v)<=reach&&Math.min(u,v)<=width
}
export function pressPose(left){
  const lift=Math.min(1,(windTime-left)/(windTime-dodgeTime))
  const slam=Math.max(0,Math.min(1,1-left/dodgeTime))
  return (lift-1.32*slam*slam)*Math.max(0,Math.min(1,1+left/.48))
}
export function drawPress(mark,box,steady){
  const {x,y,z,left}=mark
  if(left<=-.16)return
  const hot=left<=dodgeTime
  const edge=hot?0xffe493:0xff392a
  const inset=width*Math.max(0,left/windTime)
  for(const side of [-1,1]){
    const yaw=side*Math.PI/4
    const strip=(u,v,w,h,l,c)=>box(x+(u+side*v)*Math.SQRT1_2,y+.09,z+(v-side*u)*Math.SQRT1_2,yaw,w,h,l,c)
    for(const sign of [-1,1]){
      strip(sign*width,0,.1,.09,2*reach,edge)
      strip(0,sign*reach,2*width,.09,.1,edge)
      strip(sign*inset,0,.08,.07,2*reach,0xffd257)
      for(let i=1;i<=5;i++)strip(0,sign*i*1.45,hot?2*width:1,.08,.14,edge)
    }
    if(left<=0)strip(0,0,2*width,steady?.12:.12+1.6*(1+left/.16),2*reach,edge)
  }
}
