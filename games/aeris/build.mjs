import fs from 'node:fs'
import {build,transform} from 'esbuild'
const read=p=>fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n')
// Prevent the containing Next.js project's tsconfig from changing this bundle.
const js=await build({entryPoints:['src/main.js'],tsconfigRaw:{compilerOptions:{alwaysStrict:true}},bundle:true,minify:true,legalComments:'none',format:'iife',write:false,target:['es2020']})
const families=['space-grotesk','jetbrains-mono']
const fonts=families.map((n,i)=>{
  const weight=i?600:700
  const data=fs.readFileSync('node_modules/@fontsource/'+n+'/files/'+n+'-latin-'+weight+'-normal.woff2').toString('base64')
  return '@font-face{font-family:'+(i?'JetBrains':'Space')+';font-weight:'+weight+';font-display:swap;src:url(data:font/woff2;base64,'+data+') format("woff2")}'
}).join('')
const css=await transform(['style','panel','responsive','journey','hud','odyssey','fitting','front','console','combat'].map(s=>read('src/'+s+'.css')).join('\n'),{loader:'css',minify:true})
const art=css.code.replace(/asset:([a-z-]+)/g,(_,name)=>'data:image/webp;base64,'+fs.readFileSync('src/art/'+name+'.webp').toString('base64'))
const notices='Music adapted from J.S. Bach, Prelude in C major BWV 846, bars 1–11. Bach-Gesellschaft Ausgabe, vol. 14, 1866. Web Audio synthesis.\n\n'+['three',...families.map(n=>'@fontsource/'+n)].map(n=>n+'\n'+read('node_modules/'+n+'/LICENSE')).join('\n\n')
const doc=read('src/index.html').replace('/*INLINE*/',()=>fonts+art).replace('/*GAME*/',()=>js.outputFiles[0].text).replace('</body>',()=>'<script type="text/plain" id="licenses">'+notices+'</script></body>')
const dir=process.argv[2]||'dist'
fs.mkdirSync(dir,{recursive:true})
fs.writeFileSync(dir+'/AERIS.html',doc)
console.log('AERIS.html —',Buffer.byteLength(doc),'bytes')
