import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera} from 'three'
import {Journey} from './src/journey.js'
import {World} from './src/mesh.js'
import {pose,validPose} from './src/peer.js'
import {VERSION} from './src/link.js'
import {mapChunk,applyStats,loadProgress,packCell} from './src/sync.js'
import {SIZE,HEIGHT,HALF} from './src/world.js'

// Exercise the same ordered packet handlers as WebRTC, without a signalling server.
globalThis.location={protocol:'http:'}
globalThis.window=globalThis
globalThis.addEventListener=()=>{}
globalThis.innerWidth=800
globalThis.innerHeight=600
const element=()=>({append(){},remove(){},replaceChildren(){},style:{},classList:{toggle(){}}})
globalThis.document={createElement:element,getElementById:element,addEventListener(){}}
const {Party}=await import('./src/party.js')
const index=(x,y,z)=>(y*SIZE+z+HALF)*SIZE+x+HALF

function client(survival){
  const world={spawn:[.5,10,.5],sea:5,height:HEIGHT,half:HALF,edits:new Map(),
    get(x,y,z){return this.edits.get(index(x,y,z))??(y===9?5:0)}}
  const view={world,actors:new Group(),camera:new PerspectiveCamera(),setPreset(){}}
  const player={x:.5,y:10,z:.5,yaw:0,pitch:0,speed:0,grounded:true,flying:false,actionTime:0,
    reset(){this.y=10},intersectsBlock(){return false}}
  const state={run:new Journey({survival}),world,view,player,cfg:{preset:0}}
  let solo
  const party=new Party({
    get:()=>state,toast(){},update(){},
    applyBlock(x,y,z,id){world.edits.set(index(x,y,z),id)},
    stash(){solo=state.run},
    restore(){state.run=solo},
    arrive(run){state.run=run;world.edits=new Map(run.maps[run.index])}
  })
  return party
}
function join(host,id){
  const guest=client(false)
  const server={host:false,live:true,last:performance.now(),send(packet){host.read(seat,structuredClone(packet));return true}}
  const seat={id,host:true,live:true,last:performance.now(),send(packet){guest.read(server,structuredClone(packet));return true}}
  guest.lobby.links.add(server)
  guest.connected(server)
  host.lobby.links.add(seat)
  host.connected(seat)
  return guest
}
test('A guest reconstructs edited harbors and older islands from unique snapshot cells',()=>{
  for(const harbor of [true,false]){
    const host=client(harbor),guest=client(false)
    const world=host.ui.get().world=new World([],harbor)
    if(harbor){
      assert.equal(world.get(2,28,-16),8)
      assert.ok(world.edit(2,28,-16,0))
    }
    assert.ok(world.edit(32,52,20,32))
    assert.ok(world.edit(33,52,20,17))
    const server={send(){}}
    guest.connected(server)
    host.snapshot({id:2,send(packet){guest.read(server,structuredClone(packet));return true}})
    const {run}=guest.ui.get()
    const rows=run.maps[run.index]
    assert.equal(new Set(rows.map(([cell])=>cell)).size,rows.length)
    if(harbor)assert.equal(new Map(rows).get(index(2,28,-16)),0)
    assert.equal(run.harbors[run.mode],false)
    const received=new World(rows,run.harbors[run.mode])
    assert.deepEqual(received.blocks,world.blocks)
  }
})
test('Four players share edits with host approval, separate inventories and per-mode visits',()=>{
  const host=client(true)
  host.lobby.state='host'
  const h=host.ui.get()
  for(let i=0;i<721;i++)h.world.edits.set(SIZE*SIZE+i,i%33)
  const guests=[2,3,4].map(id=>join(host,id))
  assert.equal(host.visitors.length,3)
  host.tick(.08,1)
  for(const guest of guests){
    assert.equal(guest.actor.size,3)
    assert.deepEqual(guest.ui.get().world.edits,h.world.edits)
    assert.equal(guest.ui.get().run.survival,true)
  }
  const [guest,other]=guests
  const g=guest.ui.get()
  guest.server.send(['edit',1,pose(g.player),0,9,-2,0])
  assert.equal(h.world.get(0,9,-2),5)
  host.lobby.allow=true
  host.status()
  guest.edit(0,9,-2,0)
  assert.equal(h.world.get(0,9,-2),0)
  guest.input('planks')
  host.tick(.08,2)
  assert.equal(g.run.inventory[7],4)
  assert.equal(other.ui.get().run.inventory[7],0)
  assert.equal(h.run.inventory[7],0)
  host.actor.get(2).nextEdit=0
  guest.edit(0,9,-2,7)
  assert.equal(other.ui.get().world.get(0,9,-2),7)
  host.lobby.schedule=()=>{}
  for(const survival of [false,true]){
    h.run.survival=survival
    host.change()
    host.tick(.08,3)
    assert.equal(g.run.survival,survival)
    assert.equal(g.run.inventory[7],survival?3:0)
  }
  guest.disconnected(guest.server)
  assert.equal(g.run.survival,false)
  assert.equal(g.run.inventory[7],0)
  assert.equal(g.view.actors.children.length,0)
})
test('The host crafts and spends block 32 for one guest and shares the block with everyone',()=>{
  const host=client(true)
  host.lobby.state='host'
  host.lobby.allow=true
  const guest=join(host,2),other=join(host,3)
  const visitor=host.actor.get(2),bag=visitor.run.inventory
  const g=guest.ui.get(),h=host.ui.get(),o=other.ui.get()
  assert.equal(bag.length,33)
  visitor.run.harvest(3)
  visitor.run.harvest(4)
  guest.input(['mosaic'])
  guest.input('unknown')
  assert.deepEqual([bag[3],bag[4],bag[32]],[1,1,0])
  guest.input('mosaic')
  guest.input('mosaic')
  host.tick(.08,1)
  assert.deepEqual([bag[3],bag[4],bag[32]],[0,0,2])
  assert.equal(g.run.inventory[32],2)
  other.edit(0,10,-2,32)
  assert.equal(h.world.get(0,10,-2),0)
  guest.edit(0,10,-2,32)
  host.tick(.08,2)
  for(const state of [h,g,o])assert.equal(state.world.get(0,10,-2),32)
  assert.deepEqual([h.run.inventory[32],g.run.inventory[32],o.run.inventory[32]],[0,1,0])
})
test('Six-bit snapshots preserve the last cell and reject unused IDs, as do live edits',()=>{
  const first=SIZE*SIZE,last=first*HEIGHT-1
  assert.equal(packCell(first,32),first*64+32)
  assert.deepEqual(mapChunk([first*64,last*64+32]),[[first,0],[last,32]])
  const host=client(false)
  host.lobby.state='host'
  host.lobby.allow=true
  const guest=join(host,2)
  for(const invalid of [33,63,1.5]){
    assert.throws(()=>mapChunk([first*64+invalid]),/map/)
    guest.edit(0,10,-2,invalid)
    assert.equal(host.ui.get().world.get(0,10,-2),0)
    guest.read(guest.server,['block',guest.seq,0,10,-2,invalid])
    assert.equal(guest.ui.get().world.get(0,10,-2),0)
  }
})
test('Host rejects survival flight, derives visitor fall damage and respawns on death',()=>{
  const host=client(true)
  host.lobby.state='host'
  const guest=join(host,2)
  const visitor=host.actor.get(2)
  const p=guest.ui.get().player
  assert.equal(visitor.accept(pose({...p,flying:true})),false)
  visitor.run.immune=0
  for(const y of [14,18,15,12,10])assert.ok(visitor.accept(pose({...p,y,grounded:y===10})))
  host.tick(.08,1)
  assert.ok(guest.ui.get().run.hp<80)
  assert.equal(host.ui.get().run.hp,100)
  assert.ok(guest.ui.get().run.flash>0)
  guest.tick(.4,1)
  assert.equal(guest.ui.get().run.flash,0)
  visitor.run.hp=0
  host.tick(.08,2)
  assert.equal(guest.ui.get().run.hp,100)
  assert.ok(visitor.ready)
})
test('Retired sessions, invalid inventories, positions and out-of-world edits are rejected',()=>{
  const guest=client(false)
  guest.guest=true
  assert.throws(()=>guest.read({},['start',1,VERSION-1,2,0,0,0,false]),/version/)
  assert.throws(()=>loadProgress(2),/mode/)
  for(const bag of [Array(17).fill(0),Array(34).fill(0),Array(33).fill(-1)]){
    assert.throws(()=>applyStats(guest.ui.get().run,[100,100,12,1,bag]),/stats/)
  }
  assert.equal(validPose([NaN,10,0,0,0,0,1,0]),false)
  assert.throws(()=>mapChunk([0]),/map/)
  assert.throws(()=>mapChunk([SIZE*SIZE*HEIGHT*64]),/map/)
})
