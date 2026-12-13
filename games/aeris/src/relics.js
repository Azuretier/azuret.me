import {relics,ores,roleOf} from './catalog.js'
export {relics} from './catalog.js'
// The same stepped relief defines the hotbar icon and both hand models.
// Coordinates run up from the grip. Each swatch carries a half-depth and light.
const palette={
  K:[0x211928,1.55],d:[0x43212a,1.36],a:[0x79372c,1.31],b:[0xad562e,1.15],
  c:[0xd17b36,1.17],e:[0xea9b4d,1.35],f:[0xffc26a,1.21],g:[0xffe09a,.91],
  j:[0xffedc3,.68],k:[0xc77436,.84],w:[0x673029,.62],m:[0x9a4a2b,1.64],
  o:[0x8e461e,1.85],p:[0xd48a2e,2.02],q:[0xffc64b,2.15],s:[0xffef92,2.27],
  A:[0x151e34,1.35],B:[0x27334c,1.41],C:[0x495578,1.53],D:[0x798aa4,1.63],
  N:[0x053749,2.18],T:[0x087780,2.38],U:[0x19cdc1,2.55,.28],
  V:[0x65ffef,2.72,.82],W:[0xf0ffff,2.86,1],X:[0xa1dfff,1.14,.74],
  R:[0x952046,1.65],S:[0xeb4034,1.81,.42],H:[0xff872e,1.94,.79],
  L:[0xffe493,2.03,.98],P:[0x673262,1.6],I:[0x332448,1.13],
  F:[0x4697bf,1.73],G:[0x68def6,1.84,.53],Z:[0x687bce,.76]
}
const handle=[
  '.sqpsq.', '.omqmo.', '..aba..','..dma..','..TNd..','..NTT..','..TUN..',
  '..NTT..','..TUN..','..NTT..','..dTd..','.opqpo.', '.psVqo.','.opqpo.','..omo..'
]
function carve(kind){
  const job=roleOf(kind)
  const pixels=new Map()
  const put=(x,y,s,h)=>{
    if(s==='.')return
    const [color,depth,light=0]=palette[s]
    pixels.set(y*64+x,{x,y,color,depth:h||depth,light})
  }
  const rows=(top,lines,h)=>{
    lines.forEach((line,i)=>{
      for(let j=0;j<line.length;j++)put(j-(line.length>>1),top-i,line[j],h)
    })
  }
  rows(6,handle)
  if(job===0&&relics[kind].ore!==2){
    // Laminated cedar, a knot under the point and a dark heartwood groove.
    rows(37,[
      '....g....','...jfk...','..jgefkw.','.jgeceekw','jgfeccekw','jgfececkw',
      'gfecceekw','gfeebfekw','gfeebcekw','gfecbcekw','jgecccekw','jgfececkw',
      'gfececbbw','gfeccbckw','gfccecbbw','gfecceckw','gfecceekw','gfccbeekw',
      'gfcbbcekw','gfecbecbw','gfeceecbw','gfececckw','gfeebcckw','gfeecbckw',
      'gfecbbckw','fecbabcbw','eccbabcbw','cbbbabbbw','bbooaoobb','aommdmmoa'
    ])
    rows(11,[
      '........s........','.......sqp.......','ss.....qVo.....sq',
      'qfq..sqpUoqp..qpo','pceqsqTUVUTqpqemo','obecpoVWVUTopcbad',
      '.omacaTUVTNaammo.','..dmoooTNoooamd..','.....mdqoam......','.......pmo.......'
    ])
    for(const x of [-8,8])put(x,10,'p')
    for(let i=0;i<3;i++)put(0,14+i,'f',1.54)
  }else if(job===1){
    rows(29,[
      '..........X..........','.........XWX.........','.........GWG.........',
      '....p...GVWXG...q....','....qp..XWVVF..pq....','...sop.GWVVUUF.pmq...',
      '...qNo.FWVUUUT.oNp...','..sqTN.FVVUUTT.NUqp..','..pTUN..GUUTF..NUTp..',
      '..pUVTo.FUUTN.oTVUo..','..oTGTp..TFN..qGTNo..','..moNTsq..N..spNToa..',
      '...dNUTpsq.qspTUNd...','....oNUGTqspTGUNo....','.....opCUTqTUopo.....',
      '......dTqNNNqpD......','.......oTTUTTo.......','.......pqVWVqp.......',
      '.......opsVqpo.......','........mTNTa........','........bUTNa........',
      '........bTTNd........','........pqsqo........','........acbmd........'
    ])
    for(let y=-12;y<5;y++)rows(y,[y%5===0?'pqpoo':'ecbmd'])
    rows(-12,['.pqqp.','.oVTo.','..q..'])
  }else if(job===0){
    rows(39,[
      '......s......','.....sL......','.....qHX.....','....sLHAZ....','....qHSIB....',
      '...sLHRAAZ...','..sqHBRSAC...','..qHRAHSIAZ..','..HSCBSHIAC..','.pSRPCHLRABZ.',
      '.HSVCHLHIABC.','.SRBHLSRIABC.','.SRCBSRHIPBC.','.HRCBIRLRIBZ.','.HSRIBSHPABC.',
      '.SHSIRLHRIAB.','..SHAHSRPIAB.','..RSBIRIIPAB.','.SHRIBHSRIAB.','.HRIBSLSPIAB.',
      '.SRICSHRIABC.','SHPBCHLHBIZ..','SHRICSLSPIC..','.SRBISHBCIZ..','..RPBIRRABZ..',
      '..RBIHSRIB...','..SBIHLHIC...','..RIBSHSIC...','..AIPIRPIC...','...AIBPAA....'
    ])
    rows(13,[
      's.........L.........s','qH.......sHs.......Hq','oqH.....oSHSo.....Hqo',
      'AoLH..sqSHLHSqs..HLmA','ABSHsqPRHLWLHRPqpHSBA',
      '.BCHqPIRHLWLHSIPpHCB.','.ABCPoqSHLHHSqoPCBA.',
      '...BCPmoHSRSHomPCB...','....BAPmoSHSomPAB....','..oqp...opo...pqo..',
      '..qo....BDB....oq..'
    ])
    rows(2,['mSm','ddm','mSm','ddm','mSm','ddm','mSm','.oqLqo.','.pqHqo.','.opSpo.','..pop..'])
  }else if(job===2){
    rows(23,[
      '.....j...','....jgk..','...jggkw.','..jgepew.','..gfepbk.',
      '.jgfeebw.','.gfebbkw.','jgefbbkw.','gfebecbkw',
      'gfcbfeckw','gfccgeckw','gfecbeekw','geccfbckw','gfecbecbw',
      '.fcbpbck.','.ecoVodw.','..oqUpo..'
    ])
    rows(10,['q...........q','qp...sps...pq','qeo.sqVqs.oeq','.bbpoUWToppb.','..oomTUTmoo..','....koNo.....'])
  }else if(job===3){
    for(let y=-29;y<=25;y++)rows(y,[y%7===0?'pop':y%7===1?'sqp':'ebm'])
    rows(-28,['.pqp.','.oTo.','..q..','..s..'])
    rows(48,[
      '......j......','......g......','.....jgk.....','.....gfk.....',
      '....jgek.....','....gfepw....','...jgfcokw...','...gfecbbk...',
      '..jgffebbkw..','..gfecgcbkw..','.jgfeegcbckw.','.gfeepVqcckw.',
      'jgfeepWqoebkw','gfecpUWToobkw','gfeepTUTqobkw','gfecbpVqobckw',
      '.gecepUqocbw.','.ecbbpTqmbbw.','..eboNUNoad..','...boTVToa...',
      '....oTUTm....','.....pqp.....'
    ])
    rows(32,['q...........q','pq.........qp','.qpo.....opq.','..opq...qpo..','...oopqpoo...','....pqsqp....','....ooToo....','....oUVUo....','....opqpo....'])
  }else if(job===4){
    for(let y=-10;y<17;y++)rows(y,[y%6===0?'pqpoo':'ecbmd'])
    rows(-10,['.opqpo.','.oqUqo.','..pop..'])
    for(let y=13;y<=27;y++)for(let x=-14;x<=14;x++){
      const a=Math.abs(x),t=Math.abs(y-20)
      if(a+t>19||a<9&&t>5)continue
      const border=a===14||t===7||a+t===19
      put(x,y,border?(x+y>11?'g':'k'):a===9?'o':a===10?'q':a>10?(y>23?'f':y<17?'b':(y+x)%4?'e':'c'):t>3?'a':'b',a>=10?5:4)
    }
    for(let y=12;y<=28;y++)for(let x=-7;x<=7;x++){
      const d=Math.abs(x)+Math.abs(y-20)
      if(d<=8)put(x,y,d===8?'o':d===7?'s':d===6?'p':d>=4?'N':d>=2?'U':x+y>20?'W':'V',6+(8-d)*.17)
    }
    rows(13,['.ooTTooo.','..pqVqp..','..opqpo..','...pap...'])
  }else{
    // The flexible limbs curve out toward the grip. The luminous thread
    // lives behind the frame and stays legible against either sky.
    for(let y=-25;y<=25;y++)put(-12,y,'X',.36)
    for(const sign of [-1,1]){
      for(let n=0;n<=27;n++){
        const x=Math.round(-13*Math.pow(n/27,1.76))
        const w=n<6?2:n>23?1:3
        for(let i=-w;i<=w;i++){
          const stripe=n===5||n===7||n===20||n===22
          put(x+i,n*sign,stripe?(i>0?'q':'o'):i===w?'g':i===-w?'w':i===0?'b':i>0?'e':'c')
        }
      }
      for(let y=-4;y<=4;y++)for(let x=-3;x<=3;x++){
        const d=Math.abs(x)+Math.abs(y)
        if(d<=4)put(x+1,sign*(11+y),d===4?'o':d===3?'q':d===2?'T':y?'V':'W',2.6)
      }
      for(let i=0;i<5;i++){
        put(5+i,(12+i)*sign,'q')
        put(4+i,(12+i)*sign,'p')
      }
      for(let y=0;y<4;y++)put(-12,(24+y)*sign,'s')
    }
    for(let y=-4;y<=4;y++)rows(y,[y%2?'aNTTo':'mTUTa'])
  }
  const mat=ores[relics[kind].ore]
  const mix=(a,b,f)=>[16,8,0].reduce((rgb,shift)=>rgb|(Math.round(((a>>shift)&255)*(1-f)+((b>>shift)&255)*f)<<shift),0)
  const cells=[...pixels.values()]
  if(kind<3)return cells
  const tones=new Map()
  for(const [keys,a,b] of [['wmdakbcefgj',mat.shade,mat.edge],['NTUVWFXGZ',mat.shade,mat.gem]]){
    for(let i=0;i<keys.length;i++){
      const key=keys[i],f=i/(keys.length-1)
      tones.set(palette[key][0],key==='W'?0xfffdec:key==='V'||key==='X'?mix(mat.gem,0xffffff,.39):
        'GUF'.includes(key)?mat.gem:key==='T'?mix(mat.gem,mat.shade,.43):
        f<.67?mix(a,mat.mid,f/.67):mix(mat.mid,b,(f-.67)/.33))
    }
  }
  // Material families have a different outline and engraving as well as colour.
  const top=[37,29,23,48,28,27][job]
  const width=[4,7,4,5,14,3][job]
  for(const cell of cells){
    const {x,y}=cell
    const old=cell.color
    if(tones.has(old))cell.color=tones.get(old)
    if(old===palette.p[0]||old===palette.o[0]||old===palette.q[0]){
      cell.color=mix(old,mat.edge,mat.rank>=2?.4:.12)
    }
    if(y>=top-19&&y<top-4&&Math.abs(x)<=width){
      if(mat.shape===3&&x===0&&y%4!==0||mat.shape===1&&Math.abs(x)===1&&y%6<2){
        cell.color=mat.gem;cell.light=.6;cell.depth+=.36
      }
    }
  }
  if(mat.shape&&job!==5){
    for(let i=0;i<mat.shape+1;i++){
      const y=top-[23,10,11,14,8][job]+i
      let tip=0
      for(const cell of cells)if(cell.y===y)tip=Math.max(tip,Math.abs(cell.x))
      if(!tip)continue
      for(const s of [-1,1])for(let k=1;k<=i+1;k++)cells.push({x:s*(tip+k),y,color:k===i+1?mat.edge:mat.mid,depth:1.2,light:k===i+1?.34:0})
    }
  }
  return cells
}
const reliefs=new Map()
export function relief(kind){
  if(!reliefs.has(kind)){
    if(reliefs.size>=12)reliefs.delete(reliefs.keys().next().value)
    reliefs.set(kind,carve(kind))
  }
  return reliefs.get(kind)
}

