import { RNG } from '../../lib/rng.js';
import { createNoise2D } from '../../lib/noise.js';
import { capsuleTest } from '../../lib/capsules.js';
import { Q, inBox, QC_THEN, QC_NOW, QC_BOTH, QC_PINES, QC_OLD } from './layout.js';
import { viewPoints } from '../../core/director.js';
import { SPOT_CAMS } from '../../ui.js';

// 镜头走廊：机位、自动运镜走过的一线、每个机位起落的头三十五米不长树（同中轴、福海）
function flightCorridors() {
  const vp = [...viewPoints('qc'), ...SPOT_CAMS.filter(([x, , z]) => inBox(Q.patch, x, z)).map((p) => [p])];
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
  return capsuleTest(caps);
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
 * 绮春园的树。life = [今天在不在, 盛时在不在]。
 * 今天：公园这一半（东半）卫星影像上几乎全是林子，水边一线柳；西半是学校，楼和操场之间是行道树、几片小树林。
 * 盛时：水边柳，土山上松和杂树，院里是空的。具体哪里有哪一棵树，没有任何记录 —— 全是按一般的意思布的。
 */
export function plantQc(add, ground) {
  const density = createNoise2D(8127);
  const clear = flightCorridors();
  let fixed = false;
  const inR = (x, z) => (r) => (typeof r[0] === 'number' ? x > r[0] && x < r[2] && z > r[1] && z < r[3] : inPoly(r, x, z));
  const put = (kind, x, z, h, life, rng, autumn = 0, far = false, inYard = false, bloom = false) => {
    if (QC_BOTH.some(inR(x, z))) return false;
    if (!inYard && QC_THEN.some(inR(x, z))) life = [life[0], 0];
    if (!inYard && QC_NOW.some(inR(x, z))) life = [0, life[1]];
    if (!life[0] && !life[1]) return false;
    if (ground.landAt(x, z) < 0.985) return false;
    if (!fixed && clear(x, z)) return false;
    add(kind, x, ground.groundY(x, z) - 0.12, z, h, life, rng, autumn, far, bloom);
    return true;
  };
  const mixed = (x, z, rng, life, lo = 8, hi = 15, far = false) => {
    const q = rng.next();
    if (q < 0.62) return put('broadleaf', x, z, rng.range(lo, hi), life, rng, rng.range(0.35, 1), far);
    if (q < 0.86) return put('pine', x, z, rng.range(lo, hi - 1), life, rng, 0, far);
    return put('cypress', x, z, rng.range(lo - 1, hi - 3), life, rng, 0, far);
  };
  const P = Q.patch;
  const nearWater = (x, z, r) => Math.min(ground.landAt(x + r, z), ground.landAt(x - r, z), ground.landAt(x, z + r), ground.landAt(x, z - r));
  const school = (x) => x < Q.schoolX;

  // ---- 四周的林子（细网格以外）：两个时代都在。南面是清华西路和北京大学，今天没有林子 ----
  const rng = new RNG(8301);
  let n = 0;
  for (let i = 0; i < 64000 && n < 3800; i++) {
    const x = rng.range(P.x0 - 260, P.x1 + 240);
    const z = rng.range(P.z0 - 260, P.z1 + 240);
    if (inBox(P, x, z)) continue;
    const d = density.fbm(x * 0.012 + 5, z * 0.012 + 9, 256, 3, 0.5) * 0.5 + 0.5;
    if (rng.next() > d * 1.3) continue;
    const south = z > P.z1 - 6 || x < P.x0 + 4;
    if (mixed(x, z, rng, [south ? (rng.chance(0.3) ? 1 : 0) : 1, 1], 9, 16, true)) n++;
  }
  // ---- 水边二十米以内：今天连成一线的柳和杂树；盛时稀一些（垂柳） ----
  const r2 = new RNG(8302);
  for (let i = 0; i < 26000; i++) {
    const x = r2.range(P.x0, P.x1);
    const z = r2.range(P.z0, P.z1);
    if (nearWater(x, z, 14) > 0.5) continue;
    const today = r2.chance(school(x) ? 0.25 : 0.75);
    const then = r2.chance(0.4);
    if (!today && !then) continue;
    put(nearWater(x, z, 9) > 0.5 ? 'broadleaf' : 'willow', x, z, r2.range(8, 14), [today ? 1 : 0, then ? 1 : 0], r2, r2.range(0.3, 0.9));
  }
  // ---- 岸上：今天公园里是成片的林子（草地、广场那几片除外），学校里稀稀几片；盛时是土山上的松和杂树，稀得多 ----
  const r3 = new RNG(8303);
  let n3 = 0;
  for (let i = 0; i < 60000 && n3 < 5200; i++) {
    const x = r3.range(P.x0, P.x1);
    const z = r3.range(P.z0, P.z1);
    if (nearWater(x, z, 14) < 0.5) continue;
    const d = density.fbm(x * 0.02 + 2, z * 0.02 + 7, 256, 3, 0.5) * 0.5 + 0.5;
    if (r3.next() > 0.45 + d * 0.7) continue;
    const today = school(x) ? r3.chance(0.22) : true;
    const then = r3.chance(0.3);
    if (!today && !then) continue;
    if (mixed(x, z, r3, [today ? 1 : 0, then ? 1 : 0], 9, 16)) n3++;
  }
  fixed = true;
  // ---- 盛时按位置种的松柏 ----
  const r4 = new RNG(8304);
  for (const [x, z, kind] of QC_PINES) put(kind || 'pine', x, z, r4.range(7, 10), [0, 1], r4, 0, false, true);
  // ---- 两个时代都在的树：院子里的古树。QC_BOTH 不拦它们 ----
  for (const [x, z, kind] of QC_OLD) add(kind || 'cypress', x, ground.groundY(x, z) - 0.12, z, r4.range(9, 13), [1, 1], r4, 0, false, false);
}
