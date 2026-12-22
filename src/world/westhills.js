import * as THREE from 'three';
import { shared } from '../core/shared.js';
import { air } from '../core/atmosphere.js';
import data from '../assets/westhills.bin?inline';

/**
 * 园外的真山：万寿山、玉泉山、香山一线的西山，和更远的北面军都山 —— 园子里处处借的景（"西山爽氣在我襟袖"）。
 *
 * 【依据】山形是从公开的地面高程数据（SRTM 等合成的 Terrain Tiles，约 30 米一个点）里按真实经纬度取的，方位、远近、高矮都是真的，
 *   连地球的弧度也扣了：从园心看，香山在正西略偏南、11 公里外，仰角 3.2°；玉泉山在西南 4.9 公里外；西北 22 公里外的山高出平地一千一百米。
 *   山顶的玉峰塔（乾隆年间建，七层，约 47 米）和万寿山的佛香阁是照尺寸搭的小样，只看得出个轮廓。
 * 【推定】山上长什么、霾有多浓。
 *
 * 数据：以园心为原点的极坐标表，一行是一个距离（按等比放大），一列是一个方位，每个字节是高度的平方根。
 */
const CX = -1000;
const CZ = 500;
const A0 = 222; // 方位角：正北为 0，顺时针；从西南一直到北偏东
const A1 = 392.4;
const NA = 569;
const R0 = 1900;
const R1 = 47000;
const NR = 128;
const HM = 1400;

const VERT = /* glsl */ `
attribute vec3 aTint;
varying vec3 vN;
varying vec3 vW;
varying vec3 vT;
void main() {
  vN = normal;
  vW = position;
  vT = aTint;
  vec4 mv = viewMatrix * vec4( position, 1.0 );
  gl_Position = projectionMatrix * mv;
  // 山在镜头的远裁剪面（2600 米）以外：收进来，免得被裁掉。不写深度（见下面的材质），园子里不管多远的地都盖在它上面
  gl_Position.z = min( gl_Position.z, gl_Position.w * 0.999999 );
}`;

