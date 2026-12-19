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
export const names=blocks.map(([name])=>name)
export const BLOCK_COUNT=blocks.length-1
export const validBlock=id=>Number.isInteger(id)&&id>=1&&id<=BLOCK_COUNT
export const material=id=>blocks[id]?.[2]

// These two atlas entries are face variations, never placeable blocks.
export const GRASS_SIDE=blocks.length, LOG_END=GRASS_SIDE+1
export const colors=[...blocks.map(([,color])=>color),'876442','d99459']
export function faceTile(id,face){
  if(id===1)return face===0?1:face===1?2:GRASS_SIDE
  if(face<2){
    if(id===5)return LOG_END
    if(id===28)return 7
  }
  return id
}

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
