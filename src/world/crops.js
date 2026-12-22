// โมเดลผัก: ต้นในแปลง (4 ระยะ) และผลผลิต (ใช้ทั้งไอคอน ลังร้านค้า และตอนชูโชว์)
import * as THREE from 'three';
import {
  Kit,
  aim,
  ball,
  capsule,
  cone,
  cyl,
  deformSmooth,
  lathe,
  leaf,
  rbox,
  starShape,
  slab,
  torus,
  tintGeo,
  tube,
  withDetail,
} from '../core/geo.js';
import { TAU, lerp, rng, vnoise } from '../core/util.js';

const G = {
  leaf: ['#3f9a47', '#86d062'],
  leafD: ['#2f7f45', '#67b956'],
  lime: ['#6db84a', '#c0ea7e'],
  blue: ['#3a8a63', '#7cc48d'],
  stem: '#5aa548',
};

// ---------- ผลผลิต ----------
const P = {
  radish(k) {
    k.put(
      deformSmooth(ball(0.3, 0.32, 0.3, 22, 16), (v) => {
        if (v.y < -0.1) {
          const t = (-0.1 - v.y) / 0.22;
          v.x *= 1 - t * 0.55;
          v.z *= 1 - t * 0.55;
          v.y -= t * t * 0.16;
        }
      }),
      (v) => new THREE.Color('#fff6f2').lerp(new THREE.Color(v.y > 0.1 ? '#ff5c84' : '#f0466f'), THREE.MathUtils.smoothstep(v.y, -0.26, -0.1)),
    );
    k.put(
      tube(
        [
          [0, -0.44, 0],
          [0.02, -0.56, 0],
          [0.06, -0.66, 0],
        ],
        [0.045, 0.022, 0.008],
        { rad: 7, seg: 6 },
      ),
      '#fff3ee',
    );
    for (let i = 0; i < 6; i++)
      k.put(leaf(0.5, 0.22, { curl: 0.7, fold: 0.3, stalk: 0.12, ruffle: 0.12, peak: 0.6 }), G.leaf, {
        p: [0, 0.27, 0],
        r: aim((i / 6) * TAU + 0.3, 1.2 - (i % 2) * 0.28),
      });
  },
  carrot(k) {
    k.put(
      lathe(
        [
          [0, -0.72],
          [0.03, -0.7],
          [0.09, -0.5],
          [0.155, -0.2],
          [0.205, 0.1],
          [0.215, 0.22],
          [0.16, 0.31],
          [0, 0.31],
        ],
        20,
      ),
      ['#f0761f', '#ff9238', '#ffa54c'],
    );
    for (const [y, r, a] of [
      [0.14, 0.212, 0.4],
      [-0.02, 0.188, 2.2],
      [-0.2, 0.156, 4.1],
      [-0.38, 0.12, 1.2],
      [0.05, 0.2, 5.0],
    ])
      k.put(torus(r, 0.011, 1.5, 12, 5), '#d9631a', { p: [0, y, 0], r: [Math.PI / 2, 0, a] });
    for (let i = 0; i < 7; i++) k.group({ p: [0, 0.27, 0], r: aim((i / 7) * TAU, 1.28 - (i % 2) * 0.34) }, () => feather(k, 0.52));
  },
  cabbage(k) {
    cabbageHead(k, 0.44, 0);
  },
  tomato(k) {
    tomato(k, 0.42, 1);
  },
  chili(k) {
    chili(k, 1, '#e2262c', '#ff5a48', { p: [-0.1, 0.18, 0], r: [0, 0.3, 0.5], s: 1.5 });
    chili(k, 1, '#e2262c', '#ff5a48', { p: [0.16, 0.2, 0.1], r: [0, 2.6, -0.42], s: 1.38 });
  },
  corn(k) {
    cob(k, 1);
    for (const [a, o] of [
      [0.5, 0.36],
      [2.5, 0.42],
      [4.6, 0.3],
    ])
      k.put(leaf(1.02, 0.44, { curl: 0.42, fold: 0.5, peak: 0.36, seg: 9 }), G.lime, { p: [0, -0.52, 0], r: aim(a, Math.PI / 2 - o) });
    k.put(cyl(0.07, 0.085, 0.16, 10), '#a9d178', { p: [0, -0.58, 0] });
  },
  eggplant(k) {
    eggplant(k, 1);
  },
  broccoli(k) {
    broccoli(k, 1);
  },
  pumpkin(k) {
    pumpkin(k, 0.5, 1);
  },
};
function feather(k, L) {
  k.put(
    tube(
      [
        [0, 0, 0],
        [0, 0.03, L * 0.5],
        [0, -0.03, L],
      ],
      [0.022, 0.012],
      { rad: 5, seg: 4, cap: 1 },
    ),
    G.stem,
  );
  for (let i = 0; i < 6; i++) {
    const t = 0.32 + i * 0.13;
    for (const s of [-1, 1])
      k.put(ball(0.045, 0.016, 0.095, 6, 5), ['#45a04b', '#8bd45f'], {
        p: [s * 0.075 * (1.15 - t * 0.5), 0.02 - t * t * 0.04, L * t],
        r: [0, s * 0.8, s * 0.25],
      });
  }
  k.put(ball(0.045, 0.016, 0.09, 6, 5), '#8bd45f', { p: [0, -0.03, L] });
}
function cabbageHead(k, R, y) {
  k.put(ball(R * 0.92, R * 0.8, R * 0.92, 18, 13), ['#a5d873', '#d8f3a6'], { p: [0, y, 0] });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39,
      ring = i / 9,
      s = R * lerp(1.05, 0.72, ring);
    const g = new THREE.SphereGeometry(1, 11, 9, -0.95, 1.9, 0.12, 1.5);
    g.rotateY(-Math.PI / 2 + Math.PI);
    deformSmooth(g, (v) => {
      const e = Math.max(0, 0.98 - Math.abs(v.y));
      v.multiplyScalar(1 + vnoise(v.x * 5 + i, v.y * 5) * 0.035 + e * 0.02);
    });
    k.put(g, i < 4 ? ['#7fc25b', '#b9e586'] : ['#a4d975', '#dcf5ab'], {
      p: [0, y + 0.01, 0],
      r: [lerp(0.42, -0.1, ring) * 0.6, a, 0],
      s: [s, s * 0.92, s],
    });
  }
}
function calyx(k, r, y, n = 5) {
  for (let i = 0; i < n; i++)
    k.put(leaf(r, r * 0.42, { curl: 0.9, fold: 0.15, seg: 4, cross: 2, peak: 0.35 }), ['#3e9444', '#6cc255'], {
      p: [0, y, 0],
      r: aim((i / n) * TAU + 0.2, 0.12),
    });
}
function tomato(k, R, ripe) {
  const c = ripe >= 1 ? ['#e8402f', '#ff6a4d'] : ['#7fbf52', '#b6df72'];
  k.put(
    deformSmooth(ball(R, R * 0.84, R, 24, 16), (v) => {
      const a = Math.atan2(v.z, v.x),
        q = Math.max(0, v.y / R);
      const h = Math.hypot(v.x, v.z) / R;
      v.multiplyScalar(1 + 0.035 * Math.cos(a * 5) * q);
      v.y -= Math.exp(-h * h * 14) * 0.13 * R * (v.y > 0 ? 1 : -0.5);
    }),
    c,
  );
  calyx(k, R * 0.62, R * 0.72);
  k.put(
    tube(
      [
        [0, R * 0.68, 0],
        [0.01, R * 0.88, 0],
        [R * 0.1, R * 1.06, 0],
      ],
      [R * 0.075, R * 0.06],
      { rad: 6, seg: 5 },
    ),
    '#4a9a46',
  );
}
function chili(k, len, c1, c2, t) {
  k.group(t, () => {
    k.put(
      tube(
        [
          [0, 0, 0],
          [0.015, -0.17, 0],
          [0.05, -0.34, 0],
          [0.14, -0.47, 0],
        ],
        [0.075, 0.082, 0.052, 0.012],
        { rad: 11, seg: 16 },
      ),
      [c1, c2],
    );
    k.put(
      lathe(
        [
          [0, 0.09],
          [0.045, 0.085],
          [0.085, 0.03],
          [0.09, -0.012],
          [0, 0],
        ],
        12,
      ),
      ['#3e9444', '#6cc255'],
    );
    k.put(
      tube(
        [
          [0, 0.07, 0],
          [-0.02, 0.15, 0],
          [-0.07, 0.21, 0],
        ],
        [0.022, 0.018],
        { rad: 6, seg: 5 },
      ),
      '#5aa548',
    );
  });
}
function cob(k, s, y = 0) {
  const g = (r, yy) => [r * s, yy * s + y];
  k.put(lathe([g(0, -0.5), g(0.14, -0.44), g(0.19, -0.2), g(0.185, 0.12), g(0.14, 0.4), g(0.07, 0.56), g(0, 0.6)], 18), ['#f3b71e', '#ffd54a']);
  for (let j = 0; j < 12; j++) {
    const yy = -0.36 + j * 0.078,
      t = (yy + 0.5) / 1.1,
      r = 0.19 * Math.pow(Math.sin(Math.PI * Math.min(0.2 + t * 0.78, 1)), 0.5);
    for (let i = 0; i < 11; i++) {
      const a = ((i + (j % 2) * 0.5) / 11) * TAU;
      k.put(ball(0.048 * s, 0.038 * s, 0.03 * s, 6, 5), (i * 3 + j) % 5 ? '#ffd950' : '#ffe682', {
        p: [Math.sin(a) * r * s, yy * s + y, Math.cos(a) * r * s],
        r: [0, a, 0],
      });
    }
  }
}
function eggplant(k, s) {
  k.put(
    deformSmooth(
      lathe(
        [
          [0, -0.62],
          [0.13, -0.58],
          [0.235, -0.42],
          [0.255, -0.22],
          [0.2, 0.06],
          [0.145, 0.26],
          [0.11, 0.36],
          [0, 0.38],
        ].map(([a, b]) => [a * s, b * s]),
        22,
      ),
      (v) => {
        v.x += Math.pow(v.y / s - 0.1, 2) * 0.22 * s;
      },
    ),
    ['#6b3fa8', '#7e4fc0', '#a77fe0'],
  );
  k.group({ p: [0.02 * s, 0.33 * s, 0], s }, () => {
    k.put(
      lathe(
        [
          [0, 0.1],
          [0.06, 0.09],
          [0.135, 0.02],
          [0.14, -0.05],
          [0, 0],
        ],
        14,
      ),
      ['#3e9444', '#7ac95c'],
    );
    calyx(k, 0.24, 0.02, 5);
    k.put(
      tube(
        [
          [0, 0.06, 0],
          [0.01, 0.17, 0],
          [0.05, 0.25, 0],
        ],
        [0.042, 0.035],
        { rad: 7, seg: 5 },
      ),
      '#4a9a46',
    );
  });
}
function broccoli(k, s) {
  k.group({ s }, () => {
    k.put(
      lathe(
        [
          [0, -0.52],
          [0.15, -0.5],
          [0.135, -0.3],
          [0.16, -0.08],
          [0.26, 0.06],
          [0, 0.1],
        ],
        16,
      ),
      ['#a5cf72', '#c7e593'],
    );
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      k.put(
        tube(
          [
            [0, -0.16, 0],
            [Math.sin(a) * 0.15, 0.0, Math.cos(a) * 0.15],
            [Math.sin(a) * 0.27, 0.12, Math.cos(a) * 0.27],
          ],
          [0.075, 0.07],
          { rad: 7, seg: 5 },
        ),
        '#b7dc82',
      );
    }
    const R = rng(4),
      top = [[0, 0.32, 0, 0.27]];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      top.push([Math.sin(a) * 0.27, 0.19, Math.cos(a) * 0.27, 0.21]);
    }
    for (const [x, y, z, r] of top) {
      k.put(ball(r, r * 0.84, r, 12, 9), ['#2f7f42', '#4faf55'], { p: [x, y, z] });
      for (let i = 0; i < 24; i++) {
        const a = i * 2.4,
          e = Math.asin(1 - (i / 24) * 1.25);
        k.put(ball(0.052, 0.045, 0.052, 6, 5), ['#3c9449', R() < 0.5 ? '#6cc964' : '#83d873'], {
          p: [x + Math.cos(a) * Math.cos(e) * r * 0.97, y + Math.sin(e) * r * 0.83, z + Math.sin(a) * Math.cos(e) * r * 0.97],
        });
      }
    }
  });
}
function pumpkin(k, R, ripe) {
  const cA = ripe >= 1 ? '#ef7a16' : '#6fae4c',
    cB = ripe >= 1 ? '#ffab3f' : '#a6d56f';
  const a = new THREE.Color(cA),
    b = new THREE.Color(cB),
    t = new THREE.Color();
  k.put(
    deformSmooth(ball(R, R * 0.74, R, 48, 18), (v) => {
      const an = Math.atan2(v.z, v.x),
        h = Math.hypot(v.x, v.z) / R;
      const lobe = 0.89 + 0.11 * Math.pow(Math.abs(Math.cos(an * 4.5)), 0.7);
      v.x *= lobe;
      v.z *= lobe;
      v.y -= Math.exp(-h * h * 11) * 0.2 * R * Math.sign(v.y);
    }),
    (v) => {
      const l = Math.pow(Math.abs(Math.cos(Math.atan2(v.z, v.x) * 4.5)), 0.8);
      return t.copy(a).lerp(b, 0.15 + l * 0.6 + (v.y / R) * 0.25);
    },
  );
  k.put(
    tube(
      [
        [0, R * 0.46, 0],
        [0.01, R * 0.78, 0],
        [R * 0.16, R * 0.98, 0.02],
      ],
      [R * 0.19, R * 0.105, R * 0.1],
      { rad: 7, seg: 7, cap: 2 },
    ),
    ['#5b8f3f', '#93bf62'],
  );
}
export function produceGeo(id) {
  const k = new Kit();
  P[id](k);
  return k.geo();
}
export const goldGeo = (id) => tintGeo(produceGeo(id), '#a85a02', '#ffc83a', 0.96);

