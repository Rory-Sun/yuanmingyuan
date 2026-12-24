import { surface, smin } from './rock.js';

/** 一团椭球：中心、半径、前后倾（绕 x）、和别的形体融在一起时接缝抹圆多宽 */
const ball = (c, r, tilt = 0, k = 0.03) => ({
  c, r, k, s: Math.sin(tilt), t: Math.cos(tilt), lo: Math.min(...r), far: (Math.max(...r) + 0.15) ** 2,
});
/** 两头粗细不同的一段棍 */
const limb = (a, b, ra, rb, k) => {
  const d = b.map((v, i) => v - a[i]);
  return { a, d, ra, dr: rb - ra, k, l2: d[0] ** 2 + d[1] ** 2 + d[2] ** 2 };
};
/** 圆角的方块：中心、半边长、圆角、前后倾 */
const brick = (c, h, r, tilt, k) => ({ c, h, r, k, s: Math.sin(tilt), t: Math.cos(tilt) });

/**
 * 蹲坐的石麒麟，脸朝 +z，坐在 y = 0 上，高 1.74 米。和太湖石同一个办法：先把身子、头、腿写成一团团融在一起的形体，再取表面，
 * 所以是整块石头凿出来的样子，没有拼接的缝。姿势、头角、鳞和卷毛都照一般石兽来，不是照原物量的。
 * 左右对称，下面都只写 x ≥ 0 的半边。
 */
const TORSO = limb([0, 0.46, -0.44], [0, 0.98, 0.16], 0.37, 0.31, 0); // 后臀低、前胸高，前胸挺着
const CHEST = ball([0, 0.88, 0.28], [0.33, 0.4, 0.27], 0, 0.12);
const THIGH = ball([0.29, 0.38, -0.24], [0.17, 0.34, 0.38], 0.25, 0.07);
const FORELEG = limb([0.21, 0.86, 0.28], [0.2, 0.12, 0.44], 0.17, 0.105, 0.06);
const PAWS = [ball([0.2, 0.07, 0.53], [0.14, 0.1, 0.2]), ball([0.33, 0.07, 0.1], [0.12, 0.09, 0.23])];
const TAIL = [limb([0, 0.2, -0.8], [0, 0.72, -0.84], 0.09, 0.12, 0.05), limb([0.03, 0.7, -0.84], [0.12, 0.98, -0.78], 0.09, 0.04, 0.04)]; // 贴着背竖起来，梢上分叉
const RIDGE = [0, 1, 2, 3].map((i) => ball([0, 1.12 - i * 0.15, -0.14 - i * 0.13], [0.07, 0.11, 0.09], -0.6)); // 背上的鬃
const NECK = limb([0, 1.0, 0.24], [0, 1.4, 0.38], 0.27, 0.21, 0.08);
const JAWS = [brick([0, 1.4, 0.74], [0.16, 0.08, 0.17], 0.05, -0.1, 0.05), brick([0, 1.2, 0.66], [0.13, 0.045, 0.17], 0.035, 0.22, 0.04)]; // 张着的方嘴
const HORN = limb([0.08, 1.58, 0.42], [0.11, 1.71, 0.12], 0.055, 0.032, 0.03); // 往后掠
const HEAD = [
  // 颈后、腮边两圈卷毛
  ...[0, 1, 2, 3, 4, 5].flatMap((i) => {
    const [c, s] = [Math.cos(-0.75 + i * 0.46), Math.sin(-0.75 + i * 0.46)];
    return [ball([c * 0.25, 1.33 + s * 0.24, 0.24], [0.085, 0.085, 0.1], 0, 0.025), ball([c * 0.2, 1.24 + s * 0.24, 0.1], [0.085, 0.085, 0.09], 0, 0.025)];
  }),
  ball([0, 1.42, 0.47], [0.22, 0.19, 0.26], 0, 0.05),
  ball([0.06, 1.48, 0.88], [0.07, 0.055, 0.06]), // 鼻头
  ball([0.125, 1.575, 0.62], [0.1, 0.05, 0.12], 0.3), // 眉棱
  ball([0.15, 1.5, 0.69], [0.05, 0.045, 0.05], 0, 0.004), // 眼
  ball([0.24, 1.5, 0.32], [0.05, 0.07, 0.15], -0.4), // 耳
];

