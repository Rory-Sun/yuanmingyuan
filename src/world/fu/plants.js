import { RNG } from '../../lib/rng.js';
import { createGrove } from '../grove.js';
import { undergrowth } from '../shrubs.js';
import { capsuleTest } from '../../lib/capsules.js';
import { F, inBox } from './layout.js';
import { viewPoints, viewSights } from '../../core/director.js';
import { SPOT_CAMS } from '../../ui.js';
import { FU_YARDS } from './yards.js';
import { PD } from './penglai.js';
import { SCENES } from './scenes.js';
import { houseRect } from '../jz/compound.js';
import { nearNorthWall, nearEastWall, nearNorthEnd } from '../northwall.js';

// 镜头走廊：机位、自动运镜走过的一线、每个机位起落的头三十五米不长树（同中轴，见 world/jz/plants.js）
function flightCorridors() {
  const vp = [...viewPoints('fu'), ...SPOT_CAMS.filter(([x, , z]) => inBox(F.patch, x, z)).map((p) => [p])];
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
  for (const [a, b] of viewSights('fu')) {
    caps.push([[a[0], a[1] + 3, a[2]], [b[0], b[1] + 3, b[2]], 7]);
    low.push([[b[0] + (a[0] - b[0]) * 0.45, 2.4, b[2] + (a[2] - b[2]) * 0.45], b, 4]);
  }
  return { clear: capsuleTest(caps), clearLow: capsuleTest(low) };
}

/**
 * 福海景区的树。life = [今天在不在, 盛时在不在]。
 * 今天：湖岸一圈是成片的柳和杂树，三座岛上满是树（冬季影像上中岛当中空着一块），方壶胜境北岸是林子；
 * 盛时：湖岸一圈的土山上是松和杂树，水边是柳；岛上、院里零星几株（照《四十景图》的意思）。
 * 具体哪里有哪一棵树，没有任何记录 —— 全是按画面的意思布的。
 */
