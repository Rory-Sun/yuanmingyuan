import * as THREE from 'three';
import { createNoise2D } from '../../lib/noise.js';
import { groundMaterial } from '../ground.js';
import { J } from './layout.js';

const K = 4; // 遮罩每米几个像素
/**
 * 单通道快速模糊：三遍盒式模糊近似高斯（σ 以像素计）。每遍的开销和半径无关。
 * 画布自带的 blur 滤镜是每画一个形状模糊一次、还在 CPU 上算，几十个形状下来要好几秒
 */
function blurChannel(src, w, h, sigma) {
  if (sigma < 0.5) return src;
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  const a = new Float32Array(src);
  const b = new Float32Array(w * h);
  const inv = 1 / (2 * r + 1);
  const col = new Float32Array(w);
  for (let pass = 0; pass < 3; pass++) {
    // 横向：a → b
    for (let y = 0; y < h; y++) {
      const o = y * w;
      let acc = a[o] * (r + 1);
      for (let x = 1; x <= r; x++) acc += a[o + Math.min(x, w - 1)];
      for (let x = 0; x < w; x++) {
        b[o + x] = acc * inv;
        acc += a[o + Math.min(x + r + 1, w - 1)] - a[o + Math.max(x - r, 0)];
      }
    }
    // 纵向：b → a。一整行一起往下推（每列一个累加器），内存是顺着读的
    for (let x = 0; x < w; x++) col[x] = b[x] * (r + 1);
    for (let y = 1; y <= r; y++) {
      const o = Math.min(y, h - 1) * w;
      for (let x = 0; x < w; x++) col[x] += b[o + x];
    }
    for (let y = 0; y < h; y++) {
      const o = y * w;
      const add = Math.min(y + r + 1, h - 1) * w;
      const sub = Math.max(y - r, 0) * w;
      for (let x = 0; x < w; x++) {
        a[o + x] = col[x] * inv;
        col[x] += b[add + x] - b[sub + x];
      }
    }
  }
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = a[i] + 0.5;
  return out;
}
/** 取 RGBA 里的一个通道 */
const channel = (rgba, n) => {
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = rgba[i * 4];
  return out;
};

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
  const S = J.shou;
  const axisDist = (x, z) => Math.hypot(x - J.x, z - Math.min(1210, Math.max(640, z)));
  const ax = `vec2( ${J.x.toFixed(1)}, clamp( gp.y, 900.0, 1200.0 ) )`;
  return createZoneGround(parent, textures, mainUniforms, pave, {
    patch: J.patch,
    waters: J.waters,
    hills: J.hills,
    bedY: J.bedY,
    // 远处的地形：离中轴三五百米以外起伏起来
    farDist: axisDist,
    farR: [300, 560],
    // 寿山：正大光明殿后的一道土石岗
    extra: (x, z, noise) => {
      const d = Math.hypot((x - S.x) / S.rx, (z - S.z) / S.rz);
      if (d >= 1) return 0;
      const k = 1 - d * d;
      return S.h * k * k * (0.78 + 0.22 * noise.fbm(x * 0.06 + 9, z * 0.06 + 3, 256, 3, 0.5));
    },
    wood: `float gAx = length( gp - ${ax} ) - 60.0;`,
    dist: `float gDist = max( 0.0, length( ( gp - ${ax} ) * vec2( 0.55, 1.0 ) ) - 20.0 );`,
    key: 'ymy-ground-jz',
    coarse: [J.x, 1050],
  });
}

/**
 * 一个景区的地面（中轴、福海各一份）。Z：
 *   patch  细网格和遮罩覆盖的范围 { x0, x1, z0, z1 }
 *   waters 水面：[x0, z0, x1, z1, 圆角] 圆角矩形 | { w, line } 一条河 | { poly } 多边形
 *   lands  画回陆地的形状（湖里的岛），格式同 waters
 *   hills  土山 [{ x, z, rx, rz, h }]；extra(x, z, noise) 另加的地形高度
 *   farDist(x, z) 离景区中心多远，farR = [起, 满]：远处的地形从这个距离开始起伏
 *   wood / dist / key  地面着色器的两段 GLSL（见 ground.js 的 groundMaterial）和程序缓存键
 *   coarse 远处粗网格的中心 [x, z]
 */
