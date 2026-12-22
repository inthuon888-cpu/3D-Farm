// โมเดลของตกแต่งทั้งเกาะ
import * as THREE from 'three';
import { Kit, aim, ball, capsule, cone, cyl, deformSmooth, lathe, leaf, rbox, seg, slab, starShape, torus, tube } from '../core/geo.js';
import { matDouble, matGlow, matSolid, matTree } from '../core/materials.js';
import { TAU, lerp, rng, vnoise } from '../core/util.js';

const C = {
  wood: ['#8a5a36', '#b67f4e'],
  woodL: ['#b98555', '#dcae78'],
  woodD: ['#5f3d27', '#80563a'],
  straw: ['#d9b264', '#f3d892'],
  cream: ['#efe0bd', '#fff6df'],
  roof: ['#b9462f', '#ea7350'],
};

/** แผ่นป้ายตัวหนังสือ (วาดด้วย canvas — ต้องโหลดฟอนต์ก่อนสร้างโลก) */
export function textPlate(text, w, h, { color = '#7a4a2a', font = 'Mitr', weight = 600, pad = 0.86 } = {}) {
  const c = document.createElement('canvas'),
    W = 512,
    H = Math.round((W * h) / w);
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  let fs = H * 0.74;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  do {
    g.font = `${weight} ${fs}px ${font}`;
    fs -= 2;
  } while (g.measureText(text).width > W * pad && fs > 10);
  g.fillStyle = color;
  g.fillText(text, W / 2, H * 0.53);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshLambertMaterial({ map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  );
  m.receiveShadow = true;
  return m;
}

// ---------- ต้นไม้ ----------
function puff(r, seed, sq = 0.9) {
  const g = new THREE.SphereGeometry(r, seg(15, 7), seg(10, 5));
  return deformSmooth(g, (v) => {
    const n = vnoise((v.x * 3.1) / r + seed, (v.y * 3.1) / r + (v.z * 2.3) / r + seed) * 0.07 + vnoise((v.x * 6) / r, (v.z * 6) / r + seed) * 0.03;
    v.multiplyScalar(1 + n);
    v.y *= sq;
  });
}
export function treeGeo(seed, { fruit = null, tone = 0 } = {}) {
  const R = rng(seed),
    k = new Kit();
  const greens = [
    ['#2f7d45', '#4fa653', '#93d468'],
    ['#2a7a4c', '#47a35d', '#86d07a'],
    ['#4b8a35', '#79b444', '#bfdf62'],
  ][tone];
  const lean = R.range(-0.08, 0.08);
  k.put(
    tube(
      [
        [0, -0.05, 0],
        [0.02, 0.5, 0],
        [lean, 1.15, 0.03],
        [lean * 1.5, 1.75, 0],
      ],
      [0.25, 0.17, 0.15, 0.13],
      { rad: 10, seg: 9 },
    ),
    ['#7a5236', '#a67648'],
  );
  for (let i = 0; i < 4; i++)
    k.put(
      tube(
        [
          [0, 0.14, 0],
          [0.18, 0.05, 0],
          [0.34, -0.05, 0],
        ],
        [0.1, 0.08, 0.04],
        { rad: 6, seg: 4 },
      ),
      '#80583a',
      { r: [0, i * 1.6 + R(), 0] },
    );
  const lumps = [
    [0, 2.02, 0, 0.92],
    [0.62, 1.72, 0.18, 0.62],
    [-0.6, 1.76, 0.12, 0.64],
    [0.1, 1.7, 0.62, 0.66],
    [-0.08, 1.74, -0.6, 0.62],
    [0.28, 2.6, 0.06, 0.6],
    [-0.3, 2.52, 0.14, 0.52],
  ];
  const cLow = new THREE.Color(greens[0]),
    cMid = new THREE.Color(greens[1]),
    cTop = new THREE.Color(greens[2]),
    t = new THREE.Color();
  const shade = (y, bump) => {
    const f = Math.min(Math.max((y - 1.15) / 1.95, 0), 1);
    t.copy(f < 0.5 ? cLow : cMid).lerp(f < 0.5 ? cMid : cTop, f < 0.5 ? f * 2 : f * 2 - 1);
    return t.multiplyScalar(1 + bump);
  };
  lumps.forEach(([x, y, z, r], i) =>
    k.put(puff(r, seed + i * 7), (v) => shade(v.y + y, vnoise(v.x * 5, v.z * 5 + v.y * 5) * 0.05), { p: [x, y, z] }),
  );
  // ใบเล็ก ๆ เกาะผิวพุ่ม ให้ขอบดูฟู
  const p = new THREE.Vector3();
  for (let i = 0; i < 120; i++) {
    const [lx, ly, lz, lr] = R.pick(lumps),
      yaw = R() * TAU,
      pit = Math.asin(R.range(-0.5, 1));
    p.set(Math.cos(yaw) * Math.cos(pit), Math.sin(pit) * 0.92, Math.sin(yaw) * Math.cos(pit))
      .multiplyScalar(lr * 1.0)
      .add(new THREE.Vector3(lx, ly, lz));
    let inside = false;
    for (const [a, b, c, r] of lumps)
      if (Math.hypot(p.x - a, (p.y - b) / 0.92, p.z - c) < r * 0.93) {
        inside = true;
        break;
      }
    if (inside) continue;
    const y0 = p.y,
      br = R.range(-0.06, 0.16);
    k.put(ball(0.11, 0.035, 0.155, 5, 4), (v) => shade(y0 + 0.08, br), {
      p: p.toArray(),
      r: aim(Math.atan2(p.x - lx, p.z - lz), pit - 0.95, R.range(-0.4, 0.4)),
      s: R.range(0.8, 1.35),
    });
  }
  if (fruit) {
    [
      [0.72, 1.36, 0.55],
      [-0.5, 1.4, 0.72],
      [0.16, 1.5, 1.16],
      [-1.02, 1.62, 0.42],
      [1.12, 1.6, 0.18],
    ].forEach(([x, y, z], i) => {
      k.put(
        tube(
          [
            [0, 0.22, 0],
            [0, 0.1, 0],
          ],
          [0.018, 0.018],
          { rad: 5, seg: 2 },
        ),
        '#5d7a34',
        { p: [x, y, z] },
      );
      k.put(
        deformSmooth(ball(0.13, 0.165, 0.12, 12, 9), (v) => {
          v.x += v.y * 0.25;
        }),
        fruit,
        { p: [x, y, z], r: [0, i, 0.1] },
      );
    });
  }
  return k.geo();
}
export function palmGeo(seed) {
  const R = rng(seed),
    k = new Kit(),
    L = R.range(0.7, 1.15);
  const pts = [
    [0, -0.1, 0],
    [L * 0.18, 0.95, 0],
    [L * 0.52, 1.95, 0],
    [L, 2.9, 0],
  ];
  k.put(tube(pts, [0.21, 0.15, 0.13, 0.12], { rad: 10, seg: 22 }), (v) => new THREE.Color(Math.sin(v.y * 19) > 0.45 ? '#9a744c' : '#c69c69'));
  const top = [L, 2.92, 0];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + R.range(-0.15, 0.15);
    k.put(
      leaf(1.95, 0.62, { curl: R.range(1.5, 1.95), fold: 0.42, seg: 28, cross: 4, notch: 0.62, peak: 0.36, teeth: 11 }),
      (v) => new THREE.Color('#2f8a45').lerp(new THREE.Color('#8fd45c'), Math.min(1, 0.25 + v.z * 0.45 + Math.abs(v.x) * 0.9)),
      { p: top, r: aim(a, R.range(0.45, 0.8)) },
    );
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.5;
    k.put(ball(0.155, 0.165, 0.155, 12, 9), ['#6b4a2c', '#96703f'], { p: [top[0] + Math.cos(a) * 0.17, top[1] - 0.14, Math.sin(a) * 0.17] });
  }
  return k.geo();
}
export function bushGeo(seed, flower) {
  const R = rng(seed),
    k = new Kit();
  [
    [0, 0.3, 0, 0.42],
    [0.36, 0.23, 0.05, 0.3],
    [-0.36, 0.23, 0.02, 0.31],
    [0.05, 0.22, 0.28, 0.3],
  ].forEach(([x, y, z, r], i) => k.put(puff(r, seed + i * 3, 0.86), ['#2f7f45', '#58ad53', '#93d46a'], { p: [x, y, z] }));
  if (flower)
    for (let i = 0; i < 9; i++) {
      const a = R() * TAU,
        e = R.range(0.25, 1.2),
        x = Math.cos(a) * Math.cos(e) * 0.5,
        z = Math.sin(a) * Math.cos(e) * 0.42 + 0.06,
        y = 0.27 + Math.sin(e) * 0.33;
      k.group({ p: [x, y, z], r: aim(Math.atan2(x, z), e - Math.PI / 2 + 0.6), s: 0.8 }, () => flowerHead(k, flower));
    }
  return k.geo();
}
function flowerHead(k, color, petals = 5) {
  for (let i = 0; i < petals; i++)
    k.put(ball(0.055, 0.02, 0.07, 8, 6), color, {
      p: [Math.sin((i / petals) * TAU) * 0.06, 0, Math.cos((i / petals) * TAU) * 0.06],
      r: [0, (i / petals) * TAU, 0],
    });
  k.put(ball(0.038, 0.03, 0.038, 8, 6), '#ffd54a', { p: [0, 0.015, 0] });
}

