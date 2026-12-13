// Render the actual GLBs with neutral lighting, outside the game.
import fs from 'node:fs'
import {chromium} from './browser.mjs'
import {build} from 'esbuild'
import {jobs,relics} from './src/catalog.js'
import {tonics} from './src/elixirs.js'
const dir=process.argv[2]||'asset-kit'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const data=[
  ...['wood','staff','dagger-23','spear-15','hammer-16','bow-10'].map((id,i)=>{
    const g=relics.find(r=>r.id===id)
    return [id,g.name,jobs[g.job].id.toUpperCase(),g.color||'#ffcc6c',-.32,-.08,i===5?-.28:-.56]
  }),
  ...jobs.map((j,i)=>[i?'hero-'+j.id:'cove-ranger',j.name,j.en,'#'+j.tint.toString(16),-.38,.13,0]),
  ['mina','記録官ミナ','MINA','#59ffdf',-.25,.09,0],
  ['sentinel','祭壇の番人','SENTINEL','#78ccff',-.37,.08,0],
  ['colossus','崩星の巨像','COLOSSUS','#ff9c60',-.32,.12,0],
  ['aster','星竜アステル','ASTER','#b086ff',-.24,.05,0],
  ['lantern-spirit','灯霊','LANTERN SPIRIT','#ffe488',.49,.19,0],
  ...['ruby','tide','jade','dawn'].map((id,i)=>['potion-'+id,tonics[i].name,'ALCHEMY   /   '+id.toUpperCase(),tonics[i].color,-.22,.12,-.16])
]
const enc=s=>fs.readFileSync(s).toString('base64')
const font=enc('node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2')
const bundle=await build({stdin:{contents:`
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
window.display=async (data)=>{
 const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
 const scene=new T.Scene()
 const camera=new T.OrthographicCamera(-1,1,1,-1,.01,120)
 camera.position.set(0,0,50)
 scene.add(new T.HemisphereLight(0xfffaff,0xd7b6e7,1.68))
 function key(c,p,x,y,z){
    const sun=new T.DirectionalLight(c,p)
    sun.position.set(x,y,z);scene.add(sun)
 }
 key(0xfff5dd,2.65,-4,7,6)
 key(0x91caff,2.3,4,3,-4)
 key(0xffccb5,.65,3,-3,4)
 for(const [file,_,__,___,yaw,pitch,roll,src] of data){
    const cv=document.querySelector('#'+file)
    const w=cv.clientWidth,h=cv.clientHeight
    cv.width=2*w;cv.height=2*h
    r.setSize(2*w,2*h,false)
    const model=await new GLTFLoader().parseAsync(Uint8Array.from(atob(src),v=>v.charCodeAt(0)).buffer,'')
    const root=model.scene
    root.rotation.set(pitch,yaw,roll,'ZXY')
    const all=new T.Group()
    all.add(root)
    if(model.animations.length){
      const mixer=new T.AnimationMixer(root)
      mixer.clipAction(model.animations[0]).play()
      mixer.setTime(file==='aster'?.12:.09)
    }
    const box=new T.Box3().setFromObject(all,true)
    const d=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3())
    root.position.sub(center)
    all.scale.setScalar(Math.min(2*w/h/d.x,2/d.y)*(file==='lantern-spirit'?.84:.91))
    scene.add(all)
    camera.right=w/h;camera.left=-w/h;camera.updateProjectionMatrix()
    r.render(scene,camera)
    cv.getContext('2d').drawImage(r.domElement,0,0)
    scene.remove(all)
 }
 r.dispose()
}`,resolveDir:process.cwd()},bundle:true,format:'iife',minify:true,write:false})
try{
  const p=await b.newPage({viewport:{width:1920,height:1650}})
  p.on('pageerror',e=>{throw e})
  await p.setContent(`<style>
  @font-face{font-family:Space;src:url(data:font/woff2;base64,${font})}
  *{box-sizing:border-box}
  body{margin:0;background:radial-gradient(ellipse at 14% 0%,#34233b,transparent 64%),linear-gradient(160deg,#111223,#0b0b19);color:#fff2d3;font:700 20px Space,"Yu Gothic",sans-serif;padding:28px 52px}
  header{height:105px;display:flex;align-items:center;gap:26px;letter-spacing:.17em}
  h1{font-size:54px;letter-spacing:.16em;margin:0}
  header b{flex:1;height:1px;background:#d99d506e}
  header span{font-size:19px;color:#ffce74}
  header svg{width:55px}
  main,footer{display:grid;grid-template-columns:repeat(6,1fr);gap:15px;margin:0 0 15px}
  footer{grid-template-columns:1fr 1fr 1fr 2fr 1fr}
  aside{display:grid;grid-template-columns:repeat(4,1fr);gap:15px}
  aside section{height:267px}
  aside canvas{height:155px}
  section{height:388px;position:relative;text-align:center;background:radial-gradient(ellipse at 50% 38%,color-mix(in srgb,var(--tone) 13%,transparent),transparent 65%),linear-gradient(145deg,#ffffff09,transparent),#121125;border:1px solid #ffffff19;padding:16px 10px}
  section:before,section:after{content:'';position:absolute;width:28px;height:28px;top:-1px;left:-1px;border:solid var(--tone);border-width:2px 0 0 2px}
  section:after{top:auto;right:-1px;bottom:-1px;left:auto;transform:rotate(180deg)}
  canvas{width:100%;height:274px;display:block;filter:drop-shadow(0 14px 10px #0303189c)}
  strong{font-size:24px;letter-spacing:.1em;display:block;margin:14px 0 7px}
  small{color:var(--tone);font-size:14px;letter-spacing:.22em}
  </style>
  <header>${fs.readFileSync(dir+'/crest.svg')}<h1>AERIS</h1><b></b><span>RELICS  /  CHARACTERS  /  ALCHEMY</span></header>
  <main>${data.map(([file,title,en,tone],i)=>(i===12?'</main><footer>':i===17?'</footer><aside>':'')+'<section style="--tone:'+tone+'"><canvas id="'+file+'"></canvas><strong>'+title+'</strong><small>'+en+'</small></section>').join('')}</aside>`)
  await p.addScriptTag({content:bundle.outputFiles[0].text})
  await p.evaluate(async files=>{await document.fonts.ready;await window.display(files)},data.map(row=>[...row,enc(dir+'/'+row[0]+'.glb')]))
  await p.screenshot({path:dir+'/preview.jpg',quality:97})

}finally{await b.close()}
