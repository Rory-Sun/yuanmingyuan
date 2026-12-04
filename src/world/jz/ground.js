import * as THREE from 'three';
import { createNoise2D } from '../../lib/noise.js';
import { groundMaterial } from '../ground.js';
import { J } from './layout.js';

const K = 4; // 遮罩每米几个像素
const smooth = (a, b, t) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/**
 * 中轴这一片的地面：湖、岛、土岗都在这里。
 * 水岸是"画"出来的：把水面的轮廓画在画布上、模糊几个像素，这张图既是着色器里的湖床遮罩，也是地形的高度来源 ——
 * 岸线只有一份，地形和颜色不会对不上。
 * pave(draw)：各组建筑把自己的铺地画进来（draw 提供 rect / disc / line，R = 砖石墁地，G = 打理过的草地，B = 今天踩出来的土路）
 */
export function createJzGround(parent, textures, mainUniforms, pave) {
  const P = J.patch;
  const w = P.x1 - P.x0;
  const h = P.z1 - P.z0;
  const rw = Math.round(w * K);
  const rh = Math.round(h * K);
  const mk = (fill = '#000') => {
    const c = document.createElement('canvas');
    c.width = rw;
    c.height = rh;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = fill;
    g.fillRect(0, 0, rw, rh);
    g.fillStyle = '#fff';
    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    return [c, g];
  };
  const PX = (x) => (x - P.x0) * K;
  const PZ = (z) => (z - P.z0) * K;
  const tools = (g) => ({
    rect: (x0, z0, x1, z1) => g.fillRect(PX(x0), PZ(z0), (x1 - x0) * K, (z1 - z0) * K),
    disc: (x, z, r) => {
      g.beginPath();
      g.arc(PX(x), PZ(z), r * K, 0, Math.PI * 2);
      g.fill();
    },
    line: (x0, z0, x1, z1, lw) => {
      g.lineWidth = lw * K;
      g.beginPath();
      g.moveTo(PX(x0), PZ(z0));
      g.lineTo(PX(x1), PZ(z1));
      g.stroke();
    },
    poly: (pts) => {
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(PX(p[0]), PZ(p[1])) : g.moveTo(PX(p[0]), PZ(p[1]))));
      g.closePath();
      g.fill();
    },
    blur: (px) => {
      g.filter = px ? `blur(${px}px)` : 'none';
    },
  });

  // ---- 陆地（白）/ 水（黑） ----
  const [cA, gA] = mk('#fff');
  gA.filter = `blur(${1.6 * K}px)`;
  gA.fillStyle = '#000';
  gA.strokeStyle = '#000';
  for (const wt of J.waters) {
    gA.beginPath();
    if (Array.isArray(wt)) {
      const [x0, z0, x1, z1, r] = wt;
      gA.roundRect(PX(x0), PZ(z0), (x1 - x0) * K, (z1 - z0) * K, r * K);
      gA.fill();
    } else {
      // 一条河：沿折线、宽 w
      gA.lineWidth = wt.w * K;
      wt.line.forEach((p, i) => (i ? gA.lineTo(PX(p[0]), PZ(p[1])) : gA.moveTo(PX(p[0]), PZ(p[1]))));
      gA.stroke();
    }
  }
  const dA = gA.getImageData(0, 0, rw, rh).data;
  const land = new Uint8Array(rw * rh);
  for (let i = 0; i < rw * rh; i++) land[i] = dA[i * 4];
  /** 0 = 水里，1 = 岸上；岸线附近三四米内平滑过渡 */
  const landAt = (x, z) => {
    const fx = (x - P.x0) * K - 0.5;
    const fz = (z - P.z0) * K - 0.5;
    if (fx < 0 || fz < 0 || fx >= rw - 1 || fz >= rh - 1) return 1;
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const o = iz * rw + ix;
    return ((land[o] * (1 - tx) + land[o + 1] * tx) * (1 - tz) + (land[o + rw] * (1 - tx) + land[o + rw + 1] * tx) * tz) / 255;
  };

  const [cR, gR] = mk();
  const [cG, gG] = mk();
  const [cB, gB] = mk();
  if (pave) pave({ R: tools(gR), G: tools(gG), B: tools(gB) });
  const dR = gR.getImageData(0, 0, rw, rh).data;
  const dG = gG.getImageData(0, 0, rw, rh).data;
  const dB = gB.getImageData(0, 0, rw, rh).data;
  const out = new Uint8Array(rw * rh * 4);
  for (let i = 0; i < rw * rh; i++) {
    out[i * 4] = dR[i * 4];
    out[i * 4 + 1] = dG[i * 4];
    out[i * 4 + 2] = dB[i * 4];
    out[i * 4 + 3] = land[i] > 150 ? 255 : land[i] < 90 ? 0 : Math.round(((land[i] - 90) / 60) * 255);
  }
  const mask = new THREE.DataTexture(out, rw, rh, THREE.RGBAFormat);
  mask.magFilter = THREE.LinearFilter;
  mask.minFilter = THREE.LinearMipmapLinearFilter;
  mask.generateMipmaps = true;
  mask.anisotropy = 4;
  mask.needsUpdate = true;

  // ---- 地形 ----
  const hillNoise = createNoise2D(23);
  const S = J.shou;
  const axisDist = (x, z) => Math.hypot(x - J.x, z - Math.min(1210, Math.max(820, z)));
  const far = (x, z) => {
    const f = smooth(250, 520, axisDist(x, z));
    if (f <= 0) return 0;
    return f * (hillNoise.fbm(x * 0.004 + 1.7, z * 0.004 + 4.2, 256, 4, 0.5) * 0.5 + 0.5) * 15;
  };
  const shou = (x, z) => {
    const d = Math.hypot((x - S.x) / S.rx, (z - S.z) / S.rz);
    if (d >= 1) return 0;
    const k = 1 - d * d;
    return S.h * k * k * (0.78 + 0.22 * hillNoise.fbm(x * 0.06 + 9, z * 0.06 + 3, 256, 3, 0.5));
  };
  const groundY = (x, z) => {
    const a = landAt(x, z);
    if (a < 0.999) return Math.min(0, J.bedY * (1 - smooth(0.12, 0.62, a)));
    return Math.max(shou(x, z), far(x, z));
  };

  const uniforms = {
    uGDetail: { value: textures.ground },
    uGMask: { value: mask },
    uGroundP: mainUniforms.uGroundP,
    uGRect: { value: new THREE.Vector4(P.x0, P.z0, 1 / w, 1 / h) },
    uGFore: { value: -1e6 },
    uGAxis: { value: 0 },
    uGPave: { value: new THREE.Vector3(0.36, 0.365, 0.36) }, // 城砖墁地：青灰
    uGWater: { value: 1 },
  };
  const ax = `vec2( ${J.x.toFixed(1)}, clamp( gp.y, 900.0, 1200.0 ) )`;
  const material = groundMaterial(uniforms, {
    wood: `float gAx = length( gp - ${ax} ) - 60.0;`,
    dist: `float gDist = max( 0.0, length( ( gp - ${ax} ) * vec2( 0.55, 1.0 ) ) - 20.0 );`,
    key: 'ymy-ground-jz',
  });

  // 远处：粗网格，中间那一块让给细网格（压低一点，免得两层打架）
  const cx = J.x;
  const cz = 1050;
  const coarse = new THREE.PlaneGeometry(2600, 2600, 150, 150).rotateX(-Math.PI / 2).translate(cx, 0, cz);
  const cp = coarse.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i);
    const z = cp.getZ(i);
    const inside = x > P.x0 && x < P.x1 && z > P.z0 && z < P.z1;
    const deep = x > P.x0 + 20 && x < P.x1 - 20 && z > P.z0 + 20 && z < P.z1 - 20;
    cp.setY(i, deep ? -6 : inside ? -0.4 : far(x, z));
  }
  coarse.computeVertexNormals();
  const ground = new THREE.Mesh(coarse, material);
  ground.receiveShadow = true;
  ground.matrixAutoUpdate = false;
  parent.add(ground);

  const STEP = 2;
  const nx = Math.round(w / STEP);
  const nz = Math.round(h / STEP);
  const fine = new THREE.PlaneGeometry(w, h, nx, nz).rotateX(-Math.PI / 2).translate((P.x0 + P.x1) / 2, 0, (P.z0 + P.z1) / 2);
  const fp = fine.attributes.position;
  for (let i = 0; i < fp.count; i++) fp.setY(i, groundY(fp.getX(i), fp.getZ(i)));
  fine.computeVertexNormals();
  const patch = new THREE.Mesh(fine, material);
  patch.receiveShadow = true;
  patch.castShadow = true;
  patch.matrixAutoUpdate = false;
  parent.add(patch);

  return { ground, patch, material, uniforms, groundY, baseY: groundY, landAt };
}

/** 水面：一整片平面，湖床以外的部分压在地面底下看不见 */
export function createJzWater(parent, waterMat) {
  const P = J.patch;
  const g = new THREE.PlaneGeometry(P.x1 - P.x0, P.z1 - P.z0, 1, 1).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, waterMat);
  mesh.position.set((P.x0 + P.x1) / 2, J.waterY, (P.z0 + P.z1) / 2);
  mesh.renderOrder = 2;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
