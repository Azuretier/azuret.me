import {cameraPose, obstructed} from './camera.js';
import {blockId, shapeOf} from './blocks.js';
import {boxesFor} from './shapes.js';
export const GRAVITY = 28, TERMINAL_SPEED = 34;
const R = 0.304, H = 1.8, EYE = 1.625, REACH = 7.5, EPS = 1e-6;
const LIMIT = Math.PI / 2 - 0.001;
const movement = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyQ', 'ShiftLeft', 'ShiftRight']);
const actions = ['dig', 'pick', 'place'];
const clamp = (x, min, max) => Math.max(min, Math.min(x, max));
const noop = () => {};

function cast(player) {
  const {x,y,z,dx,dy,dz}=cameraPose(player);
  return trace(player.world,x,y,z,dx,dy,dz,REACH);
}

// Traverse cells in ray order, then clip against each box of that shape.
// A ray can enter a thin panel even before it leaves the starting cell.
// The host can use end - start with reach=1 for a finite edit sightline.
export function trace(world,px,eyeY,pz,dx,dy,dz,reach) {
  let x = Math.floor(px), y = Math.floor(eyeY), z = Math.floor(pz);
  const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz);
  const ax = dx ? Math.abs(1 / dx) : Infinity;
  const ay = dy ? Math.abs(1 / dy) : Infinity;
  const az = dz ? Math.abs(1 / dz) : Infinity;
  let tx = dx ? ((sx > 0 ? x + 1 : x) - px) / dx : Infinity;
  let ty = dy ? ((sy > 0 ? y + 1 : y) - eyeY) / dy : Infinity;
  let tz = dz ? ((sz > 0 ? z + 1 : z) - pz) / dz : Infinity;
  while (x>=-world.half && x<world.half && z>=-world.half && z<world.half && y>=0) {
    const id = y < world.height && world.get(x,y,z);
    if (id) {
      let nearest=Infinity,nx=0,ny=0,nz=0;
      for(const [x0,y0,z0,x1,y1,z1] of boxesFor(world,x,y,z,id)){
        if((!dx&&(px<x+x0||px>=x+x1)) ||
           (!dy&&(eyeY<y+y0||eyeY>=y+y1)) ||
           (!dz&&(pz<z+z0||pz>=z+z1)))continue;
        const a=dx?(x+(sx>0?x0:x1)-px)/dx:-Infinity;
        const b=dy?(y+(sy>0?y0:y1)-eyeY)/dy:-Infinity;
        const c=dz?(z+(sz>0?z0:z1)-pz)/dz:-Infinity;
        const entry=Math.max(a,b,c);
        if(entry<0||entry>reach||entry>=nearest)continue;
        const exit=Math.min(dx?(x+(sx>0?x1:x0)-px)/dx:Infinity,
                            dy?(y+(sy>0?y1:y0)-eyeY)/dy:Infinity,
                            dz?(z+(sz>0?z1:z0)-pz)/dz:Infinity);
        if(exit<=entry)continue;
        nearest=entry;
        nx=a===entry?-sx:0;
        ny=!nx&&b===entry?-sy:0;
        nz=nx||ny?0:-sz;
      }
      if(nearest<Infinity){
        const hit={x,y,z,nx,ny,nz,id};
        return Object.defineProperty(hit,'fy',{value:clamp(eyeY+nearest*dy-y,0,1)});
      }
    }
    const next=Math.min(tx,ty,tz);
    if(!Number.isFinite(next)||next>reach)break;
    if (tx===next) { x += sx; tx += ax; }
    if (ty===next) { y += sy; ty += ay; }
    if (tz===next) { z += sz; tz += az; }
  }
  return null;
}

export class Player {
  constructor({canvas, world, onAction = noop, onPick = noop, onPause = noop, onSelect = noop, onFlight = noop}) {
    Object.assign(this, {canvas, world, onAction, onPick, onPause, onSelect, onFlight});
    this.keys = new Set();
    this.camera = 0;
    this.active = this.locked = false;
    this.sensitivity = 1;
    this._cleanups = [];
    this.reset();
    this._bind();
  }

