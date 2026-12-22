// เสียงทั้งหมดสังเคราะห์สดด้วย WebAudio: เพลง เสียงธรรมชาติ เอฟเฟกต์ และเสียงพูด "จุ๊กจิ๊ก"
import { clamp, pick, rand } from './util.js';

let ctx = null,
  master,
  bus = {},
  vol = { music: 0.55, sfx: 0.8 },
  noiseBuf,
  night = 0,
  swing = 0.16;
const now = () => ctx.currentTime;
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const nn = (s) => NOTE[s.slice(0, -1)] + (+s.slice(-1) + 1) * 12;

export function initAudio(v) {
  if (v) vol = { ...vol, ...v };
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    ctx = new AC();
  } catch {
    return;
  }
  master = ctx.createGain();
  master.gain.value = 1.45;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 3.5;
  comp.attack.value = 0.005;
  comp.release.value = 0.2;
  master.connect(comp);
  comp.connect(ctx.destination);
  const rev = ctx.createConvolver(),
    L = ctx.sampleRate * 1.7,
    ir = ctx.createBuffer(2, L, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < L; i++) {
      lp += (Math.random() * 2 - 1 - lp) * 0.35;
      d[i] = lp * Math.pow(1 - i / L, 3.2);
    }
  }
  rev.buffer = ir;
  const rg = ctx.createGain();
  rg.gain.value = 0.42;
  rev.connect(rg);
  rg.connect(master);
  for (const k of ['music', 'sfx', 'amb', 'voice']) {
    bus[k] = ctx.createGain();
    bus[k].connect(master);
  }
  const send = ctx.createGain();
  send.gain.value = 0.5;
  bus.music.connect(send);
  send.connect(rev);
  const s2 = ctx.createGain();
  s2.gain.value = 0.16;
  bus.sfx.connect(s2);
  s2.connect(rev);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  applyVol();
  startAmbience();
  setInterval(tick, 90);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    document.hidden ? ctx.suspend() : ctx.resume();
  });
}
function applyVol() {
  if (!ctx) return;
  const t = now();
  bus.music.gain.setTargetAtTime(vol.music * 0.74, t, 0.08);
  bus.sfx.gain.setTargetAtTime(vol.sfx * 0.9, t, 0.05);
  bus.amb.gain.setTargetAtTime(vol.sfx * 0.7, t, 0.1);
  bus.voice.gain.setTargetAtTime(vol.sfx * 2.5, t, 0.05);
}
export function setVolume(k, v) {
  vol[k] = v;
  applyVol();
}
export const audioReady = () => !!ctx;

