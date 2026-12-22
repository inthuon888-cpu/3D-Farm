// ผู้เล่น: เดิน ชน เดินตามเส้นทาง และแอนิเมชันลงมือทำ
import * as THREE from 'three';
import { makePlayer } from '../actors/character.js';
import { sfx } from '../core/audio.js';
import { S } from '../core/state.js';
import { clamp, damp, wrapAngle } from '../core/util.js';
import { bridgeH, findPath, grassEdge, onPier, path as pathSd, walkH, walkable } from '../world/layout.js';
import { G } from './g.js';

export class Player {
  constructor(scene, checkMat) {
    this.scene = scene;
    this.checkMat = checkMat;
    this.x = 0;
    this.z = 0;
    this.y = 0;
    this.yaw = 0;
    this.vx = 0;
    this.vz = 0;
    this.speed = 0;
    this.path = null;
    this.busy = null;
    this.char = null;
    this.stepK = 0;
    this.idleT = 0;
    this.stuck = 0;
    this.toolT = 0;
  }
  setLook(look) {
    const old = this.char;
    if (old) this.scene.remove(old.root);
    const c = (this.char = makePlayer(look, this.checkMat));
    this.scene.add(c.root);
    c.root.position.set(this.x, this.y, this.z);
    c.yaw = c.targetYaw = this.yaw;
    if (old) {
      c.set(old.state);
      c.mood = old.mood;
      c.root.visible = old.root.visible;
    }
    c.update(0.016);
  }
  place(x, z, yaw = this.yaw) {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.vx = this.vz = this.speed = 0;
    this.path = null;
    this.y = walkH(x, z);
    if (this.char) {
      this.char.root.position.set(x, this.y, z);
      this.char.yaw = this.char.targetYaw = yaw;
    }
  }
  face(x, z) {
    this.yaw = Math.atan2(x - this.x, z - this.z);
    if (this.char) this.char.targetYaw = this.yaw;
  }
  get maxSpeed() {
    return 4.0 * (S.up.shoes ? 1.3 : 1);
  }
  /** เล่นท่า: ev = [[วินาที, ฟังก์ชัน], ...] */
  act(state, dur, ev, { mood = 'focus', done } = {}) {
    this.path = null;
    this.char.set('idle');
    this.char.set(state);
    this.char.mood = mood;
    this.busy = { t: 0, dur, ev: [...ev], done };
    this.vx = this.vz = 0;
  }
  goTo(x, z, onArrive, near = 0) {
    const p = findPath(this.x, this.z, x, z);
    if (!p) {
      return false;
    }
    this.path = p;
    this.onArrive = onArrive || null;
    this.near = near;
    this.stuck = 0;
    return true;
  }
  stop() {
    this.path = null;
    this.onArrive = null;
  }
  tool(id) {
    this.char.setTool(id);
    this.toolT = 2.6;
  }
  update(dt, ix, iz) {
    const c = this.char;
    if (!c) return;
    const b = this.busy;
    if (b) {
      b.t += dt;
      while (b.ev.length && b.t >= b.ev[0][0]) b.ev.shift()[1]();
      if (b.t >= b.dur && this.busy === b) {
        this.busy = null;
        c.mood = 'normal';
        c.set('idle');
        b.done?.();
      }
      ix = iz = 0;
    }
    let tx = 0,
      tz = 0;
    const mx = this.maxSpeed,
      L = Math.hypot(ix, iz);
    if (L > 0.12) {
      this.stop();
      const k = Math.min(1, L);
      tx = (ix / L) * mx * k;
      tz = (iz / L) * mx * k;
    } else if (this.path?.length && !this.busy) {
      const [px, pz] = this.path[0],
        dx = px - this.x,
        dz = pz - this.z,
        d = Math.hypot(dx, dz),
        last = this.path.length === 1;
      if (d < (last ? Math.max(0.07, this.near) : 0.22)) {
        this.path.shift();
        if (!this.path.length) {
          this.path = null;
          const f = this.onArrive;
          this.onArrive = null;
          this.vx *= 0.3;
          this.vz *= 0.3;
          f?.();
        }
      } else {
        const v = last ? Math.min(mx, Math.max(1.3, d * 6)) : mx;
        tx = (dx / d) * v;
        tz = (dz / d) * v;
      }
    }
    const k = tx || tz ? 14 : 17;
    this.vx = damp(this.vx, tx, k, dt);
    this.vz = damp(this.vz, tz, k, dt);
    let sp = Math.hypot(this.vx, this.vz);
    if (sp > 0.02 && !this.busy) {
      const ox = this.x,
        oz = this.z,
        n = Math.max(1, Math.ceil((sp * dt) / 0.12)),
        h = dt / n,
        ok = (x, z) => walkable(x, z, 0.24);
      for (let i = 0; i < n; i++) {
        const nx = this.x + this.vx * h,
          nz = this.z + this.vz * h;
        if (ok(nx, nz)) {
          this.x = nx;
          this.z = nz;
          continue;
        }
        let moved = false; // ลื่นไถลรอบสิ่งกีดขวาง
        for (const a of [0.45, -0.45, 0.85, -0.85, 1.25, -1.25]) {
          const s = Math.sin(a),
            q = Math.cos(a),
            vx = (this.vx * q - this.vz * s) * q,
            vz = (this.vx * s + this.vz * q) * q;
          if (ok(this.x + vx * h, this.z + vz * h)) {
            this.x += vx * h;
            this.z += vz * h;
            moved = true;
            break;
          }
        }
        if (!moved) {
          if (!walkable(this.x, this.z, 0.1)) {
            this.x = ox;
            this.z = oz;
          }
          break;
        }
      }
      const real = Math.hypot(this.x - ox, this.z - oz) / Math.max(dt, 1e-4);
      if (this.path) {
        this.stuck = real < sp * 0.25 ? this.stuck + dt : 0;
        if (this.stuck > 0.5) {
          const f = this.onArrive,
            e = this.path[this.path.length - 1];
          this.stop();
          if (Math.hypot(e[0] - this.x, e[1] - this.z) < 0.9) f?.();
        }
      }
      if (tx || tz) this.yaw = Math.atan2(this.vx, this.vz);
      sp = Math.max(real, sp * 0.4);
    }
    this.speed = sp;
    const y = walkH(this.x, this.z);
    this.y = damp(this.y, y, 18, dt);
    c.root.position.set(this.x, this.y, this.z);
    c.targetYaw = this.yaw;
    c.speed = sp;
    if (!this.busy && (c.state === 'idle' || c.state === 'walk')) c.set(sp > 0.45 ? 'walk' : 'idle');
    if (c.state === 'walk') {
      this.idleT = 0;
      const s = Math.floor(c.phase / Math.PI);
      if (s !== this.stepK) {
        this.stepK = s;
        const wood = bridgeH(this.x, this.z) !== null || onPier(this.x, this.z),
          g = grassEdge(this.x, this.z) > 0,
          p = pathSd(this.x, this.z) < 0 || G.field?.at(this.x, this.z) >= 0;
        sfx('step', wood ? 'wood' : g ? 'sand' : p ? 'path' : 'grass');
        if (sp > 2.6 && !wood && (g || p)) G.fx.dust(this.x, this.y, this.z);
      }
    } else this.idleT += dt;
    if (this.toolT > 0 && !this.busy) {
      this.toolT -= dt;
      if (this.toolT <= 0) c.setTool(null);
    }
    c.lookY = damp(
      c.lookY,
      this.lookAt ? clamp(wrapAngle(Math.atan2(this.lookAt.x - this.x, this.lookAt.z - this.z) - this.yaw), -0.8, 0.8) : 0,
      5,
      dt,
    );
    c.update(dt);
  }
  hold(geo, mat) {
    if (!geo) {
      this.char.hold(null);
      return;
    }
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat),
      g = new THREE.Group(),
      s = 0.34 / geo.boundingSphere.radius,
      q = geo.boundingSphere.center;
    m.scale.setScalar(s);
    m.position.set(-q.x * s, -q.y * s, -q.z * s);
    m.castShadow = true;
    g.add(m);
    this.char.hold(g);
  }
}
