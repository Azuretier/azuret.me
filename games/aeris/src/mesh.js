import * as T from 'three'
import {SIZE,HEIGHT,HALF,generate} from './world.js'
import {generateCaldera} from './caldera.js'
import {generateRuins} from './ruins.js'

const plane=SIZE*SIZE, side=26, count=SIZE/side
const offset=(x,y,z)=>(y*SIZE+z+HALF)*SIZE+x+HALF
const dirs=[
  [0,1,0, 1,0,0, 0,0,-1],
  [0,-1,0, 1,0,0, 0,0,1],
  [1,0,0, 0,0,-1, 0,1,0],
  [-1,0,0, 0,0,1, 0,1,0],
  [0,0,1, 1,0,0, 0,1,0],
  [0,0,-1, -1,0,0, 0,1,0]
]
const ao=[255,218,178,137]
const hash=(x,y,z)=>{
  let k=Math.imul(x,235301)^Math.imul(z,298783)^Math.imul(y,293923)
  k=Math.imul(k^k>>>15,0x85ebca6b)
  return (k^k>>>13)>>>0
}
const faceInfo=dirs.map(([a,b,c,u,v,w,p,q,r])=>{
  const corners=[]
  for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const da=s*(u+v*plane+w*SIZE),db=t*(p+q*plane+r*SIZE)
    corners.push([(1+a+s*u+t*p)*.5,(1+b+s*v+t*q)*.5,(1+c+s*w+t*r)*.5,da,db])
  }
  return {a,b,c,d:a+b*plane+c*SIZE,corners}
})

