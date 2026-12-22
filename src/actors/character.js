// ตัวละครทั้งหมด: ปั้นด้วยโค้ด + แอนิเมชันคำนวณสด (ไม่มีไฟล์ริก)
import * as THREE from 'three';
import { Kit, aim, ball, capsule, cone, cyl, deformSmooth, lathe, leaf, rbox, torus, tube } from '../core/geo.js';
import { matChar as matSolid, matCharD as matDouble, warm } from '../core/materials.js';
import { toolGeo } from '../world/crops.js';
import { TAU, clamp, damp, dampAngle, lerp, rand } from '../core/util.js';

const HR = 0.46;
// ทรงหัว: แก้มป่องนิด ๆ ท้ายทอยแบนหน่อย
const headShape = (v) => {
  const y = v.y / HR;
  const cheek = 1 + 0.07 * Math.exp(-Math.pow((y + 0.28) / 0.42, 2));
  v.x *= 1.06 * cheek;
  v.z *= (v.z > 0 ? 1.0 : 0.95) * (1 + 0.03 * Math.exp(-Math.pow((y + 0.3) / 0.4, 2)));
  v.y *= y < 0 ? 0.86 : 0.93;
  return v;
};
const FACE = { a: 1.02, t0: 0.92, t1: 2.3 };
function facePatch(shape = headShape, R = HR) {
  const g = new THREE.SphereGeometry(R * 1.006, 26, 22, Math.PI / 2 - FACE.a, FACE.a * 2, FACE.t0, FACE.t1 - FACE.t0);
  return deformSmooth(g, shape);
}

