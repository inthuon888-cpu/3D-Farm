// แผนผังเกาะ: ทุกอย่างเป็นฟังก์ชันระยะ (SDF) ค่า < 0 = อยู่ข้างใน
import { clamp, smooth, vnoise, lerp } from '../core/util.js';

export const SEA_Y = -0.5;
export const RIVER_Y = -0.34;
export const CLIFF_H = 2.5;
export const TILE = 1.25;

export const POS = {
  house: { x: -9.2, z: -5.6 },
  stall: { x: 7.4, z: -5.4 },
  field: { x: 0, z: 1.4 },
  cat: { x: 17.6, z: 0.2 },
  spawn: { x: -5.6, z: 5.6 },
  bridge: { x: 13.15, z: 1.0 },
  pier: { x: -9.5, z: 14.6 },
  windmill: { x: 1.2, z: -13.4 },
};

const sdBox = (x, z, hx, hz, r) => {
  const qx = Math.abs(x) - hx + r,
    qz = Math.abs(z) - hz + r;
  return Math.min(Math.max(qx, qz), 0) + Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - r;
};
const sdSeg = (px, pz, ax, az, bx, bz) => {
  const dx = bx - ax,
    dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1));
  return [Math.hypot(px - ax - dx * t, pz - az - dz * t), t];
};
const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return lerp(b, a, h) - k * h * (1 - h);
};

/** เส้นชายฝั่ง: <0 บนเกาะ */
export function shore(x, z) {
  return sdBox(x, z - 0.2, 23.5, 16.4, 10) + vnoise(x * 0.16 + 5, z * 0.16 + 9) * 0.9 + vnoise(x * 0.42, z * 0.42 + 3) * 0.28;
}
/** ขอบหญ้า: <0 บนหญ้า */
export function grassEdge(x, z) {
  const w = 1.5 + 3.3 * smooth(2, 10, z) + 0.9 * smooth(10, 19, Math.abs(x));
  return shore(x, z) + w + vnoise(x * 0.5 + 40, z * 0.5) * 0.22;
}

// แม่น้ำ: [x, z, ครึ่งความกว้าง]
export const RIVER = [
  [13.6, -11.8, 1.8],
  [13.65, -9.4, 1.95],
  [13.8, -7.5, 2.05],
  [13.5, -5.0, 1.45],
  [12.7, -2.4, 1.05],
  [13.05, 1.0, 1.0],
  [14.1, 4.4, 1.08],
  [15.0, 8.0, 1.2],
  [15.7, 11.4, 1.55],
  [16.4, 15.4, 2.4],
  [16.8, 19.5, 3.4],
];
export function river(x, z) {
  let d = 99;
  for (let i = 0; i < RIVER.length - 1; i++) {
    const a = RIVER[i],
      b = RIVER[i + 1];
    const [q, t] = sdSeg(x, z, a[0], a[1], b[0], b[1]);
    d = smin(d, q - lerp(a[2], b[2], t), 0.35);
  }
  return d + vnoise(x * 0.8 + 11, z * 0.8) * 0.1;
}

// ทางเดิน
const PATHS = [
  [
    [-9.2, -3.3],
    [-8.4, -1.4],
    [-6.9, 0.6],
    [-6.5, 3.4],
    [-5.2, 5.6],
    [-2, 6.25],
    [2, 6.25],
    [5.4, 5.7],
    [6.9, 3.6],
    [7.2, 0.4],
    [7.4, -3.4],
  ],
  [
    [7.2, 0.9],
    [9.4, 0.8],
    [11.6, 1.0],
  ],
  [
    [14.6, 1.0],
    [16.2, 1.0],
  ],
  [
    [-6.0, 4.9],
    [-7.6, 7.0],
    [-9.3, 9.2],
    [-9.5, 11.4],
  ],
];
export function path(x, z) {
  let d = 99;
  for (const L of PATHS) for (let i = 0; i < L.length - 1; i++) d = smin(d, sdSeg(x, z, L[i][0], L[i][1], L[i + 1][0], L[i + 1][1])[0], 0.3);
  // ลานหน้าร้าน + ลานหน้าบ้าน + ลานแมวส้ม
  d = smin(d, Math.hypot((x - 7.4) / 1.5, (z + 3.3) / 0.75) * 0.9 - 0.75, 0.3);
  d = smin(d, Math.hypot((x - 17.4) / 1.15, (z - 1.0) / 0.9) - 0.85, 0.3);
  return d - 0.62 + vnoise(x * 1.1, z * 1.1 + 20) * 0.13;
}

