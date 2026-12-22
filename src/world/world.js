// ประกอบเกาะทั้งเกาะเข้าด้วยกัน
import * as THREE from 'three';
import { matCrop, matDouble, matGrass, matSolid, matTree, checkTexture } from '../core/materials.js';
import { lampU } from '../core/shader.js';
import { TAU, rng, vnoise } from '../core/util.js';
import { CLIFF_H, POS, SEA_Y, addBox, addCircle, cliffZ, grassEdge, groundH, path, river, shore } from './layout.js';
import { buildGround, buildSky, buildWater } from './ground.js';
import { withDetail } from '../core/geo.js';
import * as M from './props.js';

export function buildWorld(scene, produce) {
  const G = buildGround(scene),
    water = buildWater(scene, G),
    sky = buildSky(scene);
  const W = { ground: G, water, sky, trees: [], lamps: [], spin: null, clouds: [], boat: null };
  const add = (o, x, z, { y = 0, r = 0, s = 1 } = {}) => {
    o.position.set(x, y, z);
    o.rotation.y = r;
    o.scale.setScalar(s);
    scene.add(o);
    return o;
  };
  W.checkMat = new THREE.MeshLambertMaterial({ map: checkTexture('#e2564a', '#fff6e2', '#3d5f9c', 6, 1), side: THREE.DoubleSide });
  const picnicMat = new THREE.MeshLambertMaterial({ map: checkTexture('#58b8a8', '#fffaf0', '#f2b84a', 0.9, 0.9), side: THREE.DoubleSide });

  // บ้าน
  W.house = add(M.house(), POS.house.x, POS.house.z);
  addBox(POS.house.x, POS.house.z + 0.35, 2.15, 2.0);
  addBox(POS.house.x, POS.house.z + 2.35, 0.6, 0.35);
  add(M.ongJar(), POS.house.x + 2.75, POS.house.z + 1.1);
  addCircle(POS.house.x + 2.75, POS.house.z + 1.1, 0.45);
  add(M.ongJar(), POS.house.x + 3.25, POS.house.z + 0.35, { s: 0.8, r: 2 });
  addCircle(POS.house.x + 3.25, POS.house.z + 0.35, 0.36);
  add(M.mailbox(), POS.house.x + 1.95, POS.house.z + 3.35, { r: 0.25 });
  addCircle(POS.house.x + 1.95, POS.house.z + 3.35, 0.2);
  // ร้าน
  W.stall = add(M.stall(produce), POS.stall.x, POS.stall.z);
  addBox(POS.stall.x, POS.stall.z + 0.55, 2.2, 0.55);
  addBox(POS.stall.x, POS.stall.z - 0.95, 2.2, 0.35);
  addCircle(POS.stall.x - 2.8, POS.stall.z + 0.3, 0.45);
  addBox(POS.stall.x + 2.05, POS.stall.z, 0.12, 0.9);
  addBox(POS.stall.x - 2.05, POS.stall.z, 0.12, 0.9);
  // กังหันลมบนเนิน
  const wm = add(M.windmill(), POS.windmill.x, POS.windmill.z, { y: CLIFF_H, s: 1.12 });
  W.spin = wm.userData.blades;
  // สะพาน ท่าเรือ เรือ
  add(M.bridge(), POS.bridge.x, POS.bridge.z);
  add(M.pier(), POS.pier.x, POS.pier.z);
  W.boat = add(M.longtail(), POS.pier.x + 1.95, POS.pier.z + 3.4, { y: SEA_Y + 0.02, r: -0.12, s: 1.1 });
  // แมวส้ม
  add(M.picnic(picnicMat), POS.cat.x + 1.2, POS.cat.z - 0.9, { r: -0.12 });
  addCircle(POS.cat.x + 0.45, POS.cat.z - 1.4, 0.15);
  addCircle(POS.cat.x + 1.9, POS.cat.z - 0.6, 0.35);
  // ของชิ้นเล็ก
  add(M.bench(), 4.6, 8.0, { r: Math.PI + 0.12 });
  addBox(4.6, 8.0, 0.75, 0.3);
  add(M.signpost(), -4.2, 7.15, { r: 0.1 });
  addCircle(-4.2, 7.15, 0.16);
  add(M.stump(), -12.4, 3.6, { s: 0.9 });
  addCircle(-12.4, 3.6, 0.34);
  W.scarecrow = add(M.scarecrow(W.checkMat), 0.9, -2.95, { r: 0.12, s: 1.08 });
  addCircle(0.9, -2.95, 0.2);
  for (const [x, z, s, r] of [
    [10.6, -5.9, 1, 0.3],
    [11.6, 3.9, 0.7, 2],
    [-19.4, 0.6, 1.1, 1],
    [-11.0, 8.0, 0.65, 4],
    [16.2, 6.4, 0.8, 5],
    [1.6, 10.2, 0.8, 1.4],
    [-2.2, -8.0, 0.8, 2.2],
    [20.2, 6.9, 1, 0.8],
  ]) {
    add(M.rock(s * 10 + x, s), x, z, { r, y: groundH(x, z) });
    addCircle(x, z, 0.46 * s);
  }
  for (const [x, z, r] of [
    [-6.25, -2.75, 0],
    [5.95, 6.9, 2.6],
    [9.6, 2.0, 0.6],
    [15.6, 2.35, 2.4],
    [-8.1, 9.6, 0.3],
    [4.2, -2.75, 3.1],
  ]) {
    W.lamps.push(add(M.lamp(), x, z, { r }));
    addCircle(x, z, 0.18);
  }

  // ตำแหน่งแสงโคม: เสาไฟ + โคมร้าน + ชานบ้าน
  const lights = W.lamps.map((l) => [l.position.x + 0.36 * Math.cos(l.rotation.y), 1.75, l.position.z - 0.36 * Math.sin(l.rotation.y), 3.9]);
  lights.push(
    [POS.stall.x - 1.95, 1.8, POS.stall.z + 1.15, 3.3],
    [POS.stall.x + 1.95, 1.8, POS.stall.z + 1.15, 3.3],
    [POS.house.x, 1.6, POS.house.z + 2.2, 4.0],
    [POS.cat.x + 0.4, 1.3, POS.cat.z + 0.2, 3.2],
  );
  lights.slice(0, 10).forEach((v, i) => lampU.set(v, i * 4));

  // ต้นไม้
  const mkTrees = () => [M.treeGeo(11), M.treeGeo(23, { tone: 1 }), M.treeGeo(37, { fruit: ['#f39a1f', '#ffd24a'] }), M.treeGeo(51, { tone: 2 })],
    near = withDetail(0.8, mkTrees),
    far = withDetail(0.5, mkTrees);
  const tree = (x, z, v, s, y = 0, solid = true) => {
    const m = new THREE.Mesh((solid ? near : far)[v], matTree);
    m.castShadow = m.receiveShadow = true;
    add(m, x, z, { y, s, r: (x * 7.3 + z * 3.1) % TAU });
    if (solid) {
      const c = addCircle(x, z, 0.36 * s);
      W.trees.push({ m, x, z, s, fruit: v === 2, c, shake: 0 });
    }
    return m;
  };
  for (const t of [
    [-15.6, -6.0, 0, 1.12],
    [-17.6, -2.6, 1, 1.05],
    [-14.2, -0.6, 2, 1.0],
    [-17.3, 3.0, 0, 1.1],
    [-14.3, 6.3, 3, 0.92],
    [-3.6, -6.9, 2, 1.05],
    [2.4, -7.1, 1, 1.0],
    [10.9, -2.6, 3, 0.95],
    [10.3, 5.2, 2, 1.0],
    [17.0, -5.4, 0, 1.1],
    [20.0, -2.6, 1, 1.0],
    [18.4, 4.6, 2, 0.95],
    [-20.2, -4.8, 3, 0.95],
    [-12.6, -8.0, 1, 0.95],
  ])
    tree(...t);
  const R = rng(404);
  for (let i = 0, n = 0; i < 80 && n < 21; i++) {
    const x = R.range(-18.5, 18.8),
      z = cliffZ(x) - R.range(1.3, 5.2);
    if (z < -15.3 || Math.hypot(x - POS.windmill.x, z - POS.windmill.z) < 2.6 || Math.abs(x - 13.6) < 2.2) continue;
    if (W._t?.some(([a, b]) => Math.hypot(a - x, b - z) < 2.0)) continue;
    (W._t ??= []).push([x, z]);
    tree(x, z, R.int(0, 3), R.range(0.85, 1.2), CLIFF_H, false);
    n++;
  }
  const palms = [M.palmGeo(3), M.palmGeo(9)];
  for (const [x, z, v, s, r] of [
    [-17.6, 8.6, 0, 1.05, 2.6],
    [-13.6, 10.9, 1, 1, 0.4],
    [-4.8, 12.1, 0, 0.95, 5.6],
    [8.6, 11.7, 1, 1.05, 1.2],
    [12.0, 10.2, 0, 0.9, 3.6],
    [19.9, 9.0, 1, 1, 0.3],
    [-20.7, 2.8, 0, 0.95, 3.4],
    [21.0, 1.2, 1, 0.9, 0.2],
  ]) {
    const m = new THREE.Mesh(palms[v], matTree);
    m.castShadow = m.receiveShadow = true;
    add(m, x, z, { y: groundH(x, z), s, r });
    addCircle(x, z, 0.26 * s);
  }
  const mkBush = () => [M.bushGeo(3), M.bushGeo(8, '#ff9db5'), M.bushGeo(14, '#fff4d8'), M.bushGeo(21, '#c3a4ff')],
    bushN = withDetail(0.75, mkBush),
    bushF = withDetail(0.5, mkBush);
  const bush = (x, z, v, s = 1, y = 0) => {
    const m = new THREE.Mesh((y < 1 ? bushN : bushF)[v], matDouble);
    m.castShadow = m.receiveShadow = true;
    add(m, x, z, { s, y, r: (x + z) % 3 });
    if (y < 1) addCircle(x, z, 0.42 * s);
  };
  for (const b of [
    [-12.4, -5.7, 1],
    [-12.7, -4.6, 2, 0.85],
    [-6.0, -6.9, 1, 0.9],
    [4.4, -6.5, 3],
    [10.35, -7.3, 2, 0.9],
    [-11.0, 6.3, 3, 0.95],
    [-15.9, 0.9, 1, 0.9],
    [8.6, 7.2, 1, 0.9],
    [2.2, 8.4, 2, 0.85],
    [19.6, -5.6, 1],
    [16.0, -2.9, 3, 0.8],
    [20.3, 1.5, 2, 0.9],
  ])
    bush(...b);
  for (let x = -17; x < 18.5; x += R.range(2.4, 4))
    if (Math.abs(x - 13.6) > 2 && Math.abs(x - POS.windmill.x) > 1.8)
      bush(x, cliffZ(x) - R.range(0.75, 1.1), R.int(0, 3), R.range(0.6, 0.85), CLIFF_H);

  // หญ้ากระจุก + ดอกไม้ (instanced)
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    v = new THREE.Vector3(),
    sc = new THREE.Vector3();
  const inst = (geo, mat, list, cast = false) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, y, z, s, r], i) => im.setMatrixAt(i, m4.compose(v.set(x, y, z), q.setFromAxisAngle(up, r), sc.setScalar(s))));
    im.castShadow = cast;
    im.receiveShadow = true;
    im.frustumCulled = false;
    scene.add(im);
    return im;
  };
  const free = (x, z, pad = 0.25) =>
    grassEdge(x, z) < -0.35 &&
    path(x, z) > pad &&
    river(x, z) > 0.45 &&
    z > cliffZ(x) + 0.5 &&
    !(Math.abs(x) < 6.2 && z > -2.6 && z < 5.5) &&
    !(Math.abs(x - POS.house.x) < 2.4 && Math.abs(z - POS.house.z) < 2.6) &&
    !(Math.abs(x - POS.stall.x) < 2.6 && Math.abs(z - POS.stall.z) < 1.8) &&
    !(Math.abs(x - POS.cat.x - 1.1) < 1.6 && Math.abs(z - POS.cat.z + 0.8) < 1.3);
  const tufts = [];
  for (let i = 0; i < 2600 && tufts.length < 620; i++) {
    const x = R.range(-22, 22),
      z = R.range(-9, 13);
    if (free(x, z) && vnoise(x * 0.35, z * 0.35 + 7) > -0.35) tufts.push([x, 0, z, R.range(0.6, 1.15), R() * TAU]);
  }
  for (let i = 0; i < 260; i++) {
    const x = R.range(-19, 19),
      z = cliffZ(x) - R.range(0.4, 5.4);
    if (z > -15.6 && Math.abs(x - 13.6) > 1.5) tufts.push([x, CLIFF_H, z, R.range(0.6, 1.1), R() * TAU]);
  }
  inst(M.tuftGeo(), matGrass, tufts);
  const kinds = ['tulip', 'daisy', 'marigold', 'cosmos', 'blue'],
    beds = [
      [-6.2, -4.7, 'marigold', 8, 0.7],
      [-12.0, -2.7, 'tulip', 10, 0.9],
      [-8.6, 1.8, 'daisy', 12, 1.0],
      [-9.4, 5.0, 'cosmos', 11, 1.0],
      [-1.0, -4.4, 'blue', 11, 1.1],
      [3.0, -4.7, 'tulip', 9, 0.8],
      [9.2, 4.0, 'marigold', 11, 0.9],
      [1.2, 7.6, 'cosmos', 9, 0.8],
      [7.8, 8.4, 'daisy', 9, 0.8],
      [16.2, -1.5, 'blue', 9, 0.8],
      [18.9, 3.2, 'tulip', 9, 0.8],
      [-15.6, 4.6, 'marigold', 8, 0.8],
      [10.8, -4.4, 'daisy', 8, 0.7],
      [-11.6, 0.4, 'cosmos', 8, 0.7],
      [-2.6, 7.7, 'marigold', 8, 0.6],
    ];
  W.flowerSpots = beds.map(([x, z]) => [x, z]);
  for (const kind of kinds) {
    const L = [];
    for (const [bx, bz, k, n, rad] of beds)
      if (k === kind)
        for (let i = 0; i < n * 2 && L.filter((e) => Math.hypot(e[0] - bx, e[2] - bz) < rad * 1.5).length < n; i++) {
          const a = i * 2.4,
            r = Math.sqrt((i + 0.4) / n) * rad,
            x = bx + Math.cos(a) * r,
            z = bz + Math.sin(a) * r * 0.8;
          if (free(x, z, 0.1)) L.push([x, 0, z, R.range(0.85, 1.2), R() * TAU]);
        }
    inst(
      withDetail(0.8, () => M.flowerGeo(kind)),
      matGrass,
      L,
      true,
    );
  }
  // เปลือกหอยบนหาด
  for (const kd of [0, 1]) {
    const L = [];
    for (let i = 0; i < 400 && L.length < 14; i++) {
      const x = R.range(-20, 20),
        z = R.range(6, 15);
      if (grassEdge(x, z) > 0.8 && shore(x, z) < -0.9 && river(x, z) > 0.6 && Math.abs(x - POS.pier.x) > 1.3)
        L.push([x, groundH(x, z), z, R.range(0.7, 1.15), R() * TAU]);
    }
    inst(M.shellGeo(kd), matSolid, L, true);
  }
  // เมฆ
  const cm = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#8fb4cc', emissiveIntensity: 0.32, transparent: true, opacity: 0.96 });
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(
      withDetail(0.7, () => M.cloudGeo(60 + i)),
      cm,
    );
    m.frustumCulled = false;
    m.userData = { x: -46 + i * 15 + R.range(-3, 3), y: R.range(13, 21), z: R.range(-50, -36), v: R.range(0.25, 0.5) };
    m.scale.setScalar(R.range(1.1, 1.9));
    scene.add(m);
    W.clouds.push(m);
  }
  W.cloudMat = cm;
  return W;
}
