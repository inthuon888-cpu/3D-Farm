import * as THREE from 'three';
import { addWind } from './shader.js';

/** วัสดุหลัก: สีมาจาก vertex color ทั้งหมด */
export const matSolid = new THREE.MeshLambertMaterial({ vertexColors: true });
export const matDouble = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
/** ใบไม้โปร่งเมื่อบังตัวละคร: x, y (พิกเซล), รัศมี, ระยะลึกของตัวละคร */
export const seeU = new Float32Array(4);
function seeThrough(mat) {
  const prev = mat.onBeforeCompile,
    key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => {
    prev.call(mat, s, r);
    s.uniforms.uSee = { value: seeU };
    s.fragmentShader = s.fragmentShader.replace('uniform vec3 diffuse;', 'uniform vec3 diffuse;\nuniform vec4 uSee;').replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
      if ( uSee.z > 0.5 && vViewPosition.z < uSee.w ) {
        float seeA = smoothstep( 0.66, 1.08, length( gl_FragCoord.xy - uSee.xy ) / uSee.z );
        if ( fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) > mix( 0.03, 1.01, seeA ) ) discard;
      }`,
    );
  };
  mat.customProgramCacheKey = () => key + '-see';
  return mat;
}
export const matTree = seeThrough(
  addWind(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { amp: 0.05, freq: 1.25, height: 3 }),
);
export const matCrop = addWind(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { amp: 0.045, freq: 1.9, height: 1 });
export const matGrass = addWind(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
  amp: 0.07,
  freq: 2.2,
  height: 0.4,
  instanced: true,
});
/** หน้าต่าง/โคมไฟ — ปรับสีตามเวลา */
export const matGlow = new THREE.MeshBasicMaterial({ vertexColors: true });
export const matGold = new THREE.MeshLambertMaterial({
  vertexColors: true,
  side: THREE.DoubleSide,
  emissive: new THREE.Color('#8a5000'),
  emissiveIntensity: 0.45,
});

/** ผ้าขาวม้า: ลายตารางวาดด้วย canvas */
export function checkTexture(a = '#d8463c', b = '#fff4df', c = '#2f4d86', rx = 4, ry = 1) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = b;
  g.fillRect(0, 0, 64, 64);
  g.globalAlpha = 0.62;
  g.fillStyle = a;
  g.fillRect(0, 0, 32, 64);
  g.fillRect(0, 0, 64, 32);
  g.globalAlpha = 0.9;
  g.fillStyle = c;
  g.fillRect(46, 0, 4, 64);
  g.fillRect(0, 46, 64, 4);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** ผิวอุ่น ๆ: เติมแสงอุ่นตามสีผิวเอง ไม่ให้เงาบนหน้าออกเทาเขียว */
export function warm(mat, k = 1) {
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3( 0.23, 0.13, 0.10 ) * ${k.toFixed(2)} * ( 1.0 - uGlobal.w * 0.55 );`,
    );
  };
  mat.customProgramCacheKey = () => 'warm' + k;
  return mat;
}
export const matChar = warm(new THREE.MeshLambertMaterial({ vertexColors: true }));
export const matCharD = warm(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
