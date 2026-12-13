// Keep the sight ray parallel to the view while moving it over the shoulder.
// The camera and interaction ray share the same obstacle-limited offset.
export function cameraPose(p,cast=0,job=0){
  const {world}=p,front=p.camera===2
  // Cast framing changes the camera only. Collision checks still traverse
  // every part of the camera boom, and input/target angles remain untouched.
  const yaw=p.yaw+(cast?[.43,-.42,.61,-.38,.46,.68][job]*cast:0)
  const pitch=cast?Math.min(1.21,Math.max(-1.21,p.pitch+cast*[.16,.19,.13,.23,-.09,.18][job])):p.pitch
  const sin=Math.sin(yaw),cos=Math.cos(yaw),up=Math.sin(pitch),flat=Math.cos(pitch)
  const dx=-sin*flat,dy=up,dz=-cos*flat
  const eye=p.eyeY
  const pose={x:p.x,y:eye,z:p.z,dx,dy,dz,cx:p.x,cy:eye,cz:p.z,yaw,pitch,show:false}
  if(!p.camera)return pose
  const blocked=(x,y,z)=>{
    for(let i=0;i<8;i++){
      const ax=Math.floor(x+(i&1?.14:-.14)),ay=Math.floor(y+(i&2?.14:-.14)),az=Math.floor(z+(i&4?.14:-.14))
      if(ax< -world.half||ax>=world.half||az< -world.half||az>=world.half||ay<0||
         ay<world.height&&world.get(ax,ay,az))return true
    }
    return false
  }
  const reach=front?3.05:4.85-1.05*cast
  const shoulder=(p.portrait?.62:.93)-.68*cast,lift=.42-.68*cast
  const ox=front?0:shoulder*cos+lift*sin*up,oy=front?-.48:lift*flat,oz=front?0:-shoulder*sin+lift*cos*up
  const length=front?reach:-reach
  const vx=ox+dx*length,vy=oy+(front?-dy:dy)*length,vz=oz+dz*length
  let f=0
  for(let i=1;i<=40;i++){
    const k=i/40
    if(blocked(p.x+vx*k,eye+vy*k,p.z+vz*k)||blocked(p.x+ox*k,eye+oy*k,p.z+oz*k))break
    f=k
  }
  if(f*reach<1.1)return pose
  // A wall may cross the sight line even if both diagonals from the
  // player's eye are clear. In that case use the unobstructed eye ray.
  if(!front)for(let i=1;i<40;i++){
    const d=length*f*i/40
    if(blocked(p.x+ox*f+dx*d,eye+oy*f+dy*d,p.z+oz*f+dz*d))return pose
  }
  pose.cx+=vx*f;pose.cy+=vy*f;pose.cz+=vz*f
  pose.show=true
  if(front)pose.yaw+=Math.PI
  else {pose.x+=ox*f;pose.y+=oy*f;pose.z+=oz*f}
  return pose
}
