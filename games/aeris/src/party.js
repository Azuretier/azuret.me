import {Vector3 as V} from 'three'
import {Lobby} from './lobby.js'
import {VERSION,explain} from './link.js'
import {Peer,intersects,pose,packMotion,xyz,validVec,int,num,point} from './peer.js'
import {progress,loadProgress,adopt,arena,syncArena,stats,applyStats,mapChunk,maxEdits} from './sync.js'
import {trace} from './player.js'
import {HALF,HEIGHT} from './world.js'
const actions=['attack','skill','burst','dodge','spell','drink','brew','quick','talk','home','eat','meal','planks','relay','rally']
const effects=['hit','cut','counter','super','slam','dash','arrow','wand','ring','skill','weave','magic','tonic']
const inside=(x,y,z,id)=>int(x,-HALF,HALF-1)&&int(y,1,HEIGHT-1)&&int(z,-HALF,HALF-1)&&int(id,0,16)
const tau=2*Math.PI

// The browser that owns the selected world runs monsters, resolves hits,
// owns all rewards, and commits edits. Guests predict their own movement and
// motion clips. They can request actions but never send damage or an inventory.
export class Party{
  constructor(ui){
    this.ui=ui
    this.actor=new Map()
    this.seq=0;this.guest=false;this.revision=1;this.staged=null
    this.clock=0;this.lastSync=0;this.lastStatus=''
    this.lobby=new Lobby(this)
    this.meet=document.getElementById('meet')
    this.button=document.getElementById('rally')
    this.waiting=document.getElementById('waiting')
    this.button.onclick=()=>this.call()
    this.markAt=new V();this.screen=new V();this.marker=0
    this.paused=false
    document.addEventListener('visibilitychange',()=>this.heartbeat())
    const {enc}=ui.get()
    enc.onFX=(type,pos,color,yaw,n,m,k,end,author)=>{
      if(this.host)this.send(['fx',this.revision,type,xyz(pos),color,yaw%tau,n,m,k,end?xyz(end):null,author],true)
    }
    enc.onLabel=(pos,value,type)=>{
      if(this.host)this.send(['label',this.revision,xyz(pos),String(value).slice(0,24),type],true)
    }
  }
  get host(){return this.lobby.hostMode}
  get live(){return this.guest||this.actor.size>0}
  get canBuild(){return !this.guest||this.editAllowed}
  heartbeat(){
    clearInterval(this.keepalive)
    if(!this.live)return
    const beat=()=>{
      if(this.host)this.send(['away',this.revision,document.hidden],true)
      else if(this.ready)this.server.send(['ping',this.seq],true)
    }
    beat()
    if(document.hidden)this.keepalive=setInterval(beat,8400)
  }
  call(){
    const {player}=this.ui.get()
    if(!this.live||!player.active||this.paused)return
    if(this.guest)this.input('rally')
    else this.rally(player)
  }
  rally(p){
    const now=performance.now()
    if(p.nextCall>now)return
    p.nextCall=now+3300
    const pos=xyz(p),id=p.id||1
    this.send(['meet',this.revision,id,pos])
    this.place(id,pos)
  }
  place(id,values){
    if(!int(id,1,4)||!validVec(values))return
    const name=id===1?'ホスト':'旅人 '+id
    this.marker=9
    this.markAt.fromArray(values)
    this.meet.firstElementChild.textContent=(id===(this.host?1:this.id)?'集合地点':name+' が集合を呼びかけ中')
    const {enc}=this.ui.get()
    enc.sound.effect('select')
    enc.fxAnim.ring(this.screen.copy(this.markAt).addScalar(.04),0x62ffcf,2.24,1.15)
  }
  labels(dt){
    const {player,view}=this.ui.get()
    const button=!this.live||!player.active
    if(this.button.hidden!==button)this.button.hidden=button
    if(this.waiting.hidden===this.paused)this.waiting.hidden=!this.paused
    const hide=button||(this.marker-=dt)<=0
    if(this.meet.hidden!==hide)this.meet.hidden=hide
    if(hide)return
    const v=this.screen.copy(this.markAt),dx=v.x-player.x,dz=v.z-player.z
    const d=Math.round(Math.hypot(dx,dz))
    v.y+=2.9
    v.project(view.camera)
    const right=dx*Math.cos(player.yaw)-dz*Math.sin(player.yaw)>0
    const behind=v.z>=1||v.z< -1
    const px=behind?(right?innerWidth:0):.5*innerWidth*(v.x+1)
    const py=behind?.45*innerHeight:.5*innerHeight*(1-v.y)
    const dir=px<90?'◀ ':px>innerWidth-90?'▶ ':'◆ '
    const msg=dir+(d<3?'到着':d+' m')
    if(this.meet.lastElementChild.textContent!==msg)this.meet.lastElementChild.textContent=msg
    this.meet.style.transform='translate('+Math.round(num(px,88,innerWidth-88))+'px,'+Math.round(num(py,.24*innerHeight,.66*innerHeight))+'px) translate(-50%,-100%)'
  }
  get visitors(){return [...this.actor.values()].filter(p=>p.ready)}
  send(row,realtime=false){
    for(const l of this.lobby.links)l.send(row,realtime)
  }
  connected(link){
    const {enc,run,view}=this.ui.get()
    if(link.host){
      const p=new Peer(link.id,view,enc,run,true)
      this.actor.set(link.id,p)
      this.ui.toast('旅人 '+link.id+' が参加しました')
      this.snapshot(link)
    }else{
      this.ui.stash()
      this.guest=true;this.ready=false;this.editAllowed=false
      this.server=link
    }
    if(document.hidden)this.heartbeat()
  }
  disconnected(link,unload){
    const {enc}=this.ui.get()
    if(link.host){
      this.actor.get(link.id)?.destroy()
      this.actor.delete(link.id)
      enc.visitors=this.visitors
      if(!unload)this.ui.toast('旅人 '+link.id+' が退出しました')
    }else if(this.guest){
      this.guest=false;this.ready=false;this.staged=null;this.server=null;this.seq=0
      enc.replica=false
      for(const p of this.actor.values())p.destroy()
      this.actor.clear()
      if(!unload)this.ui.restore()
    }
    if(!this.live){
      clearInterval(this.keepalive)
      this.marker=0;this.paused=false
      this.meet.hidden=this.waiting.hidden=this.button.hidden=true
    }
  }
  snapshot(link){
    const {world,run,cfg}=this.ui.get()
    if(world.edits.size>maxEdits){
      this.ui.toast('共有できる変更は46万ブロックまでです')
      link.close('overflow');return
    }
    const revision=this.revision
    link.send(['start',revision,VERSION,link.id,progress(run),world.edits.size,cfg.preset,!!this.lobby.allow])
    let rows=[]
    for(const [cell,id] of world.edits){
      rows.push(cell*32+id)
      if(rows.length===720){
        if(!link.send(['chunk',revision,rows]))return
        rows=[]
      }
    }
    if(rows.length)link.send(['chunk',revision,rows])
    link.send(['enter',revision])
  }
  change(){
    if(!this.host)return
    const {run,enc}=this.ui.get()
    this.revision++;this.lastStatus='';this.marker=0
    enc.visitors=[]
    for(const p of this.actor.values())p.init(run,true)
    for(const link of this.lobby.seats)this.snapshot(link)
    this.lobby.render();this.lobby.schedule(650)
  }
  status(){
    if(!this.host)return
    const {run,cfg}=this.ui.get()
    const packet=['progress',this.revision,progress(run),cfg.preset,this.lobby.allow]
    const next=JSON.stringify(packet)
    if(this.lastStatus!==next){this.send(packet);this.lastStatus=next}
  }
  taken(x,y,z){return [...this.actor.values()].some(p=>p.initial&&intersects(p,x,y,z))}
  block(x,y,z,id){
    if(this.host)this.send(['block',this.revision,x,y,z,id])
  }
  edit(x,y,z,id){
    if(!this.guest||!this.ready)return
    if(!this.editAllowed){this.ui.toast('ホストが採集と建築を制限しています');return}
    this.server.send(['edit',this.seq,pose(this.ui.get().player),x,y,z,id])
  }
  input(action,value){
    if(!this.guest||!this.ready)return
    const {enc,player}=this.ui.get()
    const dir=player.motion?.type==='dodge'?(player.motion.dir+player.yaw)%tau:null
    this.server.send(['act',this.seq,pose(player),action,value??dir,enc.foes.indexOf(enc.hero.lock)])
  }
  guestEdit(l,p,x,y,z,id){
    const {run,world,player}=this.ui.get()
    if(!this.lobby.allow||run.adventure||!inside(x,y,z,id)||performance.now()<p.nextEdit)return
    const before=world.get(x,y,z)
    if(!!id===!!before||id&&(player.intersectsBlock(x,y,z)||this.taken(x,y,z)))return
    const dx=x+.5-p.x,dy=y+.5-p.eyeY,dz=z+.5-p.z
    if(Math.hypot(dx,dy,dz)>9)return
    const hit=trace(world,p.x,p.eyeY,p.z,dx,dy,dz,1)
    if(hit&&(hit.x!==x||hit.y!==y||hit.z!==z))return
    if(id&&!(world.get(x-1,y,z)||world.get(x+1,y,z)||world.get(x,y-1,z)||world.get(x,y+1,z)||world.get(x,y,z-1)||world.get(x,y,z+1)))return
    if(id&&!p.hero.run.spend(id))return
    if(!id)p.hero.run.harvest(before)
    p.nextEdit=performance.now()+105
    this.ui.applyBlock(x,y,z,id)
    this.block(x,y,z,id)
  }
  receiveGuest(l,packet){
    const [op,rev,body,act,heading,lock]=packet
    const {enc}=this.ui.get()
    const p=this.actor.get(l.id)
    if(!p||rev!==this.revision)return
    if(op==='ready'&&!p.ready){
      p.ready=p.accept(body,null,100,true)
      if(!p.ready)throw Error('spawn')
      p.hero.run.immune=1.1
      enc.visitors=this.visitors
      return
    }
    if(!p.ready)return
    if(op==='ping')return
    if(op==='act'&&act==='home'){
      if(performance.now()<p.nextEdit)return
      p.nextEdit=performance.now()+250
      p.initial=false;p.ready=false;p.recall=0;p.hero.reset(p)
      enc.visitors=this.visitors
      l.send(['return',rev,false])
      return
    }
    if(!p.accept(body))return
    if(op==='edit')return this.guestEdit(l,p,...packet.slice(3))
    if(op!=='act'||!actions.includes(act))return
    if(act==='rally'){this.rally(p);return}
    if(act==='talk'){
      enc.area.activate(p);return
    }
    if(act==='drink'||act==='quick'||act==='brew'){
      if(!int(heading,0,3))return
      const run=p.hero.run,bag=run.satchel
      const ok=act==='drink'?enc.drink(p,heading):act==='quick'?bag.select(heading):run.mortal&&bag.brew(heading)
      l.send(['flask',rev,act,heading,ok,bag.packet()])
      return
    }
    if(act==='eat'){p.hero.run.eat();return}
    if(act==='meal'||act==='planks'){p.hero.run.recipe(act);return}
    p.hero.lock=null
    if(int(lock,0,enc.foes.length-1)){
      const target=enc.foes[lock]
      if(p.hero.targets(p,62,-.03,true).some(v=>v.foe===target))p.hero.lock=target
    }
    p.hero.act(p,act,Number.isFinite(heading)?num(heading,-tau,tau):undefined)
  }
  read(l,packet){
    if(l.host)return this.receiveGuest(l,packet)
    if(!this.guest)return
    const [op,rev,a,b,c,d,f,g]=packet
    if(op==='start'){
      if(a!==VERSION||!int(rev,1,1e8)||!int(b,2,4)||!int(d,0,maxEdits)||!int(f,0,2))throw Error('version')
      this.ready=false;this.seq=rev;this.id=b;this.editAllowed=g===true;this.marker=0;this.paused=false
      this.staged={next:loadProgress(c),count:d,blocks:[],preset:f}
      return
    }
    if(this.seq!==rev)return
    if(op==='chunk'&&this.staged){
      const {blocks,count}=this.staged
      if(blocks.length+a?.length>count)throw Error('overflow')
      blocks.push(...mapChunk(a))
      return
    }
    if(op==='enter'&&this.staged){
      const {next,count,blocks,preset}=this.staged
      if(count!==blocks.length)throw Error('incomplete')
      if(!next.adventure)next.maps[next.index]=blocks
      for(const actor of this.actor.values())actor.destroy()
      this.actor.clear()
      this.ui.arrive(next,preset)
      const {enc,player}=this.ui.get()
      enc.replica=true
      this.ready=true;this.staged=null
      this.server.send(['ready',this.seq,pose(player)])
      this.lobby.status('参加中です。旅人 '+this.id+' として一緒に遊べます。')
      this.lobby.render()
      return
    }
    if(!this.ready)return
    const {player,world,run,view,enc,cfg}=this.ui.get()
    switch(op){
      case 'flask':
        if(['drink','quick','brew'].includes(a)&&int(b,0,3)&&typeof c==='boolean'){
          run.satchel.accept(d)
          this.ui.flask(a,b,c)
        }
        break
      case 'meet':this.place(a,b);break
      case 'away':this.paused=a===true;break
      case 'sync': {
        this.paused=false
        if(!Array.isArray(a)||a.length>4)throw Error('crowd')
        const seen=new Set()
        for(const [id,data,clip,hp] of a){
          if(!int(id,1,4)||id===this.id)continue
          seen.add(id)
          if(!this.actor.has(id))this.actor.set(id,new Peer(id,view,enc,run,false))
          this.actor.get(id).accept(data,clip,hp)
        }
        for(const [id,actor] of this.actor)if(!seen.has(id)){actor.destroy();this.actor.delete(id)}
        syncArena(enc,b)
        const bag=run.inventory
        applyStats(player,enc.hero,c)
        if(run.survival&&bag.some((v,i)=>v!==run.inventory[i]))this.ui.update()
        break
      }
      case 'fx':{
        if(!effects.includes(a)||!validVec(b)||!int(c,0,0xffffff))return
        if(packet[10]===this.id&&['dash','skill','super','weave'].includes(a))return
        const end=packet[9]
        if((a==='arrow'||a==='wand'||a==='magic')&&!validVec(end))return
        if(['weave','magic','tonic'].includes(a)&&(!int(f,0,a==='tonic'?3:5)||!Number.isFinite(g)||g<=0||g>5))return
        if(a==='tonic'){
          const actor=this.actor.get(packet[10]??1)
          if(actor)actor.sip={index:f,t:0}
        }
        if(a==='magic'&&enc.spellSound!==enc.clock){enc.sound.effect('release',f);enc.spellSound=enc.clock}
        enc.fxAnim.add(a,point(b),c,num(d,-tau,tau),num(f,0,12),num(g,0,6),num(packet[8],0,12),validVec(end)?point(end):null)
        break
      }
      case 'label':
        if(validVec(a)&&typeof b==='string'&&b.length<25&&['critical','damage','reward','guard','loot'].includes(c)){
          enc.label(point(a),b,c)
          if(c==='critical'||c==='damage'){enc.hit=1;enc.sound.effect(c==='critical'?'crit':'spark')}
        }
        break
      case 'progress':{
        const previous=run.quest,lit=run.beacons,crown=run.won
        adopt(run,a)
        if(run.adventure&&previous!==run.quest){
          this.ui.toast(['','ミナから鉄を2個入手　装備を整えよう','三つの祭壇が共鳴し、北の巨像が目覚めた','巨像を撃破　星門が開いた','星竜を撃破　ミナのもとへ','星環の遺跡を踏破'][run.quest])
          enc.sound.effect(run.quest>=4?'victory':'gate')
        }else if(lit!==run.beacons)this.ui.toast('祭壇が点灯　体力 ＋30')
        else if(!crown&&run.won)this.ui.toast('星竜を撃破　熔星装備を獲得')
        if(int(b,0,2)&&b!==cfg.preset){cfg.preset=b;view.setPreset(b)}
        this.editAllowed=c===true;player.crowned=run.won
        this.ui.update()
        break
      }
      case 'block':
        if(!world.adventure&&inside(a,b,c,d))this.ui.applyBlock(a,b,c,d)
        break
      case 'return':
        player.reset()
        enc.hero.reset(player)
        this.server.send(['ready',this.seq,pose(player)])
        this.ui.toast(a==='bridge'?'風が円庭まで運んでくれた':a?'力尽きたため出発地点で復活しました':'出発地点に戻りました')
    }
  }
  tick(dt,time){
    if(!this.live)return
    const {player,run,enc}=this.ui.get()
    for(const a of this.actor.values()){
      a.update(dt,time)
      if(!this.host||!a.ready)continue
      const local=a.hero.run
      local.update(a,dt)
      a.impactSpeed=0
      a.recall=enc.area.ruins&&a.y<8?a.recall+dt:0
      if(a.recall>.4)local.hurt(8,'橋から落ちた')
      if(local.hp<=0||a.recall>.4){
        const lost=local.hp<=0
        if(lost)local.revive()
        local.immune=2;a.recall=0
        a.initial=a.ready=false;a.hero.reset(a)
        enc.visitors=this.visitors
        const link=this.lobby.seats.find(l=>l.id===a.id)
        link?.send(['return',this.revision,lost||'bridge'])
      }
    }
    this.clock+=dt
    if(this.clock<.065)return
    this.clock%=.065
    for(const l of this.lobby.seats)if(performance.now()-l.last>41000)l.close('direct')
    if(this.host){
      if(time-this.lastSync>.55){this.status();this.lastSync=time}
      const entities=[[1,pose(player),packMotion(player.motion),Math.ceil(run.hp)]]
      for(const a of enc.visitors)entities.push([a.id,pose(a),packMotion(a.motion),Math.ceil(a.hero.run.hp)])
      const data=arena(enc)
      for(const l of this.lobby.seats){
        const a=this.actor.get(l.id)
        if(a?.ready)l.send(['sync',this.revision,entities,data,stats(a)],true)
      }
    }else if(this.ready)this.server.send(['pose',this.seq,pose(player)],true)
  }
}
