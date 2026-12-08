import { RNG } from '../../lib/rng.js';
import { createNoise2D } from '../../lib/noise.js';
import { C, inBox } from './layout.js';
import { viewPoints } from '../../core/director.js';
import { SPOT_CAMS } from '../../ui.js';
import { CY_YARDS, CY_THEN, CY_BOTH, CY_PINES } from './yards.js';

// 镜头走廊：机位、自动运镜走过的一线、每个机位起落的头三十五米不长树（同中轴、福海）
function flightCorridors() {
  const vp = [...viewPoints('cy'), ...SPOT_CAMS.filter(([x, , z]) => inBox(C.patch, x, z)).map((p) => [p])];
  const caps = [];
  for (const pts of vp) {
    for (const p of pts) caps.push([p, p, 7]);
    for (let i = 0; i < pts.length - 1; i++) caps.push([pts[i], pts[i + 1], 6]);
  }
  const ends = vp.flatMap((pts) => [pts[0], pts[pts.length - 1]]);
  for (const a of ends) {
    if (a[1] > 40) continue;
    for (const b of ends) {
      if (a === b) continue;
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const len = Math.hypot(dx, dz);
      if (len < 1) continue;
      const t = Math.min(1, 35 / len);
      caps.push([a, [a[0] + dx * t, 0, a[2] + dz * t], 5]);
    }
  }
  return (x, z) =>
    caps.some(([a, b, r]) => {
      const ux = b[0] - a[0];
      const uz = b[2] - a[2];
      const l2 = ux * ux + uz * uz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[2]) * uz) / l2)) : 0;
      return Math.hypot(x - a[0] - ux * t, z - a[2] - uz * t) < r;
    });
}

const inPoly = (poly, x, z) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};

/**
 * 长春园景区的树。life = [今天在不在, 盛时在不在]。
 * 今天：卫星影像上，湖岸、岛上、各处遗址之间全是成片的林子（含经堂、澹怀堂两片展示出来的基址上没有树）；
 * 盛时：湖边柳，土山上松和杂树，院里零星几株松。具体哪里有哪一棵树，没有任何记录 —— 全是按一般的意思布的。
 */
export function plantCy(add, ground) {
  const density = createNoise2D(7717);
  const clear = flightCorridors();
  let fixed = false;
  const inR = (x, z) => (r) => (typeof r[0] === 'number' ? x > r[0] && x < r[2] && z > r[1] && z < r[3] : inPoly(r, x, z));
  const put = (kind, x, z, h, life, rng, autumn = 0, far = false, inYard = false) => {
    if (CY_BOTH.some(inR(x, z))) return false;
    if (!inYard && CY_THEN.some(inR(x, z))) {
      if (!life[0]) return false;
      life = [life[0], 0];
    }
    if (ground.landAt(x, z) < 0.985) return false;
    if (!fixed && clear(x, z)) return false;
    if (!inYard && CY_YARDS.some(inR(x, z))) return false;
    add(kind, x, ground.groundY(x, z) - 0.12, z, h, life, rng, autumn, far);
    return true;
  };
  const mixed = (x, z, rng, life, lo = 8, hi = 15, far = false) => {
    const q = rng.next();
    if (q < 0.62) return put('broadleaf', x, z, rng.range(lo, hi), life, rng, rng.range(0.35, 1), far);
    if (q < 0.86) return put('pine', x, z, rng.range(lo, hi - 1), life, rng, 0, far);
    return put('cypress', x, z, rng.range(lo - 1, hi - 3), life, rng, 0, far);
  };
  const P = C.patch;
  const nearWater = (x, z, r) => Math.min(ground.landAt(x + r, z), ground.landAt(x - r, z), ground.landAt(x, z + r), ground.landAt(x, z - r));

  // ---- 四周的林子（细网格以外）：两个时代都在 ----
  const rng = new RNG(9001);
  let n = 0;
  for (let i = 0; i < 30000 && n < 2600; i++) {
    const x = rng.range(P.x0 - 260, P.x1 + 260);
    const z = rng.range(P.z0 - 260, P.z1 + 260);
    if (inBox(P, x, z)) continue;
    const d = density.fbm(x * 0.012 + 5, z * 0.012 + 9, 256, 3, 0.5) * 0.5 + 0.5;
    if (rng.next() > d * 1.3) continue;
    if (mixed(x, z, rng, [1, 1], 9, 16, true)) n++;
  }
  // ---- 湖边二十米以内：今天连成一线的柳和杂树；盛时稀一些（垂柳） ----
  const r2 = new RNG(9002);
  for (let i = 0; i < 16000; i++) {
    const x = r2.range(P.x0, P.x1);
    const z = r2.range(P.z0, P.z1);
    if (nearWater(x, z, 16) > 0.5) continue;
    const today = r2.chance(0.8);
    const then = r2.chance(0.4);
    if (!today && !then) continue;
    put('broadleaf', x, z, r2.range(8, 14), [today ? 1 : 0, then ? 1 : 0], r2, r2.range(0.3, 0.9));
  }
  // ---- 岸上：今天是成片的林子；盛时是土山上的松和杂树，稀得多 ----
  const r3 = new RNG(9003);
  let n3 = 0;
  for (let i = 0; i < 40000 && n3 < 4200; i++) {
    const x = r3.range(P.x0, P.x1);
    const z = r3.range(P.z0, P.z1);
    if (nearWater(x, z, 16) < 0.5) continue;
    const d = density.fbm(x * 0.02 + 2, z * 0.02 + 7, 256, 3, 0.5) * 0.5 + 0.5;
    if (r3.next() > 0.45 + d * 0.7) continue;
    const then = r3.chance(0.3);
    if (mixed(x, z, r3, [1, then ? 1 : 0], 9, 16)) n3++;
  }
  fixed = true;
  // ---- 盛时院里的几株松 ----
  const r4 = new RNG(9004);
  for (const [x, z] of CY_PINES) put('pine', x, z, r4.range(7, 10), [0, 1], r4, 0, false, true);
}
