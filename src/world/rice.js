import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG } from '../lib/rng.js';
import { shared } from '../core/shared.js';

/**
 * 稻田（北部景区的映水兰香、澹泊宁静、多稼如云，和北远山村）：田埂围着一块灌了水的田，稻子抽了穗。
 * 【依据】这几处盛时是田，"稻田彌望"、"鱗塍參差"都写在诗序里；《四十景图》上画着一格格的田。
 * 【推定】每块多大、行距株距（照北方插秧的通常做法：行距八寸、株距六寸上下）、正灌浆抽穗的时令。
 *
 * 远近两种画法接起来：
 *   远处 —— 水面上叠几层薄片，每层只留下稻丛在那个高度的断面（见 materials/patch.js 的 Y_RICE）；
 *   脚边八米以内 —— 一丛丛真的稻子，跟着镜头走，薄片在这个圈里让开。
 */
const NEAR = 8; // 米
const CELL = [0.2, 0.27]; // 株距、行距（和 patch.js 的 Y_RICE 一致）
const MAX_PLOTS = 9;
const SMAX = 0.7; // 稻子多高
const RIM = 0.35; // 田埂在自己这一格里占多宽（两格合起来是一道埂）
const DYKE = new THREE.Color(0.86, 1.2, 0.72); // 埂上长着草

function stackGeometry() {
  const flat = [1, 0.82, 0.66, 0.48, 0.3, 0.12].map((y) => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, y, 0));
  // 四边立着的稻秆
  const side = [0, 1, 2, 3].map((k) => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0.499).rotateY((k * Math.PI) / 2));
  const g = mergeGeometries([...side, ...flat]);
  g.deleteAttribute('uv');
  g.userData.whole = true; // 不参加精简：几片叠着的薄片，收掉哪一片都不对
  return g;
}

/** 一块田：中心 (x, z)，地面高 y，朝向 ry，连田埂 w × d 米 */
export function ricePlot(b, pieces, { x, y, z, ry, w, d }) {
  const iw = w - 2 * RIM;
  const id = d - 2 * RIM;
  const o = { plain: true, noShadow: true };
  b.at({ x, y, z, ry }, (c) => {
    for (const s of [-1, 1]) {
      c.box(w, 0.62, RIM, { y: -0.32, z: s * (d - RIM) * 0.5, mat: 'earth', tint: DYKE, ...o });
      c.box(RIM, 0.62, id, { y: -0.32, x: s * (w - RIM) * 0.5, mat: 'earth', tint: DYKE, ...o });
    }
    c.box(iw, 0.5, id, { y: -0.35, mat: 'paddyWater', ...o });
    c.add(pieces.geo('rice-stack', stackGeometry), { y: 0.14, sx: iw - 0.1, sy: SMAX, sz: id - 0.1, mat: 'rice', noShadow: true });
  });
  (pieces.plots ||= []).push({ x, z, y: y + 0.15, hw: iw / 2 - 0.05, hd: id / 2 - 0.05, ry });
}

/** 一丛：八片叶子往外披，三枝穗子垂着 */
function hillGeometry() {
  const rng = new RNG(5521);
  const pos = [];
  const aux = []; // x：0 叶 1 穗  y：沿叶子从根到尖
  const idx = [];
  const strip = (a, lean, hgt, wid, ear, droop) => {
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const base = pos.length / 3;
    const pts = ear ? [0, 0.72, 0.9, 1] : [0, 0.5, 0.8, 1];
    pts.forEach((t, i) => {
      const out = 0.03 + lean * t * t;
      const y = hgt * (t - droop * Math.max(0, t - 0.6) ** 2 * 6);
      const hw = wid * (ear ? [0.25, 0.35, 1, 0.4][i] : [0.7, 1, 0.62, 0][i]);
      pos.push(ca * out - sa * hw, y, sa * out + ca * hw, ca * out + sa * hw, y, sa * out - ca * hw);
      const e = ear && t > 0.7 ? 1 : 0;
      aux.push(e, t, e, t);
      if (i) idx.push(base + i * 2 - 2, base + i * 2 - 1, base + i * 2 + 1, base + i * 2 - 2, base + i * 2 + 1, base + i * 2);
    });
  };
  for (let k = 0; k < 8; k++) strip((k / 8) * 6.283 + rng.range(-0.3, 0.3), rng.range(0.07, 0.26), rng.range(0.7, 0.98), 0.0068, false, rng.range(0.02, 0.32));
  for (let k = 0; k < 3; k++) strip((k / 3) * 6.283 + rng.range(-0.5, 0.5), rng.range(0.11, 0.2), rng.range(0.98, 1.06), 0.0085, true, rng.range(0.24, 0.42)); // 灌了浆的穗子是弯下去的
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(aux, 2));
  g.setIndex(idx);
  const cells = [];
  const nx = Math.ceil(NEAR / CELL[0]);
  const nz = Math.ceil(NEAR / CELL[1]);
  for (let i = -nx; i <= nx; i++) for (let j = -nz; j <= nz; j++) if (Math.hypot(i * CELL[0], j * CELL[1]) < NEAR * 1.02) cells.push(i, j);
  g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(cells), 2));
  g.instanceCount = cells.length / 2;
  return g;
}

