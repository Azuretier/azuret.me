import test from 'node:test'
import assert from 'node:assert/strict'
import {Controller} from './src/controller.js'

test('Standard gamepad respects mode, menu transitions, held triggers and disconnect',t=>{
  const buttons=Array.from({length:16},()=>({pressed:false}))
  const pad={connected:true,index:0,mapping:'standard',axes:[0,0,0,0],buttons}
  const listeners={}
  const calls=[]
  const player={active:true,pitch:0,yaw:0,sensitivity:1,camera:0,
    interact:action=>calls.push(action),toggleFlight:()=>calls.push('fly'),
    setKey:(key,on)=>calls.push([key,on])}
  const state={player,run:{survival:false},menuPage:null,fallen:false}
  const label={}
  const env={
    navigator:{getGamepads:()=>pad.connected?[pad]:[]},
    addEventListener:(name,fn)=>listeners[name]=fn,
    document:{body:{classList:{toggle(){}}},querySelector:s=>/^#(block|craft)(Next|Prev)$/.test(s)?{click:()=>calls.push(s)}:label,querySelectorAll:()=>[]}
  }
  for(const [key,value] of Object.entries(env)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
  }
  const controller=new Controller(()=>state,{
    eat:()=>calls.push('eat'),
    menu(page){state.menuPage=page;player.active=false},
    back(){state.menuPage=null;player.active=true}
  })
  let now=0
  const frame=(...held)=>{
    buttons.forEach((b,i)=>b.pressed=held.includes(i))
    controller.poll(now+=100)
  }
  frame(2,5,6,12)
  assert.deepEqual(calls,['pick','place','fly'])
  frame()
  state.run.survival=true
  frame(6,12)
  assert.deepEqual(calls,['pick','place','fly','eat'])
  frame(9)
  assert.equal(state.menuPage,'settings')
  frame(7)
  frame(1,7)
  frame(7)
  assert.equal(state.menuPage,null)
  assert.ok(!calls.includes('dig'))
  frame()
  frame(7);frame(7);frame(7)
  assert.deepEqual(calls.slice(4),['dig','dig'])
  frame(13)
  assert.equal(state.menuPage,'blocks')
  frame(7);frame(7);frame(6)
  frame(1)
  frame(8)
  assert.equal(state.menuPage,'journey')
  frame(6);frame(7)
  assert.deepEqual(calls.slice(-4),['#blockNext','#blockPrev','#craftPrev','#craftNext'])
  frame(1)
  pad.axes[1]=-1
  frame(0,10)
  assert.ok(Math.abs(player.padForward-1)<1e-9)
  assert.equal(player.padSprint,true)
  pad.connected=false
  listeners.gamepaddisconnected({gamepad:pad})
  assert.equal(state.menuPage,'settings')
  assert.equal(player.padForward,0)
  assert.equal(player.padSprint,false)
  assert.deepEqual(calls.slice(-2),[['Space',true],['Space',false]])
  assert.equal(label.textContent,'J')
})