export function itemPixels(kind){
  const grid=relief(kind),job=roleOf(kind)
  const size=64
  const pixels=new Uint8ClampedArray(size*size*4)
  const map=new Map(grid.map(v=>[v.y*64+v.x,v]))
  // Sample a diagonal projection on an integer grid, leaving a dark keyline.
  const scale=[1.52,1.54,2.04,.99,1.48,1.21][job]
  const mid=[15,8,8,8,10,1][job]
  const lookup=(x,y)=>{
    const u=(x-31.5)/scale,v=(31.5-y)/scale
    return map.get(Math.round(mid+(u+v)*.7071)*64+Math.round((u-v)*.7071))
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const cell=lookup(x,y)
    if(!cell&&!lookup(x-1,y)&&!lookup(x+1,y)&&!lookup(x,y-1)&&!lookup(x,y+1))continue
    const c=cell?cell.color:0x1a1024
    pixels.set([c>>16,c>>8&255,c&255,255],4*(x+64*y))
  }
  return pixels
}
export function itemIcon(kind){
  const cv=document.createElement('canvas')
  cv.width=cv.height=64
  const ctx=cv.getContext('2d')
  const image=new ImageData(itemPixels(kind),64,64)
  ctx.putImageData(image,0,0)
  cv.setAttribute('aria-hidden','true')
  return cv
}
