// หน้าแรก
import { h, img } from './dom.js';
import { icon } from './icons.js';
export function makeTitle(root) {
  const lg = h(
    'div.lg',
    {},
    [...'เกาะพักใจ']
      .reduce((a, c) => {
        if (/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(c)) a[a.length - 1] += c;
        else a.push(c);
        return a;
      }, [])
      .map((c, i) => h('span', { 'data-t': c, style: { animationDelay: `${i * -0.21}s` } }, c)),
  );
  const deco = [
    ['carrot', '-14.5%', '0%', -14, 0, '9%'],
    ['tomato', '99%', '4%', 12, -1, '55%'],
    ['pumpkin', '86%', '70%', 8, -2, '77%'],
    ['radish', '3%', '72%', -8, -1.4, '32%'],
  ].map(([id, l, t, r, d, pl]) =>
    h('div.lgi', { style: { '--l': l, '--t': t, '--pl': pl, rotate: r + 'deg', animationDelay: d + 's' } }, img(icon[id])),
  );
  const menu = h('div.menu'),
    el = h('div', { id: 'title' }, h('div.logo', {}, lg, h('br'), h('div.sub', {}, 'ปลูกผัก พักใจ ในเกาะของเรา'), deco), menu);
  root.append(el);
  return {
    show(items) {
      menu.innerHTML = '';
      for (const [t, fn, cls] of items) menu.append(h('button.btn', { type: 'button', class: cls || '', onclick: fn }, t));
      el.classList.add('on');
    },
    hide() {
      el.classList.remove('on');
    },
  };
}
