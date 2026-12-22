// อนุภาค: ดิน หยดน้ำ ประกาย ใบไม้ ฝน หิ่งห้อย คอนเฟตติ
import * as THREE from 'three';
import { curvePars, curveU, globalU } from '../core/shader.js';
import { TAU, clamp, rand } from '../core/util.js';
import { starShape } from '../core/geo.js';
import { walkH } from './layout.js';

const MAX = 260,
  m4 = new THREE.Matrix4(),
  q = new THREE.Quaternion(),
  v = new THREE.Vector3(),
  s3 = new THREE.Vector3(),
  e = new THREE.Euler(),
  col = new THREE.Color();
class Pool {
  constructor(scene, geo, mat, max = MAX) {
    this.m = new THREE.InstancedMesh(geo, mat, max);
    this.m.frustumCulled = false;
    this.m.count = 0;
    this.max = max;
    this.p = [];
    for (let i = 0; i < max; i++) this.m.setColorAt(i, col.set('#fff'));
    scene.add(this.m);
  }
  add(o) {
    if (this.p.length >= this.max) this.p.shift();
    this.p.push({
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      g: 9,
      life: 1,
      t: 0,
      s: 0.1,
      c: '#fff',
      spin: 0,
      rot: rand(0, TAU),
      drag: 0,
      floor: true,
      flat: 0,
      ...o,
      col: new THREE.Color(o.c || '#fff'),
    });
  }
  update(dt, cam) {
    let n = 0;
    const keep = [];
    for (const p of this.p) {
      p.t += dt;
      if (p.t >= p.life) continue;
      keep.push(p);
      if (p.t < 0) continue;
      p.vy -= p.g * dt;
      const d = Math.exp(-p.drag * dt);
      p.vx *= d;
      p.vz *= d;
      if (p.drag) p.vy *= Math.exp(-p.drag * 0.6 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.floor) {
        const h = walkH(p.x, p.z) + p.s * 0.4;
        if (p.y < h) {
          p.y = h;
          p.vy *= -0.32;
          p.vx *= 0.6;
          p.vz *= 0.6;
        }
      }
      const u = p.t / p.life,
        k = p.pop ? Math.sin(clamp(u) * Math.PI) : u < 0.12 ? u / 0.12 : 1 - Math.pow((u - 0.12) / 0.88, 2.4);
      p.rot += p.spin * dt;
      if (cam) q.copy(cam.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(v.set(0, 0, 1), p.rot));
      else q.setFromEuler(e.set(p.rot, p.rot * 1.3, p.rot * 0.7));
      const s = Math.max(p.s * k, 0.0001);
      s3.set(s, p.flat ? s * p.flat : s, s);
      this.m.setMatrixAt(n, m4.compose(v.set(p.x, p.y, p.z), q, s3));
      this.m.setColorAt(n++, p.col);
    }
    this.p = keep;
    this.m.count = n;
    this.m.instanceMatrix.needsUpdate = true;
    if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true;
  }
}
export class Fx {
  constructor(scene) {
    this.scene = scene;
    this.blob = new Pool(scene, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial());
    this.blob.m.castShadow = true;
    const sg = new THREE.ShapeGeometry(starShape(4, 1, 0.3), 1);
    this.star = new Pool(scene, sg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }), 200);
    this.star.m.renderOrder = 8;
    this.conf = new Pool(scene, new THREE.PlaneGeometry(1, 0.62), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: '#444' }), 160);
    // ฝน
    const N = 420,
      g = new THREE.InstancedBufferGeometry(),
      b = new THREE.PlaneGeometry(0.028, 0.75);
    g.index = b.index;
    g.setAttribute('position', b.attributes.position);
    const o = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) o.set([rand(-15, 15), rand(0, 12), rand(-13, 9), rand(0.8, 1.25)], i * 4);
    g.setAttribute('ofs', new THREE.InstancedBufferAttribute(o, 4));
    g.instanceCount = N;
    this.rainMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uCurve: { value: curveU }, uGlobal: { value: globalU }, uC: { value: new THREE.Vector2() }, uA: { value: 0 } },
      vertexShader:
        `${curvePars} attribute vec4 ofs; uniform vec2 uC; varying float vA; void main(){ float y = mod( ofs.y - uGlobal.x * 15.0 * ofs.w, 12.0 ); vec2 xz = mod( ofs.xz - uC + 15.0, 30.0 ) - 15.0 + uC; vec3 p = vec3( xz.x + position.x + ( y + position.y ) * 0.1, y + position.y, xz.y ); vA = ( 0.35 + 0.4 * uv0( position.y ) ) * smoothstep( 6.0, 12.0, distance( p, cameraPosition ) ); gl_Position = projectionMatrix * viewMatrix * vec4( curveWorld( p ), 1.0 ); }`.replace(
          'void main',
          'float uv0( float a ){ return clamp( a / 0.75 + 0.5, 0.0, 1.0 ); } void main',
        ),
      fragmentShader: 'uniform float uA; varying float vA; void main(){ gl_FragColor = vec4( 0.86, 0.94, 1.0, vA * uA ); }',
    });
    this.rain = new THREE.Mesh(g, this.rainMat);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.rain.renderOrder = 9;
    scene.add(this.rain);
    // หิ่งห้อย
    const F = 46,
      fg = new THREE.BufferGeometry(),
      fp = new Float32Array(F * 3),
      fs = new Float32Array(F),
      spots = [
        [12.2, -4],
        [15, 3.6],
        [-12, -2],
        [-8.8, 5],
        [17.6, -3],
        [11.6, 6.4],
        [-15, 4.6],
        [0, 8.4],
      ];
    for (let i = 0; i < F; i++) {
      const [x, z] = spots[i % spots.length];
      fp.set([x + rand(-2.4, 2.4), rand(0.4, 1.9), z + rand(-1.8, 1.8)], i * 3);
      fs[i] = rand(0, 90);
    }
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    fg.setAttribute('seed', new THREE.BufferAttribute(fs, 1));
    this.flyMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uCurve: { value: curveU }, uGlobal: { value: globalU }, uPx: { value: 1 } },
      vertexShader: `${curvePars} attribute float seed; uniform float uPx; varying float vA; void main(){ float t = uGlobal.x; vec3 p = position + vec3( sin( t * 0.5 + seed ) * 0.9, sin( t * 0.8 + seed * 2.0 ) * 0.35, cos( t * 0.42 + seed * 1.3 ) * 0.7 ); vA = smoothstep( 0.6, 1.0, uGlobal.w ) * smoothstep( -0.2, 0.9, sin( t * 1.7 + seed * 5.0 ) ); vec4 m = viewMatrix * vec4( curveWorld( p ), 1.0 ); gl_Position = projectionMatrix * m; gl_PointSize = uPx * 150.0 / -m.z; }`,
      fragmentShader:
        'varying float vA; void main(){ float d = length( gl_PointCoord - 0.5 ); float g = pow( max( 0.0, 1.0 - d * 2.0 ), 2.6 ); gl_FragColor = vec4( vec3( 0.95, 1.0, 0.45 ) * ( g + smoothstep( 0.12, 0.05, d ) * 0.9 ), g * vA ); }',
    });
    this.flies = new THREE.Points(fg, this.flyMat);
    this.flies.frustumCulled = false;
    this.flies.renderOrder = 9;
    scene.add(this.flies);
    this.spl = 0;
  }
  dirt(x, z) {
    for (let i = 0; i < 11; i++) {
      const a = rand(0, TAU),
        k = rand(0.5, 1.6);
      this.blob.add({
        x: x + Math.cos(a) * 0.15,
        y: 0.15,
        z: z + Math.sin(a) * 0.15,
        vx: Math.cos(a) * k,
        vy: rand(1.7, 3.4),
        vz: Math.sin(a) * k,
        s: rand(0.04, 0.1),
        c: ['#8a5a38', '#a8733f', '#c39159'][i % 3],
        life: rand(0.5, 0.85),
        g: 11,
        spin: 6,
      });
    }
  }
  water(x, y, z, tx, tz) {
    for (let i = 0; i < 3; i++) {
      const t = rand(0.38, 0.5),
        ex = tx + rand(-0.42, 0.42),
        ez = tz + rand(-0.42, 0.42);
      this.blob.add({
        x,
        y,
        z,
        vx: (ex - x) / t,
        vy: (0.1 - y + 0.5 * 9 * t * t) / t,
        vz: (ez - z) / t,
        s: rand(0.028, 0.052),
        c: ['#8fdcff', '#c4efff', '#6cc7f2'][i],
        life: t + 0.12,
        g: 9,
      });
    }
  }
  sparkle(x, y, z, n = 6, c = null) {
    for (let i = 0; i < n; i++)
      this.star.add({
        x: x + rand(-0.3, 0.3) * (n > 1 ? 1.3 : 0.3),
        y: y + rand(-0.15, 0.4),
        z: z + rand(-0.2, 0.3),
        vx: 0,
        vy: rand(0.1, 0.4),
        vz: 0,
        g: 0,
        s: rand(0.1, 0.19),
        c: c || ['#fff6c0', '#ffffff', '#ffe169'][i % 3],
        life: rand(0.5, 0.9),
        pop: true,
        spin: rand(-1.5, 1.5),
        t: -i * 0.035,
        floor: false,
      });
  }
  burst(x, y, z, n = 14, cols = ['#ffe169', '#fff6c0', '#ffb347']) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        k = rand(1.1, 2.3);
      this.star.add({
        x,
        y,
        z,
        vx: Math.cos(a) * k,
        vy: Math.sin(a) * k + 0.6,
        vz: rand(-0.4, 0.8),
        g: 2.2,
        s: rand(0.1, 0.2),
        c: cols[i % cols.length],
        life: rand(0.6, 1.05),
        spin: rand(-4, 4),
        drag: 2,
        floor: false,
      });
    }
  }
  leaves(x, y, z, n = 10, cols = ['#6cc05a', '#9ad66a', '#4fa653']) {
    for (let i = 0; i < n; i++)
      this.conf.add({
        x: x + rand(-0.9, 0.9),
        y: y + rand(-0.3, 0.7),
        z: z + rand(-0.6, 0.9),
        vx: rand(-0.7, 0.7),
        vy: rand(0, 0.8),
        vz: rand(-0.3, 0.8),
        g: 3.2,
        drag: 1.6,
        s: rand(0.1, 0.17),
        c: cols[i % cols.length],
        life: rand(1.1, 1.9),
        spin: rand(-5, 5),
      });
  }
  confetti(x, y, z) {
    const C = ['#ff7b86', '#ffd257', '#62c9e8', '#8bd86f', '#c3a4ff', '#fff6e2'];
    for (let i = 0; i < 54; i++) {
      const a = rand(0, TAU),
        k = rand(0.8, 3.2);
      this.conf.add({
        x,
        y,
        z,
        vx: Math.cos(a) * k,
        vy: rand(3, 6.2),
        vz: Math.sin(a) * k,
        g: 5,
        drag: 1.4,
        s: rand(0.08, 0.15),
        c: C[i % 6],
        life: rand(1.6, 2.8),
        spin: rand(-9, 9),
      });
    }
  }
  dust(x, y, z) {
    for (let i = 0; i < 2; i++)
      this.blob.add({
        x: x + rand(-0.1, 0.1),
        y: y + 0.06,
        z: z + rand(-0.06, 0.06),
        vx: rand(-0.3, 0.3),
        vy: rand(0.25, 0.6),
        vz: rand(-0.3, 0.3),
        g: 0.4,
        drag: 2.5,
        s: rand(0.05, 0.1),
        c: '#f1e6c8',
        life: rand(0.3, 0.5),
        floor: false,
      });
  }
  splash(x, y, z, n = 3) {
    for (let i = 0; i < n; i++)
      this.blob.add({
        x: x + rand(-0.8, 0.8),
        y,
        z: z + rand(-0.15, 0.35),
        vx: rand(-0.4, 0.4),
        vy: rand(0.5, 1.4),
        vz: rand(0, 0.6),
        g: 3.4,
        s: rand(0.06, 0.15),
        c: '#f3fdff',
        life: rand(0.5, 0.9),
        floor: false,
      });
  }
  update(dt, cam, rain, cx, cz, fall) {
    this.blob.update(dt);
    this.star.update(dt, cam);
    this.conf.update(dt);
    this.rain.visible = rain > 0.02;
    this.rainMat.uniforms.uA.value = rain;
    this.rainMat.uniforms.uC.value.set(cx, cz);
    if (rain > 0.3) {
      this.spl += dt * 26 * rain;
      while (this.spl > 1) {
        this.spl--;
        const x = cx + rand(-10, 10),
          z = cz + rand(-8, 7);
        this.blob.add({
          x,
          y: walkH(x, z) + 0.04,
          z,
          vx: rand(-0.3, 0.3),
          vy: rand(0.6, 1.1),
          vz: rand(-0.2, 0.2),
          g: 7,
          s: 0.028,
          c: '#d8f1ff',
          life: 0.26,
          floor: false,
        });
      }
    }
    this.fl = (this.fl || 0) + dt;
    if (this.fl > 0.09 && Math.abs(cx - fall.x) < 13 && cz < 5) {
      this.fl = 0;
      this.splash(fall.x, fall.y, fall.z, 2);
    }
    this.flies.visible = globalU[3] > 0.6;
  }
}
