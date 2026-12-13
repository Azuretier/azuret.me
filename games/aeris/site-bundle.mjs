import fs from 'node:fs'
import {createHash} from 'node:crypto'

const root=new URL('../../',import.meta.url)
const published=new URL('public/art/aeris.html',root)
const bundle=fs.readFileSync(new URL('dist/AERIS.html',import.meta.url))
const hash=data=>createHash('sha256').update(data).digest('hex')
if(!fs.existsSync(new URL('src/app/aeris/page.tsx',root))||!fs.existsSync(new URL('src/app/api/aeris/route.ts',root)))throw Error('Run in games/aeris inside the azuret.me repository')
if(process.argv.includes('--check')){
  if(!bundle.equals(fs.readFileSync(published)))throw Error('Outdated public/art/aeris.html. Run npm run bundle:site in games/aeris.')
  console.log('Site bundle matches build:',hash(bundle))
}else{
  fs.writeFileSync(published,bundle)
  console.log('Updated public/art/aeris.html:',hash(bundle))
}