// ---------- เครื่องดนตรี ----------
const env = (g, t, a, peak, d, end = 0.0001) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(end, t + a + d);
};
function osc(type, f, t, dur, peak, { a = 0.004, to = bus.sfx, slide = 0, det = 0 } = {}) {
  const o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
  o.detune.value = det;
  env(g, t, a, peak, dur);
  o.connect(g);
  g.connect(to);
  o.start(t);
  o.stop(t + a + dur + 0.05);
  return o;
}
function noise(t, dur, peak, { type = 'bandpass', f = 1000, q = 1, f2 = 0, a = 0.003, to = bus.sfx } = {}) {
  const s = ctx.createBufferSource(),
    fl = ctx.createBiquadFilter(),
    g = ctx.createGain();
  s.buffer = noiseBuf;
  fl.type = type;
  fl.frequency.setValueAtTime(f, t);
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  fl.Q.value = q;
  env(g, t, a, peak, dur);
  s.connect(fl);
  fl.connect(g);
  g.connect(to);
  s.start(t, Math.random() * 1.5);
  s.stop(t + a + dur + 0.05);
}
const ksCache = new Map();
/** สายดีดแบบ Karplus–Strong: ให้เสียงอูคูเลเล่นุ่ม ๆ */
function pluck(m, t, v, to = bus.music) {
  const key = Math.round(m);
  if (!ksCache.has(key)) {
    const sr = ctx.sampleRate,
      f = midi(key),
      N = Math.max(2, Math.round(sr / f)),
      L = Math.floor(sr * (key > 64 ? 1.3 : 1.9)),
      b = ctx.createBuffer(1, L, sr),
      d = b.getChannelData(0),
      ring = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const u = i / N;
      ring[i] = ((u < 0.27 ? u / 0.27 : (1 - u) / 0.73) - 0.5) * 1.3 + (Math.random() - 0.5) * 0.16;
    } // รูปสายตอนถูกดึง: โน้ตทุกตัวจึงนุ่มเท่ากัน
    const dm = key > 66 ? 0.9935 : 0.9965;
    for (let i = 0, p = 0; i < L; i++) {
      const q = (p + 1) % N;
      d[i] = ring[p] * Math.min(1, (L - i) / 4000);
      ring[p] = (ring[p] + ring[q]) * 0.5 * dm;
      p = q;
    }
    ksCache.set(key, { b, r: (f * (N + 0.5)) / sr });
  }
  const { b, r } = ksCache.get(key),
    s = ctx.createBufferSource(),
    g = ctx.createGain();
  s.buffer = b;
  s.playbackRate.value = r;
  g.gain.value = v;
  s.connect(g);
  g.connect(to);
  s.start(t);
}
/** ระนาด/มาริมบา */
function mallet(m, t, v, to = bus.music, bright = 1) {
  const f = midi(m);
  osc('sine', f, t, 0.55, v, { a: 0.002, to });
  osc('sine', f * 3.93, t, 0.09, v * 0.3 * bright, { a: 0.001, to });
  osc('triangle', f * 2, t, 0.16, v * 0.12, { a: 0.001, to });
  noise(t, 0.018, v * 0.16, { f: 2600, q: 0.8, to });
}
function bell(m, t, v, to = bus.music) {
  const f = midi(m);
  osc('sine', f, t, 1.5, v, { a: 0.002, to });
  osc('sine', f * 2.76, t, 0.5, v * 0.22, { a: 0.001, to });
  osc('sine', f * 5.4, t, 0.16, v * 0.1, { a: 0.001, to });
}
function whistle(m, t, dur, v) {
  const f = midi(m),
    o = ctx.createOscillator(),
    o2 = ctx.createOscillator(),
    g = ctx.createGain(),
    l = ctx.createOscillator(),
    lg = ctx.createGain();
  o.type = 'sine';
  o2.type = 'triangle';
  o.frequency.setValueAtTime(f * 0.985, t);
  o.frequency.linearRampToValueAtTime(f, t + 0.06);
  o2.frequency.value = f;
  const g2 = ctx.createGain();
  g2.gain.value = 0.18;
  l.frequency.value = 5.2;
  lg.gain.setValueAtTime(0, t);
  lg.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(0.35, dur));
  l.connect(lg);
  lg.connect(o.frequency);
  lg.connect(o2.frequency);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + 0.05);
  g.gain.setValueAtTime(v * 0.85, t + Math.max(0.06, dur - 0.06));
  g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.09);
  o.connect(g);
  o2.connect(g2);
  g2.connect(g);
  g.connect(bus.music);
  [o, o2, l].forEach((x) => {
    x.start(t);
    x.stop(t + dur + 0.15);
  });
}
const bassN = (m, t, d, v) => {
  osc('triangle', midi(m), t, d, v, { a: 0.012, to: bus.music });
  osc('sine', midi(m), t, d, v * 0.7, { a: 0.01, to: bus.music });
};

// ---------- เพลงประจำเกาะ (แต่งใหม่ คีย์ F บอสซาโนวาช้า ๆ) ----------
const CH = {
  F: ['F2', 'A3 C4 E4 G4'],
  Dm: ['D2', 'A3 C4 F4 A4'],
  Gm: ['G2', 'Bb3 D4 F4 A4'],
  C7: ['C2', 'Bb3 E4 G4 A4'],
  Am: ['A2', 'C4 E4 G4 A4'],
  D7: ['D2', 'C4 F#4 A4 D5'],
  Bb: ['Bb2', 'A3 D4 F4 A4'],
  Bbm: ['Bb2', 'Db4 F4 G4 Bb4'],
  C9: ['C2', 'Bb3 D4 G4 A4'],
};
const SONG = [
  ['F', 'A4 . C5 . F5 - E5 C5'],
  ['Dm', 'D5 - - . A4 - . .'],
  ['Gm', 'Bb4 . D5 . G5 - F5 D5'],
  ['C7', 'E5 - - . C5 - . .'],
  ['Am', 'C5 . E5 . A5 - G5 E5'],
  ['D7', 'F#5 - E5 . D5 - C5 A4'],
  ['Gm', 'Bb4 - D5 - C5 - Bb4 -'],
  ['C9', 'A4 - G4 - . . . .'],
  ['Bb', 'D5 - F5 - A5 - G5 F5'],
  ['Bbm', 'Db5 - F5 - G5 - - .'],
  ['Am', 'C5 - E5 - G5 - E5 C5'],
  ['D7', 'A4 - C5 - Eb5 - D5 -'],
  ['Gm', 'Bb4 . D5 F5 . D5 Bb4 .'],
  ['C9', 'C5 . Bb4 G4 . A4 Bb4 .'],
  ['F', 'A4 - - - . C5 A4 F4'],
  ['C7', 'G4 - - - . . . .'],
].map(([c, m]) => ({ bass: nn(CH[c][0]), ch: CH[c][1].split(' ').map(nn), mel: m.split(' ') }));
let bar = 0,
  slot = 0,
  nextT = 0,
  playing = false,
  pass = 0;
