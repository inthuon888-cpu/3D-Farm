// เนื้อเรื่อง: บทสอน บทสนทนา ออร์เดอร์ แสตมป์ วันใหม่ และการนอน
import { sfx } from '../core/audio.js';
import { S, addCoins, addXp, bump, count, dateText, give, itemInfo, level, on, save } from '../core/state.js';
import { clamp, fmt, pick, wait } from '../core/util.js';
import { CROPS, CROP_IDS } from '../data/crops.js';
import * as T from '../data/talk.js';
import { ico } from '../ui/icons.js';
import { POS } from '../world/layout.js';
import { G } from './g.js';

const say = (...a) => G.dlg.say(...a);
async function lines(who, arr) {
  for (const s of arr) await say(who, s);
}
export const raining = () => !!S.rain && S.hour >= S.rain.a && S.hour < S.rain.b;

// ---------- เริ่ม/จบบทสนทนา ----------
export async function talk(npc, fn) {
  if (G.mode !== 'play') return;
  G.mode = 'talk';
  G.queue.length = 0;
  const p = G.player;
  p.stop();
  npc.busy = true;
  npc.state = null;
  npc.c.set('idle');
  npc.c.mood = 'normal';
  G.talkWith = npc;
  const [sx, sz] = [npc.x + npc.spot[0], npc.z + npc.spot[1]];
  if (Math.hypot(p.x - sx, p.z - sz) > 0.35)
    await new Promise((r) => {
      let done = false;
      const f = () => {
        if (!done) {
          done = true;
          r();
        }
      };
      if (!p.goTo(sx, sz, f)) f();
      setTimeout(f, 1300);
    });
  p.stop();
  p.face(npc.x, npc.z + (npc.id === 'som' ? 0.9 : 0));
  npc.face(p.x, p.z + 0.9);
  p.lookAt = npc;
  G.camTalk(npc);
  await wait(160);
  try {
    await fn(npc);
  } finally {
    await G.dlg.hide();
    npc.busy = false;
    npc.c.mood = 'normal';
    npc.yaw = npc.home.yaw;
    p.lookAt = null;
    G.talkWith = null;
    G.camFree();
    G.talkEnd = G.time;
    if (G.mode === 'talk') G.mode = 'play';
    if (G.grown) {
      G.grown = false;
      growPlot();
    }
    await advanceTut();
    save();
    updateTask();
    G.dots();
  }
}
function growPlot() {
  G.field.layout();
  G.field.syncAll();
  G.hud.banner('แปลงใหญ่ขึ้นแล้ว!', 'ออกไปดูกันเถอะ', 'hoe');
  sfx('level');
}

// ---------- ลุงทุย ----------
export const talkThui = (npc) =>
  talk(npc, async (n) => {
    n.c.mood = 'happy';
    let ask = T.thuiHello(S.name, S.hour, raining());
    if (S.tut === 4) ask = 'โอ้ เก็บผักมาแล้วเหรอ ไหนเอามาให้ลุงดูหน่อยสิ เลือก *ขายผัก* ได้เลยนะมอ';
    else if (S.tut === 5) ask = 'มีเงินแล้วก็ต้องลงทุน! ลองเลือก *ซื้อของ* ดูเมล็ดใหม่ ๆ สิมอ';
    for (;;) {
      const r = await say('thui', ask, ['ซื้อของ', 'ขายผัก', 'คุยเล่น', 'ไว้แวะมาใหม่']);
      n.c.mood = 'normal';
      if (r === 0) {
        await G.dlg.hide();
        const b = await G.panels.shop();
        updateTask();
        ask = b ? 'ขอบใจที่อุดหนุนนะมอ! เอาอะไรอีกไหม?' : 'ยังไม่ถูกใจเหรอ ไม่เป็นไร ๆ เอาอย่างอื่นไหมล่ะ?';
        if (b) n.c.mood = 'happy';
      } else if (r === 1) {
        if (!CROP_IDS.some((c) => count(c) || count(c + '*')) && !count('mango')) {
          ask = 'กระเป๋าว่างนี่นา ไปเก็บผักมาก่อน แล้วลุงจะรับซื้อให้หมดเลยนะมอ';
          continue;
        }
        await G.dlg.hide();
        const got = await G.panels.sell();
        if (got) {
          n.c.mood = 'happy';
          G.fx.burst(n.x, 1.9, n.z + 0.4, 10);
          await say('thui', `ทั้งหมด *${fmt(got)} เหรียญ* นับให้ครบเลยนะมอ!`);
          if (await advanceTut()) n.c.mood = 'happy';
          ask = pick(['มีอะไรอีกไหม?', 'ผักสวยมาก ลุงจะตั้งโชว์หน้าร้านเลย เอาอะไรอีกไหม?']);
        } else ask = 'เปลี่ยนใจแล้วเหรอ ไม่เป็นไรนะมอ';
      } else if (r === 2) {
        bump('talk');
        await lines('thui', T.thuiChat(S.hot));
        ask = 'แล้ววันนี้อยากได้อะไรล่ะ?';
      } else {
        n.c.mood = 'happy';
        await say('thui', pick(['แล้วเจอกันนะมอ~', 'เดินดี ๆ ล่ะ อย่าเหยียบขี้... เอ่อ อย่าเหยียบต้นอ่อนนะมอ!', 'ขอให้ผักงาม ๆ นะมอ']));
        return;
      }
    }
  });

