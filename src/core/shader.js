// แพตช์ shader ของ three.js: โลกโค้งแบบ "ท่อนไม้กลิ้ง" + แสงขอบนุ่ม ๆ ให้ทุก material
// ต้อง import ไฟล์นี้ก่อนสร้าง material ใด ๆ
import * as THREE from 'three';

const { ShaderChunk, ShaderLib } = THREE;

/** [focusZ, ความโค้ง, -, -]  ใช้ Float32Array เพื่อให้ทุก material อ้างอิงก้อนเดียวกัน */
export const curveU = new Float32Array([0, 0.0068, 0, 0]);
/** [เวลา, แรงขอบแสง, แรงลม, ความมืด 0..1] */
export const globalU = new Float32Array([0, 0.34, 1, 0]);

/** โคมไฟกลางคืน: x, y, z, รัศมี  (สูงสุด 10 ดวง) */
export const lampU = new Float32Array(40);
export const LAMPS = 10;

export const curvePars = /* glsl */ `
uniform vec4 uCurve;
uniform vec4 uGlobal;
vec3 curveWorld(vec3 p){
  float dz = p.z - uCurve.x;
  p.y -= dz * dz * uCurve.y;
  return p;
}
`;

const projectOriginal = ShaderChunk.project_vertex;

// เงาคำนวณในโลกแบน (ไม่โค้ง) จึงต้องคง depth pass เดิมไว้
for (const key of ['depth', 'distance', 'distanceRGBA']) {
  const lib = ShaderLib[key];
  if (lib) lib.vertexShader = lib.vertexShader.replace('#include <project_vertex>', projectOriginal);
}

ShaderChunk.clipping_planes_pars_vertex = curvePars + ShaderChunk.clipping_planes_pars_vertex;
for (const key of ['depth', 'distance', 'distanceRGBA']) {
  const lib = ShaderLib[key];
  if (lib) lib.uniforms = { ...lib.uniforms, uCurve: { value: curveU }, uGlobal: { value: globalU } };
}

ShaderChunk.project_vertex = /* glsl */ `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelMatrix * mvPosition;
vec3 wPosRaw = mvPosition.xyz;
mvPosition.xyz = curveWorld( mvPosition.xyz );
mvPosition = viewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
`;

for (const key of ['basic', 'lambert', 'standard', 'phong', 'toon', 'points', 'physical']) {
  const lib = ShaderLib[key];
  if (!lib) continue;
  lib.uniforms.uCurve = { value: curveU };
  lib.uniforms.uGlobal = { value: globalU };
}
ShaderLib.lambert.uniforms.uLamps = { value: lampU };
ShaderLib.lambert.vertexShader = ShaderLib.lambert.vertexShader
  .replace('varying vec3 vViewPosition;', 'varying vec3 vViewPosition;\nvarying vec3 vLampP;')
  .replace('#include <project_vertex>', '#include <project_vertex>\n\tvLampP = wPosRaw;');

// Lambert: แสงโอบ (wrap) + ขอบสว่างบาง ๆ ให้ดูเป็นของเล่นนุ่ม ๆ
ShaderChunk.lights_lambert_pars_fragment = ShaderChunk.lights_lambert_pars_fragment.replace(
  'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
  'float dotNL = saturate( dot( geometryNormal, directLight.direction ) * 0.82 + 0.18 );',
);
ShaderLib.lambert.fragmentShader = ShaderLib.lambert.fragmentShader
  .replace('uniform float opacity;', `uniform float opacity;\nuniform vec4 uGlobal;\nuniform vec4 uLamps[${LAMPS}];\nvarying vec3 vLampP;`)
  .replace(
    '#include <envmap_fragment>',
    /* glsl */ `#include <envmap_fragment>
    if ( uGlobal.w > 0.02 ) { // แสงโคมอุ่น ๆ ตอนกลางคืน
      float lit = 0.0;
      for ( int i = 0; i < ${LAMPS}; i ++ ) {
        vec3 ld = uLamps[ i ].xyz - vLampP; float q = max( 0.0, 1.0 - dot( ld, ld ) / ( uLamps[ i ].w * uLamps[ i ].w + 1e-3 ) );
        lit += q * q * ( 0.55 + 0.45 * dot( normal, normalize( ( viewMatrix * vec4( ld, 0.0 ) ).xyz ) ) );
      }
      outgoingLight += ( diffuseColor.rgb * 0.95 + 0.012 ) * vec3( 1.0, 0.66, 0.30 ) * min( lit, 1.35 ) * uGlobal.w * 0.95;
    }
    #ifndef NO_RIM
    {
      float rimF = 1.0 - saturate( dot( normalize( vViewPosition ), normal ) );
      rimF = rimF * rimF * rimF;
      outgoingLight += ( diffuseColor.rgb * 0.75 + 0.06 ) * rimF * uGlobal.y;
    }
    #endif`,
  );

/** ค่าความโค้ง ณ ตำแหน่ง z (ใช้ฝั่ง CPU เช่นวาง UI ทับวัตถุ) */
export const curveDrop = (z) => {
  const d = z - curveU[0];
  return d * d * curveU[1];
};

/** ใส่การไหวตามลม: ยิ่งสูงยิ่งไหว */
export function addWind(mat, { amp = 0.05, freq = 1.7, height = 1, instanced = false } = {}) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    prev?.call(mat, s, r);
    s.vertexShader = s.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `#include <begin_vertex>
      {
        #ifdef USE_INSTANCING
          vec3 wo = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
        #else
          vec3 wo = ( modelMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
        #endif
        float wh = max( position.y, 0.0 ) / ${height.toFixed(3)};
        float wt = uGlobal.x * ${freq.toFixed(3)} + wo.x * 0.55 + wo.z * 0.35;
        float wa = ${amp.toFixed(4)} * uGlobal.z * wh * wh;
        transformed.x += ( sin( wt ) + 0.45 * sin( wt * 2.3 + position.z * 3.0 ) ) * wa;
        transformed.z += cos( wt * 0.8 + position.x * 2.0 ) * wa * 0.6;
      }`,
    );
  };
  mat.customProgramCacheKey = () => `wind-${amp}-${freq}-${height}-${instanced}`;
  return mat;
}