// ---------- ดอกไม้/หญ้า (ใช้แบบ instanced) ----------
export function flowerGeo(kind) {
  const k = new Kit();
  const stem = (h, x = 0, z = 0) => {
    k.put(
      tube(
        [
          [x, 0, z],
          [x + 0.02, h * 0.5, z],
          [x, h, z],
        ],
        [0.016, 0.013],
        { rad: 5, seg: 3, cap: 1 },
      ),
      '#4c9a45',
    );
  };
  const lf = (yaw, len = 0.2) => k.put(leaf(len, 0.09, { curl: 0.9, seg: 4, cross: 2 }), ['#3f8f45', '#77c257'], { r: aim(yaw, 0.95) });
  lf(0.4);
  lf(2.3);
  lf(4.4);
  if (kind === 'tulip') {
    stem(0.36);
    k.put(
      lathe(
        [
          [0, 0],
          [0.06, 0.02],
          [0.082, 0.08],
          [0.068, 0.14],
          [0.05, 0.155],
        ],
        10,
      ),
      ['#e2455c', '#ff8d9d'],
      { p: [0, 0.35, 0] },
    );
  } else if (kind === 'daisy') {
    stem(0.31);
    k.group({ p: [0, 0.32, 0], r: [0.5, 0, 0], s: 1.25 }, () => flowerHead(k, '#fffdf4', 7));
  } else if (kind === 'marigold') {
    stem(0.27);
    k.put(ball(0.09, 0.075, 0.09, 12, 8), ['#ef8a1f', '#ffc23d'], { p: [0, 0.31, 0] });
    k.put(torus(0.075, 0.03, TAU, 12, 6), '#ffb02e', { p: [0, 0.29, 0], r: [Math.PI / 2, 0, 0] });
  } else if (kind === 'cosmos') {
    stem(0.4);
    k.group({ p: [0, 0.41, 0], r: [0.55, 0.3, 0], s: 1.35 }, () => flowerHead(k, '#f49ac1', 6));
  } else if (kind === 'blue') {
    stem(0.28);
    [0, 1, 2].forEach((i) =>
      k.group({ p: [Math.sin(i * 2.1) * 0.07, 0.29 + i * 0.03, Math.cos(i * 2.1) * 0.07], r: [0.4, i, 0], s: 0.85 }, () =>
        flowerHead(k, '#8fa8ff', 5),
      ),
    );
  }
  return k.geo();
}
export function tuftGeo() {
  const k = new Kit();
  for (let i = 0; i < 5; i++)
    k.put(leaf(0.24 + (i % 3) * 0.05, 0.065, { curl: 0.8, fold: 0.2, seg: 3, cross: 2, peak: 0.3 }), ['#5fae50', '#a6e07c'], {
      r: aim((i / 5) * TAU, 1.12),
      p: [Math.sin(i * 1.9) * 0.03, -0.01, Math.cos(i * 1.9) * 0.03],
    });
  return k.geo();
}

