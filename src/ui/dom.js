// ตัวช่วยสร้าง DOM สั้น ๆ
export function h(tag, props = {}, ...kids) {
  const [t, ...cls] = tag.split('.'),
    el = document.createElement(t || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') for (const s in v) s.startsWith('--') ? el.style.setProperty(s, v[s]) : (el.style[s] = v[s]);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ' ' + v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}
export const $ = (s, r = document) => r.querySelector(s);
export const img = (src, cls = '', alt = '') => h('img', { src, class: cls, alt, draggable: 'false' });
/** แบ่งตามพยางค์ที่มองเห็น ไม่ให้สระลอยหลุดจากพยัญชนะ */
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'grapheme' }) : null;
export const graphemes = (s) => (seg ? [...seg.segment(s)].map((x) => x.segment) : [...s]);
