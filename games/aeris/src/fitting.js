import * as T from 'three'
import {Avatar} from './avatar.js'
import {Equipment} from './equipment.js'
import {ActionFX} from './actionfx.js'
import {hits,specials,finales,skillTimes,comboTime,burstTime} from './hero.js'
import {gearId,relics,jobs,perks,hex,ranks} from './catalog.js'
import {order,gem} from './armory.js'
import {itemIcon} from './relics.js'
import {tomes,spells} from './spells.js'
import {atelier,polish} from './atelier.js'

const $=s=>document.querySelector(s)
const V=T.Vector3
const limit=(x,a,b)=>Math.min(b,Math.max(a,x))
const num=n=>String(n).padStart(2,'0')
const mark=(button,state)=>button.setAttribute('aria-pressed',state)

// Read-only actor. The preview never creates an inventory, sends input
// to a peer or calls the combat controller on the live hero.
function stage(view){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.03,120)
  const u={
    uTime:{value:0},uSun:{value:new V(.54,.83,-1).normalize()},
    uNight:{value:0},uDusk:{value:.35},uRift:{value:0},
    uTint:{value:new T.Color()},uScale:{value:new T.Vector2()},uPivot:{value:new T.Vector2()}
  }
  atelier(scene,u)
  const composite=polish(view)
  const player={
    x:0,y:0,z:0,yaw:0,pitch:0,vx:0,vy:0,vz:0,role:0,equipment:0,motion:null,
    actionTime:0,slashTime:0,grounded:true,flying:false,speed:0,airJump:true,
    world:{sea:-8,get:(x,y)=>y<0?3:0}
  }
  const avatar=new Avatar(scene,u),gear=new Equipment(scene,u)
  const fx=new ActionFX({camera,actors:scene})
  // Compact the range of world-scale effects to keep the actor in view.
  fx.mesh.scale.setScalar(.68)
  fx.mesh.position.y=.22
  function dispose(){
    composite.dispose()
    const all=new Set(gear.cache.filter(Boolean))
    for(const tree of [scene,gear.overlay])tree.traverse(o=>{
      if(o.isInstancedMesh)all.add(o)
      if(o.geometry)all.add(o.geometry)
      if(o.material)all.add(o.material)
    })
    for(const resource of all)resource.dispose()
  }
  return {scene,camera,u,player,avatar,gear,fx,dispose,composite}
}

function sequence(type,job){
  const clips=[]
  let start=0
  const add=(step,duration,frames)=>{
    clips.push({type,job,step,duration,frames,dir:0,t:0,start})
    start+=duration
  }
  if(type==='spell')add(2,tomes[job].time,tomes[job].frames)
  if(type==='skill')add(2,skillTimes[job],specials[job])
  if(type==='burst')add(3,burstTime,finales[job])
  if(type==='attack')hits[job].forEach((frames,i)=>add(i,comboTime(job,i),frames))
  return {clips,loop:start?start+.76:4}
}