/** แนวหน้าผาด้านหลังเกาะ */
export function cliffZ(x) {
  let z = -9.5 + 0.75 * Math.sin(x * 0.33 + 0.6) + 0.35 * Math.sin(x * 0.85 + 2);
  z += -1.35 * Math.exp(-Math.pow((x - 13.6) / 1.5, 4)); // เว้าตรงน้ำตก
  z -= 2.6 * smooth(16.4, 19.8, Math.abs(x)); // ปลายสองข้างลู่ไปด้านหลัง
  return z;
}

export function groundH(x, z) {
  const s = shore(x, z),
    g = grassEdge(x, z);
  if (g < 0) return 0;
  const lip = -0.16 * smooth(0, 0.55, g);
  const slope = -0.36 * smooth(0, 1, clamp(g / Math.max(g - s, 0.4)));
  const under = -2.4 * smooth(-0.15, 6, s);
  return lip + slope + under;
}
/** ความสูงพื้นที่ผู้เล่นยืนได้ (รวมสะพานและท่าเรือ) */
export function walkH(x, z) {
  const b = bridgeH(x, z);
  if (b !== null) return b;
  if (onPier(x, z)) return 0.06;
  return Math.max(groundH(x, z), SEA_Y - 0.12);
}
export function bridgeH(x, z) {
  const dx = x - POS.bridge.x,
    dz = z - POS.bridge.z;
  if (Math.abs(dz) > 0.95 || Math.abs(dx) > 1.95) return null;
  return 0.06 + 0.42 * Math.cos((dx / 1.95) * Math.PI * 0.5);
}
export const onPier = (x, z) => Math.abs(x - POS.pier.x) < 0.95 && z > POS.pier.z - 1.6 && z < POS.pier.z + 5.9;

// ---------- การชน ----------
/** วงกลมกีดขวาง {x,z,r} และกล่อง {x,z,hx,hz} เติมตอนวางของ */
export const colliders = [];
export const addCircle = (x, z, r) => {
  const c = { x, z, r };
  colliders.push(c);
  return c;
};
export const addBox = (x, z, hx, hz) => {
  const c = { x, z, hx, hz };
  colliders.push(c);
  return c;
};

/** เดินได้ไหม (เฉพาะภูมิประเทศ) */
export function terrainOk(x, z) {
  if (bridgeH(x, z) !== null) return Math.abs(z - POS.bridge.z) < 0.68;
  if (onPier(x, z)) return Math.abs(x - POS.pier.x) < 0.72 && z < POS.pier.z + 5.6;
  if (shore(x, z) > -0.55) return false;
  if (river(x, z) < 0.3) return false;
  if (z < cliffZ(x) + 0.55) return false;
  if (z < -9 && Math.abs(x) > 17) return false;
  return true;
}
export function walkable(x, z, pad = 0.28) {
  if (!terrainOk(x, z)) return false;
  for (const c of colliders) {
    if (c.off) continue;
    if (c.r !== undefined) {
      if (Math.hypot(x - c.x, z - c.z) < c.r + pad) return false;
    } else if (Math.abs(x - c.x) < c.hx + pad && Math.abs(z - c.z) < c.hz + pad) return false;
  }
  return true;
}

// ---------- หาเส้นทาง A* สำหรับคลิกเดิน ----------
const CELL = 0.5,
  GX = 100,
  GZ = 72,
  OX = -25,
  OZ = -17.5;
