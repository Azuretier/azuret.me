import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {ATLAS_COLS,colors,GRASS_SIDE,LOG_END,BLOCK_COUNT,faceTile,shapeOf,finishOf} from './src/blocks.js'
import {doorTopState} from './src/shapes.js'
import {makeAtlas,icon} from './src/tiles.js'

const atlas=makeAtlas(),stride=ATLAS_COLS*32*4
function tile(id){
  const start=Math.floor(id/ATLAS_COLS)*32*stride+(id%ATLAS_COLS)*128
  const data=new Uint8Array(32*128)
  for(let y=0;y<32;y++)data.set(atlas.subarray(start+y*stride,start+y*stride+128),y*128)
  return data
}

test('Original 32 materials, soil edge and end grain retain their exact padded RGBA pixels',()=>{
  const digest=createHash('sha256')
  for(let id=0;id<=32;id++)digest.update(tile(id))
  digest.update(tile(GRASS_SIDE)).update(tile(LOG_END))
  assert.equal(digest.digest('hex'),'6886e0ef43e774a232b073abc2d6c6117746e4963c000c397909f99a2f86d4fa')
})

test('Every placed face and door half has a padded texture and only glass is translucent',()=>{
  const ids=new Set()
  for(let id=1;id<=BLOCK_COUNT;id++){
    for(let face=0;face<6;face++){
      ids.add(faceTile(id,face))
      if(shapeOf(id)==='door')ids.add(faceTile(doorTopState(id),face))
    }
  }
  for(const id of ids){
    assert.ok(id>=1&&id<colors.length,'unmapped face '+id)
    const data=tile(id),pixels=new Uint32Array(data.buffer)
    const alpha=data.filter((_,i)=>i%4===3)
    if(finishOf(id)==='glass'){
      const min=Math.min(...alpha),max=Math.max(...alpha)
      assert.ok(min>=45&&min<=72&&max>=153&&max<=212,'glass '+id)
    }else assert.ok(alpha.every(x=>x===255),'opaque face '+id)
    for(let i=0;i<32;i++){
      const center=Math.min(23,Math.max(8,i))
      assert.equal(pixels[i],pixels[8*32+center])
      assert.equal(pixels[i+31*32],pixels[23*32+center])
      assert.equal(pixels[i*32],pixels[center*32+8])
      assert.equal(pixels[i*32+31],pixels[center*32+23])
    }
  }
})

test('Isometric previews stay in frame, including gate rails and both halves of a door',t=>{
  let transform
  const faces=new Set()
  const ctx={
    setTransform(...m){transform=m},
    drawImage(_,sx,sy,w,h){
      assert.ok(sx>=0&&sy>=0&&w>0&&h>0&&sx+w<=stride/4&&sy+h<=stride/4)
      faces.add(Math.floor(sx/32)+(ATLAS_COLS-1-Math.floor(sy/32))*ATLAS_COLS)
    },
    fillRect(_,__,w,h){
      const [a,b,c,d,x,y]=transform
      for(const u of [0,w])for(const v of [0,h]){
        const X=x+a*u+c*v,Y=y+b*u+d*v
        assert.ok(X>=0&&X<=112&&Y>=0&&Y<=112)
      }
    }
  }
  const previous=globalThis.document
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  for(let id=1;id<=BLOCK_COUNT;id++){
    faces.clear()
    icon(null,id)
    assert.ok(faces.has(faceTile(id,4)))
    if(shapeOf(id)==='door'){
      const upper=faceTile(doorTopState(id),4)
      assert.notEqual(upper,faceTile(id,4))
      assert.ok(faces.has(upper))
    }
  }
})
