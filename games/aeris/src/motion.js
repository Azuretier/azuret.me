import {roleOf,jobs} from './catalog.js'
import {coordinate} from './grip.js'

const pi=Math.PI
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>x*x*(3-2*x)
const step=(a,b,t)=>smooth(clamp((t-a)/(b-a)))
const mix=(x,y,t)=>x+(y-x)*t
const set=(r,x,y,z,t)=>{
  r.x=mix(r.x,x,t);r.y=mix(r.y,y,t);r.z=mix(r.z,z,t)
}
const home=[
  [-1.46,.32,-.87],[-1.03,.32,-.38],[-1.24,.42,-1.39],[-1.38,.39,-.81],[-1.14,.33,-.82],[-.96,.55,-.42]
]
// Evaluate an anticipation / contact / follow-through / recovery envelope.
// The same sample drives the articulated rig, the close-up, and the camera.
export function sample(m){
  if(!m)return null
  const {t,job,step:index,type}=m
  const spell=type==='spell',superMove=type==='burst',special=type==='skill',dodge=type==='dodge',plunge=type==='plunge'
  const frames=m.frames
  const contact=frames?.[0]??.34
  const last=frames?.at(-1)??.52
  const hold=step(0,dodge?.19:.15,t)*(1-step(dodge?.65:Math.max(.68,last),1,t))
  const side=index%2?-1:1
  const follow=step(contact-.13,contact+.14,t)
  const prep=step(0,contact*.61,t)*(1-step(contact-.13,contact+.058,t))
  let impact=0,arc=0
  for(let i=0;i<(frames?.length||0);i++){
    const at=frames[i]
    const w=superMove?.12:.18
    impact+=Math.exp(-((t-at)**2)/(w*w*.21))
    arc+=(i%2?-1:1)*step(at-w*.7,at+w*.77,t)
  }
  const swing=side*(1.83*arc-.71)*hold
  const full=superMove||index===3&&!plunge&&type!=='counter'
  const spin=full&&(job===0||job===2||job===3)?side*pi*2*step(.14,.79,t):0
  const dive=plunge?step(.3,.54,t):0
  const turn=Math.sin(m.dir||0),forward=Math.cos(m.dir||0)
  return {t,job,index,type,spell,superMove,special,dodge,plunge,hold,side,follow,prep,impact:clamp(impact),swing,spin,dive,turn,forward,full}
}

