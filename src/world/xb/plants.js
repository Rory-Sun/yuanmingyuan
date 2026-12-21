import { RNG } from '../../lib/rng.js';
import { createNoise2D } from '../../lib/noise.js';
import { capsuleTest } from '../../lib/capsules.js';
import { X, inBox } from './layout.js';
import { viewPoints } from '../../core/director.js';
import { SPOT_CAMS } from '../../ui.js';
import { XB_THEN, XB_NOW, XB_BOTH, XB_PINES } from './yards.js';
import { nearNorthWall } from '../northwall.js';

// 万方安和—安佑宫那条航线底下不长树（补北墙以后种树的顺序变了，这里冒出一棵高树）
XB_BOTH.push([-1870, 518, -1850, 542]);

// 镜头走廊：机位、自动运镜走过的一线、每个机位起落的头三十五米不长树（同中轴、福海）
function flightCorridors() {
  const vp = [...viewPoints('xb'), ...SPOT_CAMS.filter(([x, , z]) => inBox(X.patch, x, z)).map((p) => [p])];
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
 * 圆明园西部景区的树。life = [今天在不在, 盛时在不在]。
 * 今天：卫星影像上，河湖两岸和各处遗址之间是成片的林子，鸿慈永祜、汇芳书院、月地云居、山高水长几处是大片草地（山高水长草地上有几块成行的松林）；
 * 盛时：水边柳，土山上松和杂树，安佑宫前后成行的松柏（《四十景图》上画着），院里零星几株。具体哪里有哪一棵树，没有任何记录 —— 全是按一般的意思布的。
 */
export function plantXb(add, ground) {
  const density = createNoise2D(8817);
  const clear = flightCorridors();
  let fixed = false;
  const inR = (x, z) => (r) => (typeof r[0] === 'number' ? x > r[0] && x < r[2] && z > r[1] && z < r[3] : inPoly(r, x, z));
  const put = (kind, x, z, h, life, rng, autumn = 0, far = false, inYard = false, bloom = false) => {
    if (XB_BOTH.some(inR(x, z)) || nearNorthWall(x, z)) return false;
    if (!inYard && XB_THEN.some(inR(x, z))) life = [life[0], 0];
    if (!inYard && XB_NOW.some(inR(x, z))) life = [0, life[1]];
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
  const P = X.patch;
  const nearWater = (x, z, r) => Math.min(ground.landAt(x + r, z), ground.landAt(x - r, z), ground.landAt(x, z + r), ground.landAt(x, z - r));

  // ---- 四周的林子（细网格以外）：两个时代都在 ----
  const rng = new RNG(9101);
  let n = 0;
  for (let i = 0; i < 30000 && n < 2400; i++) {
    const x = rng.range(P.x0 - 260, P.x1 + 260);
    const z = rng.range(P.z0 - 260, P.z1 + 260);
    if (inBox(P, x, z)) continue;
    const d = density.fbm(x * 0.012 + 5, z * 0.012 + 9, 256, 3, 0.5) * 0.5 + 0.5;
    if (rng.next() > d * 1.3) continue;
    if (mixed(x, z, rng, [1, 1], 9, 16, true)) n++;
  }
  // ---- 水边二十米以内：今天连成一线的柳和杂树；盛时稀一些（垂柳） ----
  const r2 = new RNG(9102);
  for (let i = 0; i < 23000; i++) {
    const x = r2.range(P.x0, P.x1);
    const z = r2.range(P.z0, P.z1);
    if (nearWater(x, z, 14) > 0.5) continue;
    const today = r2.chance(0.75);
    const then = r2.chance(0.4);
    if (!today && !then) continue;
    put(nearWater(x, z, 9) > 0.5 ? 'broadleaf' : 'willow', x, z, r2.range(8, 14), [today ? 1 : 0, then ? 1 : 0], r2, r2.range(0.3, 0.9));
  }
  // ---- 岸上：今天是成片的林子（草地那几片除外）；盛时是土山上的松和杂树，稀得多 ----
  const r3 = new RNG(9103);
  let n3 = 0;
  for (let i = 0; i < 58000 && n3 < 6000; i++) {
    const x = r3.range(P.x0, P.x1);
    const z = r3.range(P.z0, P.z1);
    if (nearWater(x, z, 14) < 0.5) continue;
    const d = density.fbm(x * 0.02 + 2, z * 0.02 + 7, 256, 3, 0.5) * 0.5 + 0.5;
    if (r3.next() > 0.45 + d * 0.7) continue;
    const then = r3.chance(0.3);
    if (mixed(x, z, r3, [1, then ? 1 : 0], 9, 16)) n3++;
  }
  fixed = true;
  // ---- 盛时按位置种的松柏 ----
  const r4 = new RNG(9104);
  for (const [x, z, kind] of XB_PINES) put(kind || 'pine', x, z, r4.range(7, 10), [0, 1], r4, 0, false, true);
  // ---- 武陵春色溪边点名栽几组柳（桃红柳绿：位置是我定的，没有记录）----
  const r6 = new RNG(9106);
  for (const [x, z] of [[-1655, 617], [-1660, 603], [-1662, 584], [-1663, 571], [-1654, 541], [-1651, 527], [-1653, 505], [-1620, 512], [-1619, 531], [-1622, 548]]) put('willow1', x + r6.range(-0.5, 0.5), z + r6.range(-0.5, 0.5), r6.range(8, 12), [0, 1], r6, 0.5, false, true);
  // ---- 武陵春色的山桃（"複谷環抱，山桃萬株，參錯林麓間"）：盛时山坳里、溪边、土山脚下一片矮矮的桃树，照《四十景图》画成开着花的 ----
  const r5 = new RNG(9105);
  const B = X.boxes.xbwl;
  for (let i = 0, k = 0; i < 2600 && k < 230; i++) {
    const x = r5.range(B.x0 + 4, B.x1 - 4);
    const z = r5.range(B.z0 + 60, B.z1 - 2);
    if (r5.next() > 0.6) continue;
    if (put('broadleaf', x, z, r5.range(3.2, 5.4), [0, 1], r5, 0, false, false, true)) k++;
  }
}
