import {inPress,dodgeTime} from './wingpress.js'
import {spells} from './spells.js'
import {spellIcon} from './icons.js'
import {Vector3} from 'three'
import {jobs,hex} from './catalog.js'
import {questName} from './expedition.js'
import {insideMark,warning} from './patterns.js'
import {grades,clock} from './trials.js'
const $=s=>document.querySelector(s)
const put=(el,t)=>{if(el.textContent!==t)el.textContent=t}
const hidden=(el,hide)=>{if(el.hidden!==hide)el.hidden=hide}
const moves=['lock','dodge','skill','spell','burst'].map(n=>$('[data-move='+n+']'))
const gauge=(el,ratio,label)=>{
  const q=Math.max(0,Math.min(100,Math.floor(ratio*100)))
  if(el.lastAmount!==q){
    el.lastAmount=q
    el.style.setProperty('--amount',q+'%')
    el.classList.toggle('dim',q<100)
  }
  put(el.querySelector('b'),label||'')
}
const tmp=new Vector3(),dist=v=>Math.round(v)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const waypoint=$('#way'),reticle=$('#aimMark'),group=$('#abilities'),quest=$('#questHud'),talk=$('#talk'),streak=$('#hits')
export function enemyFocus(enc,p){
  const pinned=enc.hero.lock
  if(pinned?.life&&!pinned.hidden)return pinned
  let nearest=null,best=19
  for(const s of enc.foes){
    if(!s.life||s.hidden||!(s.anger||s.hit||s.wind||s.down))continue
    const d=Math.hypot(p.x-s.pos.x,p.y+1-s.pos.y,p.z-s.pos.z)
    if(s.max&&s.wind&&insideMark(s,p))return s
    if(d<best){nearest=s;best=d}
  }
  return nearest
}
export function dragonHint(enc,p,armed,mobile,pad){
  const {press,hero,dragon}=enc
  const danger=press?.left>0&&inPress(press,p)
  const urgent=danger&&press.left<=dodgeTime&&!hero.dodgeCD
  const attack=pad?'RT':mobile?'タップ':'左クリック'
  const dodge=pad?'B':mobile?'回避':'Shift'
  const hint=$('#bossCue')
  hint.classList.toggle('counter',!!hero.perfect||!!dragon.down)
  hint.classList.toggle('danger',!hero.perfect&&(danger||enc.zones.length>0))
  const time=t=>(Math.ceil(t*10)/10).toFixed(1)+'秒'
  put(hint,hero.perfect?'◆ '+attack+'で反撃 '+time(hero.perfect):
    dragon.down?'BREAK　追撃 '+time(dragon.down):
    urgent?'今！ '+dodge+(mobile?'':' で回避'):
    danger?'双翼十字　帯の外へ':press?.left>0?'双翼十字　安全圏':
    press?'着地　体勢を崩そう':enc.zones.length?'落星　赤い輪の外へ':
    enc.shots.length?'火球　横に移動':!armed?'武器を装備しよう':
    pad?'胸の光を狙う　RB でスペル':mobile?'胸の光を狙って武器紋をタップ':'胸の光を狙う　右クリックでスペル')
}
export function enemyHint(enc,p,s,mobile,pad){
  const danger=s.max&&s.wind>0&&insideMark(s,p)
  const urgent=danger&&s.wind<.25&&!enc.hero.dodgeCD
  const label=enc.hero.perfect?pad?'極限回避　RT で反撃':mobile?'極限回避　タップで反撃':'極限回避　クリックで反撃':
    s.down?'BREAK　追撃のチャンス':urgent?(pad?'今、B で回避！':mobile?'今、回避！':'今、Shift で回避！'):
    danger?warning[s.pattern]:s.wind?'予兆の外に待避中':!enc.hero.lock?(pad?'LT　ロックオン':mobile?'':'L　ロックオン'):''
  const hint=$('#combatHint')
  hidden(hint,!label)
  if(label){
    put(hint,label)
    hint.classList.toggle('danger',!!danger&&!enc.hero.perfect)
  }
}
export function combatHud(enc,p,cam,armed,mobile,pad){
  const {hero:h,save:run,area}=enc,job=jobs[run.role]
  const active=armed&&p.active
  hidden(group,!active||p.flying||p.world.sea-p.y>1)
  if(!group.hidden){
    const [lock,dodge,skill,spell,burst]=moves
    const art=spells[run.relic]
    if(group.art!==art){
      group.art=art
      spell.querySelector('span').innerHTML=spellIcon(run.role)
      spell.style.setProperty('--a',hex(art.color))
      spell.dataset.tip=art.name+'　星力 '+art.cost+'　'+art.cd+' 秒'
      spell.setAttribute('aria-label',spell.dataset.tip)
      spell.dataset.name=art.name
    }
    put(spell.querySelector('kbd'),pad?'RB':run.adventure?'E':'右')
    gauge(spell,1-h.spellCD/art.cd,h.spellCD?h.spellCD.toFixed(1):run.mana<art.cost?'MP':'')
    spell.classList.toggle('dry',run.mana<art.cost)
    if(group.job!==job){
      skill.dataset.name=job.skill;burst.dataset.name=job.ultimate;lock.dataset.name='注目';dodge.dataset.name='回避'
      group.job=job
      skill.style.setProperty('--a',hex(job.glint));burst.style.setProperty('--a',hex(job.tint))
      skill.dataset.tip=job.skill+' (Q)';burst.dataset.tip=job.ultimate+' (U)'
      skill.setAttribute('aria-label',skill.dataset.tip);burst.setAttribute('aria-label',burst.dataset.tip)
    }
    gauge(dodge,1-h.dodgeCD/.66,h.dodgeCD?h.dodgeCD.toFixed(1):'')
    gauge(skill,1-h.skillCD/job.cd,h.skillCD?h.skillCD.toFixed(1):'')
    gauge(burst,run.resonance/100,h.burstCD?Math.ceil(h.burstCD)+'s':run.resonance<100?Math.floor(run.resonance)+'%':'')
    burst.classList.toggle('charged',run.resonance>=100&&!h.burstCD)
    lock.classList.toggle('active',!!h.lock)
  }
  hidden(streak,!active||h.chain<2)
  const relay=$('#relay')
  hidden(relay,!active||!h.relay)
  if(!relay.hidden){
    put(relay,(pad?'→　':mobile?'':'Tab　')+'交代追撃　'+jobs[(run.role+1)%6].name)
    relay.style.setProperty('--time',(h.relay/4.2).toFixed(2))
  }
  if(!streak.hidden)put(streak.firstElementChild,String(h.chain))
  let hasReticle=false
  if(h.lock&&active){
    tmp.copy(h.lock.pos).project(cam)
    if(tmp.z<1&&tmp.z>-1&&Math.abs(tmp.x)<1&&Math.abs(tmp.y)<1){
      hasReticle=true
      reticle.style.transform='translate('+Math.round((1+tmp.x)*innerWidth/2)+'px,'+Math.round((1-tmp.y)*innerHeight/2)+'px) translate(-50%,-50%) rotate(45deg)'
    }
  }
  hidden(reticle,!hasReticle)
  hidden(talk,!area.hint||!p.active)
  if(!talk.hidden)put(talk,(pad?'X　':mobile?'':'N　')+area.hint)
  hidden(quest,!area.ruins)
  const timer=$('#trialClock')
  hidden(timer,!run.tier)
  if(!timer.hidden)put(timer,grades[run.tier]+'　'+clock(run.kit.timer))
  if(!area.ruins||!p.active){hidden(waypoint,true);return}
  const goal=area.waypoint(p)
  const done=run.beacons.toString(2).split('1').length-1
  put($('#questNow'),questName(run)+(run.quest===1?'　'+done+'/3':''))
  const v=goal?.pos
  if(!v){
    hidden(waypoint,true);put($('#questSub'),'遠征完了　◆ '+run.kit.coin+' 星貨')
    return
  }
  const x=v.x-p.x,z=v.z-p.z,d=dist(Math.hypot(x,z))
  const where=d<4?'すぐ近く':Math.abs(x)>Math.abs(z)?(x<0?'西':'東'):(z<0?'北':'南')
  put($('#questSub'),goal.name+'　'+where+' '+d+' m')
  hidden(waypoint,d<4||!!h.lock||!!area.hint&&goal.pos===area.npc)
  if(waypoint.hidden)return
  tmp.copy(v);tmp.y+=goal.king?3.75:1.86;tmp.project(cam)
  let px=(1+tmp.x)*innerWidth*.5
  if(tmp.z>=1)px=x*Math.cos(p.yaw)-z*Math.sin(p.yaw)<0?0:innerWidth
  const y=tmp.z>1?innerHeight*.49:clamp((1-tmp.y)*innerHeight*.5,Math.min(120,innerHeight*.39),innerHeight*.64)
  put(waypoint.firstElementChild,px<30?'◀':px>innerWidth-30?'▶':'◆')
  put(waypoint.lastElementChild,d+' m')
  waypoint.style.transform='translate('+Math.round(clamp(px,28,innerWidth-28))+'px,'+Math.round(y)+'px) translate(-50%,-50%)'
}
