import * as THREE from 'three';
import { Builder } from './pieces.js';
import { RNG } from '../lib/rng.js';
import { createNoise2D } from '../lib/noise.js';
import { rockGeometry } from '../geo/rock.js';

/**
 * 水边的山石驳岸：沿着岸线半埋一溜石头，一段密、一段疏，间或露出土岸。
 * 【依据】《四十景图》上湖岸、岛岸多处镶着石头；公园整治九州景区时"整修驳岸 5271 延长米"（管理处 2008 年的介绍），可见岸原是砌过的。
 * 【推定】哪一段是山石、哪一段是土岸，石头多大、怎么摆：没有查到记录，是按噪声随机分的；今天只留下四分之一。
 * 条石砌的直岸、码头、桥头、临水的房基已经占着水边，那里不放。要排在别的构件都搭完以后（得知道哪里被占了）。
 */
export const shoreRocksPart = (zone, { patch, waterY }, seed = 9191) => ({
  name: 'shorerocks',
  build(pieces, ground) {
    const taken = blocked(pieces, waterY);
    const group = `${zone}sr`;
    pieces.phase(group, 0.16, 0.5);
    // 四种石头，前两种给大的、后两种给小的：大的投影子、小的不投，投不投是按批定的。镜头三百米以外的不画（按块挑，不必再分区）
    const geos = [0.8, 1, 0.7, 1.15].map((st, k) => pieces.geo(`shore-rock-${k}`, () => rockGeometry(63 + k * 19, st, 0.17), 300));
    const b = new Builder(pieces, { mat: 'taihu', group, region: `${zone}Sr`, seed });
    const nz = createNoise2D(seed);
    let rng = null; // 每一格按自己的位置取随机数：福海、后湖的岸在两个景区里都搭，石头得是同样的几块
    // 已经放下的石头，按两米一格登记：两块不叠在一起
    const near = new Map();
    const cellOf = (x, z) => `${Math.floor(x / 2)},${Math.floor(z / 2)}`;
    const free = (x, z, r) => {
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          for (const [a, c, q] of near.get(cellOf(x + i * 2, z + j * 2)) || []) if ((a - x) ** 2 + (c - z) ** 2 < ((q + r) * 0.62) ** 2) return false;
        }
      }
      return true;
    };
    const put = (x, z, s, tall, deep) => {
      const r = s * 0.55;
      if (taken(x, z, r + 0.1) || !free(x, z, r)) return false;
      const c = cellOf(x, z);
      if (!near.has(c)) near.set(c, []);
      near.get(c).push([x, z, r]);
      const sy = s * tall;
      const warm = rng.next();
      const small = s < 0.95;
      b.add(geos[(small ? 2 : 0) + rng.int(0, 1)], {
        x, y: waterY - deep * sy - 0.06, z, ry: rng.range(0, 6.28), sx: s * rng.range(0.95, 1.35), sy, sz: s * rng.range(0.8, 1.1),
        fate: rng.chance(0.25) ? 'survive' : 'rise', noShadow: small, tint: new THREE.Color(1.02 + 0.22 * warm, 1.02 + 0.13 * warm, 1),
      });
      return true;
    };
    // 岸线：地面正好和水面一样高的地方。一米半一格，四角里有在水里的、有在岸上的，就有岸线穿过
    const STEP = 1.5;
    const LINE = 0.45; // 岸线图上这个值的地方，地面和水面平
    const x0 = Math.ceil((patch.x0 + 6) / STEP) * STEP;
    const z0 = Math.ceil((patch.z0 + 6) / STEP) * STEP;
    const nx = Math.floor((patch.x1 - 6 - x0) / STEP);
    const ny = Math.floor((patch.z1 - 6 - z0) / STEP);
    let prev = null;
    for (let j = 0; j <= ny; j++) {
      const row = new Float32Array(nx + 1);
      for (let i = 0; i <= nx; i++) row[i] = ground.landAt(x0 + i * STEP, z0 + j * STEP);
      for (let i = 0; prev && i < nx; i++) {
        const [a, b, c, d] = [prev[i], prev[i + 1], row[i], row[i + 1]];
        if (Math.min(a, b, c, d) > LINE || Math.max(a, b, c, d) < LINE) continue;
        // 朝岸上的方向；从格子中心挪到岸线上
        const gx = (b + d - a - c) / (2 * STEP);
        const gz = (c + d - a - b) / (2 * STEP);
        const g = Math.hypot(gx, gz);
        if (g < 0.04) continue;
        const [ux, uz] = [gx / g, gz / g];
        rng = new RNG((Math.imul(Math.round(x0 / STEP) + i, 73856093) ^ Math.imul(Math.round(z0 / STEP) + j, 19349663) ^ seed) >>> 0);
        const to = (LINE - (a + b + c + d) / 4) / g + rng.range(-0.3, 0.25);
        const slide = rng.range(-0.5, 0.5);
        const x = x0 + (i + 0.5) * STEP + ux * to - uz * slide;
        const z = z0 + (j - 0.5) * STEP + uz * to + ux * slide;
        const k = nz.fbm(x * 0.021 + 3, z * 0.021 + 7, 256, 3, 0.5) + 0.35 * nz.fbm(x * 0.13, z * 0.13, 256, 2, 0.5);
        if (k < -0.1 && !rng.chance(0.1)) continue; // 土岸，零星一两块
        const c1 = nz.fbm(x * 0.15 + 40, z * 0.15 + 11, 256, 2, 0.5); // 七八米一组：组心一两块大的，越到边上越小，组和组之间空着
        if (c1 < 0.02 && !rng.chance(0.07)) continue;
        const big = c1 > 0.2 && rng.chance(0.55);
        const s = big ? rng.range(1.2, 2.05) : rng.range(0.4, 0.8) + Math.max(0, c1) * 1.1;
        if (!put(x, z, s, big ? rng.range(0.85, 1.2) : rng.range(0.75, 1.1), 0.3)) continue;
        // 石头脚边散一块小的：水里或者岸上
        if (rng.chance(big ? 0.8 : 0.25)) {
          const w = rng.chance(0.55) ? -1 : 1;
          const t = s * rng.range(0.38, 0.6);
          const out = w * (s * 0.62 + t * 0.4);
          const along = rng.range(-0.6, 0.6);
          put(x + ux * out - uz * along, z + uz * out + ux * along, t, 0.9, w < 0 ? 0.35 : -0.25);
        }
      }
      prev = row;
    }
  },
});