const FRAG = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbient;
uniform float uRestore;
uniform vec3 uAirSun;
uniform vec3 uAirGlow;
uniform vec3 uAirAnti;
varying vec3 vN;
varying vec3 vW;
varying vec3 vT;
float hash( vec2 p ) {
  vec3 q = fract( p.xyx * vec3( 0.1031, 0.1030, 0.0973 ) );
  q += dot( q, q.yzx + 33.33 );
  return fract( ( q.x + q.y ) * q.z );
}
float noise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
void main() {
  vec3 ray = vW - cameraPosition;
  float d = length( ray );
  vec2 dir = normalize( ray.xz + vec2( 1e-3 ) );
  // 山上：夏天是连片的林子，深秋半枯；沟里深、梁上浅
  float n1 = noise( vW.xz / 420.0 );
  float n2 = noise( vW.xz / 95.0 + 7.0 );
  vec3 wood = mix( vec3( 0.05, 0.056, 0.03 ), vec3( 0.034, 0.055, 0.024 ), uRestore ) * ( 0.6 + 0.5 * n1 + 0.5 * n2 );
  vec3 bare = mix( vec3( 0.15, 0.115, 0.07 ), vec3( 0.11, 0.12, 0.066 ), uRestore );
  vec3 alb = mix( wood, bare, smoothstep( 0.45, 0.85, n1 * 0.6 + n2 * 0.4 ) * 0.55 );
  alb = mix( alb, vT, step( 0.001, vT.r ) );
  vec3 n = normalize( vN );
  float nl = max( dot( n, uSunDir ), 0.0 );
  vec3 col = alb * ( uSunColor * nl * 0.3183 + uAmbient * ( 0.65 + 0.35 * n.y ) );
  // 隔着的空气：霾贴着地面最浓，山脚先化进去，山头露在上面
  float h = max( vW.y, 1.0 );
  float low = ( 1.0 - exp( - h / 160.0 ) ) * 160.0 / h;
  float opt = d * mix( 5.0e-5, 1.5e-4, low );
  vec3 k = 1.0 - exp( - opt * vec3( 0.86, 1.0, 1.18 ) );
  // 山脚和山前的平原：两公里外园子的地面已经全化进霾色（见 ground.js），这里接着同一个颜色
  float plain = ( 1.0 - smoothstep( 6.0, 70.0, vW.y ) ) * smoothstep( 1250.0, 2300.0, d );
  k = mix( k, vec3( 1.0 ), plain );
  float side = dot( dir, uAirSun.xz ) * 0.5 + 0.5;
  vec3 fog = mix( uAirAnti, uAirGlow, side * side * side );
  gl_FragColor = vec4( mix( col, fog * mix( vec3( 0.72, 0.9, 1.12 ), vec3( 1.0 ), k * k ), k ), 1.0 );
}`;

/** 一座层层收分的八角塔（或阁）：[底半径, 顶半径, 层数, 总高]，每层一圈挑檐 */
function tower(out, x, y, z, r0, r1, storeys, height, wall, eave) {
  const ring = (r, yy) => Array.from({ length: 9 }, (_, i) => [x + Math.cos((i / 8) * Math.PI * 2) * r, yy, z + Math.sin((i / 8) * Math.PI * 2) * r]);
  const band = (a, b, c) => {
    for (let i = 0; i < 8; i++) {
      const o = out.pos.length / 3;
      for (const p of [a[i], b[i], b[i + 1], a[i + 1]]) {
        out.pos.push(...p);
        out.tint.push(...c);
      }
      out.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  };
  const step = (height * 0.86) / storeys;
  for (let s = 0; s < storeys; s++) {
    const r = r0 + ((r1 - r0) * s) / Math.max(1, storeys - 1);
    const yy = y + step * s;
    band(ring(r, yy), ring(r * 0.97, yy + step * 0.78), wall);
    band(ring(r * 1.35, yy + step * 0.74), ring(r * 0.9, yy + step), eave);
  }
  band(ring(r1 * 1.25, y + height * 0.86), ring(0.3, y + height), eave);
}

export function createWestHills() {
  const bin = atob(data.slice(data.indexOf(',') + 1));
  const q = (R1 / R0) ** (1 / (NR - 1));
  const H = (j, i) => (bin.charCodeAt(j * NA + i) / 255) ** 2 * HM;
  // 平地的高度：地球是弯的，越远越低（系数里扣掉了大气折射）
  const flat = (r) => -3 - (r * r * 0.87) / 12742000;
  const pos = [];
  const idx = [];
  // 山前的平原：一圈从园子边上铺到天边的平地，垫在山底下（先画）。没有它，山脚和园子的地面之间会露出一条天
  // 从最远的一圈往近排：三角形的先后就是遮挡的先后
  for (let j = NR - 1; j >= 0; j--) {
    const r = R0 * q ** j;
    for (let i = 0; i < NA; i++) {
      const a = ((A0 + ((A1 - A0) * i) / (NA - 1)) * Math.PI) / 180;
      const h = H(j, i);
      pos.push(CX + Math.sin(a) * r, h > 0 ? h : flat(r) - 9, CZ - Math.cos(a) * r);
    }
  }
  for (let j = 0; j < NR - 1; j++) {
    for (let i = 0; i < NA - 1; i++) {
      const a = j * NA + i; // 远
      const b = a + NA; // 近
      // 平地不要；坡脚要一直接到平地底下，差一截就悬空，从高处看山脚会漏出一线天
      if (Math.max(pos[a * 3 + 1], pos[a * 3 + 4], pos[b * 3 + 1], pos[b * 3 + 4]) <= 0) continue;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const ring = [];
  const n0 = pos.length / 3;
  for (const r of [47000, 24000, 12000, 6000, 3500, R0]) {
    for (let i = 0; i <= 96; i++) pos.push(CX + Math.sin((i / 48) * Math.PI) * r, flat(r), CZ - Math.cos((i / 48) * Math.PI) * r);
  }
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 96; i++) {
      const a = n0 + j * 97 + i;
      ring.push(a, a + 97, a + 1, a + 97, a + 98, a + 1);
    }
  }
  idx.unshift(...ring);
  const out = { pos, idx, tint: new Array(pos.length).fill(0) };
  const stone = [0.42, 0.38, 0.3];
  const tile = [0.09, 0.095, 0.1];
  tower(out, -5371, 82, 2295, 6.5, 4.2, 7, 47.5, stone, tile); // 玉峰塔
  tower(out, -3375, 44, 1585, 11.5, 8, 4, 41, [0.2, 0.09, 0.06], [0.24, 0.16, 0.04]); // 佛香阁
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aTint', new THREE.Float32BufferAttribute(out.tint, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    name: 'YmyWestHills',
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
    depthTest: false, // 紧跟着天空画，自己从远往近排好了次序
    depthWrite: false,
    uniforms: {
      uSunDir: shared.uSunDir,
      uSunColor: shared.uSunColor,
      uAmbient: shared.uAmbient,
      uRestore: shared.uRestore,
      uAirSun: { value: air.sun },
      uAirGlow: { value: air.glow },
      uAirAnti: { value: air.anti },
    },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'westhills';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = -9; // 紧跟在天空后面画，园子里的东西再盖上去
  return mesh;
}
