import { RNG } from '../../lib/rng.js';
import { createGrove } from '../grove.js';
import { undergrowth } from '../shrubs.js';
import { capsuleTest } from '../../lib/capsules.js';
import { W as X, inBox, SW_THEN, SW_NOW, SW_BOTH, SW_PINES } from './layout.js';
import { viewPoints, viewSights } from '../../core/director.js';
import { SPOT_CAMS } from '../../ui.js';
import { nearNorthWall } from '../northwall.js';

// 鱼跃鸢飞—曲院风荷那条航线底下不长树（补北墙以后种树的顺序变了，这里冒出一棵高树）
SW_BOTH.push([-1132, 648, -1114, 674]);

// 镜头走廊：机位、自动运镜走过的一线、每个机位起落的头三十五米不长树（同中轴、福海）
function flightCorridors() {
  const vp = [...viewPoints('sw'), ...SPOT_CAMS.filter(([x, , z]) => inBox(X.patch, x, z)).map((p) => [p])];
  const caps = [];
  for (const pts of vp) {
    for (const p of pts) caps.push([p, p, 7]);
    for (let i = 0; i < pts.length - 1; i++) caps.push([pts[i], pts[i + 1], 6]);
  }
  const low = caps.slice(); // 灌木只让开镜头走的这几条线和正前方，起落的三十五米不管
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
      caps.push([a, [a[0] + dx * t, a[1], a[2] + dz * t], 5]);
    }
  }
  // 停住以后，镜头到目标这条线上树梢不高过视线（往上抬 3 米：capsuleTest 自己留了 4 米）
  for (const [a, b] of viewSights('sw')) {
    caps.push([[a[0], a[1] + 3, a[2]], [b[0], b[1] + 3, b[2]], 7]);
    low.push([[b[0] + (a[0] - b[0]) * 0.45, 2.4, b[2] + (a[2] - b[2]) * 0.45], b, 4]);
  }
  return { clear: capsuleTest(caps), clearLow: capsuleTest(low) };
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
 * 舍卫城一带的树。life = [今天在不在, 盛时在不在]。
 * 今天：卫星影像上舍卫城城圈里、买卖街和同乐园那片是草地（稀稀几棵大树），其余是林子；
 * 盛时：水边柳，土山上松和杂树，城里、街上、院里是空的。具体哪里有哪一棵树，没有任何记录 —— 全是按一般的意思布的。
 */
export function plantSw(add, ground) {
  const grove = createGrove(8841, ground);
  const { clear, clearLow } = flightCorridors();
  const yardWood = grove.yardWood;
  let fixed = false;
  const inR = (x, z) => (r) => (typeof r[0] === 'number' ? x > r[0] && x < r[2] && z > r[1] && z < r[3] : inPoly(r, x, z));
  const put = (kind, x, z, h, life, rng, autumn = 0, far = false, inYard = false, bloom = false) => {
    if (SW_BOTH.some(inR(x, z)) || nearNorthWall(x, z)) return false;
    if (!inYard && SW_THEN.some(inR(x, z)) && (kind === 'shrub' || !yardWood(x, z))) life = [life[0], 0];
    if (!inYard && SW_NOW.some(inR(x, z))) life = [0, life[1]];
    if (!life[0] && !life[1]) return false;
    if (ground.landAt(x, z) < 0.985) return false;
    if (kind === 'shrub' ? clearLow(x, z, ground.groundY(x, z) + h - 3) : !fixed && clear(x, z, ground.groundY(x, z) + h)) { // 灌木矮，镜头高出它一米就行
      h *= 0.55; // 镜头从头顶上不高的地方飞过：换一棵矮的，再不行才空着
      if (h < 4 || clear(x, z, ground.groundY(x, z) + h)) return false;
    }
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
  const P = { ...X.patch, x1: X.eastX }; // 这一片自己的范围（福海另种）
  const PF = X.patch;
  const nearWater = (x, z, r) => Math.min(ground.landAt(x + r, z), ground.landAt(x - r, z), ground.landAt(x, z + r), ground.landAt(x, z - r));

  // ---- 四周的林子（细网格以外）：两个时代都在 ----
  const rng = new RNG(9301);
  let n = 0;
  for (let i = 0; i < 44000 && n < 2900; i++) {
    const x = rng.range(PF.x0 - 380, PF.x1 + 220);
    const z = rng.range(P.z0 - 380, P.z1 + 380);
    if (inBox(PF, x, z)) continue;
    const d = Math.max(PF.x0 - x, x - PF.x1, PF.z0 - z, z - PF.z1); // 离这一片的边多远
    if (rng.next() > grove.outside(x, z, d)) continue;
    if (mixed(x, z, rng, [1, 1], 9, 16, true)) n++;
  }
  // ---- 水边二十米以内：今天连成一线的柳和杂树；盛时稀一些（垂柳） ----
  const r2 = new RNG(9302);
  for (let i = 0; i < 16000; i++) {
    const x = r2.range(P.x0, P.x1);
    const z = r2.range(P.z0, P.z1);
    if (nearWater(x, z, 14) > 0.5) continue;
    const [now, was] = grove.shore(x, z);
    const today = r2.next() < now;
    const then = r2.next() < was;
    if ((!today && !then) || !grove.room(x, z, 3)) continue;
    if (put(nearWater(x, z, 9) > 0.5 ? 'broadleaf' : 'willow', x, z, r2.range(8, 14), [today ? 1 : 0, then ? 1 : 0], r2, r2.range(0.3, 0.9))) grove.take(x, z);
  }
  // ---- 岸上：今天是成片的林子（草地那几片除外）；盛时是土山上的松和杂树，稀得多 ----
  const r3 = new RNG(9303);
  for (let i = ((P.x1 - P.x0) * (P.z1 - P.z0)) / 12; i > 0; i--) {
    const x = r3.range(P.x0, P.x1);
    const z = r3.range(P.z0, P.z1);
    if ((nearWater(x, z, 14) < 0.5 && ground.groundY(x, z) < 1)) continue; // 水边另有一套；水边的土山还是照土山的来
    const [now, was] = grove.land(x, z);
    const today = r3.next() < now;
    const then = r3.next() < was;
    if (today || then) mixed(x, z, r3, [today ? 1 : 0, then ? 1 : 0], 9, 16);
  }
  // ---- 福海的北岸和湖心三岛：两个时代都有的林子（远景，稀一些） ----
  const r5 = new RNG(9305);
  let n5 = 0;
  for (let i = 0; i < 12000 && n5 < 540; i++) {
    const x = r5.range(P.x1, PF.x1);
    const z = r5.range(PF.z0, PF.z1);
    if (r5.next() > grove.land(x, z)[0] * 5) continue;
    if (mixed(x, z, r5, [1, 1], 9, 15, true)) n5++;
  }
  fixed = true;
  // ---- 盛时按位置种的松柏 ----
  const r4 = new RNG(9304);
  for (const [x, z, kind] of SW_PINES) put(kind || 'pine', x, z, r4.range(7, 10), [0, 1], r4, 0, false, true);
  // ---- 林下、坡脚、水边的灌木 ----
  fixed = false;
  undergrowth(put, ground, grove, P, 9306);
}
