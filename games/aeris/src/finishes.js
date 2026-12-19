// One pixel is 1/16 of a block. Draw from the top left and flip once for WebGL.
const mix=(a,b,t)=>{
  let s=''
  for(let i=0;i<6;i+=2){
    const u=parseInt(a.slice(i,i+2),16),v=parseInt(b.slice(i,i+2),16)
    s+=Math.round(u+(v-u)*t).toString(16).padStart(2,'0')
  }
  return s
}
const wave=[0,0,1,1,2,2,2,1,0,0,0,-1,-1,-1,0,0]
const knots=[-.04,.04,.11,.03,0,-.08,-.13,-.05]
const ridges=[.68,.93,1.23,1.15,.99,.9,.84,.79]
const nuggets=[[3,4],[10,2],[12,10],[5,12],[7,7]]

function joinery(kind,x,y,base,highlight,shade){
  const u=Math.min(x,15-x),v=Math.min(y,15-y)
  const lid=kind==='trapdoor',upper=kind==='doorTop'
  // Hinges on the same stile, opposite a brass handle.
  if(lid){
    if(y<=3&&(u===3||u===4))return y===2&&u===3?'ebba70':'414350'
    if(y>9&&y<14&&x>=6&&x<=9)return x===6||x===9||y===10||y===13?'f2b661':'4e3941'
  }else{
    const hinge=upper?y-3:12-y
    if(x<=4&&hinge>=0&&hinge<2)return (x===1||x===3)&&!hinge?'f8c36a':'423945'
    if(!upper&&x>=12&&x<=14&&y>=1&&y<=4)return x===13&&y===2?'fff5bc':y===4?'473847':'db963e'
  }
  if(!u||!v)return x+y<15?highlight:shade
  if(u===2||v===2)return shade
  if(u<3||v<3)return base
  if(upper){
    const d=u+v
    if(d===9||d===14)return 'e9b767'
    if(d>9)return x+y<15?'94d7d9':'57929e'
    return shade
  }
  if(lid){
    if(x+y===14||x+y===15)return x+y===14?highlight:base
    return y%3?base:shade
  }
  if(u===7)return x===7?shade:highlight
  if(u===3||v===3)return x+y<15?shade:highlight
  return base
}