  get eyeY() { return this.y + EYE + this.bob; }
  get underwater() { return this.eyeY < this.world.sea; }

  reset() {
    const wasFlying = this.flying;
    this._clear();
    [this.x, this.y, this.z] = this.world.spawn;
    // Saved edits can occupy the original clearing.
    while (this.y < this.world.height && this._solid(this.x, this.y, this.z)) this.y++;
    this.yaw = 0;
    this.pitch = this.world.harbor ? -0.04 : -0.155;
    this.actionTime = this.impactSpeed = 0;
    this.flying = this.wall = false;
    this.vx = this.vy = this.vz = this.speed = 0;
    this.gait = this.bob = this.grace = this.leap = 0;
    this.grounded = this._solid(this.x, this.y - 0.001, this.z);
    this.target = cast(this);
    if (wasFlying) this.onFlight(false);
  }

  _clear() {
    this.keys.clear();
    this.padForward=this.padRight=0;
    this.padDown=this.padSprint=false;
    this._resetPointer();
    this.jumpBuffer = 0;
  }

  _resetPointer() {
    this.hold = this.drag = null;
    this.mousePacket = null;
    this.fastPacket = null;
    this.motionSince = performance.now();
    this.recenterUntil = this.motionSince + 100;
    this.lastMotion = -Infinity;
    this.lastDX = this.lastDY = 0;
  }

  async _requestLock() {
    // Raw motion avoids OS cursor acceleration and synthetic recentering.
    // Some browsers support locking but not the raw input option.
    const session = this.lockSession = {};
    try {
      await this.canvas.requestPointerLock?.({unadjustedMovement: true});
    } catch (error) {
      if (session !== this.lockSession || !this.active || this.locked) return;
      if (error?.name !== 'NotSupportedError' && error?.name !== 'TypeError') return;
      try { await this.canvas.requestPointerLock?.(); } catch { /* Keep drag controls. */ }
    }
  }

  start(lock = true) {
    if (this.active) return;
    this._resetPointer();
    this.active = true;
    this.locked = document.pointerLockElement === this.canvas;
    if (lock && !this.locked) this._requestLock();
  }

  stop() {
    this.lockSession = null;
    this.active = this.locked = false;
    this._clear();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock?.();
  }

  destroy() {
    this.stop();
    for (const remove of this._cleanups) remove();
    this._cleanups.length = 0;
  }

  setKey(code, down) {
    if (!down) this.keys.delete(code);
    else if (this.active) {
      if (code === 'Space' && !this.keys.has(code)) this.jumpBuffer = 0.12;
      this.keys.add(code);
    }
  }

  toggleFlight() {
    if(this.survival)return this.onNoFlight?.();
    this.flying = !this.flying;
    this.vy = this.grace = this.jumpBuffer = this.leap = 0;
    this.onFlight(this.flying);
  }

  interact(action) {
    if (!this.active) return false;
    if(this.camera===2)this.onFace?.();
    const hit = this.target = cast(this);
    if (!hit) return false;
    let {x, y, z, id} = hit;
    if (action === 'pick') { this.onPick(blockId(id)); return true; }
    if (action === 'place') {
      const shape=shapeOf(id);
      if (shape==='door'||shape==='gate'||shape==='trapdoor') {
        action='use';
        this.hold=null;
        if(this.drag)this.drag.moved=true;
      } else if (!(shape==='slab' && hit.ny && this.canMerge?.(hit))) {
        x += hit.nx; y += hit.ny; z += hit.nz;
        const {half, height} = this.world;
        if (x < -half || x >= half || z < -half || z >= half || y < 1 || y >= height || this.world.get(x, y, z)) return false;
        // With the placement planner, the final shape determines overlap.
        if (!this.canMerge && this.intersectsBlock(x, y, z)) return false;
      }
    } else if (action !== 'dig' || y === 0) return false;
    if(this.onAction(action, x, y, z, id, hit)===false)return false;
    this.actionTime=.34;
    this.target = cast(this);
    return true;
  }

