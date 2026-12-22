// เกาะพักใจ — จุดเริ่มต้นของเกม: ฉาก กล้อง อินพุต และลูปหลัก
import './core/shader.js';
import * as THREE from 'three';
import { makeBuffalo, makeCat } from './actors/character.js';
import { Critters } from './actors/critters.js';
import { ambience, babble, initAudio, setVolume, sfx, startMusic } from './core/audio.js';
import { matDouble, matGold, seeU } from './core/materials.js';
import { curveDrop, curveU, globalU } from './core/shader.js';
import { HOUR_SEC, MOIST_HOURS, S, addXp, bump, count, give, level, load, on, reset, save } from './core/state.js';
import { clamp, damp, dist, ease, lerp, nextFrame, rand, smooth, wait } from './core/util.js';
import { CROPS, CROP_IDS } from './data/crops.js';
import { G } from './game/g.js';
import { Npc } from './game/npc.js';
import { Player } from './game/player.js';
import * as Story from './game/story.js';
import { makeDialog } from './ui/dialog.js';
import { h } from './ui/dom.js';
import { makeHud } from './ui/hud.js';
import { buildIcons, buildSeedPackets, geos, ico, icon } from './ui/icons.js';
import { navMove, navOk } from './ui/nav.js';
import { makePanels } from './ui/panels.js';
import { makeTitle } from './ui/title.js';
import { Daylight } from './world/daylight.js';
import { COLS, Field } from './world/field.js';
import { Fx } from './world/fx.js';
import { POS, SEA_Y, rebuildNav, river, shore, walkH, walkable } from './world/layout.js';
import { produceLo } from './world/crops.js';
import { buildWorld } from './world/world.js';

const $ = (id) => document.getElementById(id),
  canvas = $('gl'),
  ui = $('ui'),
  D2R = Math.PI / 180;
let renderer,
  scene,
  cam,
  W,
  D,
  field,
  fx,
  P,
  crit,
  thui,
  som,
  title,
  W2 = 1,
  H2 = 1,
  dpr = 1,
  dprMax = 1;
const setTouch = (v) => document.body.classList.toggle('touch', v);

// ---------- กล้อง ----------
const C = { x: 0, y: 0.8, z: 0, pitch: 34, dist: 17, yaw: 0, t: { x: 0, y: 0.8, z: 0, pitch: 34, dist: 17, yaw: 0 }, mode: 'follow', k: 5 };
const fit = () => clamp(1.18 / (W2 / H2), 1, 1.75); // จอแนวตั้งต้องถอยกล้อง
function camUpdate(dt) {
  const t = C.t;
  if (C.mode === 'follow') {
    const z = S.set.zoom;
    t.x = clamp(P.x + P.vx * 0.12, -17.5, 18);
    t.z = clamp(P.z + P.vz * 0.1 - 0.5, -8.6, 14);
    t.y = 0.75 + P.y * 0.5;
    t.dist = lerp(10.5, 24, z) * fit();
    t.pitch = lerp(25, 43, z);
    t.yaw = 0;
    C.k = 5;
  } else if (C.mode === 'title') {
    const a = G.time * 0.07;
    t.x = Math.sin(a) * 5.5;
    t.z = 2.6 + Math.cos(a * 0.8) * 1.2;
    t.y = 1.1;
    t.dist = 19 * fit();
    t.pitch = 26;
    t.yaw = Math.sin(a * 0.6) * 0.1;
    C.k = 2;
  }
  for (const k of ['x', 'y', 'z', 'pitch', 'dist', 'yaw']) C[k] = damp(C[k], t[k], C.k, dt);
  applyCam();
}
function applyCam() {
  const p = C.pitch * D2R,
    sp = Math.sin(p) * C.dist,
    cp = Math.cos(p) * C.dist;
  curveU[0] = C.z;
  cam.position.set(C.x + Math.sin(C.yaw) * cp, C.y + sp, C.z + Math.cos(C.yaw) * cp);
  cam.lookAt(C.x, C.y, C.z);
  cam.updateMatrixWorld();
  const h = cam.position.y,
    k = curveU[1],
    st = -cp + Math.sqrt(cp * cp + h / k),
    an = Math.atan(2 * k * st);
  W.sky.uHor.value = (Math.tan(p - an) / Math.tan((cam.fov / 2) * D2R)) * 0.5 + 0.5;
}
G.snapCam = (keep) => {
  if (!keep) camUpdate(0);
  Object.assign(C, { ...C.t, t: C.t });
  applyCam();
};
G.camTalk = (n, intro) => {
  C.mode = 'fixed';
  const p = G.player;
  Object.assign(C.t, { x: (p.x + n.x) / 2, y: 0.62, z: Math.max(p.z, n.z) - 0.1, pitch: 17, dist: 8.6 * Math.min(fit(), 1.45), yaw: intro ? 0 : 0.1 });
  C.k = 4.5;
};
G.camShow = (d = 6.4) => {
  C.mode = 'fixed';
  Object.assign(C.t, { x: P.x, y: P.y + 0.42, z: P.z, pitch: 13, dist: d * Math.min(fit(), 1.4), yaw: 0 });
  C.k = 6;
};
G.camFree = () => {
  C.mode = 'follow';
};
const pv = new THREE.Vector3();
/** พิกัดโลก -> พิกัดจอ (คิดความโค้งของโลกให้ด้วย) */
G.project = (x, y, z) => {
  pv.set(x, y - curveDrop(z), z).project(cam);
  return [(pv.x * 0.5 + 0.5) * W2, (-pv.y * 0.5 + 0.5) * H2];
};
/** บอกวัสดุใบไม้ว่าตัวละครอยู่ตรงไหนบนจอ จะได้โปร่งเมื่อบัง */
function updateSee() {
  if (G.mode === 'title') {
    seeU[2] = 0;
    return;
  }
  const n = G.talkWith,
    x = n ? (P.x + n.x) / 2 : P.x,
    z = n ? (P.z + n.z) / 2 : P.z,
    y = P.y + 0.85,
    a = G.project(x, y, z),
    b = G.project(x, y + 1, z),
    u = Math.abs(a[1] - b[1]);
  pv.set(x, y - curveDrop(z), z).applyMatrix4(cam.matrixWorldInverse);
  seeU[0] = a[0] * dpr;
  seeU[1] = (H2 - a[1]) * dpr;
  seeU[2] = u * (n ? 1.35 + dist(P.x, P.z, n.x, n.z) / 2 : 1.25) * dpr;
  seeU[3] = -pv.z - 0.7;
}
const ray = new THREE.Raycaster(),
  nd = new THREE.Vector2();
