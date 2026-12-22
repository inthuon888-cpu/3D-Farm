// ชุดเครื่องมือปั้นโมเดล: ทุกชิ้นในเกมปั้นด้วยโค้ด ไม่มีไฟล์โมเดลภายนอก
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TAU, clamp, lerp } from './util.js';

const V3 = THREE.Vector3;

/** ระดับความละเอียดของโมเดล: ของไกล/ของที่มีเยอะ ๆ ปั้นหยาบลงได้โดยมองไม่ออก */
let D = 1;
export function withDetail(k, fn) {
  const o = D;
  D = k;
  try {
    return fn();
  } finally {
    D = o;
  }
}
export const seg = (n, min = 3) => (D === 1 ? n : Math.max(Math.min(n, min), Math.round(n * D)));

// ---------- รูปทรงพื้นฐาน ----------
export const ball = (rx, ry = rx, rz = rx, w = 20, h = 14) => {
  const g = new THREE.SphereGeometry(1, seg(w, 5), seg(h, 3));
  g.scale(rx, ry, rz);
  return g;
};
export const cyl = (rt, rb, h, n = 16, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg(n, 5), 1, open);
export const rbox = (w, h, d, r = 0.08, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const capsule = (r, len, n = 12) => new THREE.CapsuleGeometry(r, len, seg(5, 2), seg(n, 6));
export const torus = (R, r, a = TAU, s = 24, rs = 10) => new THREE.TorusGeometry(R, r, seg(rs, 4), seg(s, 10), a);
export const lathe = (pts0, n = 24, pts = pts0[0][1] > pts0[pts0.length - 1][1] ? [...pts0].reverse() : pts0) =>
  new THREE.LatheGeometry(
    pts.map((p) => new THREE.Vector2(Math.max(p[0], 1e-4), p[1])),
    seg(n, 8),
  );
export const cone = (r, h, n = 16) => new THREE.ConeGeometry(r, h, seg(n, 6));

/** ท่อเรียวตามเส้นโค้ง ปลายมน — ใช้ทำเขา หาง กิ่ง ก้าน พริก */
export function tube(points, radii, { rad: rad0 = 8, seg: sg0 = 14, cap: cap0 = 3 } = {}) {
  const rad = seg(rad0, 4),
    sg = seg(sg0, 2),
    cap = D < 0.75 ? Math.min(cap0, 1) : cap0;
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new V3(...p)),
    false,
    'centripetal',
  );
  const fr = curve.computeFrenetFrames(sg, false);
  const rAt = (t) => {
    const f = t * (radii.length - 1),
      i = Math.min(Math.floor(f), radii.length - 2);
    return lerp(radii[i], radii[i + 1], f - i);
  };
  const rings = [];
  for (let c = cap; c > 0; c--) {
    const a = (c / cap) * Math.PI * 0.5;
    rings.push([0, Math.cos(a), -Math.sin(a)]);
  }
  for (let i = 0; i <= sg; i++) rings.push([i / sg, 1, 0]);
  for (let c = 1; c <= cap; c++) {
    const a = (c / cap) * Math.PI * 0.5;
    rings.push([1, Math.cos(a), Math.sin(a)]);
  }
  const pos = [],
    uv = [],
    idx = [];
  const P = new V3(),
    v = new V3();
  rings.forEach(([t, rs, off]) => {
    const i = Math.round(t * sg);
    curve.getPointAt(t, P);
    const r = rAt(t),
      N = fr.normals[i],
      B = fr.binormals[i],
      T = fr.tangents[i];
    for (let j = 0; j <= rad; j++) {
      const a = (j / rad) * TAU;
      v.copy(P)
        .addScaledVector(T, off * r)
        .addScaledVector(N, Math.cos(a) * r * rs + 1e-5)
        .addScaledVector(B, Math.sin(a) * r * rs);
      pos.push(v.x, v.y, v.z);
      uv.push(t, j / rad);
    }
  });
  const w = rad + 1;
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < rad; j++) {
      const a = i * w + j,
        b = a + w;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // เชื่อมนอร์มัลตรงตะเข็บ
  const n = g.attributes.normal;
  for (let i = 0; i < rings.length; i++) {
    const a = i * w,
      b = a + rad;
    v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

/** ใบไม้โค้ง: โคนอยู่ที่ 0 ชี้ไปทาง +Z ด้านบนคือ +Y */
export function leaf(
  len,
  wid,
  { curl = 0.8, fold = 0.35, seg: sg0 = 7, cross: cr0 = 4, peak = 0.42, ruffle = 0, stalk = 0, notch = 0, teeth = 9 } = {},
) {
  const pos = [],
    uv = [],
    idx = [],
    sg = notch ? sg0 : seg(sg0, 4),
    cross = D < 0.75 && !ruffle ? 2 : cr0;
  const sl = stalk / (len + stalk);
  for (let i = 0; i <= sg; i++) {
    const t = i / sg;
    const lt = sl > 0 ? clamp((t - sl) / (1 - sl)) : t;
    const k = Math.log(0.5) / Math.log(peak);
    let w = Math.pow(Math.sin(Math.PI * Math.pow(lt, k)), 0.72) * wid * 0.5;
    if (notch) w *= 1 - notch * (0.5 + 0.5 * Math.cos(lt * Math.PI * 2 * teeth));
    w = Math.max(w, wid * 0.035 * (1 - t));
    const L = len + stalk;
    const a = curl * t;
    const z = Math.abs(curl) < 1e-3 ? L * t : (Math.sin(a) / curl) * L;
    const y = Math.abs(curl) < 1e-3 ? 0 : (-(1 - Math.cos(a)) / curl) * L;
    for (let j = 0; j <= cross; j++) {
      const u = (j / cross) * 2 - 1;
      const up = fold * Math.abs(u) * w + ruffle * Math.sin(lt * 14 + u * 2) * Math.abs(u) * w;
      pos.push(u * w, y + up * Math.cos(a), z + up * Math.sin(a));
      uv.push(j / cross, t);
    }
  }
  const wv = cross + 1;
  for (let i = 0; i < sg; i++)
    for (let j = 0; j < cross; j++) {
      const a = i * wv + j,
        b = a + wv;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** แผ่นหนาขอบมนจากเส้นรอบรูป 2D (อยู่บนระนาบ XY หนาไปตาม Z) */
export function slab(shape, depth, bevel = 0.03, cs = 12) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(depth - bevel * 2, 0.001),
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: cs,
  });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return g;
}
export function starShape(points = 5, R = 1, r = 0.5, rot = 0) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * TAU + Math.PI / 2 + rot,
      q = i % 2 ? r : R;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  s.closePath();
  return s;
}

