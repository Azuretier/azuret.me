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
