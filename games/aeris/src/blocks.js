// Saved worlds and multiplayer share these IDs. Append new materials at the end.
const blocks=[
  ['',            '000000'],
  ['草地',        '88b746'],
  ['土',          '926141'],
  ['花崗岩',      '89919b','stone'],
  ['砂',          'f4d8a2'],
  ['杉の原木',    '77412a','wood'],
  ['杉の葉',      '26765a'],
  ['木板',        'd08a4d','wood'],
  ['琥珀灯',      'ffcf6a'],
  ['白い石レンガ','ccc3ac','stone'],
  ['雪',          'f7fcff'],
  ['玄武岩',      '465164','stone'],
  ['もみじ',      'ff6935'],
  ['黄葉',        'ffa72d'],
  ['若葉',        '429659'],
  ['小石',        'a49988','stone'],
  ['紅葉',        'd63729'],
  ['赤レンガ',    'b6543b','stone'],
  ['石畳',        '88888a','stone'],
  ['苔石',        '758157','stone'],
  ['黒石レンガ',  '394256','stone'],
  ['磨き石',      '97a9ba','stone'],
  ['大理石',      'e6e1d9','stone'],
  ['砂岩',        'dfae6f','stone'],
  ['赤瓦',        'a8422b','stone'],
  ['白木板',      'e9c997','wood'],
  ['黒木板',      '634134','wood'],
  ['寄木細工',    'ae6d3a','wood'],
  ['本棚',        '985532','wood'],
  ['銅板',        'c9784c','metal'],
  ['青瓦',        '36758b','stone'],
  ['藍タイル',    '275296','stone'],
  ['モザイク',    '3baea8','stone']
]
// Shared by the crafting menu, solo play and host validation. Each cost is [id, quantity].
export const recipes=new Map()
function recipe(key,id,count,...cost){
  recipes.set(key,{id,count,cost})
}
recipe('planks',     7,4,[5,1])
recipe('brick',     17,3,[2,2],[4,1])
recipe('pavers',    18,2,[15,2])
recipe('moss',      19,2,[3,1],[6,1])
recipe('basalt',    20,2,[11,2])
recipe('polished',  21,2,[3,2])
recipe('marble',    22,2,[3,1],[10,1])
recipe('sandstone', 23,2,[4,2])
recipe('redRoof',   24,2,[17,2])
recipe('lightWood', 25,4,[5,1],[4,1])
recipe('darkWood',  26,4,[5,1],[11,1])
recipe('parquet',   27,2,[25,1],[26,1])
recipe('books',     28,1,[7,3],[6,1])
recipe('copper',    29,4,[11,2],[8,1])
recipe('blueRoof',  30,2,[11,1],[4,1])
recipe('indigo',    31,2,[30,1],[3,1])
recipe('mosaic',    32,2,[4,1],[3,1])

// The order below is part of the save format. A cut shape can share the
// surface of its parent without needing another slot in the texture atlas.
function add(name,color,surface,shape,finish,count,cost,texture=0){
  const id=blocks.length
  blocks.push([name,color,surface,shape,finish,texture])
  recipe('build'+id,id,count,...cost)
  return id
}
function cut(ids,shape,suffix,count=2,input=2){
  for(const id of ids){
    const [name,color,surface]=blocks[id]
    const finish=shape==='door'||shape==='trapdoor'?shape:'alias'
    add(name+suffix,color,surface,shape,finish,count,[[id,input]],finish==='alias'?id:0)
  }
}
function panes(ids){
  for(const id of ids){
    const [name,color]=blocks[id]
    add(name.replace('ガラス','板ガラス'),color,'stone','pane','alias',6,[[id,2]],id)
  }
}
const glazing=['','霞','薄荷','朝焼け','夜空','藤','麦穂','深海']
const clear=['c9f4ff','d9e2ec','79e6be','ff8f73','576484','b196e5','ffd467','27719e']
const glass=glazing.map((name,i)=>add(name+'ガラス',clear[i],'stone','glass','glass',4,[[4,2]]))
const building=[7,25,26,27,3,9,11,15,17,18,19,20,21,22,23,24,29,30,31,32,4,10,2,5]
const joinery=[7,25,26,27,5,29,30,17]
cut(building,'slab','ハーフ',4)
cut(building,'stairs','階段')
cut(joinery,'fence','フェンス',3)
cut([3,9,11,17,18,19,20,23],'wall','塀')
cut(joinery,'door','ドア',1)
cut(joinery,'gate','ゲート',1)
cut(joinery,'trapdoor','トラップドア')
panes(glass)