  intersectsBlock(x, y, z) {
    return this.x + R > x + EPS && this.x - R < x + 1 - EPS &&
           this.z + R > z + EPS && this.z - R < z + 1 - EPS &&
           this.y + H > y + EPS && this.y < y + 1 - EPS;
  }

  _solid(x, y, z) {
    return obstructed(this.world,x,y,z,R,H);
  }

  // Each substep is shorter than the player's width, so even a thin pane
  // intersects the footprint before it can be crossed. Stop at its real face.
  _move(axis, delta, stepLimit) {
    if (!delta) return false;
    const {world}=this;
    const limit=world.half-R;
    const target=this[axis]+delta;
    const goal=axis==='y'?Math.max(0,target):clamp(target,-limit,limit);
    const x=axis==='x'?goal:this.x,y=axis==='y'?goal:this.y,z=axis==='z'?goal:this.z;
    const side=delta>0?0:3;
    let top=this.y,end=goal;
    const blocked=obstructed(world,x,y,z,R,H,(i,j,k,box)=>{
      const face=axis==='x'?i+box[side]:axis==='y'?j+box[side+1]:k+box[side+2];
      if(delta>0)end=Math.min(end,face-(axis==='y'?H:R));
      else end=Math.max(end,face+(axis==='y'?0:R));
      top=Math.max(top,j+box[4]);
    });
    // Lift only if the player can clear both the old and new footprints.
    if(blocked && top<=stepLimit && !this._solid(this.x,top,this.z) && !this._solid(x,top,z)){
      this.y=top;
      end=goal;
    }
    this[axis]=end;
    return end!==target;
  }

  _step(dt, dx, dz, sprint, up, down) {
    const depth = this.world.sea - this.y;
    const swimming = !this.flying && depth > 1 && this.leap <= 0;
    const rate = this.flying ? 12 : swimming ? 10 : this.grounded ? 23 : 8;
    const speed = this.flying ? (sprint ? 19 : 10) : swimming ? 3.8 : sprint ? 8 : 5;
    const blend = 1 - Math.exp(-dt * rate);
    this.vx += (dx * speed - this.vx) * blend;
    this.vz += (dz * speed - this.vz) * blend;
    this.leap -= dt;
    if (this.flying) {
      this.vy += ((up - down) * speed * 0.82 - this.vy) * blend;
    } else if (swimming) {
      // Surface gently. A push against a bank lets the swimmer clamber out.
      const rise = up ? clamp((depth - 1.24) * 5.5, -0.6, 5) : down ? -5 : -1.55;
      this.vy += (rise - this.vy) * blend;
      if (this.wall && up && depth < 1.65) {
        this.vy = 10.5;
        this.leap = 0.29;
      }
      this.grace = 0;
    } else {
      this.grace = this.grounded ? 0.09 : this.grace - dt;
      if (this.grace > 0 && (up || this.jumpBuffer > 0)) {
        this.vy = 8.8;
        this.grace = this.jumpBuffer = 0;
      }
      this.vy = Math.max(-TERMINAL_SPEED, this.vy - GRAVITY * dt);
    }
    this.jumpBuffer -= dt;

    // Both axes share one half-block step allowance, even on diagonals.
    const stepLimit=this.grounded&&!this.flying&&!swimming&&this.vy<=0?this.y+.5+EPS:-Infinity;
    this.wall=this.grounded=false;
    if(this._move('x',this.vx*dt,stepLimit)){this.vx=0;this.wall=true}
    if(this._move('z',this.vz*dt,stepLimit)){this.vz=0;this.wall=true}
    if(this._move('y',this.vy*dt,-Infinity)){
      this.grounded=this.vy<0;
      if(this.grounded&&!swimming&&!this.flying)this.impactSpeed=Math.max(this.impactSpeed,-this.vy);
      this.vy=0;
    }
    if (this.y > this.world.height + 12) {
      this.y = this.world.height + 12;
      this.vy = 0;
    }
  }

