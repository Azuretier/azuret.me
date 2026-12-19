import { createHash, randomBytes } from 'node:crypto'
import { getCache, ipAddress } from '@vercel/functions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// The room directory is an ephemeral rendezvous service. The only game
// metadata here is the map/mode and available seats. Saves, transforms,
// actions, and block changes never pass through this route.
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const roomCode = /^[2-9A-HJ-NP-Z]{12}$/
const token = /^[a-f0-9]{40}$/
const digest = (value: string) => createHash('sha256').update(value).digest('hex')
const makeCode = () => Array.from(randomBytes(12), byte => alphabet[byte & 31]).join('')
const secret = () => randomBytes(20).toString('hex')
const maxBytes = 15000
const roomTTL = 52
const offerTTL = 64
const responseTTL = 25
const protocol = 7
type RoomInfo = {code: string, mode: 0 | 1, count: number, public: boolean, expires: number}
type Room = RoomInfo & { owner: string, approval: boolean }
type Offer = { id: string, sdp: string, expires: number }
type Reply = { sdp: string | null, expires: number }
type Payload = {op?: string, code?: string, version?: number, mode?: number, count?: number,
  public?: boolean, approval?: boolean, ticket?: string, id?: string, sdp?: string | null, owner?: string}

function validSDP(s: unknown): s is string {
  return typeof s === 'string' && s.length >= 160 && s.length <= 11500 &&
    s.startsWith('v=0\r\n') && !/[^\x20-\x7e\r\n]/.test(s) &&
    /\r\nm=application [0-9]{1,5} UDP\/DTLS\/SCTP webrtc-datachannel\r\n/.test(s) &&
    s.split('\r\nm=').length === 2 && s.includes('\r\na=fingerprint:sha-256 ') &&
    s.includes('\r\na=ice-ufrag:') && s.includes('\r\na=ice-pwd:') && !/\r\na=(?:ssrc|rtpmap|msid):/.test(s)
}
function send(value: unknown, status = 200) {
  return Response.json(value, {status,headers:{'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff'}})
}
const fail = (message: string, status = 400) => send({error:message}, status)
async function body(req: Request): Promise<Payload | null> {
  if (!req.body || Number(req.headers.get('content-length')) > maxBytes) return null
  const reader = req.body.getReader()
  const decoder = new TextDecoder()
  let len = 0, value = ''
  while (true) {
    const next = await reader.read()
    if (next.done) break
    len += next.value.length
    if (len > maxBytes) {
      await reader.cancel()
      return null
    }
    value += decoder.decode(next.value, {stream:true})
  }
  try { return JSON.parse(value + decoder.decode()) } catch { return null }
}

