import {tonics,drinkTime} from './elixirs.js'
const $=s=>document.querySelector(s)
const text=(e,t)=>{if(e.textContent!==t)e.textContent=t}
const arrows=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft']

// Cut glass, a separate liquid meniscus and engraved labels. Each bottle
// has its own silhouette, also identifiable without relying on hue.
const bottles=[
 'M20 19H36V25L44 29V33H48V48H44V53H39V57H17V53H12V48H8V33H12V29L20 25Z',
 'M21 19H35V28L48 45V51H45V56H11V51H8V45L21 28Z',
 'M20 19H36V24L47 28V43L41 51L28 59L15 51L9 43V28L20 24Z',
 'M21 19H35V25L42 28V34L47 39V48H42V53L34 57H22L14 53V48H9V39L14 34V28L21 25Z'
]
const sigils=[
 'M25 33H31V39H37V45H31V51H25V45H19V39H25Z',
 'M29 32L36 44L28 51L20 44Z',
 'M28 32L36 35V43L28 50L20 43V35ZM28 36V46L33 42V37Z',
 'M29 31L20 44H27L24 52L37 38H30L34 31Z'
]
export function bottle(i){
  const b=tonics[i],shape=bottles[i]
  return `<svg viewBox="0 0 56 64" aria-hidden="true">
    <g stroke="#0b1433" stroke-width="4" stroke-linejoin="round">
      <path d="M19 6H37L35 18H21Z" fill="#98513a"/>
      <path d="${shape}" fill="#5c7294"/>
    </g>
    <path d="${shape}" fill="#d0edff" stroke="#effaff" stroke-width="1"/>
    <path d="${shape}" fill="#38528a" transform="translate(4 4) scale(.86 .88)"/>
    <path d="${shape}" fill="${b.color}" transform="translate(4 14.4) scale(.86 .69)"/>
    <path d="M15 36L23 31H37L42 36L31 34H22Z" fill="${b.rim}"/>
    <path d="M17 14H39V20H17Z" stroke="#382440" fill="#ffb139" stroke-width="3"/>
    <path d="M18 14H37V17H18ZM20 7H35V9H20Z" fill="#fff0ad"/>
    <path d="M24 18L28 14L32 18L28 23Z" stroke="#7e4327" stroke-width="1.5" fill="${b.color}"/>
    <path d="${sigils[i]}" fill-rule="evenodd" fill="#fffde3" stroke="#642944" stroke-opacity=".36" stroke-width="1"/>
    <path d="M14 39V46M19 48V50M25 24V27" stroke="white" opacity=".85" stroke-width="3"/>
    <path d="M41 10L43 15L48 17L43 19L41 24L39 19L34 17L39 15Z" fill="#fffcd0"/>
  </svg>`
}

