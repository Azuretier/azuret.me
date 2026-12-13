import {SIZE, HALF, HEIGHT} from './world.js'

// The arena is centred on the block at (0, 0). Its four processional roads
// cross the magma moat and then turn into stairs down to the basalt shelves.
export function generateCaldera() {
  const area=SIZE*SIZE
  const blocks=new Uint8Array(area*HEIGHT)
  const heights=new Uint8Array(area)
  const index=(x,z)=>(z+HALF)*SIZE+x+HALF
  const put=(x,y,z,id)=>{
    if(x>=-HALF&&x<HALF&&z>=-HALF&&z<HALF&&y>=0&&y<HEIGHT)blocks[index(x,z)+area*y]=id
  }
  let state=0x6b3d125f
  function random() {
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return state/4294967296
  }
  const field=Float32Array.from({length:4096},()=>random()*2-1)
  const smooth=t=>t*t*(3-2*t)
  const mix=(x,y,k)=>x+(y-x)*k
  const eclipseOffset=(x,z)=>Math.abs(x/(21-z)-.265)
  function noise(x,z) {
    const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j)
    const a=i&63,b=(i+1)&63,c=(j&63)*64,d=((j+1)&63)*64
    return mix(mix(field[a+c],field[b+c],u),mix(field[a+d],field[b+d],u),v)
  }

  function paving(x,z,r) {
    const a=Math.max(Math.abs(x),Math.abs(z)), b=Math.min(Math.abs(x),Math.abs(z))
    const ray=b===0||a===b
    // Compass rose of inlaid stone and eight lit keystones per ring.
    if(r<1.4)return 8
    if(r<2||Math.abs(r-7)<.56||Math.abs(r-18)<.52||r>23)return ray?8:9
    if(Math.abs(r-8)<.51||Math.abs(r-21)<.51)return 11
    if(r>9&&r<16&&(a+b===15||a+b===24))return 15
    if(ray)return r>18&&r<21?8:3
    if(r>8&&r<18&&(b===1||a-b===1))return 11
    return ((x>>2)+(z>>2))&1?11:3
  }
  for(let z=-HALF;z<HALF;z++)for(let x=-HALF;x<HALF;x++){
    const i=index(x,z)
    const r=Math.sqrt(x*x+z*z)
    const a=Math.max(Math.abs(x),Math.abs(z)),b=Math.min(Math.abs(x),Math.abs(z))
    const bridge=a>=24&&a<=53&&b<=2
    let h,top=11
    if(r<=24) {
      h=10
      top=paving(x,z,r)
    } else if(bridge) {
      h=10-Math.min(3,Math.floor((a-24)/8))
      top=b===2?(a%8===0?8:9):b===1?11:3
    } else {
      const shelf=noise(x*.051,z*.051)
      const detail=noise(x*.15,z*.15)
      const ridge=1-Math.abs(noise(x*.045+17,z*.045))
      const extent=Math.max(0,Math.min(1,(r-47)*.024))
      const height=7.5+shelf*5+detail*1.4+extent*(6+ridge*ridge*25+7*shelf)
      h=Math.floor(Math.max(2,mix(3,height,smooth(Math.min(1,(r-31)/12)))))
      // Leave a window of sky behind the boss when viewed from the landing.
      if(z<0&&Math.abs(x)<24)h=Math.min(h,10+Math.floor(Math.abs(x)*.66))
      if(z<-32) {
        const opening=smooth(Math.min(1,Math.max(0,eclipseOffset(x,z)-.055)*3.6))
        h=Math.min(h,Math.floor(7+(21-z)*(.15+opening*.41)+detail*2))
      }
      if(b<8&&a<59)h=Math.round(mix(7,h,Math.max(0,b-3)/5))
      if(detail>.38)top=15
      else if(shelf<-.16)top=3
    }
    heights[i]=h
    for(let y=0;y<h;y++){
      let id=y===h-1?top:y===0||y>4&&y%5?11:3
      if(r>24&&y>1&&y<h-1&&random()<.016)id=16
      blocks[i+area*y]=id
    }
  }

  // A crown of staggered hollow arches and broken stone fins. Lanterns mark
  // gaps in the walls that lead out to the shelves behind them.
  for(let j=0;j<4;j++) {
    const turn=(x,y,z,id)=>{
      if(j===0)put(x,y,z,id)
      if(j===1)put(-z,y,x,id)
      if(j===2)put(-x,y,-z,id)
      if(j===3)put(z,y,-x,id)
    }
    for(const sign of [-1,1]) {
      const wall=(x,y,z,id)=>turn(x*sign,y,z,id)
      for(const [x,z,h] of [[13,-24,16],[17,-24,19],[23,-17,14],[5,-32,13]]) {
        const end=h+Math.floor(random()*3)
        for(let k=-2;k<=2;k++)for(let l=-2;l<=2;l++) {
          const edge=Math.max(Math.abs(k),Math.abs(l))
          if(Math.abs(k)+Math.abs(l)>3)continue
          const top=edge===2?8:edge===1?end-3:end
          for(let y=3;y<=top;y++){
            let id=y===9||y===end-5?15:11
            if(edge===1&&k===0&&y>10&&y<end-5)id=12
            if(edge===0&&y>end-3)id=y===end?8:16
            wall(x+k,y,z+l,id)
          }
        }
      }
      for(let x=13;x<=17;x++){
        wall(x,13,-24,11)
        wall(x,14,-24,15)
      }
    }
  }

  // Basalt needles, ember geodes and suspended shards in the outer bowl.
  for(let i=0;i<205;i++){
    const x=Math.floor(random()*188)-94,z=Math.floor(random()*188)-94
    const r=Math.sqrt(x*x+z*z)
    if(r<38||Math.min(Math.abs(x),Math.abs(z))<8)continue
    if(z<-22&&eclipseOffset(x,z)<.25)continue
    const base=heights[index(x,z)]
    const floating=i<34
    const size=floating?3+Math.floor(random()*4):1+Math.floor(random()*4)
    const height=floating?size*2:5+Math.floor(random()*17)
    const top=floating?Math.min(59,Math.max(base+height+8,26+Math.floor(random()*24))):Math.min(60,base+height)
    const bottom=top-height
    if(z<0&&Math.abs(x)<22&&top>20)continue
    const crystal=floating||i%3===0
    // Account for the width of the island and the shoulder camera's offset.
    const center=floating&&z<0&&x>0?Math.max(x,Math.ceil((27-z)*.47)+size+1):x
    for(let u=-size;u<=size;u++)for(let v=-size;v<=size;v++){
      const d=Math.sqrt(u*u+v*v)
      if(d>size+.24)continue
      const taper=Math.floor(height*.83*d/size+random()*2)
      const lo=floating?bottom+taper-(u===0&&v===0?3:0):Math.max(1,base-5)
      const hi=floating?top+Math.floor(random()*2):top-taper
      for(let y=lo;y<=hi;y++){
        let id=y%6===0?3:11
        if(crystal&&(floating?y<bottom+height*.42:y>=top-6)){
          id=floating?(y<=bottom?13:12):(y>=top-2?13:y>=top-4?12:16)
        }
        if(floating&&y===top-1&&(u+v)%4===0)id=16
        put(center+u,y,z+v,id)
      }
    }
  }
  return {blocks,spawn:[.5,10,21.5]}
}
