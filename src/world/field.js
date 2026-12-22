// แปลงผัก: สถานะแต่ละช่อง การเติบโต และภาพทั้งหมดในแปลง
import * as THREE from 'three';
import { Kit, ball, cyl, lathe } from '../core/geo.js';
import { matCrop, matSolid } from '../core/materials.js';
import { MOIST_HOURS, S } from '../core/state.js';
import { clamp, damp, ease, lerp, rand } from '../core/util.js';
import { CROPS, PLOTS } from '../data/crops.js';
import { plantGeo, soilGeo, toolGeo } from './crops.js';
import { POS, TILE, addBox, addCircle, colliders, rebuildNav } from './layout.js';
import { fencePiece } from './props.js';

const COLS = 8,
  ROWS = 5,
  N = COLS * ROWS;
const cRaw = new THREE.Color('#d9ae78'),
  cDry = new THREE.Color('#c48f5a'),
  cWet = new THREE.Color('#7d5238'),
  tmpC = new THREE.Color(),
  m4 = new THREE.Matrix4(),
  q0 = new THREE.Quaternion(),
  v3 = new THREE.Vector3(),
  one = new THREE.Vector3(1, 1, 1),
  zero = new THREE.Vector3(0, 0, 0);
const upV = new THREE.Vector3(0, 1, 0);

