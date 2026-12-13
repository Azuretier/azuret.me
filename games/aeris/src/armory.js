import {relics,jobs,ores,ranks,perks,cost,price,source,gearId,damage,hex} from './catalog.js'
import {spells} from './spells.js'
import {spellIcon} from './icons.js'
import {itemIcon} from './relics.js'
const $=s=>document.querySelector(s)
const inscription=['木','石','銅','竹','鉄','白樺','星晶','銀','珊瑚','翡翠','琥珀','金','紫水晶','黒曜石','氷晶','紅蓮石','雷晶','深海石','月銀','竜鱗','極光石','日輪石','虚星','熔星']
export const order=inscription.map(name=>ores.find(o=>o.name===name))
export function gem(o){
  const el=document.createElement('canvas')
  el.width=el.height=18;el.setAttribute('aria-hidden','true')
  const ctx=el.getContext('2d')
  const dot=(x,y,c)=>{ctx.fillStyle=hex(c);ctx.fillRect(x,y,1,1)}
  for(let y=0;y<16;y++)for(let x=-7;x<=7;x++){
    let w=y<4?y+1:y<7?5:y<12?6:16-y
    const u=x+((y/5)|0)-1
    if(Math.abs(u)>w)continue
    let c=Math.abs(u)===w||y===15?0x1b1324:u>2?o.shade:u<-2?o.edge:o.mid
    if(!u&&y<11)c=o.gem
    if(y===9&&u>=0&&u<5||y===6&&u<1&&u>-4)c=o.edge
    if(y===5&&u===-2||y===7&&u===-3)c=0xffffee
    dot(x+8,y+1,c)
  }
  return el
}
export class Armory{
  constructor(get,apply,exchange){
    this.get=get
    this.roles=jobs.map((job,i)=>{
      const b=document.createElement('button')
      b.type='button'
      b.dataset.tip=job.name+' ・ '+job.weapon+' 専用'
      b.dataset.job=job.id
      b.style.setProperty('--gemTone',hex(job.glint))
      b.append(document.createTextNode(job.name))
      b.onclick=()=>this.inspect(get().run.kit.slots[i])
      $('#armoryGrid').append(b)
      return b
    })
    this.stones=order.map(o=>{
      const b=document.createElement('button')
      b.type='button'
      b.dataset.ore=o.id
      b.style.setProperty('--ore',hex(o.edge))
      b.append(gem(o),document.createTextNode(o.name),document.createElement('em'))
      b.onclick=()=>this.inspect(gearId(relics[this.id].job,o.id))
      $('#matGrid').append(b)
      return b
    })
    $('#wear').onclick=()=>apply(this.id)
    $('#trade').onclick=()=>{
      exchange(relics[this.id].ore)
      this.inspect(this.id)
    }
  }
  inspect(id){
    this.id=id
    const {run,cfg,guest}=this.get(),item=relics[id],job=jobs[item.job]
    const equipped=cfg.armed&&id===run.relic,owned=run.owns(id)
    const {ore,rank,perk}=item,need=cost(ore),has=run.kit.bag[ore],free=!run.mortal
    const sealed=ore===2&&!run.won,craft=!owned&&!sealed
    const stow=equipped&&!run.adventure
    const card=$('[data-page=items]')
    card.style.setProperty('--hue',item.color)
    $('.itemArt').replaceChildren(itemIcon(id))
    $('#itemType').textContent=job.name+' 専用　 /　'+ranks[rank]
    $('#itemName').textContent=item.name
    const diff=damage(run,id)-damage(run,run.kit.slots[item.job])
    $('#itemDamage').textContent='威力 '+damage(run,id)+(diff?'　('+(diff>0?'＋':'−')+Math.abs(diff)+')':'')+'　'+(job.range>20?'遠距離':'近接')
    $('#itemInfo').textContent=job.tip
    const art=spells[id]
    $('#spellRule i').innerHTML=spellIcon(item.job)
    $('#spellRule strong').textContent=art.name+'　星力 '+art.cost+'　'+art.cd+' 秒'
    $('#spellRule span').textContent=art.text
    $('#trait').textContent=perks[perk][0]+'　'+perks[perk][1]
    $('#techniques').textContent='技　'+job.skill+'　 /　奥義　'+job.ultimate
    $('#wear').disabled=sealed||craft&&(guest||!free&&has<need)
    $('#wear').textContent=sealed?'アステル討伐で解放':craft?(guest?'ホストの所持品のみ使用可':free?'鍛造して装備　無料':'鍛造して装備　'+has+' / '+need):stow?'装備をしまう':equipped?'装備して戻る':job.name+'で装備'
    $('#dropHint').textContent=(run.adventure&&ore!==0&&ore!==2&&ore<14?'遺跡の鉱脈':source(ore))+(owned?'　取得済み':sealed||free?'':'　'+has+' / '+need)
    $('#credits').textContent='◆ '+run.kit.coin+' 星貨'
    $('#trade').hidden=free||sealed||ore===0||guest
    $('#trade').disabled=has>=999||run.kit.coin<price(ore)
    $('#trade').textContent='1個交換　◆ '+price(ore)
    $('#rankInfo').textContent='Lv. '+run.level+(run.level===10?'　MAX':'　'+run.xp%100+' / 100 XP')+'　　 職業ごとに装備を記憶します。星貨と素材は敵や鉱脈から入手できます。'
    this.roles.forEach((button,i)=>{
      const ref=run.kit.slots[i]
      if(+button.dataset.id!==ref){
        button.querySelector('canvas')?.remove()
        button.dataset.id=ref;button.prepend(itemIcon(ref))
      }
      button.classList.toggle('active',i===item.job)
      button.setAttribute('aria-pressed',i===item.job)
      button.dataset.state=run.role===i?'選択中':jobs[i].weapon
    })
    this.stones.forEach((button,i)=>{
      const o=order[i],g=gearId(item.job,o.id),own=run.owns(g)
      const ready=!own&&o.id!==2&&(free||run.kit.bag[o.id]>=cost(o.id))
      button.classList.toggle('active',o.id===ore)
      button.setAttribute('aria-pressed',o.id===ore)
      button.querySelector('em').textContent=own?'✓':o.id===2?'◆':free?'':run.kit.bag[o.id]
      button.dataset.tip=relics[g].name+'　'+(own?'取得済み':ready?'鍛造可能':source(o.id))
      button.setAttribute('aria-label',button.dataset.tip)
      button.classList.toggle('owned',own)
      button.classList.toggle('ready',ready)
      button.classList.toggle('available',own||ready)
    })
  }
}
