// Render a short, HUD-free demonstration with the actual AERIS renderer.
// Only the starting states, input schedule and captions are staged here.
// node showcase.mjs <output-directory> [--arts] [--proof | --audio-only]
// The release build never imports this file.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {tomes} from './src/spells.js'
import {stage} from './stage.mjs'
import {jobs,gearId,relics} from './src/catalog.js'
const args=process.argv.slice(2),dir=path.resolve(args.find(v=>!v.startsWith('--'))||'showcase')
const proof=args.includes('--proof'),mixOnly=args.includes('--audio-only')
const fps=60,framesDir=path.join(dir,'frames'),edit=path.join(dir,'edit.json')
fs.mkdirSync(framesDir,{recursive:true})
const arts=args.includes('--arts')
const settings=(arts?[
  [2.9,'dawn',0,0,'cove',0,'星環の遺跡'],
  [1.8,'bottle',0,0,'cove',0,'紅雫のポーション'],
  [2,'guard',4,16,'ruins',2,'翡翠のポーション'],
  [2,'sigil-0',0,0,'west',0,tomes[0].name],
  [2,'sigil-1',1,1,'east',1,tomes[1].name],
  [1.9,'sigil-2',2,23,'king',2,tomes[2].name],
  [1.9,'sigil-3',3,15,'north',0,tomes[3].name],
  [2.2,'sigil-4',4,16,'king',1,tomes[4].name],
  [2.8,'sigil-5',5,10,'rift',0,tomes[5].name],
  [3.1,'return',0,2,'ruins',0,'星環の遺跡']
]:[
  // duration, shot, job, material, locale, time of day, subtitle
  [3.2,'dawn',0,0,'cove',0,'琥珀の入り江'],
  [2.75,'walk',1,1,'ruins',0,'星環の遺跡'],
  [4.35,'dodge',0,0,'west',0,'極限回避と反撃'],
  [3.1,'shade',2,23,'king',2,'影縫いの舞'],
  [2.6,'vault',3,15,'north',1,'飛竜昇と急降下'],
  [2.8,'forge',4,16,'king',0,'山砕き'],
  [2.8,'spell',1,1,'east',2,'星雲回帰'],
  [4.2,'flight',5,10,'rift',0,'翠嵐の矢'],
  [3.7,'wyrm',0,22,'rift',0,'星竜アステル'],
  [3.5,'return',0,2,'ruins',0,'星環の遺跡'],
]).map(([seconds,id,job,ore,place,sky,label],i)=>({
  seconds,id,job,ore,place,sky,label,frames:Math.round(seconds*fps),
  name:jobs[job].name,en:jobs[job].en,weapon:relics[gearId(job,ore)].name,
  accent:'#'+jobs[job].glint.toString(16).padStart(6,'0'),i
}))
const {browser,page,info,finish}=await stage(proof||mixOnly?{width:768,height:432}:{width:1536,height:864})
console.log('WebGL',info)
let events=[]
try{
 if(!mixOnly){
  await page.evaluate(async fps=>{
    await document.fonts.load('700 40px Space')
    await document.fonts.load('600 24px JetBrains')
    const s=window.__rehearsal,{player:p,view:v,encounter:e}=s,r=s.run
    const output=document.createElement('canvas')
    const w=output.width=s.canvas.width,h=output.height=s.canvas.height
    const ctx=output.getContext('2d',{alpha:false})
    const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x))
    const motion=(a,b,t)=>a+(b-a)*ease(t)
    const mark=document.querySelector('#logotype svg').cloneNode(true)
    mark.setAttribute('width','1554')
    mark.setAttribute('height','477')
    const logo=new Image()
    logo.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(mark))
    await logo.decode()
    let clip,target,dodged,hit,phase,actTypes
    const key=(code,isDown)=>p.setKey(code,isDown)
    const action=name=>{if(!s.act(name))throw Error('rejected '+name)}
    const stand=(x,z,yaw=0,y=13,pitch=-.145)=>Object.assign(p,{x,z,y,yaw,pitch,grounded:true})
    window.cue=next=>{
      clip=next
      const {place,job,ore,id,sky}=clip
      const rift=place==='rift',story=place!=='cove'
      const quest=rift?3:id==='return'?5:place==='king'?2:id==='walk'?0:1
      r.beacons=quest>1?7:0
      r.kits[2].quest=quest
      r.kits[2].tier=id==='dodge'||id==='flight'?1:0
      r.mastery[2]=0
      r.victories[2]=id==='return'
      r.storyHP=r.mana=r.resonance=100
      if(s.world.rift!==rift||s.world.adventure!==story)s.changeWorld(false,rift,r,story)
      p.reset();p.sip=null
      v.hideTarget=id!=='bottle'
      e.enter(r);v.echoes.reset()
      v.setPreset(sky)
      s.camera(1)
      p.crowned=r.won
      if(id==='dodge')s.wear(3,15)
      s.wear(job,ore)
      r.mana=r.resonance=100
      target=null;dodged=hit=-1;phase=0;actTypes=[]
      if(place==='cove'){
        s.select(0);s.camera(0);p.flying=true
        stand(.5,28.8,-.12,18,-.22)
      }
      if(id==='bottle'){
        s.select(8);p.flying=false
        stand(.5,27.5,0,13,-.075)
        r.survival=true;r.hp=41;r.satchel.cool=0
      }
      if(id==='guard'){
        s.camera(2);stand(.5,8.5,Math.PI-.23,13,-.07);r.satchel.cool=r.satchel.ward=0
      }
      if(id==='walk')stand(.5,29.5,-.052)
      if(id==='return'){s.camera(2);stand(.5,8.5,Math.PI-.23,13,-.07)}
      if(place==='west'){stand(-14.2,6.5,Math.PI/2);target=e.area.list[0]}
      if(place==='east'){stand(13.3,6.5,-Math.PI/2);target=e.area.list[1]}
      if(place==='north'){stand(.5,-6.46);target=e.area.list[2]}
      if(place==='king'){stand(.5,id==='shade'?-27.15:-29.42);target=e.area.list[3]}
      if(rift){
        stand(.5,id==='flight'?18.7:15.5,0,10,.145)
        target=e.dragon
        e.cycle=id==='flight'?1.45:.82
        if(id==='wyrm')e.dragon.life=e.hp=94
      }
      if(target)e.hero.lock=target
      for(let i=0;i<7;i++)s.advance(1/fps)
      s.events.length=0
      return [p.x,p.y,p.z,target?.life]
    }
    function play(n){
      const {id,frames}=clip,t=n/fps,f=n/frames,at=value=>n===Math.round(value*fps)
      if(id==='dawn'){
        p.x=motion(-3.3,2.7,f);p.y=18.15-2*f;p.z=28.9-10*f
        p.yaw=motion(-.087,.055,f);p.pitch=motion(-.205,-.102,f)
      }else if(id==='bottle'||id==='guard'){
        if(id==='guard')p.yaw=Math.PI+motion(-.27,.19,f)
        if(at(.43)){
          s.consume('drink',id==='guard'?2:0)
          if(!p.sip)throw Error('Potion not applied')
        }
      }else if(id.startsWith('sigil-')){
        if(at(.25))action('spell')
      }else if(id==='walk'){
        if(at(.18))s.talk()
        if(at(.52))key('KeyW',true)
        if(at(1.45))key('ShiftLeft',true)
        p.yaw=motion(-.052,0,t*1.3)
        p.pitch=motion(-.14,-.07,f)
      }else if(id==='dodge'){
        if(at(.15))action('skill')
        if(dodged<0&&target.wind>0&&target.wind<.18){
          key('KeyD',true);action('dodge');key('KeyD',false)
          dodged=n
          if(!e.hero.perfect)throw Error('missed perfect evade')
        }
        if(dodged>0&&n===dodged+24)action('attack')
        if(dodged>0&&n>dodged+49&&n%6===0&&phase===0){
          if(e.hero.relay>0){s.select(3);phase=1;hit=n}
          else action('attack')
        }
        if(phase&&n===hit+43)action('burst')
      }else if(id==='shade'){
        if(at(.09))action('skill')
        if(at(.87))action('attack')
        if(at(1.24))action('burst')
      }else if(id==='vault'){
        if(at(.13))action('skill')
        if(at(.79))action('attack')
        if(at(1.28)||at(1.67)||at(2.05))action('attack')
      }else if(id==='forge'){
        if(at(.09))action('skill')
        if(at(1.07))action('burst')
      }else if(id==='spell'){
        if(at(.08))action('skill')
        if(at(1.08))action('burst')
      }else if(id==='flight'){
        if(at(.2))action('attack')
        if(at(.6))action('skill')
        if(at(1.7)){key('KeyA',true);action('dodge');key('KeyA',false)}
        if(at(2.31))action('burst')
      }else if(id==='wyrm'){
        if(at(.62)){key('KeyD',true);action('dodge');key('KeyD',false)}
        if(at(1.24))action('burst')
        if(at(2.84))action('skill')
      }else if(id==='return'){
        p.yaw=Math.PI+motion(-.29,.19,f)
        p.pitch=motion(-.092,-.039,f)
      }
      s.advance(1/fps)
      if(p.motion&&actTypes.at(-1)!==p.motion.type)actTypes.push(p.motion.type)
      if(!p.active||!v.camera.matrixWorld.elements.every(Number.isFinite))throw Error('inactive or invalid camera')
      return [r.rift,!!e.hp||e.hero.surge>0||e.area.list.some(g=>g.anger>0),p.y,p.speed,p.grounded,p.flying,s.events.splice(0).map(([,k,j])=>[k,j])]
    }
    const label=(text,x,y,font,color='#fff',tracking=0,align='left')=>{
      ctx.font=font
      ctx.fillStyle=color
      ctx.textAlign=align
      ctx.letterSpacing=tracking+'px'
      ctx.fillText(text,x,y)
    }
    const wordmark=(x,y,scale)=>{
      ctx.save();ctx.translate(x,y);ctx.scale(scale,scale)
      ctx.drawImage(logo,-30,-158,518,159)
      ctx.restore()
    }
    const jp='"Yu Gothic UI","Hiragino Kaku Gothic ProN",Meiryo,sans-serif'
    function draw(n,small){
      const {id,frames,label:title,i}=clip
      const {accent,en,name,weapon}=id==='dodge'&&phase?
        {accent:'#b4eaff',en:'RELAY',name:'交代追撃',weapon:'氷晶の槍'}:clip
      const t=n/fps,left=(frames-n-1)/fps,opening=id==='dawn',ending=id==='return'
      ctx.save()
      ctx.drawImage(s.canvas,0,0,w,h)
      ctx.scale(w/1920,h/1080)
      const shade=ctx.createLinearGradient(0,765,0,1080)
      shade.addColorStop(0,'rgba(4,9,23,0)');shade.addColorStop(1,'rgba(4,9,23,.61)')
      ctx.fillStyle=shade;ctx.fillRect(0,765,1920,315)
      const fade=opening?1-ease(t/.49):ending?1-ease(left/.84):0
      if(fade){
        ctx.globalAlpha=fade;ctx.fillStyle='#08101c';ctx.fillRect(0,0,1920,1080)
      }
      ctx.globalAlpha=ease((t-.035)/(opening?.45:.24))*ease(left/(ending?.65:.22))
      ctx.translate(0,14*(1-ease(t/.47)))
      ctx.shadowColor='#080c19';ctx.shadowBlur=11*w/1920;ctx.shadowOffsetY=2*h/1080
      if(opening||ending){
        wordmark(104,925,1.07)
        if(opening)label('WEAPON ARTS   /   4.0',126,982,'700 25px JetBrains','#bbffef',3.5)
        else label('azuret.me/aeris',108,997,'600 35px JetBrains','#9affdf',1.8)
      }else if(id.startsWith('sigil-')||id==='bottle'||id==='guard'){
        const art=id.startsWith('sigil-')
        const color=art?accent:id==='bottle'?'#ff9cab':'#86ffd9'
        const top=art?'0'+(clip.job+1)+'   /   '+en:'ALCHEMY    /    '+(id==='guard'?'JADE':'RUBY')
        ctx.fillStyle=color;ctx.fillRect(90,877,7,116)
        label(top,128,902,'600 28px JetBrains',color,3.2)
        label(title,123,983,'900 61px '+jp,'white',2.3)
        if(art){
          const span=ctx.measureText(title).width
          ctx.fillStyle=color;ctx.fillRect(152+span,940,3,48)
          label(weapon,181+span,979,'700 34px '+jp,'#fffcf1',1.2)
        }
      }else{
        const color=id==='walk'?'#92ffe5':id==='wyrm'?'#ffb689':accent
        ctx.save();ctx.translate(113,895);ctx.rotate(Math.PI/4)
        ctx.fillStyle=color;ctx.fillRect(-11,-11,22,22)
        ctx.fillStyle='#10172e';ctx.fillRect(-5,-5,10,10);ctx.restore()
        const line=id==='walk'?'THE STAR RING':id==='wyrm'?'ASTER  /  CALDERA':id==='dodge'&&phase?'RELAY  /  DRAGOON':'0'+(i-1)+'   '+en
        label(line,147,904,'600 26px JetBrains',color,3.7)
        label(id==='walk'||id==='wyrm'?title:name,97,982,'700 56px '+jp,'white',2.1)
        const span=ctx.measureText(name).width
        if(id!=='walk'&&id!=='wyrm'){
          ctx.fillStyle=color;ctx.fillRect(126+span,943,3,42)
          label(weapon,158+span,977,'700 34px '+jp,'#fffcf1',1.4)
        }
      }
      ctx.restore()
      return output.toDataURL('image/jpeg',small?.86:.956).split(',')[1]
    }
    window.shoot=([from,to,capture])=>{
      const track=[]
      for(let n=from;n<=to;n++)track.push(play(n))
      const picture=capture?draw(to,capture===1):null
      const gl=v.r.getContext(),code=gl.getError()
      if(code!==gl.NO_ERROR)throw Error('WebGL error '+code)
      return {track,picture,state:[actTypes.join('/'),target?.life,p.x.toFixed(2),p.y.toFixed(2),p.z.toFixed(2)]}
    }
  },fps)
  const pics=[]
  for(const clip of settings){
    const origin=await page.evaluate(shot=>window.cue(shot),clip)
    const checkpoints=[.11,.29,.49,.69,.86].map(f=>Math.round(f*clip.frames))
    let state
    for(let n=0;n<clip.frames;){
      const end=proof?checkpoints.find(i=>i>=n)??clip.frames-1:n
      const capture=proof?checkpoints.includes(end)?1:0:2
      const result=await page.evaluate(task=>window.shoot(task),[n,end,capture])
      n=end+1
      state=result.state
      if(checkpoints.includes(end))pics.push(result.picture)
      if(!proof)fs.writeFileSync(path.join(framesDir,String(events.length).padStart(5,'0')+'.jpg'),Buffer.from(result.picture,'base64'))
      events.push(...result.track)
    }
    if(clip.id.startsWith('sigil-')){
      assert.match(state[0],/spell/)
      assert.ok(state[1]<origin[3],clip.label+' missed its target')
    }
    console.log(clip.id,origin,'=>',state,events.length)
  }
  const sheet=await browser.newPage({viewport:{width:1600,height:settings.length*180}})
  await sheet.setContent('<style>body{margin:0;display:grid;grid-template-columns:repeat(5,1fr)}img{width:320px;height:180px}</style>'+pics.map(data=>'<img src="data:image/jpeg;base64,'+data+'">').join(''))
  await sheet.evaluate(async()=>{await Promise.all(Array.from(document.images,img=>img.decode()))})
  await sheet.screenshot({path:path.join(dir,proof?'proof.jpg':'contact.jpg'),quality:94})
  await sheet.close()
  if(!proof)fs.writeFileSync(edit,JSON.stringify({fps,settings,events}))
 }else events=JSON.parse(fs.readFileSync(edit,'utf8')).events
 if(!proof){
   assert.equal(events.length,settings.reduce((a,b)=>a+b.frames,0))
   const compiled=await build({stdin:{contents:"import {Sound} from './src/sound.js';window.FilmSound=Sound",resolveDir:process.cwd()},bundle:true,write:false,format:'iife',minify:true})
   await page.addScriptTag({content:compiled.outputFiles[0].text})
   const data=await page.evaluate(async({fps,events})=>{
     const rate=48000,frames=Math.round(events.length*rate/fps)
     const context=new OfflineAudioContext(2,frames,rate)
     let now=0
     const simulator=new Proxy(context,{get(t,key){
       if(key==='currentTime')return now
       if(key==='state')return 'running'
       const value=t[key]
       return typeof value==='function'?value.bind(t):value
     }})
     const saved=window.AudioContext
     window.AudioContext=class{constructor(){return simulator}}
     const sound=new window.FilmSound()
     sound.start()
     window.AudioContext=saved
     if(!sound.ctx)throw Error('Offline audio unavailable')
     for(let i=0;i<events.length;i++){
       now=i/fps
       const [rift,fight,y,speed,grounded,flying,effects]=events[i]
       sound.update(1/fps,{world:{rift,adventure:true},y,eyeY:y+1.6,speed,grounded,flying},fight)
       for(const [name,id] of effects)sound.effect(name,id)
     }
     const stereo=await context.startRendering()
     const a=stereo.getChannelData(0),b=stereo.getChannelData(1)
     const buf=new Uint8Array(44+frames*4),out=new DataView(buf.buffer)
     const tag=(pos,text)=>buf.set(new TextEncoder().encode(text),pos)
     const u16=(pos,n)=>out.setUint16(pos,n,true),u32=(pos,n)=>out.setUint32(pos,n,true)
     tag(0,'RIFF');u32(4,buf.length-8);tag(8,'WAVEfmt ');u32(16,16)
     u16(20,1);u16(22,2);u32(24,rate);u32(28,4*rate);u16(32,4);u16(34,16)
     tag(36,'data');u32(40,frames*4)
     let peak=0
     for(let i=0;i<frames;i++)peak=Math.max(peak,Math.abs(a[i]),Math.abs(b[i]))
     if(!Number.isFinite(peak)||peak===0)throw Error('Invalid audio')
     const gain=30500/peak
     for(let i=0;i<frames;i++){
       out.setInt16(44+4*i,Math.round(a[i]*gain),true)
       out.setInt16(46+4*i,Math.round(b[i]*gain),true)
     }
     let raw=''
     for(let i=0;i<buf.length;i+=16384)raw+=String.fromCharCode(...buf.subarray(i,i+16384))
     return btoa(raw)
   },{fps,events})
   fs.writeFileSync(path.join(dir,'mix.wav'),Buffer.from(data,'base64'))
   console.log('Ready to encode',events.length,'frames',events.length/fps,'seconds')
 }
}finally{await finish()}
