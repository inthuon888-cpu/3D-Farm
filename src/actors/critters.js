// สัตว์ตัวเล็ก: แม่ไก่ ลูกเจี๊ยบ ผีเสื้อ
import * as THREE from 'three';
import { Kit, aim, ball, cone, cyl, leaf, tube } from '../core/geo.js';
import { matCharD, matSolid } from '../core/materials.js';
import { TAU, clamp, dampAngle, damp, pick, rand } from '../core/util.js';
import { walkable, walkH } from '../world/layout.js';

function henGeo(c1, c2, chick) {
  const b = new Kit(),
    h = new Kit(),
    leg = new Kit();
  b.put(ball(0.24, 0.21, 0.29, 18, 13), [c1, c2], { p: [0, 0.3, 0] });
  if (!chick)
    for (let i = 0; i < 4; i++)
      b.put(leaf(0.26, 0.13, { curl: -0.9, seg: 5, cross: 2 }), [c1, c2], {
        p: [(i - 1.5) * 0.05, 0.36, -0.2],
        r: aim(Math.PI + (i - 1.5) * 0.25, 0.75),
      });
  for (const s of [-1, 1]) b.put(ball(0.06, 0.12, 0.18, 12, 9), [c1, c2], { p: [s * 0.215, 0.31, -0.02], r: [0.35, 0, s * 0.1] });
  h.put(ball(chick ? 0.15 : 0.13, chick ? 0.145 : 0.14, 0.13, 14, 10), [c1, c2], { p: [0, 0.1, 0.03] });
  if (!chick) h.put(cyl(0.09, 0.14, 0.18, 12), [c1, c2], { p: [0, 0.0, 0] });
  h.put(cone(0.045, 0.11, 8), '#ffae3b', { p: [0, 0.09, 0.19], r: [Math.PI / 2, 0, 0] });
  for (const s of [-1, 1]) h.put(ball(0.019, 0.025, 0.012, 8, 6), '#33251f', { p: [s * 0.07, 0.13, 0.135], r: [0, s * 0.4, 0] });
  if (!chick) {
    for (let i = 0; i < 3; i++) h.put(ball(0.035, 0.055, 0.04, 8, 6), '#ef4b45', { p: [0, 0.255 - Math.abs(i - 1) * 0.012, 0.09 - i * 0.055] });
    h.put(ball(0.025, 0.045, 0.02, 8, 6), '#ef4b45', { p: [0, 0.0, 0.155] });
  }
  leg.put(cyl(0.014, 0.014, 0.15, 6), '#ffae3b', { p: [0, -0.07, 0] });
  leg.put(ball(0.045, 0.014, 0.06, 8, 5), '#ffae3b', { p: [0, -0.145, 0.025] });
  return { b: b.geo(), h: h.geo(), leg: leg.geo() };
}
export class Critters {
  constructor(scene, W) {
    this.hens = [];
    const A = henGeo('#f1e4cc', '#fffaf0'),
      B = henGeo('#b06a35', '#dd9a5a'),
      C = henGeo('#ffcf4a', '#ffe88f', true);
    for (const [g, x, z, s, nm] of [
      [A, -12.6, -2.0, 1, 'แม่ไก่ขาว'],
      [B, -10.6, 2.6, 1, 'แม่ไก่แดง'],
      [C, -12.0, -1.4, 0.55, 'ลูกเจี๊ยบ'],
      [C, -13.0, -1.2, 0.5, 'ลูกเจี๊ยบ'],
      [C, -11.2, 3.0, 0.52, 'ลูกเจี๊ยบ'],
    ]) {
      const o = new THREE.Group(),
        body = new THREE.Mesh(g.b, matCharD),
        head = new THREE.Mesh(g.h, matSolid),
        l = new THREE.Mesh(g.leg, matSolid),
        r = new THREE.Mesh(g.leg, matSolid);
      head.position.set(0, 0.44, 0.17);
      l.position.set(0.075, 0.15, 0);
      r.position.set(-0.075, 0.15, 0);
      o.add(body, head, l, r);
      o.scale.setScalar(s);
      o.traverse((m) => {
        if (m.isMesh) m.castShadow = true;
      });
      scene.add(o);
      this.hens.push({
        o,
        body,
        head,
        l,
        r,
        x,
        z,
        hx: x,
        hz: z,
        yaw: rand(0, TAU),
        st: 'idle',
        t: rand(0.5, 2),
        sp: s < 1 ? 1.1 : 0.8,
        ph: 0,
        name: nm,
        chick: s < 1,
        hop: 0,
      });
    }
    this.fly = [];
    for (const [x, z] of W.flowerSpots) {
      if (this.fly.length > 9) break;
      const g = new THREE.Group(),
        c = pick([
          ['#ffb7cf', '#ff7fa8'],
          ['#fff3b0', '#ffc94d'],
          ['#bfe3ff', '#6fb5f0'],
          ['#ffffff', '#d9d2f2'],
        ]),
        wings = [];
      for (const s of [-1, 1]) {
        const k = new Kit();
        k.put(ball(0.1, 0.006, 0.075, 12, 5), c, { p: [s * 0.09, 0, 0.035], r: [0, s * 0.4, 0] });
        k.put(ball(0.07, 0.006, 0.058, 10, 5), c[1], { p: [s * 0.07, 0, -0.06], r: [0, -s * 0.5, 0] });
        const m = k.mesh(matCharD, { receive: false });
        g.add(m);
        wings.push(m);
      }
      const bk = new Kit();
      bk.put(
        tube(
          [
            [0, 0, -0.09],
            [0, 0.01, 0.09],
          ],
          [0.014, 0.018],
          { rad: 6, seg: 3 },
        ),
        '#5a4636',
      );
      g.add(bk.mesh(matSolid));
      scene.add(g);
      this.fly.push({ g, wings, x, z, a: rand(0, TAU), k: rand(0.5, 1), px: x, pz: z });
    }
  }
  update(dt, time, night, rain, player) {
    for (const h of this.hens) {
      h.t -= dt;
      const nearP = Math.hypot(player.x - h.x, player.z - h.z);
      if (h.t < 0) {
        if (night > 0.7) {
          h.st = 'sleep';
          h.t = 3;
        } else if (h.st === 'idle' && Math.random() < 0.62) {
          h.st = 'walk';
          h.t = rand(0.8, 2.2);
          const back = Math.hypot(h.x - h.hx, h.z - h.hz) > 2.6;
          h.ty = back ? Math.atan2(h.hx - h.x, h.hz - h.z) : h.yaw + rand(-1.6, 1.6);
        } else {
          h.st = Math.random() < 0.6 ? 'peck' : 'idle';
          h.t = rand(0.9, 2.4);
        }
      }
      if (nearP < 0.85 && h.st !== 'pet' && h.st !== 'sleep' && player.speed > 3.6) {
        h.st = 'walk';
        h.t = 0.7;
        h.ty = Math.atan2(h.x - player.x, h.z - player.z);
        h.flee = 1;
      }
      const w = h.st === 'walk';
      if (w) {
        h.yaw = dampAngle(h.yaw, h.ty ?? h.yaw, 6, dt);
        const v = h.sp * (h.flee ? 2.4 : 1),
          nx = h.x + Math.sin(h.yaw) * v * dt,
          nz = h.z + Math.cos(h.yaw) * v * dt;
        if (walkable(nx, nz, 0.12)) {
          h.x = nx;
          h.z = nz;
        } else h.ty = h.yaw + 2.4;
        h.ph += dt * (h.flee ? 22 : 12);
      } else h.flee = 0;
      h.hop = Math.max(0, h.hop - dt * 2.2);
      h.o.position.set(h.x, walkH(h.x, h.z) + Math.abs(Math.sin(h.hop * Math.PI * 2)) * 0.25 * (h.hop > 0 ? 1 : 0), h.z);
      h.o.rotation.y = h.yaw;
      h.l.rotation.x = w ? Math.sin(h.ph) * 0.7 : 0;
      h.r.rotation.x = w ? -Math.sin(h.ph) * 0.7 : 0;
      const pk = h.st === 'peck' ? Math.max(0, Math.sin(time * 7 + h.hx)) : h.st === 'sleep' ? 0.35 : 0;
      h.head.rotation.x = damp(h.head.rotation.x, pk * 1.35, 18, dt);
      h.head.position.y = damp(h.head.position.y, 0.44 - pk * 0.16, 18, dt);
      h.head.position.z = 0.17 + (w ? Math.sin(h.ph * 2) * 0.025 : 0) + pk * 0.05;
      h.body.rotation.z = w ? Math.sin(h.ph) * 0.06 : 0;
    }
    const show = night < 0.5 && rain < 0.3;
    for (const f of this.fly) {
      f.g.visible = show;
      if (!show) continue;
      f.a += dt * f.k;
      const x = f.x + Math.sin(f.a) * 1.15 + Math.sin(f.a * 2.7) * 0.3,
        z = f.z + Math.cos(f.a * 0.8) * 0.9,
        y = 0.75 + Math.sin(f.a * 2.1) * 0.25 + Math.sin(time * 9 + f.x) * 0.03;
      f.g.position.set(x, y, z);
      f.g.rotation.y = Math.atan2(x - f.px, z - f.pz);
      f.px = x;
      f.pz = z;
      const w = Math.sin(time * 15 + f.x * 3) * 1.05;
      f.wings[0].rotation.z = -w;
      f.wings[1].rotation.z = w;
    }
  }
  near(x, z, r = 0.95) {
    let b = null,
      bd = r;
    for (const h of this.hens) {
      const d = Math.hypot(h.x - x, h.z - z);
      if (d < bd) {
        bd = d;
        b = h;
      }
    }
    return b;
  }
}
void clamp;
