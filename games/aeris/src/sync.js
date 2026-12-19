import {Journey} from './journey.js'
import {q,int} from './peer.js'
import {SIZE,HEIGHT} from './world.js'

const layer=SIZE*SIZE
export function mapChunk(rows){
  if(!Array.isArray(rows)||rows.length>720||!rows.every(n=>int(n,layer*32,layer*HEIGHT*32-1)&&n%32<=16))throw Error('map')
  return rows.map(n=>[n>>>5,n%32])
}
export function loadProgress(mode){
  if(!int(mode,0,1))throw Error('mode')
  // The host sends its harbor as regular v5 block edits, including any removals.
  return new Journey({survival:mode===1,harbors:[false,false]})
}
export function stats(run){
  return [q(run.hp),q(run.food),q(run.air),run.rations,run.inventory]
}
export function applyStats(run,data){
  if(!Array.isArray(data)||data.length!==5)throw Error('stats')
  const [hp,food,air,rations,bag]=data
  if(![hp,food,air].every(n=>Number.isFinite(n)&&n>=0&&n<=100)||air>12||!int(rations,0,99)||
     !Array.isArray(bag)||bag.length!==17||!bag.every(n=>int(n,0,999)))throw Error('stats')
  const changed=(run.food<99)!==(food<99)||run.rations!==rations||bag.some((count,i)=>count!==run.inventory[i])
  if(run.hp>hp)run.flash=.35
  run.hp=hp;run.food=food;run.air=air;run.rations=rations;run.inventory=bag
  return changed
}