// ---------- บ้านไทย ----------
/** หลังคาจั่วทรงไทย: อ่อนโค้งและมีปลายงอน */
function thaiRoof(k, w, d, h, y, color, trim) {
  const hw = w / 2,
    N = 9,
    th = 0.17;
  const prof = (t) => [hw * t, y + h * Math.pow(1 - t, 1.32)]; // t: 0 = สัน, 1 = ชาย
  for (const sgn of [-1, 1]) {
    const s = new THREE.Shape(),
      top = [],
      bot = [];
    for (let i = 0; i <= N; i++) {
      const [x, yy] = prof(i / N);
      top.push([x * sgn, yy + th]);
      bot.push([x * sgn, yy]);
    }
    s.moveTo(...top[0]);
    top.slice(1).forEach((q) => s.lineTo(...q));
    bot.reverse().forEach((q) => s.lineTo(...q));
    s.closePath();
    k.put(slab(s, d, 0.05), color);
    // แนวกระเบื้อง
    for (let r = 1; r <= 5; r++) {
      const [x, yy] = prof(r / 5.35);
      k.put(capsule(0.045, d - 0.1, 7), color === C.roof ? '#f08a63' : '#fff', { p: [x * sgn, yy + th + 0.035, 0], r: [Math.PI / 2, 0, 0] });
    }
    // ปั้นลม + หางหงส์
    for (const e of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 6; i++) {
        const [x, yy] = prof(i / 6);
        pts.push([x * sgn, yy + th * 0.62, (d / 2 + 0.05) * e]);
      }
      const lst = pts[pts.length - 1];
      pts.push([lst[0] + 0.2 * sgn, lst[1] + 0.04, lst[2]], [lst[0] + 0.3 * sgn, lst[1] + 0.26, lst[2]]);
      k.put(tube(pts, [0.1, 0.1, 0.1, 0.1, 0.08, 0.035], { rad: 8, seg: 20 }), trim);
    }
  }
  k.put(capsule(0.1, d + 0.12, 8), trim, { p: [0, y + h + th, 0], r: [Math.PI / 2, 0, 0] });
  for (const e of [-1, 1])
    k.put(
      tube(
        [
          [0, y + h + 0.1, (d / 2 + 0.05) * e],
          [0, y + h + 0.42, (d / 2 + 0.1) * e],
          [0, y + h + 0.72, (d / 2 + 0.02) * e],
        ],
        [0.1, 0.065, 0.022],
        { rad: 8, seg: 8 },
      ),
      trim,
    );
}
export function house() {
  const k = new Kit(),
    glow = new Kit(),
    g = new THREE.Group();
  const W = 3.7,
    D = 2.7,
    F = 0.62,
    H = 1.75;
  // เสา + พื้นยกใต้ถุน
  for (const x of [-1.65, 0, 1.65]) for (const z of [-1.1, 1.1]) k.put(cyl(0.12, 0.14, F + 0.05, 12), C.woodD, { p: [x, F / 2, z] });
  k.put(rbox(W + 0.5, 0.2, D + 1.25, 0.08), C.woodL, { p: [0, F, 0.42] });
  for (let i = 0; i < 9; i++) k.put(rbox(0.018, 0.012, 0.92, 0.005, 1), '#a87848', { p: [-1.84 + i * 0.46, F + 0.105, 1.52] });
  // ฝาบ้าน + ลูกฟัก
  k.put(rbox(W, H, D, 0.09), ['#c98a55', '#e9b67c'], { p: [0, F + H / 2 + 0.05, 0] });
  for (const x of [-1.8, -0.62, 0.62, 1.8]) k.put(rbox(0.13, H, 0.13, 0.04), C.wood, { p: [x, F + H / 2 + 0.05, D / 2] });
  for (const y of [F + 0.2, F + H - 0.12]) k.put(rbox(W + 0.06, 0.12, 0.1, 0.04), C.wood, { p: [0, y, D / 2 + 0.03] });
  for (const s of [-1, 1]) {
    for (const z of [-0.45, 0.45]) k.put(rbox(0.08, H, 0.1, 0.03), C.wood, { p: [s * (W / 2 + 0.01), F + H / 2, z] });
    k.put(rbox(0.09, 0.1, D, 0.03), C.wood, { p: [s * (W / 2 + 0.01), F + 0.95, 0] });
  }
  // จั่ว
  const gs = new THREE.Shape();
  gs.moveTo(-W / 2, 0);
  gs.quadraticCurveTo(-0.62, 0.55, 0, 1.6);
  gs.quadraticCurveTo(0.62, 0.55, W / 2, 0);
  gs.closePath();
  k.put(slab(gs, D - 0.1, 0.02), ['#d79a62', '#f0c48c'], { p: [0, F + H, 0] });
  k.put(slab(starShape(8, 0.2, 0.13), 0.07, 0.02), '#fff1c9', { p: [0, F + H + 0.52, D / 2 + 0.02] });
  thaiRoof(k, W + 1.3, D + 1.15, 1.72, F + H - 0.14, C.roof, ['#f1d9a2', '#fff3d2']);
  // ประตู
  k.put(rbox(0.92, 1.36, 0.1, 0.05), C.woodD, { p: [0, F + 0.78, D / 2 + 0.05] });
  k.put(rbox(0.76, 1.24, 0.1, 0.05), ['#3e8f86', '#69c2b2'], { p: [0, F + 0.76, D / 2 + 0.09] });
  k.put(rbox(0.56, 0.42, 0.04, 0.03), '#4ea79b', { p: [0, F + 0.46, D / 2 + 0.14] });
  k.put(ball(0.045), '#ffd76a', { p: [0.27, F + 0.74, D / 2 + 0.17] });
  glow.put(rbox(0.46, 0.4, 0.04, 0.08), '#ffe9a8', { p: [0, F + 1.06, D / 2 + 0.135] });
  // หน้าต่าง + บานเกล็ด
  for (const s of [-1, 1]) {
    k.put(rbox(0.72, 0.78, 0.08, 0.04), C.woodD, { p: [s * 1.2, F + 1.02, D / 2 + 0.04] });
    glow.put(rbox(0.58, 0.64, 0.05, 0.03), '#ffe9a8', { p: [s * 1.2, F + 1.02, D / 2 + 0.075] });
    k.put(rbox(0.05, 0.64, 0.04, 0.01), C.cream, { p: [s * 1.2, F + 1.02, D / 2 + 0.11] });
    k.put(rbox(0.58, 0.05, 0.04, 0.01), C.cream, { p: [s * 1.2, F + 1.02, D / 2 + 0.11] });
    k.put(rbox(0.8, 0.16, 0.24, 0.05), C.wood, { p: [s * 1.2, F + 0.55, D / 2 + 0.16] });
    for (let i = 0; i < 4; i++) {
      k.put(ball(0.1, 0.08, 0.1, 9, 7), ['#3f8f45', '#7cc65a'], { p: [s * 1.2 - 0.27 + i * 0.18, F + 0.67, D / 2 + 0.17] });
      k.put(ball(0.052, 0.045, 0.052, 8, 6), i % 2 ? '#ff8fa3' : '#ffd257', { p: [s * 1.2 - 0.27 + i * 0.18, F + 0.75, D / 2 + 0.2] });
    }
  }
  // ระเบียง + บันได
  for (const s of [-1, 1]) {
    for (const x of [0.72, 1.3, 1.92]) k.put(cyl(0.05, 0.05, 0.52, 9), C.woodL, { p: [s * x, F + 0.36, 1.95] });
    k.put(capsule(0.05, 1.24, 8), C.woodL, { p: [s * 1.32, F + 0.6, 1.95], r: [0, 0, Math.PI / 2] });
    k.put(ball(0.09), '#fff1c9', { p: [s * 0.72, F + 0.68, 1.95] });
  }
  for (let i = 0; i < 3; i++) k.put(rbox(1.15, 0.15, 0.32, 0.05), C.woodL, { p: [0, 0.5 - i * 0.2, 2.2 + i * 0.25] });
  // ปล่องไฟ
  g.add(k.mesh(matSolid));
  const gm = glow.mesh(matGlow, { cast: false, receive: false });
  g.add(gm);
  return g;
}

