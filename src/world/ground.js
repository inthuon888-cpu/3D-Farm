// พื้นเกาะ หน้าผา แม่น้ำ น้ำตก ทะเล ท้องฟ้า
import * as THREE from 'three';
import { curvePars, curveU, globalU } from '../core/shader.js';
import { TAU, clamp, lerp, rng, vnoise } from '../core/util.js';
import { CLIFF_H, RIVER, RIVER_Y, SEA_Y, cliffZ, grassEdge, groundH, path, river, shore } from './layout.js';

const MASK_N = 512,
  MASK_R = 32; // ครอบคลุม -32..32

function makeMask() {
  const f = new Uint16Array(MASK_N * MASK_N * 4),
    H = THREE.DataUtils.toHalfFloat;
  let k = 0;
  for (let j = 0; j < MASK_N; j++)
    for (let i = 0; i < MASK_N; i++) {
      const x = ((i + 0.5) / MASK_N) * 2 * MASK_R - MASK_R,
        z = ((j + 0.5) / MASK_N) * 2 * MASK_R - MASK_R;
      f[k++] = H(clamp(grassEdge(x, z), -20, 20));
      f[k++] = H(clamp(path(x, z), -20, 20));
      f[k++] = H(clamp(river(x, z), -20, 20));
      f[k++] = H(clamp(shore(x, z), -20, 20));
    }
  const t = new THREE.DataTexture(f, MASK_N, MASK_N, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

/** ลวดลายพื้น: R = สามเหลี่ยมหญ้า, G = จุดทราย, B = ก้อนกรวดทางเดิน, A = noise นุ่ม */
function makePattern() {
  const N = 512,
    R = rng(77);
  const layer = (bg, draw) => {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = bg;
    g.fillRect(0, 0, N, N);
    draw(g);
    return g.getImageData(0, 0, N, N).data;
  };
  const wrap = (x, y, r, fn) => {
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) if (x + ox > -r && x + ox < N + r && y + oy > -r && y + oy < N + r) fn(x + ox, y + oy);
  };
  const grass = layer('rgb(128,128,128)', (g) => {
    // ตารางสามเหลี่ยมมุมมน สลับทิศ — ลายหญ้าแบบเกมเกาะแสนสุข แต่วาดใหม่เอง
    const S = N / 8;
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        const x = (i + 0.5 + (j % 2) * 0.5) * S,
          y = (j + 0.5) * S;
        const v = R(),
          up = (i + j) % 2 ? 1 : -1,
          r = S * (0.2 + 0.1 * R());
        const tone = v < 0.45 ? 128 + 40 * R() + 14 : 128 - 34 * R() - 8;
        g.fillStyle = `rgb(${tone},${tone},${tone})`;
        g.strokeStyle = g.fillStyle;
        g.lineJoin = 'round';
        g.lineWidth = r * 0.7;
        const a0 = (R() - 0.5) * 0.5;
        wrap(x + (R() - 0.5) * 8, y + (R() - 0.5) * 8, S, (px, py) => {
          g.beginPath();
          for (let k = 0; k < 3; k++) {
            const a = a0 + (k / 3) * TAU + (up > 0 ? -Math.PI / 2 : Math.PI / 2);
            g[k ? 'lineTo' : 'moveTo'](px + Math.cos(a) * r, py + Math.sin(a) * r);
          }
          g.closePath();
          g.fill();
          g.stroke();
        });
      }
  });
  const sand = layer('rgb(128,128,128)', (g) => {
    for (let i = 0; i < 260; i++) {
      const t = R() < 0.5 ? 175 : 88;
      g.fillStyle = `rgba(${t},${t},${t},${0.35 + R() * 0.4})`;
      wrap(R() * N, R() * N, 8, (x, y) => {
        g.beginPath();
        g.arc(x, y, 1.2 + R() * 2.6, 0, TAU);
        g.fill();
      });
    }
  });
  const peb = layer('rgb(110,110,110)', (g) => {
    for (let i = 0; i < 95; i++) {
      const t = 120 + R() * 70,
        r = 9 + R() * 17,
        rot = R() * TAU,
        q = 0.62 + R() * 0.3;
      g.fillStyle = `rgb(${t},${t},${t})`;
      wrap(R() * N, R() * N, 40, (x, y) => {
        g.beginPath();
        g.ellipse(x, y, r, r * q, rot, 0, TAU);
        g.fill();
      });
    }
  });
  const out = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = (j * N + i) * 4;
      // noise ที่ต่อขอบได้: ผสมสี่มุม
      const u = i / N,
        v = j / N,
        s = 6;
      const n = lerp(
        lerp(vnoise(u * s, v * s), vnoise((u - 1) * s, v * s), u),
        lerp(vnoise(u * s, (v - 1) * s), vnoise((u - 1) * s, (v - 1) * s), u),
        v,
      );
      out[k] = grass[k];
      out[k + 1] = sand[k];
      out[k + 2] = peb[k];
      out[k + 3] = clamp(128 + n * 150, 0, 255);
    }
  const t = new THREE.DataTexture(out, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export function buildGround(scene) {
  const tMask = makeMask(),
    tPat = makePattern();
  const shared = {
    tMask: { value: tMask },
    tPat: { value: tPat },
    uGrassA: { value: new THREE.Color('#6fbb57') },
    uGrassB: { value: new THREE.Color('#8fd06c') },
    uSandA: { value: new THREE.Color('#ecd7a0') },
    uSandB: { value: new THREE.Color('#fbeec6') },
    uPathA: { value: new THREE.Color('#cfa877') },
    uPathB: { value: new THREE.Color('#e6c898') },
    uRain: { value: 0 },
  };

  const mat = new THREE.MeshLambertMaterial();
  mat.defines = { NO_RIM: 1 };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vWp = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; vWn = normalize( mat3( modelMatrix ) * objectNormal );',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vWp; varying vec3 vWn;
        uniform sampler2D tMask; uniform sampler2D tPat;
        uniform vec3 uGrassA, uGrassB, uSandA, uSandB, uPathA, uPathB; uniform float uRain;
        float aaStep( float d ){ float w = max( fwidth( d ), 1e-4 ); return clamp( 0.5 - d / w, 0.0, 1.0 ); }`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec4 M = texture2D( tMask, vWp.xz / ${(MASK_R * 2).toFixed(1)} + 0.5 );
        vec4 P = texture2D( tPat, vWp.xz * 0.2 );
        float big = texture2D( tPat, vWp.xz * 0.031 + 0.37 ).a;
        float fine = texture2D( tPat, vWp.xz * 0.23 ).a - 0.5;
        float dG = M.r + fine * 0.3;
        bool topSide = vWp.y > 1.0;
        if ( topSide ) dG = -2.0;
        else if ( M.b < 0.0 && vWn.y > 0.8 ) discard;

        // หญ้า
        vec3 grass = mix( uGrassA, uGrassB, clamp( 0.40 + ( P.r - 0.5 ) * 1.25 + ( big - 0.5 ) * 0.5, 0.0, 1.0 ) );
        // ทราย
        vec3 sand = mix( uSandA, uSandB, clamp( 0.62 + ( P.g - 0.5 ) * 1.1 + ( big - 0.5 ) * 0.4, 0.0, 1.0 ) );
        float lap = sin( uGlobal.x * 0.75 + vWp.x * 0.22 + fine * 3.0 );
        float wet = smoothstep( -1.25 + lap * 0.35, -0.75 + lap * 0.35, M.a );
        sand = mix( sand, vec3( 0.66, 0.53, 0.34 ), wet * 0.62 );
        // ทางเดิน
        float dP = topSide ? 9.0 : M.g + fine * 0.22;
        vec3 pth = mix( uPathA, uPathB, clamp( ( P.b - 0.36 ) * 2.3, 0.0, 1.0 ) );
        pth *= mix( 0.9, 1.0, smoothstep( 0.0, -0.3, dP ) );

        vec3 c = sand;
        float gm = aaStep( dG );
        c = mix( c, sand * 0.84, smoothstep( 0.22, 0.0, dG ) * ( 1.0 - gm ) );     // เงาใต้ขอบหญ้า
        vec3 gcol = grass;
        gcol = mix( gcol, uGrassB * 1.12, smoothstep( -0.2, -0.04, dG ) * 0.65 );  // ขอบหญ้าสว่าง
        if ( !topSide ) gcol = mix( gcol, uGrassB * 1.12, smoothstep( 0.24, 0.05, M.b ) * 0.75 );
        float pm = aaStep( dP );
        gcol = mix( gcol, uGrassB * 1.1, smoothstep( 0.2, 0.03, dP ) * 0.55 );
        c = mix( c, mix( gcol, pth, pm ), gm );
        c = mix( c, pth, pm * ( 1.0 - gm ) * smoothstep( 1.6, 0.4, dG ) );

        // หน้าผา
        float side = 1.0 - smoothstep( 0.45, 0.62, vWn.y );
        if ( topSide || vWn.y < 0.6 ) {
          float along = vWp.x * 0.9 + vWp.z * 0.7;
          float strata = vWp.y * 2.1 + sin( along * 1.1 ) * 0.25 + fine * 1.2;
          float band = smoothstep( 0.44, 0.5, abs( fract( strata ) - 0.5 ) );
          vec3 rock = mix( vec3( 0.55, 0.36, 0.22 ), vec3( 0.72, 0.51, 0.33 ), smoothstep( 0.0, ${CLIFF_H.toFixed(2)}, vWp.y + fine ) );
          float cell = texture2D( tPat, vec2( along * 0.16, vWp.y * 0.2 ) ).b;
          rock = mix( rock, rock * 1.22, smoothstep( 0.5, 0.62, cell ) * 0.75 );
          rock *= 1.0 - band * 0.16;
          rock *= mix( 0.72, 1.0, smoothstep( 0.0, 0.7, vWp.y ) );
          float drip = 0.3 + 0.17 * abs( fract( along * 0.62 ) - 0.5 ) * 2.0 + 0.1 * sin( along * 3.7 );
          float hang = aaStep( ( ${CLIFF_H.toFixed(2)} - drip ) - vWp.y );
          vec3 lipc = mix( uGrassA * 0.92, uGrassB * 1.08, smoothstep( ${CLIFF_H.toFixed(2)} - 0.45, ${CLIFF_H.toFixed(2)}, vWp.y ) );
          c = mix( c, mix( rock, lipc, hang ), side );
        }
        c *= 1.0 - uRain * 0.14;
        diffuseColor.rgb *= c;`,
      );
  };

  // พื้นหลัก
  const W = 58,
    D = 46,
    g = new THREE.PlaneGeometry(W, D, 174, 138);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, groundH(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, mat);
  ground.receiveShadow = true;
  ground.frustumCulled = false;
  scene.add(ground);

  // ที่ราบยกสูงด้านหลัง
  const sh = new THREE.Shape(),
    front = [];
  for (let x = -20.2; x <= 20.2; x += 0.35) front.push([x, cliffZ(x)]);
  sh.moveTo(front[0][0], -front[0][1]);
  front.forEach(([x, z]) => sh.lineTo(x, -z));
  const back = 16.0;
  sh.quadraticCurveTo(21.0, back - 1.5, 17, back);
  sh.lineTo(-17, back);
  sh.quadraticCurveTo(-21.0, back - 1.5, front[0][0], -front[0][1]);
  const BV = 0.24;
  const cg = new THREE.ExtrudeGeometry(sh, {
    depth: CLIFF_H + 0.9 - BV,
    bevelEnabled: true,
    bevelSize: BV,
    bevelThickness: BV,
    bevelSegments: 4,
    curveSegments: 6,
    bevelOffset: -BV,
  });
  cg.rotateX(-Math.PI / 2);
  cg.translate(0, -0.9, 0);
  const cliff = new THREE.Mesh(cg, mat);
  cliff.castShadow = cliff.receiveShadow = true;
  cliff.frustumCulled = false;
  scene.add(cliff);

  return { mat, shared, tMask, tPat };
}