export function startMusic() {
  if (!ctx || playing) return;
  playing = true;
  nextT = now() + 0.15;
  bar = slot = pass = 0;
}
function tick() {
  if (!playing || ctx.state !== 'running') return;
  if (nextT < now() - 0.5) nextT = now() + 0.1;
  while (nextT < now() + 0.4) {
    step(nextT);
    const e = 60 / (night > 0.6 ? 76 : 98) / 2;
    nextT += slot % 2 === 0 ? e * (1 + swing) : e * (1 - swing);
    if (++slot > 7) {
      slot = 0;
      if (++bar >= SONG.length) {
        bar = 0;
        pass++;
      }
    }
  }
}
function step(t) {
  const B = SONG[bar],
    e = 60 / (night > 0.6 ? 76 : 98) / 2,
    soft = night > 0.6,
    hum = () => (Math.random() - 0.5) * 0.012,
    odd = bar % 2;
  t += Math.max(0, hum());
  if (!soft) {
    if (slot === 0) bassN(B.bass + 12, t, 0.62, 0.17);
    if (slot === 3) bassN(B.bass + 19, t, 0.24, 0.1);
    if (slot === 4) bassN(B.bass + 12, t, 0.5, 0.14);
    if (slot === 7) bassN(SONG[(bar + 1) % 16].bass + 11, t, 0.2, 0.07);
    if ((odd ? [1, 4, 6] : [0, 3, 6]).includes(slot)) B.ch.forEach((n, i) => pluck(n, t + i * 0.011, 0.105 * (i === 3 ? 0.85 : 1)));
    if (pass > 0 || bar > 7) {
      noise(t, 0.045, slot % 2 ? 0.02 : 0.034, { type: 'highpass', f: 7200, to: bus.music });
      if (slot === 2 || slot === 6) noise(t, 0.07, 0.028, { f: 2100, q: 1.4, to: bus.music });
    }
  } else {
    if (slot === 0) bassN(B.bass + 12, t, 1.5, 0.12);
    const pt = [0, 2, 1, 3, 2, 1, 3, 2];
    pluck(B.ch[pt[slot]], t, slot % 2 ? 0.05 : 0.08);
  }
  const tok = B.mel[slot];
  if (tok === '-' || tok === '.') return;
  let len = 1;
  for (let i = slot + 1; i < 8 && B.mel[i] === '-'; i++) len++;
  const m = nn(tok),
    lead = (pass + (bar > 7 ? 1 : 0)) % 3;
  if (soft) {
    if (slot % 2 === 0 || len > 1) bell(m + 12, t, 0.05);
    return;
  }
  if (lead === 1) {
    whistle(m, t, Math.min(len * e, 1.1), 0.085);
    if (slot === 0) mallet(m + 12, t, 0.03);
  } else if (lead === 2) {
    pluck(m, t, 0.2);
    pluck(m + 12, t + 0.012, 0.09);
  } else {
    mallet(m, t, 0.17);
    if (len > 2) mallet(m, t + e * 2, 0.05);
  }
}

// ---------- เสียงธรรมชาติ ----------
const amb = {};
function startAmbience() {
  const mk = (type, f, q) => {
    const s = ctx.createBufferSource(),
      fl = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = noiseBuf;
    s.loop = true;
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    g.gain.value = 0;
    s.connect(fl);
    fl.connect(g);
    g.connect(bus.amb);
    s.start();
    return g;
  };
  amb.sea = mk('lowpass', 520, 0.4);
  amb.river = mk('bandpass', 900, 0.6);
  amb.rain = mk('highpass', 2600, 0.3);
  amb.rain2 = mk('lowpass', 420, 0.5);
}
let chirpT = 2,
  wave = 0;