/** 水边已经被别的构件占着的地方（直岸、码头、桥墩、房基）：一米一格记成表，返回 (x, z, r) => 占没占 */
function blocked(pieces, waterY) {
  const cells = new Set();
  const v = new THREE.Vector3();
  const key = (x, z) => Math.floor(x) * 65536 + Math.floor(z);
  for (const it of pieces.items) {
    if (it.fate === 'rubble' || it.mat === 'taihu') continue;
    const e = it.matrix.elements;
    const h = it.ref.half;
    v.copy(it.ref.center).applyMatrix4(it.matrix);
    const ey = Math.abs(e[1]) * h.x + Math.abs(e[5]) * h.y + Math.abs(e[9]) * h.z;
    if (v.y - ey > waterY + 0.5 || v.y + ey < waterY - 0.15) continue;
    // 顺着构件自己的两条边走：斜放的长条（桥、曲桥）才不会占掉一整个外接方块
    const [ax, az, bx, bz] = [e[0] * h.x, e[2] * h.x, e[8] * h.z, e[10] * h.z];
    const nu = Math.max(1, Math.ceil(Math.hypot(ax, az) * 2.5));
    const nv = Math.max(1, Math.ceil(Math.hypot(bx, bz) * 2.5));
    if (nu * nv > 40000) continue;
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j <= nv; j++) {
        const s = (i / nu) * 2 - 1;
        const t = (j / nv) * 2 - 1;
        cells.add(key(v.x + ax * s + bx * t, v.z + az * s + bz * t));
      }
    }
  }
  return (x, z, r) => {
    for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) if (cells.has(i * 65536 + j)) return true;
    return false;
  };
}
