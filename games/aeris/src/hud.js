import {Vector3} from 'three'
// Bitmap numerals in an inline SVG stay crisp at arbitrary device pixel ratios.
// All paths below are generated from the game's own seven-row glyphs.
const digits=[
  [14,17,19,21,25,17,14],[4,12,4,4,4,4,14],[14,17,1,6,8,16,31],
  [30,1,1,14,1,1,30],[2,6,10,18,31,2,2],[31,16,30,1,1,17,14],
  [7,8,16,30,17,17,14],[31,1,2,4,8,8,8],[14,17,17,14,17,17,14],[14,17,17,15,1,2,28]
].map(rows=>rows.map((bits,y)=>{
  let p=''
  for(let x=0;x<5;x++)if(bits&(16>>x))p+='M'+x+' '+y+'h1v1h-1z'
  return p
}).join(''))
const icon=(w,h,content)=>'<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" aria-hidden="true" viewBox="0 0 '+w+' '+h+'">'+content+'</svg>'
function number(node,value){
  const txt=String(value)
  if(node.dataset.value===txt)return
  node.dataset.value=txt
  const paths=[...txt].map((c,i)=>'<path transform="translate('+(1+i*6)+' 1)" d="'+digits[+c]+'"/>').join('')
  node.innerHTML='<span class="sr">'+txt+'</span>'+icon(6*txt.length+1,9,
    '<g fill="#1b101e" stroke="#1b101e" stroke-width="1.45">'+paths+'</g><g fill="currentColor">'+paths+'</g>')
}
function sprite(rows,palette){
  const paths={}
  rows.forEach((row,y)=>[...row].forEach((c,x)=>{
    if(c!=='.')paths[c]=(paths[c]||'')+'M'+x+' '+y+'h1v1h-1z'
  }))
  return icon(rows[0].length,rows.length,Object.entries(paths).map(([c,d])=>'<path fill="#'+palette[c]+'" d="'+d+'"/>').join(''))
}
export const heart=sprite([
  '..####...####..','.#+ooo#.#ooo+#.','#+Wwrrr#rrrrro#','#oWrrrrrrrrrrr#','#orrrrrrrrrrrd#',
  '#rrrrrrrrrrrdd#','.#rrrrrrrrrdd#.','..#rrrrrrrdd#..','...#rrrrrdd#...','....#rrrdd#....','.....#rdd#.....','......#d#......','.......#.......'
],{'#':'260f23','+':'ffc8aa',W:'fff5d7',w:'ffb19d',o:'ff6360',r:'fd293f',d:'b81239'})
export const ether=sprite([
  '......###......','.....#wWg#.....','...##wWggb##...','..#wwWWgggbb#..','.#wwWWgggggbb#.','.#wWgggggggbb#.',
  '#WGgggggggcbbb#','.#wggggggccbd#.','.#bgggggcccbd#.','..#bgggccbdd#..','...##ccbdd##...','.....#bdd#.....','......###......'
],{'#':'10172d',W:'efffff',w:'91ffff',g:'2fe5ff',G:'b3ffff',b:'0386ed',c:'11beff',d:'1051a6'})
export const crest=icon(30,30,`
  <path fill="#1b1020" d="M13 0h4v1h3v2h4v2h4v3h2v15h-3v2h-4v2h-4v2h-3v1h-2v-1h-3v-2H7v-2H3v-2H0V8h2V5h4V3h4V1h3z"/>
  <path fill="#9a4927" d="M13 2h4v1h3v2h4v2h4v15h-3v2h-4v2h-4v2h-4v-2H9v-2H5v-2H2V7h4V5h4V3h3z"/>
  <path fill="#ffc54d" d="M13 1h4v1h3v2h4v2h4v14h-3v2h-4v2h-4v2h-4v-2H9v-2H5v-2H2V6h4V4h4V2h3z"/>
  <path fill="#fff6b1" d="M13 1h4v1h3v2h4v2h4v2h-5V6h-4V4h-8v2H7v2H4v11H2V6h4V4h4V2h3z"/>
  <path fill="#603142" d="M13 4h4v1h3v2h4v2h1v10h-3v2h-4v2h-6v-2H8v-2H5V9h1V7h4V5h3z"/>
  <path fill="#25213a" d="M12 6h6v2h5v10h-3v2h-4v2h-2v-2h-4v-2H7V8h5z"/>
  <path fill="#fffaad" d="M14 2h2v2h-2zM3 13h2v2H3zm22 0h2v2h-2z"/>
  <path fill="#74ffe4" d="M14 23h2v2h-2z"/>`)