export function animate(avatar,p,pitch){
  const {hips,chest,head,limbs,grip,ribbon}=avatar
  const job=roleOf(p.equipment)
  const q=sample(p.motion)
  const angle=home[job]
  if(angle&&!p.slashTime&&!p.actionTime)grip.rotation.set(angle[0]+.5*pitch,angle[1],angle[2],'XZY')
  if(!q)return
  const {t,dodge,plunge,hold,side,follow,prep,impact,swing,spin,dive,turn,forward,superMove,special,full,index}=q
  const load=job===4?1.4:job===2?.66:1
  const bow=job===5,mage=job===1,thrust=job===3&&(index!==1||special)
  const land=plunge?step(.47,.54,t)*(1-step(.58,.87,t)):0
  const weight=.62*prep+.84*impact+.4*follow
  let crouch=(dodge?.88:plunge?.37+land:clamp(weight)*.51*load)*hold
  let twist=dodge?turn*.69:bow?.91:mage?-.47+.88*follow:thrust?-.53+1.15*follow:swing*.78
  const lean=dodge?-.94*forward:plunge?-.69+1.06*dive:bow?-.06:mage?.16*prep-.39*impact:job===4?.46*prep-.91*follow:
    thrust?-.51*follow:job===2?-.58:.16*prep-.43*follow
  if(superMove){crouch+=.45*prep;hips.position.y+=Math.sin(pi*t)*2.24}
  hips.position.y-=crouch*5.2
  hips.rotation.x=dodge?-.53*hold*forward:0
  hips.rotation.y+=twist*.31*hold+spin
  hips.rotation.z=dodge?-.66*turn*hold:0
  set(chest.rotation,lean,twist*.72,dodge?-.55*turn:.14*swing+.053*side,hold)
  head.rotation.y-=twist*.8*hold
  head.rotation.x-=lean*.46*hold
  head.rotation.z-=.13*swing
  const rise=special&&job===3||plunge&&!dive
  for(const {s,arm,elbow,thigh,knee} of limbs){
    const right=s===1
    const foot=side*s
    const stance=dodge?forward*foot*.74:plunge?(1-dive)*foot*.65:foot*(.31+follow*.11)
    thigh.rotation.x+=stance*hold+.62*crouch
    thigh.rotation.z=s*hold*(dodge?.37:.17)
    knee.rotation.x-=crouch*.97+hold*(foot===1?.1:.32)
    if(dodge){
      set(arm.rotation,.23+.55*forward*s,.31*s,.67*s,hold)
      set(elbow.rotation,1.25,0,0,hold)
      if(right)set(grip.rotation,-1.34,.22,-1.41,hold)
      continue
    }
    if(right){
      let x=1.02+.66*prep+.16*impact,y=-.18+.56*swing,z=.62-.42*swing,bend=.78-.55*impact
      let gx=-1.68+.55*pitch-.21*follow,gy=.35+.67*swing,gz=-.56+1.54*swing
      if(mage){
        x=1.44+.58*prep+.36*impact;y=.32;z=.36+.24*prep;bend=.24+.71*prep
        gx=-1.68+.52*pitch-.33*impact;gy=.53;gz=-.14+.43*Math.sin(pi*2*t)
      }else if(bow){
        x=1.38+.64*pitch+.17*prep;y=.32;z=.24;bend=.24-.14*impact
        gx=-1.52-.61*pitch;gy=1.23;gz=-.19+.23*impact
      }else if(job===4||plunge){
        const drop=plunge?dive:follow
        x=2.43-1.59*drop;y=.29;z=.45-.65*drop;bend=.63-.37*drop
        gx=-1.93-.8*drop;gy=.04;gz=-.34+.46*drop
      }else if(thrust){
        x=1.4-.85*prep+.16*impact;y=.12+.34*follow;z=.23
        bend=.83*prep+.13;gx=-2.89+.57*pitch+(rise?.82:0);gy=.06;gz=-.14
        if(rise)x+=1.24*follow
      }else if(job===2){
        x+=.43;z+=.3*side;gx-=.52;gz-=.72
      }
      set(arm.rotation,x,y,z,hold);set(elbow.rotation,bend,0,0,hold)
      set(grip.rotation,gx,gy,gz,hold)
    }else if(bow){
      set(arm.rotation,1.07+.44*pitch,-.73*prep,-.26-.61*prep,hold)
      set(elbow.rotation,1.02+.53*prep-.67*follow,.61,0,hold)
    }else if(job===4||plunge||thrust){
      set(arm.rotation,arm.rotation.x+(thrust?1.16:2.23-1.28*(plunge?dive:follow)),-.58,-.09,hold)
      set(elbow.rotation,.44+.52*prep,-.33,0,hold)
    }else{
      set(arm.rotation,mage&&full?1.88:.45-.86*follow,-.43,-.61-.38*prep,hold)
      set(elbow.rotation,.7-.52*follow,0,0,hold)
    }
  }
  if(q.spell){
    // Keep each weapon's grip solution and build the spell on top of it.
    const coil=Math.sin(2*pi*t),lift=Math.sin(pi*t)
    const roll=[.53,-.31,.84,-.46,.19,.11][job]
    const press=[.19,.12,.62,.46,1.05,.23][job]
    hips.rotation.y+=roll*coil*hold
    hips.position.y+=lift*([1.7,5.4,-1.9,-.58,1.4,2.1][job]-press*impact*3.1)
    chest.rotation.x+=(.45*prep-press*impact)*hold
    chest.rotation.z+=roll*(.4*coil-.29*prep)
    head.rotation.y-=roll*coil*hold
    for(const {s,arm,elbow,thigh,knee} of limbs){
      thigh.rotation.x+=s*(job===1?.43:press*.32)*lift+press*impact*.39
      knee.rotation.x-=lift*(job===1?.62:press*.22)+.3*impact
      if(s===1){
        arm.rotation.x+=([.59,.38,-.27,.32,.51,.04][job]*prep+.28*impact)*hold
        arm.rotation.z+=([.67,.53,.91,.22,.18,.19][job]*coil)*hold
        if(job===3)grip.rotation.y-=hold*.29
        if(job===0)grip.rotation.z+=lift*(.91-.66*follow)
      }else if(job<3){
        set(arm.rotation,job===2?.26:1.54+.43*impact,-.37+.49*coil,-.24-.65*prep,hold)
        set(elbow.rotation,.84-.7*follow,.18,.28,hold)
      }
    }
  }
  coordinate(avatar,p.motion,q,pitch)
  avatar.spark.scale.setScalar(mage?hold*(1.4+impact*.9):superMove||q.spell?hold:0)
  for(let i=0;i<ribbon.length;i++){
    const link=ribbon[i],lag=t-i*.046
    link.rotation.y+=hold*(.31*Math.sin(lag*6.3)*side+turn*.36)
    link.rotation.x-=hold*(.18+.26*Math.cos(lag*5.1))*(i===0?1:.48)
  }
  return q
}

export function palette(avatar,job){
  if(job===avatar.tint)return
  avatar.tint=job
  const role=jobs[job]
  const c=avatar.tintColor
  for(const [i,part] of avatar.parts.entries()){
    const {color}=part
    if(![0x128792,0x36d4bf,0x155364,0xff8b24,0x5ffffb].includes(color))continue
    let n=color,light=1
    if(role&&job>0){
      n=color===0xff8b24?role.tint:color===0x5ffffb||color===0x36d4bf?role.glint:role.cloak
      light=color===0x155364?.62:1
    }
    avatar.mesh.setColorAt(i,c.setHex(n,'srgb-linear').multiplyScalar(light))
  }
  avatar.mesh.instanceColor.needsUpdate=true
}
