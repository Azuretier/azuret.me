import {Satchel} from './elixirs.js'
import {SIZE,HEIGHT} from './world.js'
import {Loadout,relics,roleOf,jobs,ores,cost,price} from './catalog.js'

const layer=SIZE*SIZE
const validEdits=list=>Array.isArray(list)&&list.every(r=>Array.isArray(r)&&r.length===2&&Number.isInteger(r[0])&&
  r[0]>=layer&&r[0]<layer*HEIGHT&&Number.isInteger(r[1])&&r[1]>=0&&r[1]<=16)

export function validSave(data,key){
  if(!data||data.format!==key||!validEdits(data.edits))return false
  if(data.version==null)return true
  return [2,3,4].includes(data.version)&&[data.ash,data.wild,data.depths].every(validEdits)&&
    (data.version===2||Array.isArray(data.kits)&&data.kits.length===3)
}

const bound=(n,limit,fallback=0)=>Number.isFinite(n)?Math.min(limit,Math.max(0,n)):fallback
const leaves=new Set([6,12,13,14,16])

// The protected adventure map never accepts building edits. Only the active
// map needs a voxel grid or GPU meshes.
export class Journey{
  constructor(data={}){
    this.maps=[data.edits,data.ash,data.wild,data.depths].map(rows=>validEdits(rows)?rows:[])
    this.adventure=data.adventure===true
    this.survival=!this.adventure&&data.survival===true
    this.rift=data.rift===true
    this.victories=[0,1,2].map(i=>data.victories?.[i]===true)
    this.mastery=[0,1,2].map(i=>Math.floor(bound(data.mastery?.[i],900)))
    this.kits=[0,1,2].map(i=>new Loadout(data.kits?.[i],data.relics?.[i],this.victories[i]))
    this.satchels=[0,1,2].map(i=>new Satchel(data.satchels?.[i]))
    this.beacons=Number.isInteger(data.beacons)?data.beacons&7:0
    this.storyHP=bound(data.storyHP,100,100)||100
    this.resonance=0
    this.mana=100
    this.inventory=Array.from({length:17},(_,i)=>Math.floor(bound(data.inventory?.[i],999)))
    this.rations=Math.floor(bound(data.rations,99,3))
    this.upgrade=data.upgrade===true
    this.health=bound(data.hp,100,100)||100
    this.food=bound(data.food,100,100)
    this.resetHazards()
  }
  get mode(){return this.adventure?2:+this.survival}
  get mortal(){return this.mode!==0}
  get hp(){return this.adventure?this.storyHP:this.health}
  set hp(n){if(this.adventure)this.storyHP=n;else this.health=n}
  get won(){return this.victories[this.mode]}
  set won(v){this.victories[this.mode]=v}
  get kit(){return this.kits[this.mode]}
  get satchel(){return this.satchels[this.mode]}
  get role(){return this.kit.job}
  get relic(){return this.kit.current}
  get relics(){return this.kits.map(k=>k.current)}
  get quest(){return this.kit.quest}
  get tier(){return this.adventure?this.kit.tier:0}
  set quest(v){this.kit.quest=v}
  canTravel(){return !this.adventure||this.rift||this.quest>=3}
  changeJob(job){
    if(!Number.isInteger(job)||!jobs[job])return false
    this.kit.job=job
    return true
  }
  owns(id){return Number.isInteger(id)&&this.kit.has(id,this.won)}
  gather(ore,n){
    if(!Number.isInteger(ore)||!ores[ore]||!Number.isInteger(n)||n<=0||ore===2)return false
    const bag=this.kit.bag
    if(bag[ore]>=999)return false
    bag[ore]=Math.min(999,bag[ore]+n)
    return true
  }
  trade(ore){
    if(!Number.isInteger(ore)||!ores[ore]||ore===0||ore===2||this.kit.coin<price(ore)||!this.gather(ore,1))return false
    this.kit.coin-=price(ore)
    return true
  }
  forge(id){
    if(!Number.isInteger(id)||!relics[id]||this.owns(id))return false
    const {ore}=relics[id]
    if(ore===2||this.mortal&&this.kit.bag[ore]<cost(ore))return false
    if(this.mortal)this.kit.bag[ore]-=cost(ore)
    this.kit.crafted.add(id)
    return true
  }
  equip(id){
    if(!this.owns(id)||roleOf(id)!==this.role)return false
    this.kit.slots[this.role]=id
    return true
  }
  get xp(){return this.mastery[this.mode]}
  get level(){return Math.floor(this.xp/100)+1}
  award(n){
    const old=this.level
    if(!Number.isFinite(n)||n<=0)return false
    this.mastery[this.mode]=Math.min(900,this.xp+Math.floor(n))
    return this.level!==old
  }
  channel(staff){
    const cost=staff?8:12
    if(this.mana<cost)return false
    this.mana-=cost
    return true
  }
  get index(){return 2*this.mode+Number(this.rift)}
  capture(world){if(!this.adventure)this.maps[this.index]=Array.from(world.edits)}
  serialize(world){
    this.capture(world)
    const {survival,rift,food,rations,upgrade,inventory,victories,relics,mastery,kits,beacons,storyHP,adventure}=this
    const [edits,ash,wild,depths]=this.maps
    return {version:4,satchels:this.satchels.map(b=>b.toJSON()),edits,ash,wild,depths,survival,rift,hp:this.health,food,rations,upgrade,inventory,victories,relics,mastery,
      kits:kits.map(k=>k.toJSON()),beacons,storyHP,adventure}
  }
  resetHazards(){
    this.air=12
    this.immune=0
    this.healDelay=0
    this.flash=0
  }
  spend(id){
    if(this.adventure)return false
    if(!this.survival)return true
    if(!this.inventory[id])return false
    this.inventory[id]--
    return true
  }
  harvest(id){
    if(!this.survival)return
    this.inventory[id]=Math.min(999,this.inventory[id]+1)
    if(leaves.has(id))this.satchel.add(1)
  }
  get herbs(){
    let n=0
    for(const id of leaves)n+=this.inventory[id]
    return n
  }
  recipe(which){
    const bag=this.inventory
    if(!this.survival)return false
    if(which==='planks'&&bag[5]&&bag[7]<=995){
      bag[5]--;bag[7]+=4
    }else if(which==='meal'&&this.herbs>=2&&this.rations<99){
      let need=2
      for(const id of leaves){const use=Math.min(need,bag[id]);bag[id]-=use;need-=use}
      this.rations++
    }else if(which==='focus'&&!this.upgrade&&bag[7]>=4&&bag[3]+bag[11]>=3){
      bag[7]-=4
      const n=Math.min(3,bag[3]);bag[3]-=n;bag[11]-=3-n
      this.upgrade=true
    }else return false
    return true
  }
  eat(){
    if(!this.survival||!this.rations||this.food>=99&&this.hp>=100)return false
    this.rations--
    this.hp=Math.min(100,this.hp+25)
    this.food=Math.min(100,this.food+40)
    return true
  }
  hurt(amount,reason){
    if(!this.mortal||this.immune>0||this.hp<=0)return
    this.hp=Math.max(0,this.hp-Math.ceil(amount*this.satchel.defense))
    this.immune=.72
    this.flash=.4
    this.healDelay=6
    this.reason=reason
  }
  update(p,dt){
    this.satchel.tick(dt)
    this.mana=Math.min(100,this.mana+dt*23)
    if(!this.mortal)return
    this.immune=Math.max(0,this.immune-dt)
    this.flash=Math.max(0,this.flash-dt)
    this.healDelay=Math.max(0,this.healDelay-dt)
    if(this.survival)this.food=Math.max(0,this.food-dt*(.115+.039*p.speed))
    this.air=p.underwater&&!this.rift?Math.max(0,this.air-dt):Math.min(12,this.air+dt*5)
    if(this.rift&&p.y<p.world.sea-.04)this.hurt(18,'溶岩に落ちた')
    else if(!this.air)this.hurt(9,'息が続かなかった')
    else if(p.impactSpeed>15&&p.y>=p.world.sea&&p.motion?.type!=='plunge')this.hurt(Math.ceil((p.impactSpeed-15)*5),'高い場所から落ちた')
    else if(this.survival&&!this.food)this.hurt(3,'空腹で倒れた')
    if(this.hp>0&&this.hp<100&&(this.adventure||this.food>65)&&!this.healDelay){
      this.hp=Math.min(100,this.hp+dt*(this.adventure?4:1.5))
      if(this.survival)this.food-=dt*.75
    }
  }
  revive(){
    this.satchel.ward=this.satchel.flare=0
    this.hp=this.mana=100;if(this.survival)this.food=85
    this.resetHazards()
  }
}