/** 脚边的稻丛。plots：ricePlot 登记下来的田（同一个景区里朝向都一样） */
export function createRice(parent, plots) {
  const ry = plots[0].ry;
  const [cs, sn] = [Math.cos(ry), Math.sin(ry)];
  // 转到田的格网里：u 沿行、v 跨行
  const local = plots.map((p) => ({ u: p.x * cs - p.z * sn, v: p.x * sn + p.z * cs, hw: p.hw, hd: p.hd, y: p.y }));
  const uniforms = {
    uRPlot: { value: Array.from({ length: MAX_PLOTS }, () => new THREE.Vector4()) },
    uRY: { value: new Float32Array(MAX_PLOTS) },
    uRAt: { value: new THREE.Vector4(0, 0, cs, sn) }, // 镜头所在的格子；格网的转角
    uRiceNear: shared.uRiceNear,
    uTime: shared.uTime,
    uAmbient: shared.uAmbient,
  };
  const geo = hillGeometry();
  const count = geo.instanceCount;
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 aPart;
        attribute vec2 aCell;
        uniform vec4 uRPlot[ ${MAX_PLOTS} ];
        uniform float uRY[ ${MAX_PLOTS} ];
        uniform vec4 uRAt;
        uniform float uRiceNear;
        uniform float uTime;
        varying vec3 vRCol;
        float rHash( vec2 p ) {
          vec3 q = fract( p.xyx * vec3( 0.1031, 0.1030, 0.0973 ) );
          q += dot( q, q.yzx + 33.33 );
          return fract( ( q.x + q.y ) * q.z );
        }`)
      .replace('#include <beginnormal_vertex>', `
        vec2 rI = uRAt.xy + aCell;
        vec2 rK = mod( rI, 256.0 );
        float rA = rHash( rK );
        float rB = rHash( rK + 91.0 );
        vec2 rP = ( rI + 0.5 + ( vec2( rA, fract( rA * 57.3 ) ) - 0.5 ) * 0.28 ) * vec2( ${CELL[0]}, ${CELL[1]} );
        float rY = 0.0;
        float rS = 0.0;
        for ( int i = 0; i < ${MAX_PLOTS}; i ++ ) {
          vec2 q = abs( rP - uRPlot[ i ].xy );
          if ( q.x < uRPlot[ i ].z && q.y < uRPlot[ i ].w ) { rY = uRY[ i ]; rS = 1.0; }
        }
        vec2 rW = vec2( rP.x * uRAt.z + rP.y * uRAt.w, rP.y * uRAt.z - rP.x * uRAt.w );
        rS *= 1.0 - smoothstep( 0.92, 1.0, length( rW - cameraPosition.xz ) / max( uRiceNear, 0.01 ) );
        rS *= step( 0.5, uRiceNear );
        float rT = rB * 6.2832;
        vec2 rR = vec2( cos( rT ), sin( rT ) );
        vec3 rQ = vec3( rR.x * position.x - rR.y * position.z, position.y, rR.y * position.x + rR.x * position.z );
        vec3 objectNormal = normalize( vec3( rQ.x * 1.6, 0.75, rQ.z * 1.6 ) );
        vec3 rLeaf = mix( vec3( 0.062, 0.105, 0.022 ), vec3( 0.158, 0.19, 0.05 ), aPart.y * 0.65 + 0.35 * fract( rB * 17.3 ) );
        vRCol = mix( rLeaf, mix( vec3( 0.17, 0.205, 0.064 ), vec3( 0.235, 0.24, 0.082 ), rA ), aPart.x ) * mix( 0.32, 1.12, smoothstep( 0.0, 0.8, position.y ) );`)
      .replace('#include <begin_vertex>', `
        float rH = ${SMAX} * mix( 0.86, 1.1, rA ) * rS;
        float rSw = ( sin( uTime * 1.5 + rW.x * 0.7 + rW.y * 0.5 ) + 0.5 * sin( uTime * 2.7 + rW.x * 1.9 ) ) * 0.035 * position.y * position.y * rS;
        vec3 transformed = vec3( rW.x + rQ.x * 1.15 * rS + rSw, rY + rQ.y * rH, rW.y + rQ.z * 1.15 * rS + rSw * 0.6 );`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uAmbient;\nvarying vec3 vRCol;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = vRCol;\ntotalEmissiveRadiance += vRCol * uAmbient * 0.9;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );'); // 背面也按朝上算，不然一半叶子是黑的
  };
  mat.customProgramCacheKey = () => 'ymy-rice';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'rice';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  let grown = 0;
  return {
    mesh,
    setProgress(p) {
      grown = THREE.MathUtils.smoothstep(p, 0.7, 0.82); // 田先升起来，脚边的再长
    },
    /** 每帧：镜头在哪几块田边上，把那几块交给着色器；离得远或者飞得高，一丛也不画 */
    update(camera) {
      const e = camera.matrixWorld.elements;
      const u = e[12] * cs - e[14] * sn;
      const v = e[12] * sn + e[14] * cs;
      const close = local
        .map((p) => [Math.hypot(Math.max(0, Math.abs(u - p.u) - p.hw), Math.max(0, Math.abs(v - p.v) - p.hd)), p])
        .filter(([d]) => d < NEAR)
        .sort((a, b) => a[0] - b[0])
        .slice(0, MAX_PLOTS);
      const up = close.length ? e[13] - close[0][1].y : 99;
      const r = NEAR * grown * (1 - THREE.MathUtils.smoothstep(up, 5, 9));
      shared.uRiceNear.value = r;
      mesh.visible = r > 0.5;
      geo.instanceCount = count;
      if (!mesh.visible) return;
      for (let i = 0; i < MAX_PLOTS; i++) {
        const p = close[i]?.[1];
        if (p) uniforms.uRPlot.value[i].set(p.u, p.v, p.hw, p.hd);
        else uniforms.uRPlot.value[i].set(1e6, 1e6, 0, 0);
        uniforms.uRY.value[i] = p ? p.y : 0;
      }
      uniforms.uRAt.value.x = Math.floor(u / CELL[0]);
      uniforms.uRAt.value.y = Math.floor(v / CELL[1]);
    },
  };
}
