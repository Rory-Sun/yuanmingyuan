import * as THREE from 'three';
import { createNoise2D } from '../lib/noise.js';

// 所有贴图都在浏览器里现算，没有任何外部图片文件。
// 细节贴图统一格式：RG = 高度场梯度（用于凹凸），B = 斑驳度，A = 附加遮罩。

function toDataTexture(data, size, { srgb = false, aniso = 8 } = {}) {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = aniso;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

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
export function makeStoneDetail(size = 512, aniso = 8) {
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
  return toDataTexture(packGradient(H, size, M, C), size, { aniso });
}

// 地面：草与土的细碎起伏
export function makeGroundDetail(size = 512, aniso = 8) {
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
  return toDataTexture(packGradient(H, size, M, S), size, { aniso });
}

// 水面涟漪：比石头圆润得多的梯度场
export function makeWaterDetail(size = 256, aniso = 4) {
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
  return toDataTexture(packGradient(H, size, M, Z), size, { aniso });
}

// 柔和圆点：喷泉水珠、尘埃、火星都用它
export function makeSoftSprite(size = 64) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.22)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/**
 * 额枋上的旋子彩画（简化）。一幅是一个开间：两端箍头，往里是找头（一朵朵旋花），正中是枋心。
 * 两幅青绿对调着排，贴图左右可以相接。金线画成金色，材质里会把它们当金属处理。
 */
function makeCaihua(aniso) {
  const W = 1024;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const BLUE = '#1c3f9c';
  const GREEN = '#178058';
  const GOLD = '#d8a02c';
  const WHITE = '#e9e4d2';
  const INK = '#101018';
  const ring = (x, y, r, fill, line = 2.2) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = line;
    g.strokeStyle = GOLD;
    g.stroke();
  };
  const flower = (x, y, r, a, b) => {
    // 旋花：一圈花瓣围着花心，外面一道白晕
    ring(x, y, r, a, 3);
    for (let k = 0; k < 8; k++) {
      const t = (k / 8) * Math.PI * 2;
      ring(x + Math.cos(t) * r * 0.62, y + Math.sin(t) * r * 0.62, r * 0.27, b, 1.6);
    }
    g.lineWidth = 2;
    g.strokeStyle = WHITE;
    g.beginPath();
    g.arc(x, y, r * 0.93, 0, Math.PI * 2);
    g.stroke();
    ring(x, y, r * 0.3, GREEN === a ? BLUE : GREEN, 2);
    ring(x, y, r * 0.13, GOLD, 0.5);
  };
  const bay = (x0, w, main, alt) => {
    g.save();
    g.beginPath();
    g.rect(x0, 0, w, H);
    g.clip();
    g.fillStyle = main;
    g.fillRect(x0, 0, w, H);
    // 找头：旋花一整两破
    for (const s of [0, 1]) {
      const m = (px) => (s ? x0 + w - px : x0 + px);
      flower(m(92), H / 2, 44, alt, main);
      for (const y of [0, H]) flower(m(160), y, 40, main, alt);
      flower(m(160) + (s ? -1 : 1) * 0, H / 2, 0.01, alt, main);
      // 箍头：一条竖带，里面一枚盒子
      g.fillStyle = alt;
      g.fillRect(Math.min(m(0), m(40)), 0, 40, H);
      g.strokeStyle = GOLD;
      g.lineWidth = 3;
      g.strokeRect(Math.min(m(4), m(36)), 14, 32, H - 28);
      g.strokeStyle = WHITE;
      g.lineWidth = 1.5;
      g.strokeRect(Math.min(m(9), m(31)), 20, 22, H - 40);
      ring(m(20), H / 2, 7, GOLD, 0.5);
      g.strokeStyle = INK;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(m(41), 0);
      g.lineTo(m(41), H);
      g.stroke();
    }
    // 枋心：两头尖的长框，里面一道金色的卷草
    const a = x0 + 206;
    const b = x0 + w - 206;
    g.beginPath();
    g.moveTo(a, H / 2);
    g.lineTo(a + 26, 22);
    g.lineTo(b - 26, 22);
    g.lineTo(b, H / 2);
    g.lineTo(b - 26, H - 22);
    g.lineTo(a + 26, H - 22);
    g.closePath();
    g.fillStyle = alt;
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = GOLD;
    g.stroke();
    g.lineWidth = 1.6;
    g.strokeStyle = WHITE;
    g.beginPath();
    g.moveTo(a + 12, H / 2);
    g.lineTo(a + 31, 29);
    g.lineTo(b - 31, 29);
    g.lineTo(b - 12, H / 2);
    g.lineTo(b - 31, H - 29);
    g.lineTo(a + 31, H - 29);
    g.closePath();
    g.stroke();
    g.strokeStyle = GOLD;
    g.lineWidth = 3;
    g.beginPath();
    for (let x = a + 34; x <= b - 34; x += 2) {
      const t = (x - a - 34) / (b - a - 68);
      const y = H / 2 + Math.sin(t * Math.PI * 5) * 13 * Math.sin(t * Math.PI);
      if (x === a + 34) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    for (let k = 1; k < 6; k++) ring(a + 34 + ((b - a - 68) * k) / 6, H / 2 + (k % 2 ? -17 : 17) * Math.sin((k / 6) * Math.PI), 4.5, GOLD, 0.5);
    g.restore();
  };
  bay(0, W / 2, BLUE, GREEN);
  bay(W / 2, W / 2, GREEN, BLUE);
  // 上下两道金边、墨线
  for (const y of [0, H - 9]) {
    g.fillStyle = GOLD;
    g.fillRect(0, y, W, 9);
    g.fillStyle = INK;
    g.fillRect(0, y === 0 ? 9 : y - 2, W, 2);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = aniso;
  return tex;
}

export function createTextures(renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return {
    stone: makeStoneDetail(512, aniso),
    ground: makeGroundDetail(512, aniso),
    water: makeWaterDetail(256, 4),
    sprite: makeSoftSprite(64),
    paint: makeCaihua(aniso),
  };
}