export class Fitting{
  constructor(view,armory){
    this.view=view
    this.armory=armory
    this.room=$('#fitting')
    this.active=false
    $('#inspectGear').onclick=()=>this.open()
    $('#lookBack').onclick=()=>this.close()
    this.table=$('#turntable')
    this.pointers=new Map()
    this.clips=Array.from(this.room.querySelectorAll('[data-clip]'))
    for(const button of this.clips)button.onclick=()=>this.play(button.dataset.clip)
    this.line=$('#fitLine i')
    this.dialog=$('#stoneDialog')
    const grid=$('#fitStones')
    $('#fitAll').onclick=()=>{
      this.dialog.append(grid)
      this.dialog.showModal()
      this.ores[this.index].focus()
    }
    this.dialog.onclose=()=>$('#fitHint').before(grid)
    this.dialog.onclick=e=>{
      if(e.target!==this.dialog)return
      const r=this.dialog.getBoundingClientRect()
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)this.dialog.close()
    }
    $('#stoneBack').onclick=()=>this.dialog.close()
    this.roles=jobs.map((job,i)=>{
      const b=document.createElement('button')
      b.dataset.fitJob=job.id
      b.dataset.tip=job.name+' ・ '+job.weapon+'  ['+(i+1)+']'
      b.style.setProperty('--swatch',hex(job.glint))
      b.append(document.createTextNode(job.name))
      b.onclick=()=>this.select(gearId(i,this.item.ore))
      $('#outfits').append(b)
      return b
    })
    this.ores=order.map((o,i)=>{
      const b=document.createElement('button')
      b.dataset.fitOre=o.id
      b.setAttribute('aria-label',o.name)
      b.dataset.tip=o.name
      const label=document.createElement('span')
      label.textContent=o.name
      b.append(gem(o),label)
      b.onclick=()=>{
        this.material(i)
        if(this.dialog.open)this.dialog.close()
      }
      $('#fitStones').append(b)
      return b
    })
    $('#previousOre').onclick=()=>this.material(this.index-1)
    $('#nextOre').onclick=()=>this.material(this.index+1)
    $('#fitPause').onclick=()=>this.pause(!this.paused)
    $('#fitSpeed').onclick=()=>this.speed(this.rate===1?.5:1)
    $('#fitSpin').onclick=()=>this.spin(!this.spinOn)
    this.orbit()
  }
  open(){
    if(this.active)return
    this.stage=stage(this.view)
    this.active=true
    this.angle=.43;this.tilt=.14;this.zoom=1;this.wide=1
    this.time=0;this.type='idle'
    this.speed(1);this.spin(false)
    this.select(this.armory.id)
    $('#shade').inert=true
    document.body.classList.add('fitting')
    this.room.hidden=false
    this.table.focus({preventScroll:true})
    this.draw(0)
  }
  close(back=true){
    if(!this.active)return
    this.active=false
    if(this.dialog.open)this.dialog.close()
    this.pointers.clear()
    this.stage.dispose()
    this.stage=null
    this.room.hidden=true
    $('#shade').inert=false
    document.body.classList.remove('fitting')
    if(back){
      this.armory.inspect(this.id)
      $('#inspectGear').focus({preventScroll:true})
    }
  }
  pause(state){
    this.paused=state
    const b=$('#fitPause')
    mark(b,state)
    b.textContent=state?'再生':'停止'
    b.setAttribute('aria-label',state?'モーションを再生':'モーションを停止')
  }
  speed(rate){
    this.rate=rate
    $('#fitSpeed').textContent=rate+'×'
    mark($('#fitSpeed'),rate!==1)
  }
  spin(on){
    this.spinOn=on
    mark($('#fitSpin'),on)
  }
  material(i){
    const ore=order[(i+order.length)%order.length]
    this.select(gearId(this.item.job,ore.id))
  }
  select(id){
    const {u,player}=this.stage
    const item=this.item=relics[id],job=jobs[item.job]
    player.equipment=this.id=id
    player.role=item.job
    this.index=order.findIndex(o=>o.id===item.ore)
    u.uTint.value.setHex(job.tint,T.LinearSRGBColorSpace)
    this.room.style.setProperty('--accent',hex(job.glint))
    this.room.dataset.gear=id
    $('#fitJob').textContent=job.name+'　/　'+ranks[item.rank]
    $('#tryTitle').textContent=item.name
    $('#fitTrait').textContent=perks[item.perk].join('　')
    $('#fitOre').textContent=order[this.index].name
    $('#fitIndex').textContent=num(this.index+1)+' / '+order.length
    this.roles.forEach((b,i)=>{
      const choice=gearId(i,item.ore)
      if(+b.dataset.item!==choice){
        b.querySelector('canvas')?.remove()
        b.prepend(itemIcon(choice))
        b.dataset.item=choice
      }
      mark(b,item.job===i)
    })
    this.ores.forEach((b,i)=>mark(b,this.index===i))
    this.play(this.type)
  }
  play(type){
    this.type=type
    const job=jobs[this.item.job]
    const {clips,loop}=sequence(type,this.item.job)
    this.sequence=clips
    this.loop=loop
    this.elapsed=0
    this.stage.player.motion=null
    this.stage.fx.events.length=0
    this.stage.gear.ribbon.history=0
    this.pause(false)
    this.room.dataset.motion=type
    for(const b of this.clips)mark(b,b.dataset.clip===type)
    $('#fitMotion').textContent={idle:job.en,attack:'四段連撃',skill:job.skill,spell:tomes[this.item.job].name,burst:job.ultimate}[type]
  }
  key(e){
    if(this.dialog.open||e.ctrlKey||e.altKey||e.metaKey)return
    const k=e.code
    if(k==='Tab'){
      const focus=[...this.room.querySelectorAll('button,[tabindex]')].filter(b=>b.offsetWidth)
      const i=focus.indexOf(document.activeElement)
      focus[(i+(e.shiftKey?-1:1)+focus.length)%focus.length].focus()
      e.preventDefault()
      return
    }
    if(k==='ArrowLeft'||k==='ArrowRight'){
      this.spin(false)
      this.angle+=k==='ArrowLeft'?.12:-.12
    }else if(k==='ArrowUp'||k==='ArrowDown'){
      this.zoom=limit(this.zoom+(k==='ArrowUp'?.1:-.1),.65,2.25)
    }else if(e.repeat)return
    else if(k==='Escape'||k==='KeyI')this.close()
    else if(k==='Space'&&!e.target.closest?.('button'))this.pause(!this.paused)
    else if(k==='KeyE')this.play('spell')
    else if(k==='KeyQ'||k==='KeyU')this.play(k==='KeyQ'?'skill':'burst')
    else if(/^Digit[1-6]$/.test(k))this.roles[+k[5]-1].click()
    else return
    e.preventDefault()
  }
  orbit(){
    const el=this.table,p=this.pointers
    const distance=()=>{
      const [a,b]=p.values()
      return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
    }
    el.onpointerdown=e=>{
      if(e.button!==0)return
      el.setPointerCapture(e.pointerId)
      p.set(e.pointerId,{x:e.clientX,y:e.clientY})
      this.spin(false)
    }
    el.onpointermove=e=>{
      const v=p.get(e.pointerId)
      if(!v)return
      const x=e.clientX,y=e.clientY
      const d=p.size>1?distance():0
      if(!d){
        this.angle+=(x-v.x)*.012
        this.tilt=limit(this.tilt+(y-v.y)*.006,-.12,.78)
      }
      v.x=x;v.y=y
      if(d)this.zoom=limit(this.zoom*distance()/d,.65,2.25)
    }
    el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>p.delete(e.pointerId)
    el.onwheel=e=>{
      e.preventDefault()
      this.zoom=limit(this.zoom*Math.exp(-e.deltaY*(e.deltaMode?.042:.0013)),.65,2.25)
    }
    el.ondblclick=()=>{this.angle=.43;this.tilt=.14;this.zoom=1}
  }
  animate(dt){
    const {fx,player:p,avatar,gear,u,camera}=this.stage
    this.time+=dt
    u.uTime.value=this.time
    fx.update(dt)
    this.elapsed=(this.elapsed+dt)%this.loop
    this.line.style.transform='scaleX('+(this.elapsed/this.loop)+')'
    const clip=this.sequence.find(c=>this.elapsed>=c.start&&this.elapsed<c.start+c.duration)
    const job=p.role,tint=jobs[job].tint
    if(clip){
      const fresh=p.motion!==clip
      const last=fresh?0:clip.t
      clip.t=(this.elapsed-clip.start)/clip.duration
      if(fresh&&clip.type!=='attack'){
        fx.add(clip.type==='spell'?'weave':clip.type==='burst'?'super':'skill',new V(0,.18,0),clip.type==='spell'?spells[p.equipment].color:tint,0,job,clip.duration)
      }
      clip.frames.forEach((f,i)=>{
        if(last>=f||clip.t<f)return
        if(clip.type==='spell'){
          const end=new V(.47,.92,-2.08)
          fx.add('magic',new V(.19,1.44,-.2),spells[p.equipment].color,0,job,i+1,0,end)
        }else if(job===1||job===5){
          fx.add(job===1?'wand':'arrow',new V(.2,1.33,0),tint,0,0,0,0,new V(.4,1,-5))
        }else fx.add('cut',new V(0,.99,0),tint,0,job,clip.step,i+1)
      })
    }
    p.motion=clip||null
    avatar.update(p,dt,this.time,true,false)
    gear.update(p,avatar,true,camera.aspect,dt,this.time,false)
  }
  draw(dt){
    const {camera,u,scene,fx}=this.stage
    const w=innerWidth,h=innerHeight,rect=this.table.getBoundingClientRect()
    const cx=rect.left+rect.width*.5,cy=rect.top+rect.height*.5
    const scale=Math.max(1,Math.min(rect.height*.78,rect.width*.75))
    u.uScale.value.set(w/scale,h/scale)
    u.uPivot.value.set(cx/w,1-cy/h)
    if(this.spinOn)this.angle+=dt*.57
    this.wide+=((this.type==='idle'?1:1.2)-this.wide)*(1-Math.exp(-dt*8))
    const distance=h*1.06/Math.tan(camera.fov*Math.PI/360)*this.wide/(scale*this.zoom)
    const r=distance*Math.cos(this.tilt)
    camera.position.set(r*Math.sin(this.angle),1+distance*Math.sin(this.tilt),-r*Math.cos(this.angle))
    camera.lookAt(0,1,0)
    camera.setViewOffset(w,h,w*.5-cx,h*.5-cy,w,h)
    camera.updateMatrixWorld()
    if(!this.paused)this.animate(dt*this.rate)
    fx.draw()
    this.view.r.info.reset()
    this.stage.composite.draw(scene,camera)
  }
}