  update(dt) {
    if (!this.active) return;
    this.actionTime=Math.max(0,this.actionTime-dt);
    this.impactSpeed=0;
    dt = clamp(dt, 0, 0.2);
    const keys = this.keys;
    const forward = keys.has('KeyW') - keys.has('KeyS') + this.padForward;
    const right = keys.has('KeyD') - keys.has('KeyA') + this.padRight;
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || this.padSprint;
    const up = keys.has('Space'), down = keys.has('KeyQ') || this.padDown;
    const scale = 1 / Math.max(1,Math.hypot(forward,right));
    const sin = Math.sin(this.yaw) * scale, cos = Math.cos(this.yaw) * scale;
    const dx = right * cos - forward * sin, dz = -forward * cos - right * sin;
    const n = Math.ceil(dt * 90);
    for (let i = 0; i < n; i++) this._step(dt / n, dx, dz, sprint, up, down);
    this.speed = Math.hypot(this.vx, this.vz);
    this.gait += this.speed * dt * 2.42;
    const bob = this.grounded && !this.flying ? Math.sin(this.gait) * Math.min(this.speed, 6) * 0.007 : 0;
    this.bob += (bob - this.bob) * (1 - Math.exp(-dt * 22));
    const hold = this.hold;
    if (hold && (hold.delay -= dt) <= 0) {
      hold.delay = 0.165;
      hold.used = true;
      this.interact(hold.action);
    }
    this.target = cast(this);
  }

  _bind() {
    const {canvas} = this;
    const listen = (obj, type, fn, opts) => {
      obj.addEventListener(type, fn, opts);
      this._cleanups.push(() => obj.removeEventListener(type, fn, opts));
    };
    const pause = () => {
      if (!this.active) return;
      this.stop();
      this.onPause();
    };
    const look = (x, y, scale) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const s = this.sensitivity * scale;
      this.yaw -= x * s;
      this.pitch = clamp(this.pitch - y * s, -LIMIT, LIMIT);
    };
    const ownsMouse = () => this.active && this.locked && document.pointerLockElement === canvas;
    const mouseLook = ({ movementX: x, movementY: y, timeStamp: time }, fallback) => {
      if (!Number.isFinite(time)) time = fallback;
      const size = Math.max(Math.abs(x), Math.abs(y));
      if (!size || !Number.isFinite(size) || !Number.isFinite(time) || time < this.motionSince || time < this.lastMotion) return;
      // Screen warps arrive as one large step, often followed by its inverse.
      // Keep ordinary motion immediate and allow sustained fast turns.
      const fresh = this.lastMotion === -Infinity || time < this.recenterUntil;
      const limit = fresh ? 48 : 96;
      const previous = Math.max(Math.abs(this.lastDX), Math.abs(this.lastDY));
      const continuing = time - this.lastMotion < 48 && size <= previous * 3 &&
        x * this.lastDX + y * this.lastDY > 0;
      if (size > 240 || (size > limit && !continuing)) {
        // A rejected recenter event must never validate the next half of
        // the jump. Keep fast swipes in a separate, short candidate train.
        const a = this.fastPacket;
        const aligned = a && time >= a.time && time - a.time < 48 &&
          size < a.size * 1.8 && size > a.size * .56 &&
          x * a.x + y * a.y > .82 * Math.hypot(x,y) * Math.hypot(a.x,a.y);
        this.lastDX = this.lastDY = 0;
        this.recenterUntil = time + 80;
        this.fastPacket = size > 240 ? null : {x,y,size,time,n:aligned ? a.n+1 : 1};
        if (!this.fastPacket || this.fastPacket.n < 3) return;
      }
      this.fastPacket = null;
      this.lastMotion = time;
      this.lastDX = x;
      this.lastDY = y;
      look(x, y, 0.0022);
    };
    listen(window, 'blur', pause);
    listen(window, 'resize', () => this._resetPointer());
    listen(document, 'fullscreenchange', () => this._resetPointer());
    listen(document, 'visibilitychange', () => { if (document.hidden) pause(); });
    listen(document, 'pointerlockchange', () => {
      if (document.pointerLockElement === canvas) {
        if (!this.active) return document.exitPointerLock?.();
        this._resetPointer();
        this.locked = true;
      } else if (this.locked) pause();
    });
    listen(window, 'keydown', e => {
      if (!this.active || e.metaKey || e.altKey || e.ctrlKey) return;
      if (e.code === 'Escape') return pause();
      if (movement.has(e.code)) {
        this.setKey(e.code, true);
        e.preventDefault();
      } else if (!e.repeat) {
        if (e.code === 'KeyF') this.toggleFlight();
        else if (/^(?:Digit|Numpad)[1-8]$/.test(e.code)) this.onSelect(Number(e.code.at(-1)) - 1);
      }
    });
    listen(window, 'keyup', e => this.setKey(e.code, false));
    let wheelTime = -Infinity;
    listen(canvas, 'wheel', e => {
      if (!this.active || e.ctrlKey || !e.deltaY) return;
      e.preventDefault();
      if (!e.deltaMode && Math.abs(e.deltaY) < 50 && e.timeStamp - wheelTime < 80) return;
      wheelTime = e.timeStamp;
      this.onSelect(null, Math.sign(e.deltaY));
    }, {passive: false});
    listen(canvas, 'contextmenu', e => e.preventDefault());
    // Use mousemove as the only source of locked motion. A matching pointer
    // event can supply the underlying samples of a browser-batched movement.
    listen(document, 'pointermove', e => {
      if (ownsMouse() && e.pointerType === 'mouse') this.mousePacket = e;
    });
    listen(document, 'mousemove', e => {
      const packet = this.mousePacket;
      this.mousePacket = null;
      if (!ownsMouse()) return;
      const samples = packet?.timeStamp === e.timeStamp ? packet.getCoalescedEvents?.() : null;
      if (samples?.length > 1) {
        for (const sample of samples) mouseLook(sample, e.timeStamp);
      } else mouseLook(e);
    });
    listen(document, 'mousedown', e => {
      if (!ownsMouse() || !actions[e.button]) return;
      e.preventDefault();
      const action = actions[e.button];
      if (action !== 'pick') this.hold = {action, delay: 0.3};
      this.interact(action);
    });
    listen(document, 'mouseup', e => {
      if (this.locked && this.hold?.action === actions[e.button]) this.hold = null;
    });

