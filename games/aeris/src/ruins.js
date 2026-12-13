import {SIZE,HEIGHT,HALF} from './world.js'

// Three avenues, each a straight, step-free route from the central rose.
// The lower coves contain landing shelves for falls between bridges.
export const altars=[[-24,6],[24,6],[0,-15]]
export const wardens=[[-20,6],[20,6],[0,-11],[0,-35]]
export const guide=[1.96,13,25.5]
export const summit=[.5,13,-35.5]
export const shrines=['西の黄昏','東の黎明','北の天頂']
export function generateRuins(){
  const plane=SIZE*SIZE,blocks=new Uint8Array(HEIGHT*plane)
  const put=(x,y,z,id)=>{
    if(x>=-HALF&&x<HALF&&z>=-HALF&&z<HALF&&y>=0&&y<HEIGHT)blocks[y*plane+(z+HALF)*SIZE+x+HALF]=id
  }
  const cuboid=(x,y,z,a,b,c,id)=>{
    for(let u=x;u<=a;u++)for(let v=y;v<=b;v++)for(let w=z;w<=c;w++)put(u,v,w,id)
  }
  const hash=(x,z,a=123)=>{
    let k=Math.imul(x+a*17,235301)^Math.imul(z+a*41,298783)
    k=Math.imul(k^k>>>15,0x85ebca6b)
    return (k^k>>>13)>>>0
  }
  const distances=(x,z)=>Math.min(
    Math.hypot(x,z-27)-10,Math.hypot(x,z-6)-10,
    Math.hypot(Math.abs(x)-24,z-6)-10,Math.hypot(x,z+15)-8,Math.hypot(x,z+36)-13)
  for(let z=-HALF;z<HALF;z++)for(let x=-HALF;x<HALF;x++){
    const q=hash(x,z),r=Math.hypot(x,z)
    const s=distances(x,z)
    const peak=3+Math.max(0,Math.min(1,(r-48)/26))*(11+6*Math.sin(x*.23)+7*Math.cos(z*.24)+5*Math.sin(z*.4+x*.35)+5*Math.cos(z*.116-x*.123))
    const y=s<1?12-Math.max(0,Math.floor(s*2+q%3)-1):s<5?Math.max(3,11-Math.floor(s*1.7)+q%2):Math.floor(peak+q%2)
    for(let j=0;j<=y;j++)put(x,j,z,j===0?11:j===y&&y>=6?(y<8?4:y>24?10:1):j%4===0||q%7===0?11:3)
    if(r>55&&y>8&&q%170===4)spire(x,y+1,z,1+q%4,8+q%12)
  }
  function spire(x,y,z,r,h){
    for(let j=0;j<h;j++){
      const width=Math.floor(r*(1-j/h))
      for(let u=-width;u<=width;u++)for(let v=-width;v<=width;v++)if(u*u+v*v<=width*width+1)
        put(x+u,y+j,z+v,j===h-1?8:j>=h-4?9:j%8===2?3:11)
    }
  }
  function column(x,z,h=8,y=13){
    for(let j=0;j<h;j++){
      const edge=j===0||j===h-2
      const r=edge?1:0
      cuboid(x-r,y+j,z-r,x+r,y+j,z+r,j===0||j===h-2?11:j===1||j===h-3?7:j===h-1?8:9)
      if(j===1||j===h-3)for(const s of [-1,1])put(x+s,y+j,z,9)
    }
    for(let j=3;j<h-3;j++)if(j%5===1)put(x,y+j,z,8)
  }
  function tree(x,z,leaf,h){
    cuboid(x,13,z,x,13+h,z,5)
    for(let a=0;a<5;a++){
      const sx=Math.round(Math.sin(2.4*a)*2),sz=Math.round(Math.cos(2.4*a)*2)
      const top=12+h+a%3
      for(let i=0;i<3;i++)put(x+Math.round(sx*i*.5),top-2+i,z+Math.round(sz*i*.5),5)
      for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++)for(let j=-1;j<=2;j++){
        const k=hash(u+x,v+z,j+a+12)
        if(u*u+v*v+j*j*2<=6+k%4)put(x+sx+u,top+j+1,z+sz+v,k%8===0?13:leaf)
      }
    }
  }
  function dais(x,z,r){
    for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++){
      const d=Math.hypot(u,v)
      if(d>r+.25)continue
      const ring=Math.abs(d-(r-1.5))<.55
      const rose=(Math.abs(u)===Math.abs(v)&&d<r-1||(!u||!v)&&d<r-2)
      const line=Math.abs(u)+Math.abs(v)===Math.floor(r*.64)
      const tile=d<.7?8:ring?(u*v===0?8:11):line?7:rose?3:hash(u+x,v+z)%9?9:15
      put(x+u,11,z+v,11);put(x+u,12,z+v,tile)
    }
  }
  function walk(a,b,across=false){
    for(let i=a;i<=b;i++)for(let u=-3;u<=3;u++){
      const x=across?i:u,z=across?u+6:i,w=Math.abs(u)
      put(x,12,z,w===3?11:w===2?7:w===0&&i%5===0?8:9)
      put(x,11,z,3)
      if(w===3&&i%5===0&&distances(x,z)>-2){
        cuboid(x,6,z,x,13,z,11);put(x,14,z,8)
      }
    }
  }
  walk(-42,29);walk(-25,25,true)
  dais(0,27,6);dais(0,6,7)
  for(const [x,z] of altars)dais(x,z,6)
  dais(0,-36,10)
  for(const s of [-1,1]){
    tree(s*7,29,s<0?12:13,5)
    tree(s*7,3,s<0?14:16,5)
    tree(s*27,0,s<0?12:13,5)
    tree(s*30,10,s<0?16:12,6)
    for(const x of [-24,24])column(x,s*6+6,6)
    column(5*s,21,s<0?9:6);column(5*s,14,s<0?4:7)
    column(5*s,-15,7)
    for(const z of [-29,-36,-43])column(s*(z===-36?10:8),z,z===-43?15:8)
    // A pair of floating tabernacles flank the final gate.
    for(const [a,b,c] of [[42,-12,26],[24,-39,34],[48,26,20]]){
      const x=s*a
      for(let u=-4;u<=4;u++)for(let v=-4;v<=4;v++){
        const d=Math.hypot(u,v)
        if(d>4.5)continue
        const y0=b===-12?c-10:c-8
        for(let j=y0+Math.floor(d*1.6);j<=c;j++)put(x+u,j,b+v,j===c?1:j%4===1?3:11)
      }
      column(x,b,9,c+1)
    }
    for(let j=0;j<10;j++){
      const x=s*(9-j),y=26+Math.round(5*Math.sqrt(1-(9-j)**2/81))
      cuboid(x,y-1,-44,x,y+1,-42,j===9?8:j%3===0?11:9)
    }
    for(let j=0;j<11;j++){
      const x=s*(11-Math.floor(Math.abs(j-5)*.55))
      const y=22+j
      put(x,y,-43,8)
    }
    for(const z of [-25,36]){
      for(let n=0;n<7;n++)for(let u=0;u<3;u++)put(s*(4+n),11-n,z+u,9)
    }
  }
  // Broken ceremonial halos. The gaps let sunlight cross the arena.
  for(const [z,y,r] of [[-44,23,6],[-44,23,4],[17,22,4]]){
    for(let i=0;i<72;i++){
      if(i%18<3)continue
      const a=i*Math.PI/36
      put(Math.round(Math.sin(a)*r),Math.round(y+Math.cos(a)*r),z,i%9===3?8:r===6?11:9)
    }
    put(0,y,z,8)
  }
  return {blocks,spawn:[.5,13,29.5]}
}
