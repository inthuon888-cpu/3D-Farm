// ไอคอนลายเส้น SVG วาดเอง + ไอคอนไอเท็มเรนเดอร์จากโมเดล 3D จริงในเกม
import * as THREE from 'three';
import { curveU, globalU } from '../core/shader.js';
import { matDouble, matGold } from '../core/materials.js';
import { CROP_IDS } from '../data/crops.js';
import { coinGeo, goldGeo, produceGeo, toolGeo } from '../world/crops.js';
import { Kit, ball, deformSmooth, leaf, aim, tube } from '../core/geo.js';

const svg = (vb, body, cls = '') =>
  `<svg class="${cls}" viewBox="0 0 ${vb}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const I = '#725c48';
export const ico = {
  bag: svg(
    '48 48',
    `<path d="M9 27c-4 1-5 4-5 8s1 6 5 6M39 27c4 1 5 4 5 8s-1 6-5 6" fill="#c8752f"/><path d="M18 12c0-5 2-8 6-8s6 3 6 8" stroke="#a9622a" stroke-width="3.400"/><path d="M9 24C9 14 15 9 24 9s15 5 15 15v13c0 5-3 7-7 7H16c-4 0-7-2-7-7z" fill="#f2a04f"/><path d="M9 22C9 13 15 9 24 9s15 4 15 13c0 5-7 7-15 7S9 27 9 22z" fill="#ffbf78"/><rect x="14" y="31.500" width="20" height="9.500" rx="4.200" fill="#ffd9a3"/><path d="M21.500 23.500h5v8.500c0 1.500-1 2.500-2.500 2.500s-2.500-1-2.500-2.500z" fill="#c8752f"/><path d="M14 35.500h20" stroke="#e79a4d" stroke-width="1.800"/>`,
  ),
  phone: svg(
    '48 48',
    `<rect x="12" y="4" width="24" height="40" rx="7" fill="#43bfae"/><rect x="15" y="9" width="18" height="27" rx="3" fill="#fffbe9"/><g><rect x="17.500" y="12" width="5.600" height="5.600" rx="1.800" fill="#ffb457"/><rect x="25" y="12" width="5.600" height="5.600" rx="1.800" fill="#ff8fa3"/><rect x="17.500" y="19.500" width="5.600" height="5.600" rx="1.800" fill="#7cc8ef"/><rect x="25" y="19.500" width="5.600" height="5.600" rx="1.800" fill="#8bd06f"/><rect x="17.500" y="27" width="13" height="5.600" rx="1.800" fill="#c5aef5"/></g><circle cx="24" cy="40" r="1.900" fill="#fffbe9"/>`,
  ),
  sun: svg(
    '48 48',
    `<circle cx="24" cy="24" r="9.500" fill="#ffb52e"/><g stroke="#ffb52e" stroke-width="4"><path d="M24 5v4M24 39v4M5 24h4M39 24h4M10.600 10.600l2.800 2.800M34.600 34.600l2.800 2.800M10.600 37.400l2.800-2.800M34.600 13.400l2.800-2.800"/></g>`,
  ),
  moon: svg(
    '48 48',
    `<path d="M31 8a17 17 0 1 0 9 24A15 15 0 0 1 31 8z" fill="#f4c04a"/><path d="M36 11l1.200 3 3 1.200-3 1.200-1.200 3-1.200-3-3-1.200 3-1.200z" fill="#ffdf8a"/>`,
  ),
  dusk: svg(
    '48 48',
    `<path d="M10 31a14 14 0 0 1 28 0z" fill="#ff9454"/><path d="M5 31h38M11 38h26" stroke="#e8705a" stroke-width="3.600"/><path d="M24 9v4M9 16l3 3M39 16l-3 3" stroke="#ff9454" stroke-width="3.600"/>`,
  ),
  rain: svg(
    '48 48',
    `<path d="M14 29a8 8 0 0 1 0-16 11 11 0 0 1 21-1 8.600 8.600 0 0 1 0 17z" fill="#9fc3d6"/><g stroke="#5aaee0" stroke-width="3.800"><path d="M16 34l-2 6M25 34l-2 6M34 34l-2 6"/></g>`,
  ),
  hand: svg(
    '48 48',
    `<path d="M4 20c0-3 2-5 5-5h9c-1-4-1-9 3-9 3 0 3 4 5 7 2 2 4 3 6 5l10 1.500c2.600.5 4 2.600 3.600 5-.4 2.300-2.400 3.500-4.800 3.200L33 27c1.500 1.500 1.200 4-.4 5 .9 1.900.2 4-1.600 4.800.3 2.200-1.400 3.900-3.600 3.900H17c-7 0-13-5-13-12z" fill="#fffdf6" stroke="${I}" stroke-width="2.600" transform="rotate(4 24 24)"/>`,
  ),
  bed: svg(
    '48 48',
    `<path d="M6 12v28M42 26v14" stroke="#a9622a" stroke-width="4.600"/><path d="M6 25h30c4 0 6 2 6 6v4H6z" fill="#5fb4ea"/><path d="M6 25h14v10H6z" fill="#8fd0f5"/><rect x="9" y="17" width="14" height="9" rx="4" fill="#fffdf4" stroke="#c9b792" stroke-width="1.600"/><path d="M31 7h7l-7 8h7M41 15h4l-4 5h4" stroke="#725c48" stroke-width="2.400"/>`,
  ),
  close: svg('24 24', `<path d="M6.500 6.500l11 11M17.500 6.500l-11 11" stroke="currentColor" stroke-width="3.600"/>`),
  back: svg('24 24', `<path d="M14.500 5.500L8 12l6.500 6.500" stroke="currentColor" stroke-width="3.600"/>`),
  check: svg('24 24', `<path d="M5.500 12.500l4.500 4.500 8.500-9.500" stroke="currentColor" stroke-width="3.800"/>`),
  lock: svg(
    '24 24',
    `<rect x="5" y="10.500" width="14" height="10" rx="3.200" fill="currentColor"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" stroke="currentColor" stroke-width="2.600"/>`,
  ),
  star: svg(
    '24 24',
    `<path d="M12 2.800l2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17l-5.600 3.100 1.200-6.300L3 9.400l6.300-.8z" fill="currentColor"/>`,
  ),
  leaf: svg(
    '24 24',
    `<path d="M4 20C3 10 9 4 20 4c1 10-5 16-14 14.500M4 20c3-5 6-8 11-11" fill="currentColor" stroke="none"/><path d="M4.500 20c2.500-5 5.500-8 10-10.500" stroke="#fff" stroke-width="1.600" opacity=".7"/>`,
  ),
  clock: svg(
    '24 24',
    `<circle cx="12" cy="12" r="8.500" stroke="currentColor" stroke-width="2.800"/><path d="M12 7.500V12l3 2" stroke="currentColor" stroke-width="2.600"/>`,
  ),
  dig: svg(
    '48 48',
    `<path d="M31 5l12 12-4 4-4-3-13 13-5-5 13-13-3-4z" fill="#b9845a"/><path d="M20 21l7 7-8 12c-2 3-6 4-9 3-3-1-6-4-5-9l3-5z" fill="#a8bcc8"/><path d="M20 21l7 7-3 4.500-8.500-8.500z" fill="#c9d8e0"/>`,
  ),
};
// ไอคอนแอปในมือถือ
const app = (bg, body) => svg('64 64', `<rect x="2" y="2" width="60" height="60" rx="19" fill="${bg}"/>${body}`);
export const apps = {
  bag: app(
    '#ffc48a',
    `<path d="M15 35c-4 1-5 4-5 7s1 6 5 6M49 35c4 1 5 4 5 7s-1 6-5 6" fill="#d98a45"/><path d="M26 19c0-5 2-8 6-8s6 3 6 8" stroke="#c8752f" stroke-width="3.400"/><path d="M15 31c0-10 7-15 17-15s17 5 17 15v14c0 5-3 7-7 7H22c-4 0-7-2-7-7z" fill="#fff3d6"/><path d="M15 29c0-9 7-13 17-13s17 4 17 13c0 6-8 8-17 8s-17-2-17-8z" fill="#fffdf4"/><rect x="20.500" y="40" width="23" height="9.500" rx="4.200" fill="#ffd9a3"/><path d="M29 32h6v9.500c0 1.800-1.200 3-3 3s-3-1.200-3-3z" fill="#79c665"/>`,
  ),
  book: app(
    '#ffe08a',
    `<path d="M14 18c6-2 12-2 18 2v28c-6-4-12-4-18-2z" fill="#fffdf4"/><path d="M50 18c-6-2-12-2-18 2v28c6-4 12-4 18-2z" fill="#f6ead0"/><path d="M32 20v28" stroke="#d6a53c" stroke-width="2.400"/><path d="M20 38c-1-6 2-9 4-10 3 3 2 8-1 12-1 1-3 0-3-2z" fill="#ff9544"/><path d="M24 28c0-3 1-4 3-5M24 28c1-2 0-4-1-5" stroke="#6cbb58" stroke-width="2.200"/><path d="M37 28h8M37 34h8M37 40h5" stroke="#d8c6a0" stroke-width="2.600"/>`,
  ),
  stamp: app(
    '#ffa7b8',
    `<path d="M22 38l-4 14 8-3 5 6 2-12M42 38l4 14-8-3-5 6-2-12" fill="#ff6f86"/><circle cx="32" cy="28" r="16" fill="#fff8e6"/><circle cx="32" cy="28" r="11.500" fill="#ffd257"/><path d="M32 20l2.500 5.200 5.700.7-4.200 4 1.100 5.700L32 32.700l-5.100 2.900 1.100-5.700-4.200-4 5.700-.7z" fill="#fff8e6"/>`,
  ),
  map: app(
    '#a5dcf3',
    `<path d="M13 20l12-5 14 5 12-5v29l-12 5-14-5-12 5z" fill="#fffbe9"/><path d="M25 15v29M39 20v29" stroke="#cfe6c8" stroke-width="2.400"/><path d="M18 34c5-6 9 3 14-3 4-5 8 2 14-4" stroke="#8ccf74" stroke-width="4"/><path d="M36 14c5 0 8 3.500 8 8 0 5-8 12-8 12s-8-7-8-12c0-4.500 3-8 8-8z" fill="#ff7d6e"/><circle cx="36" cy="22" r="3.200" fill="#fff"/>`,
  ),
  dress: app(
    '#cdb9f6',
    `<path d="M24 15l-12 7 5 10 5-2v19h20V30l5 2 5-10-12-7c-2 5-14 5-16 0z" fill="#fffbe9"/><path d="M24 15c2 5 14 5 16 0" stroke="#a88be6" stroke-width="3"/><path d="M22 40h20v5H22z" fill="#ff8a7a"/><path d="M26 40v5M31 40v5M36 40v5" stroke="#fff" stroke-width="1.800"/>`,
  ),
  camera: app(
    '#8fdccb',
    `<path d="M23 21l3-5h12l3 5h6c3 0 5 2 5 5v17c0 3-2 5-5 5H17c-3 0-5-2-5-5V26c0-3 2-5 5-5z" fill="#fffbe9"/><circle cx="32" cy="34" r="9.500" fill="#4f6b78"/><circle cx="32" cy="34" r="6" fill="#86c5de"/><circle cx="29.500" cy="31.500" r="2" fill="#fff"/><circle cx="46" cy="27" r="2" fill="#ff7d6e"/>`,
  ),
  help: app(
    '#ffb78c',
    `<path d="M32 14c11 0 19 7 19 16s-8 16-19 16c-2 0-4-.2-6-.7L16 50l2.500-8.200C15 39 13 35 13 30c0-9 8-16 19-16z" fill="#fffbe9"/><path d="M27 26c0-3 2-5 5.200-5 3 0 5 2 5 4.500 0 4-5 4-5 7.500" stroke="#f0814a" stroke-width="3.800"/><circle cx="32.200" cy="38.500" r="2.400" fill="#f0814a"/>`,
  ),
  gear: app(
    '#c0ccd4',
    `<path d="M29 13h6l1.300 5 4 1.700 4.500-2.600 4.200 4.200-2.600 4.500L48 30l5 1.300v0 4.400L48 37l-1.700 4 2.600 4.500-4.200 4.200-4.500-2.600-4 1.700L35 54h-6l-1.300-5.200-4-1.700-4.500 2.600-4.200-4.200 2.600-4.500L16 37l-5-1.300v-4.400l5-1.300 1.700-4.200-2.600-4.500 4.200-4.200 4.500 2.600 4-1.700z" fill="#fffbe9"/><circle cx="32" cy="33.500" r="7.500" fill="#8c9ca8"/>`,
  ),
  home: app(
    '#a8dc8f',
    `<path d="M12 32L32 15l20 17" stroke="#e8684f" stroke-width="5.400"/><path d="M18 31v15c0 2 1 3 3 3h22c2 0 3-1 3-3V31L32 19z" fill="#fffbe9"/><path d="M28 49V39a4 4 0 0 1 8 0v10z" fill="#4db3a2"/>`,
  ),
};

