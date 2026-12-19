import {boxesFor} from './shapes.js'

const EPS=1e-6

// The camera and player both need the free space within a voxel. A position
// is the centre of the footprint at its bottom face. Touching is allowed.
export function obstructed(world,x,y,z,r,h,contact){
  const x0=x-r+EPS,x1=x+r-EPS,y0=y+EPS,y1=y+h-EPS,z0=z-r+EPS,z1=z+r-EPS
  if(x0 < -world.half||x1>=world.half||z0 < -world.half||z1>=world.half||y0<0)return true
  let blocked=false
  for(let j=Math.floor(y0);j<=y1&&j<world.height;j++){
    for(let k=Math.floor(z0);k<=z1;k++)for(let i=Math.floor(x0);i<=x1;i++){
      const state=world.get(i,j,k)
      if(!state)continue
      for(const box of boxesFor(world,i,j,k,state)){
        if(i+box[0]>=x1||i+box[3]<=x0||j+box[1]>=y1||j+box[4]<=y0||
           k+box[2]>=z1||k+box[5]<=z0)continue
        if(!contact)return true
        blocked=true
        contact(i,j,k,box)
      }
    }
  }
  return blocked
}

// Keep the sight ray parallel to the view while moving it over the shoulder.
// The camera and interaction ray share the same obstacle-limited offset.
export function cameraPose(p){
  const {world}=p,front=p.camera===2
  const {yaw,pitch}=p
  const sin=Math.sin(yaw),cos=Math.cos(yaw),up=Math.sin(pitch),flat=Math.cos(pitch)
  const dx=-sin*flat,dy=up,dz=-cos*flat
  const eye=p.eyeY
  const pose={x:p.x,y:eye,z:p.z,dx,dy,dz,cx:p.x,cy:eye,cz:p.z,yaw,pitch,show:false}
  if(!p.camera)return pose
  const blocked=(x,y,z)=>obstructed(world,x,y-.14,z,.14,.28)
  const reach=front?3.05:4.85
  const shoulder=p.portrait?.62:.93,lift=.42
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
