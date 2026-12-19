import {SIZE,HALF} from './world.js'

const stone=3, timber=5, boards=7, amber=8, brick=9, slate=11
const cell=(x,y,z)=>(y*SIZE+z+HALF)*SIZE+x+HALF

// Leave older builds on this shore intact. Once a world has a harbor, edits
// to its walls and stairways are ordinary edits and must survive a reload.
export function nearHarbor(row){
  if(!Array.isArray(row))return false
  const i=row[0]
  const x=i%SIZE-HALF,z=Math.floor(i/SIZE)%SIZE-HALF
  return x>=-25&&x<=8&&z>=-27&&z<=-4
}

// Record the difference from the original island so a visiting v5 client
// receives the same masonry, open doorways and cleared ground as the host.
export function buildHarbor(blocks,budget=Infinity){
  const plan=new Map()
  const put=(x,y,z,id)=>{
    const i=cell(x,y,z)
    if(blocks[i]===id)plan.delete(i)
    else plan.set(i,id)
  }
  const column=(x,z,lo,hi,id)=>{
    for(let y=lo;y<=hi;y++)put(x,y,z,id)
  }
  // Cut a level terrace into the rock behind the landing.
  for(let x=-24;x<=-8;x++)for(let z=-25;z<=-10;z++){
    column(x,z,12,26,0)
    if(z>-14||x===-24){
      for(let y=6;y<=11;y++){
        if([timber,6,12,13,14,16].includes(blocks[cell(x,y,z)]))put(x,y,z,0)
      }
      continue
    }
    column(x,z,2,9,stone)
    put(x,10,z,brick)
    put(x,11,z,x===-8||z===-14||x===-23?brick:stone)
  }
  // Gate, recessed arch, merlons and a timber landing at the waterline.
  for(let x=-18;x<=-8;x++){
    const d=Math.abs(x+13)
    for(let z=-15;z<=-14;z++){
      column(x,z,5,11,brick)
      column(x,z,d<2?16:d===2?15:12,17,brick)
      if(x%2===0)put(x,18,z,brick)
    }
    if(d===3||d===5){
      column(x,-13,4,16,stone)
      put(x,15,-13,amber)
      put(x,17,-13,brick)
    }
  }
  for(let z=-13;z<=-5;z++){
    const y=Math.max(6,-z-2)
    for(let x=-15;x<=-11;x++)put(x,y,z,boards)
    if(z%2)for(const x of [-15,-11]){
      column(x,z,1,y+1,timber)
      if(z===-5||z===-11)put(x,y+2,z,amber)
    }
  }

  // The swimmer can climb onto a tread just above the surface, then jump to the pier.
  for(let x=-14;x<=-12;x++){
    put(x,5,-4,boards)
    put(x,5,-5,boards)
  }

  // West lookout. The vaulted doorway opens onto the courtyard.
  for(let x=-4;x<=4;x++)for(let z=-4;z<=4;z++){
    const r=Math.max(Math.abs(x),Math.abs(z))
    const u=x-20,v=z-19
    if(r<=3){
      column(u,v,6,11,brick)
      if(r===3){
        column(u,v,12,21,brick)
        if(x===3&&Math.abs(z)<=1)column(u,v,12,15-Math.abs(z),0)
        if((x===0||z===0)&&x!==3)column(u,v,14,15,amber)
        if(Math.abs(x+z)%2)column(u,v,18,19,0)
      }
      put(u,16,v,boards)
    }
    if(r===4&&Math.min(Math.abs(x),Math.abs(z))===3)column(u,v,6,20,stone)
    if(r===4&&Math.max(Math.abs(x+z),Math.abs(x-z))<=7)put(u,21,v,slate)
    put(u,22,v,brick)
    if(r===4&&(x+z)%2===0)put(u,23,v,brick)
  }

  // Open the floor above each flight, including room to jump to the next step.
  function stair(x,y,z,ceiling){
    if(y<ceiling&&ceiling-y<=4)put(x,ceiling,z,0)
    put(x,y,z,boards)
  }
  for(let i=0;i<=10;i++){
    const x=i<3?-19-i:i<7?-22:i-29
    const z=i<3?-17:i<7?-14-i:-21
    stair(x,12+i,z,i<=4?16:22)
  }

  // A single stone span links the gatehouse to the light on its own islet.
  for(let x=-8;x<=-2;x++)for(let z=-18;z<=-14;z++){
    const d=Math.abs(x+5)
    column(x,z,10-Math.floor(d*d/3),11,brick)
    if(z===-18||z===-14)put(x,12,z,d===3?amber:stone)
  }
  // Octagonal shaft, open gallery and a slate cap. Radii are in blocks.
  const ring=(y,r,id,edgeOnly=false)=>{
    for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
      const d=Math.max(Math.abs(i),Math.abs(j)),sum=Math.abs(i)+Math.abs(j)
      const cut=r+Math.floor(r*.65)
      if(sum>cut||edgeOnly&&d<r&&sum<cut)continue
      put(2+i,y,-16+j,id)
    }
  }
  for(let y=1;y<=11;y++)ring(y,y<7?5:4,y<7?stone:brick)
  for(let y=12;y<=24;y++){
    ring(y,4,y===17||y===23?slate:brick,true)
    if(y<=15)for(let z=-17;z<=-15;z++)put(-2,y,z,0)
    if(y===14||y===15||y===20||y===21){
      put(2,y,-12,0)
      put(6,y,-16,0)
      put(2,y,-20,0)
    }
  }
  ring(24,5,stone,true)
  ring(25,5,boards)
  ring(26,5,brick,true)

  // The spiral rises one block per step. Leave headroom at the exit.
  for(let y=12;y<=25;y++){
    const i=y-12
    const x=i<4?-2:i<8?i-6:i<12?2:14-i
    const z=i<4?2-i:i<8?-2:i<12?i-10:2
    stair(2+x,y,-16+z,25)
  }
  column(2,-16,12,24,timber)
  for(let y=26;y<=29;y++){
    for(const x of [-2,2])for(const z of [-2,2]){
      // Offset the southeast post by one block to clear the stairwell.
      put(x===2&&z===2?5:2+x,y,-16+z,timber)
    }
    ring(y,1,amber)
  }
  for(let r=4;r>=0;r--)ring(34-r,r,r===3?boards:slate)
  put(2,35,-16,amber)

  if(plan.size>budget)return null
  for(const [i,id] of plan)blocks[i]=id
  return plan
}
