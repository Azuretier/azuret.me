import {Vector3 as V} from 'three'
import {ores} from './catalog.js'
import {wardens,shrines,guide,altars} from './ruins.js'
import {unobstructed} from './spirits.js'
import {Reliquary} from './reliquary.js'
import {insideMark,windup} from './patterns.js'
import {clock,finishTrial,multiplier,grades} from './trials.js'

const tmp=new V(),eye=new V()
const distance=(p,v)=>Math.hypot(p.x-v.x,p.y+1-v.y,p.z-v.z)
const chimes=['黄昏の番人','黎明の番人','天頂の番人','崩星の巨像']
const guardians=[[14,21],[-16,16],[0,-29],[23,-7]]
const shores=[[2,26],[-3,27],[4,24],[-4,24],[7,23],[-8,23],[10,22],[-11,21],[13,19],[-14,19],[16,19],[-16,18]]
const garden=[[1,24],[-2,22],[2,17],[-2,13],[2,9],[-2,4],[8,8],[-8,4],[14,4],[-14,8],[2,-6],[-2,-18]]
const coals=[[2,19],[-3,18],[7,16],[-8,16],[10,11],[-12,10],[13,4],[-13,4],[6,-12],[-6,-14],[4,-19],[-4,-19]]
const outside=[3,4,5,6,7,8,9,1,10,11,12,13]
const inside=[14,15,16,17,18,19]
const names=['ミナに話しかけよう','三つの祭壇を起動','最奥の巨像を倒そう','星門をくぐろう','ミナに星冠を届けよう','星環の遺跡を踏破']
export const questName=run=>run.rift?(run.won?'星門から帰還':'星竜を倒そう'):names[run.quest]
export const questNotes=[
 '星環の記録官ミナが出発の円庭で待っています。近づいて話を聞こう。',
 '東・西・北の番人を倒し、背後にある結晶に触れて起動しよう。順番は自由です。',
 '北の橋の先に巨像が目覚めました。赤い輪が閉じる直前に回避し、反撃を狙おう。',
 '星門が開きました。最奥の門に入るか、異世界へ移動して星竜に挑もう。',
 '星冠を持ち帰り、出発の円庭にいるミナに報告しよう。',
 '遠征完了。守り手に再挑戦して素材を集められます。装備とレベルは引き継ぎます。'
]
function surface(w,x,z){
  for(let j=63;j>=0;j--)if(w.get(x,j,z))return j+1
  return 0
}
function floorNear(w,x,z){
  for(let r=0;r<5;r++)for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++){
    if(Math.max(Math.abs(u),Math.abs(v))!==r)continue
    const y=surface(w,x+u,z+v)
    if(y>=w.sea&&y<42&&![5,6,12,13,14,16].includes(w.get(x+u,y-1,z+v)))return new V(x+u+.5,y,z+v+.5)
  }
  return new V(x+.5,Math.max(6,surface(w,x,z)),z+.5)
}

