import { createNoise2D } from '../lib/noise.js';

// 程序贴图的数据生成：纯计算，不碰 three 也不碰页面，所以既能在主线程跑，也能放进后台线程（见 textures.worker.js）。
// 细节贴图统一格式：RG = 高度场梯度（用于凹凸），B = 斑驳度，A = 附加遮罩。返回 RGBA 的 Uint8Array。

// 高度场 → 梯度（首尾相接），并归一化到大致 ±1
function packGradient(H, size, B, A) {
  const n = size * size;
  const gx = new Float32Array(n);
  const gy = new Float32Array(n);
  let sq = 0;
  for (let y = 0; y < size; y++) {
    const ym = ((y + size - 1) % size) * size;
    const yp = ((y + 1) % size) * size;
    const yc = y * size;
    for (let x = 0; x < size; x++) {
      const xm = (x + size - 1) % size;
      const xp = (x + 1) % size;
      const i = yc + x;
      gx[i] = (H[yc + xp] - H[yc + xm]) * 0.5;
      gy[i] = (H[yp + x] - H[ym + x]) * 0.5;
      sq += gx[i] * gx[i] + gy[i] * gy[i];
    }
  }
  const rms = Math.sqrt(sq / (2 * n)) || 1e-6;
  const k = 1 / (3.2 * rms);
  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    data[i * 4] = Math.max(0, Math.min(255, Math.round((gx[i] * k * 0.5 + 0.5) * 255)));
    data[i * 4 + 1] = Math.max(0, Math.min(255, Math.round((gy[i] * k * 0.5 + 0.5) * 255)));
    data[i * 4 + 2] = Math.max(0, Math.min(255, Math.round(B[i] * 255)));
    data[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(A[i] * 255)));
  }
  return data;
}

// 变化缓慢的噪声层（石纹、斑驳）用不着逐像素算：按一半分辨率算好，用的时候双线性插值（首尾相接）。
// 贴图是启动时现算的，这样能省下一多半时间，肉眼看不出差别
function halfField(size, fn) {
  const h = size >> 1;
  const F = new Float32Array(h * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) F[y * h + x] = fn(x / h, y / h);
  return (x, y) => {
    const x0 = x >> 1;
    const y0 = y >> 1;
    const x1 = x0 + 1 === h ? 0 : x0 + 1;
    const y1 = y0 + 1 === h ? 0 : y0 + 1;
    const fx = (x & 1) * 0.5;
    const fy = (y & 1) * 0.5;
    const a = F[y0 * h + x0] + (F[y0 * h + x1] - F[y0 * h + x0]) * fx;
    const b = F[y1 * h + x0] + (F[y1 * h + x1] - F[y1 * h + x0]) * fx;
    return a + (b - a) * fy;
  };
}

// 汉白玉 / 石材：细颗粒 + 凹坑 + 隐约石纹
export function stoneData(size = 512) {
  const nz = createNoise2D(11);
  const n = size * size;
  const H = new Float32Array(n);
  const M = new Float32Array(n);
  const C = new Float32Array(n);
  const medF = halfField(size, (u, v) => nz.fbm(u * 4 + 5.2, v * 4 + 1.3, 4, 4, 0.5));
  const veinF = halfField(size, (u, v) => nz.fbm(u * 3 + 7.7, v * 3 + 2.2, 3, 5, 0.6));
  const mottleF = halfField(size, (u, v) => nz.fbm(u * 3 + 31.4, v * 3 + 12.9, 3, 5, 0.55));
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const fine = nz.fbm(u * 16, v * 16, 16, 5, 0.55);
      const med = medF(x, y);
      const pit = Math.max(0, nz.noise(u * 64 + 9.1, v * 64 + 3.3, 64, 64) - 0.42);
      const vein = 1 - Math.abs(veinF(x, y));
      const veinMask = Math.pow(Math.max(0, vein - 0.86) / 0.14, 2);
      H[i] = fine * 0.5 + med * 0.4 - pit * 1.4 - veinMask * 0.3;
      M[i] = Math.max(0, Math.min(1, mottleF(x, y) * 0.75 + 0.5));
      C[i] = veinMask;
    }
  }
  return packGradient(H, size, M, C);
}

// 地面：草与土的细碎起伏
export function groundData(size = 512) {
  const nz = createNoise2D(29);
  const n = size * size;
  const H = new Float32Array(n);
  const M = new Float32Array(n);
  const S = new Float32Array(n);
  const clumpF = halfField(size, (u, v) => nz.fbm(u * 6 + 2.7, v * 6 + 8.1, 6, 4, 0.5));
  const patchF = halfField(size, (u, v) => nz.fbm(u * 4 + 17.3, v * 4 + 5.5, 4, 5, 0.55));
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const fine = nz.fbm(u * 32, v * 32, 32, 4, 0.6);
      const clump = clumpF(x, y);
      const speck = nz.noise(u * 128 + 1.7, v * 128 + 4.4, 128, 128);
      H[i] = fine * 0.6 + clump * 0.5 + speck * 0.25;
      M[i] = Math.max(0, Math.min(1, patchF(x, y) * 0.8 + 0.5));
      S[i] = Math.max(0, Math.min(1, speck * 0.5 + 0.5));
    }
  }
  return packGradient(H, size, M, S);
}

// 水面涟漪：比石头圆润得多的梯度场
export function waterData(size = 256) {
  const nz = createNoise2D(47);
  const n = size * size;
  const H = new Float32Array(n);
  const M = new Float32Array(n);
  const Z = new Float32Array(n);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      H[i] = nz.fbm(u * 6, v * 6, 6, 4, 0.5);
      M[i] = Math.max(0, Math.min(1, nz.fbm(u * 3 + 3.3, v * 3 + 9.9, 3, 3, 0.5) * 0.8 + 0.5));
    }
  }
  return packGradient(H, size, M, Z);
}