export function ambience(dt, { sea = 0, river = 0, rain = 0, night: n = 0 }) {
  night = n;
  if (!ctx || !amb.sea) return;
  wave += dt;
  const t = now();
  amb.sea.gain.setTargetAtTime(sea * (0.1 + 0.085 * Math.sin(wave * 0.75)), t, 0.25);
  amb.river.gain.setTargetAtTime(river * 0.075, t, 0.3);
  amb.rain.gain.setTargetAtTime(rain * 0.05, t, 0.4);
  amb.rain2.gain.setTargetAtTime(rain * 0.12, t, 0.4);
  chirpT -= dt;
  if (chirpT > 0 || ctx.state !== 'running') return;
  if (n > 0.6) {
    chirpT = rand(0.5, 1.7);
    if (rain < 0.4) {
      const f = pick([4100, 4400, 4700]),
        v = rand(0.006, 0.016);
      for (let i = 0; i < 3; i++) osc('sine', f, t + i * 0.055, 0.03, v, { to: bus.amb, a: 0.008 });
    }
  } else {
    chirpT = rand(2.2, 6.5);
    if (rain < 0.4) {
      let f = rand(2300, 3600);
      const v = rand(0.01, 0.03);
      for (let i = 0, k = 2 + Math.floor(Math.random() * 4); i < k; i++) {
        osc('sine', f, t + i * rand(0.09, 0.13), 0.07, v, { to: bus.amb, a: 0.012, slide: rand(0.8, 1.35) });
        f *= rand(0.92, 1.12);
      }
    }
  }
}

// ---------- เอฟเฟกต์ ----------
const FX = {
  hover: (t) => osc('sine', 1250, t, 0.035, 0.035),
  tap: (t) => {
    osc('sine', 620, t, 0.07, 0.12, { slide: 1.55 });
    osc('triangle', 1240, t + 0.012, 0.05, 0.04);
  },
  ok: (t) => {
    mallet(76, t, 0.13, bus.sfx);
    mallet(83, t + 0.075, 0.13, bus.sfx);
  },
  back: (t) => osc('sine', 720, t, 0.09, 0.1, { slide: 0.55 }),
  open: (t) => {
    osc('sine', 300, t, 0.13, 0.12, { slide: 2.4 });
    noise(t, 0.1, 0.03, { f: 1800, f2: 4200 });
  },
  close: (t) => {
    osc('sine', 640, t, 0.12, 0.1, { slide: 0.42 });
  },
  no: (t) => {
    osc('triangle', 220, t, 0.09, 0.14);
    osc('triangle', 185, t + 0.1, 0.13, 0.14);
  },
  step: (t, k) =>
    k === 'wood'
      ? (osc('sine', rand(170, 215), t, 0.05, 0.07, { slide: 0.7 }), noise(t, 0.03, 0.022, { f: 900 }))
      : k === 'sand'
        ? noise(t, 0.075, 0.032, { f: rand(1300, 1800), q: 0.5 })
        : k === 'path'
          ? noise(t, 0.045, 0.045, { f: rand(1900, 2500), q: 0.8 })
          : noise(t, 0.055, 0.036, { f: rand(700, 1000), q: 0.6 }),
  hoe: (t) => {
    osc('sine', 165, t, 0.13, 0.34, { slide: 0.38 });
    noise(t, 0.09, 0.2, { f: 700, q: 0.7, f2: 320 });
    noise(t + 0.05, 0.14, 0.07, { f: 2300, q: 0.6 });
  },
  plant: (t) => {
    osc('sine', 330, t, 0.07, 0.14, { slide: 1.9 });
    osc('sine', 440, t + 0.09, 0.07, 0.13, { slide: 1.9 });
    noise(t + 0.15, 0.08, 0.04, { f: 900 });
  },
  water: (t) => {
    noise(t, 0.5, 0.15, { f: 2400, q: 0.5, f2: 1500, a: 0.06 });
    for (let i = 0; i < 9; i++) osc('sine', rand(900, 2100), t + 0.06 + i * 0.05, 0.045, 0.055, { slide: 1.6 });
  },
  pop: (t) => {
    osc('sine', 260, t, 0.09, 0.26, { slide: 2.6 });
    noise(t, 0.04, 0.09, { f: 1500 });
  },
  harvest: (t) => {
    FX.pop(t);
    [72, 76, 79, 84].forEach((n, i) => mallet(n, t + 0.06 + i * 0.06, 0.12, bus.sfx));
  },
  gold: (t) => {
    [79, 83, 86, 91, 95, 98].forEach((n, i) => bell(n, t + i * 0.075, 0.1, bus.sfx));
  },
  coin: (t) => {
    bell(88, t, 0.11, bus.sfx);
    bell(95, t + 0.08, 0.12, bus.sfx);
  },
  coins: (t) => {
    for (let i = 0; i < 7; i++) bell(86 + [0, 2, 5, 7, 9, 12, 14][i], t + i * 0.055, 0.07, bus.sfx);
  },
  stamp: (t) => {
    osc('sine', 120, t, 0.11, 0.36, { slide: 0.5 });
    noise(t, 0.04, 0.17, { f: 1100 });
    mallet(84, t + 0.12, 0.1, bus.sfx);
    mallet(91, t + 0.2, 0.1, bus.sfx);
  },
  level: (t) => {
    [
      [65, 0],
      [69, 0.11],
      [72, 0.22],
      [77, 0.33],
      [76, 0.52],
      [77, 0.63],
      [81, 0.74],
    ].forEach(([n, d]) => {
      mallet(n, t + d, 0.15, bus.sfx);
      pluck(n - 12, t + d, 0.16, bus.sfx);
    });
    [77, 81, 84].forEach((n) => bell(n, t + 0.98, 0.09, bus.sfx));
  },
  get: (t) => {
    [72, 74, 76, 79, 84].forEach((n, i) => mallet(n, t + [0, 0.09, 0.18, 0.3, 0.48][i], 0.15, bus.sfx));
  },
  shake: (t) => {
    for (let i = 0; i < 4; i++) noise(t + i * 0.085, 0.08, 0.24, { f: 3000 + i * 260, q: 0.5 });
  },
  drop: (t) => {
    osc('sine', 420, t, 0.08, 0.13, { slide: 0.6 });
  },
  iris: (t) => noise(t, 0.45, 0.16, { f: 500, f2: 2400, q: 0.7, a: 0.12 }),
  shutter: (t) => {
    noise(t, 0.03, 0.5, { f: 3200 });
    noise(t + 0.09, 0.05, 0.4, { f: 2000 });
  },
  cluck: (t) => {
    for (let i = 0; i < 3; i++) osc('sawtooth', rand(520, 640), t + i * 0.11, 0.05, 0.1, { slide: i === 2 ? 1.5 : 0.8 });
  },
  dig: (t) => {
    noise(t, 0.12, 0.17, { f: 600, q: 0.7 });
    osc('sine', 130, t, 0.1, 0.2, { slide: 0.6 });
  },
  yawn: (t) => {
    osc('sine', 392, t, 0.9, 0.09, { a: 0.1, slide: 0.6 });
    [76, 72, 69, 65].forEach((n, i) => bell(n, t + 0.3 + i * 0.22, 0.07, bus.sfx));
  },
};
let last = {};
export function sfx(name, arg) {
  if (!ctx || ctx.state !== 'running' || !FX[name]) return;
  const t = now();
  if (t - (last[name] || 0) < 0.03) return;
  last[name] = t;
  FX[name](t + 0.002, arg);
}

