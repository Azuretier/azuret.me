import * as T from 'three'
import {names,colors,GRASS_SIDE,LOG_END,faceTile,shapeOf,finishOf,ATLAS_COLS} from './blocks.js'
import {paintBlock} from './patterns.js'
import {paintFinish} from './finishes.js'
import {boxesFor,doorTopState} from './shapes.js'

export {names,colors}
export const initialSlots = [1,3,5,7,6,4,9,8]
const atlasSize=32*ATLAS_COLS

function paintOriginal(id,put,rand){
  const m = Array.from({length:64},()=>rand()-.5)
  const v = Array.from({length:16},()=>rand()-.5)
  const leafy=[6,12,13,14,16].includes(id)
  for(let x=0;x<16;x++)for(let y=0;y<16;y++){
    let base = colors[id]
    let grain=m[(x>>1)+(y>>1)*8]*.15+(rand()-.5)*.125
    if(leafy) {
      grain=grain*1.65+(rand()>.87?.15:0)
      if(rand()>.91) base=({6:'429659',12:'ffad38',13:'ffd55f',14:'74bc4d',16:'fb6331'})[id]
    }
    if(id===1) grain*=.8
    if(id===2||id===GRASS_SIDE) {
      if(rand()>.945)base=rand()<.55?'bc8960':'685448'
      if(id===GRASS_SIDE){
        const edge=11+Math.floor(v[x]*3)+Math.floor(v[x>>1]*2)
        if(y>=edge) {base=colors[1];grain-=.04+.029*(15-y)}
        else if(y===edge-1)grain-=.21
      }
    }
    if(id===3||id===11||id===15){
      grain+=v[(y>>1)*2]*.065
      if(rand()>.958)grain-=.12
      if(id===15)grain*=1.45
    }
    if(id===4||id===10) grain*=.44
    if(id===5)grain+=v[x]*.28+v[x>>1]*.19+Math.sin(y*1.5+x)*.048
    if(id===LOG_END){const d=Math.max(Math.abs(x-7.5),Math.abs(y-7.5));if(d>6)base=colors[5];else if(Math.floor(d)%3===1)grain-=.14}
    if(id===7) {
      const l=(x+((y>>2)%2)*8)%16
      grain+=v[y]*.125
      if((y%4)===0||l===0)grain-=.24
      else if(l===1||y%4===3)grain+=.07
    }
    if(id===9) {
      const l=(x+((y>>3)%2)*8)%16
      grain*=.6
      if(y%8===0||l===0)grain-=.25
      else if(y%8===7||l===1)grain+=.08
    }
    if(id===8){
      base='ffe596'
      const u=Math.min(x,15-x), w=Math.min(y,15-y)
      if(u===0||w===0||u+w<4)base='9b5224'
      else if (u===1||w===1||u+w<6)base='ff9c32'
      else if(Math.abs(x-7.5)+Math.abs(y-7.5)<4)base='fffee3'
    }
    put(x,y,base,1+grain)
  }
}

