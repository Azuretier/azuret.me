// Heights refer to the top of a solid column. A block at y occupies [y, y + 1).
export const SIZE = 208, HALF = SIZE >> 1, HEIGHT = 64
export const MAX_SHARED_CELLS = 460000
const plane = SIZE * SIZE
const column = (x,z) => (z+HALF)*SIZE+x+HALF
const clamp = x => Math.max(0, Math.min(1, x))
const smooth = t => t*t*(3-2*t)
const mix = (a,b,t) => a+(b-a)*t

// Base contours, with the two arms of the inlet opening toward the north.
// Each entry is [center X,Z, shoreline radii X,Z, highest point].
const hills = [
  [-31,39,36,32,18], [-19,18,16,18,13], [-29,11,18,17,14],
  [1,39,30,24,15], [17,21,15,12,11], [41,25,26,19,15],
  [60,46,32,18,19], [17,60,26,31,20], [-18,66,30,19,15],
  [-50,50,38,34,19], [-69,25,22,22,14],
  [-70,-19,25,33,20], [-45,-30,32,33,21], [-25,-31,24,18,15],
  [-16,-36,20,16,12], [-7,-28,9,8,9],
  [-44,-61,42,31,21], [-21,-76,22,16,16],
  [55,-43,34,46,17], [36,-16,23,18,17], [26,-15,13,11,12],
  [41,-56,21,20,16], [66,-10,28,22,14], [77,10,14,10,10],
  [27,-69,7,9,11], [-82,60,13,11,12], [61,75,22,16,13]
]
const peaks = [
  // Neighboring summits overlap to form a succession of sharp ridges.
  [-77,-35,19,30,31], [-67,-45,18,23,27], [-56,-60,20,27,33],
  [-45,-72,22,23,39], [-36,-68,20,23,45], [-31,-59,17,22,37],
  [-23,-61,12,19,31], [-15,-74,14,19,28],
  [44,-72,18,22,30], [50,-67,20,22,34], [65,-52,21,28,38],
  [72,-48,20,21,31], [60,-25,17,20,23],
  [50,37,21,21,23], [21,71,22,20,30], [4,66,25,29,26],
  [-35,57,24,24,27], [-45,61,19,21,36], [-56,51,19,21,28]
]
const easternCrests=[[61,-55,17,23,42],[53,-59,12,18,36],[69,-50,14,19,35]]
function contour(shapes,x,z,sharp) {
  let height = 1
  for (let i=0;i<shapes.length;i++) {
    const a=shapes[i], dx=(x-a[0])/a[2], dz=(z-a[1])/a[3]
    const q=dx*dx+dz*dz
    if (q>3) continue
    height=Math.max(height, a[4]-(a[4]-6)*(sharp?Math.sqrt(q):q))
  }
  return height
}

