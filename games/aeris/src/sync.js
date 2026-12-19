import {Journey} from './journey.js'
import {q,int} from './peer.js'
import {SIZE,HEIGHT} from './world.js'
import {BLOCK_COUNT} from './blocks.js'
import {validState} from './shapes.js'

// A 16-bit state plus the cell index can exceed 32 bits. Keep the packed
// number intact: 720 entries at 12 decimal digits fit in a 15 KB message.
const stride=65536,layer=SIZE*SIZE
export const packCell=(cell,state)=>cell*stride+state
export function mapChunk(rows){
  if(!Array.isArray(rows)||rows.length>720||!rows.every(n=>int(n,layer*stride,layer*HEIGHT*stride-1)&&validState(n%stride)))throw Error('map')
  return rows.map(n=>[Math.floor(n/stride),n%stride])
}
export function loadProgress(mode){
  if(!int(mode,0,1))throw Error('mode')
  // The host sends its harbor as regular block edits, including any removals.
  return new Journey({survival:mode===1,harbors:[false,false]})
}
export function stats(run){
  return [q(run.hp),q(run.food),q(run.air),run.rations,run.inventory]
}
export function applyStats(run,data){
  if(!Array.isArray(data)||data.length!==5)throw Error('stats')
  const [hp,food,air,rations,bag]=data
  if(![hp,food,air].every(n=>Number.isFinite(n)&&n>=0&&n<=100)||air>12||!int(rations,0,99)||
     !Array.isArray(bag)||bag.length!==BLOCK_COUNT+1||!bag.every(n=>int(n,0,999)))throw Error('stats')
  const changed=(run.food<99)!==(food<99)||run.rations!==rations||bag.some((count,i)=>count!==run.inventory[i])
  if(run.hp>hp)run.flash=.35
  run.hp=hp;run.food=food;run.air=air;run.rations=rations;run.inventory=bag
  return changed
}