// ---------- ไอคอนจากโมเดล ----------
export const icon = {};
function mangoGeo() {
  const k = new Kit();
  k.put(
    deformSmooth(ball(0.4, 0.46, 0.34, 24, 16), (v) => {
      v.x += v.y * v.y * 0.35 - 0.05;
    }),
    ['#ffb02e', '#ffd24a', '#ff9d3f'],
  );
  k.put(
    tube(
      [
        [0.06, 0.42, 0],
        [0.08, 0.56, 0],
      ],
      [0.03, 0.024],
      { rad: 6, seg: 3 },
    ),
    '#7a5a36',
  );
  k.put(leaf(0.46, 0.2, { curl: 0.6, seg: 6 }), ['#3f9a47', '#86d062'], { p: [0.08, 0.5, 0], r: aim(1.9, 0.5) });
  return k.geo();
}
export const geos = {};
const CAT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" stroke-linecap="round" stroke-linejoin="round"><path d="M12 28C9 17 10 8 13 7c3-1 9 4 13 8zM52 28c3-11 2-20-1-21-3-1-9 4-13 8z" fill="#ef8628"/><path d="M15.500 21c-.8-6-.4-9 .8-9.500 1.200-.4 4 2 6 4zM48.500 21c.8-6 .4-9-.8-9.500-1.200-.4-4 2-6 4z" fill="#ffc9a3"/><ellipse cx="32" cy="35" rx="23" ry="20" fill="#f99a3c"/><path d="M32 17v7.500M24.500 18.500l1.500 6M39.500 18.500l-1.500 6" stroke="#d8701c" stroke-width="3.400"/><path d="M32 37c-9 0-15 4.500-14 10 3 5 8 8 14 8s11-3 14-8c1-5.500-5-10-14-10z" fill="#fff8ea"/><ellipse cx="21.500" cy="34" rx="2.900" ry="4.100" fill="#3a2a22"/><ellipse cx="42.500" cy="34" rx="2.900" ry="4.100" fill="#3a2a22"/><circle cx="22.500" cy="32.300" r="1.100" fill="#fff"/><circle cx="43.500" cy="32.300" r="1.100" fill="#fff"/><path d="M30 40.800h4l-2 2.200z" fill="#f2788f" stroke="#f2788f" stroke-width="1.600"/><path d="M32 43.500V46c-1.500 2-4 2-5 .4M32 46c1.500 2 4 2 5 .4" fill="none" stroke="#8a5a3c" stroke-width="2"/><circle cx="14.500" cy="41" r="3" fill="#ff7a55" opacity=".5"/><circle cx="49.500" cy="41" r="3" fill="#ff7a55" opacity=".5"/></svg>`;
export function buildIcons(size = 168) {
  icon.cat = 'data:image/svg+xml,' + encodeURIComponent(CAT);
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(size, size, false);
  const sc = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(22, 1, 0.1, 50),
    k0 = curveU[1],
    w0 = globalU[2];
  curveU[1] = 0;
  globalU[2] = 0;
  const key = new THREE.DirectionalLight('#fff4de', 2.7);
  key.position.set(-2, 4, 4);
  sc.add(key, new THREE.HemisphereLight('#eaf6ff', '#d8c8a0', 1.7));
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), matDouble),
    box = new THREE.Box3(),
    c = new THREE.Vector3(),
    s = new THREE.Vector3();
  sc.add(mesh);
  const shot = (id, geo, { rot = [0.28, -0.45, 0], mat = matDouble, pad = 1.12 } = {}) => {
    mesh.geometry = geo;
    mesh.material = mat;
    mesh.rotation.set(...rot);
    mesh.position.set(0, 0, 0);
    mesh.updateMatrixWorld(true);
    box.setFromObject(mesh, true);
    box.getCenter(c);
    box.getSize(s);
    mesh.position.sub(c);
    const R = Math.max(s.x, s.y) * 0.5 * pad;
    cam.position.set(0, 0, R / Math.tan((11 * Math.PI) / 180) + s.z * 0.4);
    cam.lookAt(0, 0, 0);
    r.render(sc, cam);
    icon[id] = r.domElement.toDataURL('image/png');
  };
  const TILT = {
    carrot: [0.2, 0.3, -0.62],
    radish: [0.25, 0.4, 0.28],
    corn: [0.1, 0.5, -0.5],
    eggplant: [0.15, 0.3, 0.55],
    chili: [0.1, 0, 0.1],
    broccoli: [0.42, 0.3, 0.1],
    pumpkin: [0.42, 0.3, 0],
    cabbage: [0.45, 0.6, 0],
    tomato: [0.42, 0.3, 0.1],
  };
  for (const id of CROP_IDS) {
    geos[id] = produceGeo(id);
    geos[id + '*'] = goldGeo(id);
    shot(id, geos[id], { rot: TILT[id] });
    shot(id + '*', geos[id + '*'], { rot: TILT[id], mat: matGold });
  }
  geos.mango = mangoGeo();
  shot('mango', geos.mango, { rot: [0.2, -0.3, 0.15] });
  shot('coin', coinGeo(), { rot: [0.12, -0.42, 0], pad: 1.06 });
  shot('hoe', toolGeo('hoe'), { rot: [0.35, 0.9, -0.75] });
  shot('can', toolGeo('can'), { rot: [0.32, 0.95, 0] });
  shot('fert', toolGeo('fert'));
  shot('shoes', toolGeo('shoes'), { rot: [0.55, -0.6, 0] });
  shot('sprinkler', toolGeo('sprinkler'), { rot: [0.25, 0.3, 0] });
  curveU[1] = k0;
  globalU[2] = w0;
  r.dispose();
  r.forceContextLoss();
}
/** ซองเมล็ด: วาดซองกระดาษแล้วแปะรูปผัก */
export async function buildSeedPackets(colors) {
  const load = (src) =>
    new Promise((ok) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ok(null);
      i.src = src;
    });
  for (const id of CROP_IDS) {
    const c = document.createElement('canvas');
    c.width = c.height = 168;
    const g = c.getContext('2d'),
      im = await load(icon[id]);
    g.translate(84, 84);
    g.rotate(-0.09);
    g.lineJoin = 'round';
    const body = () => {
      g.beginPath();
      g.moveTo(-46, -58);
      for (let i = 0; i <= 8; i++) g.lineTo(-46 + i * 11.5, -58 - (i % 2 ? 7 : 0));
      g.lineTo(48, 58);
      g.quadraticCurveTo(48, 68, 38, 68);
      g.lineTo(-38, 68);
      g.quadraticCurveTo(-48, 68, -48, 58);
      g.closePath();
    };
    g.fillStyle = 'rgba(90,60,30,.18)';
    g.save();
    g.translate(3, 6);
    body();
    g.fill();
    g.restore();
    body();
    g.fillStyle = '#fff6df';
    g.fill();
    g.save();
    body();
    g.clip();
    g.fillStyle = colors[id];
    g.fillRect(-60, -70, 120, 34);
    g.globalAlpha = 0.28;
    g.fillRect(-60, 44, 120, 40);
    g.globalAlpha = 1;
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.85)';
    g.lineWidth = 3;
    g.setLineDash([6, 6]);
    g.beginPath();
    g.moveTo(-42, -42);
    g.lineTo(42, -42);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(0, 8, 37, 37, 0, 0, 7);
    g.fill();
    if (im) g.drawImage(im, -36, -28, 72, 72);
    icon['seed:' + id] = c.toDataURL('image/png');
  }
}