export function createZoneGround(parent, textures, mainUniforms, pave, Z) {
  const P = Z.patch;
  const ms = {};
  let t0 = performance.now();
  const lap = (k) => {
    const n = performance.now();
    ms[k] = Math.round(n - t0);
    t0 = n;
  };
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
  // 每张图要的模糊半径（取最大的那个，画完统一模糊一次），和画过的每一块的范围（像素；只在这些范围里模糊 ——
  // 福海那样铺地散在一大片地上的，按一个总外框模糊等于把整片地面模糊一遍）
  const sig = new Map();
  const box = new Map();
  const grow = (key, x0, y0, x1, y1) => {
    if (!box.has(key)) box.set(key, []);
    box.get(key).push([Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)]);
  };
  /** 各块往外扩 m，挨得近的（隔不到 m）并成一块：分开模糊时互相影响不到 */
  const mergeBoxes = (list, m) => {
    let bs = list.map((b) => [b[0] - m, b[1] - m, b[2] + m, b[3] + m]);
    for (let changed = true; changed; ) {
      changed = false;
      const out = [];
      for (const b of bs) {
        const o = out.find((a) => a[0] <= b[2] + m && b[0] <= a[2] + m && a[1] <= b[3] + m && b[1] <= a[3] + m);
        if (o) {
          o[0] = Math.min(o[0], b[0]);
          o[1] = Math.min(o[1], b[1]);
          o[2] = Math.max(o[2], b[2]);
          o[3] = Math.max(o[3], b[3]);
          changed = true;
        } else out.push([...b]);
      }
      bs = out;
    }
    return bs;
  };
  const tools = (g, key = g, color = '#fff') => ({
    rect: (x0, z0, x1, z1) => {
      g.fillStyle = color;
      g.fillRect(PX(x0), PZ(z0), (x1 - x0) * K, (z1 - z0) * K);
      grow(key, PX(x0), PZ(z0), PX(x1), PZ(z1));
    },
    disc: (x, z, r) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(PX(x), PZ(z), r * K, 0, Math.PI * 2);
      g.fill();
      grow(key, PX(x - r), PZ(z - r), PX(x + r), PZ(z + r));
    },
    line: (x0, z0, x1, z1, lw) => {
      g.strokeStyle = color;
      g.lineWidth = lw * K;
      g.beginPath();
      g.moveTo(PX(x0), PZ(z0));
      g.lineTo(PX(x1), PZ(z1));
      g.stroke();
      grow(key, PX(Math.min(x0, x1) - lw), PZ(Math.min(z0, z1) - lw), PX(Math.max(x0, x1) + lw), PZ(Math.max(z0, z1) + lw));
    },
    poly: (pts) => {
      g.fillStyle = color;
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(PX(p[0]), PZ(p[1])) : g.moveTo(PX(p[0]), PZ(p[1]))));
      g.closePath();
      g.fill();
      const xs = pts.map((p) => PX(p[0]));
      const zs = pts.map((p) => PZ(p[1]));
      grow(key, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
    },
    blur: (px) => {
      sig.set(key, Math.max(sig.get(key) || 0, px));
    },
  });

  // ---- 陆地（白）/ 水（黑） ----
  // 岸线本来就要模糊开一米多，用一半的分辨率（每米两个像素）算就够了：模糊的开销少四分之三
  const KL = K / 2;
  const lw = Math.round(w * KL);
  const lh = Math.round(h * KL);
  const cA = document.createElement('canvas');
  cA.width = lw;
  cA.height = lh;
  const gA = cA.getContext('2d', { willReadFrequently: true });
  gA.fillStyle = '#fff';
  gA.fillRect(0, 0, lw, lh);
  gA.fillStyle = '#000';
  gA.strokeStyle = '#000';
  gA.lineCap = 'round';
  gA.lineJoin = 'round';
  const LX = (x) => (x - P.x0) * KL;
  const LZ = (z) => (z - P.z0) * KL;
  const shape = (wt) => {
    gA.beginPath();
    if (Array.isArray(wt)) {
      const [x0, z0, x1, z1, r] = wt;
      gA.roundRect(LX(x0), LZ(z0), (x1 - x0) * KL, (z1 - z0) * KL, r * KL);
      gA.fill();
    } else if (wt.poly) {
      wt.poly.forEach((p, i) => (i ? gA.lineTo(LX(p[0]), LZ(p[1])) : gA.moveTo(LX(p[0]), LZ(p[1]))));
      gA.closePath();
      gA.fill();
    } else {
      // 一条河：沿折线、宽 w
      gA.lineWidth = wt.w * KL;
      wt.line.forEach((p, i) => (i ? gA.lineTo(LX(p[0]), LZ(p[1])) : gA.moveTo(LX(p[0]), LZ(p[1]))));
      gA.stroke();
    }
  };
  for (const wt of Z.waters) shape(wt);
  // 湖里的岛：在水上再画回陆地
  gA.fillStyle = '#fff';
  gA.strokeStyle = '#fff';
  for (const wt of Z.lands || []) shape(wt);
  lap('水面');
  const land = blurChannel(channel(gA.getImageData(0, 0, lw, lh).data, lw * lh), lw, lh, 1.6 * KL);
  lap('水岸模糊');
  /** 0 = 水里，1 = 岸上；岸线附近三四米内平滑过渡 */
  const landAt = (x, z) => {
    const fx = (x - P.x0) * KL - 0.5;
    const fz = (z - P.z0) * KL - 0.5;
    if (fx < 0 || fz < 0 || fx >= lw - 1 || fz >= lh - 1) return 1;
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const o = iz * lw + ix;
    return ((land[o] * (1 - tx) + land[o + 1] * tx) * (1 - tz) + (land[o + lw] * (1 - tx) + land[o + lw + 1] * tx) * tz) / 255;
  };

  // 三张铺地图画在同一张画布的红、绿、蓝三个通道里（"lighter"：各画各的通道，互不覆盖），只读一次像素
  const [, gP] = mk();
  gP.globalCompositeOperation = 'lighter';
  if (pave) pave({ R: tools(gP, 'R', '#f00'), G: tools(gP, 'G', '#0f0'), B: tools(gP, 'B', '#00f') });
  lap('铺地');
  const px = gP.getImageData(0, 0, rw, rh).data;
  const out = new Uint8Array(rw * rh * 4);
  ['R', 'G', 'B'].forEach((key, c) => {
    const list = box.get(key);
    if (!list) return;
    // 只在画过的范围（加上模糊能扩散到的边）里模糊；范围以外本来就是 0
    const s = sig.get(key) || 0;
    const m = Math.ceil(s * 3) + 3;
    for (const b of mergeBoxes(list, m)) {
      const x0 = Math.max(0, Math.floor(b[0]));
      const y0 = Math.max(0, Math.floor(b[1]));
      const x1 = Math.min(rw, Math.ceil(b[2]));
      const y1 = Math.min(rh, Math.ceil(b[3]));
      const sw = x1 - x0;
      const sh = y1 - y0;
      if (sw <= 0 || sh <= 0) continue;
      const sub = new Float32Array(sw * sh);
      for (let y = 0; y < sh; y++) {
        const o = ((y + y0) * rw + x0) * 4 + c;
        for (let x = 0; x < sw; x++) sub[y * sw + x] = px[o + x * 4];
      }
      const d = blurChannel(sub, sw, sh, s);
      for (let y = 0; y < sh; y++) {
        const o = ((y + y0) * rw + x0) * 4 + c;
        for (let x = 0; x < sw; x++) out[o + x * 4] = d[y * sw + x];
      }
    }
  });
  lap('铺地模糊');
  // 透明通道 = 水陆：从半分辨率的岸线图双线性插上来（先按行混合上下两行，再按列插值；水陆到透明度查表）
  const alphaLut = new Uint8Array(256);
  for (let v = 0; v < 256; v++) alphaLut[v] = v > 150 ? 255 : v < 90 ? 0 : Math.round(((v - 90) / 60) * 255);
  const colIx = new Int32Array(rw);
  const colTx = new Float32Array(rw);
  for (let x = 0; x < rw; x++) {
    const fx = Math.min(lw - 1.001, Math.max(0, (x + 0.5) * 0.5 - 0.5));
    colIx[x] = Math.floor(fx);
    colTx[x] = fx - colIx[x];
  }
  const rowMix = new Float32Array(lw);
  for (let y = 0; y < rh; y++) {
    const fz = Math.min(lh - 1.001, Math.max(0, (y + 0.5) * 0.5 - 0.5));
    const iz = Math.floor(fz);
    const tz = fz - iz;
    const oa = iz * lw;
    const ob = oa + lw;
    for (let i = 0; i < lw; i++) rowMix[i] = land[oa + i] + (land[ob + i] - land[oa + i]) * tz;
    const o = y * rw * 4 + 3;
    for (let x = 0; x < rw; x++) {
      const ix = colIx[x];
      out[o + x * 4] = alphaLut[(rowMix[ix] + (rowMix[ix + 1] - rowMix[ix]) * colTx[x] + 0.5) | 0];
    }
  }
  const mask = new THREE.DataTexture(out, rw, rh, THREE.RGBAFormat);
  mask.magFilter = THREE.LinearFilter;
  mask.minFilter = THREE.LinearMipmapLinearFilter;
  mask.generateMipmaps = true;
  mask.anisotropy = 4;
  mask.needsUpdate = true;
  lap('拼图');

  // ---- 地形 ----
  const hillNoise = createNoise2D(23);
  const far = (x, z) => {
    const f = smooth(Z.farR[0], Z.farR[1], Z.farDist(x, z));
    if (f <= 0) return 0;
    return f * (hillNoise.fbm(x * 0.004 + 1.7, z * 0.004 + 4.2, 256, 4, 0.5) * 0.5 + 0.5) * 15;
  };
  const shou = Z.extra ? (x, z) => Z.extra(x, z, hillNoise) : () => 0;
  const hills = (x, z) => {
    let y = 0;
    for (const H of Z.hills) {
      const d = Math.hypot((x - H.x) / H.rx, (z - H.z) / H.rz);
      if (d >= 1) continue;
      const k = 1 - d * d;
      y = Math.max(y, H.h * k * k * (0.8 + 0.2 * hillNoise.fbm(x * 0.05 + 3, z * 0.05 + 11, 256, 3, 0.5)));
    }
    return y;
  };
  const groundY = (x, z) => {
    const a = landAt(x, z);
    if (a < 0.999) return Math.min(0, Z.bedY * (1 - smooth(0.12, 0.62, a)));
    return Math.max(shou(x, z), hills(x, z), far(x, z));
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
  const shaderOpts = { wood: Z.wood, dist: Z.dist, key: Z.key };
  const material = groundMaterial(uniforms, shaderOpts);

  // 远处：粗网格，中间那一块让给细网格（压低一点，免得两层打架）
  const [cx, cz] = Z.coarse;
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
  lap('地形');
  const patch = new THREE.Mesh(fine, material);
  patch.receiveShadow = true;
  patch.castShadow = true;
  patch.matrixAutoUpdate = false;
  parent.add(patch);

  // 同一种地面、但不画湖床：盖在今天已经填平的河道上（月牙河），颜色和四周的地连成一片
  const fillMaterial = () => groundMaterial({ ...uniforms, uGWater: { value: 0 } }, shaderOpts);
  return { ground, patch, material, uniforms, groundY, baseY: groundY, landAt, fillMaterial, ms };
}

/** 水面：一整片平面，湖床以外的部分压在地面底下看不见 */
export function createJzWater(parent, waterMat, Z = J) {
  const P = Z.patch;
  const g = new THREE.PlaneGeometry(P.x1 - P.x0, P.z1 - P.z0, 1, 1).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, waterMat);
  mesh.position.set((P.x0 + P.x1) / 2, Z.waterY, (P.z0 + P.z1) / 2);
  mesh.renderOrder = 2;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