// ---------- น้องส้ม ----------
export function orderReady() {
  const o = S.order;
  return !!o && count(o.crop) + count(o.crop + '*') >= o.n;
}
export const orderOpen = () => S.metCat && !S.order && (S.abs || 0) >= (S.orderAt || 0);
function newOrder() {
  const L = CROP_IDS.filter((c) => CROPS[c].lv <= level()),
    w = L.length > 3 && Math.random() < 0.7 ? L.slice(-3) : L,
    crop = pick(w),
    c = CROPS[crop],
    n = c.sell > 200 ? pick([1, 2]) : c.sell > 80 ? pick([2, 3]) : pick([3, 4, 5]);
  return {
    crop,
    n,
    pay: Math.round((c.sell * n * 1.7) / 5) * 5,
    xp: Math.round(c.xp * n * 0.7) + 4,
    gift: Math.random() < 0.5 ? ['fertilizer', pick([1, 2])] : ['seed:' + crop, 2],
  };
}
export const talkSom = (npc) =>
  talk(npc, async (n) => {
    if (!S.metCat) {
      n.c.mood = 'happy';
      S.metCat = true;
      bump('metcat');
      await lines('som', T.SOM_MEET(S.name));
      if (await advanceTut()) {
        /* จบบทสอน */
      }
    }
    if (S.order && orderReady()) {
      const o = S.order,
        r = await say('som', `ฟุดฟิด ๆ... ได้กลิ่น *${CROPS[o.crop].name}*! เอามาให้เราใช่ไหม?`, ['ส่งให้เลย', 'ยังก่อน']);
      if (r === 0) {
        let left = o.n;
        for (const id of [o.crop, o.crop + '*']) {
          const k = Math.min(left, count(id));
          if (k) {
            give(id, -k);
            left -= k;
          }
        }
        S.order = null;
        S.orderAt = (S.abs || 0) + 6;
        bump('order');
        n.c.mood = 'happy';
        n.c.set('cheer');
        sfx('get');
        G.fx.confetti(n.x, 1.8, n.z);
        await say('som', T.orderDone(o));
        addCoins(o.pay);
        sfx('coins');
        give(o.gift[0], o.gift[1]);
        await say('som', `นี่จ้ะ *${fmt(o.pay)} เหรียญ* แถม *${itemInfo(o.gift[0]).name} ×${o.gift[1]}* ให้ด้วยนะนุด`);
        addXp(o.xp);
        n.c.set('idle');
      } else await say('som', 'อย่าแกล้งแมวหิวสิ... เหมียว');
      return;
    }
    if (orderOpen()) {
      const o = newOrder(),
        c = CROPS[o.crop],
        r = await say('som', T.orderAsk(o), [`ได้เลย! (${fmt(o.pay)} เหรียญ)`, 'ไว้ก่อนนะ']);
      if (r === 0) {
        S.order = o;
        n.c.mood = 'happy';
        sfx('ok');
        await say('som', `เย้! เราจะรอพร้อมช้อนส้อมเลย *${c.name}* นะ อย่าสลับกับอย่างอื่นล่ะ`);
      } else await say('som', 'โอเค งั้นเรานอนรอไปพลาง ๆ... ครอก...');
      return;
    }
    const o = S.order,
      r = await say(
        'som',
        o
          ? `ยังรอ *${CROPS[o.crop].name} ${o.n} ${CROPS[o.crop].unit}* อยู่นะ ท้องร้องเป็นจังหวะบอสซาแล้ว`
          : pick(['อิ่มแล้วววว ขอนอนย่อยก่อนนะ', 'มานั่งเล่นด้วยกันไหม เสื่อยังว่างอีกครึ่งผืน']),
        o ? ['คุยเล่น', 'ยกเลิกออร์เดอร์', 'เดี๋ยวมานะ'] : ['คุยเล่น', 'เดี๋ยวมานะ'],
      );
    if (r === 0) {
      bump('talk');
      await lines('som', T.somChat());
    } else if (o && r === 1) {
      S.order = null;
      S.orderAt = (S.abs || 0) + 2;
      n.c.mood = 'sad';
      await say('som', 'ฮือ... ไม่เป็นไร เดี๋ยวเราคิดเมนูใหม่นะ');
    } else await say('som', pick(['ไปดีมาดีนะนุด!', 'อย่าลืมหนีบขนมมาด้วยนะ เหมียว']));
  });