// Temporary arrays are reused when a chunk is remeshed.
let pos=new Float32Array(65536*3), aux=new Uint8Array(65536*4),idx=new Uint32Array(65536*1.5)
let n=0, k=0
function enlarge(a){ const b=new a.constructor(a.length*2);b.set(a);return b }
function vertex(x,y,z,id,face,shade,tint) {
  const p=n*3,o=n*4
  pos[p]=x;pos[p+1]=y;pos[p+2]=z
  aux[o]=id;aux[o+1]=face;aux[o+2]=shade;aux[o+3]=tint
  n++
}
function quad(flip=false) {
  const i=n-4
  if(flip) {
    idx[k++]=i;idx[k++]=i+1;idx[k++]=i+3;idx[k++]=i+1;idx[k++]=i+2;idx[k++]=i+3
  }else{
    idx[k++]=i;idx[k++]=i+1;idx[k++]=i+2;idx[k++]=i;idx[k++]=i+2;idx[k++]=i+3
  }
}
function plants(x,y,z,h){
  const center=x+.25+(h&255)/510,cz=z+.25+((h>>8)&255)/510
  const close=Math.abs(x)<8&&z>13&&z<29
  const flower=(h%100<(close?22:10))
  const r=(flower?.64:.41)+((h>>>20)%17)*.017
  const height=r*(flower?1.1:1)
  const id=flower?24+((h>>12)&7):20+(h&3)
  const m=(h>>10)&255
  const a=m*.02454,dx=r*.6*Math.cos(a),dz=r*.6*Math.sin(a)
  for(let j=0;j<2;j++){
    const u=j?-dz:dx,v=j?dx:dz
    vertex(center-u,y,cz-v,id,6,130,120)
    vertex(center+u,y,cz+v,id,6,130,120)
    vertex(center+u,y+height,cz+v,id,6,255,135)
    vertex(center-u,y+height,cz-v,id,6,255,135)
    quad()
    // Only the crossed grass sprites need a back face.
    idx[k++]=n-2;idx[k++]=n-3;idx[k++]=n-4
    idx[k++]=n-1;idx[k++]=n-2;idx[k++]=n-4
  }
}
function build(world,ix,iz){
  n=k=0
  const B=world.blocks
  for(let z=iz;z<iz+side;z++)for(let x=ix;x<ix+side;x++){
    for(let y=0,j=offset(x,0,z);y<HEIGHT;y++,j+=plane){
      const id=B[j]
      if(!id)continue
      if((n+32)*3>pos.length||k+60>idx.length){pos=enlarge(pos);aux=enlarge(aux);idx=enlarge(idx)}
      for(let f=0;f<6;f++){
        const {a,b,c,d,corners}=faceInfo[f]
        if(y===0&&b===-1)continue
        const index=j+d
        if (B[index]&&x+a>=-HALF&&x+a<HALF&&z+c>=-HALF&&z+c<HALF)continue
        const h=hash(x,y,z)
        const tile=id===1?(f===0?1:f===1?2:17):id===5&&f<2?18:id
        const tint=112+(h&31)
        for(let l=0;l<4;l++){
          const corner=corners[l],du=corner[3],dv=corner[4]
          const u=+!!B[index+du],v=+!!B[index+dv]
          const shade=ao[u&&v?3:u+v+(+!!B[index+du+dv])]
          vertex(x+corner[0],y+corner[1],z+corner[2],tile,f,shade,tint)
        }
        const o=n*4
        quad(aux[o-14]+aux[o-6]>aux[o-10]+aux[o-2])
        if(f===0&&id===1&&h%13<8&&y>4)plants(x,y+1,z,h)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(pos.slice(0,n*3),3))
  g.setAttribute('info',new T.BufferAttribute(aux.slice(0,n*4),4))
  g.setIndex(new T.BufferAttribute(n<65536?Uint16Array.from(idx.subarray(0,k)):idx.slice(0,k),1))
  g.computeBoundingBox()
  g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere())
  return g
}

export class World{
  constructor(edits,rift=false,adventure=false){
    this.rift=rift
    this.adventure=adventure
    const data=rift?generateCaldera():adventure?generateRuins():generate()
    this.blocks=data.blocks
    this.spawn=data.spawn
    this.half=HALF;this.height=HEIGHT;this.sea=5.72
    this.edits=new Map()
    this.chunks=[]
    this.lights=new Set()
    if(!adventure&&Array.isArray(edits))for(const change of edits){
      if(!Array.isArray(change))continue
      const [j,id]=change
      if(!Number.isInteger(j)||j<plane||j>=this.blocks.length||!Number.isInteger(id)||id<0||id>16)continue
      if(this.blocks[j]!==id){this.edits.set(j,id);this.blocks[j]=id}
    }
    for(let j=0;j<this.blocks.length;j++)if(this.blocks[j]===8)this.lights.add(j)
  }
  get(x,y,z){
    if(x< -HALF||x>=HALF||z< -HALF||z>=HALF||y<0||y>=HEIGHT)return 0
    return this.blocks[offset(x,y,z)]
  }
  createMeshes(scene,material){
    for(let z=0;z<count;z++)for(let x=0;x<count;x++){
      const m=new T.Mesh(build(this,x*side-HALF,z*side-HALF),material)
      m.matrixAutoUpdate=false
      this.chunks.push(m)
      scene.add(m)
    }
  }
  edit(x,y,z,id){
    if(this.adventure||![x,y,z,id].every(Number.isInteger)||Math.abs(x+.5)>=HALF||Math.abs(z+.5)>=HALF||y<1||y>=HEIGHT||id<0||id>16)return false
    const j=offset(x,y,z)
    this.blocks[j]=id;this.edits.set(j,id)
    if(id===8)this.lights.add(j)
    else this.lights.delete(j)
    const minX=Math.max(0,Math.floor((x+HALF-1)/side)),maxX=Math.min(count-1,Math.floor((x+HALF+1)/side))
    const minZ=Math.max(0,Math.floor((z+HALF-1)/side)),maxZ=Math.min(count-1,Math.floor((z+HALF+1)/side))
    for(let u=minX;u<=maxX;u++)for(let v=minZ;v<=maxZ;v++){
      const mesh=this.chunks[u+v*count]
      mesh.geometry.dispose()
      mesh.geometry=build(this,u*side-HALF,v*side-HALF)
    }
  }
  lightsNear(p,output){
    const closest=[]
    for(const j of this.lights){
      const x=j%SIZE-HALF+.5,y=Math.floor(j/plane)+.5,z=Math.floor(j/SIZE)%SIZE-HALF+.5
      const d=(x-p.x)**2+(y-p.y)**2+(z-p.z)**2
      if(d<58*58)closest.push({x,y,z,d})
    }
    closest.sort((a,b)=>a.d-b.d)
    for(let i=0;i<output.length;i++){
      if(i<closest.length)output[i].copy(closest[i])
      else output[i].set(999,999,999)
    }
  }
}
