import {jobs} from './catalog.js'

const gold=0xf5b345,cream=0xffe8a2,deep=0x14152b,ivory=0xfff5d9,red=0xf85d38
const leather=0x754036,slate=0x414261
const sides=[-1,1],diamond=Math.PI/4
// Class silhouettes are authored against the same 32-point skeleton. Only
// the active outfit is copied to the GPU and all pieces share the base draw.
export function wardrobe(avatar,parts,box,joint){
  const {chest,head,limbs}=avatar
  const tail=avatar.coat=[]
  let link=joint(chest,0,3,6.8)
  for(let j=0;j<4;j++){
    link=joint(link,0,j?-4.6:0,0)
    tail.push(link)
  }
  const crest=avatar.top=joint(head,0,0,0)
  const charms=avatar.charms=joint(chest,0,11,15)
  const base=parts.length
  const looks=[]
  for(const [i,j] of jobs.entries()){
    const fabric=j.cloak,light=j.glint,bright=j.tint
    const bead=(parent,x,y,z,d,hue=light)=>{
      box(parent,x,y,z,d,d,d*.7,gold,diamond,.13)
      box(parent,x,y,z-Math.sign(-z||1)*d*.31,d*.68,d*.68,d*.47,hue,diamond,.84)
    }
    if(i!==0)for(const [n,p] of tail.entries()){
      const w=i===2?7:i===4?14:11
      box(p,0,-2.3,0,w+n*.53,4.95,1.13,n===3?deep:fabric)
      for(const s of sides)box(p,s*(w*.5-.41+n*.24),-2.4,.71,.94,4.86,.64,n===3?cream:gold)
      if(n===3)box(p,0,-3.91,.64,w-.53,1.08,.78,bright,0,.32)
      if(n===2)bead(p,0,-2.2,.81,3.4)
    }
    if(i===0){
      // Gilt captain's aiguillette, white plume and a sunrise pin.
      for(let n=0;n<4;n++){
        box(crest,9.54+n*.71,12+n*1.53,2+n*.93,1.72,3.3,3.51,n===3?cream:ivory,-.38)
        box(crest,9.96+n*.71,11.8+n*1.53,2+n*.93,1.1,1.72,3.7,n===3?gold:bright,-.38)
      }
      bead(crest,9.85,11.25,2,2.73)
      for(let n=0;n<6;n++)box(chest,-7.1+n*.61,14.8-2.13*Math.sin(n*.61),-6.18,.95,1.05,1.27,gold,.32)
    }
    if(i===1){
      // An asymmetric observatory cap with an orbit of tiny glass stars.
      box(crest,0,16.6,.63,23.26,1.77,21.4,deep,-.065)
      box(crest,0,17.76,.72,22,.82,20.1,cream,-.065)
      box(crest,0,19.56,.73,16.2,3.47,15.41,fabric,-.065)
      box(crest,1.42,22.5,1.37,12,3.07,11,deep,-.16)
      box(crest,3.63,25.04,1.92,8.33,2.86,8.21,fabric,-.19)
      box(crest,6.45,26.77,2.74,5.1,2.35,4.5,gold,-.39)
      bead(crest,9.32,25.6,2.71,2.72)
      bead(crest,0,19.44,-8.65,4.1)
      for(let n=0;n<7;n++){
        const a=n*Math.PI*2/7
        box(charms,8.86*Math.cos(a),8.86*Math.sin(a),0,1.33,1.77,1.4,n%2?cream:light,diamond,.9)
      }
      box(chest,6.21,9.27,12.06,4,6.21,1.41,deep,.15)
      box(chest,6.21,9.27,12.86,3,5.11,.65,bright,.15)
    }
    if(i===2){
      // A forked hood, face veil and two articulated mantle tails.
      box(head,0,12.54,4.3,19.08,13.14,11.32,deep)
      box(head,0,17.53,-2.3,18.25,3.43,14.53,fabric)
      box(head,0,2.65,-7.1,15.85,5.33,1.56,deep)
      box(head,0,4.54,-8.04,13.67,.97,.37,bright)
      bead(head,0,2.71,-8.22,1.86)
      for(const side of sides){
        box(head,side*9.22,9.3,-.6,3.22,15.52,16,fabric)
        box(head,side*9.27,8.8,-8.5,2.2,12.76,.8,deep)
        box(crest,side*7.24,18.53,3,5.41,5,5.66,deep,-side*.37)
        box(crest,side*8.7,21.82,3.4,3.46,4,3.81,fabric,-side*.27)
        box(crest,side*9.12,24.43,3.4,1.51,2.56,2.11,light,-side*.27,.61)
        box(chest,side*5.72,9.8,12.42,1.46,11.23,1.42,bright,-side*.38)
        box(chest,side*5.72,9.8,13.1,.68,9.71,.77,light,-side*.38,.32)
      }
    }
    if(i===3){
      // A winged helmet with stepped enamel flight feathers.
      for(const side of sides){
        box(head,side*9.69,11.5,1.16,2.88,7.86,9.5,slate)
        box(head,side*10,9.2,-4.31,2.85,10.52,2.16,deep)
        box(head,side*10,13.1,-5.56,2.31,2.91,1.22,light,diamond,.66)
        for(let n=0;n<3;n++){
          const x=side*(11.44+.59*n),y=17.1-n*.97,z=1+3*n
          box(crest,x,y,z,3.17,8.34,4.12,deep,-side*.62)
          box(crest,x+side*.52,y+.81,z-.14,2.69,8,4.1,n===0?ivory:bright,-side*.62)
          box(crest,x+side*2.74,y+4.35,z-.25,1.88,3.12,2.22,cream,-side*.62,.45)
        }
        for(let n=0;n<3;n++)box(chest,side*(6.34+n*.68),12.86+n*2.69,10.54,2.16,5.1,2.71,n===2?light:bright,-side*.56,n===2?.68:.08)
      }
      box(head,0,17.54,.13,4.15,3,16.28,slate)
      box(head,0,19.2,2.71,2.63,2.1,11.13,light,0,.48)
      bead(head,0,16.4,-9.36,3.12)
    }
    if(i===4){
      box(head,0,16,.4,19.57,5.52,17.1,slate)
      box(head,0,18.73,1.5,15.2,1.23,16.17,deep)
      box(crest,0,20.53,2.81,3.81,3.43,17.88,red)
      box(crest,0,22.61,3.53,2.88,1.87,15.18,bright)
      for(const {s,arm} of limbs){
        box(head,s*9.2,10,1,3.6,12.4,13.8,deep)
        box(head,s*10.13,12.3,1.04,3.43,8.73,10.04,slate)
        box(head,s*11,12.4,1.12,3,5.8,5.8,gold)
        box(head,s*11.61,12.55,1.14,2.24,3.8,3.9,red)
        box(arm,s*.74,1.45,0,10.56,7.56,11.48,deep,-s*.12)
        box(arm,s*1.21,3.22,0,10.42,5.36,11.61,slate,-s*.12)
        box(arm,s*1.81,.75,0,10.31,1.38,12.32,gold,-s*.12)
        for(const f of sides)bead(arm,s*2,3.62,f*6.26,3.87)
        for(let n=-1;n<=1;n++)box(arm,s*2,6.33,3*n,2.7,2.13,2.34,cream,-s*.17)
      }
      box(chest,0,11.2,13.51,10.6,10.6,1.46,deep,diamond)
      box(chest,0,11.2,14.43,8.77,8.77,1.21,gold,diamond)
      box(chest,0,11.2,15.1,6.89,6.89,1.25,fabric,diamond)
      bead(chest,0,11.2,15.83,4.77)
    }
    if(i===5){
      box(crest,0,16.4,1,17.87,4.66,17.05,fabric,.09)
      box(crest,-1.5,19,2,13.67,2.7,14.7,deep,.09)
      box(crest,-3,20.46,3.5,8.32,2.2,10.2,fabric,.09)
      box(crest,0,14.92,1,18.33,1.01,17.58,cream,.09)
      for(let n=0;n<6;n++){
        box(crest,8.52+n*.76,16.66+n*1.18,1.52+n,2.1,3.12,3.24,n===5?cream:bright,-.49)
        box(crest,9.4+n*.76,16.13+n*1.18,2.12+n,1.34,2.98,1.65,light,-.49,.2)
      }
      box(chest,5.87,11.54,11.53,5.82,15.25,5.9,leather,-.37)
      box(chest,8.58,18.45,11.53,6.63,2.21,6.32,gold,-.37)
      for(let n=0;n<3;n++){
        const x=7.62+1.64*n,y=22.32+n%2*1.43
        box(chest,x,y-2.8,11+n,1.04,8.8,1.08,cream,-.37)
        box(chest,x+1.45,y+.87,11+n,2.1,4.71,1.9,bright,-.37)
        box(chest,x+1.75,y+1.68,11+n,1.04,4.48,2.15,ivory,-.37)
      }
    }
    looks.push(parts.splice(base))
  }
  return looks
}
