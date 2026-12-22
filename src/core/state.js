// สถานะเกมทั้งหมด + บันทึกลงเครื่อง
import { CROPS, LEVELS, levelOf } from '../data/crops.js';

const KEY = 'veggie-island-save-v1';
export const HOUR_SEC = 15; // 1 ชั่วโมงในเกม = 15 วินาทีจริง
export const MOIST_HOURS = 6; // รดน้ำหนึ่งครั้งชุ่มกี่ชั่วโมง

const fresh = () => ({
  v: 1,
  name: '',
  look: { skin: 0, hair: 0, shirt: 0, style: 'juk', hat: 'ngob' },
  coins: 40,
  xp: 0,
  day: 1,
  hour: 8,
  start: Date.now(),
  plot: 0,
  up: { can: false, hoe: false, shoes: false, sprinkler: false },
  items: { 'seed:radish': 6 },
  sel: 'radish',
  tiles: {},
  tut: 0,
  tutN: 0,
  order: null,
  orderDone: 0,
  metCat: false,
  hot: 'radish',
  rain: null,
  shaken: {},
  stats: { till: 0, plant: 0, water: 0, harvest: 0, gold: 0, earn: 0, order: 0, shake: 0, talk: 0, pet: 0 },
  dex: {},
  stamps: {},
  set: { music: 0.55, sfx: 0.8, zoom: 0.42 },
});

export let S = fresh();
export const isNew = () => !S.name;

// ---------- อีเวนต์ ----------
const subs = {};
export const on = (ev, fn) => {
  (subs[ev] ??= []).push(fn);
};
export const emit = (ev, ...a) => {
  subs[ev]?.forEach((f) => f(...a));
};

// ---------- ไอเท็ม ----------
export const count = (id) => S.items[id] || 0;
export function give(id, n = 1) {
  S.items[id] = count(id) + n;
  if (S.items[id] <= 0) delete S.items[id];
  emit('items');
}
export function addCoins(n, silent) {
  S.coins = Math.max(0, S.coins + n);
  if (n > 0 && !silent) S.stats.earn += n;
  emit('coins', n);
}
export function addXp(n) {
  const a = levelOf(S.xp);
  S.xp += n;
  const b = levelOf(S.xp);
  emit('xp');
  if (b > a)
    emit(
      'level',
      b,
      Object.keys(CROPS).filter((c) => CROPS[c].lv > a && CROPS[c].lv <= b),
    );
}
export const level = () => levelOf(S.xp);
export const levelProgress = () => {
  const l = level();
  if (l >= LEVELS.length) return 1;
  return (S.xp - LEVELS[l - 1]) / (LEVELS[l] - LEVELS[l - 1]);
};
export function bump(stat, n = 1) {
  S.stats[stat] = (S.stats[stat] || 0) + n;
  emit('stat', stat);
}

/** id ของผลผลิต: 'carrot' หรือ 'carrot*' (ทองคำ) */
export const MANGO = { name: 'มะม่วงสุก', sell: 18, info: 'หล่นจากต้นตอนเขย่า หอมหวานฉ่ำ' };
export function itemInfo(id) {
  if (id === 'mango') return { ...MANGO, kind: 'fruit', icon: 'mango' };
  if (id === 'fertilizer')
    return { name: 'ปุ๋ยหมักหอมกรุ่น', sell: 0, kind: 'good', icon: 'fert', info: 'เปิดใช้จากแถบเมล็ด แล้วหยอดเมล็ดตามปกติ ผักจะโตไว 2 เท่า' };
  if (id.startsWith('seed:')) {
    const c = CROPS[id.slice(5)];
    return { name: `เมล็ด${c.name}`, sell: 0, kind: 'seed', icon: id, info: c.info };
  }
  const gold = id.endsWith('*'),
    c = CROPS[gold ? id.slice(0, -1) : id];
  return {
    name: c.name + (gold ? 'ทองคำ' : ''),
    sell: c.sell * (gold ? 5 : 1),
    kind: 'veg',
    icon: id,
    info: gold ? 'ของหายากสุด ๆ! ส่องประกายวิบวับ' : c.info,
    crop: gold ? id.slice(0, -1) : id,
    gold,
  };
}
export const priceOf = (id) => {
  const i = itemInfo(id);
  return Math.round(i.sell * (i.crop && i.crop === S.hot ? 2 : 1));
};

// ---------- บันทึก ----------
let store = null;
try {
  const k = '__t';
  localStorage.setItem(k, '1');
  localStorage.removeItem(k);
  store = localStorage;
} catch {
  store = null;
}
export const canSave = () => !!store;
export function save() {
  if (!store || !S.name) return false;
  try {
    store.setItem(KEY, JSON.stringify(S));
    emit('saved');
    return true;
  } catch {
    return false;
  }
}
export function load() {
  if (!store) return false;
  try {
    const d = JSON.parse(store.getItem(KEY) || 'null');
    if (!d || d.v !== 1 || !d.name) return false;
    const f = fresh();
    S = { ...f, ...d, up: { ...f.up, ...d.up }, stats: { ...f.stats, ...d.stats }, set: { ...f.set, ...d.set }, look: { ...f.look, ...d.look } };
    return true;
  } catch {
    return false;
  }
}
export function reset() {
  const set = S.set;
  S = fresh();
  S.set = set;
  try {
    store?.removeItem(KEY);
  } catch {
    /* ไม่มีที่เก็บ */
  }
}

// ---------- ปฏิทิน ----------
const DOW = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'],
  MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
export function dateText() {
  const d = new Date(S.start);
  d.setDate(d.getDate() + S.day - 1);
  return { dow: DOW[d.getDay()], text: `${d.getDate()} ${MON[d.getMonth()]}` };
}
export const timeText = () => {
  const h = Math.floor(S.hour),
    m = Math.floor((S.hour - h) * 6) * 10;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};