/** ดัดรูปทรงแบบกำหนดเอง */
export function deform(g, fn) {
  const p = g.attributes.position,
    v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    fn(v, i);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
/** ดัดแล้วคงนอร์มัลเรียบตรงตะเข็บทรงกลม/ทรงกระบอก */
export function deformSmooth(g, fn) {
  deform(g, fn);
  const p = g.attributes.position,
    n = g.attributes.normal;
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    const e = map.get(k);
    if (e) {
      e.n.x += n.getX(i);
      e.n.y += n.getY(i);
      e.n.z += n.getZ(i);
      e.i.push(i);
    } else map.set(k, { n: new V3(n.getX(i), n.getY(i), n.getZ(i)), i: [i] });
  }
  for (const e of map.values()) {
    if (e.i.length < 2) continue;
    e.n.normalize();
    for (const i of e.i) n.setXYZ(i, e.n.x, e.n.y, e.n.z);
  }
  return g;
}

// ---------- รวมชิ้นส่วนเป็นก้อนเดียว ----------
const _q = new THREE.Quaternion(),
  _e = new THREE.Euler();
export function mat4({ p = [0, 0, 0], r = [0, 0, 0], s = 1, q = null } = {}) {
  const sc = typeof s === 'number' ? [s, s, s] : s;
  return new THREE.Matrix4().compose(new V3(...p), q || _q.setFromEuler(_e.set(r[0], r[1], r[2], 'YXZ')).clone(), new V3(...sc));
}

