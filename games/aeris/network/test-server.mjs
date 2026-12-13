import fs from 'node:fs'
import {createServer} from 'node:http'
import {transform} from 'esbuild'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const standalone=new URL('./route.ts',import.meta.url)
const route=fs.existsSync(standalone)?standalone:new URL('../../../src/app/api/aeris/route.ts',import.meta.url)
const source=fs.readFileSync(route,'utf8')
const compiled=await transform(source,{format:'cjs',loader:'ts',target:'node22'})
const mod={exports:{}}
Function('module','exports','require',compiled.code)(mod,mod.exports,require)
export const {POST}=mod.exports
export function server(){
  return createServer(async(req,res)=>{
    if(req.url==='/api/aeris'&&req.method==='POST'){
      const request=new Request('http://'+req.headers.host+'/api/aeris',{method:'POST',headers:req.headers,body:req,duplex:'half'})
      const result=await POST(request)
      res.writeHead(result.status,Object.fromEntries(result.headers))
      res.end(await result.text())
    }else if(['/aeris','/art/aeris.html','/'].includes(req.url)){
      res.writeHead(200,{'Content-Type':'text/html; charset=UTF-8'})
      res.end(fs.readFileSync(new URL('../dist/AERIS.html',import.meta.url)))
    }else{res.writeHead(404);res.end()}
  })
}
