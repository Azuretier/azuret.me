import {Diorama} from './diorama.js'
import {jobs,relics} from './catalog.js'
import {svg} from './icons.js'

const $=s=>document.querySelector(s)
const all=s=>[...document.querySelectorAll(s)]
const pages={settings:'SYSTEM',journey:'WORLD',items:'ARMORY',alchemy:'ALCHEMY',blocks:'BUILD',online:'PARTY',keys:'CONTROLS'}

function mark(){
  const letters='M39 96 78 13H112L142 96H110L105 80H76L69 96ZM85 57H99L94 34ZM154 13H230L226 34H180L178 45H218L215 63H175L173 75H220L216 96H139ZM241 13H300L319 27 314 53 298 65 315 96H281L268 70H258L254 96H225ZM264 33 261 50H280L287 45 289 37 284 33ZM337 13H367L352 96H321ZM384 13H467L463 34H408L405 39 409 44 448 48 458 58 454 83 439 96H361L365 75H420L425 68 422 65 383 61 372 50 376 23Z'
  return `<svg viewBox="0 0 518 159" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="logoFace" x2="0" y2="1">
        <stop stop-color="#ffffff"/><stop offset=".46" stop-color="#fff6d7"/>
        <stop offset=".48" stop-color="#ffe592"/><stop offset=".94" stop-color="#ffac28"/><stop offset="1" stop-color="#fff8b5"/>
      </linearGradient>
      <linearGradient id="logoWind"><stop stop-color="#16b7e9"/><stop offset=".62" stop-color="#abffff"/><stop offset="1" stop-color="#26d9ea"/></linearGradient>
      <path id="face" fill-rule="evenodd" d="${letters}"/>
    </defs>
    <g stroke-linejoin="round" transform="translate(0 6) rotate(-3 258 52)">
      <path fill="#092446" d="m16 94 67-20 403-25-25 44-218 35-209-4 36-15Z"/>
      <path fill="url(#logoWind)" d="m4 107 132-22 288-18 86-27-36 45-131 21-274 11 84-13Z"/>
      <path fill="#0d5d97" d="m48 105 422-30-64 20-268 20Z"/>
      <use href="#face" y="6" fill="#082245" stroke="#082245" stroke-width="13"/>
      <use href="#face" y="4" fill="#d55324" stroke="#0e2346" stroke-width="10"/>
      <use href="#face" y="4" stroke="#f46527" stroke-width="4" fill="#cd3919"/>
      <use href="#face" stroke="#fffbd6" stroke-width="3" fill="url(#logoFace)"/>
      <path fill="#a0fff4" stroke="#0d2851" stroke-width="4" d="m469 1 6 20 20 7-20 7-6 21-7-21-19-7 19-7Z"/>
      <path fill="white" d="m469 10 3 15 13 3-13 3-3 15-4-15-13-3 13-3Z"/>
      <path fill="#fff" d="m155 0 3 12 15 3-15 3-3 14-4-14-13-3 13-3Z"/>
    </g>
    <path d="M90 121 157 119H376L427 121 393 139H119Z" fill="#30dbe7"/>
    <path d="M106 124H407L378 139H126Z" fill="#fff3c5"/>
    <path d="M126 114H400L376 147H141Z" fill="#0a2144" stroke="#0a2144" stroke-linejoin="round" stroke-width="5"/>
    <path d="M140 119H385M158 145H368" stroke="#359cbb" stroke-width="2"/>
    <path d="m154 124 7 7-7 7-7-7Zm209 0 7 7-7 7-7-7Z" fill="#ffdc61"/>
    <text x="262" y="140" text-anchor="middle" font-size="22" font-weight="900" letter-spacing="6" fill="#fff5ce">星環の遺跡</text>
  </svg>`
}

export function ask(title,details,action){
  const dialog=$('#choice')
  if(dialog.open)return Promise.resolve(false)
  $('#choiceTitle').textContent=title
  $('#choiceInfo').textContent=details
  $('#choiceNo').hidden=!action
  $('#choiceYes').textContent=action||'閉じる'
  return new Promise(resolve=>{
    dialog.returnValue=''
    dialog.onclose=()=>resolve(dialog.returnValue==='ok')
    $('#choiceNo').onclick=()=>dialog.close('cancel')
    $('#choiceYes').onclick=()=>dialog.close('ok')
    dialog.showModal()
    $(action?'#choiceNo':'#choiceYes').focus()
  })
}

