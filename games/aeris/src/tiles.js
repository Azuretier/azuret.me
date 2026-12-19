import * as T from 'three'
import {names,colors,GRASS_SIDE,LOG_END,faceTile} from './blocks.js'
import {paintBlock} from './patterns.js'

export {names,colors}
export const initialSlots = [1,3,5,7,6,4,9,8]
const rgba = (s,b=1) => {
  const n = parseInt(s,16)
  return [(n>>16)*b,((n>>8)&255)*b,(n&255)*b,255]
}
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

export function makeTiles() {
  const atlas = new Uint8ClampedArray(256*256*4)
  let state=414772
  function rand(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  const tiles=[]
  // Paint the original faces first so they keep their seeded speckles.
  const order=[...names.keys()]
  order.splice(17,0,GRASS_SIDE,LOG_END)
  for (const id of order) {
    const pixels = new Uint8ClampedArray(16*16*4)
    const put=(x,y,s,b=1)=>{if(x>=0&&x<16&&y>=0&&y<16)pixels.set(rgba(s,b),4*(x+y*16))}
    if(id<=16||id===GRASS_SIDE||id===LOG_END)paintOriginal(id,put,rand)
    else paintBlock(id,colors[id],put,rand)
    const c=document.createElement('canvas');c.width=c.height=16
    const ctx=c.getContext('2d')
    const buf=ctx.createImageData(16,16)
    for(let j=0;j<16;j++)buf.data.set(pixels.subarray(j*64,j*64+64),(15-j)*64)
    ctx.putImageData(buf,0,0)
    tiles[id]=c
    for(let y=0;y<32;y++) for(let x=0;x<32;x++){
      const src=4*(Math.max(0,Math.min(15,x-8))+16*Math.max(0,Math.min(15,y-8)))
      const dst=4*(x+(id%8)*32+256*(y+(id>>3)*32))
      atlas.set(pixels.subarray(src,src+4),dst)
    }
  }
  const tex=new T.DataTexture(new Uint8Array(atlas.buffer),256,256)
  tex.magFilter=T.NearestFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return {tex,tiles}
}

export function icon(tiles,id) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=112
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  const side=faceTile(id,2)
  function draw(tile,a,b,d,e,x,y,shade){
    c.setTransform(a,b,d,e,x,y)
    c.drawImage(tiles[tile],0,0,16,16)
    c.fillStyle=shade;c.fillRect(0,0,16,16)
  }
  draw(side,3,1.5,0,3.45,8,27,'#33170015')
  draw(side,3,-1.5,0,3.45,56,51,'#020b285c')
  draw(faceTile(id,0),3,1.5,-3,1.5,56,3,'#ffffdd26')
  return canvas
}
