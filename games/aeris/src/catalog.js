// Stable ids 0/1/2 are the three relics from the original saves.
// All role and material choices use this table, including remote avatars.
export const jobs=[
  {id:'sword',name:'剣士',weapon:'剣',en:'VANGUARD',skill:'流星斬',ultimate:'天光一閃',tip:'踏み込みから扇状に斬る。近くの火球を消し、反撃に転じる。',power:12,range:4.2,tempo:.38,cd:5,cost:20,tint:0xffc457,cloak:0x118787,glint:0xffe391},
  {id:'wand',name:'星術師',weapon:'杖',en:'ASTRALIST',skill:'星の雨',ultimate:'星雲回帰',tip:'敵を追う星を連続で放つ。奥義で周囲の仲間の体力も回復。',power:9,range:56,tempo:.42,cd:6,cost:24,tint:0x4ef7fb,cloak:0x3355ad,glint:0x86faff},
  {id:'dagger',name:'影使い',weapon:'短剣',en:'SHADE',skill:'宵渡り',ultimate:'影縫いの舞',tip:'影をまとって間合いを詰め、短い間隔で連撃する。',power:8,range:3.9,tempo:.24,cd:4,cost:18,tint:0xd392ff,cloak:0x6c3d9a,glint:0xe4aaff},
  {id:'spear',name:'竜騎士',weapon:'槍',en:'DRAGOON',skill:'飛竜昇',ultimate:'蒼天落星',tip:'上昇しながら前方を貫く。空中で攻撃すると急降下する。',power:14,range:6.3,tempo:.43,cd:5,cost:20,tint:0x78baff,cloak:0x235795,glint:0xb4eaff},
  {id:'hammer',name:'重戦士',weapon:'ハンマー',en:'BREAKER',skill:'地鳴り',ultimate:'山砕き',tip:'地面に衝撃波を起こし、周囲の敵の体勢を大きく崩す。',power:20,range:4.6,tempo:.60,cd:6,cost:22,tint:0xff7848,cloak:0x9c3b41,glint:0xffb25f},
  {id:'bow',name:'弓使い',weapon:'弓',en:'RANGER',skill:'風の羽',ultimate:'翠嵐の矢',tip:'光の矢を放つ。後方に跳びながら複数の目標を狙える。',power:10,range:60,tempo:.33,cd:5,cost:18,tint:0x7df788,cloak:0x297455,glint:0xafffaa}
]
export const ranks=['旅立ち','良質','希少','秘宝','伝説','神話']
export const perks=[
  ['星流','命中で星力をさらに 4 回復'],['強靭','体勢へのダメージ ＋35%'],
  ['追風','回避の消費を 6 軽減'],['慈雨','連撃の最終段で体力を 4 回復'],
  ['閃光','反撃の威力 ＋40%'],['共鳴','奥義の蓄積 ＋30%']
]
// shadow, midtone, highlight, luminous stone, grade, trait, silhouette family
export const ores=[
  ['木',0x632f25,0xdc8538,0xffe39e,0x32efd7,0,0,0],
  ['星晶',0x113155,0x20adb3,0xa5ffff,0x5efeff,1,0,1],
  ['熔星',0x261731,0x932349,0xff8546,0xffbb4a,5,5,3],
  ['石',0x303443,0x788597,0xd7e1ed,0x91d7f3,0,1,1],
  ['銅',0x602732,0xd85c3d,0xffc28a,0x3cefd7,0,4,2],
  ['竹',0x23361e,0x8bac4c,0xf0fc97,0xd1ff81,0,2,0],
  ['鉄',0x253249,0x8fa6b7,0xeaf8ff,0xf5ca76,1,1,0],
  ['珊瑚',0x6e1d4e,0xf05c81,0xffe2b4,0x8cfff6,1,3,2],
  ['白樺',0x624333,0xd7b87d,0xfffbdc,0x89eaaa,1,2,1],
  ['銀',0x24265e,0x8e9aca,0xe8faff,0xba8cfe,1,5,3],
  ['翡翠',0x072f3f,0x19b277,0xcdffa2,0x92ff80,2,3,1],
  ['琥珀',0x702217,0xf48015,0xffe87a,0xffdd71,2,4,2],
  ['紫水晶',0x2b1553,0x9e51da,0xffc5f6,0xf681ff,2,5,3],
  ['金',0x692716,0xe7a62f,0xfff7ac,0x79d2e5,2,0,0],
  ['黒曜石',0x151429,0x403963,0xa68ab7,0xd771f7,2,1,3],
  ['氷晶',0x264987,0x72c9e3,0xf2ffff,0xb8fdff,3,2,2],
  ['紅蓮石',0x440f27,0xe9332b,0xffb041,0xffd55f,3,1,3],
  ['雷晶',0x262353,0x654dd8,0xdcceff,0xffff83,3,4,1],
  ['月銀',0x24334f,0x5194d8,0xe6efff,0x8dfff5,3,0,0],
  ['深海石',0x082543,0x1666a8,0x6de4fa,0x4bffcf,3,3,3],
  ['竜鱗',0x440f36,0xa43672,0xf9b45d,0xff7739,4,1,3],
  ['極光石',0x233c71,0x2adaac,0xfef8ff,0x94f4fa,4,5,2],
  ['日輪石',0x7a3d29,0xffba3b,0xfffcd9,0xffe880,4,4,1],
  ['虚星',0x130f29,0x51499e,0xe992ff,0xbd76ff,5,2,3]
].map(([name,shade,mid,edge,gem,rank,perk,shape],id)=>({name,shade,mid,edge,gem,rank,perk,shape,id}))
export const regions=[
  {name:'入り江の鉱脈',ids:[3,4,5,6,7,8,9]},
  {name:'灯霊と海岸の鉱脈',ids:[1,10,11,12,13]},
  {name:'カルデラの鉱脈',ids:[14,15,16,17,18,19]},
  {name:'遺跡の守り手',ids:[20,21,22,23]}
]
export function source(ore){
  if(ore===0)return '初期装備'
  if(ore===2)return '星竜アステルを撃破'
  return regions.find(r=>r.ids.includes(ore))?.name||''
}
export const hex=c=>'#'+c.toString(16).padStart(6,'0')
export const relics=[]
const pair=new Map()
function add(job,ore,id){
  const j=jobs[job],o=ores[ore]
  const weapon={
    id:id||j.id+'-'+ore,job,ore,name:o.name+'の'+j.weapon,type:j.weapon,title:j.name,tip:j.tip,
    damage:j.power+[0,2,4,6,8,10][o.rank],color:hex(ore===0?j.tint:o.edge),
    rank:o.rank,perk:o.perk
  }
  pair.set(job*100+ore,relics.length)
  relics.push(weapon)
}
add(0,0,'wood');add(1,1,'staff');add(0,2,'ember')
for(let j=0;j<jobs.length;j++)for(let m=0;m<ores.length;m++)if(!pair.has(j*100+m))add(j,m)
export const gearId=(job,ore)=>pair.get(job*100+ore)
export const roleOf=id=>relics[id]?.job??-1
export const defaultGear=job=>job===1?1:gearId(job,0)
export const cost=ore=>[1,2,3,4,5,6][ores[ore].rank]
export const price=ore=>[5,9,13,19,23,32][ores[ore].rank]
export function damage(save,id){
  const gear=relics[id]
  if(!gear)return 0
  return gear.damage+save.level-1+(gear.job===1&&save.survival&&save.upgrade?5:0)
}
export class Loadout{
  constructor(data,previous=0,won=false){
    this.bag=ores.map((_,id)=>Number.isInteger(data?.bag?.[id])?Math.min(999,Math.max(0,data.bag[id])):0)
    this.crafted=new Set()
    if(Array.isArray(data?.owned))for(const n of data.owned){
      if(Number.isInteger(n)&&relics[n]&&relics[n].ore!==2)this.crafted.add(n)
    }
    this.slots=jobs.map((_,job)=>{
      const id=data?.slots?.[job]
      return Number.isInteger(id)&&roleOf(id)===job&&this.has(id,won)?id:defaultGear(job)
    })
    const fallback=Number.isInteger(previous)&&relics[previous]&&this.has(previous,won)?previous:0
    this.job=Number.isInteger(data?.job)&&jobs[data.job]?data.job:roleOf(fallback)
    if(!data)this.slots[this.job]=fallback
    this.quest=Number.isInteger(data?.quest)?Math.min(5,Math.max(0,data.quest)):0
    this.tier=Number.isInteger(data?.tier)&&data.tier>0&&data.tier<=3?data.tier:0
    const score=n=>Number.isFinite(n)&&n>0?Math.min(359999,n):0
    this.timer=score(data?.timer)
    this.records=[0,1,2].map(i=>score(data?.records?.[i]))
    this.coin=Number.isInteger(data?.coin)?Math.min(9999,Math.max(0,data.coin)):0
  }
  get current(){return this.slots[this.job]}
  has(id,won){
    const g=relics[id]
    return !!g&&(g.ore===0||id===1||(g.ore===2?won:this.crafted.has(id)))
  }
  toJSON(){
    const {bag,slots,job,quest,tier,timer,records,coin}=this
    return {bag,owned:[...this.crafted],slots,job,quest,tier,timer,records,coin}
  }
}