// Gamepad and keyboard navigation share a spatial focus graph. It is
// recomputed only on a navigation event, so responsive and dynamic entries work.
export function moveFocus(root,direction){
  const items=[...root.querySelectorAll('button,input,summary,a[href],textarea,[tabindex="0"]')].filter(b=>!b.disabled&&b.offsetWidth&&!b.closest('[inert]'))
  if(!items.length)return
  const current=document.activeElement
  if(!items.includes(current))return (root.querySelector('.active:not([disabled])')||items[0]).focus()
  const box=current.getBoundingClientRect(),x=box.left+box.width/2,y=box.top+box.height/2
  const horizontal=direction==='ArrowLeft'||direction==='ArrowRight'
  const sign=direction==='ArrowRight'||direction==='ArrowDown'?1:-1
  let choice,best=Infinity
  for(const target of items){
    const b=target.getBoundingClientRect()
    const dx=b.left+b.width/2-x,dy=b.top+b.height/2-y
    const f=(horizontal?dx:dy)*sign
    if(f<4)continue
    const cross=Math.abs(horizontal?dy:dx)
    const band=horizontal?Math.max(0,box.top-b.bottom,b.top-box.bottom):Math.max(0,box.left-b.right,b.left-box.right)
    const score=f+.54*cross+3.8*band+cross*cross*.13/Math.max(f,50)
    if(score<best){best=score;choice=target}
  }
  if(choice){
    choice.focus({preventScroll:true})
    choice.scrollIntoView({block:'nearest',inline:'nearest'})
  }
}
function bindHints(){
  const node=$('#controlHint')
  let current,timer
  function hide(){
    clearTimeout(timer)
    current=null;node.hidden=true
  }
  document.addEventListener('pointerover',e=>{
    if(e.pointerType!=='mouse'||document.pointerLockElement)return
    const button=e.target.closest?.('[data-tip]')
    if(!button||button===current||button.closest('dialog,#titleSlots'))return
    hide()
    current=button
    timer=setTimeout(()=>{
      if(!button.matches(':hover')||!button.offsetWidth||document.pointerLockElement)return hide()
      const rect=button.getBoundingClientRect()
      node.textContent=button.dataset.tip
      node.hidden=false
      const w=node.offsetWidth,h=node.offsetHeight
      node.style.left=Math.round(Math.max(10,Math.min(innerWidth-w-10,rect.left+(rect.width-w)/2)))+'px'
      node.style.top=Math.round(rect.top>h+18?rect.top-h-9:Math.min(innerHeight-h-10,rect.bottom+9))+'px'
    },345)
  })
  document.addEventListener('pointerout',e=>{
    if(current&&!current.contains(e.relatedTarget))hide()
  })
  for(const name of ['scroll','pointerdown','keydown','pointerlockchange'])document.addEventListener(name,hide,true)
  for(const name of ['blur','resize'])addEventListener(name,hide)
}