const toCol = (c) => (c instanceof THREE.Color ? c : new THREE.Color(c));

export class Kit {
  constructor() {
    this.parts = [];
    this.stack = [new THREE.Matrix4()];
  }
  get top() {
    return this.stack[this.stack.length - 1];
  }
  /** จัดกลุ่มย่อย */
  group(t, fn) {
    this.stack.push(this.top.clone().multiply(t.isMatrix4 ? t : mat4(t)));
    fn(this);
    this.stack.pop();
    return this;
  }
  /**
   * เติมชิ้นส่วน
   * color: '#hex' หรือ [ล่าง, บน] / [ล่าง, กลาง, บน] เพื่อไล่สีตามแนวตั้ง หรือ fn(v3, normal) => Color
   */
  put(geo, color, t = {}) {
    let g = geo;
    if (!g.index) {
      const n = g.attributes.position.count;
      g.setIndex([...Array(n).keys()]);
    }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
    const pos = g.attributes.position,
      nor = g.attributes.normal,
      n = pos.count;
    const cols = new Float32Array(n * 3);
    if (typeof color === 'function') {
      const v = new V3(),
        nn = new V3();
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(pos, i);
        nn.fromBufferAttribute(nor, i);
        const c = toCol(color(v, nn));
        cols[i * 3] = c.r;
        cols[i * 3 + 1] = c.g;
        cols[i * 3 + 2] = c.b;
      }
    } else if (Array.isArray(color)) {
      g.computeBoundingBox();
      const { min, max } = g.boundingBox,
        h = Math.max(max.y - min.y, 1e-5);
      const cs = color.map(toCol),
        c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const f = clamp((pos.getY(i) - min.y) / h) * (cs.length - 1),
          a = Math.min(Math.floor(f), cs.length - 2);
        c.copy(cs[a]).lerp(cs[a + 1], f - a);
        cols[i * 3] = c.r;
        cols[i * 3 + 1] = c.g;
        cols[i * 3 + 2] = c.b;
      }
    } else {
      const c = toCol(color);
      for (let i = 0; i < n; i++) {
        cols[i * 3] = c.r;
        cols[i * 3 + 1] = c.g;
        cols[i * 3 + 2] = c.b;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.applyMatrix4(this.top.clone().multiply(t.isMatrix4 ? t : mat4(t)));
    this.parts.push(g);
    return this;
  }
  /** ใส่ geometry ที่ลงสีแล้ว */
  putRaw(geo, t = {}) {
    const g = geo.clone();
    g.applyMatrix4(this.top.clone().multiply(t.isMatrix4 ? t : mat4(t)));
    this.parts.push(g);
    return this;
  }
  geo() {
    const g = this.parts.length === 1 ? this.parts[0] : mergeGeometries(this.parts, false);
    this.parts.forEach((p) => p !== g && p.dispose());
    this.parts = [];
    return g;
  }
  mesh(mat, { cast = true, receive = true } = {}) {
    const m = new THREE.Mesh(this.geo(), mat);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }
}

/** เกลี่ยสี geometry เข้าหาสีหนึ่ง (ใช้ทำผักทองคำ) */
export function tintGeo(geo, hexDark, hexLight, amt = 0.9) {
  const g = geo.clone(),
    c = g.attributes.color,
    d = new THREE.Color(hexDark),
    l = new THREE.Color(hexLight),
    t = new THREE.Color(),
    s = new THREE.Color();
  for (let i = 0; i < c.count; i++) {
    s.setRGB(c.getX(i), c.getY(i), c.getZ(i));
    const lum = clamp(Math.sqrt(s.r * 0.3 + s.g * 0.55 + s.b * 0.15) * 1.25);
    t.copy(d).lerp(l, lum);
    s.lerp(t, amt);
    c.setXYZ(i, s.r, s.g, s.b);
  }
  return g;
}

// วางการหมุนให้แกน +Z ชี้ออกทิศ (yaw) พร้อมเงยขึ้น (pitch)
export const aim = (yaw, pitch, roll = 0) => [-pitch, yaw, roll];
