// แผงเมนูทั้งหมด: กระเป๋า ร้านค้า ขายผัก มือถือ สมุดผัก แสตมป์ แผนที่ แต่งตัว ตั้งค่า ข่าวเช้า รูปถ่าย
import { HAIRS, HATS, SHIRTS, SKINS, STYLES } from '../actors/character.js';
import { sfx, setVolume } from '../core/audio.js';
import { S, addCoins, bump, canSave, count, dateText, give, itemInfo, level, priceOf, save, timeText } from '../core/state.js';
import { clamp, fmt } from '../core/util.js';
import { CROPS, CROP_IDS, GOODS, PLOTS, UPGRADES } from '../data/crops.js';
import { STAMPS, STAMP_PAY } from '../data/talk.js';
import { POS, cliffZ, grassEdge, path, river, shore } from '../world/layout.js';
import { h, img } from './dom.js';
import { apps, ico, icon } from './icons.js';

const coin = (n) => `<img src="${icon.coin}" alt="เหรียญ">${fmt(n)}`;
const chip = (html) => h('span.chip', { html });
const ORDER = [...CROP_IDS.map((c) => c + '*'), ...CROP_IDS, 'mango', 'fertilizer', ...CROP_IDS.map((c) => 'seed:' + c)];

export function makePanels(root, G) {
  const P = {},
    modal = h('div', { id: 'modal' });
  root.append(modal);
  let cur = null;
  modal.addEventListener('pointerdown', (e) => {
    if (e.target === modal && cur?.dismiss) P.close();
  });
  P.isOpen = () => !!cur;
  /** เปิดแผง คืน promise ที่จบเมื่อปิด */
  P.open = (el, { cls = '', dismiss = true, back = null } = {}) =>
    new Promise((res) => {
      if (cur) {
        cur.el.remove();
        cur.res();
      }
      modal.className = 'on ' + cls;
      modal.append(el);
      cur = { el, res, dismiss, back };
      sfx('open');
    });
  P.close = (silent) => {
    if (!cur) return;
    const c = cur;
    cur = null;
    if (!silent) sfx('close');
    c.el.classList.add('bye');
    setTimeout(() => {
      c.el.remove();
      if (!cur) modal.className = '';
    }, 140);
    c.res();
  };
  P.back = () => {
    if (!cur) return;
    const b = cur.back;
    if (b) {
      sfx('back');
      b();
    } else if (cur.dismiss) P.close();
  };
  const sheet = (title, color, ink, body, opt = {}) => {
    const el = h(
      'div.sheet',
      { class: opt.cls || '', style: { '--h': color, '--hk': ink || '#fff', ...(opt.w ? { width: `min(${opt.w}rem,94vw)` } : {}) } },
      title && h('h2', {}, title),
      opt.noX ? null : h('button.x', { type: 'button', 'aria-label': 'ปิด', html: ico.close, onclick: () => P.close() }),
      body,
    );
    return el;
  };

  // ---------- กระเป๋า ----------
  P.bag = () => {
    const grid = h('div.grid'),
      info = h('div.info'),
      body = h('div.two', {}, h('div.scroll', {}, grid), info);
    let sel = null;
    const show = (id) => {
      sel = id;
      info.innerHTML = '';
      if (!id) {
        info.append(h('div.sp'), h('p', { html: 'กระเป๋าว่างเปล่า<br>ออกไปปลูกผักกันเถอะ!' }), h('div.sp'));
        return;
      }
      const i = itemInfo(id),
        p = priceOf(id);
      info.append(
        h('div.big', {}, img(icon[i.icon])),
        h('h3', {}, i.name),
        h('p', {}, i.info),
        h('div.kv', {}, chip(`มีอยู่ ${count(id)}`), i.sell ? chip(coin(p) + (p > i.sell ? ' <u class="hl">×2</u>' : '')) : null),
        h('div.sp'),
      );
      if (i.kind === 'seed')
        info.append(
          h(
            'button.btn',
            {
              type: 'button',
              onclick: () => {
                G.pickSeed(id.slice(5));
                P.close();
              },
            },
            'ถือเมล็ดนี้',
          ),
        );
      else if (id === 'fertilizer')
        info.append(
          h(
            'button.btn',
            {
              type: 'button',
              onclick: () => {
                G.toggleFert();
                show(id);
              },
            },
            G.fert ? 'ปิดการใส่ปุ๋ย' : 'ใส่ปุ๋ยตอนปลูก',
          ),
        );
      else info.append(h('p', {}, 'ขายได้ที่ร้านลุงทุย'));
      grid.querySelectorAll('.slot').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
    };
    const ids = ORDER.filter((id) => count(id));
    ids.forEach((id) => {
      const b = h(
        'button.slot',
        {
          type: 'button',
          'data-id': id,
          'aria-label': itemInfo(id).name,
          onclick: () => {
            sfx('tap');
            show(id);
          },
        },
        img(icon[itemInfo(id).icon]),
        h('b', {}, String(count(id))),
      );
      if (id === S.hot) b.append(h('i.hot', { style: { fontStyle: 'normal' } }, '×2'));
      grid.append(b);
    });
    for (let i = ids.length; i < 20; i++) grid.append(h('div.slot.nil'));
    show(ids[0] || null);
    return P.open(sheet('กระเป๋า', '#f2a65a', '#fff', body));
  };

  // ---------- ซื้อของ ----------
  P.shop = () => {
    const tabs = h('div.tabs'),
      cards = h('div.cards'),
      info = h('div.info'),
      wal = h('div.sum', {});
    const body = h('div', { style: { display: 'contents' } }, tabs, h('div.two', {}, h('div.scroll', {}, cards), info));
    let tab = 0,
      sel = null,
      n = 1,
      bought = false;
    const list = () =>
      tab === 0
        ? CROP_IDS.map((c) => ({
            id: 'seed:' + c,
            name: CROPS[c].name,
            cost: CROPS[c].seed,
            lv: CROPS[c].lv,
            icon: 'seed:' + c,
            info: CROPS[c].info,
            many: true,
            crop: c,
          }))
        : tab === 1
          ? [{ id: 'fertilizer', ...GOODS.fertilizer, lv: 1, many: true }, ...UPGRADES.map((u) => ({ ...u, up: true, lv: 1, own: S.up[u.id] }))]
          : PLOTS.slice(1).map((p, i) => ({
              id: 'plot' + (i + 1),
              plot: i + 1,
              name: `แปลง ${p.cols}×${p.rows}`,
              cost: p.cost,
              lv: 1,
              icon: ['cabbage', 'corn', 'pumpkin'][i],
              info: `ขยายแปลงผักเป็น ${p.cols * p.rows} ช่อง ปลูกได้จุใจกว่าเดิม`,
              own: S.plot > i,
              wait: S.plot < i,
            }));
    const draw = () => {
      tabs.innerHTML = '';
      ['เมล็ดพันธุ์', 'ของใช้', 'ขยายแปลง'].forEach((t, i) =>
        tabs.append(
          h(
            'button.tab',
            {
              type: 'button',
              class: i === tab ? 'on' : '',
              onclick: () => {
                sfx('tap');
                tab = i;
                sel = null;
                n = 1;
                draw();
              },
            },
            t,
          ),
        ),
      );
      wal.innerHTML = coin(S.coins);
      wal.style.marginLeft = 'auto';
      wal.style.fontSize = '1.35rem';
      tabs.append(wal);
      const L = list(),
        lv = level();
      if (!sel) sel = (L.find((o) => lv >= o.lv && !o.own && !o.wait) || L[0]).id;
      cards.innerHTML = '';
      for (const o of L) {
        const lock = lv < o.lv;
        cards.append(
          h(
            'button.card',
            {
              type: 'button',
              class: (o.id === sel ? 'on ' : '') + (lock ? 'lock' : ''),
              onclick: () => {
                if (lock) return sfx('no');
                sfx('tap');
                sel = o.id;
                n = 1;
                draw();
              },
            },
            img(icon[o.icon]),
            h('span', {}, lock ? '???' : o.name),
            lock
              ? h('div.lk', { html: `${ico.lock}Lv.${o.lv}` })
              : o.own
                ? h('i.own', { style: { fontStyle: 'normal' } }, 'มีแล้ว')
                : h('div.pr', { html: coin(o.cost) }),
          ),
        );
      }
      const o = L.find((q) => q.id === sel),
        c = o.crop && CROPS[o.crop];
      info.innerHTML = '';
      const max = o.many ? Math.max(1, Math.min(99, Math.floor(S.coins / o.cost))) : 1;
      n = clamp(n, 1, max);
      const can = !o.own && !o.wait && S.coins >= o.cost * n;
      info.append(h('div.big', {}, img(icon[o.icon])), h('h3', {}, (o.crop ? 'เมล็ด' : '') + o.name), h('p', {}, o.info));
      if (c)
        info.append(h('div.kv', {}, chip(`${ico.clock}${c.hours} ชม.`), chip('ขาย ' + coin(c.sell)), c.regrow ? chip(`เก็บได้ ${c.times} รอบ`) : null));
      if (o.many) info.append(h('p', {}, `มีอยู่ ${count(o.id)}`));
      info.append(h('div.sp'));
      const box = h('div.buy');
      info.append(box);
      if (o.many) {
        const sp = h(
          'div.step',
          {},
          h(
            'button',
            {
              type: 'button',
              'aria-label': 'ลด',
              onclick: () => {
                n = n <= 1 ? max : n - 1;
                sfx('tap');
                draw();
              },
            },
            '−',
          ),
          h('span', {}, String(n)),
          h(
            'button',
            {
              type: 'button',
              'aria-label': 'เพิ่ม',
              onclick: () => {
                n = n >= max ? 1 : n + 1;
                sfx('tap');
                draw();
              },
            },
            '+',
          ),
        );
        box.append(sp);
      }
      box.append(
        h(
          'button.btn.yl',
          { type: 'button', disabled: !can, onclick: () => buy(o) },
          o.own
            ? 'มีแล้ว'
            : o.wait
              ? 'ขยายขั้นก่อนหน้าก่อน'
              : can
                ? h('span', {
                    style: { display: 'flex', gap: '.35rem', alignItems: 'center' },
                    html: `ซื้อ <img src="${icon.coin}" style="width:1.6rem">${fmt(o.cost * n)}`,
                  })
                : 'เหรียญไม่พอ',
        ),
      );
    };
    const buy = (o) => {
      if (S.coins < o.cost * n) return sfx('no');
      addCoins(-o.cost * n);
      bought = true;
      if (o.many) {
        give(o.id, n);
        if (o.crop) {
          bump('bought', n);
          G.pickSeed(o.crop, true);
        }
        G.hud.toast(`ได้ ${itemInfo(o.id).name} ×${n}`, o.icon);
        sfx('coin');
      } else {
        sfx('get');
        if (o.up) {
          S.up[o.id] = true;
          if (o.id === 'sprinkler') {
            G.field.layout();
            G.field.syncAll();
          }
        } else {
          S.plot = o.plot;
          G.grown = true;
        }
        G.hud.toast(o.up ? `ได้ ${o.name} มาแล้ว!` : 'แปลงผักใหญ่ขึ้นแล้ว!', o.icon);
      }
      n = 1;
      save();
      draw();
    };
    draw();
    return P.open(sheet('ร้านผักลุงทุย', '#5fa86a', '#fff', body)).then(() => bought);
  };

  // ---------- ขายผัก ----------
  P.sell = () => {
    const ids = ORDER.filter((id) => count(id) && itemInfo(id).sell),
      q = {};
    let total = 0;
    const grid = h('div.grid', { style: { gridTemplateColumns: 'repeat(auto-fill,minmax(7.2rem,1fr))' } }),
      sum = h('div.sum'),
      go = h('button.btn.yl', { type: 'button', onclick: () => sell() }, 'ขายเลย');
    const draw = () => {
      grid.innerHTML = '';
      total = 0;
      if (!ids.length) grid.append(h('div.empty', { html: 'ยังไม่มีผักให้ขายเลย<br>เก็บเกี่ยวก่อนแล้วค่อยมานะมอ' }));
      for (const id of ids) {
        const i = itemInfo(id),
          p = priceOf(id);
        total += (q[id] || 0) * p;
        const b = h(
          'button.slot',
          {
            type: 'button',
            class: q[id] ? 'on' : '',
            'aria-label': i.name,
            onclick: () => {
              q[id] = q[id] ? 0 : count(id);
              sfx(q[id] ? 'tap' : 'back');
              draw();
            },
          },
          img(icon[i.icon]),
          h('b', {}, q[id] && q[id] < count(id) ? `${q[id]}/${count(id)}` : String(count(id))),
        );
        if (q[id]) b.append(h('i.ck', { html: ico.check }));
        else if (i.crop === S.hot) b.append(h('i.hot', { style: { fontStyle: 'normal' } }, '×2'));
        const st = q[id]
          ? h(
              'div.step',
              { style: { fontSize: '1rem', gap: '.3rem' } },
              h(
                'button',
                {
                  type: 'button',
                  style: { width: '1.7rem', height: '1.7rem', fontSize: '1.1rem' },
                  'aria-label': 'ลด',
                  onclick: () => {
                    q[id] = Math.max(0, q[id] - 1);
                    sfx('tap');
                    draw();
                  },
                },
                '−',
              ),
              h('span', { style: { minWidth: '1.6rem' } }, String(q[id])),
              h(
                'button',
                {
                  type: 'button',
                  style: { width: '1.7rem', height: '1.7rem', fontSize: '1.1rem' },
                  'aria-label': 'เพิ่ม',
                  onclick: () => {
                    q[id] = Math.min(count(id), q[id] + 1);
                    sfx('tap');
                    draw();
                  },
                },
                '+',
              ),
            )
          : chip(coin(p));
        grid.append(
          h(
            'div',
            { style: { display: 'grid', justifyItems: 'center', gap: '.3rem', fontSize: '.95rem', textAlign: 'center' } },
            b,
            h('span', {}, i.name),
            st,
          ),
        );
      }
      sum.innerHTML = coin(total);
      go.disabled = !total;
      all.textContent = ids.length && ids.every((id) => q[id] === count(id)) ? 'ไม่เลือกเลย' : 'เลือกทั้งหมด';
    };
    const all = h(
      'button.btn.gh',
      {
        type: 'button',
        onclick: () => {
          const f = ids.every((id) => q[id] === count(id));
          ids.forEach((id) => {
            q[id] = f ? 0 : count(id);
          });
          sfx('tap');
          draw();
        },
      },
      'เลือกทั้งหมด',
    );
    let sold = 0;
    const sell = () => {
      sold = total;
      let n = 0;
      for (const id of ids)
        if (q[id]) {
          n += q[id];
          give(id, -q[id]);
        }
      bump('sold', n);
      addCoins(total);
      sfx('coins');
      save();
      P.close(true);
    };
    draw();
    if (!ids.length) all.disabled = true;
    return P.open(
      sheet(
        'ขายผัก',
        '#f2a65a',
        '#fff',
        h(
          'div',
          { style: { display: 'contents' } },
          h('p', {
            style: { fontWeight: 400, color: 'var(--ink2)', margin: '0 0 1rem .3rem' },
            html: `วันนี้รับซื้อ <b class="hl" style="font-weight:600">${CROPS[S.hot].name}</b> ราคา 2 เท่า!`,
          }),
          h('div.scroll', { style: { flex: 1 } }, grid),
          h('div.foot', {}, all, h('div', { style: { display: 'flex', gap: '1.2rem', alignItems: 'center' } }, sum, go)),
        ),
      ),
    ).then(() => sold);
  };

  // ---------- มือถือ ----------
  P.phone = () => {
    const nm = h('div.appname', {}, 'เกาะพักใจ'),
      grid = h('div.apps'),
      A = [
        ['bag', 'กระเป๋า', P.bag],
        ['book', 'สมุดผัก', P.dex],
        ['stamp', 'แสตมป์', P.stamps],
        ['map', 'แผนที่', P.map],
        ['dress', 'แต่งตัว', () => G.dress()],
        ['camera', 'กล้องถ่ายรูป', () => G.photo()],
        ['help', 'วิธีเล่น', P.help],
        ['gear', 'ตั้งค่า', P.settings],
        ['home', 'กลับหน้าแรก', () => G.quit()],
      ];
    for (const [id, name, fn] of A) {
      const b = h('button.app', {
        type: 'button',
        'aria-label': name,
        html: apps[id],
        onpointerenter: () => {
          nm.textContent = name;
          sfx('hover');
        },
        onnavfocus: () => {
          nm.textContent = name;
        },
        onclick: () => {
          sfx('ok');
          if (['dress', 'camera', 'home'].includes(id)) {
            P.close(true);
            fn();
          } else fn();
        },
      });
      if (id === 'stamp' && P.claimable()) b.append(h('i.dot'));
      grid.append(b);
    }
    const d = dateText();
    return P.open(
      h(
        'div.phone',
        {},
        h('div.scr', {}, h('div.st', {}, h('i'), h('b', {}, timeText()), h('span', {}, d.text)), nm, grid),
        h('button.hm', { type: 'button', 'aria-label': 'ปิด', onclick: () => P.close() }),
      ),
    );
  };

  // ---------- สมุดผัก ----------
  P.dex = () => {
    const g = h('div.dex'),
      info = h('div.info'),
      found = CROP_IDS.filter((c) => S.dex[c]);
    let sel = found[0] || CROP_IDS[0];
    const draw = () => {
      g.innerHTML = '';
      for (const c of CROP_IDS) {
        const d = S.dex[c];
        const e = h(
          'button.card',
          {
            type: 'button',
            class: (c === sel ? 'on ' : '') + (d ? '' : 'lock'),
            onclick: () => {
              sfx('tap');
              sel = c;
              draw();
            },
          },
          img(icon[c]),
          h('span', {}, d ? CROPS[c].name : '???'),
        );
        if (d?.gold) e.append(h('i.gd', { html: ico.star }));
        g.append(e);
      }
      const c = CROPS[sel],
        d = S.dex[sel];
      info.innerHTML = '';
      info.append(
        h('div.big', {}, h('img', { src: icon[sel], alt: '', style: d ? {} : { filter: 'brightness(0) opacity(.16)' } })),
        h('h3', {}, d ? c.name : 'ยังไม่เคยเก็บ'),
        h('p', {}, d ? c.info : `เมล็ดปลดล็อกที่เลเวล ${c.lv}`),
      );
      if (d)
        info.append(
          h(
            'div.kv',
            {},
            chip(`เก็บแล้ว ${fmt(d.n)}`),
            chip(`หนักสุด ${d.kg.toFixed(2)} กก.`),
            chip(`${ico.clock}${c.hours} ชม.`),
            d.gold ? chip(`<img src="${icon[sel + '*']}">ทองคำ ${d.gold}`) : null,
          ),
        );
    };
    draw();
    return P.open(sheet(`สมุดผัก ${found.length}/${CROP_IDS.length}`, '#ffd650', '#7a5312', h('div.two', {}, h('div.scroll', {}, g), info)), {
      back: P.phone,
    });
  };

  // ---------- แสตมป์ ----------
  const val = (s) => (s.id === 'dex' ? Object.keys(S.dex).length : S.stats[s.id] || 0);
  P.claimable = () =>
    STAMPS.some((s) => {
      const c = S.stamps[s.id] || 0;
      return c < 3 && val(s) >= s.goals[c];
    });
  P.stamps = () => {
    const box = h('div.stamps');
    const draw = () => {
      box.innerHTML = '';
      for (const s of STAMPS) {
        const c = S.stamps[s.id] || 0,
          v = val(s),
          goal = s.goals[Math.min(c, 2)];
        box.append(
          h(
            'div.stp',
            {},
            h(
              'div',
              {},
              h('h5', {}, s.name),
              h('p', {}, c >= 3 ? 'ครบทุกดวงแล้ว เก่งมาก!' : `${s.text} ${fmt(goal)} ${s.unit} (${fmt(Math.min(v, goal))}/${fmt(goal)})`),
            ),
            h('div.bar', {}, h('i', { style: { width: clamp(v / goal) * 100 + '%', background: s.color } })),
            h(
              'div.dots',
              {},
              [0, 1, 2].map((k) =>
                k < c
                  ? h('div.dotst.on', { style: { '--c': s.color }, html: ico.star })
                  : k === c && v >= s.goals[k]
                    ? h(
                        'button.dotst.claim',
                        {
                          type: 'button',
                          onclick: () => {
                            S.stamps[s.id] = c + 1;
                            addCoins(STAMP_PAY[c], true);
                            sfx('stamp');
                            G.hud.toast(`ได้แสตมป์ “${s.name}” +${STAMP_PAY[c]} เหรียญ`, 'coin');
                            save();
                            draw();
                            G.dots();
                          },
                        },
                        'รับ',
                      )
                    : h('div.dotst', {}, '+' + STAMP_PAY[k]),
              ),
            ),
          ),
        );
      }
    };
    draw();
    return P.open(sheet('แสตมป์สะสม', '#ff9fb6', '#fff', h('div.scroll', {}, box), { w: 50 }), { back: P.phone });
  };

  // ---------- แผนที่ ----------
  P.map = () => {
    const c = h('canvas.map', { width: 880, height: 640 }),
      g = c.getContext('2d'),
      W = 440,
      H = 320,
      im = g.createImageData(W, H),
      sc = 50 / W,
      tx = (x) => ((x + 25) / 50) * 880,
      tz = (z) => ((z + 17.4) / 36.36) * 640;
    const col = (r, gg, b) => [r, gg, b];
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const x = -25 + (i + 0.5) * sc,
          z = -17.4 + (j + 0.5) * (36.36 / H),
          s = shore(x, z);
        let k =
          s > 0
            ? s < 0.9
              ? col(178, 236, 226)
              : col(125, 211, 220)
            : river(x, z) < 0
              ? col(125, 211, 220)
              : z < cliffZ(x) && z > -16 && Math.abs(x) < 20.6
                ? col(104, 178, 88)
                : grassEdge(x, z) > 0
                  ? col(248, 231, 182)
                  : path(x, z) < 0
                    ? col(229, 201, 150)
                    : col(149, 212, 114);
        im.data.set([...k, 255], (j * W + i) * 4);
      }
    const t = document.createElement('canvas');
    t.width = W;
    t.height = H;
    t.getContext('2d').putImageData(im, 0, 0);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(t, 0, 0, 880, 640);
    const b = G.field.bounds();
    g.fillStyle = '#b98355';
    g.beginPath();
    g.roundRect(tx(b.x0), tz(b.z0), tx(b.x1) - tx(b.x0), tz(b.z1) - tz(b.z0), 10);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.moveTo(i * 110, 0);
      g.lineTo(i * 110, 640);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i * 110);
      g.lineTo(880, i * 110);
      g.stroke();
    }
    g.fillStyle = '#c58c56';
    g.fillRect(tx(POS.bridge.x) - 34, tz(POS.bridge.z) - 13, 68, 26);
    g.fillRect(tx(POS.pier.x) - 12, tz(12.9), 24, 640 - tz(12.9));
    const pin = (x, z, label, color) => {
      const px = tx(x),
        pz = tz(z);
      g.font = '500 25px Mitr';
      const w = g.measureText(label).width + 34;
      g.fillStyle = color;
      g.beginPath();
      g.roundRect(px - w / 2, pz - 21, w, 42, 21);
      g.fill();
      g.fillStyle = '#fffbe9';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, px, pz + 2);
    };
    pin(POS.house.x, POS.house.z, 'บ้าน', '#e8684f');
    pin(POS.stall.x, POS.stall.z, 'ร้านลุงทุย', '#5fa86a');
    pin(POS.cat.x, POS.cat.z - 2.2, 'น้องส้ม', '#f2923c');
    pin(0, 1.4, 'แปลงผัก', '#8a5a38');
    pin(POS.pier.x, 11.2, 'ท่าเรือ', '#4a9fc4');
    pin(POS.windmill.x, POS.windmill.z, 'กังหันลม', '#8c7bd0');
    const p = G.playerPos(),
      px = tx(p.x),
      pz = tz(p.z);
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(px, pz, 17, 0, 7);
    g.fill();
    g.fillStyle = '#ff6f61';
    g.beginPath();
    g.arc(px, pz, 11, 0, 7);
    g.fill();
    g.font = '600 24px Mitr';
    g.lineWidth = 7;
    g.strokeStyle = '#fffbe9';
    g.lineJoin = 'round';
    g.strokeText('คุณอยู่นี่', px, pz + 34);
    g.fillStyle = '#d2483c';
    g.fillText('คุณอยู่นี่', px, pz + 34);
    return P.open(sheet('แผนที่เกาะ', '#7cc4f3', '#fff', h('div.scroll', {}, c), { w: 50 }), { back: P.phone });
  };

  // ---------- วิธีเล่น / ตั้งค่า ----------
  P.help = () =>
    P.open(
      sheet(
        'วิธีเล่น',
        '#ffa95c',
        '#fff',
        h(
          'div.scroll',
          {},
          h(
            'div.help',
            {},
            h('div', { html: '<b>เดิน</b><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> หรือปุ่มลูกศร<br>คลิกที่พื้นเพื่อเดินไปตรงนั้น<br>มือถือ: ลากนิ้วฝั่งซ้าย' }),
            h('div', { html: '<b>ลงมือทำ</b><kbd>E</kbd> หรือ <kbd>Space</kbd> กดค้างได้<br>คลิกช่องดิน หรือลากผ่านหลายช่อง ตัวละครจะเดินไปทำให้เอง' }),
            h('div', { html: '<b>เลือกเมล็ด</b><kbd>1</kbd>–<kbd>9</kbd> หรือ <kbd>Q</kbd> สลับเมล็ด<br><kbd>F</kbd> เปิด/ปิดใส่ปุ๋ย<br><kbd>X</kbd> ขุดต้นทิ้ง' }),
            h('div', { html: '<b>เมนู</b><kbd>B</kbd> กระเป๋า <kbd>P</kbd> มือถือ<br>ล้อเมาส์: ซูมกล้อง<br><kbd>Esc</kbd> ปิดหน้าต่าง' }),
            h('div.wide', {
              html: '<b>ปลูกให้ปัง</b>พรวน → หยอด → รด → รอ → เก็บ ผักโตเฉพาะตอนดินชุ่ม รดหนึ่งครั้งอยู่ได้ราว 6 ชั่วโมงในเกม (1 ชั่วโมง = 15 วินาที) เห็นหยดน้ำลอยเมื่อไหร่ให้รีบรด นอนที่บ้านเพื่อข้ามไปตอนเช้าได้ ผักก็โตต่อถ้าดินยังชุ่ม',
            }),
          ),
        ),
      ),
      { back: G.inPlay() ? P.phone : null },
    );
  P.settings = () => {
    const rg = (k) => {
      const r = h('input', { type: 'range', min: 0, max: 100, value: Math.round(S.set[k] * 100), 'aria-label': k });
      const f = () => r.style.setProperty('--p', r.value + '%');
      f();
      r.addEventListener('input', () => {
        S.set[k] = r.value / 100;
        setVolume(k, S.set[k]);
        f();
      });
      r.addEventListener('change', () => {
        sfx('tap');
        save();
      });
      return r;
    };
    let sure = false;
    const rs = h(
      'button.btn.cr',
      {
        type: 'button',
        onclick: () => {
          if (!sure) {
            sure = true;
            rs.textContent = 'แน่ใจนะ? กดอีกครั้ง';
            sfx('no');
            return;
          }
          P.close(true);
          G.wipe();
        },
      },
      'ลบเซฟ เริ่มใหม่',
    );
    return P.open(
      sheet(
        'ตั้งค่า',
        '#8c9ca8',
        '#fff',
        h(
          'div',
          {},
          h('div.opt', {}, 'เสียงเพลง', rg('music')),
          h('div.opt', {}, 'เสียงเอฟเฟกต์', rg('sfx')),
          h(
            'div.opt',
            {},
            h('span', {}, 'บันทึกเกม'),
            h(
              'span',
              { style: { color: 'var(--ink2)', fontWeight: 400, fontSize: '1rem', textAlign: 'right' } },
              canSave() ? 'บันทึกในเครื่องนี้ให้อัตโนมัติ' : 'หน้านี้บันทึกไม่ได้ ลองดาวน์โหลดไฟล์มาเปิดเองนะ',
            ),
          ),
          h('div', { style: { display: 'flex', justifyContent: 'center', marginTop: '1.2rem' } }, rs),
        ),
        { w: 42 },
      ),
      { back: P.phone },
    );
  };

  // ---------- บัตรชาวเกาะ / แต่งตัว ----------
  P.creator = (first) =>
    new Promise((res) => {
      const look = { ...S.look },
        name = h('input.name', {
          type: 'text',
          maxlength: 12,
          placeholder: 'พิมพ์ชื่อตรงนี้',
          value: S.name,
          'aria-label': 'ชื่อ',
          autocomplete: 'off',
          spellcheck: 'false',
        }),
        body = h('div.scroll'),
        upd = () => {
          G.setLook({ ...look });
          draw();
        };
      const ok = h(
        'button.btn',
        {
          type: 'button',
          onclick: () => {
            const v = name.value.trim();
            if (first && !v) {
              sfx('no');
              name.focus();
              name.animate(
                [
                  { transform: 'translateX(0)' },
                  { transform: 'translateX(-.5rem)' },
                  { transform: 'translateX(.5rem)' },
                  { transform: 'translateX(0)' },
                ],
                220,
              );
              return;
            }
            S.look = look;
            if (v) S.name = v;
            sfx('get');
            P.close(true);
            res(true);
          },
        },
        first ? 'ไปที่เกาะกันเลย!' : 'เรียบร้อย',
      );
      const sw = (k, arr) =>
          h(
            'div.sw',
            {},
            arr.map((c, i) =>
              h('button', {
                type: 'button',
                class: look[k] === i ? 'on' : '',
                style: { '--c': Array.isArray(c) ? c[1] : c },
                'aria-label': `${k} ${i + 1}`,
                onclick: () => {
                  look[k] = i;
                  sfx('tap');
                  upd();
                },
              }),
            ),
          ),
        seg = (k, arr) =>
          h(
            'div.seg',
            {},
            arr.map(([id, t]) =>
              h(
                'button',
                {
                  type: 'button',
                  class: look[k] === id ? 'on' : '',
                  onclick: () => {
                    look[k] = id;
                    sfx('tap');
                    upd();
                  },
                },
                t,
              ),
            ),
          ),
        fd = (t, el) => h('div.field', {}, h('label', {}, t), el);
      const nameF = fd('ชื่อเล่นของคุณ', name),
        rest = h('div');
      body.append(nameF, rest);
      const draw = () => {
        rest.innerHTML = '';
        rest.append(
          fd('สีผิว', sw('skin', SKINS)),
          fd('ทรงผม', seg('style', STYLES)),
          fd('สีผม', sw('hair', HAIRS)),
          fd('เสื้อม่อฮ่อม', sw('shirt', SHIRTS)),
          fd('บนหัว', seg('hat', HATS)),
        );
      };
      draw();
      name.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.isComposing) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          ok.focus({ focusVisible: true });
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          rest.querySelector('button')?.focus({ focusVisible: true });
        }
      });
      P.open(
        sheet(
          first ? 'บัตรชาวเกาะ' : 'แต่งตัว',
          '#b99ff2',
          '#fff',
          h(
            'div',
            { style: { display: 'contents' } },
            body,
            h('div', { style: { display: 'flex', justifyContent: 'center', marginTop: '1rem' } }, ok),
          ),
          { noX: true },
        ),
        { cls: 'side', dismiss: false, back: first ? null : () => ok.click() },
      );
    });

  // ---------- ข่าวเช้า ----------
  P.news = (lines) => {
    const d = dateText();
    return P.open(
      h(
        'div.sheet.news',
        { style: { '--h': 'var(--yellow)', '--hk': '#7a5312' } },
        h('h2', {}, 'ข่าวเช้าเกาะพักใจ'),
        h('div.d', {}, `วันที่ ${S.day}`),
        h('p', { style: { color: 'var(--ink2)', fontWeight: 400 } }, `${d.dow} ${d.text}`),
        lines.map(([ic, t]) => h('div.ln', { html: `${ic.startsWith('<') ? ic : `<img src="${icon[ic]}" alt="">`}<span>${t}</span>` })),
        h(
          'button.btn',
          {
            type: 'button',
            onclick: () => {
              P.close(true);
              sfx('ok');
            },
          },
          'เริ่มวันใหม่!',
        ),
      ),
      { dismiss: false, back: () => P.close(true) },
    );
  };
  P.photoShow = (url) =>
    P.open(
      h(
        'div',
        { style: { display: 'grid', justifyItems: 'center', gap: '1.4rem' } },
        h('div.photo', {}, h('img', { src: url, alt: 'รูปถ่าย' }), h('p', {}, `${S.name} @ เกาะพักใจ  วันที่ ${S.day}`)),
        h(
          'div',
          { style: { display: 'flex', gap: '1rem' } },
          h('a.btn', { href: url, download: `veggie-island-${S.day}.png`, class: 'pe', style: { textDecoration: 'none' } }, 'บันทึกรูป'),
          h('button.btn.gh', { type: 'button', onclick: () => P.close() }, 'ปิด'),
        ),
      ),
    );
  return P;
}