// ---------- เสียงพูดจุ๊กจิ๊ก: หนึ่งตัวอักษร = หนึ่งพยางค์สั้น ๆ ----------
const VOWEL = [
  [760, 1250],
  [330, 2300],
  [380, 900],
  [520, 1850],
  [560, 880],
];
export function babble(ch, base = 260) {
  if (!ctx || ctx.state !== 'running') return;
  const t = now();
  if (t - (last.v || 0) < 0.052) return;
  last.v = t;
  const c = ch.codePointAt(0) || 65,
    [f1, f2] = VOWEL[c % 5],
    f = base * (1 + ((c * 7) % 11) / 26 - 0.12) * rand(0.97, 1.03),
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f, t);
  o.frequency.linearRampToValueAtTime(f * rand(0.92, 1.1), t + 0.07);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.5, t + 0.009);
  g.gain.exponentialRampToValueAtTime(0.0008, t + 0.085);
  for (const [fr, q, v] of [
    [f1, 5, 0.5],
    [f2, 8, 0.24],
  ]) {
    const b = ctx.createBiquadFilter(),
      v2 = ctx.createGain();
    b.type = 'bandpass';
    b.frequency.value = fr;
    b.Q.value = q;
    v2.gain.value = v;
    g.connect(b);
    b.connect(v2);
    v2.connect(bus.voice);
  }
  o.connect(g);
  o.start(t);
  o.stop(t + 0.1);
}
export const _ctx = () => ctx;
export const clampVol = clamp;
