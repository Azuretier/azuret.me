// Pixel coordinates start at the upper left. Most courses straddle a block
// boundary so the seams continue when several blocks are placed together.
const bricks=['c36142','ae5036','9d4633','d66f48','b6543b','973f2c','bb5842','ba6447']
const cobbles=[
  'aaaabbbbbbcccccc',
  'aaaabbbbbbcccccc',
  'aaaabbbbbbcccccc',
  'aaaabbbbbbeeeeee',
  'fffffffgggeeeeee',
  'fffffffgggeeeeee',
  'fffffffgggeeeeee',
  'hhhhiiigggjjjkkk',
  'hhhhiiijjjjjkkkk',
  'hhhhiiijjjjjkkkk',
  'hhhhiiijjjjjkkkk',
  'lllllmmmmmmnnnnn',
  'lllllmmmmmmnnnnn',
  'lllllmmmmmmnnnnn',
  'lllllmmmmmmnnnnn',
  'lllllmmmmmmnnnnn'
]
const books=['a34732','1e6875','cc8d39','663550','638358','2f4970','b6523e']
// Each spine is [width, palette index, height].
const shelves=[
  [[2,0,5],[1,2,5],[2,1,6],[2,4,4],[1,0,5],[2,5,5],[1,2,4],[3,3,6]],
  [[2,4,5],[2,5,4],[2,6,5],[1,1,5],[3,2,6],[2,3,4],[2,1,5]]
]
const roof=['682e27','9c3c28','d5693a','e57945','cd572d','b1462b','8e3726','792922']
const strata=['d29e60','dfa866','eebc7c','ecc18b','dfac70','cf9254','e5b06d','f2c88c']
const vein=[0,1,2,2,4,6,7,7,8,9,11,12,12,13,13,15]
const clayLip=[1,1,0,0,0,0,1,1],blueLip=[3,2,1,0,0,1,2,3]
const knot=[0,0,1,1,1,0,0,0,0,-1,-1,-1,0,0,0,0]

export function paintBlock(id,base,put,rand){
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){
    const u=x%8,v=y%8,dx=Math.min(x,15-x),dy=Math.min(y,15-y)
    const rim=Math.min(dx,dy),shine=(x+y)&15
    const noise=rand()-.5
    let color=base,light=1
    switch(id){
      case 17:{ // Brick in running bond
        const i=(x+((y>>2)&1)*4)&15,j=y%4
        color=i%8===7||j===3?'d3a582':bricks[(y>>2)*2+(i>>3)]
        light=j===0?1.14:j===2?.84:1
        break
      }
      case 18:case 19:{ // Rounded paving, with moss colonising the joints
        const stone=cobbles[y][x]
        const left=stone!==cobbles[y][(x+15)&15],right=stone!==cobbles[y][(x+1)&15]
        const top=stone!==cobbles[(y+15)&15][x],bottom=stone!==cobbles[(y+1)&15][x]
        const seam=right||bottom||left&&top
        light=seam?.62:(left||top?1.17:1)+(stone.charCodeAt(0)%4-1.5)*.07
        if(id===19){
          const wet=dx*dx+dy*dy<15+noise*15||(x-7)**2+(y-8)**2<20+noise*18
          color=wet?(seam?'678535':noise>.32?'a1b44a':'7f983d'):(seam?'536244':'86897c')
        }
        break
      }
      case 20:{ // Large staggered slate blocks
        const i=(x+(y>=8?8:0))&15
        if(i===15||v===7||i===0&&v===0)color='1e2431'
        else light=(i===0||v===0?1.42:i===14||v===6?.75:1)+(y>=8?.08:0)
        break
      }
      case 21:
        light=rim===0?(x+y<15?1.15:.77):shine<3?1.09:shine===4?1.04:1
        break
      case 22:{ // Branching mineral seams
        const d=(x-vein[y])&15
        if(!d)color=y===6||y===7?'d1b884':'b8b4b6'
        else if(d===1||d===15||x+vein[y]===12&&y<6)color='d4cfc8'
        else if(d===2||d===7)color='fbf5e7'
        break
      }
      case 23:
        color=strata[(y+knot[x]*(y<8?1:-1))&7]
        if(noise>.44)color='bc8759'
        break
      case 24:{ // Curved clay ridges with overlapping courses
        const j=(y+clayLip[u])%8
        color=roof[u]
        light=j===7?.68:j===6?1.13:j===0?.84:1
        break
      }
      case 25:case 26:{
        const i=id===25?x:y,j=id===25?y:x
        const cut=(i+(j>>2)*5)&15
        light=j%4===3||!cut?.68:j%4===0?1.13:1+knot[(cut+j)&15]*.09
        break
      }
      case 27:{ // Basket weave with alternating grain
        const turn=(x<8)!==(y<8),i=turn?v:u,j=turn?u:v
        color=turn?'95522f':'bd7b42'
        light=!i||!j?1.24:i===7||j===7?.68:j===3?.82:1+knot[i+j]*.08
        break
      }
      case 28:{
        if(dx===0||v===0||v===7){
          light=v===0||x===15?.69:v===7?1.34:1
        }else{
          color='36252a'
          let i=x-1
          for(const [width,index,height] of shelves[y>>3]){
            if(i>=width){i-=width;continue}
            if(v>=7-height){
              color=i===0&&width>1&&v===8-height?'f3ce82':books[index]
              light=i===0?1.15:.78
            }
            break
          }
        }
        break
      }
      case 29:
        if(rim===0)color=x+y<15?'f39d64':'773a30'
        else if(dx===2&&dy===2)color='ffce89'
        else if(dx===2&&(y===3||y===14))color='793d31'
        else light=shine<3?1.12:shine>12?.93:1
        break
      case 30:{ // Overlaid fish-scale shingles
        const j=(y+blueLip[u])%8
        color=j===7?'183b53':j===6?'6db1be':j===0?'264f64':base
        light=u<3?1.09:.92
        break
      }
      case 31:{
        const i=Math.min(u,7-u),j=Math.min(v,7-v)
        if(i+j===0)color='e4b660'
        else if(u===7||v===7)color='122c56'
        else if(u===0||v===0)color='5897cc'
        else light=u+v<5?1.24:1
        break
      }
      case 32:{ // Inlaid diamond with ivory and gilt bands
        const d=dx+dy
        if(rim===0||d===5||d===11)color='16485c'
        else if(d===6||d>=13)color='ffbf4b'
        else if(d===7||d===10)color='fff0c6'
        else if(d>10)color='196375'
        light=x+y<15?1.05:.94
        break
      }
    }
    put(x,15-y,color,light+noise*(id===21||id===22?.04:.12))
  }
}
