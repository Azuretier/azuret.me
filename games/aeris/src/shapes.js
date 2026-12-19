import {SIZE,HEIGHT} from './world.js'
import {blockId,validBlock,shapeOf,UPPER} from './blocks.js'

// Stored as one unsigned short. The hotbar and inventory only use the low ten bits.
export {UPPER}
export const OPEN=1<<13, DOUBLE=1<<14
const TURN=3<<10
const turns=state=>(state&TURN)>>>10
export const doorTopState=state=>state|UPPER
const masks={stairs:TURN|UPPER,door:TURN|UPPER|OPEN,trapdoor:TURN|UPPER|OPEN,gate:TURN|OPEN,slab:UPPER|DOUBLE}
export function validState(state){
  if(state===0)return true
  if(!Number.isInteger(state)||state<1||state>65535||!validBlock(blockId(state)))return false
  const flags=state&~1023
  if(!flags)return true
  return flags!==(UPPER|DOUBLE)&&!(flags&~(masks[shapeOf(state)]||0))
}

// Both halves are always explicit edits. A bad import must not erase a neighbor on use.
export function validDoorPairs(rows){
  let doors
  for(const [i,state] of rows){
    if(shapeOf(state)==='door'){
      doors??=new Map()
      doors.set(i,state)
    }else doors?.delete(i)
  }
  if(!doors)return true
  for(const [i,state] of doors){
    if(doors.get(i+(state&UPPER?-1:1)*SIZE*SIZE)!==(state^UPPER))return false
  }
  return true
}

const cube=[[0,0,0,1,1,1]],empty=[]
const cache=new Map()
function rotate([x,y,z,X,Y,Z]){
  return [z,y,1-X,Z,Y,1-x]
}
function links(world,x,y,z,kind){
  if(!world)return 3
  const joins=(dx,dz)=>{
    const near=world.get(x+dx,y,z+dz)
    if(!near)return false
    const shape=shapeOf(near)
    return shape===kind||shape==='cube'||shape==='glass'||!!(near&DOUBLE)||
      kind!=='pane'&&(shape==='gate'||shape==='wall'||shape==='fence')
  }
  return +joins(-1,0)+2*joins(1,0)+4*joins(0,-1)+8*joins(0,1)
}
function connected(kind,mask){
  const pane=kind==='pane',wall=kind==='wall'
  const lo=pane?7/16:wall?4/16:6/16,hi=1-lo
  if(pane&&!mask)mask=3
  const parts=[[lo,0,lo,hi,1,hi]]
  const rail=(a,b,h)=>{
    const d=1-h
    if(mask&1)parts.push([0,a,h,lo,b,d])
    if(mask&2)parts.push([hi,a,h,1,b,d])
    if(mask&4)parts.push([h,a,0,d,b,lo])
    if(mask&8)parts.push([h,a,hi,d,b,1])
  }
  if(pane){
    if(mask===3)return [[0,0,lo,1,1,hi]]
    if(mask===12)return [[lo,0,0,hi,1,1]]
    rail(0,1,lo)
  }else if(wall)rail(0,13/16,5/16)
  else{
    rail(4/16,7/16,7/16)
    rail(11/16,14/16,7/16)
  }
  return parts
}

// The same solid volumes feed the mesh, preview icon, ray and collision tests.
// Cache by physical shape only, not by finish or world coordinate.
export function boxesFor(world,x,y,z,state){
  if(!state)return empty
  const shape=shapeOf(state)
  if(shape==='cube'||shape==='glass'||(state&DOUBLE))return cube
  const upper=!!(state&UPPER),open=!!(state&OPEN)
  const mask=shape==='fence'||shape==='wall'||shape==='pane'?links(world,x,y,z,shape):0
  const key=shape+':'+(state>>>10)+':'+mask
  let boxes=cache.get(key)
  if(boxes)return boxes
  switch(shape){
    case 'slab':boxes=[[0,0,0,1,.5,1]];break
    case 'stairs':boxes=[[0,0,0,1,.5,1],[0,.5,0,1,1,.5]];break
    case 'door':boxes=[open?[0,0,0,3/16,1,1]:[0,0,0,1,1,3/16]];break
    case 'trapdoor':boxes=[open?[0,0,0,1,1,3/16]:[0,0,0,1,3/16,1]];break
    case 'gate':{
      boxes=[[0,0,6/16,2/16,1,10/16],[14/16,0,6/16,1,1,10/16]]
      for(const h of [.25,.6875]){
        if(open)boxes.push([0,h,0,2/16,h+.1875,6/16],[14/16,h,0,1,h+.1875,6/16])
        else boxes.push([2/16,h,7/16,14/16,h+.1875,9/16])
      }
      break
    }
    case 'fence':case 'wall':case 'pane':boxes=connected(shape,mask);break
    case 'carpet':boxes=[[0,0,0,1,1/16,1]];break
    case 'pillar':boxes=[[0,0,0,1,2/16,1],[2/16,2/16,2/16,14/16,14/16,14/16],[0,14/16,0,1,1,1]];break
    default:return cube
  }
  if(upper&&shape!=='door')boxes=boxes.map(([a,b,c,d,e,f])=>[a,1-e,c,d,1-b,f])
  for(let i=0;i<turns(state);i++)boxes=boxes.map(rotate)
  cache.set(key,boxes)
  return boxes
}