const grid = new Uint8Array(GX * GZ);
export function rebuildNav() {
  for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) grid[j * GX + i] = walkable(OX + (i + 0.5) * CELL, OZ + (j + 0.5) * CELL, 0.3) ? 1 : 0;
}
const cellOf = (x, z) => [clamp(Math.floor((x - OX) / CELL), 0, GX - 1), clamp(Math.floor((z - OZ) / CELL), 0, GZ - 1)];
const center = (i, j) => [OX + (i + 0.5) * CELL, OZ + (j + 0.5) * CELL];
function nearestFree(i, j, max = 8) {
  if (grid[j * GX + i]) return [i, j];
  for (let r = 1; r <= max; r++) {
    let best = null,
      bd = 1e9;
    for (let dj = -r; dj <= r; dj++)
      for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const a = i + di,
          b = j + dj;
        if (a < 0 || b < 0 || a >= GX || b >= GZ || !grid[b * GX + a]) continue;
        const d = di * di + dj * dj;
        if (d < bd) {
          bd = d;
          best = [a, b];
        }
      }
    if (best) return best;
  }
  return null;
}
function lineFree(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az),
    n = Math.ceil(d / 0.2);
  for (let k = 1; k < n; k++) if (!walkable(lerp(ax, bx, k / n), lerp(az, bz, k / n), 0.27)) return false;
  return true;
}
export function findPath(ax, az, bx, bz) {
  if (walkable(bx, bz) && lineFree(ax, az, bx, bz)) return [[bx, bz]];
  const s = nearestFree(...cellOf(ax, az)),
    t = nearestFree(...cellOf(bx, bz));
  if (!s || !t) return null;
  const N = GX * GZ,
    g = new Float32Array(N).fill(1e9),
    from = new Int32Array(N).fill(-1),
    done = new Uint8Array(N);
  const sid = s[1] * GX + s[0],
    tid = t[1] * GX + t[0];
  const h = (id) => {
    const dx = Math.abs((id % GX) - t[0]),
      dz = Math.abs(((id / GX) | 0) - t[1]);
    return Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
  };
  const heap = [[h(sid), sid]];
  g[sid] = 0;
  const up = (e) => {
    heap.push(e);
    let i = heap.length - 1;
    while (i) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const popMin = () => {
    const r = heap[0],
      l = heap.pop();
    if (heap.length) {
      heap[0] = l;
      let i = 0;
      for (;;) {
        let m = i,
          a = 2 * i + 1;
        if (a < heap.length && heap[a][0] < heap[m][0]) m = a;
        if (a + 1 < heap.length && heap[a + 1][0] < heap[m][0]) m = a + 1;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return r;
  };
  while (heap.length) {
    const id = popMin()[1];
    if (id === tid) break;
    if (done[id]) continue;
    done[id] = 1;
    const i = id % GX,
      j = (id / GX) | 0;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const a = i + di,
          b = j + dj;
        if (a < 0 || b < 0 || a >= GX || b >= GZ) continue;
        const nid = b * GX + a;
        if (!grid[nid] || done[nid]) continue;
        if (di && dj && (!grid[j * GX + a] || !grid[b * GX + i])) continue;
        const c = g[id] + (di && dj ? 1.414 : 1);
        if (c < g[nid]) {
          g[nid] = c;
          from[nid] = id;
          up([c + h(nid), nid]);
        }
      }
  }
  if (from[tid] < 0 && tid !== sid) return null;
  const pts = [];
  for (let id = tid; id !== sid && id >= 0; id = from[id]) pts.push(center(id % GX, (id / GX) | 0));
  pts.reverse();
  if (walkable(bx, bz) && pts.length) pts[pts.length - 1] = [bx, bz];
  // ตัดมุมให้เส้นทางลื่น
  const out = [];
  let cx = ax,
    cz = az,
    k = 0;
  while (k < pts.length) {
    let far = k;
    for (let m = pts.length - 1; m > k; m--)
      if (lineFree(cx, cz, pts[m][0], pts[m][1])) {
        far = m;
        break;
      }
    out.push(pts[far]);
    [cx, cz] = pts[far];
    k = far + 1;
  }
  return out;
}
