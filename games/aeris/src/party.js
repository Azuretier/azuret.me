import {Lobby} from './lobby.js'
import {VERSION} from './link.js'
import {Peer,pose,int} from './peer.js'
import {loadProgress,stats,applyStats,mapChunk,packCell} from './sync.js'
import {trace} from './player.js'
import {validBlock,shapeOf} from './blocks.js'
import {validState,validDoorPairs,planEdit,intersectsChanges,boxesFor,canMerge,UPPER} from './shapes.js'
import {HALF,HEIGHT,MAX_SHARED_CELLS} from './world.js'
const inside=(x,y,z)=>int(x,-HALF,HALF-1)&&int(y,1,HEIGHT-1)&&int(z,-HALF,HALF-1)

// Validate the requested cell from the guest's eyes. A door or a half slab
// may be visible even though the ray to the middle of its cell misses it.
function reachable(world,p,x,y,z,item){
  const state=world.get(x,y,z)
  const dx=x-p.x,dy=y-p.eyeY,dz=z-p.z
  if(Math.hypot(dx+.5,dy+.5,dz+.5)>9)return false
  if(!state){
    if(!(world.get(x-1,y,z)||world.get(x+1,y,z)||world.get(x,y-1,z)||world.get(x,y+1,z)||world.get(x,y,z-1)||world.get(x,y,z+1)))return false
    return !trace(world,p.x,p.eyeY,p.z,dx+.5,dy+.5,dz+.5,1)
  }
  // The existing slab must expose its free half to the builder.
  if(item&&shapeOf(state)!=='slab')return false
  for(const [x0,y0,z0,x1,y1,z1] of boxesFor(world,x,y,z,state)){
    const aimY=item?(state&UPPER?y0+.0001:y1-.0001):(y0+y1)/2
    const hit=trace(world,p.x,p.eyeY,p.z,dx+(x0+x1)/2,dy+aimY,dz+(z0+z1)/2,1)
    if(hit&&hit.x===x&&hit.y===y&&hit.z===z&&hit.id===state&&(!item||canMerge(hit,item)))return true
  }
  return false
}