// ---------- ต้นในแปลง ----------
function sprout(k, c = G.lime) {
  k.put(
    tube(
      [
        [0, -0.02, 0],
        [0.015, 0.09, 0],
        [0, 0.19, 0],
      ],
      [0.026, 0.02],
      { rad: 6, seg: 4 },
    ),
    G.stem,
  );
  for (const s of [0, Math.PI]) k.put(leaf(0.24, 0.17, { curl: 0.85, fold: 0.3, peak: 0.55 }), c, { p: [0, 0.18, 0], r: aim(s + 0.5, 0.75) });
}
const ring = (k, n, len, wid, pitch, y, col, o = {}, off = 0) => {
  for (let i = 0; i < n; i++)
    k.put(leaf(len * (1 - (i % 2) * 0.12), wid, o), col, { p: [0, y, 0], r: aim((i / n) * TAU + off, pitch + (i % 2) * 0.22) });
};
const flower = (k, p, c, s = 1) =>
  k.group({ p, s }, () => {
    for (let i = 0; i < 5; i++)
      k.put(ball(0.045, 0.014, 0.06, 7, 5), c, { p: [Math.sin((i / 5) * TAU) * 0.05, 0, Math.cos((i / 5) * TAU) * 0.05], r: [0, (i / 5) * TAU, 0] });
    k.put(ball(0.03), '#ffd54a', { p: [0, 0.012, 0] });
  });