// Build one atlas for both the world and the item previews. Each face has
// eight pixels of clamped padding on all sides to keep its mipmaps clean.
export function makeAtlas(){
  if(colors.length>ATLAS_COLS**2)throw Error('Block atlas is full')
  const atlas=new Uint8ClampedArray(atlasSize*atlasSize*4)
  const pixels=new Uint8ClampedArray(16*16*4)
  let state=414772
  function rand(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  function put(x,y,s,b=1,alpha=1){
    const n=parseInt(s,16),offset=4*(x+y*16)
    pixels[offset]=(n>>16)*b
    pixels[offset+1]=((n>>8)&255)*b
    pixels[offset+2]=(n&255)*b
    pixels[offset+3]=alpha*255
  }
  // Preserve the exact random sequence of the first 32 materials, including
  // the two special faces that predate the brick and stone patterns.
  const order=Array.from({length:33},(_,id)=>id)
  order.splice(17,0,GRASS_SIDE,LOG_END)
  for(let i=33;i<colors.length;i++){
    if(i!==GRASS_SIDE&&i!==LOG_END&&finishOf(i)!=='alias')order.push(i)
  }
  const words=new Uint32Array(pixels.buffer),output=new Uint32Array(atlas.buffer)
  for(const id of order){
    if(id<=16||id===GRASS_SIDE||id===LOG_END)paintOriginal(id,put,rand)
    else if(id<=32)paintBlock(id,colors[id],put,rand)
    else paintFinish(finishOf(id),colors[id],put,rand)
    const start=32*((id%ATLAS_COLS)+Math.floor(id/ATLAS_COLS)*atlasSize)
    for(let y=0;y<32;y++){
      const src=16*Math.max(0,Math.min(15,y-8)),dst=start+y*atlasSize
      output.fill(words[src],dst,dst+8)
      output.set(words.subarray(src,src+16),dst+8)
      output.fill(words[src+15],dst+24,dst+32)
    }
  }
  return atlas
}

export function makeTiles(){
  const atlas=makeAtlas()
  const tex=new T.DataTexture(new Uint8Array(atlas.buffer),atlasSize,atlasSize)
  tex.magFilter=T.NearestFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true

  // Create a single source canvas rather than hundreds of small contexts.
  const tiles=document.createElement('canvas')
  tiles.width=tiles.height=atlasSize
  const ctx=tiles.getContext('2d')
  const buf=ctx.createImageData(atlasSize,atlasSize)
  for(let j=0;j<atlasSize;j++){
    const row=j*atlasSize*4
    buf.data.set(atlas.subarray(row,row+atlasSize*4),(atlasSize-1-j)*atlasSize*4)
  }
  ctx.putImageData(buf,0,0)
  return {tex,tiles}
}

export function icon(tiles,id){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=112
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  const shape=shapeOf(id)
  const boxes=boxesFor(null,0,0,0,id)
  // The preview uses the same local geometry as the placed block. Turn
  // thin vertical pieces a little more face-on to show their details.
  const [,y0,z0,,y1,z1]=boxes[0]
  const panel=['door','gate','pane','fence','wall'].includes(shape)
  const ax=panel?80:48,az=panel?24:48
  const slope=panel?.33:.5,ay=shape==='door'?42:55.2
  const cx=.5,cz=panel?(z0+z1)/2:.5
  const cy=shape==='door'?1:shape==='slab'||shape==='carpet'||shape==='trapdoor'?(y0+y1)/2:.5
  const projectX=(x,z)=>56+(x-cx)*ax-(z-cz)*az
  const projectY=(x,y,z)=>54.6+((x-cx)*az+(z-cz)*ax)*slope-(y-cy)*ay
  function face(tile,x,y,z,dx,dy,ex,ey,u,v,w,h,tint){
    const sx=(tile%ATLAS_COLS)*32+8,sy=atlasSize-Math.floor(tile/ATLAS_COLS)*32-24
    c.setTransform(dx,dy,ex,ey,projectX(x,z),projectY(x,y,z))
    c.drawImage(tiles,sx+16*u,sy+16*v,16*w,16*h,0,0,w,h)
    c.fillStyle=tint
    c.fillRect(0,0,w,h)
  }
  function draw(state,parts,offset){
    // Paint rear parts first, then the ones closer to the viewer.
    const depth=([x,y,z,X,Y,Z])=>(x+X)*az+(z+Z)*ax+(y+Y)*ay
    const ordered=parts.length>1?[...parts].sort((a,b)=>depth(a)-depth(b)):parts
    for(const [x,y,z,X,Y,Z] of ordered){
      const top=offset+Y,w=X-x,h=Y-y,d=Z-z
      face(faceTile(state,4),x,top,Z,ax,az*slope,0,ay,x,1-Y,w,h,'#33170015')
      face(faceTile(state,2),X,top,Z,az,-ax*slope,0,ay,1-Z,1-Y,d,h,'#020b285c')
      face(faceTile(state,0),x,top,z,ax,az*slope,-az,ax*slope,x,z,w,d,'#ffffdd26')
    }
  }
  draw(id,boxes,0)
  if(shape==='door'){
    const upper=doorTopState(id)
    draw(upper,boxesFor(null,0,0,0,upper),1)
  }
  return canvas
}