// ---------- บทสอน + ภารกิจ ----------
export function tutHave() {
  const t = T.TUT[S.tut];
  return t ? S.stats[t.stat] || 0 : 0;
}
/** เลื่อนขั้นบทสอนถ้าครบ คืน true ถ้าขยับ */
export async function advanceTut() {
  let moved = false;
  while (T.TUT[S.tut] && tutHave() >= T.TUT[S.tut].need) {
    S.tut++;
    moved = true;
    addXp(4);
  }
  if (!moved) return false;
  sfx('ok');
  save();
  if (!T.TUT[S.tut]) {
    addCoins(60);
    give('fertilizer', 3);
    G.hud.banner('พร้อมลุยแล้ว!', 'ได้ 60 เหรียญ กับปุ๋ย ×3', 'fert', 3200);
    sfx('level');
  }
  updateTask();
  return true;
}
export function updateTask() {
  const t = T.TUT[S.tut],
    touch = document.body.classList.contains('touch');
  if (t && S.tut >= 0 && S.name)
    return G.hud.task({ title: 'เริ่มต้นชาวสวน', icon: t.icon, text: t.text, have: tutHave(), need: t.need, hint: t.hint[touch ? 1 : 0] });
  if (S.order) {
    const o = S.order,
      c = CROPS[o.crop],
      have = count(o.crop) + count(o.crop + '*');
    return G.hud.task({
      title: 'ออร์เดอร์น้องส้ม',
      icon: o.crop,
      text: `${c.name} ${o.n} ${c.unit}`,
      have,
      need: o.n,
      hint: have >= o.n ? 'ครบแล้ว! เอาไปส่งน้องส้มที่อีกฝั่งสะพาน' : `ค่าตอบแทน ${fmt(o.pay)} เหรียญ`,
    });
  }
  G.hud.task(null);
}
let tq = false;
const later = () => {
  if (tq) return;
  tq = true;
  setTimeout(async () => {
    tq = false;
    if (!S.name || G.mode === 'title') return;
    if (G.mode !== 'talk') await advanceTut();
    updateTask();
    G.dots();
  }, 120);
};
on('stat', later);
on('items', later);
on('level', (lv, crops) => {
  if (G.mode === 'title') return;
  const go = async () => {
    while (G.mode !== 'play') await wait(200);
    sfx('level');
    const p = G.player;
    G.fx.confetti(p.x, 1.6, p.z);
    G.hud.banner(`เลเวล ${lv}!`, crops.length ? 'ปลดล็อกเมล็ดใหม่ที่ร้านลุงทุย' : 'ฝีมือชาวสวนพัฒนาขึ้นอีกขั้น', crops.length ? 'seed:' + crops[0] : null, 3000);
  };
  go();
});

