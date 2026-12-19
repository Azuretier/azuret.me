// Room listings, manual signals and ordered channels share one protocol.
export const VERSION=6
export const ALPHABET='23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
export const CODE=/^[2-9A-HJ-NP-Z]{12}$/
export const available=typeof RTCPeerConnection!=='undefined'
export const ticket=()=>Array.from(crypto.getRandomValues(new Uint8Array(20)),n=>n.toString(16).padStart(2,'0')).join('')
export const displayCode=code=>code?.match(/.{4}/g)?.join('-')||''
export function roomCode(value){
  const raw=String(value).split('#join=').pop().trim().replace(/[\s-]/g,'').toUpperCase()
  return CODE.test(raw)?raw:''
}
export async function post(data,keepalive=false){
  const signal=AbortSignal.timeout?.(9500)
  const res=await fetch('/api/aeris',{method:'POST',headers:{'Content-Type':'application/json'},
    cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',keepalive,signal,body:JSON.stringify({...data,version:VERSION})})
  const json=await res.json()
  if(!res.ok)throw new Error(json.error||'unavailable')
  return json
}
const messages={
  rate:'接続操作が続いています。しばらく待ってからお試しください。',
  gone:'ワールドが閉じられたか、コードの期限が切れました。',
  full:'満員または申請待ちです。少し待ってからお試しください。',
  version:'ゲームのバージョンが違います。再読み込みしてください。',
  code:'12文字の招待コードまたはリンクを入力してください。',
  sdp:'通信文を確認してください。音声や映像の接続には対応しません。',
  expired:'申請の有効期限が切れました。もう一度参加してください。',
  declined:'参加は承認されませんでした。',
  unsupported:'このブラウザでは WebRTC が使えません。',
  direct:'直接接続できませんでした。別のネットワークまたは同じ Wi-Fi でお試しください。'
}
export const explain=e=>messages[e?.message]||'仲介サービスに接続できません。再試行するか手動接続を使ってください。'

function verify(sdp){
  if(typeof sdp!=='string'||sdp.length>11500||sdp.length<160||!sdp.startsWith('v=0\r\n')||
    /[^\x20-\x7e\r\n]/.test(sdp)||sdp.split('\r\nm=').length!==2||
    !/\r\nm=application [0-9]{1,5} UDP\/DTLS\/SCTP webrtc-datachannel\r\n/.test(sdp)||
    !sdp.includes('\r\na=fingerprint:sha-256 ')||!sdp.includes('\r\na=ice-pwd:')||
    !sdp.includes('\r\na=ice-ufrag:')||/\r\na=(?:ssrc|rtpmap|msid):/.test(sdp))throw Error('sdp')
  return sdp
}
export const encodeSignal=(s,kind)=>'AERIS-'+VERSION+'-'+kind+'-'+btoa(verify(s))
export function decodeSignal(data,kind){
  const prefix='AERIS-'+VERSION+'-'+kind+'-'
  const value=data.replace(/\s/g,'')
  if(value.length>18000)throw Error('sdp')
  if(/^AERIS-\d+-/.test(value)&&!value.startsWith('AERIS-'+VERSION+'-'))throw Error('version')
  if(!value.startsWith(prefix))throw Error('sdp')
  try{return verify(atob(value.slice(prefix.length)))}catch{throw Error('sdp')}
}

// One ordered channel per seat. Persistent packets and streamed map chunks
// share a queue. Realtime snapshots can be skipped under backpressure.
export class Link{
  constructor(host,local,handlers){
    if(!available)throw Error('unsupported')
    this.host=host;this.handlers=handlers;this.live=false;this.closed=false
    this.last=performance.now();this.window=this.last;this.incoming=0
    this.queue=[];this.queued=0
    this.pc=new RTCPeerConnection({iceServers:local?[]:[{urls:'stun:stun.cloudflare.com:3478'}]})
    this.pc.onconnectionstatechange=()=>{
      const state=this.pc.connectionState
      if(state==='failed'||state==='closed')this.close('direct')
      if(state==='disconnected'){
        clearTimeout(this.grace)
        this.grace=setTimeout(()=>{if(this.pc.connectionState==='disconnected')this.close('direct')},8500)
      }
    }
    this.pc.ondatachannel=e=>{
      if(!host||this.dc){e.channel.close();return}
      if(e.channel.label!=='aeris-'+VERSION){e.channel.close();this.close('version');return}
      this.bind(e.channel)
    }
    if(!host)this.bind(this.pc.createDataChannel('aeris-'+VERSION,{ordered:true}))
    this.timeout=setTimeout(()=>this.close('expired'),90000)
  }
  bind(dc){
    this.dc=dc;dc.binaryType='arraybuffer'
    dc.bufferedAmountLowThreshold=49152
    dc.onbufferedamountlow=()=>this.flush()
    dc.onopen=()=>{
      clearTimeout(this.timeout)
      if(this.closed)return
      this.live=true
      this.last=performance.now()
      this.handlers.open(this)
    }
    dc.onmessage=e=>{
      if(this.closed)return
      const now=performance.now()
      if(now-this.window>1000){this.incoming=0;this.window=now}
      if(typeof e.data!=='string'||e.data.length>(this.host?750:15000)||++this.incoming>(this.host?85:1800))return this.close('invalid')
      try{
        const data=JSON.parse(e.data)
        if(!Array.isArray(data)||typeof data[0]!=='string')throw Error()
        this.last=now;this.handlers.message(this,data)
      }catch{this.close('invalid')}
    }
    dc.onclose=()=>this.close('left')
    dc.onerror=()=>this.close('direct')
  }
  async local(offer){
    if(offer)await this.pc.setRemoteDescription({type:'offer',sdp:verify(offer)})
    await this.pc.setLocalDescription(offer?await this.pc.createAnswer():await this.pc.createOffer())
    if(this.pc.iceGatheringState!=='complete'){
      await new Promise(resolve=>{
        const done=()=>{
          clearTimeout(limit)
          this.pc.removeEventListener('icegatheringstatechange',check)
          resolve()
        }
        const check=()=>{if(this.pc.iceGatheringState==='complete')done()}
        const limit=setTimeout(done,2400)
        this.pc.addEventListener('icegatheringstatechange',check)
        check()
      })
    }
    if(this.closed)throw Error('expired')
    return verify(this.pc.localDescription.sdp)
  }
  async accept(answer){
    await this.pc.setRemoteDescription({type:'answer',sdp:verify(answer)})
    clearTimeout(this.timeout)
    if(!this.live&&!this.closed)this.timeout=setTimeout(()=>this.close('direct'),16000)
  }
  send(packet,ephemeral=false){
    if(!this.live||this.closed)return false
    if(ephemeral&&(this.queued||this.dc.bufferedAmount>98304))return false
    const str=JSON.stringify(packet)
    if(str.length>15000||this.queued+str.length>9*1024*1024){this.close('overflow');return false}
    this.queue.push(str);this.queued+=str.length
    this.flush()
    return true
  }
  flush(){
    const dc=this.dc
    if(this.closed||dc?.readyState!=='open')return
    try{
      while(this.queue.length&&dc.bufferedAmount<131072){
        const text=this.queue.shift()
        dc.send(text)
        this.queued-=text.length
      }
    }catch{this.close('direct')}
  }
  close(reason='left'){
    if(this.closed)return
    this.closed=true;this.live=false
    clearTimeout(this.grace);clearTimeout(this.timeout)
    this.queue.length=0;this.queued=0
    this.dc?.close();this.pc.close()
    this.handlers.close(this,reason)
  }
}