// Short per-process bursts are throttled before a cache call. This map is
// bounded and has no long-lived address records. The cache may be evicted,
// so every read also checks an absolute timestamp.
const windows = new Map<string, {until:number, requests:number, creates:number}>()
function permit(req: Request, creates: boolean) {
  const key = digest(ipAddress(req) || 'local')
  const now = Date.now()
  let w = windows.get(key)
  if (!w || w.until < now) {
    if (windows.size >= 2048) windows.delete(windows.keys().next().value as string)
    w = {until:now+60000,requests:0,creates:0}
    windows.set(key,w)
  }
  return ++w.requests <= 180 && (!creates || ++w.creates <= 20)
}
function meta(data: Payload, code: string): RoomInfo {
  return {code,mode:data.mode===1?1:0,public:data.public===true,
    count:Math.min(4,Math.max(1,Number.isInteger(data.count)?Number(data.count):1)),expires:Date.now()+roomTTL*1000}
}
export async function POST(req: Request) {
  const from = req.headers.get('origin')
  const host = req.headers.get('host')
  if (!host || !from || !['https://'+host,'http://'+host].includes(from) ||
      !/^application\/json(?:;|$)/i.test(req.headers.get('content-type') || '') ||
      (req.headers.has('sec-fetch-site') && req.headers.get('sec-fetch-site') !== 'same-origin')) return fail('origin',403)
  const data = await body(req)
  if (!data || data.version !== protocol || typeof data.op !== 'string') return fail('version',400)
  const {op} = data
  if ((op==='open'||op==='poll') && data.mode!==undefined && data.mode!==0 && data.mode!==1) return fail('mode')
  if (!permit(req,op==='open'||op==='knock')) return fail('rate',429)
  try {
    const store = getCache({namespace:`aeris-v${protocol}`})
    async function get<T>(key: string) { return (await store.get(key)) as T | null }
    const set = (key: string, value: unknown, ttl: number) => store.set(key,value,{ttl})
    const directory = async () => ((await get<RoomInfo[]>('index')) || [])
      .filter(info => info.public && info.expires > Date.now())
    async function publish(info: RoomInfo) {
      const list = (await directory()).filter(entry=>entry.code!==info.code)
      if (info.public) list.unshift(info)
      await set('index',list.slice(0,48),roomTTL+3)
    }
    if (op === 'list') return send({rooms: (await directory()).filter(i=>i.count<4)})
    if (op === 'open') {
      const code = makeCode(), owner = secret(), info = meta(data,code)
      if (await get('room.'+code)) return fail('retry',409)
      await set('room.'+code,{...info,owner:digest(owner),approval:info.public},roomTTL)
      if (info.public) await publish(info)
      return send({code,owner})
    }
    const code = data.code
    if (typeof code !== 'string'||!roomCode.test(code)) return fail('code')
    const key='room.'+code, queue='offers.'+code
    const room = await get<Room>(key)
    if (!room || room.expires <= Date.now()) return fail('gone',404)
    async function activeOffers() {
      return ((await get<Offer[]>(queue)) || []).filter(o=>o.expires>Date.now())
    }
    if (op==='knock' || op==='wait' || op==='cancel') {
      if (typeof data.ticket!=='string'||!token.test(data.ticket)) return fail('ticket')
      const id = digest(code+data.ticket).slice(0,40)
      const box = 'reply.'+code+'.'+id
      if (op==='wait') {
        const reply = await get<Reply>(box)
        if (reply && reply.expires>Date.now()) return send({sdp:reply.sdp})
        // Concurrent cache writes can displace an entry. Keep the same ticket
        // and recover a missing offer rather than waiting for the full timeout.
        return send((await activeOffers()).some(o=>o.id===id)?{pending:true}:{pending:true,resubmit:true})
      }
      const pending = await activeOffers()
      const other = pending.filter(o=>o.id!==id)
      if (op==='cancel') {
        if (other.length!==pending.length) await set(queue,other,offerTTL)
        await store.delete(box)
        return send({ok:true})
      }
      if (room.count>=4 || other.length>=4) return fail('full',409)
      if (!validSDP(data.sdp)) return fail('sdp')
      const answered = await get<Reply>(box)
      if (answered && answered.expires>Date.now()) return send({pending:true,approval:room.approval})
      other.push({id,sdp:data.sdp,expires:Date.now()+offerTTL*1000})
      await set(queue,other,offerTTL)
      return send({pending:true,approval:room.approval})
    }
    if (typeof data.owner!=='string'||!token.test(data.owner)||digest(data.owner)!==room.owner) return fail('owner',403)
    if (op==='close') {
      await Promise.all([store.delete(key),store.delete(queue),room.public?publish({...meta(data,code),public:false}):null])
      return send({ok:true})
    }
    if (op==='poll') {
      const info = meta(data,code)
      if (room.expires-Date.now()<(roomTTL-12)*1000||room.count!==info.count||room.mode!==info.mode||room.public!==info.public) {
        await set(key,{...info,owner:room.owner,approval:room.approval||info.public||data.approval===true},roomTTL)
        if (info.public || room.public) await publish(info)
      }
      return send({offers:await activeOffers()})
    }
    if (op==='answer') {
      const {id,sdp}=data
      if (typeof id!=='string'||!token.test(id)||(sdp!==null&&!validSDP(sdp))) return fail('answer')
      const offers = await activeOffers()
      if (!offers.some(o=>o.id===id)) return fail('expired',409)
      await set('reply.'+code+'.'+id,{sdp,expires:Date.now()+responseTTL*1000},responseTTL)
      await set(queue,offers.filter(o=>o.id!==id),offerTTL)
      return send({ok:true})
    }
    return fail('request')
  } catch {
    return fail('unavailable',503)
  }
}