/** จุดบนจอ -> จุดบนพื้นโค้ง */
function ground(sx, sy) {
  nd.set((sx / W2) * 2 - 1, -(sy / H2) * 2 + 1);
  ray.setFromCamera(nd, cam);
  const o = ray.ray.origin,
    d = ray.ray.direction,
    f = (t) => {
      const z = o.z + d.z * t;
      return o.y + d.y * t + curveDrop(z) - Math.max(walkH(o.x + d.x * t, z), 0);
    };
  let a = 1;
  for (let t = 1; t < 90; t += 0.5) {
    if (f(t) < 0) {
      let b = t;
      a = t - 0.5;
      for (let i = 0; i < 12; i++) {
        const m = (a + b) / 2;
        if (f(m) < 0) b = m;
        else a = m;
      }
      return [o.x + d.x * b, o.z + d.z * b];
    }
  }
  return null;
}

// ---------- ม่านวงกลม ----------
G.iris = (open) =>
  new Promise((res) => {
    const el = $('iris'),
      t0 = performance.now(),
      R = Math.hypot(W2, H2);
    let c = [W2 / 2, H2 / 2];
    if (P?.char && C.mode !== 'title') c = G.project(P.x, 1, P.z);
    if (!Number.isFinite(c[0])) c = [W2 / 2, H2 / 2];
    el.classList.add('on');
    sfx('iris');
    const f = () => {
      const t = clamp((performance.now() - t0) / 560),
        r = (open ? ease.inCubic(t) : 1 - ease.outCubic(t)) * R;
      if (open && C.mode === 'follow') c = G.project(P.x, 1, P.z);
      el.style.background = `radial-gradient(circle at ${c[0]}px ${c[1]}px, transparent ${r}px, #5cc8b6 ${r + 1.5}px)`;
      if (t < 1) requestAnimationFrame(f);
      else {
        if (open) el.classList.remove('on');
        res();
      }
    };
    f();
  });

// ---------- ลงมือทำในแปลง ----------
const LABEL = { hoe: 'พรวนดิน', plant: 'ปลูก', water: 'รดน้ำ', pick: 'เก็บ' };
const front = () => {
  const i = field.at(P.x + Math.sin(P.yaw) * 0.82, P.z + Math.cos(P.yaw) * 0.82);
  return i >= 0 ? i : field.at(P.x, P.z);
};
/** ช่องข้าง ๆ ตามขวางทิศที่หัน (สำหรับเครื่องมือหน้ากว้าง) */
const wide = (i, on, test) => {
  if (!on) return [i];
  const s = Math.abs(Math.cos(P.yaw)) >= Math.abs(Math.sin(P.yaw)) ? 1 : COLS,
    c = i % COLS,
    r = Math.floor(i / COLS),
    out = [i];
  for (const k of [-1, 1]) {
    const cc = c + (s === 1 ? k : 0),
      rr = r + (s === 1 ? 0 : k);
    if (field.has(cc, rr) && test(rr * COLS + cc)) out.push(rr * COLS + cc);
  }
  return out;
};
G.pickSeed = (c, quiet) => {
  S.sel = c;
  if (!quiet) sfx('tap');
  G.hud.belt();
};
G.toggleFert = () => {
  if (!count('fertilizer')) {
    G.fert = false;
    return;
  }
  G.fert = !G.fert;
  sfx(G.fert ? 'ok' : 'back');
  G.hud.belt();
};
const nextSeed = () => {
  const L = CROP_IDS.filter((c) => count('seed:' + c));
  if (!L.length) return null;
  return L.includes(S.sel) ? S.sel : L[L.length - 1];
};
function perform(i, kind) {
  const [x, z] = field.pos(i);
  if (dist(P.x, P.z, x, z) > 0.2) P.face(x, z);
  const F = Math.sin(P.yaw),
    Q = Math.cos(P.yaw);
  if (kind === 'hoe') {
    P.tool('hoe');
    P.act('hoe', 0.52, [
      [
        0.33,
        () => {
          let n = 0;
          for (const j of wide(i, S.up.hoe, (j) => !field.tile(j).t))
            if (field.till(j)) {
              n++;
              const [a, b] = field.pos(j);
              fx.dirt(a, b);
            }
          if (n) {
            bump('till', n);
            sfx('hoe');
          }
        },
      ],
    ]);
  } else if (kind === 'water') {
    P.tool('can');
    const [hx, hz] = [P.x + F * 0.52 - Q * 0.2, P.z + Q * 0.52 + F * 0.2],
      L = wide(i, S.up.can, (j) => {
        const t = field.tile(j);
        return t.t && t.m < MOIST_HOURS * 0.8;
      }),
      ev = [];
    for (let k = 0; k < 8; k++)
      ev.push([
        0.14 + k * 0.045,
        () => {
          for (const j of L) {
            const [a, b] = field.pos(j);
            fx.water(hx, P.y + 0.72, hz, a, b);
          }
        },
      ]);
    ev.push([0.15, () => sfx('water')]);
    ev.sort((a, b) => a[0] - b[0]);
    ev.push([
      0.52,
      () => {
        let n = 0;
        for (const j of L) if (field.water(j)) n++;
        bump('water', n);
      },
    ]);
    P.act('water', 0.66, ev);
  } else if (kind === 'plant') {
    const c = nextSeed();
    if (!c) {
      sfx('no');
      G.held = false;
      G.queue.length = 0;
      G.hud.toast('เมล็ดหมดแล้ว ไปซื้อที่ร้านลุงทุยกันเถอะ', 'seed:radish');
      return false;
    }
    if (c !== S.sel) G.pickSeed(c, true);
    const f = G.fert && count('fertilizer') > 0;
    P.char.setTool(null);
    P.act('plant', 0.4, [
      [
        0.2,
        () => {
          if (!field.plant(i, c, f)) return;
          give('seed:' + c, -1);
          if (f) {
            give('fertilizer', -1);
            fx.sparkle(x, 0.35, z, 5, '#b8f08a');
            if (!count('fertilizer')) G.fert = false;
          }
          bump('plant');
          sfx('plant');
        },
      ],
    ]);
  } else if (kind === 'pick') {
    P.char.setTool(null);
    P.act('pick', 0.46, [[0.24, () => reap(i)]]);
  }
  return true;
}
function reap(i) {
  const r = field.harvest(i);
  if (!r) return;
  const c = CROPS[r.crop],
    id = r.crop + (r.gold ? '*' : ''),
    [x, z] = field.pos(i),
    d = (S.dex[r.crop] ??= { n: 0, kg: 0, gold: 0 }),
    first = !d.n,
    rec = !first && r.kg > d.kg;
  d.n++;
  d.kg = Math.max(d.kg, r.kg);
  if (r.gold) d.gold++;
  give(id);
  bump('harvest');
  if (r.gold) bump('gold');
  addXp(c.xp * (r.gold ? 3 : 1));
  fx.leaves(x, 0.6, z, 9);
  fx.dirt(x, z);
  sfx(r.gold ? 'gold' : 'harvest');
  if (first || r.gold) {
    G.queue.length = 0;
    G.held = false;
    setTimeout(() => showOff(id, r, first), 260);
    return;
  }
  const p = G.project(x, 0.9, z);
  G.hud.fly(p, icon[id], G.hud.bagPos(), () => {
    G.hud.bagHop();
    sfx('drop');
  });
  G.hud.text(p, rec && d.n > 3 ? `สถิติใหม่ ${r.kg.toFixed(2)} กก.` : `+1`);
  save();
}
/** ฉากชูผักให้กล้องดู */
async function showOff(id, r, first) {
  if (G.mode !== 'play') return;
  G.mode = 'cut';
  P.stop();
  P.busy = null;
  P.yaw = 0;
  P.char.targetYaw = 0;
  P.hold(geos[id], id.endsWith('*') ? matGold : matDouble);
  P.char.set('show');
  P.char.mood = 'happy';
  G.camShow();
  sfx('get');
  fx.burst(P.x, P.y + 1.5, P.z - 0.4, 16);
  await wait(420);
  const c = CROPS[r.crop];
  await G.dlg.say('me', r.gold ? `ว้าว! ได้ *${c.name}ทองคำ* หนัก ${r.kg.toFixed(2)} กก.!` : `ได้ *${c.name}* แล้ว! หนัก ${r.kg.toFixed(2)} กก.`);
  await G.dlg.say('me', r.gold ? c.gold : c.pun);
  await G.dlg.hide();
  P.hold(null);
  P.char.set('idle');
  P.char.mood = 'normal';
  G.camFree();
  G.mode = 'play';
  if (first) G.hud.toast(`บันทึก ${c.name} ลงสมุดผักแล้ว`, r.crop);
  save();
}
G.digFront = async () => {
  const i = front();
  if (G.mode !== 'play' || i < 0 || !field.tile(i).c || field.ripe(i)) return;
  G.mode = 'talk';
  const n = CROPS[field.tile(i).c].name,
    r = await G.dlg.say('me', `จะขุดต้น *${n}* ทิ้งเลยไหม?`, ['ขุดเลย', 'ไม่ดีกว่า']);
  await G.dlg.hide();
  G.mode = 'play';
  if (r === 0) {
    P.tool('hoe');
    P.act('hoe', 0.52, [
      [
        0.33,
        () => {
          const [x, z] = field.pos(i);
          field.dig(i);
          fx.dirt(x, z);
          fx.leaves(x, 0.5, z, 8);
          sfx('dig');
          save();
        },
      ],
    ]);
  }
};

