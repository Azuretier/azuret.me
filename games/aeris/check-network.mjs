import test from 'node:test'
import assert from 'node:assert/strict'
import {POST} from './network/test-server.mjs'
import {VERSION,roomCode,displayCode,ticket,encodeSignal,decodeSignal} from './src/link.js'

const origin='https://aeris.example'
async function post(body,status=200,overrides={}){
  const r=await POST(new Request(origin+'/api/aeris',{method:'POST',headers:{origin,host:'aeris.example','content-type':'application/json',...overrides},
    body:JSON.stringify({version:VERSION,...body})}))
  const out=await r.json()
  assert.equal(r.status,status,'operation '+body.op+' => '+(out.error||'ok'))
  assert.ok(r.headers.get('cache-control').includes('no-store'))
  return out
}
const sdp=['v=0','o=- 0 1 IN IP4 127.0.0.1','s=-','t=0 0','m=application 9 UDP/DTLS/SCTP webrtc-datachannel',
  'c=IN IP4 0.0.0.0','a=ice-ufrag:test','a=ice-pwd:'+'x'.repeat(24),'a=fingerprint:sha-256 '+Array(32).fill('04').join(':'),'a=sctp-port:5000',''].join('\r\n')
test('Room codes and offline rendezvous documents reject incompatible versions and media',()=>{
  const s='23456789ABCF'
  assert.equal(roomCode('https://azuret.me/aeris#join='+s),s)
  assert.equal(roomCode(displayCode(s).toLowerCase()),s)
  assert.equal(roomCode('too short'),'')
  assert.match(encodeSignal(sdp,'JOIN'),/^AERIS-7-JOIN-/)
  assert.equal(decodeSignal(encodeSignal(sdp,'JOIN'),'JOIN'),sdp)
  assert.throws(()=>decodeSignal(encodeSignal(sdp,'JOIN'),'HOST'))
  for(const previous of [4,5,6])assert.throws(()=>decodeSignal('AERIS-'+previous+'-JOIN-'+btoa(sdp),'JOIN'),/version/)
  assert.throws(()=>encodeSignal(sdp+'m=audio 9 RTP/AVP 0\r\n','JOIN'))
})
test('Private rooms stay undiscoverable, a guest only sees their answer, and closing clears the room',async()=>{
  const r=await post({op:'open',mode:1,public:false})
  assert.equal(roomCode(r.code),r.code)
  const a={ticket:ticket(),code:r.code}
  assert.deepEqual((await post({op:'list'})).rooms,[])
  await post({op:'knock',...a,sdp})
  const {offers}=await post({op:'poll',...r,mode:1,public:true})
  assert.equal(offers.length,1)
  const {rooms}=await post({op:'list'})
  assert.equal(rooms.length,1)
  assert.deepEqual(Object.keys(rooms[0]).sort(),['code','count','expires','mode','public'])
  assert.equal(rooms[0].mode,1)
  assert.equal(offers[0].sdp,sdp)
  assert.equal(offers[0].ticket,undefined)
  assert.deepEqual(await post({op:'wait',...a}),{pending:true})
  await post({op:'answer',...r,id:offers[0].id,sdp})
  assert.equal((await post({op:'wait',...a})).sdp,sdp)
  assert.deepEqual(await post({op:'wait',...a,ticket:ticket()}),{pending:true,resubmit:true})
  await post({op:'cancel',...a})
  assert.deepEqual(await post({op:'wait',...a}),{pending:true,resubmit:true})
  await post({op:'poll',...r,public:false})
  assert.deepEqual((await post({op:'list'})).rooms,[])
  assert.equal((await post({op:'knock',...a,sdp})).approval,true)
  await post({op:'cancel',...a})
  await post({op:'poll',...r,count:4,public:true})
  await post({op:'knock',...a,sdp},409)
  assert.deepEqual((await post({op:'list'})).rooms,[])
  await post({op:'close',...r})
  await post({op:'poll',...r},404)
})
test('The room API requires a same-origin request, scoped ownership, valid data and bounded input',async()=>{
  await post({op:'list'},403,{origin:'https://elsewhere.example'})
  await post({op:'list'},403,{'content-type':'text/plain'})
  for(const version of [4,5,6])assert.equal((await post({op:'list',version},400)).error,'version')
  await post({op:'open',mode:2},400)
  await post({op:'open',garbage:'a'.repeat(18000)},400)
  const room=await post({op:'open'})
  const guest={code:room.code,ticket:ticket()}
  await post({op:'knock',...guest,sdp:'invalid'},400)
  await post({op:'knock',...guest,sdp:sdp+'m=video 9 RTP/AVP 0\r\n'},400)
  for(const op of ['poll','close','answer'])await post({op,code:room.code,owner:ticket()},403)
  await post({op:'close',...room})
})
