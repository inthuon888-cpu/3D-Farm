// แสงตามเวลา 24 ชม. + เมฆฝน
import * as THREE from 'three';
import { curveU, globalU } from '../core/shader.js';
import { matGlow } from '../core/materials.js';
import { clamp, damp, lerp } from '../core/util.js';

const K = [
  // ชม., แสงหลัก, แรง, ฟ้าโอบ, พื้นสะท้อน, แรง, ฟ้าบน, ฟ้าล่าง, มืด, น้ำตื้น, น้ำกลาง, น้ำลึก
  [0.0, '#a6baff', 1.05, '#7d96ec', '#4a5a90', 1.35, '#101c4c', '#3a5596', 1, '#3f86a8', '#2b5f94', '#1c3f78'],
  [4.8, '#a6baff', 1.05, '#7d96ec', '#4a5a90', 1.35, '#142156', '#4a609f', 1, '#3f86a8', '#2b5f94', '#1c3f78'],
  [6.0, '#ffc09a', 1.7, '#ffd9d6', '#a3968e', 1.35, '#86aee6', '#ffd2bd', 0.35, '#a5dfd8', '#74bfd2', '#5a96c8'],
  [7.6, '#fff0d2', 2.55, '#dff3ff', '#b9c795', 1.55, '#55b6ef', '#dcf5fb', 0, '#93e8dc', '#4fcbd4', '#319fce'],
  [15.8, '#fff3dc', 2.65, '#dbf1ff', '#b9c795', 1.55, '#4fb3ee', '#d6f3fb', 0, '#8fe6da', '#4cc9d2', '#2f9fce'],
  [17.4, '#ffd295', 2.5, '#ffeed6', '#c4ab84', 1.5, '#72aee0', '#ffe3ae', 0.1, '#b5e3c6', '#6cc4c4', '#4595c0'],
  [18.5, '#ffae80', 2.25, '#f4cde0', '#a98fa2', 1.7, '#7674c4', '#ffb48c', 0.5, '#d3b9d6', '#918fce', '#5f6cb8'],
  [19.6, '#a9adf7', 1.15, '#959ae6', '#5a5f94', 1.4, '#26357a', '#8a76b4', 0.95, '#5c86b4', '#40669e', '#2a4a86'],
  [21.0, '#a6baff', 1.05, '#7d96ec', '#4a5a90', 1.35, '#101c4c', '#3a5596', 1, '#3f86a8', '#2b5f94', '#1c3f78'],
  [24.0, '#a6baff', 1.05, '#7d96ec', '#4a5a90', 1.35, '#101c4c', '#3a5596', 1, '#3f86a8', '#2b5f94', '#1c3f78'],
].map((r) => r.map((v) => (typeof v === 'string' ? new THREE.Color(v) : v)));

export class Daylight {
  constructor(scene, sky, water, ground, shadowSize = 2048) {
    this.scene = scene;
    this.sky = sky;
    this.water = water;
    this.ground = ground;
    this.sun = new THREE.DirectionalLight('#fff', 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    const c = this.sun.shadow.camera;
    c.left = -17;
    c.right = 17;
    c.top = 15;
    c.bottom = -15;
    c.near = 1;
    c.far = 70;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.06;
    this.sun.shadow.radius = 2.2;
    this.hemi = new THREE.HemisphereLight('#fff', '#bbb', 1.5);
    scene.add(this.sun, this.sun.target, this.hemi);
    this.rain = 0;
    this.rainT = 0;
    this.c = { a: new THREE.Color(), grey: new THREE.Color('#9db3c0'), grey2: new THREE.Color('#c3d2d8') };
    this.dir = new THREE.Vector3();
  }
  update(hour, focus, dt) {
    let i = 0;
    while (i < K.length - 2 && hour >= K[i + 1][0]) i++;
    const A = K[i],
      B = K[i + 1],
      t = clamp((hour - A[0]) / (B[0] - A[0])),
      mix = (o, k) => o.copy(A[k]).lerp(B[k], t),
      num = (k) => lerp(A[k], B[k], t);
    this.rain = damp(this.rain, this.rainT, 0.7, dt);
    const night = num(8),
      r = this.rain,
      dim = 1 - night;
    mix(this.sun.color, 1);
    this.sun.intensity = num(2) * (1 - r * 0.5);
    mix(this.hemi.color, 3);
    mix(this.hemi.groundColor, 4);
    this.hemi.intensity = num(5) * (1 + r * 0.08);
    this.sun.color.lerp(this.c.grey2, r * 0.6 * dim);
    this.hemi.color.lerp(this.c.grey2, r * 0.6 * dim);
    mix(this.sky.uTop.value, 6).lerp(this.c.a.copy(this.c.grey).multiplyScalar(lerp(1, 0.2, night)), r * 0.8);
    mix(this.sky.uBot.value, 7).lerp(this.c.a.copy(this.c.grey2).multiplyScalar(lerp(1, 0.25, night)), r * 0.8);
    this.sky.uStar.value = clamp((night - 0.6) / 0.4) * (1 - r);
    const w = this.water.uniforms;
    mix(w.uShallow.value, 9);
    mix(w.uMid.value, 10);
    mix(w.uDeep.value, 11);
    if (r > 0.01) {
      this.c.a.copy(this.c.grey).multiplyScalar(lerp(0.8, 0.25, night));
      w.uMid.value.lerp(this.c.a, r * 0.35);
      w.uDeep.value.lerp(this.c.a, r * 0.4);
    }
    w.uFoam.value.setScalar(lerp(1, 0.55, night));
    w.uLight.value.setRGB(lerp(1, 0.55, night), lerp(1, 0.68, night), lerp(1, 0.95, night));
    this.ground.shared.uRain.value = r;
    globalU[3] = night;
    globalU[1] = lerp(0.34, 0.3, night);
    // โคมไฟ/หน้าต่าง: กลางวันหม่น กลางคืนสว่าง
    matGlow.color.setRGB(lerp(0.72, 1.6, night), lerp(0.8, 1.32, night), lerp(0.84, 0.92, night));
    // ทิศดวงอาทิตย์/ดวงจันทร์
    const day = clamp((hour - 5.5) / 13.6),
      u = night > 0.92 ? 0.35 : day;
    this.dir.set(lerp(0.85, -0.85, u), 1.22 - Math.abs(u - 0.5) * 0.7, 0.55).normalize();
    const S = 34 / this.sun.shadow.mapSize.x,
      fx = Math.round(focus.x / S) * S,
      fz = Math.round((focus.z - 2.5) / S) * S;
    this.sun.target.position.set(fx, 0, fz);
    this.sun.position.set(fx, 0, fz).addScaledVector(this.dir, 32);
    this.night = night;
  }
}
