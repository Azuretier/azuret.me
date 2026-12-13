// Read and resolve the same ground markings on the host and on visitors.
// 0 • collapse onto a locked position   1 • line   2 • expanding halo
export const warning=['落光　輪の外へ','光の奔流　横へ回避','光環　足元に潜ろう']
const pi2=Math.PI*2,red=0xff473c,gold=0xffdc77,teal=0x5affe0
const rotations=[[0,1],[1,0],[2,1,0],[1,0,2,0]]
export function insideMark(s,p,margin=.18){
  const r=s.radius
  if(Math.abs(p.y-s.aim.y)>2.15)return false
  if(s.pattern===1){
    const x=p.x-s.pos.x,z=p.z-s.pos.z
    const dx=s.aim.x-s.pos.x,dz=s.aim.z-s.pos.z
    const len=Math.hypot(dx,dz)||1
    const along=(x*dx+z*dz)/len
    return along>=-margin&&along<=len+margin&&Math.abs(x*dz-z*dx)/len<r+margin
  }
  const d=Math.hypot(p.x-s.aim.x,p.z-s.aim.z)
  return d<r+margin&&(s.pattern!==2||d>2.38-margin)
}
export function windup(s,target,d,w){
  const {king,pos}=s
  const critical=king&&s.life<s.max/2
  const index=s.turn++
  const moves=rotations[s.i],pattern=moves[index%moves.length]
  s.pattern=d>15||pattern===2&&d>6.5?0:pattern
  s.cast=(s.pattern===2?1.17:s.pattern===1?1.04:.93)*(critical?.78:1)
  if(d>15)s.cast+=.18
  s.radius=king?3.18:2.35
  s.wind=s.cast
  let y=Math.floor(target.y+.07)
  // Jumping as an enemy starts its cast must not leave the mark in mid-air.
  if(w?.get)while(y>1&&y>target.y-7&&!w.get(Math.floor(target.x),y-1,Math.floor(target.z)))y--
  s.aim.set(target.x,y,target.z)
  if(s.pattern===1){
    const len=Math.max(5,d+2.75)
    s.radius=king?1.87:1.26
    s.aim.x=pos.x+Math.sin(s.yaw)*len
    s.aim.z=pos.z+Math.cos(s.yaw)*len
  }else if(s.pattern===2){
    s.radius=king?7.27:6.4
    s.aim.x=pos.x;s.aim.z=pos.z
  }
}
export function telegraph(b,s,open){
  const r=s.radius
  const hot=s.wind<.25,edge=hot?0xffe493:red
  if(s.pattern===1){
    const len=Math.hypot(s.aim.x-s.pos.x,s.aim.z-s.pos.z)
    b.at(s.pos.x,s.aim.y+.084,s.pos.z,s.yaw)
    for(const side of [-1,1]){
      b.box(r*side,0,len*.5,.094,.085,len,edge,1)
      b.box(r*side*(1-open),.023,len*.5,.068,.059,len,gold,.97)
      for(let k=0;k<9;k++){
        const z=((k/9+.45*open)%1)*len
        b.box(side*.32*r,.088,z,.67*r,.07,.11,hot?gold:red,1,0,side*.54)
      }
    }
    b.box(0,.017,len,2*r,.092,.12,red,1)
    b.box(0,.035,len*open,2*r,.07,.07,gold,.84)
    return
  }
  b.at(s.aim.x,s.aim.y+.079,s.aim.z)
  const halo=s.pattern===2
  for(let i=0;i<28;i++){
    const a=i*pi2/28,u=Math.sin(a),v=Math.cos(a)
    const pulse=halo?2.38+open*(r-2.38):r*(1-open)
    b.box(r*u,0,r*v,r*.215,.09,.11,edge,1,0,a)
    b.box(pulse*u,.024,pulse*v,.213*pulse,.07,.09,gold,1,0,a)
    if(halo)b.box(2.38*u,.015,2.38*v,.48,.07,.112,teal,1,0,a)
    if(i%4===0)b.box(r*u,open*.66,r*v,.1,.12+.43*open,.11,red,.85,Math.PI*.25,a)
  }
}
