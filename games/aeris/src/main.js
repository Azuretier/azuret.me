import {World} from './mesh.js'
import {Player} from './player.js'
import {Sound} from './sound.js'
import {Renderer} from './renderer.js'
import {makeTiles,icon,names,initialSlots} from './tiles.js'
import {svg} from './icons.js'
import {Journey,validSave,SAVE_VERSION} from './journey.js'
import {catalog} from './catalog.js'
import {planEdit,intersectsChanges,canMerge} from './shapes.js'
import {BLOCK_COUNT,validBlock,blockId,recipes} from './blocks.js'
import {Controller} from './controller.js'
import {ask,moveFocus,mark} from './screens.js'
import {Party} from './party.js'

const $=s=>document.querySelector(s)
const all=s=>document.querySelectorAll(s)
const body=document.body, canvas=$('#game')
const storageKey='aeris:amber-cove:1'
let toastTimer
function toast(msg,duration=2050){
  clearTimeout(toastTimer)
  $('#toast').textContent=msg
  $('#toast').classList.add('show')
  toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),duration)
}
function button(name,fn){$(name).addEventListener('click',fn)}
function boot(){
  const mobile=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&innerWidth<=960
  body.classList.toggle('mobile',mobile)
  all('[data-icon]').forEach(el=>el.innerHTML=svg(el.dataset.icon))

  let previous={},saves=true,saveTimer,dirty=false,legacy
  try{
    const raw=localStorage.getItem(storageKey)
    previous=JSON.parse(raw||'{}')||{}
    if(raw&&previous.version!==SAVE_VERSION)legacy=raw
  }catch{saves=false}
  const cfg={
    camera:[1,2].includes(previous.camera)?previous.camera:0,
    sound:previous.sound!==false,
    music:previous.music!==false,
    stats:previous.stats===true,
    impact:previous.impact??!matchMedia('(prefers-reduced-motion: reduce)').matches,
    sensitivity:typeof previous.sensitivity==='number'?Math.max(.2,Math.min(2.5,previous.sensitivity)):1,
    quality:['low','auto','high'].includes(previous.quality)?previous.quality:'auto',
    preset:[0,1,2].includes(previous.preset)?previous.preset:0,
    slots:Array.isArray(previous.slots)&&previous.slots.length===8&&previous.slots.every(validBlock)?previous.slots:[...initialSlots],
    selected:Number.isInteger(previous.selected)&&previous.selected>=0&&previous.selected<8?previous.selected:0
  }
  let savedGame=!!previous.version||Array.isArray(previous.edits)
  let run=new Journey(previous),party=null
  let world=new World(run.maps[run.index],run.harbors[run.mode])
  previous=null
  const {tiles,tex}=makeTiles()
  const sound=new Sound()
  sound.setEnabled(cfg.sound)
  const view=new Renderer(canvas,world,tex,cfg)
  const player=new Player({world,canvas,onAction:edit,onPick:pick,onPause:()=>menu('settings',true),onSelect:select,onFlight:flight})
  player.canMerge=hit=>canMerge(hit,cfg.slots[cfg.selected])
  player.sensitivity=cfg.sensitivity
  player.portrait=innerWidth<innerHeight*.8
  let fallen=false,statusTime=0
  player.onNoFlight=()=>toast('飛行はクリエイティブで使えます')
  player.onFace=()=>camera(1)
  let started=false,menuPage=null,lockTimer,wasActive=false,lost=false
  function write(){
    clearTimeout(saveTimer)
    if(!dirty||party?.guest)return
    try{
      // Never destroy the last legacy save during the first conversion.
      if(legacy){
        const backup=storageKey+':legacy'
        if(!localStorage.getItem(backup))localStorage.setItem(backup,legacy)
        legacy=null
      }
      localStorage.setItem(storageKey,JSON.stringify({...cfg,...run.serialize(world)}))
      dirty=false;saves=true;savedGame=true
    }catch{
      saves=false
      if(player.active)toast('ブラウザに保存できませんでした')
    }
    saveLabel()
  }
  function saveLabel(){
    $('#saved').textContent=party?.guest?'参加中はローカル保存を休止':saves?'このブラウザに自動保存':'自動保存を利用できません'
  }
  function save(){if(party?.guest)return;dirty=true;clearTimeout(saveTimer);saveTimer=setTimeout(write,300)}
  button('#backup',()=>{
    if(party?.guest)return
    const payload={format:storageKey,...run.serialize(world)}
    const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'}))
    const link=document.createElement('a')
    link.download='AERIS-'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.json'
    link.href=url
    link.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
  })
  button('#loadSave',()=>$('#readSave').click())
  $('#readSave').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file)return
    try{
      if(file.size>8*1024*1024)throw Error()
      const data=JSON.parse(await file.text())
      if(!validSave(data,storageKey))throw Error()
      if(party?.lobby.state!=='idle'||!menuPage)return
      if(!await ask('セーブを読み込みますか？','両モードの建築と持ち物を置き換えます。今の記録を残すには、先に「書き出す」で保存してください。','置き換える')||!menuPage||party?.lobby.state!=='idle')return
      const next=new Journey(data)
      changeWorld(next.survival,next)
      closeMenu()
      toast(saves?'ワールドを読み込みました':'読み込み完了　自動保存は利用できません')
    }catch{await ask('読み込めませんでした','AERIS から書き出した 8 MB 以下の JSON ファイルを選んでください。')}
  }
  addEventListener('pagehide',write)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)write()})
  function edit(kind,x,y,z,id,hit){
    if(party?.paused)return false
    const item=kind==='place'?cfg.slots[cfg.selected]:0
    const upper=kind==='place'&&(hit.ny<0||hit.ny===0&&hit.fy>.5)
    if(party?.guest){
      party.edit(x,y,z,item,kind,upper)
      return party.canBuild
    }
    const plan=planEdit(world,kind,x,y,z,item,player.yaw,upper)
    if(!plan)return false
    const {changes,spend,drop,count}=plan
    if(intersectsChanges(world,changes,player))return false
    if(party?.takenChanges(world,changes)){toast('仲間がいる場所は変更できません');return false}
    if(run.survival&&kind!=='use'){
      if(spend&&!run.spend(spend)){toast(names[spend]+' が足りません');return false}
      if(drop){
        let fruit=false
        for(let i=0;i<count;i++)if(run.harvest(drop)==='fruit')fruit=true
        if(fruit)toast('リンゴ ＋1')
        else if(!cfg.slots.includes(drop))toast(names[drop]+' ＋'+count+'　'+(mobile?'ブロック一覧で選択':'E で選択'))
      }
      updateBar()
    }
    for(const change of changes){
      world.edit(...change)
      party?.block(...change)
    }
    view.invalidate()
    if(drop)view.burst(x,y,z,drop)
    sound.effect(kind==='use'?'place':kind,item||blockId(id))
    save()
  }
  function flight(enabled){
    $('#flight').hidden=!enabled
    $('[data-action=fly]').classList.toggle('on',enabled)
    toast(enabled?(controller.mode?'飛行中　 A で上昇　 LB で下降':mobile?'飛行中':'飛行中　 Space で上昇　 Q で下降'):'歩行モード')
    sound.effect('fly')
  }
  function select(index,delta=0){
    cfg.selected=index??(cfg.selected+delta+cfg.slots.length)%cfg.slots.length
    updateBar()
    sound.effect('select')
    save()
  }
  function pick(id){
    let slot=cfg.slots.indexOf(id)
    if(slot===-1){slot=cfg.selected;cfg.slots[slot]=id}
    select(slot)
  }
  function updateBar(){
    all('#bar button').forEach((el,i)=>{
      const id=cfg.slots[i]
      if(+el.dataset.tile!==id){
        el.dataset.tile=id
        el.dataset.tip=names[id]
        el.setAttribute('aria-label',names[id])
        el.innerHTML='<span class="digit">'+(i+1)+'</span>'
        el.append(icon(tiles,id),document.createElement('em'))
      }
      el.querySelector('em').textContent=run.survival?run.inventory[id]:''
      el.classList.toggle('empty',run.survival&&!run.inventory[id])
      el.classList.toggle('selected',i===cfg.selected)
      el.setAttribute('aria-pressed',i===cfg.selected)
    })
    $('#slotNo').textContent=cfg.selected+1
    $('#selected').textContent=names[cfg.slots[cfg.selected]]
    $('#openCraft').hidden=!run.survival
    $('#blockTotal').hidden=run.survival
    all('#palette button').forEach(el=>{
      const id=+el.dataset.tile,selected=id===cfg.slots[cfg.selected],slot=selected?cfg.selected:cfg.slots.indexOf(id)
      el.classList.toggle('active',selected)
      el.setAttribute('aria-pressed',selected)
      el.querySelector('i').textContent=slot<0?'':slot+1
      el.querySelector('em').textContent=run.survival?run.inventory[id]:''
    })
  }
  cfg.slots.forEach((id,i)=>{
    const el=document.createElement('button')
    el.onclick=()=>select(i)
    $('#bar').append(el)
  })
  $('#blockTotal').textContent=BLOCK_COUNT+'種類'
  const openPalette=catalog('block','palette',Array.from({length:BLOCK_COUNT},(_,i)=>i+1),id=>{
    const name=names[id],el=document.createElement('button')
    el.dataset.tile=id
    el.setAttribute('aria-label',name)
    const label=document.createElement('span')
    label.textContent=name
    const digit=document.createElement('i')
    digit.setAttribute('aria-hidden','true')
    el.append(digit,icon(tiles,id),label,document.createElement('em'))
    el.onclick=()=>{
      const found=cfg.slots.indexOf(id)
      if(found!==-1)cfg.slots[found]=cfg.slots[cfg.selected]
      cfg.slots[cfg.selected]=id
      select(cfg.selected)
      if(wasActive)play()
      else closeMenu()
    }
    return el
  },updateBar)
  const controller=new Controller(()=>({player,menuPage,run,fallen}),{menu,play,back,select,camera,eat})
  button('#online',()=>menu('online'))
  function camera(index){
    cfg.camera=player.camera=index
    updateSettings()
    save()
    if(player.active)toast(['一人称','三人称　背面','三人称　正面'][index])
  }
  function enterWorld(){
    view.setPreset(cfg.preset)
    run.resetHazards()
    player.camera=cfg.camera
    player.survival=run.mortal
    statusTime=0
    body.classList.toggle('survival',run.survival)
    $('#modeName').textContent=run.survival?'サバイバル':'クリエイティブ'
    $('#supply').hidden=$('[data-action=eat]').hidden=!run.survival
    $('[data-action=fly]').hidden=run.survival
    updateBar()
    updateSettings()
    vitals()
  }
  function changeWorld(survival,next=run,keepDisk=false){
    if(next===run)run.capture(world)
    next.survival=survival
    const fresh=new World(next.maps[next.index],next.harbors[next.mode])
    view.replaceWorld(fresh)
    run=next
    world=player.world=fresh
    player.reset()
    enterWorld()
    if(!party?.guest&&!keepDisk){dirty=true;write();party?.change()}
    if(menuPage==='journey')openRecipes(cfg.slots[cfg.selected])
  }
  function eat(){
    if(party?.guest){party.input('eat');return}
    if(!run.survival)return
    if(!run.eat())return toast(run.rations?'満腹です':'木の葉を採集してリンゴを探そう')
    sound.effect('eat')
    if(menuPage)$('#crafted').textContent='リンゴを食べました'
    toast('リンゴ　残り '+run.rations+' 個')
    save();journeyPanel();vitals()
  }
  function journeyPanel(){
    const bag=run.inventory
    for(const el of all('[data-mode]')){
      const selected=(el.dataset.mode==='survival')===run.survival
      el.classList.toggle('active',selected)
      el.setAttribute('aria-pressed',selected)
      el.disabled=!!party?.guest
    }
    $('#modeInfo').textContent=party?.guest?'モードはホストが変更します。':'モードごとに別のワールドを保存します。'
    $('#recipes').hidden=!run.survival
    if(!run.survival)return
    $('#eat').disabled=!run.rations||run.food>=99
    $('#eat small').textContent='残り '+run.rations+' 個　満腹度 ＋40'
    for(const el of all('[data-recipe]')){
      const key=el.dataset.recipe,{id,count,cost}=recipes.get(key)
      el.disabled=!run.canCraft(key)
      el.querySelector('small').textContent=bag[id]+count>999?'持ち物がいっぱいです':
        cost.map(([input,n])=>names[input]+' '+bag[input]+'/'+n).join('　')
    }
  }
  const show=(node,text)=>{if(node.textContent!==text)node.textContent=text}
  function vitals(){
    $('#injury').style.opacity=cfg.impact?run.flash*2:0
    if(!run.survival)return
    for(const [id,n,max] of [['health',run.hp,100],['food',run.food,100],['air',run.air,12]]){
      const el=$('#'+id),value=String(Math.ceil(n))
      if(el.getAttribute('aria-valuenow')!==value){
        el.setAttribute('aria-valuenow',value)
        el.style.setProperty('--fill',Math.ceil(n/max*100)+'%')
        show(el.lastElementChild,value)
      }
    }
    $('#air').hidden=run.air>=12
  }
  function survive(dt){
    if(!run.survival||party.guest)return
    statusTime+=dt
    const hp=run.hp
    run.update(player,dt)
    if(hp>run.hp){sound.effect('hurt');save()}
    dirty=true
    if(statusTime>=8){statusTime%=8;write()}
    if(run.hp>0)return
    run.revive()
    player.reset()
    save()
    if(party.host&&party.live){
      run.immune=2
      toast('出発地点で復活しました')
      return
    }
    fallen=true
    player.stop()
    body.classList.remove('playing','cinematic')
    view.hideTarget=false
    $('#hud').inert=true
    $('#fallen').hidden=false
    $('#cause').textContent=run.reason
    $('#respawn').focus({preventScroll:true})
    sound.pause(true)
  }
  button('#view',()=>camera((cfg.camera+1)%3))
  button('#journey',()=>menu('journey'))
  button('#eat',eat)
  button('#respawn',()=>{
    fallen=false;$('#fallen').hidden=true
    play()
  })
  all('[data-mode]').forEach(el=>el.onclick=()=>{
    if(party?.guest)return
    const survival=el.dataset.mode==='survival'
    if(survival===run.survival)return
    changeWorld(survival)
    $('#crafted').textContent=''
  })
  all('[data-cam]').forEach(el=>el.onclick=()=>camera(+el.dataset.cam))
  button('#openCraft',()=>{
    menu('journey',wasActive)
    const match=craftKeys.get(cfg.slots[cfg.selected])
    const entry=match?$('[data-recipe="'+match+'"]'):$('.craftHead')
    entry.scrollIntoView({block:'start'})
    if(match&&!entry.disabled)entry.focus({preventScroll:true})
  })
  const craftKeys=new Map([...recipes].map(([key,{id}])=>[id,key]))
  const openRecipes=catalog('craft','craftList',[...craftKeys.keys()],id=>{
    const key=craftKeys.get(id),{count}=recipes.get(key)
    const el=document.createElement('button')
    el.dataset.recipe=key
    const label=document.createElement('span')
    label.textContent=names[id]+' × '+count
    el.append(icon(tiles,id),label,document.createElement('small'))
    el.onclick=()=>{
      if(party?.guest){party.input(key);return}
      if(!run.recipe(key))return
      const message=names[id]+' × '+count+' を作りました'
      $('#crafted').textContent=message
      toast(message,1300)
      updateBar();journeyPanel();save()
    }
    return el
  },journeyPanel)
  function updateSettings(){
    $('#lightModes').parentElement.hidden=!!party?.guest
    all('[data-cam]').forEach(el=>el.classList.toggle('active',+el.dataset.cam===cfg.camera))
    $('#view').classList.toggle('on',!!cfg.camera)
    body.classList.toggle('front',cfg.camera===2)
    $('#audio').innerHTML=svg(cfg.sound?'sound':'muted')
    $('#audio').setAttribute('aria-pressed',cfg.sound)
    $('#audioToggle').setAttribute('aria-checked',cfg.sound)
    $('#musicToggle').setAttribute('aria-checked',cfg.music)
    sound.music=cfg.music
    $('#statsToggle').setAttribute('aria-checked',cfg.stats)
    $('#impactToggle').setAttribute('aria-checked',cfg.impact)
    view.steady=!cfg.impact
    $('#perf').hidden=!cfg.stats
    all('#quality button').forEach(el=>el.classList.toggle('active',el.dataset.value===cfg.quality))
    all('#lightModes button').forEach(el=>el.classList.toggle('active',+el.dataset.value===cfg.preset))
    $('#sens').value=cfg.sensitivity
    $('#sensLabel').textContent=cfg.sensitivity.toFixed(1)
    $('#sens').style.setProperty('--level',((cfg.sensitivity-.2)/2.3*100)+'%')
    saveLabel()
  }
  function preset(i){
    if(party?.guest)return toast('時間帯はホストが変更します')
    cfg.preset=i
    view.setPreset(i)
    updateSettings()
    save()
  }
  function toggleSound(){
    cfg.sound=!cfg.sound
    sound.setEnabled(cfg.sound)
    if(cfg.sound&&player.active)sound.start()
    updateSettings()
    save()
  }
  document.addEventListener('pointerlockchange',()=>body.classList.toggle('locked',document.pointerLockElement===canvas))
  function play(){
    if(fallen||lost)return
    closeMenu()
    started=true;title(false)
    document.activeElement?.blur();$('#hud').inert=false
    body.classList.add('playing')
    player.start(!mobile&&!controller.mode)
    sound.start()
    clearTimeout(lockTimer)
    if(!mobile&&!controller.mode)lockTimer=setTimeout(()=>{if(player.active&&!player.locked)toast('ドラッグで見回す　 Esc で設定')},800)
  }
  function back(){if(wasActive)play();else closeMenu()}
  function closeMenu(){
    if($('#choice').open)$('#choice').close('cancel')
    $('#shade').hidden=true
    $('#hud').inert=false
    body.classList.remove('inMenu')
    menuPage=null
    title(!fallen&&!lost)
  }
  function title(active){
    $('#titleScreen').hidden=!active
    body.classList.toggle('atTitle',active)
    const paths=$('#paths')
    const parent=active?$('#titleSlots'):$('#toolbar')
    if(paths.parentNode!==parent)parent.prepend(paths)
    if(active){
      show($('#startText'),started||savedGame?'つづきから':'ゲームスタート')
      show($('#saveTitle'),$('#modeName').textContent)
      $('#start').focus({preventScroll:true})
    }
  }
  function menu(page,fromPlay=player.active){
    if(fallen||lost)return
    if(!menuPage){
      wasActive=fromPlay
      player.stop()
      sound.pause(true)
      write()
      title(false)
      body.classList.remove('cinematic','playing')
      view.hideTarget=false
      body.classList.add('inMenu')
      $('#shade').hidden=false
      $('#hud').inert=true
      $('#resume').textContent=started?'プレイを再開':'プレイする'
      $('#close').focus({preventScroll:true})
    }
    menuPage=page
    if(page==='blocks')openPalette(cfg.slots[cfg.selected])
    if(page==='journey'){$('#crafted').textContent='';openRecipes(cfg.slots[cfg.selected])}
    if(page==='online')party?.lobby.render()
    $('#panelTitle').textContent=({settings:started?'設定':'ゲーム設定',blocks:'ブロック一覧',keys:'操作方法',journey:'ワールド',online:'マルチプレイ'})[page]
    all('[data-page]').forEach(el=>el.hidden=el.dataset.page!==page)
    for(const el of all('[data-tab]')){
      el.classList.toggle('active',el.dataset.tab===page)
      el.setAttribute('aria-pressed',el.dataset.tab===page)
    }
    $('[data-page="'+page+'"]').scrollTop=0
    const focus=page==='blocks'?$('#palette .active'):$('[data-tab].active')
    focus.focus({preventScroll:true})
    if(page==='blocks')focus.scrollIntoView({block:'nearest'})
  }
  $('#logotype').innerHTML=mark()
  const served=/^https?:$/.test(location.protocol)
  $('#siteHome').hidden=$('#saveOffline').hidden=!served
  button('#titleHelp',()=>menu('keys'))
  button('#titleSettings',()=>menu('settings'))
  button('#toTitle',closeMenu)
  button('#audio',toggleSound)
  button('#audioToggle',toggleSound)
  button('#musicToggle',()=>{cfg.music=!cfg.music;updateSettings();save()})
  button('#impactToggle',()=>{cfg.impact=!cfg.impact;updateSettings();save()})
  button('#statsToggle',()=>{cfg.stats=!cfg.stats;updateSettings();save()})
  button('#gear',()=>menu('settings'))
  button('#help',()=>menu('keys'))
  button('#materials',()=>menu('blocks'))
  button('#blocksMobile',()=>menu('blocks'))
  button('#close',back)
  button('#shade',e=>{if(e.target===$('#shade'))back()})
  button('#start',play)
  button('#resume',play)
  button('#game',()=>{if(!player.active&&!menuPage)play()})
  button('#fullscreen',async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{toast('全画面表示を利用できません')}
  })
  if(!document.fullscreenEnabled)$('#fullscreen').hidden=true
  document.addEventListener('fullscreenchange',()=>{
    $('#fullscreen').innerHTML=svg(document.fullscreenElement?'compress':'expand')
    const label=document.fullscreenElement?'全画面表示を終了':'全画面表示'
    $('#fullscreen').dataset.tip=label
    $('#fullscreen').setAttribute('aria-label',label)
  })
  all('[data-tab]').forEach(el=>el.onclick=()=>menu(el.dataset.tab))
  all('#lightModes button').forEach(el=>el.onclick=()=>preset(+el.dataset.value))
  all('#quality button').forEach(el=>el.onclick=()=>{
    cfg.quality=el.dataset.value;view.setQuality(cfg.quality);updateSettings();save()
  })
  $('#sens').oninput=e=>{
    cfg.sensitivity=player.sensitivity=+e.target.value
    $('#sensLabel').textContent=cfg.sensitivity.toFixed(1)
    $('#sens').style.setProperty('--level',((cfg.sensitivity-.2)/2.3*100)+'%')
    save()
  }
  window.addEventListener('keydown',e=>{
    if($('#choice').open)return
    if(e.ctrlKey||e.altKey||e.metaKey||fallen||lost)return
    const k=e.code
    if(k==='Escape'){
      if(player.active||e.repeat)return
      e.stopImmediatePropagation()
      e.preventDefault()
      if(menuPage)back()
      else menu('settings')
      return
    }
    if(e.target.closest?.('input,textarea,select'))return
    if((k==='PageDown'||k==='PageUp')&&(menuPage==='blocks'||menuPage==='journey'&&run.survival)){
      e.preventDefault()
      const prefix=menuPage==='blocks'?'#block':'#craft'
      $(prefix+(k==='PageDown'?'Next':'Prev')).click()
      return
    }
    if(!player.active&&k.startsWith('Arrow')){
      moveFocus(menuPage?$('#panel'):$('#titleScreen'),k)
      e.preventDefault()
      return
    }
    if(e.repeat)return
    const page=({KeyP:'online',KeyH:'keys',KeyE:'blocks',KeyJ:'journey'})[k]
    if(page){
      if(menuPage===page)back()
      else menu(page)
      return
    }
    if(k==='KeyM')toggleSound()
    if(k==='KeyT')preset([2,0,1][cfg.preset])
    if(!menuPage){
      if(k==='KeyV')camera((cfg.camera+1)%3)
      if(k==='KeyB'&&player.active)eat()
      if(k==='F2'&&player.active){e.preventDefault();view.hideTarget=body.classList.toggle('cinematic')}
      if(k==='Enter'&&!player.active&&!e.target.closest('button,a'))play()
    }
  },true)
  initTouch(player,eat)
  enterWorld()
  let prior
  const refresh=()=>{
    updateBar();updateSettings();vitals()
    if(menuPage==='journey')journeyPanel()
  }
  party=new Party({
    get:()=>({run,world,cfg,player,sound,view}),toast,menu,update:refresh,
    stash(){
      write()
      run.capture(world)
      let disk=null
      try{disk=localStorage.getItem(storageKey)}catch{}
      prior={run,cfg:{...cfg,slots:cfg.slots.slice()},
        disk,
        pos:{x:player.x,y:player.y,z:player.z,pitch:player.pitch,yaw:player.yaw,flying:player.flying}}
    },
    arrive(next,preset){
      cfg.preset=preset
      changeWorld(next.survival,next)
      // Stagger spawns at the landing when adjacent ground is free.
      const dx=[0,0,-1.24,1.24,2.6][party.id]
      const z=player.z-(party.id===4?.7:0)
      if(!player._solid(player.x+dx,player.y,z)&&player._solid(player.x+dx,player.y-.02,z)){
        player.x+=dx;player.z=z
      }
      refresh()
    },
    restore(){
      if(!prior)return
      const was=prior;prior=null
      Object.assign(cfg,was.cfg)
      player.sensitivity=cfg.sensitivity
      sound.setEnabled(cfg.sound)
      view.setQuality(cfg.quality)
      // Two tabs can share the same origin. Never replace a newer save from
      // a second tab with the guest's pre-visit copy on disconnect.
      let newer
      try{
        const disk=localStorage.getItem(storageKey)
        if(disk&&disk!==was.disk)newer=new Journey(JSON.parse(disk))
      }catch{}
      const home=newer||was.run
      changeWorld(home.survival,home,true)
      if(!newer){
        Object.assign(player,was.pos)
      }
      $('#flight').hidden=!player.flying
      $('[data-action=fly]').classList.toggle('on',player.flying)
      refresh()
    },
    applyBlock(x,y,z,id){
      const old=world.get(x,y,z)
      if(old===id)return
      world.edit(x,y,z,id)
      if(!id)view.burst(x,y,z,blockId(old))
      view.invalidate()
      if(!party.guest){
        save()
      }
    }
  })
  title(true)
  party.lobby.invite()
  const bearings=['N','NE','E','SE','S','SW','W','NW']
  let dial=''
  for(let i=-60;i<=60;i++){
    const pos='style="left:'+i*11+'px"'
    dial+='<i '+pos+(i%9?'':' class="long"')+'></i>'
    if(i%9===0)dial+='<span '+pos+(i%18?'':' class="major"')+'>'+bearings[(i/9+8)%8]+'</span>'
  }
  $('#dial').innerHTML=dial
  let bearing,xyzStr
  function hud(){
    if(bearing!==player.yaw){
      bearing=player.yaw
      const deg=Math.atan2(Math.sin(bearing),Math.cos(bearing))*180/Math.PI
      $('#dial').style.transform='translateX('+deg*2.2+'px)'
    }
    const xyz='<span>X</span>'+Math.floor(player.x)+' <span>Y</span>'+Math.floor(player.y)+' <span>Z</span>'+Math.floor(player.z)
    if(xyzStr!==xyz){$('#coords').innerHTML=xyz;xyzStr=xyz}
  }
  // Frame the harbor beside the title controls without moving the player.
  const overlook={x:13,eyeY:26.625,z:23,yaw:0,pitch:-.18}
  const titleScreen=$('#titleScreen')
  function draw(dt){
    const {x,eyeY,z}=overlook
    if(!titleScreen.hidden&&world.harbor&&!world.get(x,Math.floor(eyeY),z)){
      const aspect=view.camera.aspect
      overlook.yaw=.26+(aspect<1?0:Math.min(.68,.30*aspect))
      overlook.pitch=aspect<1?-.29:-.18
      view.draw(overlook,dt,time)
    }else view.draw(player,dt,time)
  }
  let last=performance.now(),time=6,samples=0,elapsed=0
  function tick(now){
    if(lost||document.hidden){last=now;requestAnimationFrame(tick);return}
    controller.poll(now)
    const seconds=(now-last)*.001
    if(!player.active&&seconds<(party.live?.033:.08)){requestAnimationFrame(tick);return}
    last=now
    const dt=Math.min(.12,Math.max(0,seconds))
    if(player.active&&!party.paused){
      player.update(dt)
      survive(dt)
      sound.update(dt,player)
      view.sample(seconds)
    }else if(party.host&&party.live){
      player.impactSpeed=0
      survive(dt)
    }
    if(!menuPage||party.live)time+=dt
    party.tick(dt,time)
    vitals()
    if(!menuPage||view.needShadow)draw(dt)
    hud()
    samples++;elapsed+=seconds
    if(elapsed>.55){
      if(cfg.stats)$('#perf').textContent=Math.round(samples/elapsed)+' FPS'
      samples=elapsed=0
    }
    requestAnimationFrame(tick)
  }
  let resizeFrame
  window.addEventListener('resize',()=>{
    player.portrait=innerWidth<innerHeight*.8
    cancelAnimationFrame(resizeFrame)
    resizeFrame=requestAnimationFrame(()=>view.resize())
  })
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    lost=true;view.hideTarget=false;player.stop();sound.pause(true);write();closeMenu()
    view.releaseContext()
    body.classList.remove('playing','cinematic')
    $('#loading').hidden=false
    $('#status').textContent='描画を復元中'
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    view.restoreContext();lost=false;title(!fallen);$('#loading').hidden=true
  })
  hud()
  draw(0)
  $('#loading').hidden=true
  if(!menuPage)$('#start').focus({preventScroll:true})
  requestAnimationFrame(tick)
}

