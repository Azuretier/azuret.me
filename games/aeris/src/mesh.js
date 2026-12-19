import * as T from 'three'
import {boxesFor,validState,DOUBLE} from './shapes.js'
import {BLOCK_COUNT,blockId,shapeOf,faceTile,isGlass,finishOf} from './blocks.js'
import {buildHarbor,nearHarbor} from './harbor.js'
import {SIZE,HEIGHT,HALF,MAX_SHARED_CELLS,generate} from './world.js'

// Index by block ID rather than packed state, including when testing AO.
const opaque=new Uint8Array(BLOCK_COUNT+1),lamp=new Uint8Array(BLOCK_COUNT+1)
for(let id=1;id<=BLOCK_COUNT;id++){
  opaque[id]=+(shapeOf(id)==='cube')
  lamp[id]=+(finishOf(id)==='lamp')
}
const full=state=>state&DOUBLE?1:opaque[blockId(state)]
const cube=[0,0,0,1,1,1],unit=[cube]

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
// Preserve the full 16-bit atlas index in info.x. The extra bit above the
// original 8-bit brightness in info.w marks surfaces that emit light.
const tintFor=(state,x,y,z)=>112+(hash(x,y,z)&31)+256*lamp[blockId(state)]
const faceInfo=dirs.map(([a,b,c,u,v,w,p,q,r])=>{
  const corners=[]
  for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const da=s*(u+v*plane+w*SIZE),db=t*(p+q*plane+r*SIZE)
    corners.push([(1+a+s*u+t*p)*.5,(1+b+s*v+t*q)*.5,(1+c+s*w+t*r)*.5,da,db])
  }
  const axis=a?0:b?1:2
  return {a,b,c,d:a+b*plane+c*SIZE,corners,axis,positive:a+b+c>0}
})

// Temporary arrays are reused when a chunk is remeshed.
let pos=new Float32Array(65536*3), aux=new Uint16Array(65536*4),idx=new Uint32Array(65536*1.5)
let n=0, k=0
function enlarge(a){ const b=new a.constructor(a.length*2);b.set(a);return b }
function reserveQuad(){
  if((n+4)*3<=pos.length&&k+6<=idx.length)return
  pos=enlarge(pos);aux=enlarge(aux);idx=enlarge(idx)
}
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
function emit(x,y,z,box,tile,f,tint){
  reserveQuad()
  for(const c of faceInfo[f].corners){
    vertex(x+box[3*c[0]],y+box[1+3*c[1]],z+box[2+3*c[2]],tile,f,255,tint)
  }
  quad()
}

// Subtract an occluder's projection from a set of coplanar rectangles.
// The left and right strips span the face, the other two fill only the gap.
function subtract(parts,other,u,v){
  for(let i=parts.length-1;i>=0;i--){
    const p=parts[i]
    const l=Math.max(p[u],other[u]),r=Math.min(p[u+3],other[u+3])
    const b=Math.max(p[v],other[v]),t=Math.min(p[v+3],other[v+3])
    if(l>=r||b>=t)continue
    parts.splice(i,1)
    if(l>p[u]){const q=p.slice();q[u+3]=l;parts.push(q)}
    if(r<p[u+3]){const q=p.slice();q[u]=r;parts.push(q)}
    if(b>p[v]){const q=p.slice();q[u]=l;q[u+3]=r;q[v+3]=b;parts.push(q)}
    if(t<p[v+3]){const q=p.slice();q[u]=l;q[u+3]=r;q[v]=t;parts.push(q)}
  }
}

function surface(world,x,y,z,state,boxes,i,f,tint){
  const {axis,positive,a,b,c}=faceInfo[f]
  const back=axis+(positive?0:3),front=axis+(positive?3:0)
  const box=boxes[i],at=box[front]
  const boundary=at===(positive?1:0)
  const next=boundary?world.get(x+a,y+b,z+c):0
  if(full(next))return
  const parts=[box],u=(axis+1)%3,v=(axis+2)%3
  // At a shared outer plane, only the first overlapping box owns the face.
  for(let j=0;j<boxes.length&&parts.length;j++){
    if(i===j)continue
    const other=boxes[j]
    if(positive?other[back]>at||other[front]<at:other[back]<at||other[front]>at)continue
    if(other[front]===at&&j>i)continue
    subtract(parts,other,u,v)
  }
  // Keep opaque surfaces visible behind transparent neighbours.
  if(next&&parts.length&&(isGlass(state)||!isGlass(next))){
    for(const other of boxesFor(world,x+a,y+b,z+c,next)){
      if(other[back]===1-at)subtract(parts,other,u,v)
    }
  }
  for(const part of parts)emit(x,y,z,part,faceTile(state,f),f,tint)
}

function shape(world,x,y,z,state){
  const boxes=boxesFor(world,x,y,z,state)
  const tint=tintFor(state,x,y,z)
  for(let i=0;i<boxes.length;i++)for(let f=0;f<6;f++)surface(world,x,y,z,state,boxes,i,f,tint)
}

