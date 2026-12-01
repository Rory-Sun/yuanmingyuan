import { RNG } from './rng.js';

const GRADS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071],
];

const GX = new Float32Array(GRADS.map((g) => g[0]));
const GY = new Float32Array(GRADS.map((g) => g[1]));

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// 周期性梯度噪声：给定周期后首尾无缝，用来生成可平铺的程序贴图；
// 不传周期时按 256 格重复，足够当作地形起伏用。
export function createNoise2D(seed = 1) {
  const rng = new RNG(seed);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

  function noise(x, y, px = 256, py = 256) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    // 启动时生成贴图要调用上千万次：只取一次模，梯度从两个平铺的数组里取
    let x0 = xi % px;
    if (x0 < 0) x0 += px;
    let y0 = yi % py;
    if (y0 < 0) y0 += py;
    const x1 = x0 + 1 === px ? 0 : x0 + 1;
    const y1 = y0 + 1 === py ? 0 : y0 + 1;
    const h00 = perm[perm[x0] + y0] & 7;
    const h10 = perm[perm[x1] + y0] & 7;
    const h01 = perm[perm[x0] + y1] & 7;
    const h11 = perm[perm[x1] + y1] & 7;
    const n00 = GX[h00] * xf + GY[h00] * yf;
    const n10 = GX[h10] * (xf - 1) + GY[h10] * yf;
    const n01 = GX[h01] * xf + GY[h01] * (yf - 1);
    const n11 = GX[h11] * (xf - 1) + GY[h11] * (yf - 1);
    const u = fade(xf);
    const v = fade(yf);
    const a = n00 + (n10 - n00) * u;
    const b = n01 + (n11 - n01) * u;
    return (a + (b - a) * v) * 1.41;
  }

  function fbm(x, y, period = 256, octaves = 4, gain = 0.5) {
    let sum = 0;
    let amp = 1;
    let norm = 0;
    let f = 1;
    for (let o = 0; o < octaves; o++) {
      const pp = Math.max(1, Math.min(256, Math.round(period * f)));
      sum += amp * noise(x * f, y * f, pp, pp);
      norm += amp;
      amp *= gain;
      f *= 2;
    }
    return sum / norm;
  }

  return { noise, fbm };
}