function initTouch(player,eat){
  const stick=$('#stick')
  let pointer=null
  function move(e){
    if(pointer!==e.pointerId)return
    const r=stick.getBoundingClientRect()
    const x=(e.clientX-r.left)/r.width*2-1,z=(e.clientY-r.top)/r.height*2-1
    const dist=Math.hypot(x,z),s=1/Math.max(1,dist)
    stick.firstElementChild.style.transform='translate('+x*s*31+'px,'+z*s*31+'px)'
    player.setKey('KeyW',z*s<-.29);player.setKey('KeyS',z*s>.29)
    player.setKey('KeyA',x*s<-.29);player.setKey('KeyD',x*s>.29)
    player.setKey('ShiftLeft',dist>1.15)
  }
  stick.onpointerdown=e=>{pointer=e.pointerId;stick.setPointerCapture(pointer);move(e)}
  stick.onpointermove=move
  stick.onlostpointercapture=e=>{
    if(e.pointerId!==pointer)return
    pointer=null
    stick.firstElementChild.style.transform=''
    for(const code of ['KeyA','KeyS','KeyD','KeyW','ShiftLeft'])player.setKey(code,false)
  }
  all('[data-action]').forEach(el=>{
    const act=el.dataset.action
    el.onpointerdown=e=>{
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      if(act==='place')player.interact('place')
      if(act==='eat')eat()
      if(act==='fly')player.toggleFlight()
      if(act==='jump'||act==='sink')player.setKey(act==='jump'?'Space':'KeyQ',true)
    }
    el.onlostpointercapture=()=>{
      if(act==='jump'||act==='sink')player.setKey(act==='jump'?'Space':'KeyQ',false)
    }
  })
}

requestAnimationFrame(()=>requestAnimationFrame(()=>{
  try{boot()}catch(e){
    console.error(e)
    $('.track').hidden=true
    $('#status').textContent=e.message==='WebGL 2'?'WebGL 2 が利用できません。ブラウザのハードウェア アクセラレーションを有効にしてください。':'読み込みに失敗しました。ページを再読み込みしてください。'
  }
}))
