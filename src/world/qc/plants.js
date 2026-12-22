import { RNG } from '../../lib/rng.js';
import { createGrove } from '../grove.js';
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
  const grove = createGrove(8127, ground);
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
    if (!grove.room(x, z, 3.4)) return false;
    const kind = grove.kind(x, z, rng);
    const h = kind === 'broadleaf' ? rng.range(lo, hi) : kind === 'pine' ? rng.range(lo, hi - 1) : rng.range(lo - 1, hi - 3);
    if (!put(kind, x, z, h, life, rng, kind === 'broadleaf' ? rng.range(0.35, 1) : 0, far)) return false;
    grove.take(x, z);
    return true;
  };
  const P = Q.patch;
  const nearWater = (x, z, r) => Math.min(ground.landAt(x + r, z), ground.landAt(x - r, z), ground.landAt(x, z + r), ground.landAt(x, z - r));
  const school = (x) => x < Q.schoolX;

  // ---- 四周的林子（细网格以外）：两个时代都在。南面是清华西路和北京大学，今天没有林子 ----
  const rng = new RNG(8301);
  let n = 0;
  for (let i = 0; i < 64000 && n < 3800; i++) {
    const x = rng.range(P.x0 - 380, P.x1 + 380);
    const z = rng.range(P.z0 - 380, P.z1 + 380);
    if (inBox(P, x, z)) continue;
    const d = Math.max(P.x0 - x, x - P.x1, P.z0 - z, z - P.z1); // 离这一片的边多远
    if (rng.next() > grove.outside(x, z, d)) continue;
    const south = z > P.z1 - 6 || x < P.x0 + 4;
    if (mixed(x, z, rng, [south ? (rng.chance(0.3) ? 1 : 0) : 1, 1], 9, 16, true)) n++;
  }
  // ---- 水边二十米以内：今天连成一线的柳和杂树；盛时稀一些（垂柳） ----
  const r2 = new RNG(8302);
  for (let i = 0; i < 26000; i++) {
    const x = r2.range(P.x0, P.x1);
    const z = r2.range(P.z0, P.z1);
    if (nearWater(x, z, 14) > 0.5) continue;
    const [now, was] = grove.shore(x, z);
    const today = r2.next() < now * (school(x) ? 0.33 : 1);
    const then = r2.next() < was;
    if ((!today && !then) || !grove.room(x, z, 3)) continue;
    if (put(nearWater(x, z, 9) > 0.5 ? 'broadleaf' : 'willow', x, z, r2.range(8, 14), [today ? 1 : 0, then ? 1 : 0], r2, r2.range(0.3, 0.9))) grove.take(x, z);
  }
  // ---- 岸上：今天公园里是成片的林子（草地、广场那几片除外），学校里稀稀几片；盛时是土山上的松和杂树，稀得多 ----
  const r3 = new RNG(8303);
  for (let i = ((P.x1 - P.x0) * (P.z1 - P.z0)) / 12; i > 0; i--) {
    const x = r3.range(P.x0, P.x1);
    const z = r3.range(P.z0, P.z1);
    if (nearWater(x, z, 14) < 0.5) continue;
    const [now, was] = grove.land(x, z);
    const today = r3.next() < now * (school(x) ? 0.22 : 1);
    const then = r3.next() < was;
    if (today || then) mixed(x, z, r3, [today ? 1 : 0, then ? 1 : 0], 9, 16);
  }
  fixed = true;
  // ---- 盛时按位置种的松柏 ----
  const r4 = new RNG(8304);
  for (const [x, z, kind] of QC_PINES) put(kind || 'pine', x, z, r4.range(7, 10), [0, 1], r4, 0, false, true);
  // ---- 两个时代都在的树：院子里的古树。QC_BOTH 不拦它们 ----
  for (const [x, z, kind] of QC_OLD) add(kind || 'cypress', x, ground.groundY(x, z) - 0.12, z, r4.range(9, 13), [1, 1], r4, 0, false, false);
}