// ---------- วาดสีหน้า ----------
const S = 512;
function drawFace(kind, o) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.lineCap = g.lineJoin = 'round';
  const cx = S / 2,
    ey = o.eyeY ?? 238,
    dx = o.eyeX ?? 106,
    ew = o.eyeW ?? 28,
    eh = o.eyeH ?? 58,
    ink = o.ink ?? '#3a2a24';
  // แก้ม
  if (o.cheek)
    for (const s of [-1, 1]) {
      const q = g.createRadialGradient(cx + s * (dx + 52), ey + 82, 4, cx + s * (dx + 52), ey + 82, 46);
      q.addColorStop(0, o.cheek);
      q.addColorStop(0.55, o.cheek);
      q.addColorStop(1, 'rgba(255,140,120,0)');
      g.fillStyle = q;
      g.beginPath();
      g.ellipse(cx + s * (dx + 52), ey + 82, 46, 32, 0, 0, TAU);
      g.fill();
    }
  const eye = kind.eye;
  for (const s of [-1, 1]) {
    const x = cx + s * dx;
    if (eye === 'open' || eye === 'wide' || eye === 'side') {
      const h = eye === 'wide' ? eh * 1.12 : eh,
        sh = kind.look ? kind.look * 7 : 0;
      if (o.eyeWhite) {
        g.fillStyle = o.eyeWhite;
        g.beginPath();
        g.ellipse(x, ey, ew * 1.25, h * 1.08, 0, 0, TAU);
        g.fill();
      }
      g.fillStyle = ink;
      g.beginPath();
      g.ellipse(x + sh, ey, ew, h, 0, 0, TAU);
      g.fill();
      if (o.iris) {
        const q = g.createLinearGradient(0, ey - h * 0.2, 0, ey + h);
        q.addColorStop(0, 'rgba(0,0,0,0)');
        q.addColorStop(1, o.iris);
        g.fillStyle = q;
        g.beginPath();
        g.ellipse(x + sh, ey, ew * 0.8, h * 0.84, 0, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#fff';
      g.beginPath();
      g.ellipse(x + sh + ew * 0.28, ey - h * 0.4, ew * 0.36, h * 0.26, 0.2, 0, TAU);
      g.fill();
      g.globalAlpha = 0.85;
      g.beginPath();
      g.ellipse(x + sh - ew * 0.34, ey + h * 0.42, ew * 0.18, h * 0.12, 0, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
      if (o.lash) {
        g.strokeStyle = ink;
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(x + s * ew * 0.8, ey - h * 0.55);
        g.quadraticCurveTo(x + s * (ew + 8), ey - h * 0.62, x + s * (ew + 17), ey - h * 0.82);
        g.stroke();
        g.beginPath();
        g.moveTo(x + s * ew * 0.98, ey - h * 0.2);
        g.quadraticCurveTo(x + s * (ew + 10), ey - h * 0.24, x + s * (ew + 19), ey - h * 0.4);
        g.stroke();
      }
    } else {
      g.strokeStyle = ink;
      g.lineWidth = 13;
      g.beginPath();
      const q = ew + 7;
      if (eye === 'happy') {
        g.moveTo(x - q, ey + 14);
        g.quadraticCurveTo(x, ey - 38, x + q, ey + 14);
      } else if (eye === 'closed') {
        g.moveTo(x - q, ey + 4);
        g.quadraticCurveTo(x, ey + 28, x + q, ey + 4);
      } else if (eye === 'blink') {
        g.moveTo(x - q, ey + 8);
        g.lineTo(x + q, ey + 8);
      }
      g.stroke();
    }
    if (o.brow) {
      g.strokeStyle = o.brow;
      g.lineWidth = o.browW ?? 11;
      const by = ey - eh - (kind.eye === 'wide' ? 36 : 25),
        dn = kind.sad ? 20 : 11,
        inn = kind.sad ? -8 : 0;
      g.beginPath();
      g.moveTo(x - s * 20, by + inn);
      g.quadraticCurveTo(x + s * 4, by - 9, x + s * 27, by + dn);
      g.stroke();
    }
  }
  // ปาก
  const my = o.mouthY ?? ey + 100,
    mw = o.mouthW ?? 1;
  g.strokeStyle = o.mouthInk ?? '#7a3b33';
  g.lineWidth = 9;
  const m = o.noMouth ? '' : kind.mouth;
  if (!m) {
    /* สัตว์มีปากเป็นโมเดลแยก */
  } else if (m === 'smile') {
    g.beginPath();
    g.moveTo(cx - 30 * mw, my - 5);
    g.quadraticCurveTo(cx, my + 22, cx + 30 * mw, my - 5);
    g.stroke();
  } else if (m === 'cat') {
    g.beginPath();
    g.moveTo(cx - 32, my - 2);
    g.quadraticCurveTo(cx - 16, my + 20, cx, my - 2);
    g.quadraticCurveTo(cx + 16, my + 20, cx + 32, my - 2);
    g.stroke();
  } else if (m === 'flat') {
    g.beginPath();
    g.moveTo(cx - 17, my + 4);
    g.lineTo(cx + 17, my + 4);
    g.stroke();
  } else if (m === 'frown') {
    g.beginPath();
    g.moveTo(cx - 22, my + 12);
    g.quadraticCurveTo(cx, my - 9, cx + 22, my + 12);
    g.stroke();
  } else {
    const big = m === 'open';
    g.fillStyle = '#8c2f33';
    g.beginPath();
    if (big) {
      g.moveTo(cx - 36 * mw, my - 8);
      g.quadraticCurveTo(cx, my + 2, cx + 36 * mw, my - 8);
      g.quadraticCurveTo(cx + 29 * mw, my + 40, cx, my + 41);
      g.quadraticCurveTo(cx - 29 * mw, my + 40, cx - 36 * mw, my - 8);
    } else g.ellipse(cx, my + 7, m === 'small' ? 13 : 17, m === 'small' ? 10 : 20, 0, 0, TAU);
    g.closePath();
    g.save();
    g.fill();
    g.clip();
    g.fillStyle = '#ff8f8a';
    g.beginPath();
    g.ellipse(cx, my + (big ? 40 : 24), 24 * mw, 16, 0, 0, TAU);
    g.fill();
    g.restore();
  }
  o.extra?.(g, S, kind);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const MOODS = {
  normal: { eye: 'open', mouth: 'smile' },
  blink: { eye: 'blink', mouth: 'smile' },
  happy: { eye: 'happy', mouth: 'open' },
  talk: { eye: 'open', mouth: 'small' },
  talk2: { eye: 'open', mouth: 'o' },
  wow: { eye: 'wide', mouth: 'o' },
  joy: { eye: 'happy', mouth: 'smile' },
  sleep: { eye: 'closed', mouth: 'small' },
  focus: { eye: 'open', mouth: 'flat' },
  sad: { eye: 'open', mouth: 'frown', sad: true },
};
function makeFaces(o) {
  const cache = {};
  return (m) => (cache[m] ??= drawFace(MOODS[m], o));
}

// ---------- โครงตัวละคร ----------
export class Character {
  constructor() {
    this.root = new THREE.Group();
    this.tilt = new THREE.Group();
    this.root.add(this.tilt);
    const j = (p, parent) => {
      const g = new THREE.Group();
      g.position.set(...p);
      parent.add(g);
      return g;
    };
    this.hip = j([0, 0.42, 0], this.tilt);
    this.legL = j([0.115, 0, 0], this.hip);
    this.legR = j([-0.115, 0, 0], this.hip);
    this.torso = j([0, 0, 0], this.hip);
    this.armL = j([0.2, 0.36, 0], this.torso);
    this.armR = j([-0.2, 0.36, 0], this.torso);
    this.handL = j([0, -0.34, 0], this.armL);
    this.handR = j([0, -0.34, 0], this.armR);
    this.neck = j([0, 0.44, 0], this.torso);
    this.head = j([0, 0.36, 0], this.neck);
    this.tail = null;
    this.ears = [];
    this.state = 'idle';
    this.t = 0;
    this.phase = 0;
    this.speed = 0;
    this.blinkT = rand(1, 4);
    this.talking = 0;
    this.pose = { ax: 0, az: 0.2, bx: 0, bz: 0.2, lean: 0, twist: 0, roll: 0, hx: 0, hy: 0, hz: 0, y: 0, lx: 0, rx: 0, hrx: 0, sq: 0 };
    this.lookY = 0;
    this.lookX = 0;
    this.mood = 'normal';
    this.yaw = 0;
    this.targetYaw = 0;
    this.tools = {};
  }
  add(joint, kit, mat = matSolid) {
    const m = kit.mesh(mat);
    joint.add(m);
    return m;
  }
  setFaceSource(fn, shape, R) {
    this.faceFn = fn;
    this.faceMat = warm(
      new THREE.MeshLambertMaterial({ map: fn('normal'), transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    );
    this.faceMesh = new THREE.Mesh(facePatch(shape, R), this.faceMat);
    this.faceMesh.receiveShadow = true;
    this.faceMesh.renderOrder = 5;
    this.head.add(this.faceMesh);
    this.shown = 'normal';
  }
  face(m) {
    if (this.shown !== m) {
      this.shown = m;
      this.faceMat.map = this.faceFn(m);
    }
  }
  setTool(id) {
    if (this.tool === id) return;
    this.tool = id;
    for (const k in this.tools) this.tools[k].visible = k === id;
    if (id && !this.tools[id]) {
      const m = new THREE.Mesh(toolGeo(id), matSolid);
      m.castShadow = true;
      if (id === 'hoe') {
        m.position.set(0, 0, 0.02);
        m.rotation.set(Math.PI / 2, 0, 0);
        m.scale.setScalar(0.94);
        m.position.z = -0.25;
      } else if (id === 'can') {
        m.position.set(0, -0.2, 0.08);
      } else if (id === 'seedbag') {
        m.position.set(0, -0.08, 0.08);
      }
      this.handR.add(m);
      this.tools[id] = m;
    }
  }
  /** ชูของเหนือหัว */
  hold(mesh) {
    if (this.held) this.tilt.remove(this.held);
    this.held = mesh;
    if (mesh) {
      mesh.position.set(0, 0.68, 0.58);
      this.tilt.add(mesh);
    }
  }
  set(state) {
    if (this.state !== state) {
      this.state = state;
      this.t = 0;
    }
  }
  update(dt) {
    this.t += dt;
    const P = this.pose,
      t = this.t,
      T = { ax: 0, az: 0.16, bx: 0, bz: 0.16, lean: 0, twist: 0, roll: 0, hx: 0, hy: 0, hz: 0, y: 0, lx: 0, rx: 0, hrx: 0, sq: 0 };
    let k = 16;
    const s = this.state;
    if (s === 'walk') {
      const run = clamp((this.speed - 2.4) / 3);
      this.phase += dt * lerp(8.5, 13.5, run) * clamp(this.speed / 3, 0.5, 1.15);
      const p = this.phase,
        a = lerp(0.55, 1.0, run);
      T.lx = Math.sin(p) * a;
      T.rx = -Math.sin(p) * a;
      T.ax = -Math.sin(p) * a * 0.95 - run * 0.25;
      T.bx = Math.sin(p) * a * 0.95 - run * 0.25;
      if (this.tool) T.bx = lerp(T.bx, -0.55, 0.75);
      T.az = T.bz = lerp(0.2, 0.42, run);
      T.lean = lerp(0.05, 0.2, run);
      T.y = Math.abs(Math.cos(p)) * lerp(0.035, 0.08, run);
      T.roll = Math.sin(p) * 0.045;
      T.twist = Math.sin(p) * 0.12;
      T.hx = -T.lean * 0.6;
      T.hz = -T.roll * 0.7;
      T.sq = -Math.abs(Math.sin(p)) * 0.02;
      k = 26;
    } else if (s === 'idle') {
      const b = Math.sin(t * 2.1);
      T.sq = b * 0.012;
      T.ax = b * 0.03;
      T.bx = this.tool ? -0.42 : -b * 0.03;
      T.hx = Math.sin(t * 1.05) * 0.025;
      T.hz = Math.sin(t * 0.7) * 0.025;
      T.roll = Math.sin(t * 1.05) * 0.012;
    } else if (s === 'hoe') {
      const u = clamp(t / 0.52);
      const up = u < 0.45 ? easeOut(u / 0.45) : 1 - Math.pow(clamp((u - 0.45) / 0.2), 2.2);
      T.ax = T.bx = lerp(-0.95, -2.75, up);
      T.az = -0.18;
      T.bz = -0.18;
      T.lean = lerp(0.42, -0.16, up);
      T.hx = lerp(0.05, -0.05, up);
      T.y = lerp(-0.05, 0.03, up);
      T.hrx = lerp(0.35, 0.1, up);
      T.lx = -0.28;
      T.rx = 0.3;
      k = 34;
    } else if (s === 'water') {
      const w = Math.sin(t * 13) * 0.05;
      T.bx = -1.12 + w;
      T.bz = 0.02;
      T.ax = -0.5;
      T.az = 0.34;
      T.lean = 0.16;
      T.hx = 0.2;
      T.hrx = clamp(t / 0.16) * 0.95;
      T.lx = -0.12;
      T.rx = 0.16;
      k = 22;
    } else if (s === 'plant' || s === 'pick') {
      const u = clamp(t / (s === 'plant' ? 0.4 : 0.46)),
        d = Math.sin(clamp(u * 1.15) * Math.PI);
      T.y = -0.15 * d;
      T.lean = 0.62 * d;
      T.hx = -0.05 * d;
      T.ax = T.bx = -1.0 * d - (s === 'pick' && u > 0.55 ? (1.1 * (u - 0.55)) / 0.45 : 0);
      T.az = T.bz = 0.06;
      T.lx = -0.75 * d;
      T.rx = 0.5 * d;
      T.sq = -0.05 * d;
      k = 26;
    } else if (s === 'show') {
      const b = Math.sin(t * 5) * 0.03;
      T.ax = T.bx = -1.3 + b;
      T.az = T.bz = -0.16;
      T.hx = -0.1;
      T.lean = -0.05;
      T.y = Math.max(0, Math.sin(clamp(t / 0.35) * Math.PI)) * 0.22;
      T.sq = Math.sin(t * 5) * 0.012;
      k = 16;
    } else if (s === 'wave') {
      T.bx = -2.6;
      T.bz = 0.35 + Math.sin(t * 11) * 0.35;
      T.hz = 0.1;
      T.sq = Math.sin(t * 5) * 0.015;
    } else if (s === 'cheer') {
      const j = Math.abs(Math.sin(t * 7.5));
      T.y = j * 0.2;
      T.ax = T.bx = -2.6;
      T.az = T.bz = 0.42;
      T.sq = (j - 0.5) * 0.06;
    } else if (s === 'sleep') {
      T.hx = 0.32 + Math.sin(t * 1.4) * 0.04;
      T.sq = Math.sin(t * 1.4) * 0.02;
    } else if (s === 'nod') {
      T.hx = 0.1 + Math.sin(t * 9) * 0.12;
      T.ax = -0.5;
      T.bx = -0.5;
      T.az = T.bz = 0.02;
    }
    if (this.talking > 0) {
      this.talking -= dt;
      if (s === 'idle') {
        T.hx += Math.sin(t * 7) * 0.035;
        T.bx = -0.55 + Math.sin(t * 4.2) * 0.3;
        T.bz = 0.3;
        T.ax = -0.12;
        T.roll += Math.sin(t * 3.1) * 0.02;
      }
    }
    if (s === 'idle' || s === 'wave' || s === 'nod') {
      T.hy += this.lookY;
      T.hx += this.lookX;
    }
    for (const q in T) P[q] = damp(P[q], T[q], k, dt);
    this.tilt.position.y = P.y;
    this.tilt.scale.set(1 - P.sq * 0.6, 1 + P.sq, 1 - P.sq * 0.6);
    this.torso.rotation.set(P.lean, P.twist, P.roll);
    this.legL.rotation.x = -P.lx;
    this.legR.rotation.x = -P.rx;
    this.armL.rotation.set(P.ax, 0, P.az);
    this.armR.rotation.set(P.bx, 0, -P.bz);
    this.handR.rotation.x = P.hrx;
    this.head.rotation.set(P.hx, P.hy, P.hz);
    this.yaw = dampAngle(this.yaw, this.targetYaw, 13, dt);
    this.root.rotation.y = this.yaw;
    if (this.held) {
      this.held.rotation.y = Math.sin(this.t * 1.6) * 0.55;
      this.held.position.y = 0.7 + Math.sin(this.t * 4) * 0.02;
    }
    this.tailUpdate?.(dt);
    // กะพริบตา + ขยับปาก
    this.blinkT -= dt;
    let m = this.mood;
    if (s === 'sleep') m = 'sleep';
    else if (this.talking > 0) {
      const f = Math.floor(this.t * 11) % 3;
      m = this.mood === 'happy' || this.mood === 'joy' ? (f ? 'happy' : 'joy') : f === 0 ? 'talk2' : f === 1 ? 'talk' : 'normal';
    } else if (this.blinkT < 0.11 && (m === 'normal' || m === 'focus')) m = 'blink';
    if (this.blinkT < 0) this.blinkT = rand(1.8, 4.8);
    this.face(m);
  }
}
const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 2.4);

// ---------- ผู้เล่น ----------
export const SKINS = ['#ffdcc0', '#f6c49a', '#d99a6c', '#a86f4b'];
export const HAIRS = ['#3b2a26', '#6b4128', '#b8703a', '#e8b655', '#e98aa5', '#6f88c9'];
export const SHIRTS = [
  ['#34508e', '#4f71b8'],
  ['#d9534a', '#f47c67'],
  ['#e9a72f', '#ffcf5c'],
  ['#4a9a62', '#79c886'],
  ['#e77fa6', '#ffaac6'],
  ['#7c62b8', '#a68de0'],
];
export const STYLES = [
  ['juk', 'ผมจุก'],
  ['klae', 'ผมแกละ'],
  ['bob', 'บ๊อบเต่อ'],
  ['short', 'สั้นเซอร์'],
];
export const HATS = [
  ['ngob', 'งอบ'],
  ['straw', 'หมวกฟาง'],
  ['flower', 'มงกุฎดอกไม้'],
  ['none', 'ไม่ใส่'],
];

function hairShell(k, color, limit, vol = 0.055, wave = 0) {
  const W = 56,
    H = 13,
    pos = [],
    idx = [],
    v = new THREE.Vector3();
  for (let i = 0; i <= H + 1; i++)
    for (let j = 0; j <= W; j++) {
      const phi = (j / W) * TAU,
        L = limit(phi),
        last = i > H,
        t = Math.min(i / H, 1),
        th = t * L;
      const th2 = Math.max(th, 0.0005);
      v.set(-Math.cos(phi) * Math.sin(th2), Math.cos(th2), Math.sin(phi) * Math.sin(th2)).multiplyScalar(HR);
      headShape(v);
      const e = last ? -0.01 : vol * (1 - Math.pow(t, 5) * 0.55) * (1 + wave * Math.sin(phi * 9) * t);
      v.multiplyScalar(1 + e / HR);
      pos.push(v.x, v.y, v.z);
    }
  for (let i = 0; i <= H; i++)
    for (let j = 0; j < W; j++) {
      const a = i * (W + 1) + j,
        b = a + W + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i <= H + 1; i++) {
    const a = i * (W + 1),
      b = a + W;
    v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  k.put(g, color);
}
const shade = (hex, f) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString();
const bump = (x, c, w) => Math.exp(-Math.pow((x - c) / w, 2));
/** ขอบผม: ค่ามุมจากกระหม่อม ตามทิศรอบหัว (phi = π/2 คือด้านหน้า) */
const hairline = (front, side, back, bangs) => (phi) => {
  const f = Math.sin(phi);
  const base = f > 0 ? lerp(side, front, Math.pow(f, 1.4)) : lerp(side, back, Math.pow(-f, 0.8));
  const b = f > 0.35 ? bangs * (0.5 + 0.5 * Math.cos((phi - Math.PI / 2) * 9.5)) * clamp((f - 0.35) * 3) : 0;
  return base + b;
};

export function makePlayer(look, checkMat) {
  const c = new Character(),
    skin = SKINS[look.skin] ?? SKINS[0],
    hair = HAIRS[look.hair] ?? HAIRS[0],
    [s1, s2] = SHIRTS[look.shirt] ?? SHIRTS[0],
    skinL = shade(skin, 1.0),
    nose = shade(skin, 0.86);
  c.look = { ...look };
  // หัว
  const h = new Kit();
  h.put(deformSmooth(new THREE.SphereGeometry(HR, 40, 28), headShape), skinL);
  for (const s of [-1, 1]) h.put(ball(0.075, 0.09, 0.05, 12, 9), skinL, { p: [s * 0.495, -0.04, -0.02], r: [0, 0, s * -0.15] });
  h.put(ball(0.052, 0.043, 0.05, 12, 9), nose, { p: [0, -0.055, HR * 0.985] });
  c.add(c.head, h);
  const lash = look.style === 'klae' || look.style === 'bob';
  c.setFaceSource(
    makeFaces({ cheek: look.skin > 1 ? 'rgba(226,96,78,.42)' : 'rgba(255,140,128,.55)', iris: '#8a5a3a', brow: shade(hair, 0.9), lash }),
  );
  // ผม
  const hk = new Kit(),
    hc = [shade(hair, 0.82), hair, shade(hair, 1.25)];
  const bare = look.hat === 'none' || look.hat === 'flower';
  if (look.style === 'juk') {
    if (bare) hairShell(hk, hc, hairline(0.62, 1.12, 1.35, 0.0), 0.03);
    else hairShell(hk, hc, hairline(0.93, 1.25, 1.75, 0.2), 0.05);
    if (bare) {
      hk.put(ball(0.135, 0.13, 0.135, 16, 12), hc, { p: [0, 0.53, -0.02] });
      hk.put(cone(0.05, 0.1, 10), hair, { p: [0.0, 0.66, -0.02] });
      hk.put(torus(0.1, 0.034, TAU, 18, 8), '#fffaf0', { p: [0, 0.44, -0.02], r: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 7; i++)
        hk.put(ball(0.03), i % 2 ? '#ffd257' : '#ff8fa3', { p: [Math.sin((i / 7) * TAU) * 0.12, 0.445, Math.cos((i / 7) * TAU) * 0.12 - 0.02] });
    }
  } else if (look.style === 'klae') {
    hairShell(hk, hc, hairline(0.86, 1.42, 1.95, 0.24), 0.05);
    for (const s of [-1, 1]) {
      hk.put(
        tube(
          [
            [s * 0.46, -0.02, -0.08],
            [s * 0.66, -0.06, -0.1],
            [s * 0.7, -0.27, -0.06],
            [s * 0.6, -0.44, -0.02],
          ],
          [0.09, 0.125, 0.1, 0.02],
          { rad: 10, seg: 12 },
        ),
        hc,
      );
      hk.put(torus(0.075, 0.034, TAU, 14, 7), '#ff7b86', { p: [s * 0.505, -0.02, -0.08], r: [0, Math.PI / 2, 0] });
    }
  } else if (look.style === 'bob') hairShell(hk, hc, (p) => hairline(0.92, 2.0, 2.15, 0.12)(p), 0.085);
  else hairShell(hk, hc, hairline(0.8, 1.3, 1.85, 0.32), 0.06, 0.35);
  c.add(c.head, hk, matDouble);
  // หมวก
  const hat = new Kit();
  if (look.hat === 'ngob') {
    const weave = (v) => {
      const r = Math.hypot(v.x, v.z),
        a = Math.atan2(v.z, v.x);
      const l = (Math.sin(a * 26) > 0.72 ? 0.88 : 1) * (Math.sin(r * 60) > 0.8 ? 0.93 : 1);
      return new THREE.Color('#e3bb6c').lerp(new THREE.Color('#fae2a4'), clamp(v.y * 2.2 + 0.35)).multiplyScalar(l);
    };
    hat.put(
      lathe(
        [
          [0.7, -0.05],
          [0.685, 0.0],
          [0.5, 0.11],
          [0.37, 0.2],
          [0.33, 0.33],
          [0.28, 0.375],
          [0.12, 0.39],
          [0, 0.39],
        ],
        48,
      ),
      weave,
    );
    hat.put(torus(0.69, 0.024, TAU, 44, 7), '#c08a45', { p: [0, -0.035, 0], r: [Math.PI / 2, 0, 0] });
    hat.put(torus(0.345, 0.022, TAU, 32, 7), '#c08a45', { p: [0, 0.24, 0], r: [Math.PI / 2, 0, 0] });
  } else if (look.hat === 'straw') {
    hat.put(
      lathe(
        [
          [0.72, 0.03],
          [0.7, 0.0],
          [0.56, 0.0],
          [0.43, 0.05],
          [0.41, 0.2],
          [0.34, 0.33],
          [0.18, 0.385],
          [0, 0.39],
        ],
        44,
      ),
      (v) =>
        new THREE.Color('#efc878')
          .lerp(new THREE.Color('#ffe9b0'), clamp(v.y * 2.4))
          .multiplyScalar(Math.sin(v.y * 90 + Math.hypot(v.x, v.z) * 80) > 0.6 ? 0.93 : 1),
    );
    hat.put(torus(0.425, 0.045, TAU, 36, 8), '#e2564a', { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 1.1] });
  } else if (look.hat === 'flower') {
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * TAU;
      hat.group({ p: [Math.sin(a) * 0.455, -0.02 + (i % 2) * 0.03, Math.cos(a) * 0.44], r: aim(a, 0.5) }, () => {
        const col = ['#ff8fa3', '#fffaf0', '#ffd257', '#a9b8ff'][i % 4];
        for (let q = 0; q < 5; q++)
          hat.put(ball(0.042, 0.052, 0.02, 8, 6), col, { p: [Math.sin((q / 5) * TAU) * 0.048, Math.cos((q / 5) * TAU) * 0.048, 0.03] });
        hat.put(ball(0.03), '#ffb52e', { p: [0, 0, 0.045] });
        hat.put(leaf(0.14, 0.08, { curl: 0.5, seg: 3, cross: 2 }), '#5cab50', { r: aim(1.4, 0.2) });
      });
    }
  }
  if (hat.parts.length) {
    const m = c.add(c.head, hat, matDouble);
    m.position.set(0, look.hat === 'flower' ? 0.24 : 0.2, look.hat === 'flower' ? -0.02 : -0.085);
    m.rotation.x = look.hat === 'flower' ? -0.14 : -0.3;
  }
  // ตัว: เสื้อม่อฮ่อม กางเกงเล ผ้าขาวม้าคาดเอว
  const b = new Kit();
  b.put(
    lathe(
      [
        [0, -0.06],
        [0.2, -0.05],
        [0.245, 0.03],
        [0.228, 0.16],
        [0.185, 0.32],
        [0.13, 0.43],
        [0, 0.45],
      ],
      24,
    ),
    [shade(s1, 0.9), s1, s2],
    { s: [1, 1, 0.86] },
  );
  b.put(rbox(0.05, 0.34, 0.03, 0.012), '#fff7e6', { p: [0, 0.2, 0.19], r: [-0.17, 0, 0] });
  for (let i = 0; i < 3; i++) b.put(ball(0.02, 0.02, 0.012, 8, 6), '#e6c27a', { p: [0, 0.31 - i * 0.1, 0.188 + i * 0.014] });
  b.put(torus(0.118, 0.032, TAU, 20, 8), '#fff7e6', { p: [0, 0.415, 0.005], r: [Math.PI / 2 - 0.12, 0, 0] });
  c.add(c.torso, b);
  const sash = new THREE.Mesh(torus(0.228, 0.05, TAU, 30, 8), checkMat);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 0.06;
  sash.scale.set(1, 0.87, 1.05);
  sash.castShadow = true;
  c.torso.add(sash);
  for (const [x, r] of [
    [0.12, 0.25],
    [0.2, -0.1],
  ]) {
    const t = new THREE.Mesh(leaf(0.26, 0.13, { curl: 0.35, fold: 0.05, seg: 4, cross: 2, peak: 0.6 }), checkMat);
    t.position.set(x, 0.05, 0.2);
    t.rotation.set(1.35, 0.35 + r, 0, 'YXZ');
    c.torso.add(t);
  }
  const p = new Kit();
  p.put(
    lathe(
      [
        [0, -0.14],
        [0.17, -0.13],
        [0.215, -0.04],
        [0.21, 0.05],
        [0, 0.06],
      ],
      20,
    ),
    ['#6b5140', '#8a6b54'],
    { s: [1, 1, 0.86] },
  );
  c.add(c.hip, p);
  for (const leg of [c.legL, c.legR]) {
    const l = new Kit();
    l.put(
      lathe(
        [
          [0, -0.21],
          [0.105, -0.2],
          [0.112, -0.1],
          [0.1, 0.02],
          [0, 0.03],
        ],
        14,
      ),
      ['#6b5140', '#8a6b54'],
    );
    l.put(capsule(0.066, 0.12, 10), skinL, { p: [0, -0.26, 0] });
    l.put(
      deformSmooth(ball(0.1, 0.075, 0.15, 14, 10), (v) => {
        if (v.y < -0.03) v.y = -0.03 + (v.y + 0.03) * 0.3;
      }),
      ['#8c5a34', '#b87d4a'],
      { p: [0, -0.365, 0.035] },
    );
    c.add(leg, l);
  }
  for (const arm of [c.armL, c.armR]) {
    const a = new Kit();
    a.put(
      lathe(
        [
          [0, -0.2],
          [0.09, -0.19],
          [0.094, -0.12],
          [0.075, 0.02],
          [0, 0.055],
        ],
        14,
      ),
      [s1, s2],
    );
    a.put(torus(0.083, 0.018, TAU, 16, 6), '#fff7e6', { p: [0, -0.185, 0], r: [Math.PI / 2, 0, 0] });
    a.put(capsule(0.056, 0.14, 10), skinL, { p: [0, -0.24, 0] });
    a.put(ball(0.078, 0.082, 0.078, 12, 9), skinL, { p: [0, -0.35, 0] });
    c.add(arm, a);
  }
  return c;
}

// ---------- ลุงทุย: ควายไทยใจดี เจ้าของแผงผัก ----------
export function makeBuffalo(checkMat) {
  const c = new Character(),
    sk = ['#5d5560', '#786e78'],
    skL = ['#b59f98', '#d3bfb5'];
  c.root.scale.setScalar(1.16);
  const shape = (v) => {
    v.x *= 1.04;
    v.y *= 0.92;
    v.z *= 0.98;
    return v;
  };
  const h = new Kit();
  h.put(deformSmooth(new THREE.SphereGeometry(HR, 34, 24), shape), ['#655c67', '#857a84']);
  h.put(
    deformSmooth(ball(0.31, 0.205, 0.24, 24, 16), (v) => {
      v.y -= Math.abs(v.x) * 0.1;
    }),
    skL,
    { p: [0, -0.17, 0.33] },
  );
  for (const s of [-1, 1]) h.put(ball(0.036, 0.046, 0.02, 10, 8), '#6d5450', { p: [s * 0.1, -0.095, 0.545], r: [-0.35, s * 0.25, s * 0.35] });
  for (const s of [-1, 1]) {
    h.put(
      tube(
        [
          [s * 0.24, 0.3, -0.06],
          [s * 0.56, 0.38, -0.1],
          [s * 0.78, 0.62, -0.1],
          [s * 0.62, 0.88, -0.05],
        ],
        [0.115, 0.1, 0.075, 0.018],
        { rad: 12, seg: 20 },
      ),
      (v) => new THREE.Color('#e9d3a6').lerp(new THREE.Color('#8a745c'), clamp((v.y - 0.62) * 3.2)),
    );
    for (let i = 0; i < 3; i++)
      h.put(torus(0.108 - i * 0.006, 0.012, TAU, 14, 5), '#cdb486', {
        p: [s * (0.34 + i * 0.07), 0.325 + i * 0.018, -0.075],
        r: [0, Math.PI / 2, 0.25 * s],
      });
  }
  for (let i = 0; i < 7; i++)
    h.put(leaf(0.24, 0.1, { curl: 1.3, seg: 5, cross: 2 }), '#463d48', { p: [(i - 3) * 0.035, 0.4, 0.04], r: aim((i - 3) * 0.3, 0.55) });
  c.add(c.head, h, matDouble);
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(s * 0.43, 0.13, -0.05);
    const k = new Kit();
    k.put(ball(0.19, 0.085, 0.05, 14, 10), sk, { p: [s * 0.15, 0, 0] });
    k.put(ball(0.14, 0.055, 0.03, 12, 8), '#e0aaa2', { p: [s * 0.15, -0.005, 0.032] });
    c.add(e, k);
    e.rotation.z = s * -0.28;
    c.head.add(e);
    c.ears.push(e);
  }
  c.setFaceSource(
    makeFaces({
      eyeY: 178,
      eyeX: 114,
      eyeW: 23,
      eyeH: 42,
      brow: '#3f3640',
      browW: 15,
      ink: '#2b2126',
      cheek: 'rgba(240,130,120,.35)',
      noMouth: true,
    }),
    shape,
  );
  // ปากวาดบนจมูกแทน (แผ่นหน้าถูกจมูกบัง)
  const mouth = new Kit();
  mouth.put(
    tube(
      [
        [-0.12, -0.235, 0.515],
        [0, -0.285, 0.545],
        [0.12, -0.235, 0.515],
      ],
      [0.012, 0.014, 0.012],
      { rad: 6, seg: 10 },
    ),
    '#6d4a44',
  );
  c.mouth = c.add(c.head, mouth);
  const open = new Kit();
  open.put(ball(0.075, 0.06, 0.03, 14, 10), '#8c2f33', { p: [0, -0.275, 0.52], r: [0.35, 0, 0] });
  open.put(ball(0.045, 0.025, 0.02, 10, 7), '#ff8f8a', { p: [0, -0.3, 0.54], r: [0.35, 0, 0] });
  c.mouthO = c.add(c.head, open);
  c.mouthO.visible = false;
  const b = new Kit();
  b.put(
    lathe(
      [
        [0, -0.1],
        [0.27, -0.08],
        [0.33, 0.04],
        [0.32, 0.18],
        [0.24, 0.36],
        [0.16, 0.45],
        [0, 0.47],
      ],
      26,
    ),
    ['#f0ead8', '#fffdf4'],
    { s: [1, 1, 0.92] },
  );
  b.put(
    deformSmooth(new THREE.SphereGeometry(0.345, 22, 16, Math.PI / 2 - 1.0, 2.0, 0.75, 1.62), (v) => {
      v.y = v.y * 0.86 + 0.09;
      v.z *= 0.95;
    }),
    ['#3f8f5e', '#66bb7c'],
  );
  b.put(rbox(0.24, 0.13, 0.03, 0.03), '#8fd69a', { p: [0, 0.02, 0.325] });
  b.put(
    lathe(
      [
        [0, -0.08],
        [0.012, -0.075],
        [0.034, 0.02],
        [0.03, 0.04],
        [0, 0.045],
      ],
      10,
    ),
    '#ff9238',
    { p: [0, 0.2, 0.31], r: [-0.25, 0, 0.3] },
  );
  b.put(
    tube(
      [
        [0, 0.08, -0.3],
        [0, -0.02, -0.46],
        [0.05, -0.2, -0.5],
      ],
      [0.035, 0.025],
      { rad: 7, seg: 8 },
    ),
    sk,
  );
  b.put(ball(0.06, 0.09, 0.06), '#3f3640', { p: [0.055, -0.27, -0.5] });
  c.add(c.torso, b, matDouble);
  const sc = new THREE.Mesh(torus(0.17, 0.065, TAU, 26, 9), checkMat);
  sc.rotation.x = Math.PI / 2 - 0.15;
  sc.position.set(0, 0.43, 0.02);
  sc.castShadow = true;
  c.torso.add(sc);
  const tl = new THREE.Mesh(leaf(0.36, 0.17, { curl: 0.3, fold: 0.05, seg: 5, cross: 2, peak: 0.62 }), checkMat);
  tl.position.set(0.13, 0.42, 0.17);
  tl.rotation.set(1.3, 0.35, 0, 'YXZ');
  c.torso.add(tl);
  const p = new Kit();
  p.put(
    lathe(
      [
        [0, -0.16],
        [0.22, -0.15],
        [0.29, -0.05],
        [0.29, 0.04],
        [0, 0.05],
      ],
      20,
    ),
    ['#3d5488', '#5674ac'],
    { s: [1, 1, 0.92] },
  );
  c.add(c.hip, p);
  c.legL.position.x = 0.14;
  c.legR.position.x = -0.14;
  c.armL.position.set(0.27, 0.34, 0);
  c.armR.position.set(-0.27, 0.34, 0);
  for (const leg of [c.legL, c.legR]) {
    const l = new Kit();
    l.put(capsule(0.12, 0.12, 12), ['#3d5488', '#5674ac'], { p: [0, -0.13, 0] });
    l.put(capsule(0.09, 0.08, 10), sk, { p: [0, -0.27, 0] });
    l.put(cyl(0.1, 0.115, 0.1, 14), '#403842', { p: [0, -0.365, 0.015] });
    c.add(leg, l);
  }
  for (const arm of [c.armL, c.armR]) {
    const a = new Kit();
    a.put(
      lathe(
        [
          [0, -0.14],
          [0.105, -0.13],
          [0.108, -0.06],
          [0.085, 0.03],
          [0, 0.06],
        ],
        14,
      ),
      ['#f0ead8', '#fffdf4'],
    );
    a.put(capsule(0.076, 0.18, 10), sk, { p: [0, -0.2, 0] });
    a.put(ball(0.095, 0.1, 0.095, 12, 9), '#403842', { p: [0, -0.35, 0] });
    c.add(arm, a);
  }
  let et = 0;
  c.tailUpdate = (dt) => {
    et += dt;
    const f = Math.max(0, Math.sin(et * 1.3)) > 0.93 ? Math.sin(et * 34) * 0.22 : 0;
    c.ears.forEach((e, i) => {
      e.rotation.z = (i ? -1 : 1) * 0.28 + f * (i ? 1 : -1);
    });
    const o = c.talking > 0 && Math.floor(et * 10) % 2 === 0;
    c.mouthO.visible = o || c.mood === 'happy';
    c.mouth.visible = !c.mouthO.visible;
  };
  c.root.traverse((o) => {
    if (o.isMesh) o.castShadow = o !== c.faceMesh;
  });
  return c;
}

// ---------- น้องส้ม: แมวส้มสายกิน ----------
export function makeCat() {
  const c = new Character(),
    O = new THREE.Color('#f6a24a'),
    OD = new THREE.Color('#dd7c28'),
    CR = new THREE.Color('#fff3df'),
    tmp = new THREE.Color();
  c.root.scale.setScalar(0.94);
  const shape = (v) => {
    const y = v.y / HR;
    v.x *= 1.14 * (1 + 0.07 * bump(y, -0.35, 0.4));
    v.y *= y < 0 ? 0.82 : 0.88;
    v.z *= 0.95;
    return v;
  };
  const h = new Kit();
  h.put(deformSmooth(new THREE.SphereGeometry(HR, 48, 34), shape), (v) => {
    // ลายเสือบนหน้าผากและแก้ม
    const top = v.y > 0.14 && Math.abs(v.x) < 0.2 && Math.sin(v.x * 48 + Math.PI / 2) > 0.35 ? 1 : 0,
      side = Math.abs(v.x) > 0.36 && v.z > -0.2 && Math.sin(v.y * 40) > 0.45 && v.y > -0.25 && v.y < 0.16 ? 1 : 0;
    tmp.copy(O).lerp(OD, Math.max(top, side) * 0.85);
    const m = clamp(1.4 - Math.hypot(v.x / 0.24, (v.y + 0.23) / 0.19)) * (v.z > 0.1 ? 1 : 0);
    return tmp.lerp(CR, clamp(m * 3));
  });
  for (const s of [-1, 1]) h.put(ball(0.105, 0.082, 0.07, 14, 10), '#fff8ea', { p: [s * 0.072, -0.165, 0.418] });
  h.put(ball(0.036, 0.027, 0.028, 10, 7), '#f2817c', { p: [0, -0.098, 0.482] });
  for (const s of [-1, 1])
    for (const i of [-1, 1])
      h.put(
        tube(
          [
            [s * 0.17, -0.16 + i * 0.022, 0.42],
            [s * 0.4, -0.15 + i * 0.05, 0.42],
            [s * 0.56, -0.17 + i * 0.075, 0.34],
          ],
          [0.0075, 0.004],
          { rad: 4, seg: 6, cap: 1 },
        ),
        '#fff8ea',
      );
  c.add(c.head, h, matDouble);
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(s * 0.29, 0.31, -0.02);
    const k = new Kit();
    k.put(
      deformSmooth(cone(0.17, 0.32, 14), (v) => {
        v.z *= 0.52;
        if (v.y > 0.1) v.x *= 0.9;
      }),
      ['#f6a24a', '#e58a34'],
      { p: [0, 0.1, 0] },
    );
    k.put(
      deformSmooth(cone(0.105, 0.2, 12), (v) => {
        v.z *= 0.4;
      }),
      '#ffc9b5',
      { p: [0, 0.075, 0.055] },
    );
    c.add(e, k);
    e.rotation.set(0, s * 0.18, s * -0.33);
    c.head.add(e);
    c.ears.push(e);
  }
  c.setFaceSource(
    makeFaces({ eyeY: 210, eyeX: 116, eyeW: 28, eyeH: 53, ink: '#33251f', iris: '#8fc046', cheek: 'rgba(255,120,96,.45)', noMouth: true }),
    shape,
  );
  const mk = new Kit();
  mk.put(
    tube(
      [
        [-0.07, -0.205, 0.478],
        [-0.035, -0.235, 0.485],
        [0, -0.205, 0.492],
        [0.035, -0.235, 0.485],
        [0.07, -0.205, 0.478],
      ],
      [0.008, 0.008],
      { rad: 5, seg: 16 },
    ),
    '#8a4b34',
  );
  c.mouth = c.add(c.head, mk);
  const op = new Kit();
  op.put(ball(0.045, 0.04, 0.022, 12, 9), '#8c2f33', { p: [0, -0.245, 0.462], r: [0.4, 0, 0] });
  c.mouthO = c.add(c.head, op);
  c.mouthO.visible = false;
  const b = new Kit();
  b.put(
    lathe(
      [
        [0, -0.1],
        [0.21, -0.09],
        [0.26, 0.02],
        [0.235, 0.18],
        [0.18, 0.34],
        [0.12, 0.43],
        [0, 0.45],
      ],
      24,
    ),
    (v) => tmp.copy(O).lerp(CR, clamp(1.6 - Math.hypot(v.x / 0.14, (v.y - 0.1) / 0.2)) * (v.z > 0.05 ? 1 : 0)),
    { s: [1, 1, 0.9] },
  );
  b.put(
    lathe(
      [
        [0.3, -0.08],
        [0.305, -0.04],
        [0.27, 0.08],
        [0.225, 0.24],
        [0.175, 0.36],
        [0.13, 0.4],
      ],
      24,
    ),
    ['#3f8fb0', '#7ac4dc'],
    { s: [1.02, 1, 0.93] },
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    b.put(ball(0.022), '#fff8ea', { p: [Math.sin(a) * 0.298, -0.02, Math.cos(a) * 0.272] });
  }
  b.put(torus(0.135, 0.034, TAU, 20, 8), '#e2564a', { p: [0, 0.385, 0.005], r: [Math.PI / 2 - 0.1, 0, 0] });
  b.put(ball(0.05), ['#e0a020', '#ffe07a'], { p: [0, 0.345, 0.16] });
  b.put(rbox(0.05, 0.01, 0.02, 0.004, 1), '#8a5a10', { p: [0, 0.335, 0.205] });
  c.add(c.torso, b, matDouble);
  const tail = new THREE.Group();
  tail.position.set(0, 0.02, -0.2);
  const tk = new Kit();
  tk.put(
    tube(
      [
        [0, 0, 0],
        [0, -0.02, -0.22],
        [0, 0.18, -0.42],
        [0, 0.46, -0.4],
        [0, 0.62, -0.28],
      ],
      [0.055, 0.058, 0.06, 0.055, 0.045],
      { rad: 10, seg: 26 },
    ),
    (v) =>
      tmp
        .copy(O)
        .lerp(OD, Math.sin((v.y - v.z) * 22) > 0.35 ? 0.85 : 0)
        .lerp(CR, v.y > 0.55 ? 1 : 0),
  );
  c.add(tail, tk);
  c.torso.add(tail);
  for (const leg of [c.legL, c.legR]) {
    const l = new Kit();
    l.put(capsule(0.088, 0.17, 12), '#f6a24a', { p: [0, -0.18, 0] });
    l.put(ball(0.1, 0.075, 0.14, 14, 10), '#fff3df', { p: [0, -0.355, 0.03] });
    c.add(leg, l);
  }
  for (const arm of [c.armL, c.armR]) {
    const a = new Kit();
    a.put(ball(0.092, 0.09, 0.092, 12, 9), ['#5fb0cc', '#8fd2e4'], { p: [0, -0.02, 0] });
    a.put(capsule(0.062, 0.2, 10), '#f6a24a', { p: [0, -0.18, 0] });
    a.put(ball(0.08, 0.082, 0.08, 12, 9), '#fff3df', { p: [0, -0.34, 0] });
    c.add(arm, a);
  }
  let tt = 0;
  c.tailUpdate = (dt) => {
    tt += dt;
    tail.rotation.set(Math.sin(tt * 1.1) * 0.1, Math.sin(tt * 1.7) * 0.5, Math.sin(tt * 1.7 + 0.8) * 0.18);
    const f = Math.max(0, Math.sin(tt * 0.9)) > 0.95 ? Math.sin(tt * 40) * 0.16 : 0;
    c.ears[0].rotation.z = 0.33 + f;
    const o = c.talking > 0 && Math.floor(tt * 11) % 2 === 0;
    c.mouthO.visible = o || c.mood === 'happy';
  };
  c.root.traverse((o) => {
    if (o.isMesh) o.castShadow = o !== c.faceMesh;
  });
  return c;
}
export const HEAD_R = HR;