const $=s=>document.querySelector(s)
function fill(node,v){
  const value='scaleX('+v.toFixed(3)+')'
  if(node.style.transform!==value)node.style.transform=value
}

export class Vitals {
  constructor(){
    this.point=new Vector3()
    this.popups=[]
    this.hp=$('#hpNo');this.mp=$('#mpNo')
    this.health=$('#health');this.wound=$('#wound');this.mana=$('#mana')
    this.ruby=$('.ruby');this.azure=$('.azure')
    this.level=$('#level');this.xp=$('#xpTrack')
    this.badge=$('#badge')
    this.badge.insertAdjacentHTML('afterbegin',crest)
    $('.rubyArt').innerHTML=heart
    $('.azureArt').innerHTML=ether
    document.querySelectorAll('.maxNo').forEach(node=>number(node,100))
    this.ruby.querySelector('.trackFrame').insertAdjacentHTML('beforeend',heart)
    this.azure.querySelector('.trackFrame').insertAdjacentHTML('beforeend',ether)
  }
  floating(labels,camera){
    if(!labels.length&&!this.popups.length)return
    const p=this.point
    let count=0
    for(const label of labels){
      const {target,type,text,age}=label
      p.copy(target).project(camera)
      if(p.z< -1||p.z>1||Math.abs(p.x)>1||Math.abs(p.y)>1)continue
      if(!this.popups[count]){
        const el=document.createElement('div')
        el.setAttribute('aria-hidden','true')
        this.popups.push(el)
        $('#hud').append(el)
      }
      const el=this.popups[count++]
      if(el.label!==label){
        el.className='pop '+type
        if(type==='damage'||type==='critical')number(el,parseInt(text.replace('✦ ','')))
        else{delete el.dataset.value;el.textContent=text}
        el.label=label
      }
      const y=(1-p.y)*innerHeight*.5-(type==='reward'?89:43)-age*56
      const x=(1+p.x)*innerWidth*.5+(type==='critical'?25:-16)*age
      const scale=1+.35*Math.sin(Math.min(1,age*5)*Math.PI)
      el.hidden=false
      el.style.opacity=Math.min(1,(.94-age)*4)
      el.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-50%) scale('+scale+')'
    }
    for(let i=count;i<this.popups.length;i++)this.popups[i].hidden=true
  }
  update(run){
    const hp=run.mortal?Math.ceil(run.hp):100,mp=Math.ceil(run.mana)
    if(this.lastHP!==hp||this.mode!==run.mortal){
      const hit=hp<this.lastHP&&this.mode===run.mortal
      this.wound.classList.toggle('recent',hit)
      this.ruby.classList.toggle('critical',hp<=25)
      this.ruby.setAttribute('aria-valuenow',hp)
      this.ruby.setAttribute('aria-valuetext',run.mortal?hp+' / 100':'クリエイティブ・無敵')
      number(this.hp,hp)
      fill(this.wound,hp/100);fill(this.health,hp/100)
      this.lastHP=hp;this.mode=run.mortal
    }
    if(this.lastMP!==mp){
      this.azure.setAttribute('aria-valuenow',mp)
      number(this.mp,mp)
      fill(this.mana,mp/100)
      this.lastMP=mp
    }
    if(this.lastXP!==run.xp){
      const percent=run.level===10?100:run.xp%100
      this.xp.setAttribute('aria-valuenow',percent)
      this.badge.setAttribute('aria-label','レベル '+run.level+'　装備を開く')
      number(this.level,run.level)
      fill(this.xp.firstElementChild,percent/100)
      this.lastXP=run.xp
    }
  }
}
