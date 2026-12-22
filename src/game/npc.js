// ชาวเกาะ: ยืนประจำที่ หันมองผู้เล่น เดินไปมาได้
import { clamp, damp, rand, wrapAngle } from '../core/util.js';
import { findPath, walkH } from '../world/layout.js';
export class Npc {
  constructor(id, char, { x, z, yaw = 0, spot, r = 1.5, h = 2.2 }) {
    Object.assign(this, {
      id,
      c: char,
      home: { x, z, yaw },
      x,
      z,
      y: walkH(x, z),
      yaw,
      spot,
      r,
      h,
      emote: '',
      path: null,
      t: rand(3, 8),
      jump: null,
      busy: false,
      free: false,
    });
    char.yaw = char.targetYaw = yaw;
    this.put();
  }
  put() {
    this.c.root.position.set(this.x, this.y, this.z);
  }
  place(x, z, yaw) {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.y = walkH(x, z);
    this.c.yaw = this.c.targetYaw = yaw;
    this.path = this.jump = null;
    this.put();
  }
  goHome() {
    this.place(this.home.x, this.home.z, this.home.yaw);
    this.free = false;
  }
  face(x, z) {
    this.yaw = Math.atan2(x - this.x, z - this.z);
  }
  /** เดินไปยังจุด แล้วกระโดดข้ามเคาน์เตอร์เข้าประจำที่ */
  walkHome(front) {
    return new Promise((r) => {
      this.path = findPath(this.x, this.z, front[0], front[1]) || [front];
      this.after = () => {
        this.jump = { t: 0, x: this.x, z: this.z };
      };
      this.homeDone = r;
    });
  }
  update(dt, p, night) {
    const c = this.c;
    let sp = 0;
    if (this.path?.length) {
      const [tx, tz] = this.path[0],
        dx = tx - this.x,
        dz = tz - this.z,
        d = Math.hypot(dx, dz),
        v = 2.7;
      if (d < 0.12) {
        this.path.shift();
        if (!this.path.length) {
          this.path = null;
          this.after?.();
          this.after = null;
        }
      } else {
        sp = v;
        this.x += (dx / d) * Math.min(d, v * dt);
        this.z += (dz / d) * Math.min(d, v * dt);
        this.yaw = Math.atan2(dx, dz);
        this.y = walkH(this.x, this.z);
      }
    }
    if (this.jump) {
      const j = this.jump;
      j.t += dt / 0.62;
      const u = clamp(j.t),
        H = this.home;
      this.x = j.x + (H.x - j.x) * u;
      this.z = j.z + (H.z - j.z) * u;
      this.y = Math.sin(u * Math.PI) * 1.35;
      this.yaw = Math.PI;
      if (u >= 1) {
        this.jump = null;
        this.y = walkH(H.x, H.z);
        this.yaw = H.yaw;
        this.free = false;
        this.homeDone?.();
        this.homeDone = null;
      }
    }
    c.speed = sp;
    if (!this.busy) c.set(this.jump ? 'cheer' : sp ? 'walk' : this.state || 'idle');
    const d = Math.hypot(p.x - this.x, p.z - this.z),
      near = d < 5 && !sp;
    const want = near ? clamp(wrapAngle(Math.atan2(p.x - this.x, p.z - this.z) - c.yaw), -0.75, 0.75) : 0;
    c.lookY = damp(c.lookY, want, 4, dt);
    this.t -= dt;
    if (this.t < 0 && !this.busy && !sp && c.state === 'idle') {
      this.t = rand(6, 13);
      if (near && d > 2 && Math.random() < 0.55) {
        this.state = 'wave';
        c.mood = 'happy';
        setTimeout(() => {
          this.state = null;
          if (!this.busy) c.mood = 'normal';
        }, 1500);
      }
    }
    if (!this.busy && night > 0.8 && !near && !sp) this.state = 'sleep';
    else if (this.state === 'sleep' && (near || night < 0.5 || this.busy)) this.state = null;
    c.targetYaw = this.yaw;
    this.put();
    c.update(dt);
  }
}
