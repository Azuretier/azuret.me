import {material} from './blocks.js'
import {Score} from './score.js'
// A single noise buffer supplies the breeze, surf, footsteps and small impacts.
const random = (lo, hi) => lo + Math.random() * (hi - lo);
const sea = 5.72;

export class Sound {
  constructor() {
    this.enabled = true;
    this.music=true;
    this.paused = true;
    this.stride = this.ambientTime = 0;
    this.nextCall = random(3, 8);
    this.lastSplash = -1;
  }

  start() {
    this.started = true;
    this.paused = false;
    if (!this.enabled) return;
    if (!this.ctx || this.ctx.state === 'closed') {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) return;
      try {
        const c = this.ctx = new Context();
        this.master = c.createGain();
        this.master.gain.value = 0;
        this.master.connect(c.destination);
        this.bus = c.createBiquadFilter();
        this.bus.type = 'lowpass';
        this.bus.frequency.value = 17500;
        this.bus.Q.value = -3;
        this.bus.connect(this.master);
        this.noise = c.createBuffer(1, Math.floor(c.sampleRate * 3.7), c.sampleRate);
        const a = this.noise.getChannelData(0);
        for (let i = 0; i < a.length; i++) a[i] = random(-1, 1);
        this.wind = this._loop(0.86, -0.29);
        this.surf = this._loop(1.07, 0.32);
        this.score=new Score(this);
      } catch {
        this.destroy();
        return;
      }
    }
    clearTimeout(this.sleepTimer);
    if (this.ctx.state !== 'running') this.ctx.resume()?.catch(() => {});
    this.master.gain.setTargetAtTime(0.76, this.ctx.currentTime, 0.035);
  }

  setEnabled(enabled) {
    this.enabled = !!enabled;
    this.pause(this.paused);
  }

  pause(paused) {
    this.paused = !!paused;
    if (this.enabled && !paused && this.started) return this.start();
    const c = this.ctx;
    if (!c || c.state === 'closed') return;
    this.master.gain.setTargetAtTime(0, c.currentTime, 0.022);
    clearTimeout(this.sleepTimer);
    this.sleepTimer = setTimeout(() => {
      if (c.state === 'running' && (this.paused || !this.enabled)) c.suspend()?.catch(() => {});
    }, 800);
  }

  destroy() {
    clearTimeout(this.sleepTimer);
    if (this.ctx && this.ctx.state !== 'closed') this.ctx.close()?.catch(() => {});
    this.ctx = this.noise = this.wind = this.surf = this.master = this.bus = null;
    this.started = false;
    this.lastSplash = -1;
    this.ambientTime = 0;
    this.wet = undefined;
  }

  _output(node, pan) {
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = pan;
      node.connect(p);
      node = p;
    }
    node.connect(this.bus);
  }

  _loop(rate, pan) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.playbackRate.value = rate;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.84;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter);
    filter.connect(gain);
    this._output(gain, pan);
    src.start();
    return { level: gain.gain, cutoff: filter.frequency };
  }

  // Positive end frequency gives a sliding pitched note. Zero uses filtered grit.
  _hit(delay, hz, end, duration, level, pan = 0, attack = 0.003, wave = 'sine') {
    const c = this.ctx, t = c.currentTime + delay;
    const env = c.createGain();
    const src = end ? c.createOscillator() : c.createBufferSource();
    if (end) {
      src.type = wave;
      src.frequency.setValueAtTime(hz, t);
      src.frequency.exponentialRampToValueAtTime(end, t + duration * 0.72);
      src.connect(env);
    } else {
      src.buffer = this.noise;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = hz;
      f.Q.value = 0.78;
      src.connect(f);
      f.connect(env);
    }
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level, t + attack);
    env.gain.exponentialRampToValueAtTime(0.00005, t + duration);
    this._output(env, pan);
    if (end) src.start(t);
    else src.start(t, random(0, 3));
    src.stop(t + duration);
  }

  effect(kind, id = 1) {
    if (!this.enabled || this.paused || this.ctx?.state !== 'running') return;
    const v = random(0.9, 1.1);
    if(kind==='ui'||kind==='press'){
      this._hit(0,kind==='ui'?2100*v:730*v,0,.052,kind==='ui'?.052:.13)
      if(kind==='press')this._hit(.03,1260*v,0,.053,.08)
    }else if (kind === 'dig' || kind === 'place') {
      const dig = kind === 'dig';
      const surface = material(id);
      const wood = surface === 'wood';
      const hard = surface === 'stone' || surface === 'metal';
      const freq = v * (wood ? 325 : hard ? 235 : 155);
      this._hit(0, freq, freq * (dig ? 0.41 : 0.67), 0.14, dig ? 0.11 : 0.16);
      this._hit(0, v * (hard ? 2700 : wood ? 1390 : 890), 0, dig ? 0.17 : 0.095, 0.37);
      if (wood) this._hit(0.006, freq * 1.63, freq * 1.42, 0.09, 0.052);
      if (hard) this._hit(0.01, 1400 * v, 1280 * v, 0.087, 0.037);
      if (surface === 'metal') this._hit(0.005, 815 * v, 806 * v, 0.26, 0.06);
      if (id === 8) this._hit(0.01, 1175, 1174, 0.55, 0.068);
      if (dig) for (let i = 0; i < 4; i++) {
        this._hit(random(0.02, 0.14), random(520, 3100), 0, random(0.04, 0.12), 0.13, random(-0.4, 0.4));
      }
    } else if (kind === 'select') {
      this._hit(0, 840, 615, 0.066, 0.062);
      this._hit(0, 2800, 0, 0.036, 0.075);
    } else if (kind === 'fly') {
      this._hit(0, 390, 0, 0.43, 0.27, 0, 0.066);
      this._hit(0.025, 310, 620, 0.27, 0.048, 0, 0.036);
    } else if (kind === 'hurt') {
      this._hit(0, 189, 61, 0.26, 0.162, 0, 0.006, 'triangle');
      this._hit(0, 1120, 0, 0.16, 0.29);
      this._hit(0.129, 89, 44, 0.28, 0.117);
    } else if (kind === 'eat') {
      for (const delay of [0, 0.11]) {
        this._hit(delay, random(1700, 2700), 0, 0.114, 0.24);
        this._hit(delay, 285 * v, 142, 0.12, 0.075);
      }
      this._hit(0.22, 430, 590, 0.16, 0.035);
    } else if (kind === 'craft') {
      this._hit(0, 273, 175, 0.17, 0.105);
      this._hit(0, 3100, 0, 0.117, 0.225);
      this._hit(0.03, 882, 880, 0.27, 0.056);
      this._hit(0.13, 1323, 1320, 0.42, 0.042);
    } else if (kind === 'splash' && this.ctx.currentTime - this.lastSplash > 0.42) {
      this.lastSplash = this.ctx.currentTime;
      this._hit(0, 410, 0, 0.48, 0.38);
      this._hit(0.025, 2300, 0, 0.53, 0.18, -0.18, 0.048);
      for (let i = 0; i < 4; i++) {
        const f = random(270, 750);
        this._hit(random(0.048, 0.21), f, f * 1.56, 0.088, 0.036, random(-0.55, 0.55));
      }
    }
  }

  update(dt, player) {
    if (!this.enabled || this.paused || this.ctx?.state !== 'running') return;
    this.score?.update();
    const t = this.ctx.currentTime;
    const submerged = player.eyeY < sea;
    const wet = player.y < sea - 0.08;
    if (wet && this.wet === false) this.effect('splash');
    this.wet = wet;
    if (player.grounded && !player.flying && player.speed > 0.25) {
      this.stride += Math.min(0.1, dt) * player.speed;
      if (this.stride > 1.85) {
        this.stride = 0;
        this.pan = this.pan === 0.12 ? -0.12 : 0.12;
        this._hit(0, random(110, 139), 70, 0.135, 0.058, this.pan);
        this._hit(0.009, random(700, 1700), 0, wet ? 0.24 : 0.109, 0.14, this.pan);
      }
    } else this.stride = 0;

    // Slow control rate keeps AudioParam scheduling independent of frame rate.
    if (t < this.ambientTime) return;
    this.ambientTime = t + 0.14;
    const gust = 0.5 + 0.31 * Math.sin(0.41 * t) + 0.19 * Math.sin(1.13 * t);
    this.bus.frequency.setTargetAtTime(submerged ? 420 : 17500, t, 0.049);
    const coast = Math.max(0, 1 - Math.max(0, player.y - sea) / 10);
    const swell = (0.5 + 0.5 * Math.sin(1.15 * t + Math.sin(t * 0.49))) ** 2;
    this.wind.level.setTargetAtTime(0.058 + 0.062 * gust, t, 0.31);
    this.wind.cutoff.setTargetAtTime(205 + 195 * gust, t, 0.4);
    this.surf.level.setTargetAtTime(coast * (0.034 + 0.098 * swell), t, 0.24);
    this.surf.cutoff.setTargetAtTime(475 + 770 * swell, t, 0.3);
    if (t >= this.nextCall && !submerged) {
      this.nextCall = t + random(9, 23);
      const f = random(1680, 2430), pan = random(-0.85, 0.85);
      this._hit(0, f, f * 1.29, 0.19, 0.019, pan, 0.043);
      this._hit(0.16, f * 1.34, f * 0.91, 0.245, 0.017, pan, 0.039);
      if (Math.random() > 0.4) this._hit(0.39, f * 1.18, f * 0.97, 0.19, 0.013, pan, 0.023);
    }
  }
}