export class Expedition{
  constructor(enc,view){
    this.enc=enc
    this.art=new Reliquary(view)
    this.list=[];this.nodes=[]
    this.npc=new V(...guide);this.npc.y++
    this.altars=altars.map(([x,z])=>new V(x+.5,14,z+.5))
    this.gate=new V(.5,14,-42.5)
  }
  reset(run,w){
    this.run=run
    this.list=[];this.nodes=[]
    this.ruins=run.adventure&&!run.rift
    this.hint='';this.recall=0;this.focus=null
    if(!w?.get)return
    const points=run.rift?coals:this.ruins?garden:shores
    const types=run.rift?inside:outside
    this.nodes=points.map(([x,z],i)=>({
      pos:floorNear(w,x,z),ore:types[i%types.length],wait:0,i
    }))
    if(run.rift)return
    this.list=(this.ruins?wardens:guardians).map(([x,z],i)=>{
      const king=i===3,home=floorNear(w,x,z)
      home.y+=king?1.75:1.19
      const max=Math.round((king?210:62+i*13)*multiplier(run.tier))
      const endurance=Math.round((king?63:34)*(1+.32*run.tier))
      const dormant=this.ruins&&(king?run.quest!==2:run.beacons&(1<<i))
      return {pos:home.clone(),home,aim:home.clone(),i,max,endurance,life:dormant?0:max,king,name:chimes[i],
        yaw:0,hit:0,stagger:0,down:0,wind:0,recover:.6,anger:0,sleep:0,turn:0,radius:0,pattern:0}
    })
  }
  reward(ore,n,pos,money=0){
    const {enc,run}=this
    if(!run.gather(ore,n)&&!money)return
    const dew=money>=35?4:1
    run.satchel.add(dew)
    for(const guest of enc.visitors||[])guest.hero.run.satchel.add(dew)
    run.kit.coin=Math.min(9999,run.kit.coin+money)
    enc.label(pos,ores[ore].name+' ＋'+n+'　星露 ＋'+dew,'loot')
    enc.sound.effect('select')
    enc.changed()
  }
  activate(p){
    if(!this.ruins)return false
    const {run,enc}=this
    if(distance(p,this.npc)<5){
      if(run.quest===0){
        run.quest=1
        this.reward(6,2,this.npc)
        enc.notify('ミナ「三つの祭壇に光を。鉄を使って装備を整えてね」',4400)
        enc.sound.effect('craft');enc.changed()
      }else if(run.quest===4){
        const record=finishTrial(run)
        const coin=200+run.tier*100,ore=6+run.tier*2
        this.reward(23,ore,this.npc,coin);run.award(100)
        const title=run.tier?grades[run.tier]+'　'+clock(run.kit.timer)+(record?'　新記録':''):'星環の遺跡を踏破'
        enc.notify(title+'　虚星 ×'+ore+'　星貨 ＋'+coin,4500)
        enc.sound.effect('victory');enc.changed()
      }else enc.notify('ミナ「'+questNotes[run.quest]+'」',4200)
      return true
    }
    if(run.quest===1){
      for(const [i,pos] of this.altars.entries()){
        if(distance(p,pos)>3||run.beacons&(1<<i))continue
        if(this.list[i].life){enc.notify('祭壇の番人を倒そう');return false}
        run.beacons|=1<<i
        enc.sound.effect('gate');enc.fxAnim?.ring(pos,0xffce67,4,1)
        for(const ally of enc.members.length?enc.members:[p]){
          const member=enc.victim(ally).run
          member.hp=Math.min(100,member.hp+30)
        }
        if(run.beacons===7){
          run.quest=2
          const boss=this.list[3]
          boss.life=boss.max
          enc.notify('三つの祭壇が共鳴し、北の巨像が目覚めた',3400)
        }else enc.notify(shrines[i]+'の祭壇が点灯　体力 ＋30')
        enc.changed()
        return true
      }
    }
    return false
  }
  waypoint(p){
    if(!this.ruins)return null
    const {run}=this
    if(run.quest===5)return null
    if(run.quest===0||run.quest===4)return {name:'記録官 ミナ',pos:this.npc}
    if(run.quest===2)return this.list[3]
    if(run.quest===3)return {name:'星門',pos:this.gate}
    let closest,d=Infinity
    for(const [i,pos] of this.altars.entries()){
      if(run.beacons&(1<<i))continue
      const r=distance(p,pos)
      if(r>=d)continue
      closest=this.list[i].life?this.list[i]:{pos,name:shrines[i]+'の祭壇'}
      d=r
    }
    return closest
  }
  damage(s,amount,poise){
    const {enc,run}=this
    if(!s.life)return
    s.life=Math.max(0,s.life-amount)
    s.hit=1;s.anger=10
    if(s.life){
      if(!s.down){
        s.stagger+=poise
        if(s.stagger>=s.endurance){
          s.down=s.king?2.7:1.7;s.wind=s.stagger=0
          s.recover=.63
          enc.label(s.pos,'BREAK','guard')
          enc.sound.effect('parry')
        }
      }
      return
    }
    s.wind=s.down=s.stagger=s.anger=0
    if(!this.ruins)s.sleep=32
    const xp=s.king?92:47
    enc.grant(s.pos,xp)
    this.reward(20+s.i,s.king?6:5,s.pos,s.king?90:35)
    enc.fxAnim?.ring(s.pos,s.king?0xff8f4d:0x76ffff,4,.58)
    if(this.ruins&&s.king){
      run.quest=3
      enc.gate.root.visible=true
      enc.sound.effect('victory');enc.notify('巨像を撃破　星門が開いた',3200)
    }else if(this.ruins)enc.notify('番人を撃破　祭壇の結晶に近づこう')
    enc.changed()
  }
  tick(p,dt,simulate=true){
    const {enc,run}=this,w=p.world
    this.hint=''
    if(this.ruins){
      if(simulate&&p.y<8){
        this.recall+=dt
        if(this.recall>.4){
          p.reset();enc.hero?.reset(p);this.recall=0
          run.hurt(8,'橋から落ちた')
          enc.notify('風が円庭まで運んでくれた')
        }
      }else this.recall=0
      if(distance(p,this.npc)<5)this.hint='ミナと話す'
      if(simulate&&run.quest===1)for(const [i,pos] of this.altars.entries()){
        if(this.list[i].life||run.beacons&(1<<i))continue
        const member=enc.members.find(a=>distance(a,pos)<2.5)
        if(member)this.activate(member)
      }
    }
    if(!simulate)return
    const members=enc.members
    for(const n of this.nodes){
      if(n.wait>0){n.wait=Math.max(0,n.wait-dt);continue}
      const v=n.pos
      for(const a of members){
        if(Math.hypot(a.x-v.x,a.y-v.y,a.z-v.z)>1.8)continue
        tmp.set(v.x,v.y+.65,v.z)
        if(!unobstructed(w,eye.set(a.x,a.y+1,a.z),tmp))continue
        n.wait=23;this.reward(n.ore,2,v,2);break
      }
    }
    for(const s of this.list){
      if(!s.life){
        if(s.sleep>0&&(s.sleep-=dt)<=0){
          s.life=s.max;s.pos.copy(s.home);s.hit=s.anger=0
        }
        continue
      }
      if(this.ruins&&run.quest===0)continue
      const {pos,home,king}=s
      const target=enc.closest(pos,p)
      const d=distance(target,pos)
      const near=distance(target,home)<(king?16:13)
      eye.set(target.x,target.y+1,target.z)
      if(this.ruins&&near&&d<(king?14:9))s.anger=6
      s.anger=Math.max(0,s.anger-dt)
      s.hit=Math.max(0,s.hit-dt*5.1)
      if(s.down>0){s.down=Math.max(0,s.down-dt);continue}
      if(s.wind>0){
        s.wind=Math.max(0,s.wind-dt)
        if(s.wind===0){
          if(s.pattern===1){
            const from=tmp.copy(s.pos)
            from.y=s.aim.y+.15
            enc.fxAnim.add('arrow',from,0xff762c,0,0,0,0,s.aim)
            enc.onFX?.('arrow',from,0xff762c,0,0,0,0,s.aim)
          }
          enc.fxAnim?.ring(s.aim,0xff472f,s.radius,.35)
          enc.onFX?.('ring',s.aim,0xff472f,0,s.radius,.35)
          enc.sound.effect('slam')
          for(const a of members)if(insideMark(s,a)&&
              unobstructed(w,pos,eye.set(a.x,a.y+1,a.z)))enc.injure(a,king?20:11,s.name+'の衝撃波に当たった')
          s.recover=king?(s.life<s.max/2?.78:1.12):1.43
        }
        continue
      }
      const active=s.anger&&near
      s.yaw=Math.atan2(target.x-pos.x,target.z-pos.z)
      s.recover=Math.max(0,s.recover-dt)
      if(s.anger&&d<57&&!s.recover&&unobstructed(w,pos,eye)){
        windup(s,target,d,w)
        s.cast=s.wind=s.cast*(1-run.tier*.078)
        enc.sound.effect('warn')
        continue
      }
      if(active&&d<2.5||!active&&home.distanceToSquared(pos)<.001)continue
      if(active)eye.y+=king?.73:.17
      tmp.subVectors(active?eye:home,pos).clampLength(0,(active?king?1.9:2.85:3.1)*dt).add(pos)
      if(unobstructed(w,pos,tmp))pos.copy(tmp)
    }
  }
}
