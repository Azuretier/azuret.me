import {existsSync} from 'node:fs'
import {chromium as engine} from 'playwright-core'

export {firefox} from 'playwright-core'

// Use a locally installed Chrome by default on desktop and the matching
// Playwright build on Linux containers without a system Chrome installation.
export const chromium={
  launch({channel,...options}={}){
    const bundled=process.env.AERIS_BROWSER==='chromium'||
      (process.platform==='linux'&&!existsSync('/opt/google/chrome/chrome'))
    const executablePath=process.env.AERIS_CHROME_PATH
    if(channel==='chrome'&&executablePath)return engine.launch({...options,executablePath})
    return engine.launch({...options,channel:channel==='chrome'&&bundled?undefined:channel})
  }
}

// Keep the file build testable when a browser only allows HTTP navigation.
export async function localGame(http){
  if(!http)return {url:new URL('./dist/AERIS.html',import.meta.url).href,close(){}}
  const {server}=await import('./network/test-server.mjs')
  const srv=server()
  await new Promise((resolve,reject)=>srv.once('error',reject).listen(0,'127.0.0.1',resolve))
  srv.unref()
  return {url:'http://127.0.0.1:'+srv.address().port+'/aeris',close:()=>srv.close()}
}