// พุ่มมีก้าน: ใช้กับ พริก/มะเขือ/มะเขือเทศ
function bush(k, h, spread, n, len, col, seed, stemCol = G.stem) {
  const R = rng(seed),
    tips = [];
  k.put(
    tube(
      [
        [0, -0.03, 0],
        [0.02, h * 0.5, 0.01],
        [0, h, 0],
      ],
      [0.045, 0.034, 0.024],
      { rad: 7, seg: 7 },
    ),
    stemCol,
  );
  for (let i = 0; i < n; i++) {
    const t = 0.3 + 0.7 * (i / (n - 1)),
      a = i * 2.39 + R() * 0.4,
      q = spread * (1.12 - t * 0.55),
      y = h * t,
      x = Math.sin(a) * q,
      z = Math.cos(a) * q;
    k.put(
      tube(
        [
          [0, y * 0.82, 0],
          [x * 0.5, y * 0.98, z * 0.5],
          [x, y + 0.03, z],
        ],
        [0.022, 0.014],
        { rad: 5, seg: 4, cap: 1 },
      ),
      stemCol,
    );
    k.put(leaf(len, len * 0.6, { curl: 0.9, fold: 0.3, peak: 0.42 }), col, { p: [x, y + 0.03, z], r: aim(a, 0.32) });
    k.put(leaf(len * 0.85, len * 0.52, { curl: 0.8, fold: 0.3, peak: 0.42 }), col, { p: [x * 0.7, y + 0.02, z * 0.7], r: aim(a + 1.0, 0.4) });
    tips.push([x, y, z, a]);
  }
  k.put(leaf(len * 0.8, len * 0.5, { curl: 0.7 }), col, { p: [0, h, 0], r: aim(0.4, 1.0) });
  k.put(leaf(len * 0.8, len * 0.5, { curl: 0.7 }), col, { p: [0, h, 0], r: aim(3.4, 0.9) });
  return tips;
}
const PLANT = {
  radish(k, s) {
    const n = s === 1 ? 4 : 7,
      L = [0, 0.3, 0.42, 0.5][s];
    if (s >= 2)
      k.group({ p: [0, s === 3 ? 0.1 : -0.02, 0], s: s === 3 ? 0.88 : 0.55 }, () => {
        k.put(ball(0.28, 0.27, 0.28, 18, 13), ['#e83c68', '#ff7d9b']);
      });
    ring(k, n, L, L * 0.44, 0.85, s === 3 ? 0.3 : 0.06, G.leaf, { curl: 0.85, fold: 0.3, stalk: 0.1, ruffle: 0.12, peak: 0.6 });
  },
  carrot(k, s) {
    const n = [0, 4, 7, 9][s],
      L = [0, 0.3, 0.48, 0.6][s];
    if (s === 3)
      k.put(
        lathe(
          [
            [0.2, -0.2],
            [0.225, 0.02],
            [0.17, 0.13],
            [0, 0.14],
          ],
          18,
        ),
        ['#f0761f', '#ffa54c'],
      );
    for (let i = 0; i < n; i++) k.group({ p: [0, s === 3 ? 0.1 : 0.0, 0], r: aim((i / n) * TAU, 1.2 - (i % 3) * 0.3) }, () => feather(k, L));
  },
  cabbage(k, s) {
    if (s === 1) return ring(k, 5, 0.3, 0.24, 0.6, 0.03, G.blue, { curl: 0.7, fold: 0.35, peak: 0.6, ruffle: 0.1 });
    const L = s === 2 ? 0.42 : 0.56;
    ring(k, 7, L, L * 0.86, 0.32, 0.04, ['#5fae58', '#a6dc7c'], { curl: 0.35, fold: 0.4, peak: 0.66, ruffle: 0.14 });
    ring(k, 6, L * 0.85, L * 0.74, 0.75, 0.05, ['#6fbd5d', '#b4e588'], { curl: -0.35, fold: 0.45, peak: 0.62, ruffle: 0.1 }, 0.4);
    if (s === 3) cabbageHead(k, 0.36, 0.27);
  },
  tomato(k, s) {
    if (s >= 2) {
      k.put(cyl(0.025, 0.03, s === 2 ? 0.95 : 1.3, 7), ['#a5754a', '#d3a572'], { p: [0.09, s === 2 ? 0.45 : 0.62, -0.07] });
    }
    const tips = bush(k, [0, 0.36, 0.72, 1.08][s], [0, 0.17, 0.27, 0.34][s], [0, 5, 8, 11][s], [0, 0.22, 0.27, 0.31][s], G.leafD, 12);
    if (s === 2) for (const i of [2, 4, 6]) flower(k, [tips[i][0] * 1.1, tips[i][1] - 0.04, tips[i][2] * 1.1], '#ffe159', 0.9);
    if (s === 3)
      for (const i of [0, 2, 3, 5, 6, 8]) {
        const [x, y, z] = tips[i];
        k.group({ p: [x * 1.12, y - 0.12, z * 1.12], r: [0, i, 0.12] }, () => tomato(k, 0.135, 1));
      }
  },
  chili(k, s) {
    const tips = bush(k, [0, 0.3, 0.55, 0.74][s], [0, 0.16, 0.28, 0.36][s], [0, 5, 8, 11][s], [0, 0.2, 0.24, 0.27][s], G.leaf, 31);
    if (s === 2) for (const i of [2, 4, 6]) flower(k, [tips[i][0], tips[i][1] + 0.1, tips[i][2]], '#fffdf5', 0.75);
    if (s === 3)
      tips.forEach(([x, y, z, a], i) => {
        if (i % 5 === 4) return;
        const red = i % 4 !== 1;
        chili(k, 1, red ? '#e2262c' : '#5aa93f', red ? '#ff5a48' : '#a3d85f', {
          p: [x * 0.98, y + 0.1, z * 0.98],
          r: [0, -a + Math.PI / 2, Math.PI - 0.55],
          s: 0.62,
        });
      });
  },
  corn(k, s) {
    const h = [0, 0.5, 1.1, 1.62][s],
      n = [0, 4, 7, 9][s];
    k.put(
      tube(
        [
          [0, -0.03, 0],
          [0.01, h * 0.5, 0],
          [0, h, 0],
        ],
        [0.062, 0.05, 0.03],
        { rad: 8, seg: 8 },
      ),
      ['#6fae48', '#a5d468'],
    );
    for (let i = 0; i < n; i++) {
      const t = 0.12 + 0.76 * (i / (n - 1));
      k.put(leaf([0, 0.42, 0.62, 0.72][s] * (1.1 - Math.abs(t - 0.5) * 0.7), 0.15, { curl: 1.75, fold: 0.35, seg: 9, peak: 0.3 }), G.leaf, {
        p: [0, h * t, 0],
        r: aim(i * 2.75, 1.05),
      });
    }
    if (s >= 2)
      for (let i = 0; i < 6; i++)
        k.put(
          tube(
            [
              [0, 0, 0],
              [0, 0.03, 0.12],
              [0, -0.03, 0.24],
            ],
            [0.018, 0.012],
            { rad: 5, seg: 3, cap: 1 },
          ),
          ['#e6c869', '#fbe9a4'],
          { p: [0, h, 0], r: aim((i / 6) * TAU, 1.0 + (i % 2) * 0.25) },
        );
    if (s === 3)
      for (const [a, y] of [
        [0.5, 0.86],
        [3.0, 0.62],
      ])
        k.group({ p: [Math.sin(a) * 0.1, y, Math.cos(a) * 0.1], r: [0.42, a, 0] }, () => {
          cob(k, 0.42, 0.03);
          for (const o of [-1.1, 1.1, Math.PI])
            k.put(leaf(0.46, 0.2, { curl: 0.35, fold: 0.5, seg: 6 }), G.lime, { p: [0, -0.2, 0], r: aim(o, Math.PI / 2 - 0.3) });
          k.put(
            tube(
              [
                [0, 0.24, 0],
                [0.02, 0.32, 0.02],
                [0.06, 0.34, 0.07],
              ],
              [0.03, 0.012],
              { rad: 5, seg: 4 },
            ),
            '#c98a4a',
          );
        });
  },
  eggplant(k, s) {
    const tips = bush(
      k,
      [0, 0.32, 0.62, 0.92][s],
      [0, 0.17, 0.29, 0.36][s],
      [0, 5, 7, 9][s],
      [0, 0.25, 0.32, 0.38][s],
      ['#3f8a4c', '#84c668'],
      53,
      '#7b5a94',
    );
    if (s === 2) for (const i of [2, 4, 5]) flower(k, [tips[i][0] * 1.1, tips[i][1] + 0.05, tips[i][2] * 1.1], '#b794ec', 1.05);
    if (s === 3)
      for (const i of [2, 3, 4, 6]) {
        const [x, y, z, a] = tips[i];
        k.group({ p: [x * 1.18, y - 0.18, z * 1.18], r: [0, -a, 0.1] }, () => eggplant(k, 0.42));
      }
  },
  broccoli(k, s) {
    const L = [0, 0.32, 0.5, 0.6][s];
    ring(k, s === 1 ? 5 : 8, L, L * 0.5, s === 3 ? 0.5 : 0.7, 0.05, G.blue, { curl: 0.55, fold: 0.35, stalk: 0.08, ruffle: 0.12, peak: 0.55 });
    if (s === 2) k.group({ p: [0, 0.2, 0], s: 0.42 }, () => broccoli(k, 1));
    if (s === 3) k.group({ p: [0, 0.43, 0], s: 0.9 }, () => broccoli(k, 1));
  },
  pumpkin(k, s) {
    const n = [0, 4, 7, 8][s],
      q = [0, 0.16, 0.34, 0.46][s],
      L = [0, 0.26, 0.38, 0.42][s];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + (i % 2) * 0.2,
        h = 0.2 + (i % 3) * 0.07,
        x = Math.sin(a) * q,
        z = Math.cos(a) * q;
      k.put(
        tube(
          [
            [0, 0.02, 0],
            [x * 0.6, h * 0.75, z * 0.6],
            [x, h, z],
          ],
          [0.028, 0.02],
          { rad: 6, seg: 5, cap: 1 },
        ),
        G.stem,
      );
      k.put(leaf(L, L * 1.12, { curl: 0.75, fold: 0.28, peak: 0.45, ruffle: 0.12, seg: 6 }), G.leafD, { p: [x * 0.8, h, z * 0.8], r: aim(a, 0.18) });
    }
    if (s >= 2) {
      k.put(
        tube(
          [
            [0.1, 0.05, 0.1],
            [0.4, 0.1, 0.36],
            [0.5, 0.05, 0.14],
            [0.56, 0.12, -0.1],
          ],
          [0.022, 0.012],
          { rad: 5, seg: 14 },
        ),
        G.stem,
      );
      flower(k, [0.32, 0.36, 0.24], '#ffc531', 1.7);
    }
    if (s === 2) k.group({ p: [0, 0.13, 0.05] }, () => pumpkin(k, 0.19, 0));
    if (s === 3) k.group({ p: [0, 0.31, 0.02] }, () => pumpkin(k, 0.43, 1));
  },
};
const cache = new Map();
/** stage 0 = ต้นอ่อน, 1–2 = กำลังโต, 3 = พร้อมเก็บ */
export const produceLo = (id) => withDetail(0.5, () => produceGeo(id));
export function plantGeo(id, stage) {
  const key = id + stage;
  if (!cache.has(key))
    withDetail(0.62, () => {
      const k = new Kit();
      if (stage === 0) sprout(k, id === 'eggplant' ? ['#6fae58', '#b9a3da'] : G.lime);
      else PLANT[id](k, stage);
      cache.set(key, k.geo());
    });
  return cache.get(key);
}