// Families of sixteen, with independent names and colors for wood and stone.
const hues='真珠 銀鼠 墨 紅 菜の花 蜜柑 若草 苔緑 翡翠 空 群青 菫 桜 葡萄 栗 胡桃'.split(' ')
const dyes='f1e8d9 a8aebb 383643 d54546 f5d55a f59234 a9cf51 4f8948 31b6a4 73c4ee 4157ab 8c72be f6a4b9 963e78 a44c36 86553c'.split(' ')
const timbers='ヒノキ ケヤキ タモ カシ ニレ ナラ マツ アカシア シラカバ ブナ クス シタン チーク カエデ コクタン クルミ'.split(' ')
const grain='f0d2a0 b96837 e3ba8b 95623e b78355 d5a55e e2a875 cb6436 f5e5c2 d49a76 9b7554 813e45 966642 d58056 413135 704734'.split(' ')
const minerals='白雲 蛇紋 黒曜 月影 日輪 虎目 孔雀 苔紋 青磁 氷河 瑠璃 紫雲 紅玉 菱紋 鉄錆 砂丘'.split(' ')
const rock='e1dcce 748784 37344c bfb4c5 deb456 ca8552 3e9280 8b995b 9dc9bf 86c5e2 456398 9477a7 c25463 845669 98563c c4a680'.split(' ')
function family(suffix,finish,base,count=3,shape='cube',surface='stone',labels=hues,palette=dyes){
  return labels.map((name,i)=>{
    const cost=typeof base==='function'?base(i):[[base,2]]
    return add(name+suffix,palette[i],surface,shape,finish,count,cost)
  })
}
family('カーペット','weave',6,6,'carpet')
family('の柱','pillar',21,2,'pillar')
const boards=family('板','plank',5,4,'cube','wood',timbers,grain)
family('の原木','bark',5,2,'cube','wood',timbers,grain)
const stones=family('石','stone',3,2,'cube','stone',minerals,rock)
const ores=family('鉱石','ore',i=>[[stones[i],1],[11,1]],2,'cube','stone',minerals,rock)
const gems=family('結晶','gem',i=>[[ores[i],2]],1,'cube','stone',minerals,rock)
family('金属板','metal',i=>[[ores[i],1],[29,1]],2,'cube','metal')
family('の灯','lamp',i=>[[gems[i],1],[8,1]],2)
panes(family('色ガラス','glass',33,2,'glass'))
for(const [name,finish,base] of [
  ['漆喰','plaster',22],['毛織物','wool',6],['陶土','terracotta',2],['釉薬陶器','glazed',17],
  ['麻布','linen',6],['レンガ','brick',17],['タイル','tile',31],['モザイク','mosaic',32],
  ['砂','sand',4],['氷','ice',10],['瓦','roof',24]
])family(name,finish,base)
cut(boards,'stairs','階段')
cut(boards,'slab','ハーフ',4)
cut(boards,'door','ドア',1)
cut(boards,'fence','フェンス',3)
cut(boards,'trapdoor','トラップドア')
cut(boards,'gate','ゲート',1)
cut(stones,'wall','塀')

export const names=blocks.map(([name])=>name)
export const BLOCK_COUNT=blocks.length-1
export const validBlock=id=>Number.isInteger(id)&&id>=1&&id<=BLOCK_COUNT
export const UPPER=1<<12
export const blockId=state=>state&1023
export const material=state=>blocks[blockId(state)]?.[2]
export const shapeOf=state=>blocks[blockId(state)]?.[3]||'cube'
export const isGlass=state=>shapeOf(state)==='glass'||shapeOf(state)==='pane'

// Face variations are texture indices only and can never enter the inventory.
export const ATLAS_COLS=32
export const GRASS_SIDE=blocks.length, LOG_END=GRASS_SIDE+1
export const colors=[...blocks.map(([,color])=>color),'876442','d99459']
const finishes=[...blocks.map((row,id)=>row[4]||(id===8?'lamp':'base')),'base','base']
const extra=new Map()
for(let id=1;id<blocks.length;id++){
  const finish=finishes[id]
  if(finish==='door'||finish==='bark'){
    extra.set(id,colors.length)
    colors.push(colors[id])
    finishes.push(finish==='door'?'doorTop':'rings')
  }
}
export const finishOf=tile=>finishes[tile]
export function faceTile(state,face){
  const base=blockId(state),id=blocks[base]?.[5]||base
  if(id===1)return face===0?1:face===1?2:GRASS_SIDE
  if(face<2){
    if(id===5)return LOG_END
    if(id===28)return 7
    if(finishes[id]==='bark')return extra.get(id)
  }
  if(finishes[id]==='door'&&(state&UPPER))return extra.get(id)
  return id
}