// ---------- ต้นมะม่วง ไก่ ----------
const drops = [];
function shake(t, k) {
  P.face(t.x, t.z);
  S.shaken[k] = S.day;
  P.act(
    'pick',
    0.46,
    [
      [
        0.16,
        () => {
          t.shake = 1;
          sfx('shake');
          fx.leaves(t.x, 2.3 * t.s, t.z + 0.4, 12);
          bump('shake');
        },
      ],
      [
        0.36,
        () => {
          const n = 1 + Math.floor(Math.random() * 2.6);
          for (let j = 0; j < n; j++) {
            const a = rand(-0.9, 0.9),
              m = new THREE.Mesh(geos.mango, matDouble);
            m.scale.setScalar(0.5);
            m.castShadow = true;
            scene.add(m);
            drops.push({
              m,
              x: t.x + Math.sin(a) * 0.5,
              y: 1.9 * t.s + rand(0, 0.4),
              z: t.z + Math.cos(a) * 0.45,
              vx: Math.sin(a) * rand(0.8, 1.6),
              vy: rand(0.4, 1.4),
              vz: Math.cos(a) * rand(0.7, 1.4),
              t: 0,
              r: rand(0, 6),
            });
          }
        },
      ],
    ],
    { mood: 'happy' },
  );
}
function updateDrops(dt) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.t += dt;
    if (d.go) {
      d.m.visible = false;
      drops.splice(i, 1);
      scene.remove(d.m);
      continue;
    }
    const nx = d.x + d.vx * dt,
      nz = d.z + d.vz * dt;
    if (walkable(nx, nz, 0.05)) {
      d.x = nx;
      d.z = nz;
    }
    d.vy -= 11 * dt;
    d.y += d.vy * dt;
    const g = walkH(d.x, d.z) + 0.17;
    if (d.y < g) {
      d.y = g;
      if (d.vy < -1.4) sfx('drop');
      d.vy *= -0.42;
      d.vx *= 0.6;
      d.vz *= 0.6;
    }
    d.r += (Math.abs(d.vx) + Math.abs(d.vz)) * dt * 3;
    d.m.position.set(d.x, d.y, d.z);
    d.m.rotation.set(d.r, d.r * 0.4, 0.4);
    if (d.t > 0.75 && dist(d.x, d.z, P.x, P.z) < 1.1 && G.mode === 'play') {
      d.go = true;
      give('mango');
      addXp(1);
      const p = G.project(d.x, d.y, d.z);
      G.hud.fly(p, icon.mango, G.hud.bagPos(), () => G.hud.bagHop());
      G.hud.text(p, '+1');
      sfx('pop');
    }
  }
}
function pet(hen) {
  P.face(hen.x, hen.z);
  hen.st = 'pet';
  hen.t = 1.5;
  P.act(
    'pick',
    0.62,
    [
      [
        0.25,
        () => {
          hen.hop = 1;
          sfx('cluck');
          fx.sparkle(hen.x, 0.75, hen.z, 6, '#ff9fb6');
          bump('pet');
          const k = crit.hens.indexOf(hen);
          S.petted ??= {};
          if (!S.petted[k] && !hen.chick) {
            S.petted[k] = 1;
            if (Math.random() < 0.6) {
              give('fertilizer');
              G.hud.toast(`${hen.name}มอบ “ปุ๋ย” ให้... ไม่ต้องถามว่ามาจากไหน`, 'fert', 3200);
            }
          }
        },
      ],
    ],
    { mood: 'happy' },
  );
}