export function canMerge(hit,item){
  return !!hit&&blockId(hit.id)===item&&!(hit.id&DOUBLE)&&shapeOf(item)==='slab'&&
    hit.ny===(hit.id&UPPER?-1:1)
}

// One authoritative transaction for solo play and guest requests. No mutation
// until all occupied cells and the player's stock have been checked.
export function planEdit(world,kind,x,y,z,item,yaw,upper=false){
  if(![x,y,z].every(Number.isInteger)||x< -world.half||x>=world.half||z< -world.half||z>=world.half||
     y<1||y>=(world.height??HEIGHT)||typeof upper!=='boolean')return null
  const current=world.get(x,y,z),shape=shapeOf(current),base=blockId(current)
  const changes=[]
  let spend=0,drop=0,count=1
  if(kind==='place'){
    if(!validBlock(item)||!Number.isFinite(yaw))return null
    const type=shapeOf(item)
    const rotation=(Math.round(yaw/(Math.PI/2))&3)<<10
    spend=item
    let state=item
    if(current){
      if(shape!=='slab'||base!==item||current&DOUBLE)return null
      state|=DOUBLE
    }else{
      if(type==='door'){
        if(y+1>=(world.height??HEIGHT)||world.get(x,y+1,z))return null
        changes.push([x,y+1,z,doorTopState(state|rotation)])
      }
      if(masks[type]&TURN)state|=rotation
      if(upper&&type!=='door'&&(masks[type]&UPPER))state|=UPPER
    }
    changes.unshift([x,y,z,state])
  }else{
    if(!current||item!==0)return null
    const use=kind==='use'
    if(use?!(masks[shape]&OPEN):kind!=='dig')return null
    if(!use){drop=base;count=current&DOUBLE?2:1}
    const change=(yy,state)=>changes.push([x,yy,z,use?state^OPEN:0])
    change(y,current)
    if(shape==='door'){
      const other=y+(current&UPPER?-1:1)
      if(other<1||other>=world.height||world.get(x,other,z)!==(current^UPPER))return null
      change(other,current^UPPER)
    }
  }
  return {changes,spend,drop,count}
}

// Connecting a rail can also extend a box into the adjacent cell. Read the
// proposed layout without mutating the live map while checking each player.
const neighbors=[[-1,0],[1,0],[0,-1],[0,1]]
export function intersectsChanges(world,changes,p){
  const r=.304-1e-6
  const after={get(x,y,z){
    for(const [i,j,k,state] of changes)if(i===x&&j===y&&k===z)return state
    return world.get(x,y,z)
  }}
  function overlap(x,y,z,boxes){
    for(const [a,b,c,d,e,f] of boxes){
      if(p.x+r>x+a&&p.x-r<x+d&&p.z+r>z+c&&p.z-r<z+f&&p.y+1.8>y+b+1e-6&&p.y<y+e-1e-6)return true
    }
    return false
  }
  for(const [x,y,z,state] of changes){
    if(p.x+r<=x-1||p.x-r>=x+2||p.z+r<=z-1||p.z-r>=z+2||p.y>=y+1||p.y+1.8<=y)continue
    if(overlap(x,y,z,boxesFor(after,x,y,z,state)))return true
    for(const [dx,dz] of neighbors){
      const i=x+dx,k=z+dz,near=world.get(i,y,k)
      if(!near||!['fence','wall','pane'].includes(shapeOf(near)))continue
      const before=boxesFor(world,i,y,k,near),next=boxesFor(after,i,y,k,near)
      if(before!==next&&overlap(i,y,k,next))return true
    }
  }
  return false
}
