import {World} from './mesh.js'
import {Player} from './player.js'
import {Sound} from './sound.js'
import {Renderer} from './renderer.js'
import {makeTiles,icon,names,initialSlots} from './tiles.js'
import {svg} from './icons.js'
import {Journey,validSave} from './journey.js'
import {Encounter} from './encounter.js'
import {grades,clock,beginTrial,trialOpen} from './trials.js'
import {Vitals} from './hud.js'
import {itemIcon,relics} from './relics.js'
import {jobs} from './catalog.js'
import {Armory} from './armory.js'
import {Controller} from './controller.js'
import {TonicBar} from './tonics.js'
import {advanceSip} from './vials.js'
import {tonics} from './elixirs.js'
import {FrontEnd,ask} from './screens.js'
import {Fitting} from './fitting.js'
import {combatHud,enemyFocus,enemyHint} from './tactics.js'
import {Party} from './party.js'
import {questName,questNotes} from './expedition.js'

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

  let previous={},saves=true,saveTimer,dirty=false
  try{previous=JSON.parse(localStorage.getItem(storageKey)||'{}')||{}}
  catch{saves=false}
  const cfg={
    armed:previous.armed!==false,
    camera:[1,2].includes(previous.camera)?previous.camera:0,
    sound:previous.sound!==false,
    music:previous.music!==false,
    stats:previous.stats===true,
    impact:previous.impact??!matchMedia('(prefers-reduced-motion: reduce)').matches,
    sensitivity:typeof previous.sensitivity==='number'?Math.max(.2,Math.min(2.5,previous.sensitivity)):1,
    quality:['low','auto','high'].includes(previous.quality)?previous.quality:'auto',
    preset:[0,1,2].includes(previous.preset)?previous.preset:0,
    slots:Array.isArray(previous.slots)&&previous.slots.length===8&&previous.slots.every(n=>Number.isInteger(n)&&n>=1&&n<=16)?previous.slots:[...initialSlots],
    selected:Number.isInteger(previous.selected)&&previous.selected>=0&&previous.selected<8?previous.selected:0
  }
  const savedGame=!!previous.version||Array.isArray(previous.edits)
  let run=new Journey(previous),party=null
  let world=new World(run.maps[run.index],run.rift,run.adventure)
  previous=null
  const undo=[],redo=[]
  const {tiles,tex}=makeTiles()
  const sound=new Sound()
  sound.setEnabled(cfg.sound)
  const view=new Renderer(canvas,world,tex,cfg)
  const vitals=new Vitals()
  const player=new Player({world,canvas,onAction:edit,onPick:pick,onPause:()=>menu('settings'),onSelect:select,onFlight:flight})
  player.sensitivity=cfg.sensitivity
  player.portrait=innerWidth<innerHeight*.8
  const encounter=new Encounter(view,sound,toast,()=>{
    player.crowned=true;save()
    toast('星竜を撃破　星冠と全6職の熔星装備を獲得',3600)
  },save)
  let lastReady,fallen=false,statusTime=0,gateDelay=0
  player.onCombat=act
  player.onLeap=()=>encounter.hero.leap(player)
  player.onNoFlight=()=>toast('飛行はクリエイティブで使えます')
  player.onFace=()=>camera(1)
  let started=false,menuPage=null,lockTimer,wasActive=false,lost=false
  function write(){
    clearTimeout(saveTimer)
    if(!dirty||party?.guest)return
    try{
      localStorage.setItem(storageKey,JSON.stringify({...cfg,...run.serialize(world)}))
      dirty=false;saves=true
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
      if(!await ask('セーブを読み込みますか？','全モードの建築と冒険の進行を置き換えます。今の記録を残すには、先に「書き出す」で保存してください。','置き換える')||!menuPage||party?.lobby.state!=='idle')return
      const next=new Journey(data)
      changeWorld(next.survival,next.rift,next)
      closeMenu()
      toast(saves?'ワールドを読み込みました':'読み込み完了　自動保存は利用できません')
    }catch{await ask('読み込めませんでした','AERIS から書き出した 8 MB 以下の JSON ファイルを選んでください。')}
  }
  addEventListener('pagehide',write)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)write()})
  function edit(kind,x,y,z,id){
    if(run.adventure){toast('遺跡は保護されています');return false}
    const block=kind==='dig'?0:cfg.slots[cfg.selected]
    if(party?.guest){
      party.edit(x,y,z,block)
      return party.canBuild
    }
    if(block&&party?.taken(x,y,z)){toast('仲間がいる場所には置けません');return false}
    if(run.survival){
      if(block&&!run.spend(block)){toast(names[block]+' が足りません');return false}
      if(!block){
        run.harvest(id)
        if(!cfg.slots.includes(id))toast(names[id]+' ＋1　'+(mobile?'ブロック一覧で選択':'E で選択'))
      }
      updateBar()
    }else{
      undo.push({x,y,z,before:world.get(x,y,z),after:block})
      if(undo.length>128)undo.shift()
    }
    redo.length=0
    world.edit(x,y,z,block)
    party?.block(x,y,z,block)
    view.invalidate()
    if(!block)view.burst(x,y,z,id)
    sound.effect(kind,block||id)
    save()
  }
  function restore(back){
    if(party?.guest)return toast('参加中は取り消しできません')
    if(run.mortal)return toast('取り消しはクリエイティブで使えます')
    const from=back?undo:redo,to=back?redo:undo
    if(!from.length)return toast(back?'元に戻せる操作はありません':'やり直せる操作はありません')
    const step=from[from.length-1]
    const {x,y,z}=step
    const tile=back?step.before:step.after
    if(tile&&(player.intersectsBlock(x,y,z)||party?.taken(x,y,z)))return toast('少し移動してからお試しください')
    to.push(from.pop())
    world.edit(x,y,z,tile)
    party?.block(x,y,z,tile)
    sound.effect(tile?'place':'dig',step.before||step.after)
    view.invalidate()
    toast(back?'元に戻しました':'やり直しました')
    save()
  }
  function flight(enabled){
    $('#flight').hidden=!enabled
    $('[data-action=fly]').classList.toggle('on',enabled)
    toast(enabled?(controller.mode?'飛行中　 A で上昇　 LB で下降':mobile?'飛行中':'飛行中　 Space で上昇　 Q で下降'):'歩行モード')
    sound.effect('fly')
  }
  function select(index,delta=0){
    if(run.adventure&&index!==8){
      if(player.active&&(index===null||index>=0&&index<jobs.length))switchRole(index??(run.role+jobs.length+delta)%jobs.length)
      return
    }
    const slot=index==null?((cfg.armed?8:cfg.selected)+delta+9)%9:index
    cfg.armed=slot===8
    if(!cfg.armed)cfg.selected=slot
    updateBar()
    sound.effect('select')
    save()
  }
  function pick(id){
    if(run.adventure)return
    let slot=cfg.slots.indexOf(id)
    if(slot===-1){slot=cfg.selected;cfg.slots[slot]=id}
    select(slot)
  }
  function updateBar(){
    if(menuPage)screen.meta()
    lineup()
    const gear=$('#equip')
    if(+gear.dataset.id!==run.relic){
      gear.dataset.id=run.relic
      gear.querySelector('canvas')?.remove()
      gear.append(itemIcon(run.relic))
      gear.style.setProperty('--relic',relics[run.relic].color)
    }
    player.equipment=cfg.armed?run.relic:-1
    player.role=run.role
    gear.classList.toggle('selected',cfg.armed)
    gear.setAttribute('aria-pressed',cfg.armed)
    gear.dataset.tip=relics[run.relic].name+'　'+(cfg.armed?'しまう':'持つ')+' (X)'
    gear.setAttribute('aria-label',gear.dataset.tip)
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
      el.classList.toggle('selected',!cfg.armed&&i===cfg.selected)
      el.setAttribute('aria-pressed',!cfg.armed&&i===cfg.selected)
    })
    $('#slotNo').textContent=cfg.selected+1
    $('#selected').textContent=cfg.armed?relics[run.relic].name:names[cfg.slots[cfg.selected]]
    all('#palette button').forEach((el,i)=>{
      el.classList.toggle('active',i+1===cfg.slots[cfg.selected])
      el.querySelector('em').textContent=run.survival?run.inventory[i+1]:''
    })
  }
  cfg.slots.forEach((id,i)=>{
    const el=document.createElement('button')
    el.onclick=()=>select(i)
    $('#bar').append(el)
  })
  names.forEach((name,id)=>{
    if(!id)return
    const el=document.createElement('button')
    el.append(icon(tiles,id),document.createTextNode(name),document.createElement('em'))
    el.onclick=()=>{
      const found=cfg.slots.indexOf(id)
      if(found!==-1)cfg.slots[found]=cfg.slots[cfg.selected]
      cfg.slots[cfg.selected]=id
      select(cfg.selected)
      if(wasActive)play()
      else closeMenu()
    }
    $('#palette').append(el)
  })
  function toggleGear(){
    if(run.adventure)return menu('items')
    select(cfg.armed?cfg.selected:8)
  }
  const armory=new Armory(()=>({run,cfg,guest:!!party?.guest}),id=>{
    const stow=cfg.armed&&id===run.relic&&!run.adventure
    if(!run.owns(id)){
      if(party?.guest||!run.forge(id))return
      sound.effect('craft')
    }
    run.changeJob(relics[id].job)
    if(!run.equip(id))return
    select(stow?cfg.selected:8)
    if(wasActive)play()
    else closeMenu()
    if(!stow)toast(jobs[run.role].name+'　'+relics[id].name)
  },ore=>{if(!party?.guest&&run.trade(ore)){save();sound.effect('select')}})
  const fitting=new Fitting(view,armory)
  const flasks=new TonicBar(()=>({player,run}),consume)
  const screen=new FrontEnd(view,()=>({player,cfg,run,started,party,menuPage,mobile,fallen,lost,armory,fitting,savedGame}),{menu,closeMenu,play,sound})

  const controller=new Controller(()=>({player,flasks,screen,menuPage,fitting,run,fallen}),{
    menu,play,back,act,select,talk,gear:toggleGear,camera,cycle:cycleJob
  })
  const squad=jobs.map((job,i)=>{
    const b=document.createElement('button')
    const key=document.createElement('kbd')
    key.textContent=i+1
    b.append(key,document.createElement('small'))
    b.style.setProperty('--class','#'+job.glint.toString(16))
    b.onclick=()=>switchRole(i)
    b.dataset.role=i
    $('#squad').append(b)
    return b
  })
  function lineup(){
    if(!run.adventure)return
    for(const [i,slot] of squad.entries()){
      const id=run.kit.slots[i]
      if(slot.gear!==id){
        slot.gear=id
        slot.querySelector('canvas')?.remove()
        slot.prepend(itemIcon(id))
        slot.dataset.tip=jobs[i].name+'　'+relics[id].name+' ('+(i+1)+')'
        slot.setAttribute('aria-label',slot.dataset.tip)
      }
      slot.classList.toggle('current',i===run.role)
      slot.setAttribute('aria-pressed',i===run.role)
    }
  }
  function switchRole(index){
    if(!player.active||index===run.role||!run.changeJob(index))return
    select(8)
    const job=jobs[run.role]
    const linked=encounter.hero.relay>0&&act('relay')
    toast(linked?'交代追撃　'+job.name:job.name+'　'+relics[run.relic].name+(controller.mode?'　 LB '+job.skill:mobile?'':'　 Q '+job.skill))
  }
  function cycleJob(){switchRole((run.role+1)%jobs.length)}
  button('#relay',cycleJob)
  function act(action){
    if(!player.active||!cfg.armed||party?.paused)return false
    if(player.camera===2)camera(1)
    const ok=encounter.hero.act(player,action)
    if(ok&&party?.guest&&action!=='lock')party.input(action)
    return ok
  }
  function talk(){
    if(party?.guest){party.input('talk');return}
    if(player.active&&!encounter.area.activate(player))toast(run.adventure?'案内の印を目指そう':'結晶に近づくと素材を獲得')
  }
  for(const button of all('[data-move]')){
    button.onpointerdown=e=>{
      if(button.disabled||!player.active)return
      e.preventDefault();act(button.dataset.move)
    }
  }
  button('#talk',talk)
  button('#online',()=>menu('online'))
  button('#equip',toggleGear)
  button('#armory',()=>menu('items'))
  button('#badge',()=>menu('items'))
  function camera(index){
    cfg.camera=player.camera=index
    updateSettings()
    save()
    if(player.active&&!run.rift)toast(['一人称','三人称　背面','三人称　正面'][index])
  }
  function enterWorld(){
    encounter.enter(run)
    view.setPreset(cfg.preset)
    run.resetHazards()
    player.sip=null
    flasks.cancel();gateDelay=.9
    player.camera=cfg.camera
    player.survival=run.mortal
    if(run.adventure)cfg.armed=true
    statusTime=0
    player.crowned=run.won
    body.classList.toggle('survival',run.survival)
    body.classList.toggle('story',run.adventure)
    $('#fallen small').textContent=run.adventure?'AERIS　 /　 EXPEDITION':'AERIS　 /　 SURVIVAL'
    $('#respawn').textContent=run.adventure?'円庭で復活':'入り江で復活'
    body.classList.toggle('rift',run.rift)
    $('#modeName').textContent=mobile?'冒険':['クリエイティブ','サバイバル','アドベンチャー'][run.mode]
    $('#journey').dataset.tip=mobile?'冒険・クラフト':'冒険・クラフト (J)'
    $('#realm').textContent=run.rift?'熔星のカルデラ':run.adventure?'星環の遺跡':'琥珀の入り江'
    $('#supply').hidden=$('[data-action=eat]').hidden=!run.survival
    updateBar()
    updateSettings()
    adventureHud()
  }
  function changeWorld(survival,rift,next=run,story=next.adventure,keepDisk=false){
    if(next===run)run.capture(world)
    const fresh=new World(next.maps[2*Number(survival)+Number(rift)],rift,story)
    view.replaceWorld(fresh)
    run=next
    run.adventure=story;run.survival=!story&&survival;run.rift=rift
    world=player.world=fresh
    undo.length=redo.length=0
    player.reset()
    enterWorld()
    if(!party?.guest&&!keepDisk){dirty=true;write();party?.change()}
    if(menuPage==='journey')journeyPanel()
  }
  function travel(){
    if(party?.guest)return toast('異世界への移動はホストが行います')
    if(!run.canTravel())return toast('先に遺跡の任務を進めよう')
    const active=player.active
    changeWorld(run.survival,!run.rift)
    if(!active)play()
    sound.effect('gate')
    toast(run.rift?'熔星のカルデラ':run.adventure?'星環の遺跡':'琥珀の入り江')
  }
  function flask(action,i,ok){
    const bag=run.satchel,t=tonics[i]
    const message=ok?
      action==='drink'?t.name+'　'+t.effect:action==='quick'?'クイック枠　'+t.name:t.name+'　＋1':
      action==='drink'?bag.reason(run,i)||'今は使えません':bag.stock[i]>=9?'所持数上限です':'星露が足りません'
    toast(message,1550)
    if(ok){
      if(action==='drink'&&party?.guest)player.sip={index:i,t:0}
      if(action!=='drink'||party?.guest)sound.effect(action==='drink'?'drink':action==='brew'?'craft':'select')
      if(!party?.guest)save()
    }
    flasks.update(menuPage==='alchemy')
    adventureHud()
  }
  function consume(action,i){
    if(fallen||lost||party?.paused||(!player.active&&menuPage!=='alchemy'))return
    if(party?.guest){party.input(action,i);return}
    const bag=run.satchel
    const ok=action==='quick'?bag.select(i):action==='brew'?run.mortal&&bag.brew(i):encounter.drink(player,i)
    flask(action,i,ok)
  }
  function eat(){
    if(party?.guest){party.input('eat');return}
    if(!run.survival)return
    if(!run.eat())return toast(run.rations?'体力も満腹度も十分です':'葉を 2 つ集めて携帯食を作ろう')
    sound.effect('eat')
    if(menuPage)$('#crafted').textContent='携帯食を食べました'
    toast('携帯食　残り '+run.rations+' 個')
    save();journeyPanel();adventureHud()
  }
  function journeyPanel(){
    const bag=run.inventory
    all('[data-mode]').forEach(el=>el.classList.toggle('active',el.dataset.mode===['free','survival','story'][run.mode]))
    $('#modeInfo').textContent=(run.adventure?'星環の遺跡を巡る任務に挑みます。建築と飛行は封印され、体力は戦闘の後に回復します。':run.survival?'葉を集めて携帯食を作り、体力と満腹度を回復。素材を採って建築できます。':'自由に飛んで建築できます。ダメージを受けずに星竜との戦いも楽しめます。')+' モードごとに別の世界を保存します。'
    $('#questLabel').textContent=run.won?'STAR CROWN　 /　 星冠を獲得済み':run.rift?'BOSS　 /　 ASTER':'EMBER CALDERA'
    $('#questTitle').textContent=run.rift?'星竜 アステル':'熔星のカルデラ'
    $('#questInfo').textContent=(run.won?'各職に熔星装備を獲得。三人称では星冠が見えます。':(mobile?'武器紋でスペルを発動。':'武器を持って右クリックでスペルを発動。')+'胸の光を狙い、体勢を崩して追撃しよう。')+(run.rift?' 帰還すると戦闘は終了します。':' 入り江の朱色のゲートからも移動できます。')
    if(run.adventure&&!run.rift){
      $('#questLabel').textContent='STARLIGHT RUINS　 /　 '+(run.quest===5?'CLEAR':'CHAPTER 0'+(run.quest+1))
      $('#questTitle').textContent=questName(run)
      $('#questInfo').textContent=questNotes[run.quest]
    }
    $('#travel').disabled=!run.canTravel()||!!party?.guest
    $('#travel').textContent=!run.canTravel()?'星門は封印中':(run.rift?(run.adventure?'遺跡へ帰還':'入り江へ帰還'):'異世界へ移動')+(mobile?'':'　R')
    $('#replay').hidden=!(run.adventure&&!run.rift&&run.quest===5)
    $('#trials').hidden=$('#replay').hidden
    $('#abandon').hidden=!run.tier||run.rift||run.quest===5||!!party?.guest
    for(const btn of all('[data-tier]')){
      const tier=+btn.dataset.tier
      const best=run.kit.records[tier-1]
      const open=trialOpen(run.kit,tier)
      btn.disabled=!open||!!party?.guest
      btn.querySelector('b').textContent=grades[tier]
      btn.querySelector('small').textContent=best?clock(best):open?'初挑戦':'未解放'
    }
    $('#retry').hidden=!run.rift||!run.won||!!encounter.hp
    $('#recipes').hidden=!run.survival
    for(const el of all('[data-mode]'))el.disabled=!!party?.guest
    if(party?.guest){
      $('#travel').textContent='移動はホストが操作します'
      $('#retry').hidden=$('#replay').hidden=true
    }
    const values=[
      ['杉の原木 '+bag[5]+' / 1',bag[5]&&bag[7]<=995],
      ['葉 '+run.herbs+' / 2',run.herbs>=2&&run.rations<99],
      [run.upgrade?'強化済み　＋5':('木板 '+bag[7]+'/4　岩 '+(bag[3]+bag[11])+'/3'),!run.upgrade&&bag[7]>=4&&bag[3]+bag[11]>=3],
      ['残り '+run.rations+' 個　体力 ＋25',run.rations&&(run.food<99||run.hp<100)]
    ]
    all('#recipes button').forEach((el,i)=>{
      el.disabled=!values[i][1]||i===2&&!!party?.guest
      el.querySelector('small').textContent=values[i][0]
    })
  }
  const show=(node,text)=>{if(node.textContent!==text)node.textContent=text}
  const meter=(id,value)=>{
    const el=$(id),width='scaleX('+value.toFixed(3)+')'
    if(el.style.transform!==width)el.style.transform=width
  }
  function adventureHud(){
    vitals.update(run)
    if(run.adventure){
      for(const [i,b] of squad.entries()){
        const cd=encounter.hero.cooldowns[i]
        show(b.querySelector('small'),cd>0?Math.ceil(cd)+'':'')
      }
      $('#squad').classList.toggle('ready',encounter.hero.relay>0)
    }
    const battle=encounter.hp>0
    const focus=!run.rift&&player.active?enemyFocus(encounter,player):null
    const boss=$('#boss')
    const visible=battle||!!focus
    if(boss.hidden===visible){
      boss.hidden=!visible;$('#compass').hidden=visible
    }
    if(run.survival){
      meter('#food',run.food/100)
      show($('#foodNo'),String(Math.ceil(run.food)))
      if($('#breath').hidden!==(run.air>=12))$('#breath').hidden=run.air>=12
      if(run.air<12)meter('#air',run.air/12)
    }
    $('#injury').style.opacity=run.flash*2
    $('.reticle').classList.toggle('hit',encounter.hit>.23)
    const ready=player.motion?.t??1
    if(ready!==lastReady)$('#equip').style.setProperty('--ready',ready.toFixed(3))
    lastReady=ready
    let text=''
    if(battle){
      show($('#enemyName'),'星竜 アステル')
      if($('#combatHint').hidden)$('#combatHint').hidden=false
      meter('#bossLife',encounter.hp/encounter.maximum)
      meter('#breakBar',encounter.dragon.down?encounter.dragon.down/3.25:encounter.dragon.stagger/encounter.endurance)
      show($('#bossHP'),encounter.hp+' / '+encounter.maximum)
      show($('#phase'),encounter.phase===1?'I':'II')
      const alert=encounter.zones.length>0
      $('#combatHint').classList.toggle('danger',alert)
      show($('#combatHint'),encounter.dragon.down?'BREAK　追撃のチャンス':alert?'落星　赤い輪の外へ':encounter.shots.length?'火球　横に移動':!cfg.armed?'武器を装備しよう':controller.mode?'胸の光を狙う　RB でスペル':mobile?'胸の光を狙って武器紋をタップ':'胸の光を狙う　右クリックでスペル')
    }else if(focus){
      const max=focus.max||32
      show($('#enemyName'),focus.name||'灯霊')
      meter('#bossLife',focus.life/max)
      meter('#breakBar',focus.down?focus.down/(focus.king?2.7:1.7):(focus.stagger||0)/(focus.endurance||34))
      show($('#bossHP'),focus.life+' / '+max)
      show($('#phase'),focus.down?'BREAK':focus.king?(focus.life<max/2?'II':'I'):'')
      enemyHint(encounter,player,focus,mobile,controller.mode)
    }else if(!$('#combatHint').hidden)$('#combatHint').hidden=true
    if(run.rift&&!battle)text=controller.mode?'星冠を獲得　冒険から再戦・帰還':mobile?'星冠を獲得　冒険から再戦・帰還':'星冠を獲得　 J で再戦　 R で帰還'
    else if(run.survival&&run.food<32)text=controller.mode?'冒険から食事・クラフト':mobile?'果実ボタンで食事':'B で食事　 J でクラフト'
    else if(!run.rift&&player.active&&statusTime<15){
      text=controller.mode?(statusTime<7?(cfg.armed?'RT　攻撃　　RB　スペル　　↑　ポーション':'RT　採集　　RB　設置　　X　装備へ'):'↓　装備　　RS　視点　　▣　冒険　　☰　設定'):
        mobile?'中央のレベル章で装備を変更':statusTime<7?
        (cfg.armed?'左　攻撃　　右　スペル　　G　ポーション':'左クリック  採集　　右クリック  設置　　X  装備へ'):
        'I  装備　　 V  視点　　 J  冒険　　 R  異世界'
    }
    show($('#guide'),text)
  }
  function adventure(dt,menuOpen=false){
    statusTime+=dt;gateDelay-=dt
    const hp=run.hp
    if(party?.guest){
      run.flash=Math.max(0,run.flash-dt)
      if(party.ready){
        encounter.update(player,dt)
      }
      adventureHud()
      return
    }
    run.update(player,dt)
    if(run.hp>0){
      encounter.update(player,dt)
    }
    if(hp>run.hp){sound.effect('hurt');save()}
    if(run.mortal&&!dirty)dirty=true
    if(run.mortal&&Math.floor(statusTime/8)!==Math.floor((statusTime-dt)/8))write()
    if(run.hp<=0){
      if(party?.host&&party.live){
        // Host respawns locally without pulling the whole group out of battle.
        flasks.cancel();run.revive();run.immune=2
        player.reset();encounter.hero.reset(player);save()
        toast('力尽きたため出発地点で復活しました')
        adventureHud()
        return
      }
      fallen=true;player.sip=null;flasks.cancel()
      player.stop()
      body.classList.remove('playing','cinematic')
      view.hideTarget=false
      $('#hud').inert=true
      $('#fallen').hidden=false
      $('#cause').textContent=run.reason
      $('#respawn').focus({preventScroll:true})
      sound.pause(true)
      run.revive()
      changeWorld(run.survival,false)
      return
    }
    if(!menuOpen&&gateDelay<=0&&run.canTravel()&&encounter.gate.inside(player))travel()
    adventureHud()
  }
  button('#view',()=>camera((cfg.camera+1)%3))
  button('#journey',()=>menu('journey'))
  button('#travel',travel)
  button('#eat',eat)
  button('#respawn',()=>{
    fallen=false;$('#fallen').hidden=true
    play()
  })
  function replay(tier){
    if(party?.guest||!beginTrial(run,tier))return
    changeWorld(false,false)
    play()
    toast(tier?'星環の試練　'+grades[tier]+'　計測開始':'遺跡の番人が再び目覚めた')
  }
  button('#replay',()=>replay(0))
  for(const btn of all('[data-tier]'))btn.onclick=()=>replay(+btn.dataset.tier)
  button('#abandon',async()=>{
    if(party?.guest||!run.tier||run.rift||run.quest===5)return
    if(!await ask('試練を終了しますか？','装備、素材、過去の記録を残して円庭に戻ります。','終了する')||party?.guest||!run.tier)return
    run.kit.timer=run.kit.tier=0;run.quest=5;run.beacons=7
    changeWorld(false,false)
    journeyPanel()
  })
  button('#retry',()=>{
    if(party?.guest)return
    player.reset()
    encounter.enter(run,true)
    party?.change()
    play()
    adventureHud()
  })
  all('[data-mode]').forEach(el=>el.onclick=()=>{
    if(party?.guest)return
    const survival=el.dataset.mode==='survival',story=el.dataset.mode==='story'
    if(survival===run.survival&&story===run.adventure)return
    changeWorld(survival,false,run,story)
    $('#crafted').textContent=''
    journeyPanel()
  })
  all('[data-cam]').forEach(el=>el.onclick=()=>camera(+el.dataset.cam))
  all('[data-recipe]').forEach(el=>el.onclick=()=>{
    if(party?.guest){party.input(el.dataset.recipe);return}
    if(!run.recipe(el.dataset.recipe))return
    $('#crafted').textContent=({planks:'木板を 4 枚作りました',meal:'携帯食を 1 個作りました',focus:'武器スペルの威力が 5 上がりました'})[el.dataset.recipe]
    updateBar();journeyPanel();save()
  })
  function updateSettings(){
    $('#lightModes').parentElement.hidden=run.rift||!!party?.guest
    all('[data-cam]').forEach(el=>el.classList.toggle('active',+el.dataset.cam===cfg.camera))
    $('#view').classList.toggle('on',!!cfg.camera)
    body.classList.toggle('front',cfg.camera===2)
    $('#weather').innerHTML=svg(['sunset','sun','moon'][cfg.preset])
    $('#weather').style.color=['#ffd081','#ffea9b','#c3dcff'][cfg.preset]
    $('time').textContent=['17:42','11:20','22:10'][cfg.preset]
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
    if(run.rift)return toast('カルデラは常に日食です')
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
    started=true;screen.home(false)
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
    fitting.close(false)
    $('#shade').hidden=true
    $('#hud').inert=false
    body.classList.remove('inMenu')
    menuPage=null
    $('#expedition').hidden=started||run.adventure||!!party?.live
    screen.home(!fallen&&!lost)
  }
  function menu(page){
    if(page==='blocks'&&run.adventure)return toast('遺跡では建築できません')
    if(fallen||lost)return
    fitting.close(false)
    flasks.cancel()
    if(!menuPage){
      wasActive=player.active
      player.stop()
      sound.pause(true)
      write()
      screen.home(false)
      body.classList.remove('cinematic','playing')
      view.hideTarget=false
      body.classList.add('inMenu')
      $('#shade').hidden=false
      $('#hud').inert=true
      $('#resume').textContent=started?'プレイを再開':'プレイする'
      $('#close').focus({preventScroll:true})
    }
    menuPage=page
    if(page==='journey'){$('#crafted').textContent='';journeyPanel()}
    if(page==='items')armory.inspect(run.relic)
    if(page==='alchemy')flasks.pick(run.satchel.chosen)
    if(page==='online')party?.lobby.render()
    $('#panelTitle').textContent=({settings:started?'一時停止':'ゲーム設定',blocks:'ブロック一覧',alchemy:'調合工房',keys:'操作方法',journey:'冒険',items:'職業と装備',online:'マルチプレイ'})[page]
    all('[data-page]').forEach(el=>el.hidden=el.dataset.page!==page)
    all('[data-tab]').forEach(el=>el.classList.toggle('active',el.dataset.tab===page))
    screen.tab(page)
    $('#panel').scrollTop=0
  }
  button('#audio',toggleSound)
  button('#audioToggle',toggleSound)
  button('#musicToggle',()=>{cfg.music=!cfg.music;updateSettings();save()})
  button('#impactToggle',()=>{cfg.impact=!cfg.impact;updateSettings();save()})
  button('#statsToggle',()=>{cfg.stats=!cfg.stats;updateSettings();save()})
  button('#clock',()=>preset([2,0,1][cfg.preset]))
  button('#gear',()=>menu('settings'))
  button('#help',()=>menu('keys'))
  button('#materials',()=>menu('blocks'))
  button('#blocksMobile',()=>menu('blocks'))
  button('#close',back)
  button('#shade',e=>{if(e.target===$('#shade'))closeMenu()})
  button('#start',play)
  button('#expedition',()=>{
    if(party?.live||run.adventure)return play()
    cfg.camera=1
    changeWorld(false,false,run,true)
    play()
  })
  button('#resume',play)
  button('#game',()=>{if(!player.active&&!menuPage)play()})
  button('#home',()=>{if(party?.guest){party.input('home');play();return}player.reset();encounter.hero.reset(player);play();toast('出発地点に戻りました')})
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
    if(fitting.active){fitting.key(e);return}
    if(flasks.key(e.code)){e.preventDefault();e.stopImmediatePropagation();return}
    if(screen.key(e))return
    if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
    const k=e.code
    if(fallen||lost||e.target.closest?.('input:not([type=range]),textarea,select'))return
    if(k==='Escape'){
      if(player.active)return
      if(menuPage){e.stopImmediatePropagation();e.preventDefault();back()}
      else menu('settings')
      return
    }
    if(player.active&&k==='KeyG'){e.preventDefault();flasks.begin();return}
    if(player.active&&k==='KeyE'&&run.adventure){e.preventDefault();act('spell');return}
    if(k==='KeyH'||k==='KeyE'||k==='KeyJ'||k==='KeyI'||k==='KeyP'||k==='KeyO'){
      if(k==='KeyE'&&run.adventure){toast('遺跡では建築できません');return}
      const page=k==='KeyO'?'alchemy':k==='KeyP'?'online':k==='KeyH'?'keys':k==='KeyE'?'blocks':k==='KeyI'?'items':'journey'
      if(menuPage===page){if(wasActive)play();else closeMenu()}
      else menu(page)
    }
    if(k==='KeyR'&&menuPage==='journey'){travel();return}
    if(k==='KeyM')toggleSound()
    if(k==='KeyT')preset([2,0,1][cfg.preset])
    if(!menuPage){
      if(k==='KeyX'||k==='Digit9'||k==='Numpad9')toggleGear()
      if(k==='KeyV')camera((cfg.camera+1)%3)
      if(k==='KeyR'&&player.active)travel()
      if(player.active){
        if(k==='Tab'){e.preventDefault();cycleJob()}
        if(k==='KeyN')talk()
        if(k==='KeyK')party.call()
        if(k==='KeyL')act('lock')
        if(k==='KeyU')act('burst')
        if(k==='KeyQ'&&!player.flying&&player.world.sea-player.y<=1)act('skill')
        if(k==='ShiftLeft'||k==='ShiftRight')act('dodge')
      }
      if(k==='KeyB'&&player.active)eat()
      if(k==='F2'&&player.active){e.preventDefault();view.hideTarget=body.classList.toggle('cinematic')}
      if(player.active&&(k==='KeyZ'||k==='KeyY'))restore(k==='KeyZ')
      if(k==='Enter'&&!player.active&&!e.target.closest('button'))play()
      if(/^Digit[1-8]$/.test(k)&&!player.active)select(+k.at(-1)-1)
    }
  },true)
  addEventListener('keyup',e=>{if(e.code==='KeyG')flasks.release()})
  initTouch(player,eat)
  enterWorld()
  let prior
  const refresh=()=>{
    updateBar();updateSettings();adventureHud()
    if(menuPage==='journey')journeyPanel()
    if(menuPage==='items')armory.inspect(armory.id)
  }
  party=new Party({
    get:()=>({run,world,cfg,player,enc:encounter,view}),toast,menu,update:refresh,
    flask,
    stash(){
      write()
      run.capture(world)
      let disk=null
      try{disk=localStorage.getItem(storageKey)}catch{}
      prior={run,cfg:{...cfg,slots:cfg.slots.slice()},undo:undo.slice(),redo:redo.slice(),
        disk,
        pos:{x:player.x,y:player.y,z:player.z,pitch:player.pitch,yaw:player.yaw,flying:player.flying}}
    },
    arrive(next,preset){
      cfg.preset=preset
      const keep=party.ready||party.server?.entered
      const role=keep?run.role:[0,0,1,5,3][party.id]
      next.changeJob(role)
      if(keep&&next.owns(run.relic))next.equip(run.relic)
      if(!keep)cfg.armed=true
      party.server.entered=true
      changeWorld(next.survival,next.rift,next)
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
      changeWorld(home.survival,home.rift,home,home.adventure,true)
      if(!newer){
        Object.assign(player,was.pos)
        undo.push(...was.undo);redo.push(...was.redo)
      }
      if(menuPage==='items')armory.inspect(run.relic)
      $('#flight').hidden=!player.flying
      $('[data-action=fly]').classList.toggle('on',player.flying)
      refresh()
    },
    applyBlock(x,y,z,id){
      const old=world.get(x,y,z)
      if(old===id)return
      world.edit(x,y,z,id)
      if(!id)view.burst(x,y,z,old)
      view.invalidate()
      if(!party.guest){
        // A guest edit invalidates any historical write to the same cell.
        for(const stack of [undo,redo])for(let i=stack.length-1;i>=0;i--){
          const item=stack[i]
          if(item.x===x&&item.y===y&&item.z===z)stack.splice(i,1)
        }
        save()
      }
    }
  })
  screen.home(true)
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
  let last=performance.now(),time=6,samples=0,elapsed=0
  function tick(now){
    if(lost||document.hidden){last=now;requestAnimationFrame(tick);return}
    controller.poll(now)
    const seconds=(now-last)*.001
    if(!player.active&&seconds<(fitting.active?.014:party.live?.033:menuPage?.095:.030)){requestAnimationFrame(tick);return}
    last=now
    const dt=Math.min(.12,Math.max(0,seconds))
    if(player.active&&!party.paused){
      encounter.halt=Math.max(0,encounter.halt-dt)
      encounter.slow=Math.max(0,encounter.slow-dt)
      const scale=party?.live||!cfg.impact?1:encounter.halt?.1:encounter.slow?.4:1
      advanceSip(player,dt*scale)
      player.update(dt*scale)
      adventure(dt*scale)
      player.kick=encounter.kick
      sound.update(dt,player,encounter.hp>0||encounter.hero.surge>0||encounter.area.list.some(s=>s.anger>0))
      view.sample(seconds)
    }
    if(!player.active&&party.live){
      player.impactSpeed=0
      if(party.host||party.ready)adventure(dt,true)
    }
    if(!menuPage||party.live)time+=dt
    flasks.update(menuPage==='alchemy')
    party.tick(dt,time)
    if(fitting.active){fitting.draw(dt);requestAnimationFrame(tick);return}
    encounter.draw(time,player)
    screen.render(player,dt,time)
    if(party.live)party.labels(dt)
    combatHud(encounter,player,view.camera,cfg.armed,mobile,controller.mode)
    vitals.floating(encounter.labels,view.camera)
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
    lost=true;flasks.cancel();screen.release();view.hideTarget=false;player.stop();sound.pause(true);write();closeMenu()
    view.releaseContext()
    body.classList.remove('playing','cinematic')
    $('#loading').hidden=false
    $('#status').textContent='描画を復元中'
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    view.restoreContext();lost=false;screen.home(!fallen);$('#loading').hidden=true
  })
  hud()
  screen.render(player,0,time)
  $('#loading').hidden=true
  // The host page otherwise retains keyboard input until a mouse click.
  const host=window.frameElement?.ownerDocument
  if(host&&host.activeElement===host.body&&screen.active&&document.activeElement===body){
    $('#titleScreen').focus({preventScroll:true})
  }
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