    // A stationary press performs one edit on release, or repeats on hold.
    // Moving the same pointer starts looking without destroying a block.
    listen(canvas, 'pointerdown', e => {
      if (!this.active || this.locked || document.pointerLockElement === canvas || this.drag || !actions[e.button]) return;
      const action = actions[e.button];
      const scale = e.pointerType === 'touch' ? clamp(2.3 / canvas.clientHeight, 0.003, 0.006) : 0.003;
      this.drag = {id: e.pointerId, x: e.clientX, y: e.clientY, action, scale, moved: false};
      if (action !== 'pick') this.hold = {action, delay: 0.39};
      try { canvas.setPointerCapture?.(e.pointerId); } catch {}
    });
    listen(window, 'pointermove', e => {
      const drag = this.drag;
      if (!drag || e.pointerId !== drag.id || document.pointerLockElement === canvas) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && dx * dx + dy * dy < 16) return;
      this.hold = null;
      drag.moved = true;
      drag.x = e.clientX;
      drag.y = e.clientY;
      // Rebase after a discontinuity so it cannot turn into a second jump
      // or a click on release.
      if (Math.abs(dx) > clamp(canvas.clientWidth * .45, 128, 260) ||
          Math.abs(dy) > clamp(canvas.clientHeight * .45, 128, 260)) return;
      look(dx, dy, drag.scale);
    });
    const end = e => {
      const drag = this.drag;
      if (!drag || drag.id !== e.pointerId) return;
      const tap = e.type === 'pointerup' && !drag.moved && !this.hold?.used;
      this.drag = this.hold = null;
      if (tap) this.interact(drag.action);
    };
    listen(window, 'pointerup', end);
    listen(window, 'pointercancel', end);
    listen(canvas, 'lostpointercapture', end);
  }
}
