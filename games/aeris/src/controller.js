import {moveFocus} from './screens.js'

const $=s=>document.querySelector(s)
const axis=x=>Math.abs(x)>.18?Math.sign(x)*((Math.abs(x)-.18)/.82)**1.48:0
const dirs=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
const padNames=['LT','B','LB','RB','Y'],keyNames=['L','Shift','Q','右','U']

// The standard Gamepad map is polled before the world-render throttle. Edge
// detection prevents one confirmation from leaking into a new screen.
export class Controller{
  constructor(get,actions){
    this.get=get;this.actions=actions
    this.was=0;this.nextPoll=0;this.last=0;this.repeat=0;this.enabled=false
    this.direction=-1;this.lastShot=0;this.index=-1
    this.mode=false;this.supported=typeof navigator.getGamepads==='function'
    if(!this.supported)return
    addEventListener('gamepadconnected',()=>this.nextPoll=0)
    addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===this.index)this.detach()})
    addEventListener('keydown',()=>this.change(false),true)
    addEventListener('pointerdown',()=>this.change(false),true)
    addEventListener('blur',()=>this.reset())
  }
  change(on){
    if(this.mode===on)return
    this.mode=on
    document.body.classList.toggle('padControl',on)
    const list=on?padNames:keyNames
    document.querySelectorAll('#abilities kbd').forEach((b,i)=>b.textContent=list[i])
    $('#quick kbd').textContent=on?'↑':'G'
    $('#journey kbd').textContent=on?'▣':'J'
    $('#equip .digit').textContent='X'
    $('#flaskHelp span').textContent=on?'十字キーの上で使用。長押し中にスティックで選び、離して変更。':'G か瓶をタップで使用。長押しして方向を選び、離すと変更。'
    const hints=on?['十字','A','B']:['← →','Enter','Esc']
    document.querySelectorAll('#menuControls kbd').forEach((b,i)=>b.textContent=hints[i])
  }
  reset(){
    const {player,flasks}=this.get()
    player.padForward=player.padRight=0
    player.padSprint=player.padDown=false
    if(this.was&1)player.setKey('Space',false)
    if(this.was&(1<<12))flasks.cancel()
    this.was=0;this.direction=-1
  }
  detach(){
    const pause=this.mode&&this.get().player.active
    this.reset()
    this.index=-1;this.change(false)
    if(pause)this.actions.menu('settings')
  }
  poll(now){
    if(!this.supported||now<this.nextPoll)return
    let pads
    try{pads=navigator.getGamepads()}catch{this.supported=false;return}
    let pad=pads[this.index]
    if(!pad?.connected){
      if(this.index!==-1)this.detach()
      pad=Array.from(pads).find(p=>p?.connected&&p.mapping==='standard')
      if(!pad){this.nextPoll=now+650;return}
      this.index=pad.index
    }
    const dt=Math.min(.05,(now-this.last)*.001)
    this.last=now
    let buttons=0
    for(let i=0;i<16;i++)if(pad.buttons[i]?.pressed||pad.buttons[i]?.value>.54)buttons|=1<<i
    const pressed=buttons&~this.was,released=this.was&~buttons
    const tap=n=>pressed&(1<<n),held=n=>buttons&(1<<n)
    const x=axis(pad.axes[0]),y=axis(pad.axes[1]),rx=axis(pad.axes[2]),ry=axis(pad.axes[3])
    this.was=buttons
    if(pressed||Math.abs(x)+Math.abs(y)+Math.abs(rx)+Math.abs(ry)>.11)this.change(true)
    const {player:p,flasks,menuPage,fitting,screen,run,fallen}=this.get()
    const actions=this.actions
    if(released&1)p.setKey('Space',false)
    if(released&(1<<12))flasks.release()
    if(!this.mode||document.hidden){p.padForward=p.padRight=0;p.padSprint=p.padDown=false;return}
    if(p.active){
      if(tap(9))return actions.menu('settings')
      if(tap(8))return actions.menu('journey')
      if(tap(13))return actions.menu('items')
      // Time gamepad holds on sampled input. A slow frame must not turn a
      // released tap into a selection while the renderer is busy.
      if(tap(12)){flasks.begin(0,0,false);this.upSince=now}
      if(held(12)&&flasks.held&&!flasks.open&&now-this.upSince>=215)flasks.expand()
      if(flasks.open){
        if(Math.hypot(rx,ry)>.33)flasks.aim(rx*58,ry*58)
        else if(Math.hypot(x,y)>.33)flasks.aim(x*58,y*58)
        p.padForward=p.padRight=0
        return
      }
      p.padForward=-y;p.padRight=x;p.padSprint=!!held(10);p.padDown=!!(held(4)&&(p.flying||p.underwater))
      p.yaw-=rx*dt*3.18*p.sensitivity
      p.pitch=Math.max(-1.48,Math.min(1.48,p.pitch-ry*dt*2.62*p.sensitivity))
      if(tap(0))p.setKey('Space',true)
      if(tap(1))actions.act('dodge')
      if(tap(3))actions.act('burst')
      if(tap(4)&&!p.padDown)actions.act('skill')
      if(tap(5))p.interact('place')
      if(tap(6)){if(!run.mortal&&p.equipment<0)p.toggleFlight();else actions.act('lock')}
      if(tap(7)||held(7)&&now>this.lastShot){
        p.interact('dig');this.lastShot=now+176
      }
      if(tap(2)){
        if(!$('#talk').hidden)actions.talk()
        else if(!run.adventure)actions.gear()
        else actions.cycle()
      }
      if(tap(11))actions.camera((p.camera+1)%3)
      if(tap(14)||tap(15))actions.select(null,tap(14)?-1:1)
      return
    }
    const dir=held(12)?0:held(13)?1:held(14)?2:held(15)?3:Math.abs(x)>Math.max(.4,Math.abs(y))?x<0?2:3:Math.abs(y)>.4?y<0?0:1:-1
    const move=dir!==-1&&(dir!==this.direction||now>=this.repeat)
    if(move)this.repeat=now+(dir===this.direction?134:355)
    this.direction=dir
    if(fallen){if(tap(0))$('#respawn').click();return}
    const confirm=$('#choice'),modal=confirm.open?confirm:fitting.dialog.open?fitting.dialog:null
    if(modal){
      if(tap(1)){modal.close('cancel');return}
      if(move)moveFocus(modal,dirs[dir])
      if(tap(0)&&modal.contains(document.activeElement))document.activeElement.click()
      return
    }
    if(fitting.active){
      if(tap(1)){fitting.close();return}
      if(rx||ry){
        fitting.spin(false);fitting.angle+=rx*dt*3
        fitting.zoom=Math.min(2.25,Math.max(.65,fitting.zoom-ry*dt*1.15))
      }
      if(tap(4))fitting.material(fitting.index-1)
      if(tap(5))fitting.material(fitting.index+1)
      if(tap(2))fitting.play('spell')
      if(tap(3))fitting.play('burst')
      if(tap(9))fitting.pause(!fitting.paused)
      if(move)moveFocus(fitting.room,dirs[dir])
      if(tap(0)&&fitting.room.contains(document.activeElement))document.activeElement.click()
      return
    }
    if(screen.active){
      if(move)screen.key({code:dirs[dir],target:document.body,preventDefault(){}})
      if(tap(0)||tap(9))$('.startDeck .cursor')?.click()
      if(tap(2))$('#titleArmory').click()
      if(tap(3))$('#tryLook').click()
      if(tap(8))$('#gear').click()
      return
    }
    if(!menuPage)return
    if(tap(9)){actions.play();return}
    if(tap(1)){actions.back();return}
    if(tap(4)||tap(5))screen.key({code:tap(4)?'BracketLeft':'BracketRight',target:document.body,preventDefault(){}})
    const el=document.activeElement
    if(ry)$('[data-page="'+menuPage+'"]').scrollTop+=ry*dt*650
    if(move){
      if(el===$('#sens')&&dir>=2){
        el.value=+el.value+(dir===2?-.1:.1)
        el.dispatchEvent(new Event('input',{bubbles:true}))
      }else moveFocus($('#panel'),dirs[dir])
    }
    if(tap(0)&&$('#panel').contains(el))el.click()
    if(tap(2)&&menuPage==='items')$('#inspectGear').click()
    if(tap(3)&&menuPage==='journey')$('#travel').click()
  }
}