function geometry(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(pos.slice(0,n*3),3))
  g.setAttribute('info',new T.BufferAttribute(aux.slice(0,n*4),4))
  g.setIndex(new T.BufferAttribute(n<65536?Uint16Array.from(idx.subarray(0,k)):idx.slice(0,k),1))
  g.computeBoundingBox()
  g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere())
  return g
}

// Opaque terrain keeps its fast cube path. Only chunks with glass need a
// second draw call, and their faces are omitted from the depth-only sun pass.
function build(world,ix,iz,mesh){
  n=k=0
  const B=world.blocks,glass=[]
  for(let z=iz;z<iz+side;z++)for(let x=ix;x<ix+side;x++){
    for(let y=0,j=offset(x,0,z);y<HEIGHT;y++,j+=plane){
      const id=B[j]
      if(!id)continue
      if(!full(id)){
        if(isGlass(id))glass.push([x,y,z,id])
        else shape(world,x,y,z,id)
        continue
      }
      for(let f=0;f<6;f++){
        const {a,b,c,d,corners}=faceInfo[f]
        if(y===0&&b===-1)continue
        const index=j+d
        const next=x+a>=-HALF&&x+a<HALF&&z+c>=-HALF&&z+c<HALF?B[index]:0
        if(next&&full(next))continue
        const tint=tintFor(id,x,y,z)
        if(next&&!isGlass(next)){
          surface(world,x,y,z,id,unit,0,f,tint)
          continue
        }
        reserveQuad()
        const tile=faceTile(id,f)
        for(let l=0;l<4;l++){
          const corner=corners[l],du=corner[3],dv=corner[4]
          const u=full(B[index+du]),v=full(B[index+dv])
          const shade=ao[u&&v?3:u+v+full(B[index+du+dv])]
          vertex(x+corner[0],y+corner[1],z+corner[2],tile,f,shade,tint)
        }
        const o=n*4
        quad(aux[o-14]+aux[o-6]>aux[o-10]+aux[o-2])
      }
    }
  }
  mesh.geometry.dispose()
  mesh.geometry=geometry()
  mesh.glass?.geometry.dispose()
  if(glass.length){
    n=k=0
    for(const [x,y,z,id] of glass)shape(world,x,y,z,id)
    if(mesh.glass)mesh.glass.geometry=geometry()
    else{
      mesh.glass=new T.Mesh(geometry(),world.glassMaterial)
      mesh.glass.matrixAutoUpdate=false
      mesh.add(mesh.glass)
    }
  }else if(mesh.glass){
    mesh.remove(mesh.glass)
    mesh.glass=null
  }
}

export class World{
  constructor(edits,harbor){
    const data=generate()
    this.blocks=data.blocks
    this.spawn=data.spawn
    this.half=HALF;this.height=HEIGHT;this.sea=5.72
    this.edits=new Map()
    // On first load, preserve both existing builds and room for their network snapshot.
    const clear=harbor??!(Array.isArray(edits)&&edits.some(nearHarbor))
    const budget=harbor==null&&Array.isArray(edits)?MAX_SHARED_CELLS-edits.length:Infinity
    this.harbor=clear?buildHarbor(this.blocks,budget):null
    this.chunks=[]
    this.lights=new Set()
    if(Array.isArray(edits))for(const change of edits){
      if(!Array.isArray(change))continue
      const [j,id]=change
      if(!Number.isInteger(j)||j<plane||j>=this.blocks.length||!validState(id))continue
      if(this.blocks[j]!==id){
        this.harbor?.delete(j)
        this.edits.set(j,id);this.blocks[j]=id
      }
    }
    for(let j=0;j<this.blocks.length;j++)if(lamp[blockId(this.blocks[j])])this.lights.add(j)
  }
  get(x,y,z){
    if(x< -HALF||x>=HALF||z< -HALF||z>=HALF||y<0||y>=HEIGHT)return 0
    return this.blocks[offset(x,y,z)]
  }
  createMeshes(scene,material,glass=material){
    this.glassMaterial=glass
    for(let z=0;z<count;z++)for(let x=0;x<count;x++){
      const m=new T.Mesh(undefined,material)
      build(this,x*side-HALF,z*side-HALF,m)
      m.matrixAutoUpdate=false
      this.chunks.push(m)
      scene.add(m)
    }
  }
  edit(x,y,z,id){
    if(![x,y,z,id].every(Number.isInteger)||Math.abs(x+.5)>=HALF||Math.abs(z+.5)>=HALF||y<1||y>=HEIGHT||!validState(id))return false
    const j=offset(x,y,z)
    this.harbor?.delete(j)
    this.blocks[j]=id;this.edits.set(j,id)
    if(lamp[blockId(id)])this.lights.add(j)
    else this.lights.delete(j)
    if(!this.chunks.length)return true
    const minX=Math.max(0,Math.floor((x+HALF-1)/side)),maxX=Math.min(count-1,Math.floor((x+HALF+1)/side))
    const minZ=Math.max(0,Math.floor((z+HALF-1)/side)),maxZ=Math.min(count-1,Math.floor((z+HALF+1)/side))
    for(let u=minX;u<=maxX;u++)for(let v=minZ;v<=maxZ;v++){
      const mesh=this.chunks[u+v*count]
      build(this,u*side-HALF,v*side-HALF,mesh)
    }
    return true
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
