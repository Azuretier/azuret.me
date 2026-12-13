import {BufferGeometry,Uint8BufferAttribute,Float32BufferAttribute} from 'three'
import {tonics} from './elixirs.js'

export const sipDuration=.82
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export function advanceSip(p,dt){
  const sip=p.sip
  if(!sip)return
  sip.t+=dt/sipDuration
  if(sip.t>=1){p.sip=null;return}
  // The bottle uses the free hand. Blend it down if a two-handed action starts.
  const busy=!!p.motion
  sip.free=Math.max(0,(sip.free??1)-(busy?dt*7:0))
  const t=sip.t
  sip.lift=smooth(t*2.85)*smooth((1-t)*3.18)*sip.free
  sip.tilt=smooth((t-.3)*5.35)*smooth((.78-t)*5.8)*sip.free
}

// Bevelled, flat-shaded glass, stepped shoulders and an inlaid emblem.
// Shared by the first-person hand, character mesh, remote players and GLBs.
export function vialGeometry(i,open=false){
  const pos=[],normal=[],colors=[],facet=[],index=[]
  const paint=parseInt(tonics[i].color.slice(1),16),rim=parseInt(tonics[i].rim.slice(1),16)
  const gold=0xffaf39,shine=0xffedaa,edge=0xdaf8ff,glass=0x77aed4,blue=0x32517d
  const width=[4.6,3.7,4.25,4.6][i],cut=[.46,.76,.59,.32][i]
  function quad(a,b,c,d,color,lit,brightness){
    const k=pos.length/3
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2]
    const vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2]
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
    const len=Math.hypot(nx,ny,nz)
    if(!len)return
    for(const v of [a,b,c,d]){
      pos.push(...v);normal.push(nx/len,ny/len,nz/len)
      colors.push(color>>16,(color>>8)&255,color&255);facet.push(lit,brightness)
    }
    index.push(k,k+1,k+2,k,k+2,k+3)
  }
  function ring(y,r){
    const a=r*cut,d=r*.86,b=d*cut
    return [[-a,y,d],[a,y,d],[r,y,b],[r,y,-b],[a,y,-d],[-a,y,-d],[-r,y,-b],[-r,y,b]]
  }
  const bands=[
    [-1.3,.02,blue],[-1.3,2.32,blue],[-.98,2.84,glass],[-.67,2.84,edge],
    [.47,width,glass],[.78,width,rim,.32],[4.82,width,paint,.27],[5.28,width,rim,.48],
    [5.67,width,glass],[i===1?7.9:6.95,2.04,edge],[8.57,2.04,glass],
    [8.57,2.63,0x76323d],[8.94,2.63,0xb96829],[9.82,2.63,gold],[10.13,2.63,shine,.1],
    [10.13,1.69,0x673437],[11.52,1.69,0xa15435],[11.92,1.48,0xe59a54],[11.92,.02,0xefad68]
  ]
  if(open)bands.splice(-4,4,[10.13,1.8,shine],[9.72,1.47,blue],[9.72,.02,0x182545])
  let last
  for(const [y,r,tone,glow=0] of bands){
    const row=ring(y,r)
    if(last)for(let n=0;n<8;n++){
      const next=(n+1)%8
      quad(last[n],last[next],row[next],row[n],tone,glow,[1,1.15,.85,.8,.97,.92,.88,1.16][n])
    }
    last=row
  }
  const glyphs=[
    ['00100','00100','11111','00100','00100'],
    ['00100','01110','11011','10001','01110'],
    ['11111','11011','11011','01110','00100'],
    ['00010','00110','01111','00110','00100']
  ]
  const w=.6
  for(const side of [1,-1]){
    const plate=(x,y,z,u,v,c,light=0)=>{
      const a=x*side,b=z*side
      quad([a-u*side,y-v,b],[a+u*side,y-v,b],[a+u*side,y+v,b],[a-u*side,y+v,b],c,light,1)
    }
    const d=width*.86
    plate(0,9.37,2.3,.73,.72,0x7d412b)
    plate(0,9.4,2.35,.49,.52,paint,.36)
    plate(-width*cut*.84,4.12,d+.04,.16,.69,0xfffcfe,.57)
    plate(width*cut*.82,1.97,d+.04,.13,.36,rim,.32)
    glyphs[i].forEach((line,j)=>{
      for(let k=0;k<5;k++)if(line[k]==='1'){
        const x=(k-2)*w,y=(2-j)*w+2.8
        plate(x,y-.17,d+.05,.302,.304,blue)
        plate(x,y,d+.085,.302,.304,0xfffbdf,.39)
      }
    })
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new Float32BufferAttribute(normal,3))
  g.setAttribute('tint',new Uint8BufferAttribute(colors,3,true))
  g.setAttribute('facet',new Float32BufferAttribute(facet,2))
  g.setIndex(index)
  return g
}
