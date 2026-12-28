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
const SEC = 8; // 按方位切成几个扇区，镜头朝着哪几个就画哪几个（每个 71 列）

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
  // 山大多在镜头的远裁剪面（2600 米）以外：压到最远处，免得被裁掉。园子里的东西都画完了才轮到它（见下面的 renderOrder），只补还空着的像素。
  // 万寿山就在园子西边，落在 2600 米以内的照真实的远近算：不然园子的地面铺到它背后，反把它盖住，只剩山顶的佛香阁悬着
  gl_Position.z = aTint.r < -0.5 ? gl_Position.w : min( gl_Position.z, gl_Position.w );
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
  // 近的山（三四公里外的万寿山，高出平地才五十来米）只化掉山脚一截，不然整座山没了，山顶的佛香阁悬在雾上
  float foot = smoothstep( 0.0, mix( 30.0, 70.0, smoothstep( 4500.0, 10000.0, d ) ), vW.y );
  float plain = ( 1.0 - foot ) * smoothstep( 1250.0, 2300.0, d );
  // 十来公里外的山，霾从半山腰就渐渐浓起来，越往山脚越看不清（照仰角算：同样高的山，越远看着越矮，化掉的越多）
  float mist = exp( - max( vW.y, 0.0 ) / ( d * 0.013 ) ) * mix( 0.55, 1.0, smoothstep( 4500.0, 9000.0, d ) );
  k = mix( k, vec3( 1.0 ), max( plain, mist ) );
  // 平原一直铺到天边：天空贴着地平线的那几度也是这个雾色（见 environment.js 的 HORIZON_HAZE），接得上。
  // 山脚底下已经垫着平原：山只管自己露出来的部分，两层半透的叠在一起会显出一道边
  float far = vT.r < - 0.5 ? 1.0 : foot;
  float side = dot( dir, uAirSun.xz ) * 0.5 + 0.5;
  side *= side * side;
  vec3 fog = mix( uAirAnti, uAirGlow, side );
  gl_FragColor = vec4( mix( col, fog * mix( mix( vec3( 0.72, 0.9, 1.12 ), vec3( 0.86, 0.8, 0.7 ), side ), vec3( 1.0 ), k * k ), k ), far ); // 薄霾的颜色同 core/atmosphere.js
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
  const taper = (i) => THREE.MathUtils.smoothstep(Math.min(i, NA - 1 - i), 0, 26); // 表的两头（各约八度）收平：不然从高处看，山在那儿一刀切齐
  // 北面、东北面（方位 318° 往东）九公里以内是平原，数据里那几个二十来米的小包多半是今天的楼群和土堆：不去掉，从高处看是一个山头悬在雾里
  const iN = Math.round(((318 - A0) / (A1 - A0)) * (NA - 1));
  const H = (j, i) => (i > iN && R0 * q ** j < 9000 ? 0 : (bin.charCodeAt(j * NA + i) / 255) ** 2 * HM * taper(i));
  // 平地的高度：地球是弯的，越远越低（系数里扣掉了大气折射）
  const flat = (r) => -3 - (r * r * 0.87) / 12742000;
  const pos = [];
  const cells = []; // 每一圈、每个扇区各自的三角形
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
  const per = (NA - 1) / SEC;
  for (let j = 0; j < NR - 1; j++) {
    for (let i = 0; i < NA - 1; i++) {
      if (i % per === 0) cells.push([]);
      const idx = cells[cells.length - 1];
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
  const out = { pos, idx: [], tint: new Array(pos.length).fill(0) };
  const stone = [0.42, 0.38, 0.3];
  const tile = [0.09, 0.095, 0.1];
  out.tint.fill(-1, n0 * 3); // 平原的记号
  tower(out, -5371, 82, 2295, 6.5, 4.2, 7, 47.5, stone, tile); // 玉峰塔
  tower(out, -3375, 44, 1585, 11.5, 8, 4, 41, [0.2, 0.09, 0.06], [0.24, 0.16, 0.04]); // 佛香阁
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aTint', new THREE.Float32BufferAttribute(out.tint, 3));
  const all = [ring, ...cells, out.idx].map((a) => new Uint32Array(a));
  const index = new THREE.BufferAttribute(new Uint32Array(all.reduce((s, a) => s + a.length, 0)), 1);
  index.setUsage(THREE.DynamicDrawUsage);
  geo.setIndex(index);
  // 先后次序是：平原、山从远到近一圈一圈、塔
  const fill = (s0, s1) => {
    let at = 0;
    all.forEach((a, i) => {
      const s = (i - 1) % SEC;
      if (i > 0 && i < all.length - 1 && (s < s0 || s > s1)) return;
      index.array.set(a, at);
      at += a.length;
    });
    index.clearUpdateRanges();
    index.addUpdateRange(0, at);
    index.needsUpdate = true;
    geo.setDrawRange(0, at);
  };
  fill(0, SEC - 1);
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    name: 'YmyWestHills',
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
    depthWrite: false, // 自己从远往近排好了次序
    blending: THREE.CustomBlending, // 只有天边的平原是半透的。不标 transparent：还得排在天空后面、树和水之前画（这种混合默认就是按 alpha 盖上去）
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
  mesh.renderOrder = 91; // 紧跟在天空后面画

  // 每个扇区四周取几个点（弧的中段往外多取一点）：全都在镜头左边界以左、或右边界以右，这个扇区就看不见。
  // 高低两头对称着取，水面倒影那台倒过来的镜头结果一样，两边共用
  const probe = Array.from({ length: SEC }, (_, s) =>
    [R0 * 0.98, 5000, 15000, R1].flatMap((r) =>
      [0, 0.5, 1].flatMap((f) => {
        const a = ((A0 + ((A1 - A0) * (s + f)) / SEC) * Math.PI) / 180;
        const q = f === 0.5 ? r * 1.02 : r;
        return [-HM, HM].map((y) => new THREE.Vector4(CX + Math.sin(a) * q, y, CZ - Math.cos(a) * q, 1));
      }),
    ),
  );
  const m = new THREE.Matrix4();
  const p = new THREE.Vector4();
  let now = '0,' + (SEC - 1);
  /** 画之前调一次。cam 不给就是朝哪面都画 */
  mesh.userData.face = (cam) => {
    let s0 = 0;
    let s1 = SEC - 1;
    if (cam) {
      cam.updateMatrixWorld();
      m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const seen = probe.map((ps) => {
        let left = true;
        let right = true;
        for (const v of ps) {
          p.copy(v).applyMatrix4(m);
          if (p.x > -p.w) left = false;
          if (p.x < p.w) right = false;
        }
        return !left && !right;
      });
      s0 = seen.indexOf(true);
      s1 = seen.lastIndexOf(true);
    }
    if (now === s0 + ',' + s1) return;
    now = s0 + ',' + s1;
    if (s0 < 0) geo.setDrawRange(0, all[0].length); // 山都在背后：只剩平原
    else fill(s0, s1);
  };
  return mesh;
}
