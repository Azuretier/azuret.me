import {Link,available,post,explain,encodeSignal,decodeSignal,displayCode,roomCode,ticket} from './link.js'

const $=id=>document.getElementById(id)
const localFile=location.protocol==='file:'
const modes=['クリエイティブ','サバイバル','アドベンチャー']
const place=r=>r.rift?'熔星のカルデラ':r.mode===2?'星環の遺跡':'琥珀の入り江'
const button=(label,fn)=>{
  const b=document.createElement('button')
  b.className='netBtn';b.textContent=label;b.onclick=fn
  return b
}
const line=(label,...buttons)=>{
  const row=document.createElement('div')
  row.className='netRow'
  const span=document.createElement('span')
  span.textContent=label
  row.append(span,...buttons)
  return row
}
async function copy(value){
  try{await navigator.clipboard.writeText(value);return true}catch{
    const input=document.createElement('textarea')
    input.value=value
    input.style.cssText='position:fixed;left:4px;top:4px;opacity:0;'
    document.body.append(input);input.select()
    let ok=false
    try{ok=document.execCommand('copy')}catch{}
    input.remove();return ok
  }
}

export class Lobby{
  constructor(party){
    this.party=party
    this.links=new Set()
    this.pending=new Map()
    this.handled=new Set()
    this.session=0;this.state='idle';this.allow=false;this.public=false
    this.requested=false;this.approval=false
    this.handlers={
      open:l=>this.opened(l),
      message:(l,data)=>party.read(l,data),
      close:(l,reason)=>this.closed(l,reason)
    }
    $('hostRoom').onclick=()=>this.host()
    $('joinRoom').onclick=()=>this.join($('code').value)
    $('code').onkeydown=e=>{if(e.key==='Enter')this.join($('code').value)}
    $('refreshRooms').onclick=()=>this.list()
    $('allowBuild').onchange=()=>{
      this.allow=$('allowBuild').checked
      this.party.status()
    }
    $('visibleRoom').onchange=()=>{
      this.public=$('visibleRoom').checked
      // A once-public invitation can still be in another player's history.
      // Never let that code silently become an auto-admission ticket.
      this.approval ||= this.public
      if(!this.public)for(const req of this.pending.values())this.reply(req,false)
      this.status(this.public?'公開一覧に掲載します。参加申請はここで承認します。':'招待限定に戻しました。このコードへの参加には引き続き承認が必要です。')
      this.render()
      this.schedule(0)
    }
    $('disconnect').onclick=()=>this.stop()
    $('copyRoom').onclick=async()=>{
      const url=location.origin+'/aeris#join='+this.code
      const ok=await copy(url)
      this.status(ok?'招待リンクをコピーしました。':'招待コードを選択してコピーしてください。')
    }
    $('makeOffer').onclick=()=>this.manual(false)
    $('makeAnswer').onclick=()=>this.manual(true)
    $('applyAnswer').onclick=()=>this.manualAccept()
    $('copySignal').onclick=async()=>{
      const ok=await copy($('signal').value)
      if(!ok){$('signal').focus();$('signal').select()}
      this.status(ok?'通信文をコピーしました。':'選択した通信文をコピーしてください。')
    }
    $('direct').open=localFile
    $('lanOnly').checked=localFile
    $('lanOnly').onchange=()=>this.privacy()
    this.privacy()
    this.status(!available?explain(Error('unsupported')):localFile?'ファイル版は通信文を交換して参加できます。公開一覧と招待コードは azuret.me/aeris で使えます。':'最大4人で一緒に冒険。ホストが退出すると解散します。')
    this.render()
    const invite=()=>{
      let hash=location.hash
      try{hash=window.parent.location.hash||hash}catch{}
      const code=roomCode(hash)
      if(!code||this.state!=='idle'||localFile)return
      $('code').value=displayCode(code)
      this.status('ワールドに招待されました。「参加」で接続します。')
      party.ui.menu('online')
    }
    try{window.parent.addEventListener('hashchange',invite)}catch{}
    this.invite=invite
    addEventListener('pagehide',()=>this.stop(true))
  }
  privacy(){
    $('privacy').textContent='WebRTC で直接通信します。接続相手に IP アドレスが伝わる場合があります。'+
      ($('lanOnly').checked?'同じネットワークでの接続を優先し、外部 STUN を使いません。':'経路の確認に Cloudflare STUN を使います。')+
      '参加先の進行は自分のセーブに上書きされません。'
  }
  status(message){$('connection').textContent=message}
  get hostMode(){return this.state==='host'}
  get visiting(){return this.state==='guest'}
  get seats(){return [...this.links].filter(l=>l.live)}
  render(){
    const hosting=this.hostMode,idle=this.state==='idle',busy=this.state==='opening'
    const seats=this.seats
    const manual=!!this.manualLink||hosting&&!this.owner
    const run=this.party.ui.get().run
    $('roomTitle').textContent=hosting?'ワールドを開いています':this.visiting?'仲間のワールド':idle?'ワールドを共有':'接続中'
    $('partyMode').textContent=hosting||this.visiting?modes[run.mode]+'　 /　 '+place(run):'AERIS　 /　 CO-OP'
    $('lobby').hidden=localFile||!idle||!available
    $('hosting').hidden=!hosting
    $('inviteRow').hidden=$('publicToggle').hidden=!this.owner
    $('invite').textContent=displayCode(this.code)
    $('visibleRoom').checked=this.public
    $('allowBuild').checked=this.allow
    $('allowRow').hidden=run.adventure
    $('admission').textContent=(run.adventure?'遺跡では全員の建築が制限されます。':'許可した編集はホストのワールドに保存されます。')+
      (this.owner?this.approval?'一度公開したコードは、一覧から外しても参加に承認が必要です。':'招待コードを知っている人はそのまま参加できます。':'通信文で接続できる相手は1人です。')
    $('disconnect').hidden=idle
    $('disconnect').textContent=hosting?'ワールドを閉じる':this.visiting?'自分のワールドに戻る':'接続をやめる'
    $('direct').hidden=!available||busy||!idle&&!manual
    $('makeOffer').disabled=!idle
    $('makeAnswer').disabled=!idle
    $('applyAnswer').disabled=!this.manualLink||hosting||this.visiting
    $('lanOnly').disabled=!idle
    $('copySignal').hidden=!manual
    $('online').classList.toggle('open',hosting||this.visiting)
    $('partyNo').textContent=hosting?(1+seats.length)+(manual?'/2':'/4'):this.visiting?'参加中':'P'
    // Keep keyboard focus and touch targets stable across directory polls.
    const roster=hosting?seats:[]
    if(this.roster?.length!==roster.length||roster.some((l,i)=>this.roster[i]!==l)){
      this.roster=roster
      $('members').replaceChildren(...roster.map(l=>line('旅人 '+l.id+'　接続中',button('退出させる',()=>l.close('left')))))
    }
    const requests=[...this.pending.values()]
    if(this.requests?.length!==requests.length||requests.some((r,i)=>this.requests[i]!==r)){
      this.requests=requests
      $('requests').replaceChildren(...requests.map(r=>line('参加申請　'+r.id.slice(-4).toUpperCase(),button('許可',()=>this.reply(r,true)),button('拒否',()=>this.reply(r,false)))))
    }
    $('backup').disabled=this.visiting
    $('loadSave').disabled=!idle
  }
  meta(){
    const run=this.party.ui.get().run
    return {code:this.code,owner:this.owner,public:this.public,approval:this.approval,count:this.seats.length+1,mode:run.mode,rift:run.rift}
  }
  async list(){
    if(this.state!=='idle'||localFile||this.requested)return
    this.requested=true
    const out=$('listing')
    out.textContent='ワールドを探しています…'
    try{
      const {rooms}=await post({op:'list'})
      out.replaceChildren()
      if(!rooms.length)out.textContent='現在、募集中のワールドはありません。'
      for(const r of rooms){
        if(!roomCode(r.code)||!r.public)continue
        out.append(line(place(r)+' ・ '+r.code.slice(-4)+'　'+r.count+'/4　'+modes[r.mode],button('申請',()=>this.join(r.code))))
      }
    }catch(e){out.textContent=explain(e)}
    finally{this.requested=false}
  }
  async host(){
    if(this.state!=='idle'||localFile)return
    const session=++this.session
    this.approval=this.public=$('listed').checked;this.state='opening'
    this.status('ワールドを準備しています…');this.render()
    try{
      const data=await post({op:'open',...this.meta()})
      if(this.session!==session){post({op:'close',...data}).catch(()=>{});return}
      this.code=data.code;this.owner=data.owner
      this.state='host';this.render()
      this.status(this.public?'公開一覧に掲載中。参加申請はここで承認します。':'招待限定です。仲間にコードかリンクを伝えてください。')
      this.schedule(1300)
    }catch(e){if(this.session===session)this.failed(e)}
  }
  schedule(ms=3200){
    clearTimeout(this.timer)
    if(this.owner&&this.hostMode)this.timer=setTimeout(()=>this.poll(),ms)
  }
  async poll(){
    const session=this.session
    if(!this.owner||!this.hostMode)return
    if(this.polling===session)return this.schedule(700)
    this.polling=session
    try{
      const data=await post({op:'poll',...this.meta()})
      if(this.session!==session)return
      const ids=new Set(data.offers.map(o=>o.id))
      for(const id of this.pending.keys())if(!ids.has(id))this.pending.delete(id)
      for(const id of this.handled)if(!ids.has(id))this.handled.delete(id)
      for(const r of data.offers){
        if(this.pending.has(r.id)||this.handled.has(r.id))continue
        if(this.approval&&this.links.size<3){
          this.pending.set(r.id,r)
          this.party.ui.toast('新しい参加申請　マルチ画面で承認',4600)
        }else await this.reply(r,this.links.size<3)
        if(this.session!==session)return
      }
      this.render()
    }catch(e){
      if(this.session!==session)return
      if(e.message==='gone'){
        this.owner=null;this.code=null;this.public=false
        this.pending.clear()
        this.status('募集は期限切れです。接続中の仲間とはこのまま遊べます。')
        this.render()
        return
      }
      this.status('募集状況を再確認しています。接続中の仲間には影響しません。')
    }finally{
      if(session===this.session){
        this.polling=null
        this.schedule(this.links.size>=3?12000:3300)
      }
    }
  }
  async reply(r,allow){
    const session=this.session
    if(this.handled.has(r.id)||!this.hostMode||!this.owner)return
    this.pending.delete(r.id);this.handled.add(r.id)
    let l
    try{
      let sdp=null
      if(allow&&this.links.size<3){
        l=this.link(true)
        this.status('旅人と接続しています…')
        sdp=await l.local(r.sdp)
      }
      if(this.session!==session)return
      await post({op:'answer',...this.meta(),id:r.id,sdp})
      if(l&&!l.live){clearTimeout(l.timeout);l.timeout=setTimeout(()=>l.close('direct'),21000)}
    }catch(e){
      l?.close()
      if(this.session===session)this.status(explain(e))
    }
    this.render()
  }
  link(host){
    const l=new Link(host,!this.owner&&$('lanOnly').checked,this.handlers)
    if(host)l.id=[2,3,4].find(id=>![...this.links].some(v=>v.id===id))
    this.links.add(l)
    return l
  }
  async join(raw){
    if(this.state!=='idle'||localFile)return
    const code=roomCode(raw)
    if(!code){this.status(explain(Error('code')));return}
    const session=++this.session
    this.state='connecting';this.code=code;this.ticket=ticket()
    this.status('ワールドに参加しています…');this.render()
    const info={code,ticket:this.ticket}
    try{
      const l=this.link(false)
      const sdp=await l.local()
      if(this.session!==session)return
      const pending=await post({op:'knock',...info,sdp})
      if(this.session!==session)return
      if(pending.approval)this.status('ホストの承認を待っています…')
      const start=performance.now()
      let attempts=0
      const receive=async()=>{
        if(this.session!==session||l.closed||l.live)return
        try{
          if(performance.now()-start>61500)throw Error('expired')
          const data=await post({op:'wait',...info})
          if(this.session!==session)return
          if(data.pending){
            if(data.resubmit&&attempts++<3){
              await post({op:'knock',...info,sdp})
              if(this.session!==session)return
            }
            this.timer=setTimeout(receive,performance.now()-start>9000?2600:1370);return
          }
          if(!data.sdp)throw Error('declined')
          this.status('直接通信を開始しています…')
          await l.accept(data.sdp)
        }catch(e){if(this.session===session)this.failed(e)}
      }
      this.timer=setTimeout(receive,1050)
    }catch(e){if(this.session===session)this.failed(e)}
  }
  async manual(host){
    if(this.state!=='idle')return
    const session=++this.session
    try{
      const offer=host?decodeSignal($('signal').value,'JOIN'):null
      this.state='opening';this.status('通信文を作っています…');this.render()
      const l=this.manualLink=this.link(host)
      const sdp=await l.local(offer)
      if(session!==this.session)return
      $('signal').value=encodeSignal(sdp,host?'HOST':'JOIN')
      this.state=host?'host':'connecting'
      this.status(host?'返答を参加者に渡してください。':'接続文をホストに渡し、受け取った返答を貼り付けてください。')
      this.render()
    }catch(e){if(this.session===session)this.failed(e)}
  }
  async manualAccept(){
    if(!this.manualLink||this.hostMode||this.visiting)return
    try{await this.manualLink.accept(decodeSignal($('signal').value,'HOST'))}
    catch(e){this.status(explain(e))}
  }
  opened(l){
    clearTimeout(this.timer)
    if(l.host)this.status('旅人 '+l.id+' が参加しました。 '+(1+this.seats.length)+(this.manualLink?' / 2 人':' / 4 人'))
    else{this.state='guest';this.status('ワールドを同期しています…')}
    this.render();this.party.connected(l)
    if(l.host)this.schedule(230)
    else this.cancelRequest()
  }
  cancelRequest(){
    if(this.ticket&&this.code)post({op:'cancel',code:this.code,ticket:this.ticket},true).catch(()=>{})
    this.ticket=null
  }
  closed(l,reason){
    if(!this.links.delete(l))return
    this.party.disconnected(l)
    const msg=reason==='left'?'接続が終了しました。':explain(Error(reason))
    if(!l.host||l===this.manualLink){
      this.stop()
      this.party.ui.toast(msg)
    }else this.schedule(500)
    this.status(msg);this.render()
  }
  failed(e){this.stop();this.status(explain(e))}
  stop(unload=false){
    this.session++
    clearTimeout(this.timer)
    if(this.owner)post({op:'close',...this.meta()},true).catch(()=>{})
    this.cancelRequest()
    this.owner=this.code=this.manualLink=null
    this.allow=this.public=this.approval=false;$('listed').checked=false
    this.state='idle';this.pending.clear();this.handled.clear()
    for(const l of this.links){
      this.links.delete(l)
      l.close()
      this.party.disconnected(l,unload)
    }
    $('signal').value=''
    this.status('ワールドの共有を終了しました。')
    this.render()
  }
}
