import assert from 'node:assert/strict'
import {chromium} from './browser.mjs'
import {openGame,saveKey} from './sandbox-browser.mjs'
import {SIZE,HALF} from './src/world.js'
import {OPEN,UPPER} from './src/shapes.js'
import {SAVE_VERSION} from './src/journey.js'

// Two support blocks lie on the spawn sightline. Only an open door should
// let the player mine and replace the nearer support after a reload.
const cell=(y,z)=>(y*SIZE+z+HALF)*SIZE+HALF
const support=cell(14,23),back=cell(14,22)
const lower=cell(14,24),upper=cell(15,24)
const door=105,glass=33,slab=41
const fixture={
  version:SAVE_VERSION,quality:'low',sound:false,camera:0,harbors:[true,true],
  slots:[1,door,glass,slab,3,5,7,8],edits:[[support,7],[back,3]]
}
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:.4})
  page.setDefaultTimeout(45000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/WebGL: INVALID/.test(m.text()))errors.push(m.text().slice(0,300))})
  await page.addInitScript(({saveKey,fixture})=>{
    if(!localStorage.getItem(saveKey))localStorage.setItem(saveKey,JSON.stringify(fixture))
  },{saveKey,fixture})
  const start=async()=>{
    await page.locator('#loading').waitFor({state:'hidden'})
    await page.tap('#start')
    await page.locator('body.playing').waitFor()
  }
  const select=id=>page.tap('#bar button[data-tile="'+id+'"]')
  const place=()=>page.tap('[data-action=place]')
  const dig=()=>page.touchscreen.tap(422,195)
  const saved=rows=>page.waitForFunction(({saveKey,rows})=>{
    const cells=new Map(JSON.parse(localStorage.getItem(saveKey)).edits)
    return rows.every(([cell,state])=>cells.get(cell)===state)
  },{saveKey,rows},{polling:150})
  const opened=[[lower,door|OPEN],[upper,door|OPEN|UPPER]]

  await openGame(page)
  await start()
  await select(door)
  await place()
  await saved([[lower,door],[upper,door|UPPER]])
  await place()
  await saved(opened)
  console.log('Two-cell door placement and opening PASS')

  await page.reload({waitUntil:'domcontentloaded'})
  await start()
  await dig()
  await saved([...opened,[support,0],[back,3]])
  console.log('Mining through an open door after reload PASS')
  await select(glass)
  await place()
  await saved([...opened,[support,glass]])
  await dig()
  await saved([...opened,[support,0]])
  await select(slab)
  await place()
  await saved([...opened,[support,slab]])
  assert.equal(await page.evaluate(()=>document.querySelector('#game').getContext('webgl2').getError()),0)
  assert.deepEqual(errors,[])
  console.log('Touch glass placement, mining and lower slab placement PASS')
}finally{await browser.close()}