// ---------- เปิดเกมครั้งแรก ----------
export async function intro() {
  const n = G.thui,
    p = G.player;
  p.place(-2.1, 6.4, 0.9);
  n.place(-0.35, 6.2, -1.35);
  G.mode = 'talk';
  n.busy = true;
  G.talkWith = n;
  G.camTalk(n, true);
  G.snapCam(true);
  p.face(n.x, n.z + 1.15);
  n.face(p.x, p.z + 1.1);
  await G.iris(true);
  await wait(250);
  n.c.mood = 'happy';
  n.c.set('wave');
  let i = 0;
  for (const s of T.INTRO(S.name)) {
    await say('thui', s);
    if (i === 0) {
      n.c.set('idle');
      n.c.mood = 'normal';
    }
    if (i++ === 3) {
      sfx('get');
      p.char.mood = 'happy';
      G.fx.sparkle(p.x, 1.5, p.z + 0.3, 8);
    }
  }
  await G.dlg.hide();
  n.busy = false;
  p.char.mood = 'normal';
  G.talkWith = null;
  G.camFree();
  G.mode = 'play';
  S.tut = 0;
  updateTask();
  save();
  n.walkHome([POS.stall.x + 0.8, POS.stall.z + 1.75]).then(() => sfx('pop'));
}

// ---------- วันใหม่ / นอน ----------
export function newDay() {
  S.day++;
  const L = CROP_IDS.filter((c) => CROPS[c].lv <= level() && c !== S.hot);
  S.hot = L.length ? pick(L) : S.hot;
  S.shaken = {};
  S.petted = {};
  if (S.day > 2 && Math.random() < 0.26) {
    const a = 7 + Math.random() * 8;
    S.rain = { a, b: a + 2.5 + Math.random() * 3 };
  } else S.rain = null;
  G.fresh = true;
}
/** เดินเวลาไป h ชั่วโมง พร้อมจำลองฝน สปริงเกลอร์ และการเติบโต */
export function advance(h) {
  let spr = false;
  while (h > 1e-6) {
    const s = Math.min(h, 0.25),
      a = S.hour,
      b = a + s,
      x = (t) => a < t && b >= t;
    if (x(5)) newDay();
    if (S.up.sprinkler && (x(6.5) || x(16))) {
      G.field.waterAll();
      spr = true;
    }
    if (raining()) G.field.waterAll();
    G.field.grow(s);
    S.hour = b >= 24 ? b - 24 : b;
    S.abs = (S.abs || 0) + s;
    h -= s;
  }
  return spr;
}
export function news() {
  const c = G.field.counts(),
    L = [[S.hot, `ลุงทุยรับซื้อ <b class="hl" style="font-weight:600">${CROPS[S.hot].name}</b> ราคา 2 เท่า!`]];
  if (S.rain) L.push([ico.rain, `วันนี้ฝนจะตกราว ${Math.floor(S.rain.a)} โมง ไม่ต้องรดน้ำเลย`]);
  else L.push([ico.sun, 'ท้องฟ้าแจ่มใส อย่าลืมรดน้ำผักนะ']);
  if (c.ripe) L.push(['carrot', `มีผักพร้อมเก็บ ${c.ripe} ช่อง รีบไปดูกัน!`]);
  else if (c.dry) L.push(['can', `มีผักหิวน้ำอยู่ ${c.dry} ช่อง`]);
  if (S.order) L.push(['mango', 'น้องส้มยังรอออร์เดอร์อยู่นะ']);
  return L;
}
export async function sleep() {
  if (G.mode !== 'play') return;
  G.mode = 'talk';
  G.queue.length = 0;
  const p = G.player;
  p.stop();
  const r = await say('me', S.hour >= 18 || S.hour < 5 ? 'ดึกแล้ว เข้านอนเลยไหม?' : 'ยังไม่มืดเลยนะ จะเข้าไปพักไหม?', [
    'นอนถึงเช้า',
    'งีบสัก 3 ชั่วโมง',
    'ยังไม่ง่วง',
  ]);
  await G.dlg.hide();
  if (r === 2) {
    G.mode = 'play';
    return;
  }
  sfx('yawn');
  p.char.mood = 'sleep';
  await wait(420);
  await G.iris(false);
  p.char.root.visible = false;
  const h = r === 1 ? 3 : (6.5 - S.hour + 24) % 24 || 24,
    day = S.day;
  advance(h);
  G.field.syncAll();
  G.hud.redate();
  await wait(500);
  p.char.root.visible = true;
  p.char.mood = 'normal';
  p.place(POS.house.x, POS.house.z + 3.3, 0);
  G.snapCam();
  save();
  G.fresh = false;
  await G.iris(true);
  if (S.day !== day) {
    G.mode = 'menu';
    await G.panels.news(news());
  }
  G.mode = 'play';
  updateTask();
}
void clamp;
void dateText;