export class TonicBar{
  constructor(get,send){
    this.get=get;this.send=send
    this.quick=$('#quick')
    this.wheel=$('#tonicWheel')
    this.slots=tonics.map((t,i)=>{
      const button=document.createElement('button')
      button.dataset.flask=i
      button.style.setProperty('--flask',t.color)
      button.innerHTML=bottle(i)+'<b>'+t.short+'</b><small></small>'
      button.onclick=()=>this.pick(i)
      $('#flaskShelf').append(button)
      const part=document.createElement('div')
      part.style.setProperty('--flask',t.color)
      part.innerHTML=bottle(i)+'<span></span>'
      this.wheel.append(part)
      return {button,part}
    })
    this.index=0;this.last=-1;this.first=0
    this.quick.onpointerdown=e=>{
      if(e.button!==0)return
      e.preventDefault()
      this.quick.setPointerCapture(e.pointerId)
      this.begin(e.clientX,e.clientY)
    }
    this.quick.onpointermove=e=>{
      if(this.held&&this.quick.hasPointerCapture(e.pointerId))this.aim(e.clientX-this.downX,e.clientY-this.downY)
    }
    this.quick.onpointerup=e=>{if(this.quick.hasPointerCapture(e.pointerId))this.release()}
    this.quick.onpointercancel=this.quick.onlostpointercapture=()=>this.cancel()
    this.quick.onclick=e=>{if(!e.detail&&!this.held&&e.pointerType===undefined)this.send('drink',this.get().run.satchel.chosen)}
    $('#flaskBrew').onclick=()=>this.send('brew',this.index)
    $('#flaskChoose').onclick=()=>this.send('quick',this.index)
    $('#flaskDrink').onclick=()=>this.send('drink',this.index)
    addEventListener('blur',()=>this.cancel())
    addEventListener('mousemove',e=>{
      if(!this.open||!document.pointerLockElement)return
      this.aim(this.x+e.movementX,this.y+e.movementY)
    },true)
    addEventListener('wheel',e=>{
      if(!this.open||e.ctrlKey)return
      e.preventDefault();e.stopPropagation()
      this.choose(this.focus+Math.sign(e.deltaY))
    },{passive:false,capture:true})
  }
  begin(x=0,y=0,timed=true){
    const {player}=this.get()
    if(!player.active||this.held)return
    this.x=this.y=0;this.downX=x;this.downY=y
    this.held=true
    if(timed)this.timer=setTimeout(()=>this.expand(),215)
  }
  expand(){
    const {player,run}=this.get()
    if(!player.active||!this.held)return this.cancel()
    player.radial=this.open=true;player.hold=null
    this.wheel.hidden=false
    this.choose(run.satchel.chosen)
  }
  aim(dx,dy){
    if(!this.open||!Number.isFinite(dx+dy))return
    const len=Math.hypot(dx,dy),factor=len>56?56/len:1
    this.x=dx*factor;this.y=dy*factor
    if(len>17)this.choose(Math.round(Math.atan2(dx,-dy)*2/Math.PI))
  }
  choose(i){
    this.focus=(i+4)%4
    const v=tonics[this.focus]
    this.wheel.style.setProperty('--angle',(this.focus*90)+'deg')
    this.wheel.style.setProperty('--flask',v.color)
    this.slots.forEach(({part},n)=>part.classList.toggle('current',n===this.focus))
    text($('#wheelName'),v.short)
    text($('#wheelEffect'),v.effect)
  }
  key(key){
    if(!this.held)return false
    if(key==='Escape'){this.cancel();return true}
    const i=arrows.indexOf(key)
    if(i<0&&!/^Digit[1-4]$/.test(key))return false
    if(!this.open)this.expand()
    this.choose(i<0?+key.at(-1)-1:i)
    return true
  }
  release(){
    if(!this.held)return
    const {run}=this.get(),i=this.open?this.focus:run.satchel.chosen
    const op=this.open?'quick':'drink'
    this.cancel()
    this.send(op,i)
  }
  cancel(){
    clearTimeout(this.timer)
    this.get().player.radial=this.held=this.open=false
    this.wheel.hidden=true
  }
  pick(i){
    this.index=i
    const t=tonics[i]
    $('#flaskArt').innerHTML=bottle(i)
    $('#alchemy').style.setProperty('--flask',t.color)
    text($('#flaskName'),t.name)
    text($('#flaskTip'),t.effect)
    this.slots.forEach(({button},n)=>button.setAttribute('aria-pressed',n===i))
    this.update(true)
  }
  update(panel=false){
    const {run}=this.get(),bag=run.satchel,index=bag.chosen
    const count=i=>run.mortal?String(bag.stock[i]):'∞'
    if(this.last!==index){
      this.last=index
      this.quick.querySelector('span').innerHTML=bottle(index)
      this.quick.style.setProperty('--flask',tonics[index].color)
      this.quick.setAttribute('aria-label',tonics[index].name+'　長押しで変更')
    }
    text($('#flaskCount'),count(index))
    const timer=Math.ceil(bag.cool*10)
    if(this.timerLabel!==timer){
      this.timerLabel=timer
      this.quick.style.setProperty('--wait',timer*10/drinkTime+'%')
      text($('#flaskTimer'),timer?(timer/10).toFixed(1):'')
      this.quick.classList.toggle('waiting',timer>0)
    }
    this.quick.classList.toggle('empty',!!run.mortal&&!bag.stock[index])
    for(const [key,t,title] of [['tonicGuard',bag.ward,'守'],['tonicMight',bag.flare,'攻']]){
      const el=$('#'+key)
      el.hidden=t<=0
      if(t>0)text(el,title+' '+Math.ceil(t)+'s')
    }
    if(!panel&&!this.open)return
    for(const [i,{button,part}] of this.slots.entries()){
      text(part.querySelector('span'),count(i))
      if(panel){
        text(button.querySelector('small'),run.mortal?'× '+count(i):'∞')
        button.classList.toggle('belt',index===i)
      }
    }
    if(!panel)return
    const i=this.index,t=tonics[i],warn=bag.reason(run,i)
    text($('#dewTotal'),run.mortal?'星露　'+bag.dew:'所持数　∞')
    text($('#flaskRule'),run.mortal?'鉱脈の採取や敵の討伐で星露を獲得できます。'+(run.survival?'葉の採集でも手に入ります。':''):'クリエイティブでは何度でも使えます。')
    text($('#flaskChoose'),index===i?'クイック枠に装備中':'クイック枠に装備')
    text($('#flaskBrew'),bag.stock[i]>=9?'所持数上限':'調合　星露 × '+t.cost)
    text($('#flaskDrink'),warn||'今すぐ使う')
    $('#flaskBrew').hidden=!run.mortal
    $('#flaskBrew').disabled=bag.dew<t.cost||bag.stock[i]>=9
    $('#flaskDrink').disabled=!!warn
    $('#flaskChoose').disabled=index===i
  }
}