export function paintFinish(kind,base,put,rand){
  const shine=mix(base,'fff8de',.38),glint=mix(base,'ffffff',.79)
  const shade=mix(base,'100e24',.39),deep=mix(base,'0f1529',.7)
  const flecks=Array.from({length:64},()=>rand()-.5)
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){
    const u=x&7,v=y&7,a=Math.min(x,15-x),b=Math.min(y,15-y)
    const edge=Math.min(a,b),d=a+b,line=(x+y)&15
    const n=rand()-.5,patch=flecks[(x>>1)+8*(y>>1)]
    let color=base,light=1+n*.07,alpha=1
    switch(kind){
      case 'glass':{
        // A thin leaded edge and two broken streaks of reflected sky.
        const streak=(x+y===9||x+y===12)&&(x>=3&&x<=6)||(x+y===21&&x>=9&&x<=11)
        if(!edge){color=x+y<15?shine:shade;alpha=.72}
        else if(streak||a===1&&b===1){color=glint;alpha=.81}
        else alpha=line<5?.25:.2
        break
      }
      case 'door':case 'doorTop':case 'trapdoor':
        color=joinery(kind,x,y,base,shine,shade)
        if(color===base)light+=knots[(x+(y>>3))&7]
        break
      case 'plaster':
        light+=patch*.045
        if(n<-.47)light-=.07
        break
      case 'wool':
        light+=patch*.25+((x+(y>>1))%3===0?.05:-.04)
        if(n>.45)color=shine
        break
      case 'terracotta':
        light+=knots[(y+(wave[x]>>1))&7]*.4+patch*.06
        if(n<-.48)light-=.16
        break
      case 'glazed':{
        // Interlocking petals with a gilt four-pointed rosette at each join.
        const petal=Math.abs(a-b)
        if(d<3||d===12)color='f8c977'
        else if(d===3||petal===3)color=deep
        else if(petal===2||d>=13)color=glint
        else if(petal===1)color=shine
        else if(d===7)color=shade
        break
      }
      case 'linen':
        light+=(x%4===0?.12:x%4===1?-.09:0)+(y%4===0?.07:y%4===3?-.09:0)
        break
      case 'brick':{
        const i=(x+(y>>2)*5)&15,j=y%4
        if(!j||!i)color=shade
        else if(j===1||i===1)light+=.14
        else if(j===3)light-=.13
        break
      }
      case 'tile':
        if(u===7||v===7)color=shade
        else if(u===0||v===0)color=shine
        else if(u+v===4||u===5&&v===5)light+=.11
        break
      case 'mosaic':{
        const k=Math.min(u,7-u)+Math.min(v,7-v)
        if(!k||k===5)color=deep
        else if(k===1||k===6)color='f4c86b'
        else if(k===2)color=glint
        else if((x<8)!==(y<8))color=shine
        break
      }
      case 'ore':
        color='72757c';light+=patch*.32
        for(const [cx,cy] of nuggets){
          const dx=x-cx,dy=y-cy
          if(dx*dx+dy*dy+dx*dy<=3){
            color=dx+dy<0?shine:dy===1||dx===1?deep:base
            break
          }
        }
        break
      case 'metal':
        if(!edge)color=x+y<15?shine:shade
        else if(a===2&&b===2)color=glint
        else if(a===2&&(y===3||y===14))color=deep
        else light+=line<3?.16:line<5?.08:line>13?-.1:0
        break
      case 'gem':
        if(!edge)color=deep
        else if(d<=5||d===10)color=x+y<15?glint:shade
        else if(a===b||d>11)color=shine
        else if(x+y>=15)light-=.16
        break
      case 'stone':
        light+=patch*.19+knots[(y+(wave[x]>>1))&7]*.68
        if(n>.46)light-=.18
        break
      case 'plank':{
        const i=(x+(y>>2)*7)&15
        if(!i||y%4===3)color=shade
        else light+=knots[(y*2+wave[i])&7]+(y%4===0?.11:0)
        break
      }
      case 'bark':
        light+=knots[(x+(wave[y]>>1))&7]*1.68
        if((x+wave[y])%6===1)color=shade
        break
      case 'rings':{
        const r=Math.max(Math.abs(x-7),Math.abs(y-8))
        if(!edge)color=deep
        else if(r===0||r===3||r===6)color=shade
        else if(r===2||r===5)color=shine
        break
      }
      case 'sand':
        light+=patch*.065+n*.075
        if(n<-.47)light-=.12
        break
      case 'ice':
        if(line===1||line===6&&edge>3)color=glint
        else if(line<5)color=shine
        else if(Math.abs(x-y)===8)light-=.13
        break
      case 'lamp':
        if(!edge||d<4)color=deep
        else if(edge===1||d===4||d===9)color=shade
        else if(d>9||d===5)color=glint
        else color=shine
        break
      case 'weave':{
        const over=(u<4)!==(v<4),i=over?v:u,j=over?u:v
        light+=(i%4===0?.22:i%4===3?-.23:0)+(j%4===3?-.16:.06)
        break
      }
      case 'roof':{
        const course=(v+(u===0||u===7?2:u===1||u===6?1:0))&7
        light*=ridges[u]*(course===7?.58:course===6?1.22:1)
        break
      }
      case 'pillar':
        if(!b||!a)color=shade
        else if(b===1||a%4===1)color=shine
        else if(a%4===0)light-=.2
        break
      case 'crystal':{
        const crystal=(x+(y>>1))&7
        if(crystal===0||!edge)color=shade
        else if(crystal===1||v===4&&crystal===4)color=glint
        else if(crystal<=3)color=shine
        else if(v<3)light-=.15
        break
      }
      default:throw Error('Missing texture finish '+kind)
    }
    put(x,15-y,color,light,alpha)
  }
}