export class FrontEnd{
  constructor(view,get,controls){
    this.view=view;this.get=get;this.controls=controls
    this.active=false
    this.slot=-1
    bindHints()
    this.more=()=>{
      const page=$('#panel [data-page]:not([hidden])')
      $('#panel').classList.toggle('more',!!page&&page.scrollTop+page.clientHeight<page.scrollHeight-9)
    }
    $('#panel').addEventListener('scroll',this.more,true)
    addEventListener('resize',()=>{if(get().menuPage)this.more()})
    $('#panel').addEventListener('click',()=>requestAnimationFrame(this.more))
    this.heading=$('#logotype')
    this.heading.innerHTML=mark()
    this.world=Object.create(get().player)
    Object.assign(this.world,{camera:0,active:false,motion:null,kick:0,equipment:-1})
    $('#titleArmory').onclick=()=>controls.menu('items')
    $('#titleHelp').onclick=()=>controls.menu('keys')
    $('#toTitle').onclick=controls.closeMenu
    $('#tryLook').onclick=()=>{
      const {armory,run,fitting}=this.get()
      const id=run.kit.slots[this.slot]
      controls.menu('items')
      armory.inspect(id)
      fitting.open()
    }
    $('#previousLook').onclick=()=>this.look(this.slot-1)
    $('#nextLook').onclick=()=>this.look(this.slot+1)
    $('#journey').insertAdjacentHTML('beforeend','<strong>ワールド選択</strong>')
    $('#online').insertAdjacentHTML('beforeend','<strong>マルチプレイ</strong>')
    const served=location.protocol==='https:'||location.protocol==='http:'
    $('#siteHome').hidden=!served
    $('#saveOffline').hidden=!served
    $('#titleScreen').onpointermove=e=>{
      if(e.pointerType==='touch')return
      this.mouse=(e.clientX/innerWidth-.5)*.07
    }
    this.mouse=0;this.pan=0
    const onFocus=e=>{
      const b=e.target.closest('button')
      if(!b||b.disabled)return
      if(this.active&&b.closest('.startDeck')){
        const cur=$('.startDeck .cursor')
        if(cur!==b){cur?.classList.remove('cursor');b.classList.add('cursor')}
      }
      if(b!==this.over&&b.closest('#panel,#titleScreen,#fitting,#choice')){
        controls.sound.effect('ui')
        this.over=b
      }
    }
    document.addEventListener('focusin',onFocus)
    document.addEventListener('pointerover',onFocus)
    document.addEventListener('click',e=>{
      if(e.target.closest('button')?.closest('#panel,#titleScreen,#fitting,#choice'))controls.sound.effect('press')
    },true)
  }
  look(job){
    this.slot=(job+6)%6
    const {run}=this.get(),j=jobs[this.slot]
    $('#tryLook small').textContent=j.en
    $('#tryLook strong').textContent=j.name
    $('#tryLook span').textContent=relics[run.kit.slots[this.slot]].name
    $('#titleClass').style.setProperty('--tone','#'+j.glint.toString(16).padStart(6,'0'))
  }
  home(on){
    const {run,started,savedGame,party}=this.get()
    if(this.active!==on){
      this.active=on
      document.body.classList.toggle('title',on)
      const paths=on?$('#titleSlots'):$('#paths')
      for(const id of ['#journey','#online']){
        $(id).classList.toggle('route',on)
        paths.append($(id))
      }
    }
    if(!on){this.release();return}
    const has=started||savedGame
    $('#startText').textContent=party?.live?'合流する':has?'つづきから':'ゲームスタート'
    $('#saveTitle').textContent=['クリエイティブ','サバイバル','アドベンチャー'][run.mode]
    $('#expedition').hidden=!!party?.live||run.adventure
    $('.startDeck .cursor')?.classList.remove('cursor')
    $('#start').classList.add('cursor')
    this.look(run.role)
  }
  meta(){
    const {run}=this.get()
    $('#menuMeta b').textContent='Lv. '+run.level+'　'+jobs[run.role].name
    $('#menuMeta span').textContent=relics[run.relic].name
  }
  tab(page){
    const node=$('[data-tab="'+page+'"]')
    $('#pageSigil').innerHTML=svg(node.querySelector('i').dataset.icon)
    $('#pageEnglish').textContent=pages[page]
    this.meta()
    $('#panel').dataset.section=page
    $('[data-page="'+page+'"]').scrollTop=0
    this.more()
    all('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b===node)))
    if(document.body.matches('.navigating,.padControl'))node.focus({preventScroll:true})
  }
  key(e){
    const {menuPage,player}=this.get()
    if(player.active||e.altKey||e.ctrlKey||e.metaKey||(!menuPage&&!this.active))return false
    if(e.target.closest?.('input,textarea,select'))return false
    if(menuPage&&(e.code==='BracketLeft'||e.code==='BracketRight')){
      const tabs=all('[data-tab]').filter(b=>b.offsetWidth)
      const i=tabs.indexOf($('.active[data-tab]'))
      tabs[(i+tabs.length+(e.code==='BracketRight'?1:-1))%tabs.length].click()
    }else if(e.code.startsWith('Arrow')){
      document.body.classList.add('navigating')
      if(this.active){
        if(e.code==='ArrowLeft'||e.code==='ArrowRight')this.look(this.slot+(e.code==='ArrowLeft'?-1:1))
        else{
          const rows=all('.startDeck button').filter(b=>b.offsetWidth)
          const i=rows.indexOf($('.startDeck .cursor'))
          rows[(i+rows.length+(e.code==='ArrowDown'?1:-1))%rows.length].focus({preventScroll:true})
        }
      }else moveFocus($('#panel'),e.code)
    }else if(this.active&&e.code==='Enter'&&!e.target.closest?.('button,a')){
      $('.startDeck .cursor')?.click()
    }else return false
    e.preventDefault()
    return true
  }
  release(){
    if(!this.cast)return
    this.cast.dispose();this.cast=null
  }
  render(player,dt,time){
    if(player.active&&this.active)this.home(false)
    const {run,party,cfg}=this.get()
    if(!this.active||party?.live)return this.view.draw(player,dt,time)
    this.cast??=new Diorama(this.view)
    const w=this.world
    this.pan+=(this.mouse-this.pan)*(1-Math.exp(-dt*4))
    const auto=cfg.impact?Math.sin(.23*time)*.031+this.pan:0
    w.y=player.y+1.42
    w.yaw=player.yaw+.07+auto
    w.pitch=run.rift?.08:-.16
    const id=run.kit.slots[this.slot]
    this.view.draw(w,dt,time,r=>this.cast.draw(r,dt,time,id,run.won,!cfg.impact))
  }
}