let made = null;
export function qilinGeometry() {
  made ??= sculpt();
  return made.clone(); // 安佑宫门前、方壶胜境台角都用它
}

function sculpt() {
  // 载入时要在几万个点上算：离得远的一团直接跳过
  const dBall = (x, y, z, o) => {
    const dx = x - o.c[0];
    const dy = y - o.c[1];
    const dz = z - o.c[2];
    if (dx * dx + dy * dy + dz * dz > o.far) return 1;
    const u = dx / o.r[0];
    const v = (dy * o.t + dz * o.s) / o.r[1];
    const w = (dz * o.t - dy * o.s) / o.r[2];
    return (Math.sqrt(u * u + v * v + w * w) - 1) * o.lo;
  };
  const dLimb = (x, y, z, o) => {
    const px = x - o.a[0];
    const py = y - o.a[1];
    const pz = z - o.a[2];
    const t = Math.min(1, Math.max(0, (px * o.d[0] + py * o.d[1] + pz * o.d[2]) / o.l2));
    const u = px - o.d[0] * t;
    const v = py - o.d[1] * t;
    const w = pz - o.d[2] * t;
    return Math.sqrt(u * u + v * v + w * w) - o.ra - o.dr * t;
  };
  const dBrick = (x, y, z, o) => {
    const dy = y - o.c[1];
    const dz = z - o.c[2];
    const u = Math.max(0, x - o.h[0] + o.r);
    const v = Math.max(0, Math.abs(dy * o.t + dz * o.s) - o.h[1] + o.r);
    const w = Math.max(0, Math.abs(dz * o.t - dy * o.s) - o.h[2] + o.r);
    return Math.sqrt(u * u + v * v + w * w) - o.r;
  };
  const near = (x, y, z, cy, cz, r) => x * x + (y - cy) * (y - cy) + (z - cz) * (z - cz) < r * r;
  const f = (sx, y, z) => {
    const x = Math.abs(sx);
    // 整只兽都在这四个球里
    if (!(near(x, y, z, 0.5, -0.4, 0.78) || near(x, y, z, 0.9, 0.2, 0.66) || near(x, y, z, 1.45, 0.45, 0.64) || near(x, y, z, 0.2, 0.3, 0.64))) return 1;
    let d = dLimb(x, y, z, TORSO);
    if (y < 1.4) {
      d = smin(d, dBall(x, y, z, CHEST), CHEST.k);
      d = smin(d, dBall(x, y, z, THIGH), THIGH.k);
      // 身上的鳞、胸前一道道横棱
      if (Math.abs(d) < 0.1) d -= y > 0.3 && z < 0.3 ? 0.012 * Math.sin(x * 34) * Math.sin((y - z * 0.6) * 30) : x < 0.16 ? 0.01 * Math.max(0, Math.sin(y * 44)) : 0;
      d = smin(d, dLimb(x, y, z, FORELEG), FORELEG.k);
      if (y < 0.4) {
        let paw = Math.min(dBall(x, y, z, PAWS[0]), dBall(x, y, z, PAWS[1]));
        if (z > (x > 0.27 ? 0.2 : 0.6)) paw += 0.014 * (1 + Math.cos((x - 0.2) * 70)); // 爪缝
        d = smin(d, paw, 0.04);
      }
      if (z < -0.5) for (const o of TAIL) d = smin(d, dLimb(x, y, z, o), o.k);
      if (z < 0.2) for (const o of RIDGE) d = smin(d, dBall(x, y, z, o), o.k);
    }
    if (y > 0.65) d = smin(d, dLimb(x, y, z, NECK), NECK.k);
    if (y > 0.85) {
      for (const o of HEAD) d = smin(d, dBall(x, y, z, o), o.k);
      for (const o of JAWS) d = smin(d, dBrick(x, y, z, o), o.k);
      d = smin(d, dLimb(x, y, z, HORN), HORN.k);
    }
    return Math.max(d, -y - 0.02);
  };
  return surface(f, 0.05, 1.02, 1.8, 1);
}
