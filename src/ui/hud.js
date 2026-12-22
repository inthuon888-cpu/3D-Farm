// หน้าจอหลักระหว่างเล่น: นาฬิกา กระเป๋าเงิน เลเวล ภารกิจ แถบเมล็ด ปุ่มลงมือทำ ป้ายลอย แจ้งเตือน
import { S, count, dateText, itemInfo, level, levelProgress, on, timeText } from '../core/state.js';
import { clamp, fmt } from '../core/util.js';
import { CROPS, CROP_IDS } from '../data/crops.js';
import { h, img } from './dom.js';
import { ico, icon } from './icons.js';

export function makeHud(root, G) {
  const H = {};
  const hud = h('div', { id: 'hud' });
  root.append(hud);
  // ---- นาฬิกา
  const wx = h('div.wx'),
    tm = h('b'),
    dt = h('span');
  hud.append(h('div.clock.blob', {}, wx, h('div.tm', {}, tm, dt)));
  let lastT = '',
    lastW = '',
    lastD = 0;
  H.clock = (rain) => {
    const t = timeText();
    if (t !== lastT) {
      tm.textContent = t;
      lastT = t;
    }
    const hr = S.hour,
      w = rain ? 'rain' : hr >= 19.2 || hr < 5.2 ? 'moon' : hr >= 17 || hr < 6.4 ? 'dusk' : 'sun';
    if (w !== lastW) {
      wx.innerHTML = ico[w];
      lastW = w;
    }
    if (S.day !== lastD) {
      lastD = S.day;
      const d = dateText();
      dt.innerHTML = `${d.text}<i class="${d.dow === 'อา.' ? 'sun' : d.dow === 'ส.' ? 'sat' : ''}">${d.dow}</i>`;
    }
  };
  H.redate = () => {
    lastD = 0;
  };
  // ---- เงิน + เลเวล
  const cn = h('span'),
    wal = h('div.wallet', {}, img(icon.coin), cn),
    C = 2 * Math.PI * 42,
    lb = h('b'),
    lv = h(
      'div.lv',
      {
        title: 'เลเวลชาวสวน',
        html: `<svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="42"/><circle class="fg" cx="50" cy="50" r="42" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>`,
      },
      lb,
    );
  hud.append(h('div.topr', {}, lv, wal));
  let shown = -1;
  const xp = () => {
    lb.innerHTML = `<small>Lv.</small>${level()}`;
    lv.querySelector('.fg').style.strokeDashoffset = C * (1 - clamp(levelProgress(), 0.02, 1));
  };
  H.money = (dtm) => {
    if (shown === S.coins) return;
    if (shown < 0) shown = S.coins;
    const d = S.coins - shown,
      st = Math.sign(d) * Math.max(1, Math.abs(d) * Math.min(1, dtm * 9));
    shown = Math.abs(d) <= Math.abs(st) ? S.coins : shown + st;
    cn.textContent = fmt(shown);
  };
  on('coins', () => {
    wal.classList.remove('hit');
    void wal.offsetWidth;
    wal.classList.add('hit');
  });
  on('xp', xp);
  H.walletPos = () => {
    const r = wal.getBoundingClientRect();
    return [r.left + r.height / 2, r.top + r.height / 2];
  };
  // ---- ปุ่มข้าง
  const dot = h('i.dot', { style: { display: 'none' } }),
    bagB = h(
      'button.round',
      { type: 'button', 'aria-label': 'กระเป๋า', title: 'กระเป๋า', onclick: () => G.open('bag'), html: ico.bag },
      h('kbd', {}, 'B'),
    ),
    phB = h(
      'button.round',
      { type: 'button', 'aria-label': 'มือถือ', title: 'มือถือ', onclick: () => G.open('phone'), html: ico.phone },
      h('kbd', {}, 'P'),
      dot,
    );
  hud.append(h('div.sider', {}, bagB, phB));
  H.dot = (v) => {
    dot.style.display = v ? '' : 'none';
  };
  H.bagPos = () => {
    const r = bagB.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  H.bagHop = () =>
    bagB.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28) rotate(-8deg)' }, { transform: 'scale(1)' }], {
      duration: 260,
      easing: 'ease-out',
    });
  // ---- ภารกิจ
  const task = h('div.task.blob.hide');
  hud.append(task);
  let tk = '';
  H.task = (t) => {
    const k = t ? JSON.stringify(t) : '';
    if (k === tk) return;
    const was = tk;
    tk = k;
    if (!t) {
      task.classList.add('hide');
      return;
    }
    task.innerHTML = `<h4>${t.title}</h4><div class="row"><img src="${icon[t.icon] || ''}" alt=""><span>${t.text} <em>${t.need > 1 ? `${Math.min(t.have, t.need)}/${t.need}` : ''}</em></span></div>${t.need > 1 ? `<div class="bar"><i style="width:${(clamp(t.have / t.need) * 100).toFixed(0)}%"></i></div>` : ''}${t.hint ? `<p>${t.hint}</p>` : ''}`;
    task.classList.remove('hide');
    if (was) {
      task.classList.remove('done');
      void task.offsetWidth;
      task.classList.add('done');
    }
  };
  // ---- แถบเมล็ด
  const nm = h('div.nm'),
    inn = h('div.in'),
    belt = h('div.belt', {}, nm, inn);
  hud.append(belt);
  const drawBelt = () => {
    const lvl = level(),
      have = CROP_IDS.filter((c) => count('seed:' + c) > 0 || (c === S.sel && CROPS[c].lv <= lvl));
    inn.innerHTML = '';
    have.forEach((c) => {
      const n = count('seed:' + c);
      inn.append(
        h(
          'button.seed',
          {
            type: 'button',
            class: (S.sel === c ? 'on ' : '') + (n ? '' : 'nil'),
            'aria-label': 'เมล็ด' + CROPS[c].name,
            onclick: () => G.pickSeed(c),
          },
          img(icon['seed:' + c]),
          h('b', {}, String(n)),
        ),
      );
    });
    if (count('fertilizer'))
      inn.append(
        h('div.sep'),
        h(
          'button.seed.fz',
          { type: 'button', class: G.fert ? 'on' : '', 'aria-label': 'ใช้ปุ๋ย', title: 'ใส่ปุ๋ยตอนปลูก (F)', onclick: () => G.toggleFert() },
          img(icon.fert),
          h('b', {}, String(count('fertilizer'))),
        ),
      );
    nm.textContent = G.fert && count('fertilizer') ? `เมล็ด${CROPS[S.sel].name} + ปุ๋ย` : `เมล็ด${CROPS[S.sel].name}`;
    inn.querySelector('.on')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  };
  on('items', drawBelt);
  H.belt = drawBelt;
  H.showBelt = (v) => {
    belt.style.opacity = v ? 1 : 0;
    belt.style.visibility = v ? 'visible' : 'hidden';
    belt.style.transition = 'opacity .2s';
  };
  // ---- ปุ่มลงมือทำ
  const act = h('button.act', { type: 'button' }),
    dig = h('button.round.act2', {
      type: 'button',
      'aria-label': 'ขุดทิ้ง',
      title: 'ขุดทิ้ง (X)',
      html: ico.dig,
      style: { display: 'none' },
      onclick: () => G.digFront(),
    });
  hud.append(h('div.acts', {}, dig, act));
  let ak = '';
  act.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    act.classList.add('dn');
    act.setPointerCapture?.(e.pointerId);
    G.press(true);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
    act.addEventListener(ev, () => {
      act.classList.remove('dn');
      G.press(false);
    });
  act.addEventListener('contextmenu', (e) => e.preventDefault());
  H.act = (a, canDig) => {
    const k = a ? a.icon + a.label + a.go : '-';
    if (k !== ak) {
      ak = k;
      act.className = 'act' + (a ? (a.go ? ' go' : '') : ' idle');
      act.innerHTML = a
        ? `${a.icon.startsWith('<') ? a.icon : `<img src="${icon[a.icon]}" alt="">`}<span>${a.label}</span><kbd>E</kbd>`
        : `${ico.hand}<span>ลงมือทำ</span><kbd>E</kbd>`;
    }
    dig.style.display = canDig ? '' : 'none';
  };
  // ---- ป้ายลอย
  const tip = h('div.tip', { style: { display: 'none' } });
  hud.append(tip);
  let tpk = '';
  H.tip = (p, html, cls = '') => {
    if (!p || !html) {
      if (tpk) {
        tpk = '';
        tip.style.display = 'none';
      }
      return;
    }
    const k = cls + html;
    if (k !== tpk) {
      tpk = k;
      tip.className = 'tip ' + cls;
      tip.innerHTML = `<div>${html}</div>`;
      tip.style.display = '';
    }
    tip.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`;
  };
  H.tipBar = (v) => {
    const b = tip.querySelector('.bar i');
    if (b) b.style.width = (v * 100).toFixed(1) + '%';
  };
  const em = {};
  H.emote = (id, p, s) => {
    let e = em[id];
    if (!e) {
      e = em[id] = h('div.tip.emote', {}, h('div'));
      hud.append(e);
    }
    if (!p || !s) {
      e.style.display = 'none';
      return;
    }
    if (e._s !== s) {
      e.firstChild.textContent = s;
      e._s = s;
    }
    e.style.display = '';
    e.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`;
  };
  // ---- ของลอยเข้ากระเป๋า / ตัวเลขลอย
  H.fly = (p, src, to, cb, delay = 0) => {
    const e = h('div.fly', {}, h('div', {}, img(src)));
    root.append(e);
    const [x, y] = p,
      [tx, ty] = to,
      mx = (x + tx) / 2,
      my = Math.min(y, ty) - 90,
      fr = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14,
        u = 1 - t;
      fr.push({
        transform: `translate(${u * u * x + 2 * u * t * mx + t * t * tx}px,${u * u * y + 2 * u * t * my + t * t * ty}px) scale(${1.05 - t * 0.55})`,
        opacity: t > 0.93 ? 0.4 : 1,
      });
    }
    const a = e.animate(fr, { duration: 620, delay, easing: 'cubic-bezier(.45,.1,.7,.75)', fill: 'both' });
    a.onfinish = () => {
      e.remove();
      cb?.();
    };
  };
  H.text = (p, html) => {
    const e = h('div.fly', {}, h('div', { html }));
    root.append(e);
    e.animate(
      [
        { transform: `translate(${p[0]}px,${p[1]}px) scale(.4)`, opacity: 0 },
        { transform: `translate(${p[0]}px,${p[1] - 34}px) scale(1.12)`, opacity: 1, offset: 0.25 },
        { transform: `translate(${p[0]}px,${p[1] - 48}px) scale(1)`, opacity: 1, offset: 0.7 },
        { transform: `translate(${p[0]}px,${p[1] - 74}px) scale(.95)`, opacity: 0 },
      ],
      { duration: 1150, easing: 'ease-out' },
    ).onfinish = () => e.remove();
  };
  // ---- แจ้งเตือน
  const ts = h('div', { id: 'toasts' });
  root.append(ts);
  H.toast = (html, ic, ms = 2600) => {
    for (const o of ts.children) if (o._k === html) return;
    while (ts.children.length > 2) ts.firstChild.remove();
    const e = h('div.toast', {});
    e._k = html;
    e.innerHTML = `${ic ? (ic.startsWith('<') ? ic : `<img src="${icon[ic]}" alt="">`) : ''}<span>${html}</span>`;
    ts.append(e);
    setTimeout(() => {
      e.classList.add('bye');
      setTimeout(() => e.remove(), 200);
    }, ms);
  };
  H.banner = (title, sub, ic, ms = 2600) => {
    const e = h('div.banner', {
      html: `<div class="rb">${title}</div>${sub ? `<br><div class="sb">${ic ? `<img src="${icon[ic]}" alt="">` : ''}<span>${sub}</span></div>` : ''}`,
    });
    root.append(e);
    setTimeout(() => {
      e.classList.add('bye');
      setTimeout(() => e.remove(), 260);
    }, ms);
  };
  H.gets = (ids, ms = 3200) => {
    const e = h(
      'div.gets',
      {},
      ids.map((id) => h('div', {}, img(icon[id]), h('span', {}, itemInfo(id).name))),
    );
    root.append(e);
    setTimeout(() => {
      e.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(-50%) translateY(-2rem)' }], { duration: 240, fill: 'both' }).onfinish = () =>
        e.remove();
    }, ms);
  };
  // ---- จอยสติ๊ก
  const kn = h('i'),
    joy = h('div.joy', {}, kn);
  root.append(joy);
  H.joy = (x, y, dx = 0, dy = 0) => {
    if (x === null) {
      joy.classList.remove('on');
      return;
    }
    joy.classList.add('on');
    joy.style.left = x + 'px';
    joy.style.top = y + 'px';
    kn.style.transform = `translate(${dx}px,${dy}px)`;
  };
  H.show = (v) => hud.classList.toggle('off', !v);
  H.refresh = () => {
    xp();
    drawBelt();
    shown = -1;
    lastD = 0;
    H.money(1);
  };
  return H;
}