// ---------- ร้านลุงทุย ----------
export function stall(produce) {
  const g = new THREE.Group(),
    k = new Kit(),
    glow = new Kit();
  for (const x of [-1.95, 1.95])
    for (const z of [-0.95, 0.72]) k.put(cyl(0.085, 0.1, z > 0 ? 2.25 : 2.7, 12), C.wood, { p: [x, z > 0 ? 1.12 : 1.35, z] });
  k.put(rbox(4.2, 1.95, 0.12, 0.05), ['#b57a49', '#d7a26a'], { p: [0, 1.0, -0.98] });
  for (let i = 0; i < 7; i++) k.put(rbox(0.03, 1.9, 0.03, 0.01, 1), '#a06a3e', { p: [-1.8 + i * 0.6, 1.0, -0.91] });
  // เคาน์เตอร์ (เว้นช่องให้ลุงทุยยืนด้านขวา)
  k.put(rbox(4.3, 0.16, 0.95, 0.06), C.woodL, { p: [0, 0.86, 0.62] });
  k.put(rbox(4.0, 0.78, 0.7, 0.05), C.wood, { p: [0, 0.4, 0.62] });
  for (let i = 0; i < 8; i++)
    k.put(rbox(0.42, 0.66, 0.05, 0.03), i % 2 ? ['#c98f58', '#dba870'] : ['#bd8350', '#cf9a62'], { p: [-1.72 + i * 0.49, 0.42, 0.98] });
  // กันสาดลายทาง ชายหยัก
  const N = 9,
    aw = 4.7;
  for (let i = 0; i < N; i++) {
    const x = -aw / 2 + (i + 0.5) * (aw / N),
      c = i % 2 ? ['#f2e6c9', '#fffaf0'] : ['#e0574c', '#ff8a72'];
    const s = new THREE.Shape();
    s.moveTo(-1.16, 2.86);
    s.quadraticCurveTo(0.2, 2.72, 1.22, 2.16);
    s.lineTo(1.19, 2.07);
    s.quadraticCurveTo(0.1, 2.62, -1.16, 2.76);
    s.closePath();
    const b = slab(s, aw / N + 0.006, 0.0);
    b.rotateY(-Math.PI / 2);
    k.put(b, c, { p: [x, 0, 0.12] });
    k.put(cyl(aw / N / 2, aw / N / 2, 0.055, 16), c, { p: [x, 2.09, 1.33], r: [Math.PI / 2 - 0.12, 0, 0] });
  }
  // ป้ายร้าน
  k.put(rbox(1.9, 0.62, 0.12, 0.14), ['#8d5b36', '#aa7244'], { p: [0, 2.98, 0.35], r: [-0.12, 0, 0.02] });
  k.put(rbox(1.72, 0.46, 0.06, 0.1), ['#ffe6ad', '#fff6da'], { p: [0, 2.99, 0.41], r: [-0.12, 0, 0.02] });
  const sign = textPlate('ผักลุงทุย', 1.66, 0.46);
  sign.position.set(0, 2.994, 0.4435);
  sign.rotation.set(-0.12, 0, 0.02);
  g.add(sign);
  // ลังผัก
  const crate = (x, z, y = 0.94, rot = 0) =>
    k.group({ p: [x, y, z], r: [0.22, rot, 0] }, () => {
      k.put(rbox(0.74, 0.07, 0.56, 0.02), C.wood);
      for (const s of [-1, 1]) {
        k.put(rbox(0.74, 0.2, 0.05, 0.02), C.woodL, { p: [0, 0.1, s * 0.27] });
        k.put(rbox(0.05, 0.2, 0.56, 0.02), C.woodL, { p: [s * 0.36, 0.1, 0] });
      }
    });
  crate(-1.62, 0.72);
  crate(-0.8, 0.72);
  crate(1.62, 0.72);
  g.add(k.mesh(matSolid));
  // ผักจริงในลัง
  const vk = new Kit(),
    put = (id, x, z, n, s, y = 1.12) => {
      for (let i = 0; i < n; i++)
        vk.putRaw(produce[id], {
          p: [x + ((i % 3) - 1) * 0.2, y + (i > 2 ? 0.05 : 0), z + (Math.floor(i / 3) - 0.5) * 0.2],
          r: [0.5 + i, i * 1.7, 0.3],
          s,
        });
    };
  put('tomato', -1.62, 0.74, 6, 0.42);
  put('carrot', -0.8, 0.74, 6, 0.4);
  put('cabbage', 1.62, 0.74, 5, 0.42);
  g.add(vk.mesh(matDouble));
  // โคมไฟห้อย
  const lk = new Kit();
  for (const x of [-1.95, 1.95]) {
    lk.put(cyl(0.012, 0.012, 0.24, 6), '#6b4a30', { p: [x, 2.1, 1.12] });
    lk.put(cyl(0.05, 0.12, 0.07, 12), '#6b4a30', { p: [x, 1.98, 1.12] });
    glow.put(ball(0.13, 0.15, 0.13), '#ffd98a', { p: [x, 1.84, 1.12] });
    lk.put(cyl(0.07, 0.05, 0.04, 12), '#6b4a30', { p: [x, 1.69, 1.12] });
  }
  g.add(lk.mesh(matSolid));
  g.add(glow.mesh(matGlow, { cast: false, receive: false }));
  // กระสอบ + กระจาดข้างร้าน
  const sk = new Kit();
  for (const [x, z, s] of [
    [-2.7, 0.55, 1],
    [-2.95, 0.0, 0.85],
  ])
    sk.group({ p: [x, 0, z], s }, () => {
      sk.put(
        lathe(
          [
            [0, 0],
            [0.3, 0.02],
            [0.36, 0.25],
            [0.3, 0.52],
            [0.2, 0.62],
            [0.26, 0.72],
            [0.2, 0.74],
            [0, 0.68],
          ],
          16,
        ),
        ['#c9ab74', '#ecd8a8'],
      );
      sk.put(torus(0.2, 0.028, TAU, 14, 6), '#a5523c', { p: [0, 0.62, 0], r: [Math.PI / 2, 0, 0] });
    });
  g.add(sk.mesh(matSolid));
  return g;
}