// ---------- เป้าหมายใกล้ตัว ----------
function findTarget() {
  for (const n of G.npcs)
    if (!n.path && !n.jump && !n.busy) {
      const sx = n.x + n.spot[0],
        sz = n.z + n.spot[1];
      if (dist(P.x, P.z, n.x, n.z) < n.r || dist(P.x, P.z, sx, sz) < 1.15)
        return {
          type: 'npc',
          ref: n,
          label: 'คุยกับ' + (n.id === 'thui' ? 'ลุงทุย' : S.metCat ? 'น้องส้ม' : 'แมวส้ม'),
          icon: apps.help2,
          go: true,
          pos: [n.x, n.y + n.h, n.z],
          tip: n.id === 'thui' ? 'ลุงทุย' : S.metCat ? 'น้องส้ม' : '???',
        };
    }
  if (dist(P.x, P.z, POS.house.x, POS.house.z + 3.0) < 1.15)
    return { type: 'door', label: 'เข้าบ้านนอน', icon: apps.moon, go: true, pos: [POS.house.x, 2.35, POS.house.z + 2.2], tip: 'บ้านของเรา' };
  const hen = crit.near(P.x, P.z);
  if (hen && field.at(P.x, P.z) < 0)
    return { type: 'hen', ref: hen, label: 'ลูบ' + hen.name, icon: apps.hand, go: true, pos: [hen.x, hen.chick ? 0.75 : 1.0, hen.z], tip: hen.name };
  for (let k = 0; k < W.trees.length; k++) {
    const t = W.trees[k];
    if (t.fruit && S.shaken[k] !== S.day && dist(P.x, P.z, t.x, t.z) < 0.36 * t.s + 0.85)
      return { type: 'tree', ref: t, k, label: 'เขย่าต้นมะม่วง', icon: 'mango', go: true, pos: [t.x, 1.7 * t.s, t.z + 0.6], tip: 'ต้นมะม่วง' };
  }
  const i = front();
  if (i >= 0) {
    const kind = field.next(i);
    if (kind) {
      const c = kind === 'pick' ? field.tile(i).c : kind === 'plant' ? nextSeed() : null;
      return {
        type: 'tile',
        i,
        kind,
        label: LABEL[kind] + (c ? CROPS[c].name : ''),
        icon: kind === 'hoe' ? 'hoe' : kind === 'water' ? 'can' : kind === 'pick' ? c : c ? 'seed:' + c : 'seed:' + S.sel,
        go: kind === 'pick',
      };
    }
    return { type: 'tile', i, kind: null };
  }
  return null;
}
const apps = {
  help2:
    '<svg viewBox="0 0 48 48" fill="none"><path d="M24 7c11 0 19 7 19 16s-8 15-19 15c-2 0-3-.1-5-.5L9 42l2.200-8C7.500 31 5 27.500 5 23 5 14 13 7 24 7z" fill="#fffbe9" stroke="#725c48" stroke-width="3" stroke-linejoin="round"/><circle cx="15.500" cy="23" r="2.600" fill="#725c48"/><circle cx="24" cy="23" r="2.600" fill="#725c48"/><circle cx="32.500" cy="23" r="2.600" fill="#725c48"/></svg>',
  moon: ico.bed,
  hand: ico.hand,
};
function use(t) {
  if (!t || G.mode !== 'play' || P.busy) return;
  if (t.type === 'npc' && G.time - (G.talkEnd ?? -9) < 0.7) return;
  if (t.type === 'npc') (t.ref.id === 'thui' ? Story.talkThui : Story.talkSom)(t.ref);
  else if (t.type === 'door') Story.sleep();
  else if (t.type === 'hen') pet(t.ref);
  else if (t.type === 'tree') shake(t.ref, t.k);
  else if (t.type === 'tile' && t.kind) perform(t.i, t.kind);
  else if (t.type === 'tile') sfx('hover');
}

// ---------- คิวงาน ----------
function runQueue() {
  const q = G.queue;
  while (q.length && field.next(q[0].i) !== q[0].kind) q.shift();
  if (!q.length || P.busy) return;
  const { i, kind } = q[0],
    [x, z] = field.pos(i),
    d = dist(P.x, P.z, x, z);
  if (d < 1.32 && d > 0.45) {
    P.stop();
    if (perform(i, kind)) q.shift();
    return;
  }
  if (P.path) return;
  let dx = P.x - x,
    dz = P.z - z,
    l = Math.hypot(dx, dz);
  if (l < 0.1) {
    dx = 0;
    dz = 1;
    l = 1;
  }
  if (!P.goTo(x + (dx / l) * 1.02, z + (dz / l) * 1.02)) q.shift();
}
function click(sx, sy) {
  const hit = (x, y, z, r) => {
    const a = G.project(x, y, z),
      b = G.project(x, y + r, z);
    return Math.hypot(a[0] - sx, a[1] - sy) < Math.max(26, Math.abs(a[1] - b[1]));
  };
  G.queue.length = 0;
  const go = (x, z, f, near) => {
    if (dist(P.x, P.z, x, z) < 0.3) {
      f();
      return true;
    }
    return P.goTo(x, z, f, near);
  };
  for (const n of G.npcs)
    if (!n.path && !n.jump && hit(n.x, n.y + 0.95, n.z, 0.95)) return go(n.x + n.spot[0], n.z + n.spot[1], () => use({ type: 'npc', ref: n }));
  for (const e of crit.hens)
    if (hit(e.x, 0.35, e.z, 0.4))
      return go(e.x + 0.1, e.z + 0.7, () => {
        if (dist(P.x, P.z, e.x, e.z) < 1.6) use({ type: 'hen', ref: e });
      });
  const g = ground(sx, sy);
  if (g) {
    const i = field.at(g[0], g[1]);
    if (i >= 0) {
      const k = field.next(i);
      if (k) {
        G.queue.push({ i, kind: k });
        sfx('tap');
        return true;
      }
    }
  }
  for (let k = 0; k < W.trees.length; k++) {
    const t = W.trees[k];
    if (t.fruit && S.shaken[k] !== S.day && (hit(t.x, 2.2 * t.s, t.z, 1.0) || hit(t.x, 0.8, t.z, 0.6)))
      return go(t.x, t.z + 0.36 * t.s + 0.55, () => use({ type: 'tree', ref: t, k }));
  }
  if (hit(POS.house.x, 1.0, POS.house.z + 2.2, 1.0)) return go(POS.house.x, POS.house.z + 3.15, () => use({ type: 'door' }));
  if (hit(POS.stall.x, 1.4, POS.stall.z + 0.9, 1.6)) return go(thui.x + thui.spot[0], thui.z + thui.spot[1], () => use({ type: 'npc', ref: thui }));
  if (g && P.goTo(g[0], g[1])) {
    const e = P.path[P.path.length - 1];
    ping(e[0], e[1]);
    return true;
  }
  return false;
}
let ring,
  ringT = 1;
const ping = (x, z) => {
  ring.position.set(x, walkH(x, z) + 0.05, z);
  ringT = 0;
  sfx('hover');
};

// ---------- อินพุต ----------
const keys = new Set(),
  ptr = new Map();
let pinch = 0,
  joy = null,
  jx = 0,
  jy = 0;