// ---------- เครื่องมือ ----------
export function toolGeo(id) {
  const k = new Kit();
  if (id === 'hoe') {
    // ด้ามชี้ขึ้น +Y ใบจอบอยู่ปลายบน
    k.put(cyl(0.032, 0.036, 1.15, 9), ['#a4713f', '#d9a96c'], { p: [0, 0.45, 0] });
    k.put(cyl(0.05, 0.05, 0.12, 10), '#6d7f8c', { p: [0, 1.0, 0] });
    k.put(rbox(0.3, 0.05, 0.34, 0.02), ['#8fa3b0', '#cddbe2'], { p: [0, 0.99, 0.17], r: [0.35, 0, 0] });
  } else if (id === 'can') {
    k.put(
      lathe(
        [
          [0, -0.17],
          [0.17, -0.17],
          [0.19, -0.1],
          [0.175, 0.12],
          [0.15, 0.17],
          [0.12, 0.17],
          [0.13, 0.1],
          [0, 0.08],
        ],
        20,
      ),
      ['#3fa7a0', '#7fd9ca'],
    );
    k.put(torus(0.18, 0.018, TAU, 22, 6), '#fff3d3', { p: [0, 0.02, 0], r: [Math.PI / 2, 0, 0] });
    k.put(
      tube(
        [
          [0, -0.08, 0.15],
          [0, 0.0, 0.28],
          [0, 0.15, 0.42],
        ],
        [0.045, 0.032, 0.03],
        { rad: 8, seg: 8, cap: 1 },
      ),
      '#5cc0b4',
    );
    k.put(
      lathe(
        [
          [0.03, 0],
          [0.1, 0.075],
          [0.1, 0.095],
          [0, 0.11],
        ],
        14,
      ),
      ['#ffcf5a', '#ffe08a'],
      { p: [0, 0.15, 0.42], r: [0.75, 0, 0] },
    );
    k.put(torus(0.13, 0.024, Math.PI * 1.05, 16, 7), '#fff3d3', { p: [0, 0.14, 0], r: [0, Math.PI / 2, 0] });
  } else if (id === 'seedbag') {
    k.put(
      lathe(
        [
          [0, -0.15],
          [0.12, -0.14],
          [0.15, -0.03],
          [0.12, 0.09],
          [0.08, 0.13],
          [0.115, 0.19],
          [0, 0.17],
        ],
        14,
      ),
      ['#d7ad6b', '#f3dba4'],
    );
    k.put(torus(0.083, 0.016, TAU, 14, 6), '#e0574c', { p: [0, 0.13, 0], r: [Math.PI / 2, 0, 0] });
  } else if (id === 'fert') {
    k.put(rbox(0.52, 0.66, 0.26, 0.11, 4), ['#cfa76c', '#f1d9a4']);
    k.put(rbox(0.36, 0.34, 0.03, 0.06), '#7cc65a', { p: [0, -0.02, 0.125] });
    for (const s of [-1, 1]) k.put(leaf(0.16, 0.11, { curl: 0.2, seg: 4, cross: 2 }), '#fffbe8', { p: [0, -0.07, 0.15], r: aim(s * 0.9, 1.35) });
    k.put(rbox(0.46, 0.09, 0.2, 0.04), '#b98d53', { p: [0, 0.31, 0] });
  } else if (id === 'shoes') {
    for (const s of [-1, 1])
      k.group({ p: [s * 0.19, -0.05, s * 0.06], r: [0, -0.35, 0] }, () => {
        k.put(
          deformSmooth(ball(0.16, 0.14, 0.3, 18, 13), (v) => {
            if (v.y < -0.05) v.y = -0.05 + (v.y + 0.05) * 0.3;
            if (v.z < 0) v.y += -v.z * 0.35 * (v.y > 0 ? 1 : 0);
          }),
          ['#e0483f', '#ff7f66'],
        );
        k.put(rbox(0.31, 0.07, 0.6, 0.035), '#fff8e8', { p: [0, -0.1, 0] });
        k.put(leaf(0.24, 0.16, { curl: -0.4, seg: 5, cross: 2 }), '#fff8e8', { p: [s * 0.14, 0.04, -0.06], r: aim(Math.PI + s * -0.5, 0.6) });
      });
  } else if (id === 'sprinkler') {
    k.put(cyl(0.2, 0.26, 0.12, 18), ['#4d7f8e', '#7fb4c2'], { p: [0, -0.32, 0] });
    k.put(cyl(0.05, 0.06, 0.4, 10), '#a9c3cb', { p: [0, -0.08, 0] });
    k.put(ball(0.13, 0.11, 0.13), ['#ffbf3f', '#ffe08a'], { p: [0, 0.16, 0] });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      k.put(
        tube(
          [
            [Math.sin(a) * 0.12, 0.2, Math.cos(a) * 0.12],
            [Math.sin(a) * 0.28, 0.4, Math.cos(a) * 0.28],
            [Math.sin(a) * 0.45, 0.32, Math.cos(a) * 0.45],
          ],
          [0.03, 0.026, 0.035],
          { rad: 6, seg: 8 },
        ),
        '#7fd3ee',
      );
    }
  }
  return k.geo();
}
/** เหรียญของเกาะ: ทองกลมปั๊มใบอ่อน */
export function coinGeo() {
  const k = new Kit();
  k.put(cyl(0.4, 0.4, 0.1, 36), '#f0ae22', { r: [Math.PI / 2, 0, 0] });
  k.put(torus(0.37, 0.055, TAU, 36, 9), '#ffc93c', { p: [0, 0, 0] });
  k.put(cyl(0.31, 0.31, 0.12, 32), '#ffdb63', { r: [Math.PI / 2, 0, 0] });
  k.put(
    tube(
      [
        [0, -0.19, 0.07],
        [0, -0.05, 0.07],
        [0, 0.04, 0.07],
      ],
      [0.022, 0.022],
      { rad: 6, seg: 5 },
    ),
    '#cf8412',
  );
  for (const s of [-1, 1]) k.put(ball(0.1, 0.062, 0.02, 12, 8), '#cf8412', { p: [s * 0.088, 0.085, 0.065], r: [0, 0, s * 0.55] });
  return k.geo();
}
export function soilGeo(tilled) {
  const N = 14,
    S = 1.2,
    g = new THREE.PlaneGeometry(S, S, N, N);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position,
    h = S / 2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      ex = Math.min(1, (h - Math.abs(x)) / 0.13),
      ez = Math.min(1, (h - Math.abs(z)) / 0.13),
      e = Math.pow(Math.max(0, Math.min(ex, 1) * Math.min(ez, 1)), 0.5);
    let y = 0.075 * e;
    if (tilled) y = e * (0.085 + 0.052 * Math.cos((z / S) * TAU * 3.5) + vnoise(x * 6, z * 6) * 0.016);
    else y += vnoise(x * 5, z * 5) * 0.008 * e;
    const r = Math.hypot(Math.max(Math.abs(x) - (h - 0.16), 0), Math.max(Math.abs(z) - (h - 0.16), 0));
    if (r > 0.12) {
      const q = 0.12 / r;
      p.setX(i, Math.sign(x) * Math.min(Math.abs(x), h - 0.16 + Math.max(Math.abs(x) - (h - 0.16), 0) * q));
      p.setZ(i, Math.sign(z) * Math.min(Math.abs(z), h - 0.16 + Math.max(Math.abs(z) - (h - 0.16), 0) * q));
    }
    p.setY(i, y - 0.015);
  }
  g.computeVertexNormals();
  g.deleteAttribute('uv');
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      v = (tilled ? 0.72 + y * 2.4 : 0.98) + vnoise(p.getX(i) * 9, p.getZ(i) * 9) * 0.05;
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