// ---------- กังหันลม ----------
export function windmill() {
  const g = new THREE.Group(),
    k = new Kit(),
    glow = new Kit();
  k.put(
    lathe(
      [
        [1.12, 0],
        [1.02, 0.3],
        [0.86, 1.6],
        [0.74, 2.7],
        [0.78, 2.78],
        [0.7, 2.86],
      ],
      20,
    ),
    ['#f2e2bd', '#fff7e2'],
  );
  for (const y of [0.18, 1.35, 2.62]) k.put(torus(1.08 - y * 0.118, 0.055, TAU, 24, 7), C.wood, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
  k.put(
    lathe(
      [
        [0.95, 2.76],
        [0.98, 2.86],
        [0.62, 3.35],
        [0.2, 3.78],
        [0, 3.86],
      ],
      20,
    ),
    C.roof,
  );
  k.put(ball(0.09), '#fff1c9', { p: [0, 3.9, 0] });
  k.put(rbox(0.62, 1.05, 0.16, 0.08), C.woodD, { p: [0, 0.52, 1.0], r: [-0.08, 0, 0] });
  k.put(rbox(0.5, 0.94, 0.16, 0.07), ['#3e8f86', '#69c2b2'], { p: [0, 0.5, 1.04], r: [-0.08, 0, 0] });
  k.put(cyl(0.28, 0.28, 0.12, 18), C.woodD, { p: [0, 1.88, 0.8], r: [Math.PI / 2 - 0.08, 0, 0] });
  glow.put(cyl(0.21, 0.21, 0.13, 18), '#ffe9a8', { p: [0, 1.88, 0.82], r: [Math.PI / 2 - 0.08, 0, 0] });
  k.put(cyl(0.09, 0.09, 0.7, 10), C.woodD, { p: [0, 2.95, 0.88], r: [Math.PI / 2, 0, 0] });
  g.add(k.mesh(matSolid), glow.mesh(matGlow, { cast: false, receive: false }));
  const b = new Kit();
  b.put(ball(0.18), ['#c98f58', '#e4b57e']);
  for (let i = 0; i < 4; i++)
    b.group({ r: [0, 0, (i * Math.PI) / 2] }, () => {
      b.put(rbox(0.09, 1.95, 0.06, 0.02), C.wood, { p: [0, 1.02, 0] });
      b.put(rbox(0.5, 1.42, 0.035, 0.015), i % 2 ? '#fff4da' : '#ffd9c4', { p: [0.25, 1.22, 0.01], r: [0, 0.16, 0] });
      for (let j = 0; j < 4; j++) b.put(rbox(0.52, 0.035, 0.05, 0.01), '#a87545', { p: [0.25, 0.62 + j * 0.4, 0.03], r: [0, 0.16, 0] });
    });
  const blades = b.mesh(matSolid);
  blades.position.set(0, 2.95, 1.24);
  g.add(blades);
  g.userData.blades = blades;
  return g;
}

// ---------- ของชิ้นเล็ก ----------
export function bridge() {
  const k = new Kit(),
    L = 1.95,
    n = 11;
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n) * 2 - 1,
      x = u * L,
      y = 0.42 * Math.cos(u * Math.PI * 0.5),
      sl = -0.42 * Math.sin(u * Math.PI * 0.5) * (Math.PI / 2 / L);
    k.put(rbox((L * 2) / n + 0.03, 0.11, 1.9, 0.035, 2), i % 2 ? C.woodL : ['#c08d5c', '#e4b984'], { p: [x, y, 0], r: [0, 0, Math.atan(sl)] });
  }
  for (const z of [-0.92, 0.92]) {
    k.put(
      tube(
        [-1, -0.5, 0, 0.5, 1].map((u) => [u * L * 1.02, 0.42 * Math.cos(u * Math.PI * 0.5) + 0.62, z]),
        [0.062, 0.062],
        { rad: 9, seg: 18 },
      ),
      C.wood,
    );
    for (const u of [-1, -0.5, 0, 0.5, 1]) {
      const y = 0.42 * Math.cos(u * Math.PI * 0.5);
      k.put(cyl(0.065, 0.075, 0.8, 10), C.wood, { p: [u * L, y + 0.28, z] });
      if (Math.abs(u) === 1) k.put(ball(0.1), '#fff1c9', { p: [u * L, y + 0.73, z] });
    }
  }
  return k.mesh(matSolid);
}
export function pier() {
  const k = new Kit(),
    R = rng(5);
  for (let i = 0; i < 17; i++)
    k.put(rbox(1.9 + R.range(-0.06, 0.06), 0.1, 0.4, 0.035, 2), i % 2 ? C.woodL : ['#bd8b5b', '#ddb17d'], {
      p: [R.range(-0.03, 0.03), 0, -1.6 + i * 0.44],
      r: [0, R.range(-0.015, 0.015), 0],
    });
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1]) {
      k.put(cyl(0.11, 0.13, 1.9, 11), C.wood, { p: [s * 0.95, -0.55 + (i % 2 ? 0.18 : 0), -1.2 + i * 1.62] });
      k.put(cyl(0.125, 0.125, 0.07, 11), '#f3e4bf', { p: [s * 0.95, 0.38 + (i % 2 ? 0.18 : 0), -1.2 + i * 1.62] });
    }
  return k.mesh(matSolid);
}
/** เรือหัวโทง ผูกผ้าสามสีที่หัวเรือ */
export function longtail() {
  const k = new Kit(),
    n = 22,
    hull = [],
    idx = [],
    m = 9;
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      w = 0.52 * Math.pow(Math.sin(Math.PI * Math.min(0.12 + t * 0.86, 1)), 0.6),
      rise = 0.95 * Math.pow(t, 5) + 0.12 * Math.pow(1 - t, 3),
      keel = -0.18 + 0.72 * Math.pow(t, 4.2);
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * Math.PI;
      hull.push(-Math.cos(a) * w, lerp(0.24 + rise, keel, Math.pow(Math.sin(a), 0.75)), lerp(-1.9, 2.15, t));
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j,
        b = a + m + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.Float32BufferAttribute(hull, 3));
  hg.setIndex(idx);
  hg.computeVertexNormals();
  k.put(hg, ['#7d4e30', '#b87e4e', '#d9a56b']);
  k.put(cyl(0.44, 0.44, 0.05, 20), ['#a06a3e', '#c89058'], { p: [0, 0.1, -0.35], s: [0.98, 1, 3.3] });
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= n; i += 2) {
      const q = (i * (m + 1) + (s < 0 ? 0 : m)) * 3;
      pts.push([hull[q], hull[q + 1], hull[q + 2]]);
    }
    k.put(tube(pts, [0.045, 0.045], { rad: 7, seg: 24 }), ['#f4e2b6', '#fff3d3']);
  }
  for (const z of [-0.95, 0.1]) k.put(rbox(0.84, 0.06, 0.26, 0.02), C.woodL, { p: [0, 0.2, z] });
  k.put(rbox(0.5, 0.5, 0.5, 0.08), ['#4b5f77', '#7f97b0'], { p: [0, 0.42, -1.62] });
  k.put(
    tube(
      [
        [0, 0.55, -1.7],
        [0, 0.42, -2.4],
        [0, -0.05, -3.1],
      ],
      [0.035, 0.03],
      { rad: 6, seg: 6 },
    ),
    '#8b98a5',
  );
  [
    ['#ff6f7d', 1.0],
    ['#ffd257', 1.1],
    ['#62c9e8', 1.2],
  ].forEach(([c, y], i) => {
    k.put(torus(0.1, 0.045, TAU, 14, 7), c, { p: [0, y - 0.22, 1.93 + i * 0.05], r: [1.15, 0, 0] });
    k.put(leaf(0.52, 0.15, { curl: 0.5, fold: 0.1, seg: 5, cross: 2 }), c, { p: [0.05, y - 0.2, 2.0 + i * 0.04], r: aim(0.5 - i * 0.5, -1.0) });
  });
  const mesh = k.mesh(matDouble);
  return mesh;
}
export function lamp() {
  const g = new THREE.Group(),
    k = new Kit(),
    gl = new Kit();
  k.put(
    lathe(
      [
        [0.2, 0],
        [0.2, 0.06],
        [0.09, 0.14],
        [0.06, 0.3],
        [0.055, 1.62],
        [0.09, 1.66],
        [0.05, 1.7],
      ],
      14,
    ),
    ['#4d6a63', '#6f938a'],
  );
  k.put(
    tube(
      [
        [0, 1.62, 0],
        [0, 1.95, 0],
        [0.18, 2.1, 0],
        [0.36, 2.02, 0],
      ],
      [0.045, 0.035],
      { rad: 7, seg: 12 },
    ),
    '#5d8078',
  );
  k.put(
    lathe(
      [
        [0.02, 1.98],
        [0.1, 1.95],
        [0.17, 1.84],
        [0.16, 1.82],
        [0, 1.86],
      ],
      14,
    ),
    '#4d6a63',
    { p: [0.36, 0, 0] },
  );
  gl.put(ball(0.125, 0.14, 0.125), '#ffe09a', { p: [0.36, 1.74, 0] });
  g.add(k.mesh(matSolid), gl.mesh(matGlow, { cast: false, receive: false }));
  return g;
}
export function ongJar() {
  // โอ่งมังกร
  const k = new Kit();
  k.put(
    lathe(
      [
        [0, 0],
        [0.24, 0],
        [0.4, 0.2],
        [0.45, 0.46],
        [0.36, 0.72],
        [0.27, 0.8],
        [0.32, 0.86],
        [0.3, 0.9],
        [0.23, 0.88],
        [0.22, 0.8],
        [0, 0.78],
      ],
      22,
    ),
    ['#7a3f28', '#a85a38', '#bf7347'],
  );
  k.put(cyl(0.225, 0.225, 0.02, 18), '#6ccbd6', { p: [0, 0.82, 0] });
  k.put(torus(0.44, 0.022, TAU, 28, 6), '#f0c264', { p: [0, 0.34, 0], r: [Math.PI / 2, 0, 0] });
  k.put(torus(0.415, 0.022, TAU, 28, 6), '#f0c264', { p: [0, 0.62, 0], r: [Math.PI / 2, 0, 0] });
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * 5.2;
    pts.push([Math.cos(a) * 0.455, 0.48 + Math.sin(i * 1.5) * 0.06, Math.sin(a) * 0.455]);
  }
  k.put(tube(pts, [0.012, 0.03, 0.03, 0.036, 0.045], { rad: 6, seg: 46 }), '#f7d27c');
  return k.mesh(matSolid);
}
export function mailbox() {
  const k = new Kit();
  k.put(cyl(0.055, 0.065, 0.85, 10), C.wood, { p: [0, 0.42, 0] });
  const s = new THREE.Shape();
  s.moveTo(-0.19, 0);
  s.lineTo(0.19, 0);
  s.lineTo(0.19, 0.18);
  s.absarc(0, 0.18, 0.19, 0, Math.PI);
  s.closePath();
  k.put(slab(s, 0.52, 0.03), ['#e8564b', '#ff8069'], { p: [0, 0.84, 0] });
  k.put(rbox(0.24, 0.05, 0.02, 0.01, 1), '#7c2b25', { p: [0, 1.03, 0.262] });
  k.put(rbox(0.04, 0.24, 0.05, 0.015), '#ffd257', { p: [0.24, 1.08, 0.08] });
  k.put(rbox(0.13, 0.1, 0.05, 0.02), '#ffd257', { p: [0.285, 1.18, 0.08] });
  return k.mesh(matSolid);
}
export function bench() {
  const k = new Kit();
  for (const x of [-0.6, 0.6]) {
    k.put(rbox(0.1, 0.42, 0.5, 0.04), C.wood, { p: [x, 0.21, 0] });
    k.put(rbox(0.09, 0.62, 0.08, 0.03), C.wood, { p: [x, 0.7, -0.24], r: [-0.14, 0, 0] });
  }
  for (let i = 0; i < 3; i++) k.put(rbox(1.5, 0.07, 0.16, 0.03), C.woodL, { p: [0, 0.45, -0.16 + i * 0.18] });
  for (let i = 0; i < 2; i++) k.put(rbox(1.5, 0.15, 0.06, 0.03), C.woodL, { p: [0, 0.68 + i * 0.21, -0.26 - i * 0.03], r: [-0.14, 0, 0] });
  return k.mesh(matSolid);
}
export function signpost() {
  const k = new Kit();
  k.put(cyl(0.065, 0.08, 1.3, 10), C.wood, { p: [0, 0.65, 0] });
  k.put(ball(0.085), '#fff1c9', { p: [0, 1.32, 0] });
  const arrow = (y, dir, c, rot) => {
    const s = new THREE.Shape();
    s.moveTo(-0.42 * dir, -0.13);
    s.lineTo(0.36 * dir, -0.13);
    s.lineTo(0.54 * dir, 0);
    s.lineTo(0.36 * dir, 0.13);
    s.lineTo(-0.42 * dir, 0.13);
    s.closePath();
    k.put(slab(s, 0.07, 0.02), c, { p: [0.08 * dir, y, 0.08], r: [0, rot, 0] });
  };
  arrow(1.08, 1, ['#f3dca4', '#fff2cb'], -0.12);
  arrow(0.76, -1, ['#bfe3c1', '#dcf5d6'], 0.16);
  const g = new THREE.Group();
  g.add(k.mesh(matSolid));
  for (const [t, y, dir, rot] of [
    ['ร้านผัก', 1.08, 1, -0.12],
    ['ท่าเรือ', 0.76, -1, 0.16],
  ]) {
    const o = new THREE.Group(),
      q = textPlate(t, 0.7, 0.23, { pad: 0.94 });
    o.position.set(0.08 * dir, y, 0.08);
    o.rotation.y = rot;
    q.position.set(0, 0, 0.066);
    o.add(q);
    g.add(o);
  }
  return g;
}
export function scarecrow(checkMat) {
  const g = new THREE.Group(),
    k = new Kit();
  k.put(cyl(0.05, 0.06, 1.55, 9), C.wood, { p: [0, 0.77, 0] });
  k.put(capsule(0.045, 1.35, 8), C.wood, { p: [0, 1.05, 0], r: [0, 0, Math.PI / 2] });
  k.put(
    lathe(
      [
        [0.3, 0.52],
        [0.31, 0.58],
        [0.2, 1.05],
        [0.14, 1.2],
        [0, 1.22],
      ],
      14,
    ),
    ['#3f63a3', '#5f87c7'],
  );
  for (const s of [-1, 1]) {
    k.put(
      tube(
        [
          [0.12 * s, 1.09, 0],
          [0.38 * s, 1.05, 0],
          [0.56 * s, 1.02, 0],
        ],
        [0.1, 0.1, 0.12],
        { rad: 9, seg: 6, cap: 2 },
      ),
      '#5f87c7',
    );
    for (let i = 0; i < 5; i++)
      k.put(
        tube(
          [
            [0.56 * s, 1.03, 0],
            [0.76 * s, 1.0 + (i - 2) * 0.045, (i - 2) * 0.03],
          ],
          [0.018, 0.01],
          { rad: 4, seg: 2, cap: 1 },
        ),
        C.straw,
      );
  }
  k.put(ball(0.25, 0.235, 0.24), ['#e2c48b', '#f7e2b1'], { p: [0, 1.42, 0] });
  for (const s of [-1, 1]) {
    k.put(ball(0.03, 0.04, 0.02), '#4a3527', { p: [0.09 * s, 1.45, 0.222] });
    k.put(ball(0.045, 0.03, 0.015), '#f2a08a', { p: [0.15 * s, 1.37, 0.19], r: [0, 0.6 * s, 0] });
  }
  k.put(
    tube(
      [
        [-0.07, 1.36, 0.222],
        [0, 1.335, 0.24],
        [0.07, 1.36, 0.222],
      ],
      [0.011, 0.011],
      { rad: 5, seg: 8 },
    ),
    '#4a3527',
  );
  k.put(
    lathe(
      [
        [0.5, 1.5],
        [0.47, 1.53],
        [0.26, 1.6],
        [0.24, 1.76],
        [0.16, 1.84],
        [0, 1.86],
      ],
      22,
    ),
    C.straw,
  );
  k.put(torus(0.252, 0.026, TAU, 22, 7), '#e0574c', { p: [0, 1.62, 0], r: [Math.PI / 2, 0, 0] });
  g.add(k.mesh(matSolid));
  const sc = new THREE.Mesh(torus(0.17, 0.055, TAU, 22, 8), checkMat);
  sc.rotation.x = Math.PI / 2;
  sc.position.y = 1.2;
  sc.castShadow = true;
  g.add(sc);
  const tail = new THREE.Mesh(leaf(0.42, 0.16, { curl: 0.2, fold: 0.05, seg: 4, cross: 2, peak: 0.6 }), checkMat);
  tail.position.set(0.1, 1.2, 0.17);
  tail.rotation.set(1.45, 0.1, 0, 'YXZ');
  g.add(tail);
  return g;
}
export function rock(seed, s = 1) {
  const k = new Kit();
  k.put(
    deformSmooth(ball(0.5, 0.36, 0.42, 14, 10), (v) => v.multiplyScalar(1 + vnoise(v.x * 3 + seed, v.z * 3 + v.y * 2) * 0.22)),
    ['#7e8a93', '#a7b2b8', '#d2dadb'],
    { p: [0, 0.17, 0], s },
  );
  if (s > 0.8)
    k.put(
      deformSmooth(ball(0.26, 0.2, 0.24, 12, 8), (v) => v.multiplyScalar(1 + vnoise(v.x * 5 + seed, v.z * 5) * 0.2)),
      ['#7e8a93', '#b6c0c4'],
      { p: [0.46, 0.07, 0.2] },
    );
  return k.mesh(matSolid);
}
export function stump() {
  const k = new Kit();
  k.put(
    lathe(
      [
        [0.42, 0],
        [0.32, 0.12],
        [0.3, 0.38],
        [0.27, 0.42],
      ],
      18,
    ),
    C.wood,
  );
  k.put(cyl(0.275, 0.275, 0.02, 18), '#f1d3a0', { p: [0, 0.42, 0] });
  for (const r of [0.09, 0.18]) k.put(torus(r, 0.01, TAU, 20, 5), '#c99a63', { p: [0, 0.435, 0], r: [Math.PI / 2, 0, 0] });
  return k.mesh(matSolid);
}
export function fencePiece(len) {
  const k = new Kit(),
    n = Math.max(2, Math.round(len / 0.42));
  for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * len;
    k.put(rbox(0.13, 0.56, 0.06, 0.03, 2), ['#e8d9b8', '#fffaf0'], { p: [x, 0.28, 0] });
    k.put(cone(0.09, 0.1, 4), '#fffaf0', { p: [x, 0.6, 0], r: [0, Math.PI / 4, 0], s: [1, 1, 0.45] });
  }
  for (const y of [0.18, 0.4]) k.put(rbox(len, 0.07, 0.045, 0.02, 2), ['#e2d1ab', '#f7ecd2'], { p: [0, y, -0.04] });
  return k.geo();
}
/** ลานปิกนิกแมวส้ม: เสื่อ ร่ม เบาะ ลังปลา */
export function picnic(checkMat) {
  const g = new THREE.Group(),
    k = new Kit();
  const mat = new THREE.Mesh(rbox(2.0, 0.05, 1.5, 0.02), checkMat);
  mat.position.y = 0.03;
  mat.receiveShadow = true;
  g.add(mat);
  k.put(cyl(0.04, 0.045, 2.2, 8), ['#e9ddc0', '#fff'], { p: [-0.7, 1.1, -0.5], r: [0, 0, 0.06] });
  for (let i = 0; i < 8; i++) {
    const w = lathe(
      [
        [0.0, 0.46],
        [0.42, 0.36],
        [0.82, 0.14],
        [1.02, -0.05],
      ],
      4,
    );
    const s = new THREE.SphereGeometry(1.08, 5, 6, (i / 8) * TAU, TAU / 8, 0, 1.12);
    s.scale(1, 0.62, 1);
    k.put(s, i % 2 ? '#fff8e6' : '#ffb347', { p: [-0.77, 1.66, -0.5], r: [0, 0, 0.06] });
    w.dispose();
  }
  k.put(ball(0.06), '#ffb347', { p: [-0.8, 2.35, -0.5] });
  k.put(ball(0.32, 0.1, 0.3), ['#7fbfd6', '#b8e3ee'], { p: [0.55, 0.12, -0.35] });
  k.put(rbox(0.5, 0.3, 0.36, 0.05), C.woodL, { p: [0.75, 0.2, 0.38], r: [0, 0.3, 0] });
  k.put(rbox(0.52, 0.04, 0.38, 0.02), C.wood, { p: [0.75, 0.3, 0.38], r: [0, 0.3, 0] });
  k.put(ball(0.05, 0.05, 0.13, 10, 8), ['#6fa8c8', '#b9dcec'], { p: [0.7, 0.39, 0.38], r: [0, 1.2, 0] });
  k.put(cone(0.06, 0.08, 4), '#6fa8c8', { p: [0.57, 0.39, 0.34], r: [0, 1.2, Math.PI / 2], s: [1, 1, 0.4] });
  g.add(k.mesh(matDouble));
  return g;
}
export function cloudGeo(seed) {
  const R = rng(seed),
    k = new Kit(),
    n = R.int(4, 6);
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1,
      r = (1 - u * u * 0.6) * R.range(1.1, 1.6);
    k.put(ball(r * 1.2, r * 0.86, r, 16, 12), ['#dfeef6', '#ffffff', '#ffffff'], { p: [u * 2.9, r * 0.35, R.range(-0.5, 0.5)] });
  }
  return k.geo();
}
export function shellGeo(kind) {
  const k = new Kit();
  if (kind) {
    for (let i = 0; i < 7; i++)
      k.put(ball(0.028, 0.022, 0.11, 7, 5), i % 2 ? '#ffd9d2' : '#fff1ea', {
        r: [0, (i - 3) * 0.27, 0],
        p: [Math.sin((i - 3) * 0.27) * 0.07, 0.03, Math.cos((i - 3) * 0.27) * 0.07],
      });
  } else {
    k.put(slab(starShape(5, 0.17, 0.08), 0.06, 0.025), ['#ff9e6b', '#ffc08f'], { r: [-Math.PI / 2, 0.4, 0], p: [0, 0.03, 0] });
  }
  return k.geo();
}
export { matTree };