const MOVE = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};
const unlock = () => {
  initAudio(S.set);
  startMusic();
};
G.press = (v) => {
  G.held = v;
  if (v) {
    G.input = 'key';
    G.queue.length = 0;
    P.stop();
    if (G.mode === 'play') use(findTarget());
  }
};
G.open = (id) => {
  if (G.mode !== 'play') return;
  G.mode = 'menu';
  P.stop();
  G.queue.length = 0;
  G.panels[id]();
};
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement && e.target.type === 'text') return;
  unlock();
  const k = e.code;
  if (MOVE[k] || ['Space', 'Tab'].includes(k)) e.preventDefault();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const act = ['KeyE', 'Space', 'Enter', 'KeyZ'].includes(k);
  if (G.dlg?.open) {
    if (!e.repeat || MOVE[k])
      G.dlg.key(
        MOVE[k] ? (MOVE[k][1] < 0 || MOVE[k][0] < 0 ? 'up' : 'down') : act ? 'ok' : ['Escape', 'Backspace', 'KeyQ'].includes(k) ? 'back' : '',
      );
    e.preventDefault();
    return;
  }
  if (G.panels?.isOpen()) {
    if (k === 'Escape' || k === 'Backspace') {
      G.panels.back();
      e.preventDefault();
    } else if (MOVE[k]) navMove($('modal'), ...MOVE[k]);
    else if (act) {
      e.preventDefault();
      if (!e.repeat) navOk($('modal'));
    } else if ((k === 'KeyB' || k === 'KeyP') && G.mode === 'menu') G.panels.back();
    return;
  }
  if (G.mode === 'title') {
    if (MOVE[k]) navMove($('title'), ...MOVE[k]);
    else if (act) {
      e.preventDefault();
      if (!e.repeat) navOk($('title'));
    }
    return;
  }
  if (e.repeat) return;
  if (G.mode === 'photo') {
    if (k === 'Escape') G.photoEnd();
    else if (act) return G.shoot();
  }
  if (MOVE[k]) {
    keys.add(k);
    G.input = 'key';
    setTouch(false);
    return;
  }
  if (k === 'ShiftLeft' || k === 'ShiftRight') {
    keys.add('Shift');
    return;
  }
  if (G.mode !== 'play') return;
  if (act) {
    e.preventDefault();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setTouch(false);
    G.press(true);
  } else if (k === 'KeyB' || k === 'KeyI') G.open('bag');
  else if (k === 'KeyP' || k === 'Tab' || k === 'Escape') G.open('phone');
  else if (k === 'KeyM') G.open('map');
  else if (k === 'KeyF') G.toggleFert();
  else if (k === 'KeyX') G.digFront();
  else if (k === 'KeyC') G.photo();
  else if (k === 'KeyQ' || /^Digit[1-9]$/.test(k)) {
    const L = CROP_IDS.filter((c) => count('seed:' + c));
    if (L.length) G.pickSeed(k === 'KeyQ' ? L[(L.indexOf(S.sel) + 1) % L.length] : L[Math.min(+k.slice(5), L.length) - 1]);
  }
});
addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'Space' && !(e.target instanceof HTMLInputElement)) e.preventDefault();
  if (e.code.startsWith('Shift')) keys.delete('Shift');
  if (['KeyE', 'Space', 'Enter', 'KeyZ'].includes(e.code)) G.held = false;
});
addEventListener('blur', () => {
  keys.clear();
  G.held = false;
  joy = null;
  ptr.clear();
  G.hud?.joy(null);
});
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('pointerdown', unlock, true);
addEventListener('touchend', unlock, true);
addEventListener(
  'wheel',
  (e) => {
    if (G.mode === 'play' || G.mode === 'photo') S.set.zoom = clamp(S.set.zoom + Math.sign(e.deltaY) * 0.07);
  },
  { passive: true },
);
const tileAt = (x, y) => {
  const g = ground(x, y);
  return g ? field.at(g[0], g[1]) : -1;
};
canvas.addEventListener('pointerdown', (e) => {
  const touch = e.pointerType !== 'mouse';
  setTouch(touch);
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  if (G.mode !== 'play' && G.mode !== 'photo') return;
  if (!touch && e.button !== 0) return;
  canvas.setPointerCapture?.(e.pointerId);
  G.input = 'mouse';
  const p = {
    id: e.pointerId,
    x0: e.clientX,
    y0: e.clientY,
    x: e.clientX,
    y: e.clientY,
    touch,
    mode: 'tap',
    tile: G.mode === 'play' ? tileAt(e.clientX, e.clientY) : -1,
  };
  ptr.set(e.pointerId, p);
  p.kind = p.tile >= 0 ? field.next(p.tile) : null;
  const L = [...ptr.values()].filter((q) => q.mode !== 'joy');
  if (touch && L.length === 2) {
    L.forEach((q) => {
      q.mode = 'pinch';
    });
    pinch = Math.hypot(L[0].x - L[1].x, L[0].y - L[1].y);
  }
});
const paint = (p) => {
  const i = tileAt(p.x, p.y);
  if (i >= 0 && field.next(i) === p.kind && !G.queue.some((q) => q.i === i)) {
    G.queue.push({ i, kind: p.kind });
    sfx('hover');
  }
};
canvas.addEventListener('pointermove', (e) => {
  const p = ptr.get(e.pointerId);
  if (!p) {
    if (e.pointerType === 'mouse' && G.mode === 'play') {
      G.input = 'mouse';
      G.hover = tileAt(e.clientX, e.clientY);
      G.hoverT = G.time;
    }
    return;
  }
  p.x = e.clientX;
  p.y = e.clientY;
  const d = Math.hypot(p.x - p.x0, p.y - p.y0);
  if (p.mode === 'tap' && d > 11) {
    if (p.kind && (!p.touch || p.x0 > W2 * 0.4)) {
      p.mode = 'paint';
      G.queue.length = 0;
      P.stop();
      G.queue.push({ i: p.tile, kind: p.kind });
    } else if (p.touch && !joy) {
      p.mode = 'joy';
      joy = p;
      G.queue.length = 0;
    } else if (!p.touch) p.mode = 'walk';
  }
  if (p.mode === 'paint') paint(p);
  else if (p.mode === 'joy') {
    const R = Math.min(62, W2 * 0.13),
      a = Math.atan2(p.y - p.y0, p.x - p.x0),
      k = Math.min(1, d / R);
    if (d > R * 1.6) {
      p.x0 = p.x - Math.cos(a) * R * 1.6;
      p.y0 = p.y - Math.sin(a) * R * 1.6;
    }
    jx = Math.cos(a) * k;
    jy = Math.sin(a) * k;
    G.hud.joy(p.x0, p.y0, jx * R * 0.72, jy * R * 0.72);
  } else if (p.mode === 'pinch') {
    const L = [...ptr.values()].filter((q) => q.mode === 'pinch');
    if (L.length === 2) {
      const n = Math.hypot(L[0].x - L[1].x, L[0].y - L[1].y);
      S.set.zoom = clamp(S.set.zoom - (n - pinch) * 0.0028);
      pinch = n;
    }
  }
});
const up = (e) => {
  const p = ptr.get(e.pointerId);
  if (!p) return;
  ptr.delete(e.pointerId);
  if (p.mode === 'joy') {
    joy = null;
    jx = jy = 0;
    G.hud.joy(null);
  } else if (p.mode === 'tap' && e.type === 'pointerup' && G.mode === 'play') click(p.x, p.y);
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);