export function generate(seed=137) {
  const blocks=new Uint16Array(HEIGHT*plane)
  const heights=new Uint8Array(plane)
  // A local PRNG keeps generation independent from the animation and particles.
  let state=(seed|0)^0xf1ea5eed
  function random() {
    state=(Math.imul(state,1664525)+1013904223)|0
    return (state>>>0)/4294967296
  }
  const grid=Float32Array.from({length:256*256},()=>random()*2-1)
  function noise(x,z) {
    const i=Math.floor(x), j=Math.floor(z), u=smooth(x-i), v=smooth(z-j)
    const a=i&255, b=(i+1)&255, c=(j&255)*256, d=((j+1)&255)*256
    return mix(mix(grid[c+a],grid[c+b],u),mix(grid[d+a],grid[d+b],u),v)
  }
  function set(x,y,z,id) {
    if(x>=-HALF&&x<HALF&&z>=-HALF&&z<HALF&&y>=0&&y<HEIGHT)
      blocks[column(x,z)+plane*y]=id
  }
  const height=(x,z)=>heights[column(x,z)]
  for(let z=-HALF;z<HALF;z++) for(let x=-HALF;x<HALF;x++) {
    const u=x+4*noise(x/15,z/15)+noise(x/4,z/4)
    const v=z+4*noise(34+x/14,z/14)+noise(x/5,32+z/5)
    const rolling=contour(hills,u,v,false)
    const ridge=contour(peaks,u,v,true)
    const detail=noise(x/8,z/8)+0.44*noise(x/3,z/3)+0.16*noise(x/1.6,z/1.6)
    let h=Math.max(rolling+1.4*detail,ridge+3.2*detail)
    if (x>36&&z<-30&&h>22) {
      const summit=contour(easternCrests,mix(x,u,.48),mix(z,v,.48),true)+detail*2.1
      h=mix(h,Math.max(summit,h),clamp((h-22)/4))
    }
    // Open the near shoreline under the overlook and round the point at its left.
    const overlook=clamp((14-Math.abs(x))/9)*clamp((z-4)/9)*clamp((35-z)/6)
    const slope=Math.min(11.25+0.3*detail, 5.5+(z-16)*0.84+x*x*0.017+detail*0.7)
    h=mix(h,Math.max(1,slope),overlook)
    if (Math.abs(x)<4&&z>=23&&z<=28) h=11
    if (Math.abs(x)<3&&z<=22&&z>=16) h=Math.min(h,10.4-(22-z)*0.82)
    if (z>=25&&z<34&&Math.abs(x)<7) {
      const rise=13.4-((x-1)**2+(z-29)**2)*.068+detail*.24
      h=Math.max(h,Math.min(z<27?12:13,rise))
    }
    if (z===27&&Math.abs(x)<=1) h=13
    // A landing on the east bank. Keep the shallows open up to the last post.
    if (x>=7&&x<=11&&z>=4&&z<=19) {
      const shore=7+(z-13)*0.61
      h=mix(h,shore,clamp(3-Math.abs(x-9))*clamp((20-z)/3))
    }
    h*=clamp((102-Math.max(Math.abs(x),Math.abs(z)))/8)
    heights[column(x,z)]=Math.max(1,Math.round(h))
  }
  // Stratified rock, scree on steep faces and a thin layer of soil on uplands.
  for (let z=-HALF;z<HALF;z++) for(let x=-HALF;x<HALF;x++) {
    const p=column(x,z), h=heights[p]
    const steep=h>6 && h-Math.min(heights[p+1],heights[p-1],heights[p+SIZE],heights[p-SIZE])>2
    const snow=27+noise(x/9,z/9)*3+noise(z/3,x/3)*2
    const lush=h<22+4*noise(x/7,z/7)
    const beach=noise(x/12,z/13)>-0.42
    const seam=noise(x/10,z/10)*2+noise(z/4,x/4)
    const top=h<=6 ? (beach ? 4 : 15) : h>=snow ? 10 :
      steep ? 3 : lush ? 1 : (h<24&&noise(z/4,x/4)<-.25 ? 15 : 3)
    for (let y=0;y<h;y++) {
      let id=y===0||y<3||((y+seam+18)%11)<2 ? 11 : 3
      if(y===h-1) id=top
      else if(y>=h-3&&h>3) {
        if(top===1) id=2
        else if(top===4||top===15) id=top
        else if(top===10&&h>snow+5) id=10
      }
      blocks[p+y*plane]=id
    }
  }

  // A short timber pier ending in a pair of lanterns.
  for(let z=5;z<=14;z++) {
    for(let x=8;x<=10;x++) set(x,6,z,7)
    if ((z-5)%4===0) for(const x of [8,10]) {
      for(let y=height(x,z)-1;y<=7;y++) set(x,y,z,5)
      if(z===5) set(x,8,z,8)
    }
  }

  const reserved=[]
  function reserve(x,z,r) { reserved.push([x,z,r]) }
  function free(x,z,r) {
    for(const [a,b,d] of reserved) if((a-x)**2+(b-z)**2<(d+r)**2) return false
    return true
  }
  reserve(0,24,9)
  reserve(9,12,5)
  // Paired waystones with a stepped lintel, repeated around the island.
  function arch(x,z) {
    const y=height(x,z)
    if(y<7) return
    reserve(x,z,6)
    for(let i=-3;i<=3;i++) for(let k=-1;k<=1;k++) {
      const base=height(x+i,z+k)
      for(let j=base;j<y;j++) set(x+i,j,z+k,3)
      for(let j=y;j<base;j++) set(x+i,j,z+k,0)
      set(x+i,y-1,z+k,9)
    }
    for(const s of [-1,1]) {
      for(let j=0;j<5;j++) set(x+s*2,y+j,z,j===2?8:9)
      for(let k of [-1,1]) set(x+s*2,y,z+k,9)
      set(x+s,y+4,z,9)
      set(x+s*3,y+6,z,9)
    }
    for(let i=-3;i<=3;i++) set(x+i,y+5,z,9)
    set(x,y+5,z,8)
  }
  arch(-9,-27)
  arch(39,-26)
  arch(-41,38)
  arch(58,48)

  function leaves(x,y,z,id) {
    if (!blocks[column(x,z)+plane*y]) set(x,y,z,id)
  }
  function fir(x,z,h) {
    const y=height(x,z)
    const bright=random()<0.27
    // A lower, more open treeline on the inlet's eastern slope.
    const angle=x/(27.5-z)
    const east=z>-28&&z<0&&angle>.6&&angle<.95
    const size=east ? Math.min(h,Math.max(5,Math.floor(12.5+.20*(27.5-z))-y)) : h
    const clearing=east&&z>-8&&x>20&&x<25
    if(!clearing) for(let j=0;j<size-2;j++) set(x,y+j,z,5)
    // Cantilevered, slightly irregular skirts, narrower toward the crown.
    for(let j=h-1;j>=Math.floor(h*.24);j--) {
      const below=h-1-j
      const radius=below===0 ? .6 : 1.08+below*.21-((below+1)%3)*.41
      const skirt=below===0?.42:below===1?.87:radius+[0,-.26,.38][below%3]
      const r=Math.ceil(radius)
      for(let k=-r;k<=r;k++) for(let i=-r;i<=r;i++) {
        const d=Math.max(Math.abs(i),Math.abs(k))+.48*Math.min(Math.abs(i),Math.abs(k))
        const spread=random()*.54
        const young=bright||below<2||(d<=radius+spread&&random()<.055)
        if(clearing||d>skirt+spread||below>=size-Math.floor(size*.24)) continue
        leaves(x+i,y+size-1-below,z+k,young?14:6)
      }
    }
    if(!clearing) leaves(x,y+size,z,14)
  }
  function maple(x,z,size,variant) {
    const y=height(x,z)
    const gold=variant===1
    for (let j=0;j<size;j++) set(x,y+j,z,5)
    function crown(cx,cy,cz,r) {
      const w=Math.ceil(r)
      for(let j=-1;j<=2;j++) for(let k=-w;k<=w;k++) for(let i=-w;i<=w;i++) {
        const q=(i*i+k*k)/(r*r)+j*j*.23
        if(q>.86+random()*.43) continue
        const light=random()+j*.28
        const id=gold ? (light<.23 ? 12:13) : light<.17 ? 16 : light>1.18 ? 13 : 12
        leaves(cx+i,cy+j,cz+k,id)
      }
    }
    const phase=random()*Math.PI
    for(let i=0;i<5;i++) {
      const a=phase+i*1.25663706
      const n=Math.floor(size*.43)
      let bx=x,by=y+size-5+(i%2),bz=z
      for(let s=1;s<=n;s++) {
        set(bx,by,bz,5)
        bx=x+Math.round(Math.cos(a)*s)
        set(bx,by,bz,5)
        bz=z+Math.round(Math.sin(a)*s)
        set(bx,by,bz,5)
        if (s%2) by++
      }
      crown(bx,by+1,bz,size*.305)
    }
    crown(x,y+size,z,size*.38)
  }
  function place(x,z,h,species=0) {
    if (height(x,z)<=6) return
    if(species) maple(x,z,h,species)
    else fir(x,z,h)
    reserve(x,z,species?4:Math.max(1.7,h*.175))
  }
  place(-12,13,8,2)
  place(-16,9,11)
  place(-13,6,8)
  place(15,12,13)
  place(17,10,10)
  place(21,-10,11)
  place(24,-13,8)
  place(18,-14,7,1)
  place(-18,-25,8)
  place(-22,-23,10)
  for(let attempt=0;attempt<2900;attempt++) {
    const x=Math.floor(random()*188)-94, z=Math.floor(random()*188)-94
    const p=column(x,z), y=heights[p]
    if(blocks[p+(y-1)*plane]!==1||y>21) continue
    if(noise(x/16,z/16)<-.36 && random()<.78) continue
    const color=random()
    const species=color<.034 ? 2 : color<.071 ? 1 : 0
    let h=species ? 6+Math.floor(random()*3) : 6+Math.floor(random()*8)
    if (z>-50&&z<1&&x>-39&&x<36) h=Math.min(h,Math.max(5,23-y))
    if(!free(x,z,species?4:h*.17)) continue
    place(x,z,h,species)
  }

  // Excavate after planting so the coast and forests keep their seeded layout.
  // t follows the passage, d spans its width. The high shelves on either side
  // of the tidal channel leave a dry path through the flooded chamber.
  function grotto(x0,z0,dx,dz,center,bend,through,tidal) {
    const end=through ? center*2 : center+8
    const roofs=new Map()
    for(let t=0;t<end;t++) {
      const chamber=Math.sqrt(Math.max(0,1-((t-center)/8)**2))
      const drift=Math.round(bend*Math.sin(Math.PI*t/(center*2))+1.4*Math.sin(t*.35))
      const width=Math.max(t<center||through ? 3.1+noise(t*.18,z0):0,7.5*chamber)
      const level=tidal ? 7 : 7+Math.round(2*Math.sin(Math.PI*t/(2*center)))
      for(let d=-9;d<=9;d++) {
        const x=x0+dx*t-dz*(d+drift), z=z0+dz*t+dx*(d+drift)
        const rough=noise(x/3,z/3)
        if(Math.abs(d)>width+.65*rough) continue
        const p=column(x,z), surface=heights[p]
        const edge=Math.abs(d)/width
        const floor=level-(tidal&&edge<.48?3:0)+(edge>.79&&rough>.2?1:0)
        if(surface<=floor) continue
        let ceiling=level+Math.round(4.8+chamber*5-2*edge*edge+rough*1.3)
        if(surface>=level+5) ceiling=Math.min(ceiling,surface-2)
        else if(blocks[p+surface*plane]===5) continue
        else ceiling=surface
        for(let y=floor;y<ceiling;y++) blocks[p+y*plane]=0
        blocks[p+(floor-1)*plane]=rough<-.3?15:3
        if(ceiling<surface) {
          blocks[p+ceiling*plane]=rough<-.32?11:3
          roofs.set(p,ceiling)
        }
        if(edge<.48||edge>.86||surface<=level+4) continue
        // Basalt outcrops dotted with warm crystals at the waterline.
        const rise=Math.round(Math.max(0,rough*3+edge*2-1))
        const crystal=t%9===4&&d===Math.round((t%2?1:-1)*width*.66)
        const cap=Math.min(ceiling-1,floor+rise)
        for(let y=floor;y<cap;y++) set(x,y,z,11)
        if(crystal) set(x,cap,z,8)
      }
    }
    // Trace only the cross-sections of carved roofs. Anchor isolated pieces
    // left by uneven ground near the openings with a stone column.
    const seen=new Set()
    for(const [p,ceiling] of roofs) {
      if(seen.has(p)) continue
      const pending=[p]
      seen.add(p)
      let supported=false
      while(pending.length) {
        const a=pending.pop(), low=roofs.get(a)
        for(const b of [a-1,a+1,a-SIZE,a+SIZE]) {
          if(heights[b]<=low) continue
          if(!roofs.has(b)) {
            if(blocks[b+low*plane]) supported=true
          } else if(roofs.get(b)<heights[a]&&!seen.has(b)) {
            seen.add(b)
            pending.push(b)
          }
        }
      }
      if(!supported) for(let j=p+(ceiling-1)*plane;!blocks[j];j-=plane) blocks[j]=3
    }
  }
  grotto(28,36,0,1,29,8,true,false)
  grotto(-93,46,1,0,38,7,false,true)
  grotto(93,-54,-1,0,30,-3,false,false)
  return {blocks,spawn:[.5,13,27.5]}
}
