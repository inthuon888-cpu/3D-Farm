// กล่องคำพูดทรงก้อนเมฆ + ตัวเลือก
import { babble, sfx } from '../core/audio.js';
import { WHO } from '../data/talk.js';
import { graphemes, h } from './dom.js';
import { ico } from './icons.js';

const BLOB =
  '<svg viewBox="0 0 1000 300" preserveAspectRatio="none"><path fill="#fffbe9" d="M96 26C190 2 330 8 500 7s318-7 408 17c66 18 86 62 88 122 2 62-14 112-84 131-92 24-250 18-412 19s-318 7-410-17C22 261 4 214 3 152 2 92 26 44 96 26z"/></svg>';
const PICK =
  '<svg viewBox="0 0 300 240" preserveAspectRatio="none"><path fill="#fffbe9" d="M44 12C92-2 208 0 256 11c36 9 43 48 43 108 1 62-9 100-46 110-48 13-160 13-208 1C9 221 0 182 1 120 1 60 8 22 44 12z"/></svg>';
const parse = (s) => {
  const out = [];
  s.split('*').forEach((t, i) => {
    if (t) for (const g of graphemes(t)) out.push([g, i % 2]);
  });
  return out;
};
const html = (a) => {
  let s = '',
    on = 0;
  for (const [g, u] of a) {
    if (u !== on) {
      s += u ? '<u>' : '</u>';
      on = u;
    }
    s += g === '<' ? '&lt;' : g === '&' ? '&amp;' : g;
  }
  return s + (on ? '</u>' : '');
};

export function makeDialog(root) {
  const who = h('div.who'),
    txt = h('div.txt'),
    nx = h('div.nx', { html: '<svg viewBox="0 0 24 16"><path d="M3 3c5 1 13 1 18 0-2 5-6 10-9 10S5 8 3 3z" fill="#f5b62a"/></svg>' });
  const box = h('div', { id: 'dlg', role: 'dialog', 'aria-live': 'polite' }, h('div', { html: BLOB }).firstChild, who, txt, nx),
    list = h('ul'),
    pk = h('div.pick', {}, h('div', { html: PICK }).firstChild, list);
  root.append(box, pk);
  const D = { open: false, busy: false, onTalk: null };
  let cur = null,
    timer = 0;
  const finish = () => {
    if (!cur || cur.i >= cur.g.length) return false;
    cur.i = cur.g.length;
    paint();
    done();
    return true;
  };
  const paint = () => {
    txt.innerHTML = html(cur.g.slice(0, cur.i)) + (cur.i < cur.g.length ? `<span class="ghost">${html(cur.g.slice(cur.i))}</span>` : '');
  };
  const done = () => {
    clearTimeout(timer);
    D.onTalk?.(cur.key, 0);
    if (cur.choices) showPick();
    else nx.classList.add('on');
  };
  const type = () => {
    if (!cur) return;
    const g = cur.g[cur.i][0];
    cur.i++;
    paint();
    if (/[\p{L}\p{N}]/u.test(g) && cur.i % 2) babble(g, cur.w.pitch);
    D.onTalk?.(cur.key, 0.2);
    if (cur.i >= cur.g.length) return done();
    timer = setTimeout(type, /[!?…]/.test(g) ? 190 : g === '.' ? 110 : g === ' ' ? 48 : 25);
  };
  const next = () => {
    if (!cur) return;
    if (finish()) return;
    if (cur.choices) return;
    sfx('tap');
    const r = cur.res;
    cur = null;
    r(0);
  };
  // ---- ตัวเลือก
  let sel = 0,
    btns = [];
  const mark = (i, quiet) => {
    sel = (i + btns.length) % btns.length;
    btns.forEach((b, k) => b.classList.toggle('on', k === sel));
    if (!quiet) sfx('hover');
  };
  const choose = (i) => {
    if (!cur?.choices || !btns.length) return;
    sfx(i === btns.length - 1 && cur.choices.length > 1 ? 'back' : 'ok');
    btns = [];
    pk.classList.remove('on');
    const r = cur.res;
    cur = null;
    r(i);
  };
  function showPick() {
    list.innerHTML = '';
    btns = cur.choices.map((c, i) => {
      const b = h(
        'button',
        {
          type: 'button',
          onclick: (e) => {
            e.stopPropagation();
            choose(i);
          },
          onpointermove: (e) => {
            if ((e.movementX || e.movementY) && sel !== i) mark(i);
          },
        },
        h('span.hand', { html: ico.hand }),
        c,
      );
      list.append(h('li', {}, b));
      return b;
    });
    pk.classList.add('on');
    sfx('open');
    mark(0, true);
  }
  box.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    next();
  });
  D.next = next;
  /** พูดหนึ่งประโยค; ถ้ามี choices จะคืนลำดับที่เลือก */
  D.say = (key, text, choices) =>
    new Promise((res) => {
      const w = WHO[key] || { name: '', pitch: 300 };
      clearTimeout(timer);
      cur = { key, w, g: parse(text), i: 0, res, choices };
      nx.classList.remove('on');
      pk.classList.remove('on');
      who.textContent = w.name;
      who.style.display = w.name ? '' : 'none';
      who.style.setProperty('--c', w.color);
      who.style.setProperty('--k', w.ink);
      const fresh = !D.open;
      if (fresh) {
        D.open = true;
        box.classList.remove('out');
        box.classList.add('on');
        sfx('open');
      }
      paint();
      timer = setTimeout(type, fresh ? 260 : 40);
    });
  D.hide = () =>
    new Promise((r) => {
      if (!D.open) return r();
      D.open = false;
      cur = null;
      clearTimeout(timer);
      pk.classList.remove('on');
      box.classList.add('out');
      setTimeout(() => {
        if (!D.open) box.classList.remove('on', 'out');
        r();
      }, 160);
    });
  D.key = (k) => {
    // คืน true ถ้ารับปุ่มไปแล้ว
    if (!D.open || !cur) return D.open;
    const picking = cur.choices && btns.length;
    if (picking) {
      if (k === 'up') mark(sel - 1);
      else if (k === 'down') mark(sel + 1);
      else if (k === 'ok') choose(sel);
      else if (k === 'back') choose(btns.length - 1);
    } else if (k === 'ok' || k === 'back') next();
    return true;
  };
  return D;
}
