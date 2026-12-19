// J. S. Bach, The Well-Tempered Clavier I, C major Prelude BWV 846.
// Adapted from bars 1–11 (Bach-Gesellschaft Ausgabe, vol.14, 1866).
// https://imslp.org/wiki/Prelude_and_Fugue_in_C_major%2C_BWV_846_(Bach%2C_Johann_Sebastian)
// The 8-note figure repeats twice per bar.
const figures=[
  [60,64,67,72,76],[60,62,69,74,77],[59,62,67,74,77],[60,64,67,72,76],
  [60,64,69,76,81],[60,62,66,69,74],[59,62,67,74,79],[59,60,64,67,72],
  [57,60,64,67,72],[50,57,62,66,72],[55,59,62,67,71]
]
const order=[0,1,2,3,4,2,3,4]
const hz=m=>440*2**((m-69)/12)
export class Score{
  constructor(sound){
    const c=sound.ctx
    this.sound=sound
    const amp=this.amp=c.createGain()
    amp.gain.value=0
    const filter=c.createBiquadFilter()
    filter.type='lowpass';filter.frequency.value=3100;filter.Q.value=-4
    filter.connect(amp);amp.connect(sound.bus)
    this.input=filter
    const delay=c.createDelay(1.1),send=c.createGain(),feedback=c.createGain()
    delay.delayTime.value=.372
    send.gain.value=.16;feedback.gain.value=.27
    filter.connect(send);send.connect(delay);delay.connect(amp)
    delay.connect(feedback);feedback.connect(delay)
    this.delay=delay
    this.next=0;this.tick=0
  }
  voice(t,m,seconds,level,pan=0,attack=.01){
    const c=this.sound.ctx,o=c.createOscillator(),v=c.createGain()
    o.frequency.setValueAtTime(hz(m),t)
    v.gain.setValueAtTime(.00001,t)
    v.gain.linearRampToValueAtTime(level,t+attack)
    v.gain.exponentialRampToValueAtTime(.000025,t+seconds)
    o.connect(v)
    if(pan&&c.createStereoPanner){
      const p=c.createStereoPanner();p.pan.value=pan
      v.connect(p);p.connect(this.input)
    }else v.connect(this.input)
    o.start(t);o.stop(t+seconds+.003)
  }
  update(){
    const sound=this.sound,c=sound.ctx,now=c.currentTime
    const target=sound.music?.78:0
    if(this.target!==target){
      this.target=target
      this.amp.gain.setTargetAtTime(target,now,target?.38:.21)
    }
    if(!target)return
    if(this.next<now-.15)this.next=now+.02
    while(this.next<now+.23){
      const t=Math.max(this.next,now+.004)
      const index=this.tick++%(figures.length*16)
      const figure=figures[index>>4],beat=index%8,note=figure[order[beat]]
      const span=.236
      const pan=(beat<4?-.23:.23)
      const accent=beat===0||beat===4
      const length=(beat<2?7.2:4.1)*span
      this.voice(t,note,length,accent?.039:.023,pan,.013)
      this.voice(t+.004,note+12,.61,accent?.009:.004,-pan,.009)
      if(!beat)this.voice(t,note-12,span*9,.068,0,.074)
      this.next=t+span
    }
  }
}
