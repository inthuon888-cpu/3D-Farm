// ใช้เมนูด้วยคีย์บอร์ด: ลูกศร/WASD ย้ายโฟกัสไปปุ่มที่ใกล้ที่สุดในทิศนั้น, E/Space/Enter กด
import { sfx } from '../core/audio.js';

const list = (root) =>
  [...root.querySelectorAll('button:not([disabled]),input,a[href]')].filter((e) => {
    const r = e.getBoundingClientRect();
    return r.width > 4 && r.height > 4;
  });
const mid = (e) => {
  const r = e.getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2];
};
function focus(e) {
  e.focus({ preventScroll: true, focusVisible: true });
  e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  e.dispatchEvent(new CustomEvent('navfocus'));
}
const first = (L) =>
  L.find((e) => e.classList.contains('on') && !e.classList.contains('tab')) ||
  L.find((e) => !e.classList.contains('x') && !e.classList.contains('tab')) ||
  L[0];

export function navMove(root, dx, dy) {
  const L = list(root),
    cur = L.includes(document.activeElement) ? document.activeElement : null;
  if (!L.length) return;
  if (!cur) {
    focus(first(L));
    sfx('hover');
    return;
  }
  if (cur.type === 'range' && dx) {
    cur.value = +cur.value + dx * ((cur.max - cur.min) / 10);
    cur.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  const [x, y] = mid(cur);
  let best = null,
    bs = Infinity;
  for (const e of L) {
    if (e === cur) continue;
    const [a, b] = mid(e),
      u = (a - x) * dx + (b - y) * dy,
      v = Math.abs((a - x) * dy + (b - y) * dx);
    if (u < 4) continue;
    const s = u + v * 2.2;
    if (s < bs) {
      bs = s;
      best = e;
    }
  }
  if (best) {
    focus(best);
    sfx('hover');
  }
}
export function navOk(root) {
  const L = list(root),
    c = document.activeElement,
    i = L.indexOf(c);
  if (!L.length) return;
  if (i < 0) {
    const M = L.filter((e) => !e.classList.contains('x'));
    if (M.length === 1) M[0].click();
    else focus(first(L));
    return;
  }
  c.click();
  requestAnimationFrame(() => {
    if (c.isConnected && !c.disabled) return;
    const N = list(root);
    if (N.length) focus(N[Math.min(i, N.length - 1)]);
  }); // แผงวาดใหม่ก็คืนโฟกัสให้
}
