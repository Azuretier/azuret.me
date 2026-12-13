// The satchel belongs to a player in one mode, never to the shared forge.
export const tonics=[
  {name:'紅雫のポーション',short:'紅雫',effect:'体力を42回復',color:'#ff5f79',rim:'#ffb4a1',cost:2},
  {name:'潮騒のポーション',short:'潮騒',effect:'星力を55回復し、奥義を12蓄積',color:'#37ceff',rim:'#b2f5ff',cost:2},
  {name:'翡翠のポーション',short:'翡翠',effect:'15秒間、受けるダメージを半減',color:'#43efa3',rim:'#cdff9a',cost:3},
  {name:'暁光のポーション',short:'暁光',effect:'12秒間、攻撃とスペルの威力が30％上昇',color:'#ffae38',rim:'#fff2a2',cost:3}
]
export const drinkTime=5
const cap=(x,n,f=0)=>Number.isInteger(x)&&x>=0?Math.min(x,n):f
const timer=(t,n)=>Number.isFinite(t)?Math.max(0,Math.min(n,t)):0
export class Satchel{
  constructor(saved){
    this.stock=[3,2,1,1].map((n,i)=>cap(saved?.stock?.[i],9,n))
    this.dew=cap(saved?.dew,999,6)
    this.chosen=cap(saved?.chosen,3)
    this.cool=timer(saved?.cool,drinkTime)
    this.ward=timer(saved?.ward,15)
    this.flare=timer(saved?.flare,12)
  }
  get power(){return this.flare>0?1.3:1}
  get defense(){return this.ward>0?.5:1}
  add(amount){this.dew=Math.min(999,this.dew+cap(amount,999))}
  select(i){
    if(!Number.isInteger(i)||!tonics[i])return false
    this.chosen=i
    return true
  }
  brew(i){
    if(!Number.isInteger(i)||!tonics[i]||this.stock[i]>=9||this.dew<tonics[i].cost)return false
    this.dew-=tonics[i].cost
    this.stock[i]++
    return true
  }
  reason(run,i){
    if(!Number.isInteger(i)||!tonics[i]||run.hp<=0&&run.mortal)return '使用できません'
    if(this.cool>0)return 'あと '+this.cool.toFixed(1)+' 秒'
    if(run.mortal&&!this.stock[i])return '調合で補充できます'
    if(i===0&&(!run.mortal||run.hp>=100))return '体力は満タンです'
    if(i===1&&run.mana>=100&&run.resonance>=100)return '星力と奥義は満タンです'
    if(i===2&&this.ward>0||i===3&&this.flare>0)return '効果が続いています'
    return ''
  }
  drink(run,i){
    if(this.reason(run,i))return false
    this.chosen=i
    if(run.mortal)this.stock[i]--
    this.cool=drinkTime
    if(i===0)run.hp=Math.min(100,run.hp+42)
    if(i===1){
      run.mana=Math.min(100,run.mana+55)
      run.resonance=Math.min(100,run.resonance+12)
    }
    if(i===2)this.ward=15
    if(i===3)this.flare=12
    return true
  }
  tick(dt){
    this.cool=Math.max(0,this.cool-dt)
    this.ward=Math.max(0,this.ward-dt)
    this.flare=Math.max(0,this.flare-dt)
  }
  packet(){
    return [...this.stock,this.dew,this.chosen,...[this.cool,this.ward,this.flare].map(t=>Math.ceil(t*100))]
  }
  accept(data){
    if(!Array.isArray(data)||data.length!==9||data.some((n,i)=>!Number.isInteger(n)||n<0||n>[9,9,9,9,999,3,500,1500,1200][i]))throw Error('satchel')
    for(let i=0;i<4;i++)this.stock[i]=data[i]
    this.dew=data[4];this.chosen=data[5]
    this.cool=data[6]/100;this.ward=data[7]/100;this.flare=data[8]/100
  }
  toJSON(){
    const {stock,dew,chosen,cool,ward,flare}=this
    return {stock:stock.slice(),dew,chosen,cool,ward,flare}
  }
}
