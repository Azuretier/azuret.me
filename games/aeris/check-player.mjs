import assert from 'node:assert/strict';
import {Player} from './src/player.js';
import {generate, SIZE, HEIGHT, HALF} from './src/world.js';
import {World} from './src/mesh.js';

globalThis.window = new EventTarget();
globalThis.document = new EventTarget();
const canvas = Object.assign(new EventTarget(), {clientWidth: 1366, clientHeight: 650});
const emit = (target, type, data = {}) => target.dispatchEvent(Object.assign(new Event(type, {cancelable:true}), data));
canvas.requestPointerLock = () => {
  document.pointerLockElement = canvas;
  emit(document, 'pointerlockchange');
};
document.exitPointerLock = () => {
  document.pointerLockElement = undefined;
  emit(document, 'pointerlockchange');
};
function fixture(floor = 10) {
  const blocks = new Map();
  const actions = [], selections = [], picked = [], flight = [], pauses = [];
  const world = {spawn:[0.5,floor+1,0.5], height:64, half:104, sea:5.72,
    get: (x,y,z) => {
      assert(x>=-104 && x<104 && z>=-104 && z<104 && y>=0 && y<64, 'out of bounds lookup');
      return blocks.get([x,y,z].join(',')) ?? (y<=floor ? 1 : 0);
    },
    set: (x,y,z,id=2) => blocks.set([x,y,z].join(','), id),
  };
  const player = new Player({canvas,world,
    onAction(type,x,y,z,id){
      actions.push([type,x,y,z,id]);
      world.set(x,y,z,type==='dig'?0:3);
    },
    onPause:()=>pauses.push(1),
    onPick:(id)=>picked.push(id),
    onFlight:f=>flight.push(f),
    onSelect:(...args)=>selections.push(args)
  });
  player.start();
  return {world,p:player,actions,selections,picked,flight,pauses};
}
const tick = (p,n,hz=60) => {for(let i=0;i<n;i++) p.update(1/hz)};
{
  const {p,actions}=fixture();
  p.survival=true;
  emit(window,'keydown',{code:'KeyF'});
  assert(!p.flying,'flight is unavailable in survival');
  p.setKey('Space',true);
  p.setKey('Space',false);
  tick(p,15);
  const velocity=p.vy;
  p.setKey('Space',true);
  p.setKey('Space',false);
  tick(p,1);
  assert(p.vy<velocity,'a second jump while airborne must not give extra height');
  tick(p,60);
  assert(p.grounded);
  emit(window,'keydown',{code:'KeyC'});
  assert.deepEqual(actions,[]);
  p.destroy();
}
{
  const w=new World([]);
  assert.equal(w.edit(0,0,0,0),false);
  assert.equal(w.edit(-HALF,HEIGHT-1,HALF-1,8),true);
  assert.equal(w.edit(HALF,HEIGHT-1,HALF-1,8),false);
  const restored=new World([...w.edits]);
  assert.deepEqual(restored.spawn,w.spawn);
  assert.equal(restored.get(-HALF,HEIGHT-1,HALF-1),8);
  assert.deepEqual(restored.lights,w.lights);
  // Swim to the low tread, climb the pier and pass through the arch without flight.
  const p=new Player({world:restored,canvas});
  p.start(false);
  Object.assign(p,{x:-12.5,y:restored.sea-1.24,z:.5,grounded:false});
  p.setKey('Space',true);
  p.setKey('KeyW',true);
  tick(p,360);
  assert(!p.flying && p.y>=12 && p.z< -15,'swim from the inlet into the courtyard');
  p.destroy();
}
{
  const {p,actions}=fixture();
  const near=(x,y)=>assert(Math.abs(x-y)<1e-8, x+' vs '+y);
  const sample=(movementX,movementY=0)=>({movementX,movementY});
  const move=(x,y)=>emit(document,'mousemove',sample(x,y));
  const initial=p.pitch;
  move(680,370); move(2,1); move(-680,-370); move(4,1);
  near(p.yaw,-6*.0022);
  near(p.pitch,initial-2*.0022);
  move(NaN,Infinity);
  document.pointerLockElement=null;
  move(-640,310);
  near(p.yaw,-6*.0022);
  emit(document,'pointerlockchange');
  p.start();
  move(173,192);
  near(p.yaw,-6*.0022);
  move(-6,-2);
  near(p.yaw,0);
  near(p.pitch,initial);
  // A large total composed of genuine small samples must still work.
  function batch(list){
    const a=new Event('pointermove');
    const b=new Event('mousemove');
    Object.assign(a,{pointerType:'mouse',getCoalescedEvents:()=>list});
    Object.defineProperty(b,'timeStamp',{value:a.timeStamp});
    Object.assign(b,sample(list.reduce((sum,item)=>sum+item.movementX,0)));
    document.dispatchEvent(a);
    document.dispatchEvent(b);
  }
  batch(Array.from({length:16},()=>sample(22)));
  near(p.yaw,-352*.0022);
  batch([sample(3),sample(730),sample(-1)]);
  near(p.yaw,-354*.0022);
  emit(document,'fullscreenchange');
  move(75);move(2);
  near(p.yaw,-356*.0022);
  // A rejected warp must not be interpreted as the first part of a fast
  // turn. Some platforms split a recenter jump across two mouse messages.
  emit(window,'resize');
  const locked=p.yaw;
  move(191,197);move(80,49);
  near(p.yaw,locked);
  move(4,1);
  near(p.yaw,locked-4*.0022);
  emit(window,'resize');
  batch([sample(204),sample(101),sample(-2)]);
  near(p.yaw,locked-2*.0022);
  // Sustained, intentional quick turns still work without a slow lead-in.
  emit(window,'resize');
  for(let i=0;i<6;i++)move(120);
  assert(p.yaw<locked-470*.0022);
  p.stop();
  p.start(false);
  const drag=clientX=>emit(window,'pointermove',{pointerId:7,clientX,clientY:320});
  emit(canvas,'pointerdown',{pointerId:7,clientX:676,clientY:320,button:0});
  const yaw=p.yaw;
  drag(5);drag(673);drag(676);
  near(p.yaw,yaw-3*.003);
  emit(window,'resize');
  drag(690);
  emit(window,'pointerup',{pointerId:7});
  near(p.yaw,yaw-3*.003);
  assert.equal(actions.length,0);
  p.destroy();
}
{
  const original=canvas.requestPointerLock;
  let raw=0,normal=0;
  canvas.requestPointerLock=opts=>{
    if(opts?.unadjustedMovement){
      raw++;
      return Promise.reject(new DOMException('raw input unavailable','NotSupportedError'));
    }
    normal++;
    original();
  };
  const {p}=fixture();
  await Promise.resolve();
  assert(p.locked);
  p.stop();
  p.start();
  p.stop();
  await Promise.resolve();
  assert.equal(raw,2);
  assert.equal(normal,1,'a late fallback must not re-lock the mouse after pause');
  p.destroy();
  canvas.requestPointerLock=original;
}
for(const hz of [5, 20, 30, 60, 90, 120, 144, 240]){
  const {world:w,p} = fixture();
  assert(p.grounded);
  assert(p.active&&p.locked);
  tick(p,hz,hz);
  assert.equal(p.y,11);
  w.set(0,11,-2);
  p.setKey('KeyW',true);
  tick(p,hz,hz);
  assert.equal(p.z,-1+.304);
  p.setKey('Space',true);
  p.setKey('Space',false);
  tick(p,Math.max(1,Math.round(hz*.38)),hz);
  assert(p.y>12 && p.y<12.5,'one block jump height');
  tick(p,hz,hz);
  assert(p.z < -3 && p.y===11);
  p.setKey('KeyW',false);
  p.reset();
  w.set(0,13,0);
  p.setKey('Space',true);
  for(let i=0;i<hz;i++){
    p.update(1/hz);
    assert(p.y<=11.2 && p.y>=11);
  }
  p.reset();
  p.toggleFlight();
  p.setKey('ShiftLeft',true);
  p.setKey('KeyD',true);
  tick(p,hz*8,hz);
  assert.equal(p.x,104-.304);
  p.setKey('KeyD',false);
  p.setKey('Space',true);
  tick(p,hz*8,hz);
  assert.equal(p.y,76);
  p.setKey('Space',false);p.setKey('KeyQ',true);
  tick(p,hz*8,hz);
  assert.equal(p.y,11);
  p.destroy();
}
{
  const {p,world:w,actions,picked,selections,flight,pauses} = fixture();
  p.pitch=0;
  w.set(0,12,-8);
  p.update(0);
  assert.deepEqual(p.target, {x:0,y:12,z:-8,nx:0,ny:0,nz:1,id:2});
  assert(p.interact('pick')); assert.deepEqual(picked,[2]);
  assert(p.interact('place')); assert.deepEqual(actions.at(-1),['place',0,12,-7,2]);
  assert(p.interact('dig')); assert.deepEqual(actions.at(-1),['dig',0,12,-7,3]);
  assert(p.interact('dig')); assert.equal(p.target,null);
  p.pitch=-Math.PI/2; p.update(0);
  assert.deepEqual(p.target, {x:0,y:10,z:0,nx:0,ny:1,nz:0,id:1});
  assert(!p.interact('place'));
  p.y=12; assert(p.interact('place')); assert.equal(w.get(0,11,0),3);
  p.reset(); assert.equal(p.y,12);
  p.yaw=-Math.PI/2; p.pitch=0; w.set(5,13,0);
  emit(document,'mousedown',{button:2});
  assert.equal(w.get(4,13,0),3);
  tick(p,60);
  assert.equal(w.get(1,13,0),3);
  assert.equal(w.get(0,13,0),0);
  emit(document,'mouseup',{button:2});
  emit(window,'keydown',{code:'Digit6'});
  emit(window,'keydown',{code:'KeyF'});
  emit(window,'keydown',{code:'KeyF',repeat:true});
  emit(canvas,'wheel',{deltaY:-105});
  assert.deepEqual(flight,[true]); assert(p.flying);
  assert.deepEqual(selections,[[5],[null,-1]]);
  document.exitPointerLock();
  assert(!p.active && !p.locked); assert.equal(pauses.length,1);
  p.start(false);
  emit(canvas,'pointerdown',{pointerId:1,clientX:0,clientY:0,button:0});
  emit(window,'pointerup',{pointerId:1});
  assert.equal(w.get(1,13,0),0);
  emit(canvas,'pointerdown',{pointerId:1,clientX:0,clientY:0,button:0});
  emit(window,'pointermove',{pointerId:1,clientX:50,clientY:10});
  emit(window,'pointerup',{pointerId:1});
  assert.equal(w.get(2,13,0),3);
  assert(p.pitch<0);
  emit(window,'blur'); assert.equal(pauses.length,2);
  p.destroy();
}
{
  const {p,world:w} = fixture(0);
  p.pitch=-Math.PI/2;
  assert(!p.interact('dig'),'indestructible floor');
  assert(p.underwater);
  p.setKey('Space',true);
  tick(p,180);
  assert(p.y>4 && !p.underwater);
  p.setKey('KeyQ',true); p.setKey('Space',false);
  tick(p,120); assert.equal(p.y,1);
  for(let z=-2;z>=-10;z--) for(let y=1;y<=5;y++) w.set(0,y,z);
  p.setKey('KeyQ',false); p.setKey('Space',true); p.setKey('KeyW',true);
  tick(p,120); assert(p.y>=6 && p.z< -2,'swim out of lagoon');
  p.destroy();
}
{
  const {blocks,spawn} = generate();
  const world={spawn,height:HEIGHT,half:HALF,sea:5.72,get:(x,y,z)=>blocks[(y*SIZE+z+HALF)*SIZE+x+HALF]};
  const p=new Player({world,canvas});p.start();
  assert.deepEqual([p.x,p.y,p.z],spawn);
  console.log('spawn', spawn, 'ray',p.target,'grounded',p.grounded);
  let r=5812;
  function rand(){r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296;}
  const keys=['KeyW','KeyW','KeyW','KeyD','KeyA','Space','ShiftLeft','KeyS','KeyQ'];
  for(let n=0;n<50000;n++) {
    if(rand()<.08) p.yaw+=rand()*1.5-.75;
    if(rand()<.003) p.toggleFlight();
    if(rand()<.05) p.setKey(keys[Math.floor(rand()*keys.length)],rand()<.68);
    p.update(rand()*.15);
    assert(!p._solid(p.x,p.y,p.z),'collision on frame '+n);
    assert(Number.isFinite(p.x+p.y+p.z+p.eyeY+p.speed));
  }
  p.destroy();
}
console.log('All player checks passed');