// ---------- โหมดกล้อง ----------
let camUi = null;
G.photo = async () => {
  await wait(180);
  if (G.panels.isOpen()) return;
  if (G.mode === 'menu') G.mode = 'play';
  if (G.mode !== 'play') return;
  G.mode = 'photo';
  G.zoom0 = S.set.zoom;
  S.set.zoom = Math.min(S.set.zoom, 0.12);
  G.hud.show(false);
  camUi = h(
    'div.cam',
    {},
    h(
      'div.bar2',
      {},
      h(
        'button.btn.gh',
        {
          type: 'button',
          onclick: () => {
            const L = ['idle', 'wave', 'cheer', 'show'];
            G.pose = L[(L.indexOf(G.pose || 'idle') + 1) % L.length];
            P.char.set(G.pose);
            P.char.mood = G.pose === 'idle' ? 'normal' : 'happy';
            P.yaw = 0;
            sfx('tap');
          },
        },
        'เปลี่ยนท่า',
      ),
      h('button.shut', { type: 'button', 'aria-label': 'ถ่ายรูป', onclick: () => G.shoot() }),
      h('button.btn.gh', { type: 'button', onclick: () => G.photoEnd() }, 'ออก'),
    ),
  );
  ui.append(camUi);
};
let shooting = false;
G.shoot = async () => {
  if (!camUi || shooting) return;
  shooting = true;
  sfx('shutter');
  renderer.render(scene, cam);
  const url = canvas.toDataURL('image/png'),
    f = h('div.flash');
  ui.append(f);
  setTimeout(() => f.remove(), 520);
  await wait(260);
  if (camUi) {
    camUi.style.display = 'none';
    G.mode = 'menu2';
    await G.panels.photoShow(url);
    if (camUi) {
      camUi.style.display = '';
      G.mode = 'photo';
    }
  }
  shooting = false;
};
G.photoEnd = () => {
  S.set.zoom = G.zoom0 ?? S.set.zoom;
  camUi?.remove();
  camUi = null;
  G.pose = null;
  P.char.set('idle');
  P.char.mood = 'normal';
  G.hud.show(true);
  G.mode = 'play';
};
G.dress = async () => {
  await wait(170);
  if (G.panels.isOpen() || !['menu', 'play'].includes(G.mode)) return;
  G.mode = 'cut';
  G.hud.show(false);
  P.stop();
  P.yaw = 0;
  C.mode = 'fixed';
  Object.assign(C.t, {
    x: P.x + (W2 > 760 ? 1.35 : 0),
    y: P.y + (W2 > 760 ? 0.85 : -0.35),
    z: P.z,
    pitch: 11,
    dist: 7 * Math.min(fit(), 1.3),
    yaw: 0,
  });
  C.k = 6;
  await G.panels.creator(false);
  P.setLook(S.look);
  P.char.set('cheer');
  P.char.mood = 'happy';
  fx.sparkle(P.x, 1.2, P.z + 0.3, 10);
  await wait(650);
  P.char.set('idle');
  P.char.mood = 'normal';
  G.camFree();
  G.hud.show(true);
  G.mode = 'play';
  save();
};
G.setLook = (l) => {
  P.setLook(l);
  P.char.set('wave');
  P.char.mood = 'happy';
  clearTimeout(G._lk);
  G._lk = setTimeout(() => {
    if (P.char.state === 'wave') {
      P.char.set('idle');
      P.char.mood = 'normal';
    }
  }, 900);
};
G.playerPos = () => P;
G.inPlay = () => G.mode !== 'title';
G.dots = () => G.hud.dot(G.panels.claimable());
/** กลับหน้าแรกโดยไม่ต้องโหลดหน้าใหม่ (เล่นในหน้าที่ปิด localStorage ก็ไม่เสียความคืบหน้า) */
const toTitle = async () => {
  P.stop();
  P.busy = null;
  P.hold(null);
  G.queue.length = 0;
  G.held = false;
  G.busyStart = false;
  sure = false;
  for (const d of drops.splice(0)) scene.remove(d.m);
  showTitle(!!S.name);
  await wait(120);
  await G.iris(true);
};
G.quit = async () => {
  save();
  await wait(150);
  G.mode = 'cut';
  await G.iris(false);
  await toTitle();
};
G.wipe = async () => {
  G.mode = 'cut';
  await G.iris(false);
  reset();
  await toTitle();
};

// ---------- ลูปหลัก ----------
let dirty = false;
for (const ev of ['stat', 'items', 'coins'])
  on(ev, () => {
    dirty = true;
  });
let last = 0,
  saveT = 0,
  tileTip = 0;