// The host owns the world, edits and per-player inventories. Guests send
// movement and requests, never absolute block counts or survival stats.
export class Party{
  constructor(ui){
    this.ui=ui
    this.actor=new Map()
    this.seq=0;this.guest=false;this.revision=1;this.staged=null
    this.clock=0;this.lastSync=0;this.lastStatus=''
    this.lobby=new Lobby(this)
    this.waiting=document.getElementById('waiting')
    this.paused=false
    document.addEventListener('visibilitychange',()=>this.heartbeat())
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
  get visitors(){return [...this.actor.values()].filter(p=>p.ready)}
  send(row,realtime=false){
    for(const l of this.lobby.links)l.send(row,realtime)
  }
  connected(link){
    const {run,view}=this.ui.get()
    if(link.host){
      const p=new Peer(link.id,view,run,true)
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
    if(link.host){
      this.actor.get(link.id)?.destroy()
      this.actor.delete(link.id)
      if(!unload)this.ui.toast('旅人 '+link.id+' が退出しました')
    }else if(this.guest){
      this.guest=false;this.ready=false;this.staged=null;this.server=null;this.seq=0
      for(const p of this.actor.values())p.destroy()
      this.actor.clear()
      this.ui.get().player.id=1
      if(!unload)this.ui.restore()
    }
    if(!this.live){
      clearInterval(this.keepalive)
      this.paused=false
      this.waiting.hidden=true
    }
  }
  snapshot(link){
    const {world,run,cfg}=this.ui.get()
    const count=world.edits.size+(world.harbor?.size||0)
    if(count>MAX_SHARED_CELLS){
      this.ui.toast('共有できる変更は46万ブロックまでです')
      link.close('overflow');return
    }
    const revision=this.revision
    link.send(['start',revision,VERSION,link.id,run.mode,count,cfg.preset,!!this.lobby.allow])
    let rows=[]
    for(const changes of [world.harbor||[],world.edits])for(const [cell,id] of changes){
      rows.push(packCell(cell,id))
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
    const {run}=this.ui.get()
    this.revision++;this.lastStatus=''
    for(const p of this.actor.values())p.init(run,true)
    for(const link of this.lobby.seats)this.snapshot(link)
    this.lobby.render();this.lobby.schedule(650)
  }
  status(){
    if(!this.host)return
    const {cfg}=this.ui.get()
    const packet=['settings',this.revision,cfg.preset,this.lobby.allow]
    const next=JSON.stringify(packet)
    if(this.lastStatus!==next){this.send(packet);this.lastStatus=next}
  }
  takenChanges(world,changes){
    for(const p of this.actor.values())if(p.initial&&intersectsChanges(world,changes,p))return true
    return false
  }
  block(x,y,z,id){
    if(this.host)this.send(['block',this.revision,x,y,z,id])
  }
  edit(x,y,z,item,kind=item?'place':'dig',upper=false){
    if(!this.guest||!this.ready)return
    if(!this.editAllowed){this.ui.toast('ホストが採集と建築を制限しています');return}
    this.server.send(['edit',this.seq,pose(this.ui.get().player),x,y,z,item,kind,upper])
  }
  input(action){
    if(!this.guest||!this.ready)return
    this.server.send(['act',this.seq,pose(this.ui.get().player),action])
  }
  guestEdit(p,x,y,z,item,kind,upper){
    if(!this.lobby.allow||!inside(x,y,z)||performance.now()<p.nextEdit||typeof upper!=='boolean')return
    if(kind==='place'){
      if(!validBlock(item))return
    }else if(item!==0||(kind!=='dig'&&kind!=='use'))return
    const {world,player}=this.ui.get()
    if(!reachable(world,p,x,y,z,item))return
    const plan=planEdit(world,kind,x,y,z,item,p.yaw,upper)
    if(!plan)return
    const {changes,spend,drop,count}=plan
    if(Number.isFinite(player.x)&&intersectsChanges(world,changes,player))return
    if(this.takenChanges(world,changes))return
    if(spend&&!p.run.spend(spend))return
    if(drop)for(let i=0;i<count;i++)p.run.harvest(drop)
    p.nextEdit=performance.now()+105
    for(const change of changes){
      this.ui.applyBlock(...change)
      this.block(...change)
    }
  }
  receiveGuest(l,packet){
    const [op,rev,body,act]=packet
    const p=this.actor.get(l.id)
    if(!p||rev!==this.revision)return
    if(op==='ready'&&!p.ready){
      p.ready=p.accept(body,true)
      if(!p.ready)throw Error('spawn')
      p.run.immune=1.1
      return
    }
    if(!p.ready)return
    if(op==='ping')return
    if(!p.accept(body))return
    if(op==='edit'&&packet.length===9)return this.guestEdit(p,...packet.slice(3))
    if(op!=='act')return
    if(act==='eat')p.run.eat()
    else if(typeof act==='string')p.run.recipe(act)
  }
  read(l,packet){
    if(l.host)return this.receiveGuest(l,packet)
    if(!this.guest)return
    const [op,rev,a,b,c,d,f,g]=packet
    if(op==='start'){
      if(a!==VERSION||!int(rev,1,1e8)||!int(b,2,4)||!int(d,0,MAX_SHARED_CELLS)||!int(f,0,2))throw Error('version')
      this.ready=false;this.seq=rev;this.id=b;this.editAllowed=g===true;this.paused=false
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
      if(count!==blocks.length||!validDoorPairs(blocks))throw Error('incomplete')
      next.maps[next.index]=blocks
      for(const actor of this.actor.values())actor.destroy()
      this.actor.clear()
      this.ui.arrive(next,preset)
      const {player}=this.ui.get()
      player.id=this.id
      this.ready=true;this.staged=null
      this.server.send(['ready',this.seq,pose(player)])
      this.lobby.status('参加中です。旅人 '+this.id+' として一緒に遊べます。')
      this.lobby.render()
      return
    }
    if(!this.ready)return
    const {player,run,view,cfg}=this.ui.get()
    switch(op){
      case 'away':this.paused=a===true;break
      case 'sync': {
        this.paused=false
        if(!Array.isArray(a)||a.length>4)throw Error('crowd')
        const seen=new Set()
        for(const [id,data] of a){
          if(!int(id,1,4)||id===this.id)continue
          seen.add(id)
          if(!this.actor.has(id))this.actor.set(id,new Peer(id,view,run,false))
          this.actor.get(id).accept(data)
        }
        for(const [id,actor] of this.actor)if(!seen.has(id)){actor.destroy();this.actor.delete(id)}
        const fruit=run.rations
        if(applyStats(run,b))this.ui.update()
        if(run.rations>fruit)this.ui.toast('リンゴ ＋'+(run.rations-fruit))
        break
      }
      case 'settings':
        if(int(a,0,2)&&a!==cfg.preset){cfg.preset=a;view.setPreset(a)}
        this.editAllowed=b===true
        this.ui.update()
        break
      case 'block':
        if(inside(a,b,c)&&validState(d))this.ui.applyBlock(a,b,c,d)
        break
      case 'return':
        player.reset()
        this.server.send(['ready',this.seq,pose(player)])
        this.ui.toast('力尽きたため出発地点で復活しました')
    }
  }
  tick(dt,time){
    if(!this.live)return
    if(this.waiting.hidden===this.paused)this.waiting.hidden=!this.paused
    const {player,run}=this.ui.get()
    if(this.guest&&this.ready)run.flash=Math.max(0,run.flash-dt)
    for(const a of this.actor.values()){
      a.update(dt,time)
      if(!this.host||!a.ready)continue
      const local=a.run
      local.update(a,dt)
      a.impactSpeed=0
      if(local.hp<=0){
        local.revive()
        local.immune=2
        a.initial=a.ready=false
        const link=this.lobby.seats.find(l=>l.id===a.id)
        link?.send(['return',this.revision])
      }
    }
    this.clock+=dt
    if(this.clock<.065)return
    this.clock%=.065
    for(const l of this.lobby.seats)if(performance.now()-l.last>41000)l.close('direct')
    if(this.host){
      if(time-this.lastSync>.55){this.status();this.lastSync=time}
      const entities=[[1,pose(player)]]
      for(const a of this.visitors)entities.push([a.id,pose(a)])
      for(const l of this.lobby.seats){
        const a=this.actor.get(l.id)
        if(a?.ready)l.send(['sync',this.revision,entities,stats(a.run)],true)
      }
    }else if(this.ready)this.server.send(['pose',this.seq,pose(player)],true)
  }
}
