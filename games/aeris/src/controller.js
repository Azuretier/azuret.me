import {moveFocus} from './screens.js'

const $=s=>document.querySelector(s)
const axis=x=>Math.abs(x)>.18?Math.sign(x)*((Math.abs(x)-.18)/.82)**1.48:0
const dirs=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
// The standard Gamepad map is polled before the world-render throttle. Edge
// detection prevents one confirmation from leaking into a new screen.
export class Controller{
  constructor(get,actions){
    this.get=get;this.actions=actions
    this.was=0;this.nextPoll=0;this.last=0;this.repeat=0
    this.direction=-1;this.nextDig=0;this.index=-1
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
    $('#journey kbd').textContent=on?'▣':'J'
    const hints=on?['十字','A','B']:['← →','Enter','Esc']
    document.querySelectorAll('#menuControls kbd').forEach((b,i)=>b.textContent=hints[i])
  }
  reset(){
    const {player}=this.get()
    player.padForward=player.padRight=0
    player.padSprint=player.padDown=false
    if(this.was&1)player.setKey('Space',false)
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
    const {player:p,menuPage,run,fallen}=this.get()
    const actions=this.actions
    if(released&1)p.setKey('Space',false)
    if(!this.mode||document.hidden){p.padForward=p.padRight=0;p.padSprint=p.padDown=false;return}
    if(p.active){
      if(tap(9))return actions.menu('settings')
      if(tap(8))return actions.menu('journey')
      if(tap(13))return actions.menu('blocks')
      if(tap(12)&&run.survival)actions.eat()
      p.padForward=-y;p.padRight=x;p.padSprint=!!held(10);p.padDown=!!held(4)
      p.yaw-=rx*dt*3.18*p.sensitivity
      p.pitch=Math.max(-1.48,Math.min(1.48,p.pitch-ry*dt*2.62*p.sensitivity))
      if(tap(0))p.setKey('Space',true)
      if(tap(2))p.interact('pick')
      if(tap(5))p.interact('place')
      if(tap(6)&&!run.survival)p.toggleFlight()
      if(tap(7)||held(7)&&now>this.nextDig){
        p.interact('dig');this.nextDig=now+176
      }
      if(tap(11))actions.camera((p.camera+1)%3)
      if(tap(14)||tap(15))actions.select(null,tap(14)?-1:1)
      return
    }
    // Require a fresh trigger press when returning from a menu.
    this.nextDig=Infinity
    const dir=held(12)?0:held(13)?1:held(14)?2:held(15)?3:Math.abs(x)>Math.max(.4,Math.abs(y))?x<0?2:3:Math.abs(y)>.4?y<0?0:1:-1
    const move=dir!==-1&&(dir!==this.direction||now>=this.repeat)
    if(move)this.repeat=now+(dir===this.direction?134:355)
    this.direction=dir
    if(fallen){if(tap(0))$('#respawn').click();return}
    const modal=$('#choice')
    if(modal.open){
      if(tap(1)){modal.close('cancel');return}
      if(move)moveFocus(modal,dirs[dir])
      if(tap(0)&&modal.contains(document.activeElement))document.activeElement.click()
      return
    }
    if(!menuPage){
      const title=$('#titleScreen')
      if(!title.offsetWidth)return
      if(tap(8))return actions.menu('settings')
      if(move)moveFocus(title,dirs[dir])
      if(tap(0)||tap(9)){
        const el=document.activeElement
        if(el!==title&&title.contains(el))el.click()
        else $('#start').click()
      }
      return
    }
    if(tap(9)){actions.play();return}
    if(tap(1)){actions.back();return}
    const panel=$('#panel')
    if((tap(6)||tap(7))&&(menuPage==='blocks'||menuPage==='journey'&&run.survival)){
      const prefix=menuPage==='blocks'?'#block':'#craft'
      $(prefix+(tap(7)?'Next':'Prev')).click()
      return
    }
    if(tap(4)||tap(5)){
      const tabs=[...panel.querySelectorAll('[data-tab]')].filter(el=>el.offsetWidth&&!el.disabled)
      if(!tabs.length)return
      const i=tabs.findIndex(el=>el.dataset.tab===menuPage)
      const tab=tabs[(i+(tap(4)?-1:1)+tabs.length)%tabs.length]
      tab.click()
      tab.focus()
      return
    }
    const el=document.activeElement
    if(ry){
      const page=panel.querySelector('[data-page="'+menuPage+'"]')
      const scroll=page.scrollHeight>page.clientHeight?page:panel
      scroll.scrollTop+=ry*dt*650
    }
    if(move){
      if(el===$('#sens')&&dir>=2){
        el.value=+el.value+(dir===2?-.1:.1)
        el.dispatchEvent(new Event('input',{bubbles:true}))
      }else moveFocus(panel,dirs[dir])
    }
    if(tap(0)&&panel.contains(el))el.click()
  }
}