export class Field {
  constructor(scene, fx) {
    this.scene = scene;
    this.fx = fx;
    this.plants = new Array(N).fill(null);
    this.wet = new Float32Array(N);
    this.popT = new Float32Array(N);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.flat = new THREE.InstancedMesh(soilGeo(false), mat, N);
    this.tilled = new THREE.InstancedMesh(soilGeo(true), mat, N);
    for (const im of [this.flat, this.tilled]) {
      im.receiveShadow = true;
      im.frustumCulled = false;
      for (let i = 0; i < N; i++) im.setColorAt(i, cRaw);
      scene.add(im);
    }
    // หยดน้ำบอกว่าต้องรดน้ำ
    const k = new Kit();
    k.put(
      lathe(
        [
          [0, -0.13],
          [0.075, -0.11],
          [0.11, -0.04],
          [0.095, 0.03],
          [0.04, 0.12],
          [0, 0.18],
        ],
        16,
      ),
      ['#3f9fe8', '#8fd6ff'],
    );
    k.put(ball(0.022, 0.035, 0.012, 8, 6), '#ffffff', { p: [-0.045, -0.02, 0.085], r: [0, -0.45, 0] });
    this.drops = new THREE.InstancedMesh(k.geo(), new THREE.MeshBasicMaterial({ vertexColors: true }), N);
    this.drops.frustumCulled = false;
    scene.add(this.drops);
    // กรอบเล็งช่อง
    const rr = (s, r) => {
      const p = new THREE.Shape(),
        h = s / 2;
      p.moveTo(-h + r, -h);
      p.lineTo(h - r, -h);
      p.quadraticCurveTo(h, -h, h, -h + r);
      p.lineTo(h, h - r);
      p.quadraticCurveTo(h, h, h - r, h);
      p.lineTo(-h + r, h);
      p.quadraticCurveTo(-h, h, -h, h - r);
      p.lineTo(-h, -h + r);
      p.quadraticCurveTo(-h, -h, -h + r, -h);
      return p;
    };
    const o = rr(1.26, 0.3);
    o.holes.push(rr(1.1, 0.23));
    const mg = new THREE.ShapeGeometry(o, 8);
    mg.rotateX(-Math.PI / 2);
    this.marker = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: '#fffdf0', transparent: true, opacity: 0.95, depthWrite: false }));
    this.marker.renderOrder = 6;
    this.marker.visible = false;
    scene.add(this.marker);
    this.queued = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.13, 18).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffe169', transparent: true, opacity: 0.95, depthWrite: false }),
      24,
    );
    this.queued.renderOrder = 6;
    this.queued.count = 0;
    this.queued.frustumCulled = false;
    scene.add(this.queued);
    this.frame = new THREE.Group();
    scene.add(this.frame);
    this.cols = [];
    this.layout();
  }
  get dim() {
    return PLOTS[S.plot];
  }
  has(c, r) {
    const d = this.dim,
      c0 = (COLS - d.cols) / 2,
      r0 = Math.floor((ROWS - d.rows) / 2) + (d.rows === 4 ? 1 : 0);
    return c >= c0 && c < c0 + d.cols && r >= r0 && r < r0 + d.rows;
  }
  pos(i) {
    return [POS.field.x + ((i % COLS) - 3.5) * TILE, POS.field.z + (Math.floor(i / COLS) - 2) * TILE];
  }
  at(x, z) {
    const c = Math.round((x - POS.field.x) / TILE + 3.5),
      r = Math.round((z - POS.field.z) / TILE + 2);
    return c >= 0 && r >= 0 && c < COLS && r < ROWS && this.has(c, r) ? r * COLS + c : -1;
  }
  tile(i) {
    return (S.tiles[i] ??= { t: 0, c: null, g: 0, m: 0, f: 0, n: 0 });
  }
  bounds() {
    const d = this.dim;
    const c0 = (COLS - d.cols) / 2,
      r0 = Math.floor((ROWS - d.rows) / 2) + (d.rows === 4 ? 1 : 0);
    const [x0, z0] = this.pos(r0 * COLS + c0),
      [x1, z1] = this.pos((r0 + d.rows - 1) * COLS + c0 + d.cols - 1);
    return { x0: x0 - TILE / 2, z0: z0 - TILE / 2, x1: x1 + TILE / 2, z1: z1 + TILE / 2 };
  }
  /** สร้างพื้นแปลงและรั้วมุมใหม่ตามขนาดปัจจุบัน */
  layout() {
    this.frame.clear();
    for (const c of this.cols) {
      const i = colliders.indexOf(c);
      if (i >= 0) colliders.splice(i, 1);
    }
    this.cols = [];
    const b = this.bounds(),
      w = b.x1 - b.x0 + 0.34,
      d = b.z1 - b.z0 + 0.34,
      cx = (b.x0 + b.x1) / 2,
      cz = (b.z0 + b.z1) / 2;
    const s = new THREE.Shape(),
      hw = w / 2,
      hd = d / 2,
      r = 0.45;
    s.moveTo(-hw + r, -hd);
    s.lineTo(hw - r, -hd);
    s.quadraticCurveTo(hw, -hd, hw, -hd + r);
    s.lineTo(hw, hd - r);
    s.quadraticCurveTo(hw, hd, hw - r, hd);
    s.lineTo(-hw + r, hd);
    s.quadraticCurveTo(-hw, hd, -hw, hd - r);
    s.lineTo(-hw, -hd + r);
    s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    const bg = new THREE.ShapeGeometry(s, 8);
    bg.rotateX(-Math.PI / 2);
    const bed = new THREE.Mesh(bg, new THREE.MeshLambertMaterial({ color: '#b98a57' }));
    bed.position.set(cx, 0.016, cz);
    bed.receiveShadow = true;
    this.frame.add(bed);
    const L = 1.3,
      off = 0.42,
      fg = fencePiece(L);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const x = sx < 0 ? b.x0 - off : b.x1 + off,
          z = sz < 0 ? b.z0 - off : b.z1 + off;
        const a = new THREE.Mesh(fg, matSolid);
        a.position.set(x - sx * L * 0.5, 0, z);
        const e = new THREE.Mesh(fg, matSolid);
        e.position.set(x, 0, z - sz * L * 0.5);
        e.rotation.y = Math.PI / 2;
        for (const m of [a, e]) {
          m.castShadow = m.receiveShadow = true;
          this.frame.add(m);
        }
        this.cols.push(addBox(a.position.x, z, L / 2, 0.06), addBox(x, e.position.z, 0.06, L / 2));
      }
    // สปริงเกลอร์สองฝั่งแปลง
    this.heads = [];
    if (S.up.sprinkler)
      for (const x of [b.x0 - off, b.x1 + off]) {
        const m = new THREE.Mesh((this.sprGeo ??= toolGeo('sprinkler')), matSolid);
        m.position.set(x, 0.33, cz);
        m.scale.setScalar(0.85);
        m.castShadow = m.receiveShadow = true;
        this.frame.add(m);
        this.cols.push(addCircle(x, cz, 0.24));
        this.heads.push([x, cz]);
      }
    rebuildNav();
    this.refresh();
  }
  /** สเปรย์สีดิน + ตำแหน่งช่อง */
  refresh() {
    for (let i = 0; i < N; i++) this.paint(i);
    this.flat.instanceMatrix.needsUpdate = this.tilled.instanceMatrix.needsUpdate = true;
  }
  paint(i) {
    const on = this.has(i % COLS, Math.floor(i / COLS)),
      t = this.tile(i),
      [x, z] = this.pos(i),
      p = this.popT[i],
      s = p > 0 ? 1 + 0.16 * Math.sin((1 - p) * Math.PI) : 1;
    v3.set(x, 0.02, z);
    this.flat.setMatrixAt(i, m4.compose(v3, q0, on && !t.t ? one.set(s, 1, s) : zero.set(0, 0, 0)));
    this.tilled.setMatrixAt(i, m4.compose(v3, q0, on && t.t ? one.set(s, p > 0 ? 1 + p : 1, s) : zero.set(0, 0, 0)));
    this.tilled.setColorAt(i, tmpC.copy(cDry).lerp(cWet, this.wet[i]));
  }
  // ---------- ตรรกะ ----------
  ripe(i) {
    const t = this.tile(i);
    return !!t.c && t.g >= CROPS[t.c].hours;
  }
  /** ช่องนี้ควรทำอะไรต่อ */
  next(i) {
    if (i < 0) return null;
    const t = this.tile(i);
    if (this.ripe(i)) return 'pick';
    if (!t.t) return 'hoe';
    if (!t.c) return 'plant';
    if (t.m <= MOIST_HOURS * 0.34) return 'water';
    return null;
  }
  till(i) {
    const t = this.tile(i);
    if (t.t) return false;
    t.t = 1;
    this.popT[i] = 1;
    return true;
  }
  plant(i, crop, fert) {
    const t = this.tile(i);
    if (!t.t || t.c) return false;
    Object.assign(t, { c: crop, g: 0, f: fert ? 1 : 0, n: CROPS[crop].times || 1 });
    this.sync(i);
    return true;
  }
  water(i) {
    const t = this.tile(i);
    if (!t.t) return false;
    t.m = MOIST_HOURS;
    return true;
  }
  waterAll() {
    for (let i = 0; i < N; i++) {
      const t = S.tiles[i];
      if (t?.t && this.has(i % COLS, Math.floor(i / COLS))) t.m = MOIST_HOURS;
    }
  }
  harvest(i) {
    const t = this.tile(i);
    if (!this.ripe(i)) return null;
    const c = CROPS[t.c],
      crop = t.c,
      gold = Math.random() < (t.f ? 0.15 : 0.045);
    const u = Math.pow(Math.random(), 1.7),
      kg = lerp(c.kg[0], c.kg[1], u) * (gold ? 1.4 : 1);
    t.n -= 1;
    if (c.regrow && t.n > 0) {
      t.g = c.hours - c.regrow;
      this.sync(i);
    } else {
      Object.assign(t, { c: null, g: 0, f: 0, n: 0, t: 0, m: 0 });
      this.sync(i);
      this.popT[i] = 1;
    }
    return { crop, gold, kg };
  }
  dig(i) {
    const t = this.tile(i);
    if (!t.c) return false;
    Object.assign(t, { c: null, g: 0, f: 0, n: 0 });
    this.sync(i);
    this.popT[i] = 1;
    return true;
  }
  grow(h) {
    for (const k in S.tiles) {
      const t = S.tiles[k];
      if (t.c) {
        const H = CROPS[t.c].hours;
        if (t.g < H && t.m > 0) t.g = Math.min(H, t.g + Math.min(h, t.m) * (t.f ? 2 : 1));
      }
      if (t.m > 0) t.m = Math.max(0, t.m - h);
    }
  }
  stage(i) {
    const t = this.tile(i);
    if (!t.c) return -1;
    const p = t.g / CROPS[t.c].hours;
    return p >= 1 ? 3 : p > 0.55 ? 2 : p > 0.2 ? 1 : 0;
  }
  counts() {
    let ripe = 0,
      dry = 0,
      crops = 0;
    for (let i = 0; i < N; i++) {
      const t = S.tiles[i];
      if (!t?.c) continue;
      crops++;
      if (this.ripe(i)) ripe++;
      else if (t.m <= 0) dry++;
    }
    return { ripe, dry, crops };
  }
  // ---------- ภาพ ----------
  sync(i, quiet) {
    const st = this.stage(i);
    let p = this.plants[i];
    if (st < 0) {
      if (p) {
        this.scene.remove(p.m);
        this.plants[i] = null;
      }
      return;
    }
    const crop = this.tile(i).c,
      geo = plantGeo(crop, st);
    if (!p) {
      const m = new THREE.Mesh(geo, matCrop);
      m.castShadow = m.receiveShadow = true;
      const [x, z] = this.pos(i);
      m.position.set(x, 0.09, z);
      m.rotation.y = (i * 2.4) % 6.28;
      this.scene.add(m);
      p = this.plants[i] = { m, st, crop, pop: quiet ? 1 : 0, ry: m.rotation.y, lx: 0, lz: 0, s: 0, spark: rand(0, 1.5) };
    } else if (p.st !== st || p.crop !== crop) {
      p.m.geometry = geo;
      p.st = st;
      p.crop = crop;
      p.pop = quiet ? 1 : 0;
      if (st === 3 && !quiet) {
        const [x, z] = this.pos(i);
        this.fx.sparkle(x, 0.8, z, 6);
      }
    }
  }
  syncAll(quiet = true) {
    for (let i = 0; i < N; i++) {
      this.sync(i, quiet);
      this.wet[i] = this.tile(i).m > 0 ? 1 : 0;
    }
    this.refresh();
  }
  update(dt, time, px, pz, night) {
    let dirty = false,
      nd = 0;
    for (let i = 0; i < N; i++) {
      const t = S.tiles[i];
      if (!t) continue;
      const w = t.t ? clamp(t.m / (MOIST_HOURS * 0.35)) : 0;
      if (Math.abs(w - this.wet[i]) > 0.004) {
        this.wet[i] = damp(this.wet[i], w, 7, dt);
        dirty = true;
      }
      if (this.popT[i] > 0) {
        this.popT[i] = Math.max(0, this.popT[i] - dt * 4);
        dirty = true;
      }
      if (dirty) this.paint(i);
      const p = this.plants[i];
      if (!p) {
        if (t.c) this.sync(i);
        continue;
      }
      this.sync(i);
      const H = CROPS[t.c].hours,
        pr = t.g / H,
        ripe = pr >= 1;
      p.pop = Math.min(1, p.pop + dt * 1.7);
      const inS = p.st === 0 ? clamp(pr / 0.2) : p.st === 1 ? clamp((pr - 0.2) / 0.35) : p.st === 2 ? clamp((pr - 0.55) / 0.45) : 1;
      const base = p.st === 0 ? lerp(0.55, 1.15, inS) : p.st === 3 ? 1 : lerp(0.82, 1.08, inS),
        k = ease.outElastic(p.pop) * base,
        dry = !ripe && t.m <= 0 ? 1 : 0;
      p.s = damp(p.s, dry, 4, dt);
      const [x, z] = this.pos(i),
        dx = x - px,
        dz = z - pz,
        d = Math.hypot(dx, dz),
        push = clamp(1 - d / 0.72) * 0.55;
      p.lx = damp(p.lx, (dz / (d || 1)) * push, 12, dt);
      p.lz = damp(p.lz, (-dx / (d || 1)) * push, 12, dt);
      const br = ripe ? 1 + Math.sin(time * 2.6 + i) * 0.018 : 1;
      p.m.scale.set(k * (1 + p.s * 0.05), k * br * (1 - p.s * 0.13), k * (1 + p.s * 0.05));
      p.m.rotation.set(p.lx, p.ry, p.lz + p.s * 0.09);
      if (ripe) {
        p.spark -= dt;
        if (p.spark < 0) {
          p.spark = rand(1.1, 2.6);
          this.fx.sparkle(x + rand(-0.35, 0.35), rand(0.45, 1.0), z + rand(-0.2, 0.35), 1);
        }
      }
      if (dry && !night.hideHints) {
        const y = [0.62, 0.85, 1.15][Math.min(p.st, 2)] * (t.c === 'corn' && p.st === 2 ? 1.35 : 1) + 0.2 + Math.sin(time * 3 + i) * 0.045;
        this.drops.setMatrixAt(nd++, m4.compose(v3.set(x, y, z), q0.setFromAxisAngle(upV, Math.sin(time * 1.6 + i) * 0.35), one.set(1, 1, 1)));
        q0.identity();
      }
    }
    this.drops.count = nd;
    this.drops.instanceMatrix.needsUpdate = true;
    if (dirty) {
      this.flat.instanceMatrix.needsUpdate = this.tilled.instanceMatrix.needsUpdate = true;
      this.tilled.instanceColor.needsUpdate = true;
    }
    if (this.marker.visible) {
      const s = 1 + Math.sin(time * 5) * 0.022;
      this.marker.scale.set(s, 1, s);
    }
  }
  mark(i, kind) {
    const m = this.marker;
    if (i < 0) {
      m.visible = false;
      return;
    }
    const [x, z] = this.pos(i);
    if (!m.visible) m.position.set(x, 0.17, z);
    m.visible = true;
    m.position.x = lerp(m.position.x, x, 0.4);
    m.position.z = lerp(m.position.z, z, 0.4);
    m.material.color.set(kind === 'pick' ? '#ffe169' : kind === 'water' ? '#a9e4ff' : kind ? '#fffdf0' : '#d9d2bd');
    m.material.opacity = kind ? 0.95 : 0.45;
  }
  showQueue(list, time) {
    let n = 0;
    for (const i of list) {
      if (n >= 24) break;
      const [x, z] = this.pos(i),
        s = 1 + Math.sin(time * 6 - n) * 0.12;
      this.queued.setMatrixAt(n++, m4.compose(v3.set(x, 0.2, z), q0, one.set(s, 1, s)));
    }
    this.queued.count = n;
    this.queued.instanceMatrix.needsUpdate = true;
  }
}
export { N as TILE_N, COLS };
void cyl;