const fogless = { hideHints: false };
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000;
  last = now;
  const dt = clamp(raw, 0.001, 0.05);
  if (document.hidden || G.pause) return;
  step(dt);
  if (G.noRender) return;
  renderer.render(scene, cam);
  perf(raw);
}
function step(dt) {
  G.time += dt;
  globalU[0] = G.time;
  const play = G.mode === 'play' || G.mode === 'photo';
  let ix = 0,
    iz = 0;
  if (play) {
    for (const k of keys)
      if (MOVE[k]) {
        ix += MOVE[k][0];
        iz += MOVE[k][1];
      }
    if (keys.has('Shift')) {
      ix *= 0.45;
      iz *= 0.45;
      if (ix && iz) {
        ix *= 0.7;
        iz *= 0.7;
      }
    }
    if (joy) {
      ix = jx;
      iz = jy;
    }
    if (ix || iz) G.queue.length = 0;
    if (G.mode === 'photo' && (ix || iz)) {
      P.char.set('walk');
      P.char.mood = 'normal';
    }
  }
  if (G.mode === 'menu' && !G.panels.isOpen()) G.mode = 'play';
  if (G.mode === 'play') {
    runQueue();
    const spr = Story.advance(dt / HOUR_SEC);
    if (spr) {
      G.hud.toast('สปริงเกลอร์รดน้ำทั้งแปลงแล้ว', 'sprinkler');
      G.spray = 2.4;
    }
    if (G.fresh) {
      G.fresh = false;
      G.hud.banner(`วันที่ ${S.day}`, `ลุงทุยรับซื้อ${CROPS[S.hot].name} ×2`, S.hot, 3200);
      sfx('ok');
    }
    if (G.held && !P.busy) {
      const t = findTarget();
      if (t?.type === 'tile' && t.kind) perform(t.i, t.kind);
    }
    saveT += dt;
    if (saveT > (dirty ? 2 : 15)) {
      saveT = 0;
      dirty = false;
      save();
    }
  }
  if (G.spray > 0) {
    G.spray -= dt;
    const b = field.bounds();
    if (Math.floor(G.spray / 0.55) !== Math.floor((G.spray + dt) / 0.55)) sfx('water');
    for (const [x, z] of field.heads) for (let i = 0; i < 2; i++) fx.water(x, 0.72, z, lerp(x, (b.x0 + b.x1) / 2, rand(0.1, 1.05)), rand(b.z0, b.z1));
  }
  P.update(dt, ix, iz);
  for (const n of G.npcs) n.update(dt, P, D.night || 0);
  crit.update(dt, G.time, D.night || 0, D.rain, P);
  updateDrops(dt);
  camUpdate(dt);
  updateSee();
  fogless.hideHints = G.mode !== 'play';
  field.update(dt, G.time, P.x, P.z, fogless);
  D.rainT = G.mode === 'title' ? 0 : Story.raining() ? 1 : 0;
  D.update(G.mode === 'title' || G.demo ? G.titleHour : S.hour, { x: C.x, z: C.z }, dt);
  fx.update(dt, cam, D.rain, C.x, C.z, W.water.fallPos);
  W.sky.uTime.value = G.time;
  for (const c of W.clouds) {
    const u = c.userData;
    u.x += u.v * dt;
    if (u.x > 54) u.x = -54;
    c.position.set(C.x * 0.8 + u.x, u.y, C.z + u.z);
  }
  W.spin.rotation.z -= dt * 0.55;
  W.boat.position.y = SEA_Y + 0.02 + Math.sin(G.time * 1.1) * 0.035;
  W.boat.rotation.z = Math.sin(G.time * 0.9) * 0.025;
  W.boat.rotation.x = Math.sin(G.time * 0.7 + 1) * 0.012;
  for (const t of W.trees)
    if (t.shake > 0) {
      t.shake = Math.max(0, t.shake - dt * 1.7);
      t.m.rotation.z = Math.sin(t.shake * 34) * t.shake * 0.07;
    }
  if (ringT < 1) {
    ringT = Math.min(1, ringT + dt * 2.2);
    const s = lerp(0.35, 1.05, ease.outCubic(ringT));
    ring.scale.set(s, 1, s);
    ring.material.opacity = (1 - ringT) * 0.9;
    ring.visible = ringT < 1;
  }
  ambience(dt, {
    sea: smooth(-11, -1.5, shore(C.x, C.z + 1)),
    river: clamp(1 - river(C.x, C.z) / 7) * (C.z < -4 ? 1.5 : 1),
    rain: D.rain,
    night: D.night || 0,
  });
  hudUpdate(dt);
}
function hudUpdate(dt) {
  const H = G.hud,
    on = G.mode === 'play';
  H.show(on);
  if (G.mode === 'title') return;
  H.clock(Story.raining());
  H.money(dt);
  let tip = null,
    html = '',
    cls = '',
    tn = null;
  if (on) {
    const t = findTarget();
    tn = t?.type === 'npc' ? t.ref : null;
    let mi = -1,
      mk = null;
    const hv = G.input === 'mouse' && G.time - G.hoverT < 4 && !document.body.classList.contains('touch') ? G.hover : -1;
    if (G.input === 'mouse' && hv >= 0) {
      mi = hv;
      mk = field.next(hv);
    } else if (t?.type === 'tile' && G.input === 'key') {
      mi = t.i;
      mk = t.kind;
    }
    field.mark(mi, mk);
    H.act(t && (t.kind || t.type !== 'tile') ? t : null, t?.type === 'tile' && !!field.tile(t.i).c && !field.ripe(t.i));
    const nearF = field.at(P.x, P.z) >= 0 || t?.type === 'tile' || hv >= 0;
    if (nearF !== G.beltOn) {
      G.beltOn = nearF;
      H.showBelt(nearF);
    }
    if (t?.tip) {
      tip = G.project(...t.pos);
      html = `<kbd>E</kbd>${t.tip}`;
      cls = 'npc';
      tileTip = 0;
    } else {
      const i = mi >= 0 ? mi : t?.type === 'tile' ? t.i : -1,
        q = i >= 0 ? field.tile(i) : null;
      if (q?.c) {
        tileTip += dt;
        if (tileTip > 0.28 && !P.busy) {
          const c = CROPS[q.c],
            [x, z] = field.pos(i),
            pr = clamp(q.g / c.hours),
            left = (c.hours - q.g) / (q.f ? 2 : 1),
            st = field.stage(i);
          tip = G.project(x, [0.75, 1.05, 1.35, 1.45][st] * (q.c === 'corn' && st > 1 ? 1.35 : 1) + (q.m <= 0 && pr < 1 ? 0.35 : 0), z);
          html = `<div class="t"><b style="font-weight:600">${c.name}</b><span>${pr >= 1 ? 'พร้อมเก็บ!' : q.m <= 0 ? 'หิวน้ำ' : `อีก ${left < 1 ? 'ไม่ถึง 1' : Math.ceil(left)} ชม.`}</span></div><div class="bar"><i style="background:${pr >= 1 ? 'var(--yellow2)' : q.m <= 0 ? 'var(--blue)' : 'var(--green)'}"></i></div>`;
          cls = 'plantinfo';
          H.tip(tip, html, cls);
          H.tipBar(pr);
        }
      } else tileTip = 0;
    }
    field.showQueue(
      G.queue.map((q) => q.i),
      G.time,
    );
  } else {
    field.mark(-1);
    field.showQueue([], 0);
    H.act(null);
  }
  if (cls !== 'plantinfo') H.tip(tip, html, cls);
  const e = (n, s) => H.emote(n.id, on && s && !n.path && n !== tn ? G.project(n.x, n.y + n.h, n.z) : null, s);
  e(som, S.tut >= 6 && !S.metCat ? '!' : S.order ? (Story.orderReady() ? '!' : '') : Story.orderOpen() ? '!' : '');
  e(thui, S.tut === 4 || S.tut === 5 ? '!' : '');
}
/** ปรับความละเอียดอัตโนมัติให้ลื่นบนเครื่องไม่แรง (วัดทีละ 50 เฟรม) */
const Q = { n: 0, sum: 0, prev: 0, fail: 0, ok: 0, raised: false, lock: false, lowShadow: false };
function perf(raw) {
  if (raw > 0.25 || Q.lock) return;
  Q.sum += raw;
  if (++Q.n < 50) return;
  const avg = Q.sum / Q.n;
  Q.n = Q.sum = 0;
  if (avg > 0.0245) {
    Q.ok = 0;
    if (Q.raised) {
      dprMax = dpr / 1.1;
      Q.raised = false;
    }
    // ลดแล้วไม่เร็วขึ้น = เครื่องล็อกเฟรมเรตไว้เอง คืนความคมชัดแล้วเลิกปรับ
    if (Q.prev && avg > Q.prev * 0.93 && ++Q.fail >= 2) {
      Q.lock = true;
      dpr = Math.max(dpr, Math.min(dprMax, 1));
      resize();
      return;
    }
    Q.prev = avg;
    if (dpr > 0.72) {
      dpr = Math.max(0.7, dpr * 0.84);
      resize();
    } else if (!Q.lowShadow) {
      Q.lowShadow = true;
      const sh = D.sun.shadow;
      sh.mapSize.set(1024, 1024);
      sh.map?.dispose();
      sh.map = null;
    } else Q.lock = true;
    return;
  }
  Q.prev = 0;
  Q.fail = 0;
  Q.raised = false;
  if (avg < 0.0175 && dpr < dprMax && ++Q.ok > 12) {
    Q.ok = 0;
    Q.raised = true;
    dpr = Math.min(dprMax, dpr * 1.1);
    resize();
  }
}
function resize() {
  W2 = innerWidth;
  H2 = innerHeight;
  renderer.setPixelRatio(dpr);
  renderer.setSize(W2, H2, false);
  cam.aspect = W2 / H2;
  cam.updateProjectionMatrix();
  W.sky.uAsp.value = W2 / H2;
  fx.flyMat.uniforms.uPx.value = (dpr * H2) / 720;
}

