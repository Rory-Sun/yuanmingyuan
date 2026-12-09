import * as THREE from 'three';
import { createNoise2D } from '../../lib/noise.js';
import { groundMaterial } from '../ground.js';
import { J } from './layout.js';
import { blurChannel, composeMask } from './maskwork.js';
import { vertexNormals } from '../../geo/normals.js';
import MaskWorker from './maskworker.js?worker&inline';

const K = 4; // 遮罩每米几个像素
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
  // 铺地三张图的模糊、和水陆透明通道的拼合交给后台线程（见 maskwork.js）：主线程接着搭房子、种树，景区搭完时等它一下
  const chans = [];
  ['R', 'G', 'B'].forEach((key, c) => {
    if (box.has(key)) chans.push({ c, list: box.get(key), s: sig.get(key) || 0 });
  });
  const fresh = () => ({ px: gP.getImageData(0, 0, rw, rh).data, land: land.slice() });
  const mask = new THREE.DataTexture(null, rw, rh, THREE.RGBAFormat);
  mask.magFilter = THREE.LinearFilter;
  mask.minFilter = THREE.LinearMipmapLinearFilter;
  mask.generateMipmaps = true;
  mask.anisotropy = 4;
  const tw = performance.now();
  const ready = composeAsync({ ...fresh(), rw, rh, lw, lh, chans }, fresh).then((res) => {
    mask.image.data = res.out;
    mask.needsUpdate = true;
    const t0 = performance.timeOrigin + tw;
    // 后台：交出去到主线程拿到结果；后台起、后台完：后台线程收到、算完的时刻（主线程忙着的时候结果要等它空下来才拿得到）
    Object.assign(ms, res.ms, { 后台: Math.round(performance.now() - tw), 区: res.area }, res.at && { 后台起: Math.round(res.at[0] - t0), 后台完: Math.round(res.at[1] - t0) });
  });
  lap('交后台');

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
  const coarse = gridGeometry(cx - 1300, cz - 1300, 2600, 2600, 150, 150, (x, z) => {
    const inside = x > P.x0 && x < P.x1 && z > P.z0 && z < P.z1;
    const deep = x > P.x0 + 20 && x < P.x1 - 20 && z > P.z0 + 20 && z < P.z1 - 20;
    return deep ? -6 : inside ? -0.4 : far(x, z);
  });
  const ground = new THREE.Mesh(coarse, material);
  ground.receiveShadow = true;
  ground.matrixAutoUpdate = false;
  parent.add(ground);

  const STEP = 2;
  const nx = Math.round(w / STEP);
  const nz = Math.round(h / STEP);
  const fine = gridGeometry(P.x0, P.z0, w, h, nx, nz, groundY);
  lap('地形');
  const patch = new THREE.Mesh(fine, material);
  patch.receiveShadow = true;
  patch.castShadow = true;
  patch.matrixAutoUpdate = false;
  parent.add(patch);

  // 同一种地面、但不画湖床：盖在今天已经填平的河道上（月牙河），颜色和四周的地连成一片
  const fillMaterial = () => groundMaterial({ ...uniforms, uGWater: { value: 0 } }, shaderOpts);
  return { ground, patch, material, uniforms, groundY, baseY: groundY, landAt, fillMaterial, ms, ready };
}

// 常驻的后台线程（见 maskworker.js）。开不了（浏览器不让）或者出过错，就一直在主线程上算
const pool = { w: null, failed: false, next: 1, wait: new Map() };
function maskWorker() {
  if (pool.w || pool.failed) return pool.w;
  try {
    pool.w = new MaskWorker();
  } catch {
    pool.failed = true;
    return null;
  }
  pool.w.onmessage = (e) => {
    const cb = pool.wait.get(e.data.id);
    pool.wait.delete(e.data.id);
    cb?.ok(e.data);
  };
  const broken = (e) => {
    e?.preventDefault?.();
    pool.failed = true;
    pool.w?.terminate();
    pool.w = null;
    for (const cb of pool.wait.values()) cb.fail();
    pool.wait.clear();
  };
  pool.w.onerror = broken;
  pool.w.onmessageerror = broken;
  return pool.w;
}
/** 页面打开、西洋楼搭好以后先把后台线程开好：第一次切景区时不用再等它起来 */
export function warmMaskWorker() {
  maskWorker();
}

/**
 * 在后台线程里拼地面遮罩（maskwork.js 的 composeMask）。后台线程用不了、或者中途出了错，就在主线程上照算一遍：
 * 交给后台线程的像素和岸线图缓冲区已经转交出去了，所以要 fresh() 重新取一份
 */
function composeAsync(job, fresh) {
  const w = maskWorker();
  if (!w) return Promise.resolve(composeMask(job));
  return new Promise((resolve) => {
    const id = pool.next++;
    let settled = false;
    let timer = 0;
    const settle = (res) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      pool.wait.delete(id);
      resolve(res);
    };
    const local = () => {
      if (!settled) settle(composeMask({ ...job, ...fresh() }));
    };
    pool.wait.set(id, { ok: settle, fail: local });
    timer = setTimeout(local, 30000); // 后台线程迟迟不回话（不该发生）：别让景区一直搭不完
    try {
      w.postMessage({ id, job }, [job.px.buffer, job.land.buffer]);
    } catch {
      local();
    }
  });
}

/**
 * 一张规则网格的地面：左上角 (x0, z0)，w × h 米，分成 nx × nz 格；heightAt(x, z) 给每个顶点的高度。
 * 顶点、三角形的排法和 uv 都和 three 的 PlaneGeometry 转平（rotateX(-π/2)）以后一样，法线同 computeVertexNormals。
 * 直接写进类型化数组：PlaneGeometry 先建平面、再转平、再平移、再算法线，十几万个顶点光这几步就要三百毫秒
 */
function gridGeometry(x0, z0, w, h, nx, nz, heightAt) {
  const gx = nx + 1;
  const gz = nz + 1;
  const n = gx * gz;
  const pos = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const sw = w / nx;
  const sh = h / nz;
  for (let iz = 0, o = 0, u = 0; iz < gz; iz++) {
    const z = z0 + iz * sh;
    for (let ix = 0; ix < gx; ix++, o += 3, u += 2) {
      const x = x0 + ix * sw;
      pos[o] = x;
      pos[o + 1] = heightAt(x, z);
      pos[o + 2] = z;
      uv[u] = ix / nx;
      uv[u + 1] = 1 - iz / nz;
    }
  }
  const idx = n > 65535 ? new Uint32Array(nx * nz * 6) : new Uint16Array(nx * nz * 6);
  for (let iz = 0, k = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = ix + gx * iz;
      const b = ix + gx * (iz + 1);
      const c = ix + 1 + gx * (iz + 1);
      const d = ix + 1 + gx * iz;
      idx[k++] = a;
      idx[k++] = b;
      idx[k++] = d;
      idx[k++] = b;
      idx[k++] = c;
      idx[k++] = d;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(vertexNormals(pos, idx), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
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