// ---------- น้ำ ----------
const waterFrag = /* glsl */ `
  precision highp float;
  varying vec3 vWp; varying vec2 vUv2; varying float vKind;
  uniform sampler2D tMask, tPat; uniform vec4 uGlobal;
  uniform vec3 uShallow, uMid, uDeep, uFoam, uLight; uniform float uRain;
  vec2 h2( vec2 p ){ p = vec2( dot( p, vec2( 127.1, 311.7 ) ), dot( p, vec2( 269.5, 183.3 ) ) ); return fract( sin( p ) * 43758.5453 ); }
  // เส้นคลื่นแบบเซลล์
  float cells( vec2 p, float t ){
    vec2 n = floor( p ), f = fract( p ); float a = 9.0, b = 9.0;
    for ( int j = -1; j <= 1; j++ ) for ( int i = -1; i <= 1; i++ ){
      vec2 g = vec2( float( i ), float( j ) ), o = h2( n + g ); o = 0.5 + 0.42 * sin( t + 6.2831 * o );
      float d = length( g + o - f ); if ( d < a ){ b = a; a = d; } else if ( d < b ) b = d;
    }
    return b - a;
  }
  float ring( vec2 p, float t ){ // หยดฝน
    vec2 n = floor( p ), f = fract( p ) - 0.5; vec2 o = h2( n ); float k = fract( t * 0.9 + o.x * 7.0 );
    float d = length( f - ( o - 0.5 ) * 0.5 ); return smoothstep( 0.035, 0.0, abs( d - k * 0.34 ) ) * ( 1.0 - k );
  }
  void main(){
    float T = uGlobal.x; vec4 M = texture2D( tMask, vWp.xz / ${(MASK_R * 2).toFixed(1)} + 0.5 );
    float n = texture2D( tPat, vWp.xz * 0.11 + T * 0.006 ).a - 0.5;
    float n2 = texture2D( tPat, vWp.xz * 0.19 - T * 0.011 ).a - 0.5;
    vec3 col; float alpha;
    if ( vKind < 0.5 ) {
      float s = M.a; vec2 far = abs( vWp.xz ) - ${MASK_R.toFixed(1)}; s += max( max( far.x, far.y ), 0.0 );
      col = mix( uShallow, uMid, smoothstep( 0.0, 3.2, s + n ) ); col = mix( col, uDeep, smoothstep( 2.5, 12.0, s + n * 2.0 ) );
      alpha = mix( 0.42, 0.97, smoothstep( -0.4, 3.4, s ) );
      float c = cells( vWp.xz * vec2( 0.8, 1.2 ) + vec2( n * 1.1, T * 0.05 + n2 ), T * 0.6 );
      col += uLight * smoothstep( 0.10, 0.02, c ) * mix( 0.11, 0.04, smoothstep( 3.0, 20.0, s ) );
      // คลื่นซัดฝั่ง
      float lap = sin( T * 0.75 + vWp.x * 0.22 + n * 3.0 );
      float e = s + 0.62 + lap * 0.28 + n2 * 0.5;
      float f = smoothstep( 0.16, 0.10, abs( e - 0.1 ) ) + smoothstep( 0.05, 0.03, abs( e - 0.42 + n * 0.4 ) ) * 0.75;
      float w = fract( ( s + n * 0.9 ) * 0.28 - T * 0.055 );
      f += smoothstep( 0.035, 0.0, abs( w - 0.5 ) ) * smoothstep( 0.6, 1.6, s ) * smoothstep( 6.0, 2.5, s ) * smoothstep( -0.05, 0.16, n2 + 0.05 ) * 0.8;
      f = clamp( f, 0.0, 1.0 );
      col = mix( col, uFoam, f ); alpha = max( alpha, f * 0.95 );
      alpha *= smoothstep( -0.05, 0.06, e );
      // แสงระยิบ
      vec2 sp = floor( vWp.xz * 2.2 ); float tw = h2( sp ).x; float q = length( fract( vWp.xz * 2.2 ) - 0.5 );
      col += uLight * step( 0.965, tw ) * smoothstep( 0.24, 0.05, q ) * pow( max( sin( T * 1.4 + tw * 90.0 ), 0.0 ), 6.0 ) * 0.9;
    } else if ( vKind < 1.5 ) {
      float d = -M.b;
      col = mix( uShallow, uMid, smoothstep( 0.0, 1.1, d + n * 0.5 ) * 0.85 ); alpha = 0.9;
      float c = cells( vec2( vUv2.x * 2.6, vUv2.y * 0.62 - T * 0.42 ) + n * 0.4, T * 0.5 );
      col += uLight * smoothstep( 0.09, 0.02, c ) * 0.13;
      float st = texture2D( tPat, vec2( vUv2.x * 0.9, vUv2.y * 0.05 - T * 0.05 ) ).a;
      col += uLight * smoothstep( 0.55, 0.8, st ) * 0.10;
      float f = smoothstep( 0.24 + n2 * 0.18, 0.10, d ); col = mix( col, uFoam, f * 0.9 );
      float fall = smoothstep( 2.6, 0.9, length( ( vWp.xz - vec2( 13.6, -10.9 ) ) * vec2( 0.85, 1.0 ) ) + n * 1.8 );
      col = mix( col, uFoam, fall * 0.85 );
    } else {
      // น้ำตก: ริ้วน้ำขาวไหลลงเป็นเส้น ๆ
      float x = vUv2.x, y = vUv2.y * 8.3, f = 0.0;
      for ( int k = 0; k < 3; k++ ) {
        float fk = float( k ), cx = x * ( 6.0 + fk * 3.0 ) + fk * 0.37 + sin( y * 1.1 + fk * 2.0 ) * 0.10; vec2 r = h2( vec2( floor( cx ), 3.0 + fk * 7.0 ) );
        float L = 1.3 + r.x * 1.5, q = fract( ( y - T * ( 2.0 + r.y * 1.4 ) ) / L + r.x * 9.0 ), w = 0.36 * sqrt( clamp( q * 6.0, 0.0, 1.0 ) * clamp( ( 0.86 - q ) * 3.4, 0.0, 1.0 ) );
        f = max( f, smoothstep( w, w - 0.10, abs( fract( cx ) - 0.5 ) ) * step( 0.02, w ) * ( 0.85 - fk * 0.18 ) );
      }
      col = mix( mix( uMid, uShallow, 0.45 + 0.4 * x ), uFoam, f );
      float eg = abs( x - 0.5 ) * 2.0; col = mix( col, uFoam, smoothstep( 0.84, 0.90, eg + sin( y * 5.0 - T * 9.0 ) * 0.025 ) );
      col = mix( col, uFoam, smoothstep( 0.90, 0.935, vUv2.y + sin( x * 19.0 + T * 3.0 ) * 0.010 + sin( x * 41.0 - T * 4.0 ) * 0.006 ) );
      col = mix( col, uFoam, smoothstep( 0.035, 0.015, abs( vUv2.y - 0.655 + ( n2 * 0.05 ) ) ) * 0.55 );
      alpha = 0.97 * smoothstep( 1.0, 0.97, eg );
    }
    if ( uRain > 0.01 && vKind < 1.5 ) { float r = ring( vWp.xz * 1.3, T ) + ring( vWp.xz * 1.9 + 4.3, T * 1.2 + 0.4 ); col += uLight * r * 0.45 * uRain; }
    gl_FragColor = vec4( col, alpha );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function buildWater(scene, G) {
  const uniforms = {
    uCurve: { value: curveU },
    uGlobal: { value: globalU },
    tMask: { value: G.tMask },
    tPat: { value: G.tPat },
    uShallow: { value: new THREE.Color('#8fe6da') },
    uMid: { value: new THREE.Color('#4cc9d2') },
    uDeep: { value: new THREE.Color('#2f9fce') },
    uFoam: { value: new THREE.Color('#ffffff') },
    uLight: { value: new THREE.Color('#ffffff') },
    uRain: G.shared.uRain,
  };
  const mk = (kind) =>
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: kind === 2,
      side: kind === 2 ? THREE.DoubleSide : THREE.FrontSide,
      vertexShader: `${curvePars} varying vec3 vWp; varying vec2 vUv2; varying float vKind;
      void main(){ vec3 w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vWp = w; vUv2 = uv; vKind = ${kind.toFixed(1)};
      gl_Position = projectionMatrix * viewMatrix * vec4( curveWorld( w ), 1.0 ); }`,
      fragmentShader: waterFrag,
    });

  // ทะเล — ละเอียดตามแกน z เพื่อให้โค้งเนียน
  const sg = new THREE.PlaneGeometry(190, 130, 40, 110);
  sg.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(sg, mk(0));
  sea.position.y = SEA_Y;
  sea.frustumCulled = false;
  sea.renderOrder = 1;
  scene.add(sea);

  // เส้นกลางแม่น้ำ
  const curve = new THREE.CatmullRomCurve3(RIVER.map((r) => new THREE.Vector3(r[0], 0, r[1])));
  const N = 90,
    pts = curve.getSpacedPoints(N);
  const halfAt = (P) => {
    let bd = 1e9,
      w = 1;
    for (let i = 0; i < RIVER.length - 1; i++) {
      const a = RIVER[i],
        b = RIVER[i + 1],
        dx = b[0] - a[0],
        dz = b[1] - a[1];
      const t = clamp(((P.x - a[0]) * dx + (P.z - a[1]) * dz) / (dx * dx + dz * dz));
      const d = Math.hypot(P.x - a[0] - dx * t, P.z - a[1] - dz * t);
      if (d < bd) {
        bd = d;
        w = lerp(a[2], b[2], t);
      }
    }
    return w;
  };
  const ribbon = (profile, uvScale = 1) => {
    const pos = [],
      uv = [],
      idx = [],
      m = profile.length;
    let len = 0;
    pts.forEach((P, i) => {
      const A = pts[Math.max(i - 1, 0)],
        B = pts[Math.min(i + 1, N)],
        tx = B.x - A.x,
        tz = B.z - A.z,
        l = Math.hypot(tx, tz),
        nx = tz / l,
        nz = -tx / l;
      if (i) len += P.distanceTo(pts[i - 1]);
      const w = halfAt(P);
      profile.forEach(([u, off, y]) => {
        const q = u * (w + off);
        pos.push(P.x - nx * q, y, P.z - nz * q);
        uv.push(u * 0.5 + 0.5, len * uvScale);
      });
    });
    for (let i = 0; i < N; i++)
      for (let j = 0; j < m - 1; j++) {
        const a = i * m + j,
          b = a + m;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  // ตลิ่ง + ท้องน้ำ
  const bankG = ribbon([
    [-1, 0.55, -0.03],
    [-1, 0.22, -0.04],
    [-1, 0.02, -0.12],
    [-1, -0.12, -0.6],
    [-0.6, 0, -0.95],
    [0.6, 0, -0.95],
    [1, -0.12, -0.6],
    [1, 0.02, -0.12],
    [1, 0.22, -0.04],
    [1, 0.55, -0.03],
  ]);
  const cols = [],
    cA = new THREE.Color('#b98556'),
    cB = new THREE.Color('#7e5b3c'),
    cS = new THREE.Color('#d9bd86');
  for (let i = 0; i < bankG.attributes.position.count; i++) {
    const y = bankG.attributes.position.getY(i);
    const c = y < -0.8 ? cS : y < -0.4 ? cB : cA;
    cols.push(c.r, c.g, c.b);
  }
  bankG.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const bank = new THREE.Mesh(bankG, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  bank.receiveShadow = true;
  bank.frustumCulled = false;
  scene.add(bank);
  const riv = new THREE.Mesh(
    ribbon([
      [-1, 0.3, 0],
      [-0.5, 0, 0],
      [0, 0, 0],
      [0.5, 0, 0],
      [1, 0.3, 0],
    ]),
    mk(1),
  );
  riv.position.y = RIVER_Y;
  riv.frustumCulled = false;
  riv.renderOrder = 2;
  scene.add(riv);

  // น้ำตก: ไหลข้ามขอบผาแล้วตกลงแอ่ง
  const fx = 13.6,
    fz = cliffZ(fx),
    prof = [
      [-5.2, CLIFF_H + 0.03],
      [-2.6, CLIFF_H + 0.035],
      [-1.2, CLIFF_H + 0.04],
      [-0.15, CLIFF_H + 0.03],
      [0.14, CLIFF_H - 0.08],
      [0.32, CLIFF_H - 0.4],
      [0.42, CLIFF_H - 1.1],
      [0.47, 0.6],
      [0.52, RIVER_Y - 0.12],
    ];
  const fp = [],
    fu = [],
    fi = [],
    cr = 8;
  let fl = 0;
  prof.forEach(([dz, y], i) => {
    if (i) fl += Math.hypot(dz - prof[i - 1][0], y - prof[i - 1][1]);
    for (let j = 0; j <= cr; j++) {
      const u = (j / cr) * 2 - 1;
      fp.push(fx + u * (i < 3 ? 1.0 : 1.08), y, fz + dz - u * u * 0.12);
      fu.push(j / cr, fl);
    }
  });
  for (let i = 1; i < fu.length; i += 2) fu[i] /= fl;
  for (let i = 0; i < prof.length - 1; i++)
    for (let j = 0; j < cr; j++) {
      const a = i * (cr + 1) + j,
        b = a + cr + 1;
      fi.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
  fg.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2));
  fg.setIndex(fi);
  fg.computeVertexNormals();
  const falls = new THREE.Mesh(fg, mk(2));
  falls.frustumCulled = false;
  falls.renderOrder = 3;
  scene.add(falls);

  return { uniforms, fallPos: new THREE.Vector3(fx, RIVER_Y, fz + 0.62) };
}

// ---------- ท้องฟ้า ----------
export function buildSky(scene) {
  const u = {
    uTop: { value: new THREE.Color('#4fb3ee') },
    uBot: { value: new THREE.Color('#d6f3fb') },
    uStar: { value: 0 },
    uTime: { value: 0 },
    uAsp: { value: 1.7 },
    uHor: { value: 0.5 },
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4( position.xy, 1.0, 1.0 ); }',
    fragmentShader: /* glsl */ `precision highp float; varying vec2 v; uniform vec3 uTop, uBot; uniform float uStar, uTime, uAsp, uHor;
      vec2 h2( vec2 p ){ p = vec2( dot( p, vec2( 127.1, 311.7 ) ), dot( p, vec2( 269.5, 183.3 ) ) ); return fract( sin( p ) * 43758.5453 ); }
      void main(){ float y = v.y * 0.5 + 0.5; vec3 c = mix( uBot, uTop, smoothstep( 0.02, 0.62, y - uHor ) );
        if ( uStar > 0.01 ) { vec2 p = vec2( v.x * uAsp, v.y - uHor * 2.0 ) * 11.0, n = floor( p ), f = fract( p ) - 0.5; vec2 o = h2( n ); float d = length( f - ( o - 0.5 ) * 0.7 );
          c += vec3( 1.0, 0.97, 0.85 ) * step( 0.55, o.x ) * smoothstep( 0.05 + 0.04 * o.y, 0.0, d ) * ( 0.65 + 0.35 * sin( uTime * 2.0 + o.y * 40.0 ) ) * uStar; }
        gl_FragColor = vec4( c, 1.0 );
        #include <colorspace_fragment>
      }`,
  });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  q.frustumCulled = false;
  q.renderOrder = -100;
  scene.add(q);
  return u;
}