// ---------- หน้าแรก ----------
const DEMO = ['cabbage', 'carrot', 'tomato', 'corn', 'pumpkin', 'eggplant', 'radish', 'broccoli', 'chili'];
function demoField() {
  S.plot = 3;
  S.tiles = {};
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 8; c++) {
      const k = DEMO[(Math.floor(c / 2) + r * 4) % 9];
      S.tiles[r * COLS + c] = { t: 1, c: k, g: CROPS[k].hours * ((c * 3 + r * 5) % 7 === 0 ? 0.6 : 1), m: 99, f: 0, n: 1 };
    }
  field.layout();
  field.syncAll();
}
function showTitle(saved) {
  G.mode = 'title';
  C.mode = 'title';
  G.titleHour = saved ? clamp(S.hour, 7.5, 17) : 9.4;
  P.setLook(S.look);
  P.place(-1.6, 5.75, 0.2);
  P.char.set('idle');
  if (!saved) {
    G.demo = true;
    demoField();
  }
  G.snapCam();
  title.show(
    saved
      ? [
          [`เล่นต่อ (${S.name} วันที่ ${S.day})`, () => begin(true)],
          ['เริ่มเกาะใหม่', () => ask(), 'gh sm'],
        ]
      : [
          ['เริ่มเล่น', () => begin(false)],
          [
            'วิธีเล่น',
            () => {
              sfx('ok');
              G.panels.help();
            },
            'gh sm',
          ],
        ],
  );
}
let sure = false;
function ask() {
  sfx('no');
  if (!sure) {
    sure = true;
    title.show([
      [
        'กลับไปเล่นต่อ',
        () => {
          sure = false;
          sfx('back');
          showTitle(true);
        },
      ],
      [
        'ลบเซฟเดิม แล้วเริ่มใหม่',
        () => {
          reset();
          begin(false);
        },
        'cr sm',
      ],
    ]);
  }
}
async function begin(cont) {
  if (G.busyStart) return;
  G.busyStart = true;
  sfx('get');
  await G.iris(false);
  title.hide();
  G.demo = false;
  if (cont) {
    field.layout();
    field.syncAll();
    C.mode = 'follow';
    P.place(POS.house.x, POS.house.z + 3.4, 0);
    G.hud.refresh();
    Story.updateTask();
    G.dots();
    G.snapCam();
    await wait(120);
    G.mode = 'play';
    await G.iris(true);
    if (G.input) G.hud.toast(`ยินดีต้อนรับกลับมา ${S.name}!`, 'cabbage');
    return;
  }
  G.mode = 'create';
  const wideS = W2 > 760;
  P.place(-1.3, 6.35, 0.25);
  C.mode = 'fixed';
  Object.assign(C.t, { x: P.x + (wideS ? 1.25 : 0), y: wideS ? 0.86 : -0.42, z: P.z, pitch: 11, dist: 7 * Math.min(fit(), 1.3), yaw: 0 });
  Object.assign(C, { ...C.t, t: C.t });
  P.setLook(S.look);
  G.titleHour = 8.6;
  if (!Object.keys(S.tiles).length) demoField();
  G.demo = true;
  await G.iris(true);
  await G.panels.creator(true);
  P.setLook(S.look);
  P.char.set('cheer');
  P.char.mood = 'happy';
  fx.sparkle(P.x, 1.3, P.z + 0.3, 12);
  await wait(850);
  await G.iris(false);
  S.plot = 0;
  S.tiles = {};
  field.layout();
  field.syncAll();
  P.char.set('idle');
  P.char.mood = 'normal';
  G.demo = false;
  G.hud.refresh();
  await Story.intro();
}

// ---------- เริ่มระบบ ----------
async function boot() {
  setTouch(matchMedia('(pointer: coarse)').matches);
  await Promise.all(['500 24px Mitr', '600 24px Mitr', '600 24px Mali'].map((f) => document.fonts.load(f, 'กA').catch(() => 0)));
  await nextFrame();
  await nextFrame();
  buildIcons();
  await buildSeedPackets(Object.fromEntries(CROP_IDS.map((c) => [c, CROPS[c].color])));
  await nextFrame();
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  dprMax = Math.min(devicePixelRatio || 1, 1.75);
  dpr = dprMax;
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
  W = buildWorld(scene, Object.fromEntries(CROP_IDS.map((c) => [c, produceLo(c)])));
  await nextFrame();
  fx = G.fx = new Fx(scene);
  D = new Daylight(scene, W.sky, W.water, W.ground);
  const saved = load();
  field = G.field = new Field(scene, fx);
  field.syncAll();
  rebuildNav();
  crit = new Critters(scene, W);
  P = G.player = new Player(scene, W.checkMat);
  thui = G.thui = new Npc('thui', makeBuffalo(W.checkMat), {
    x: POS.stall.x + 0.8,
    z: POS.stall.z - 0.12,
    yaw: 0,
    spot: [-1.35, 1.6],
    r: 2.1,
    h: 2.55,
  });
  som = G.som = new Npc('som', makeCat(), { x: POS.cat.x, z: POS.cat.z + 0.1, yaw: -0.5, spot: [-1.35, 0.5], r: 1.7, h: 1.95 });
  G.npcs = [thui, som];
  for (const n of G.npcs) scene.add(n.c.root);
  ring = new THREE.Mesh(
    new THREE.RingGeometry(0.3, 0.4, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#fffbe9', transparent: true, depthWrite: false }),
  );
  ring.renderOrder = 7;
  ring.visible = false;
  scene.add(ring);
  G.dlg = makeDialog(ui);
  G.dlg.onTalk = (k, t) => {
    const c = k === 'me' ? P.char : G.talkWith?.c;
    if (c && k !== 'me') c.talking = t;
  };
  G.hud = makeHud(ui, G);
  G.panels = makePanels(ui, G);
  title = makeTitle(ui);
  G.hud.refresh();
  addEventListener('resize', resize);
  resize();
  showTitle(saved);
  if (saved) {
    S.petted ??= {};
  }
  addEventListener('pagehide', () => {
    if (G.mode !== 'title' && G.mode !== 'create') save();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && G.mode !== 'title') save();
    last = performance.now();
  });
  renderer.compile(scene, cam);
  step(0.016);
  renderer.render(scene, cam);
  await nextFrame();
  $('boot').classList.add('off');
  setTimeout(() => $('boot').remove(), 600);
  last = performance.now();
  requestAnimationFrame(frame);
}
G.dev = {
  get S() {
    return S;
  },
  step,
  C,
  click,
  ground,
  perform,
  use,
  findTarget,
  Story,
  crit: () => crit,
  render: () => renderer.render(scene, cam),
  info: () => renderer.info.render,
  scene: () => scene,
  D: () => D,
  give,
  level,
  sfx,
  babble,
  setVolume,
};
if (location.hash === '#dev') window.G = G;
boot().catch((e) => {
  console.error(e);
  const b = $('boot');
  if (b)
    b.innerHTML =
      '<p style="text-align:center;padding:2rem;line-height:1.7">เปิดเกมไม่สำเร็จ<br>เบราว์เซอร์นี้อาจไม่รองรับ WebGL 2 ลองเปิดด้วย Chrome, Edge, Firefox หรือ Safari รุ่นใหม่</p>';
});
