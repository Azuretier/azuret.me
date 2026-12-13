import * as T from 'three'

export const names = ['','草地','土','花崗岩','砂','杉の原木','杉の葉','木板','琥珀灯','白い石レンガ','雪','玄武岩','もみじ','黄葉','若葉','小石','紅葉']
export const initialSlots = [1,3,5,7,6,4,9,8]
export const colors = ['000000','88b746','926141','89919b','f4d8a2','77412a','26765a','d08a4d','ffcf6a','ccc3ac','f7fcff','465164','ff6935','ffa72d','429659','a49988','d63729','876442','d99459']
const rgba = (s,b=1) => {
  const n = parseInt(s,16)
  return [(n>>16)*b,((n>>8)&255)*b,(n&255)*b,255]
}
export function makeTiles() {
  const atlas = new Uint8ClampedArray(256*256*4)
  let state=414772
  function rand(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  const tiles=[]
  for (let id=0;id<32;id++) {
    const pixels = new Uint8ClampedArray(16*16*4)
    const put=(x,y,s,b=1)=>{if(x>=0&&x<16&&y>=0&&y<16)pixels.set(rgba(s,b),4*(x+y*16))}
    if(id<19){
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
        if(id===2||id===17) {
          if(rand()>.945)base=rand()<.55?'bc8960':'685448'
          if(id===17){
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
        if(id===18){const d=Math.max(Math.abs(x-7.5),Math.abs(y-7.5));if(d>6)base=colors[5];else if(Math.floor(d)%3===1)grain-=.14}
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
    } else if(id>=20){
      const flower=id>=24
      const stems=flower?6:13
      for(let i=0;i<stems;i++){
        const x=Math.floor(rand()*16), h=2+Math.floor(rand()*(flower?5:11))
        const c=['9acc3b','709e30','a6c640','619338','c5d852'][Math.floor(rand()*5)]
        const slope=(rand()-.5)*.9
        for(let j=0;j<h;j++) {
          const a=x+Math.round(slope*j)
          put(a,j,c,.68+.44*j/h)
          if(j<h*.47)put(a+1,j,c,.74+.24*j/h)
        }
      }
      if(flower){
        const blooms=[
          ['efaa72','ffefc3','fffde7'],['da6023','ffb819','ffe896'],
          ['a32951','ee5059','ffae73'],['9a3370','f785aa','ffd7c3'],
          ['703dac','b27aff','f2d1ff'],['247f9e','43d8d2','d4ffeb'],
          ['d43c21','ff8731','ffe277'],['c27c4a','ffe7aa','fffaef']
        ]
        const palette=blooms[id-24]
        const petals=[
          ['..2.2..','.12221.','22.1.22','.12#21.','22.1.22','.01210.','..0.0..'],
          ['...2...','.2.2.2.','.21212.','..2#2..','..111..','...0...','.......'],
          ['.2...2.','.21212.','.12221.','.11#11.','..000..','...0...','.......'],
          ['...2...','..222..','.22112.','..1#1..','..121..','...0...','.......']
        ][(id-24)%4]
        for(let i=0;i<2;i++){
          const x=4+7*i+Math.floor(rand()*3)-1, h=Math.floor(rand()*3)+8+i*2
          for(let j=0;j<h;j++)put(x,j,'549334',.63+.5*j/h)
          for(const s of [-1,1])for(let j=0;j<3;j++){
            put(x+(1+j)*s,h-5+j-i,'397843')
            put(x+(1+j)*s,h-4+j-i,'a6d944')
          }
          petals.forEach((row,v)=>[...row].forEach((p,u)=>{
            if(p!=='.')put(x+u-3,h+3-v,p==='#'?'ffbf21':palette[+p])
          }))
          put(x,h+1,'fff596')
        }
      }
    }
    const c=document.createElement('canvas');c.width=c.height=16
    const ctx=c.getContext('2d')
    const buf=ctx.createImageData(16,16)
    for(let j=0;j<16;j++)buf.data.set(pixels.subarray(j*64,j*64+64),(15-j)*64)
    ctx.putImageData(buf,0,0)
    tiles.push(c)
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
  const side=id===1?17:id
  function draw(tile,a,b,d,e,x,y,shade){
    c.setTransform(a,b,d,e,x,y)
    c.drawImage(tiles[tile],0,0,16,16)
    c.fillStyle=shade;c.fillRect(0,0,16,16)
  }
  draw(side,3,1.5,0,3.45,8,27,'#33170015')
  draw(side,3,-1.5,0,3.45,56,51,'#020b285c')
  draw(id===5?18:id,3,1.5,-3,1.5,56,3,'#ffffdd26')
  return canvas
}