export function plantFu(add, ground) {
  const grove = createGrove(6619, ground);
  const { clear, clearLow } = flightCorridors();
  let fixed = false;
  // 沿岸各处的房子（连门前一片）、院子里、楼和亭子底下：盛时不长树（今天这些地方多是林子，照长）
  const thenRects = SCENES.flatMap((S) => [...S.houses.map((h) => houseRect(h, 2.5, 5)), ...(S.yards || [])]);
  thenRects.push(
    [-943, 159, -929, 175], [-879, 162, -867, 174], // 平湖秋月的楼、方亭
    [-983, 353, -971, 371], [-996, 375, -983, 389], // 澄虚榭前的石台、南头的楼
    [-456, 524, -444, 536], [-469, 600, -459, 612], // 接秀山房两头的亭子
    [-499, 240, -482, 260], [-489, 269, -476, 283], [-461, 231, -451, 241], // 涵虚朗鉴的石台、楼、亭
  );
  thenRects.push([-470, 321, -396, 335], [-470, 220, -406, 234], [-460, -16, -426, -6], [-478, 1, -453, 8], [-459, -8, -453, 2]); // 通明春门、隨墻門、蕊珠宫门的路
  // 两个时代都不长：夹镜鸣琴的桥头、广育宫、望瀛洲（镜头要从这几处看出去）
  const bothRects = [[-556, 722, -540, 736], [-526, 742, -506, 762], [-981, 312, -966, 324]];
  const inR = (x, z) => ([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1;
  // 介绍卡机位望主景的视线上，盛时不长树：夹镜鸣琴的机位望山上的广育宫
  const sight = [[[-562, 688], [-516, 752], 6]];
  const onSight = (x, z) =>
    sight.some(([[ax, az], [bx, bz], r]) => {
      const ux = bx - ax;
      const uz = bz - az;
      const t = ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz);
      return t > 0.15 && t < 1 && Math.hypot(x - ax - ux * t, z - az - uz * t) < r;
    });
  const put = (kind, x, z, h, life, rng, autumn = 0, far = false, inYard = false) => {
    if (bothRects.some(inR(x, z)) || nearNorthWall(x, z) || nearEastWall(x, z) || nearNorthEnd(x, z)) return false;
    if (!inYard && (thenRects.some(inR(x, z)) || onSight(x, z))) {
      if (!life[0]) return false;
      life = [life[0], 0];
    }
    if (ground.landAt(x, z) < 0.985) return false;
    if (kind === 'shrub' ? clearLow(x, z, ground.groundY(x, z) + h - 3) : !fixed && clear(x, z, ground.groundY(x, z) + h)) { // 灌木矮，镜头高出它一米就行
      h *= 0.55; // 镜头从头顶上不高的地方飞过：换一棵矮的，再不行才空着
      if (h < 4 || clear(x, z, ground.groundY(x, z) + h)) return false;
    }
    if (!inYard && FU_YARDS.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) return false;
    add(kind, x, ground.groundY(x, z) - 0.12, z, h, life, rng, autumn, far);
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
  const P = F.patch;
  // 离水多近（0 = 水里）
  const nearWater = (x, z, r) => Math.min(ground.landAt(x + r, z), ground.landAt(x - r, z), ground.landAt(x, z + r), ground.landAt(x, z - r));

  // ---- 四周的林子：两个时代都在 ----
  const rng = new RNG(8001);
  let n = 0;
  for (let i = 0; i < 44000 && n < 2600; i++) {
    const x = rng.range(P.x0 - 380, P.x1 + 380);
    const z = rng.range(P.z0 - 380, P.z1 + 380);
    if (inBox(P, x, z)) continue;
    const d = Math.max(P.x0 - x, x - P.x1, P.z0 - z, z - P.z1); // 离这一片的边多远
    if (rng.next() > grove.outside(x, z, d)) continue;
    if (mixed(x, z, rng, [1, 1], 9, 16, true)) n++;
  }

  // ---- 湖岸一圈：水边二十来米以内，隔湖望过去连成一线 ----
  const r2 = new RNG(8002);
  for (let i = 0; i < 9000; i++) {
    const x = r2.range(-985, -435);
    const z = r2.range(130, 770);
    if (inBox(F.pd, x, z)) continue;
    if (nearWater(x, z, 18) > 0.5) continue;
    const [now, was] = grove.shore(x, z);
    const today = r2.next() < now;
    const then = r2.next() < was;
    if ((!today && !then) || !grove.room(x, z, 3)) continue;
    if (put(nearWater(x, z, 9) > 0.5 ? 'broadleaf' : 'willow', x, z, r2.range(8, 14), [today ? 1 : 0, then ? 1 : 0], r2, r2.range(0.3, 0.9))) grove.take(x, z);
  }

  // ---- 岸上：今天是连成片的林子（卫星影像上福海四周一圈都是树），盛时树长在土山上，平地空着 ----
  const r6 = new RNG(8006);
  for (let i = ((P.x1 - P.x0) * (P.z1 - P.z0)) / 12; i > 0; i--) {
    const x = r6.range(P.x0, P.x1);
    const z = r6.range(P.z0, P.z1);
    if (inBox(F.pd, x, z) || (nearWater(x, z, 18) < 0.5 && ground.groundY(x, z) < 1)) continue; // 水边另有一套；水边的土山还是照土山的来
    const [now, was] = grove.land(x, z);
    const today = r6.next() < now;
    const then = r6.next() < was;
    if (today || then) mixed(x, z, r6, [today ? 1 : 0, then ? 1 : 0], 9, 16);
  }

  // ---- 蓬岛瑶台三岛：今天满岛是树（中岛当中一块空地），盛时院外零星几株、北岛东岛上垂柳和松 ----
  const r3 = new RNG(8003);
  const [yx0, yz0, yx1, yz1] = PD.yard;
  for (let i = 0; i < 620; i++) {
    const x = r3.range(F.pd.x0, F.pd.x1);
    const z = r3.range(F.pd.z0, F.pd.z1);
    const inYard = x > yx0 && x < yx1 && z > yz0 && z < yz1;
    // 中岛院子里：今天四周一圈树，当中空着（冬季影像上一块空地）；盛时院里另布
    if (inYard && x > yx0 + 8 && x < yx1 - 8 && z > yz0 + 8 && z < yz1 - 8) continue;
    const then = !inYard && r3.chance(0.3);
    if (r3.chance(0.7)) put('broadleaf', x, z, r3.range(8, 14), [1, then ? 1 : 0], r3, r3.range(0.3, 0.9));
    else put('pine', x, z, r3.range(7, 12), [1, then ? 1 : 0], r3);
  }
  // ---- 方壶胜境：今天台上是林子；盛时院里几株 ----
  const r5 = new RNG(8005);
  for (let i = 0; i < 380; i++) {
    const x = r5.range(-598, -460);
    const z = r5.range(-48, 38);
    if (r5.chance(0.75)) put('broadleaf', x, z, r5.range(9, 15), [1, 0], r5, r5.range(0.3, 0.9), false, true);
    else put('pine', x, z, r5.range(8, 13), [1, 0], r5, 0, false, true);
  }
  fixed = true;
  for (const [x, z] of [[-541, 6], [-517, 6], [-541, -24], [-517, -24], [-560, 12], [-498, 12]]) put('pine', x, z, r5.range(7, 10), [0, 1], r5, 0, false, true);
  // 盛时沿岸各处院里的几株松
  const r7 = new RNG(8007);
  for (const S of SCENES) for (const [x, z] of S.pines || []) put('pine', x, z, r7.range(7, 10), [0, 1], r7, 0, false, true);
  // 盛时中岛院里的几株松（画上院里有树）
  const r4 = new RNG(8004);
  for (const [x, z] of [[-726, 460], [-706, 460], [-741, 427], [-691, 427]]) put('pine', x, z, r4.range(7, 9), [0, 1], r4);
  // ---- 林下、坡脚、水边的灌木 ----
  fixed = false;
  undergrowth(put, ground, grove, P, 8009);
}
