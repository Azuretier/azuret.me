import {SIZE,HEIGHT} from './world.js'
import {BLOCK_COUNT,recipes,shapeOf,validBlock} from './blocks.js'
import {validState,validDoorPairs} from './shapes.js'

export const SAVE_VERSION=7
const layer=SIZE*SIZE
const blockLimit=version=>version===SAVE_VERSION?BLOCK_COUNT:version===6?32:16
function validEdits(rows,version){
  if(!Array.isArray(rows))return false
  const packed=version===SAVE_VERSION,max=blockLimit(version)
  let hasDoors=false
  for(const row of rows){
    if(!Array.isArray(row)||row.length!==2)return false
    const [cell,state]=row
    if(!Number.isInteger(cell)||cell<layer||cell>=layer*HEIGHT)return false
    if(packed){
      if(!validState(state))return false
      hasDoors ||= shapeOf(state)==='door'
    }else if(!Number.isInteger(state)||state<0||state>max)return false
  }
  return !hasDoors||validDoorPairs(rows)
}

export function validSave(data,key){
  if(!data||data.format!==key)return false
  const {version,edits,ash,wild,depths}=data
  if(version!=null&&![2,3,4,5,6,SAVE_VERSION].includes(version))return false
  return validEdits(edits,version)&&[ash,wild,depths].every(rows=>
    (version==null&&rows==null)||validEdits(rows,version))
}

const bound=(n,limit,fallback=0)=>Number.isFinite(n)?Math.min(limit,Math.max(0,n)):fallback
const leaves=[6,12,13,14,16]

export class Journey{
  constructor(data={}){
    // Bare options create a new game. Unversioned backup files contain the original 16 blocks.
    const version=data.version??(data.format==null?SAVE_VERSION:1)
    const max=blockLimit(version)
    // Keep the old slot numbers. Slots 1 and 3 round-trip as archives only.
    this.maps=[data.edits,data.ash,data.wild,data.depths].map(rows=>validEdits(rows,version)?rows:[])
    this.harbors=[0,1].map(i=>typeof data.harbors?.[i]==='boolean'?data.harbors[i]:null)
    this.survival=data.adventure!==true&&data.survival===true
    this.inventory=Array.from({length:BLOCK_COUNT+1},(_,i)=>i&&i<=max?Math.floor(bound(data.inventory?.[i],999)):0)
    this.rations=Math.floor(bound(data.rations,99,3))
    this.hp=bound(data.hp,100,100)||100
    this.food=bound(data.food,100,100)
    this.resetHazards()
  }
  get mode(){return Number(this.survival)}
  get mortal(){return this.survival}
  get index(){return 2*this.mode}
  capture(world){
    this.maps[this.index]=Array.from(world.edits)
    this.harbors[this.mode]=!!world.harbor
  }
  serialize(world){
    this.capture(world)
    const {survival,hp,food,rations,inventory}=this
    const [edits,ash,wild,depths]=this.maps
    return {version:SAVE_VERSION,harbors:this.harbors,edits,ash,wild,depths,survival,hp,food,rations,inventory}
  }
  resetHazards(){
    this.air=12
    this.immune=0
    this.healDelay=0
    this.flash=0
  }
  spend(id){
    if(!validBlock(id))return false
    if(!this.survival)return true
    if(!this.inventory[id])return false
    this.inventory[id]--
    return true
  }
  harvest(id,random=Math.random){
    if(!this.survival||!validBlock(id))return
    // Only the host rolls a fruit drop. A leaf converted to food cannot be replanted.
    if(leaves.includes(id)&&this.rations<99&&random()<.2){
      this.rations++
      return 'fruit'
    }
    this.inventory[id]=Math.min(999,this.inventory[id]+1)
  }
  canCraft(which){
    const item=recipes.get(which)
    return this.survival&&!!item&&validBlock(item.id)&&this.inventory[item.id]+item.count<=999&&
      item.cost.every(([id,n])=>validBlock(id)&&this.inventory[id]>=n)
  }
  recipe(which){
    if(!this.canCraft(which))return false
    const {id,count,cost}=recipes.get(which)
    for(const [input,n] of cost)this.inventory[input]-=n
    this.inventory[id]+=count
    return true
  }
  eat(){
    if(!this.survival||!this.rations||this.food>=99)return false
    this.rations--
    this.food=Math.min(100,this.food+40)
    return true
  }
  hurt(amount,reason){
    if(!this.mortal||this.immune>0||this.hp<=0)return
    this.hp=Math.max(0,this.hp-Math.ceil(amount))
    this.immune=.72
    this.flash=.4
    this.healDelay=6
    this.reason=reason
  }
  update(p,dt){
    if(!this.mortal)return
    this.immune=Math.max(0,this.immune-dt)
    this.flash=Math.max(0,this.flash-dt)
    this.healDelay=Math.max(0,this.healDelay-dt)
    this.food=Math.max(0,this.food-dt*(.115+.039*p.speed))
    this.air=p.underwater?Math.max(0,this.air-dt):Math.min(12,this.air+dt*5)
    if(!this.air)this.hurt(9,'息が続かなかった')
    else if(p.impactSpeed>15&&p.y>=p.world.sea)this.hurt((p.impactSpeed-15)*5,'高い場所から落ちた')
    else if(!this.food)this.hurt(3,'空腹で倒れた')
    if(this.hp>0&&this.hp<100&&this.food>65&&!this.healDelay){
      this.hp=Math.min(100,this.hp+dt*1.5)
      this.food=Math.max(0,this.food-dt*.75)
    }
  }
  revive(){
    this.hp=100
    if(this.survival)this.food=85
    this.resetHazards()
  }
}
