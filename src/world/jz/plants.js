import { RNG } from '../../lib/rng.js';
import { createNoise2D } from '../../lib/noise.js';
import { createGrove } from '../grove.js';
import { undergrowth } from '../shrubs.js';
import { capsuleTest } from '../../lib/capsules.js';
import { J, inBox } from './layout.js';
import { JZ } from './jiuzhou.js';
import { ZD } from './zhengda.js';
import { changchun, CC } from './changchun.js';
import { qinzheng } from './qinzheng.js';
import { dongtian } from './dongtian.js';
import { ISLANDS } from './houhu.js';
import { houseRect } from './compound.js';
import { MODERN } from './today.js';
import { viewPoints, viewSights } from '../../core/director.js';
import { SPOT_CAMS } from '../../ui.js';

// 镜头走廊：每个机位站的地方、自动运镜走过的一线，和从每个机位起飞（或落下）的头三十五米 —— 这些地方不长树，
// 不然镜头起落时会从树冠里穿过去。院子里按位置种的树（松柏行、院中树）不受它管
function flightCorridors() {
  // 机位：各个视角的运镜关键帧，加上中轴这一片里各处介绍卡的机位
  const vp = [...viewPoints('jz'), ...SPOT_CAMS.filter(([x, , z]) => inBox(J.patch, x, z)).map((p) => [p])];
  const caps = [];
  for (const pts of vp) {
    for (const p of pts) caps.push([p, p, 7]);
    for (let i = 0; i < pts.length - 1; i++) caps.push([pts[i], pts[i + 1], 6]);
  }
  // 勤政亲贤机位的起点往北：从这里点后湖各岛的介绍卡，镜头贴着地面往北起飞
  caps.push([[-1262, 0, 1197], [-1262, 0, 1158], 5]);
  const low = caps.slice(); // 灌木只让开镜头走的这几条线和正前方，起落的三十五米不管
  const ends = vp.flatMap((pts) => [pts[0], pts[pts.length - 1]]);
  for (const a of ends) {
    if (a[1] > 40) continue; // 高空的鸟瞰机位不用让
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
  for (const [a, b] of viewSights('jz')) {
    caps.push([[a[0], a[1] + 3, a[2]], [b[0], b[1] + 3, b[2]], 7]);
    low.push([[b[0] + (a[0] - b[0]) * 0.45, 2.4, b[2] + (a[2] - b[2]) * 0.45], b, 4]);
  }
  return { clear: capsuleTest(caps), clearLow: capsuleTest(low) };
}

/**
 * 中轴景区的树。life = [今天在不在, 盛时在不在]。
 * 今天：岛上、寿山上、殿址四周都是自生的杂树林，正大光明殿址当中是一片草地；
 * 盛时：寿山上是松（《四十景图》上画着），正大光明的院子空着、树在墙外（乾隆诗序），岛上的院落里零星几棵，水边是柳（用阔叶树代）。
 * 具体哪里有哪一棵树，没有任何记录 —— 全是按画面的意思布的。
 */
export function plantJz(add, ground) {
  const density = createNoise2D(5519);
  const grove = createGrove(5519, ground);
  const X = J.x;
  const I = J.island;
  const S = J.shou;
  const { clear, clearLow } = flightCorridors();
  let fixed = false; // 按位置种的树：不让走廊
  const put = (kind, x, z, h, life, rng, autumn = 0, far = false) => {
    if (ground.landAt(x, z) < 0.985) return false;
    if (kind === 'shrub' ? clearLow(x, z, ground.groundY(x, z) + h - 3) : !fixed && clear(x, z, ground.groundY(x, z) + h)) { // 灌木矮，镜头高出它一米就行
      h *= 0.55; // 镜头从头顶上不高的地方飞过：换一棵矮的，再不行才空着
      if (h < 4 || clear(x, z, ground.groundY(x, z) + h)) return false;
    }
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
  // 后湖各岛上院子的范围
  const inIsle = (x, z) => ISLANDS.some(({ box: [x0, z0, x1, z1] }) => x > x0 && x < x1 && z > z0 && z < z1);
  const onIsland = (x, z) => x > I.x0 - 2 && x < I.x1 + 2 && z > I.z0 - 2 && z < I.z1 + 2;
  const inCourt = (x, z) => Math.abs(x - X) < 88 && z > 1126 && z < 1262; // 正大光明的院子连门外的河

  // ---- 四周的林带：两个时代都在 ----
  const rng = new RNG(7001);
  let n = 0;
  const P = J.patch;
  for (let i = 0; i < 90000 && n < 3000; i++) {
    const x = X + rng.range(-640, 640);
    const z = rng.range(430, 1620);
    const dx = Math.abs(x - X);
    if (onIsland(x, z) || inCourt(x, z)) continue;
    if (inIsle(x, z)) continue; // 后湖各岛的院子：下面单独布
    if (inBox(J.cc, x, z) || inBox(J.qz, x, z) || inBox(J.dtBox, x, z)) continue; // 两侧两组、洞天深处：下面单独布
    if (dx < 150 && z > 925 && z < 1128) continue; // 前湖两岸和寿山：下面单独布
    const out = Math.max(P.x0 - x, x - P.x1, P.z0 - z, z - P.z1);
    const [now, was] = out > 0 ? Array(2).fill(grove.outside(x, z, out) * 0.12) : grove.land(x, z);
    const today = rng.next() < now;
    const then = out > 0 ? today : rng.next() < was;
    if (!today && !then) continue;
    const far = dx > 260 || z < 760 || z > 1330;
    const gate = inBox(J.dg, x, z); // 大宫门一区：盛时是门、朝房、广场和扇面湖，不长树；今天是林子
    if (mixed(x, z, rng, [today ? 1 : 0, then && !gate ? 1 : 0], 9, 16, far)) n++;
  }

  // ---- 后湖四岸：沿岸一圈树，隔水望过去是连成一线的 ----
  const r6 = new RNG(7006);
  for (let i = 0; i < 520; i++) {
    const x = X + r6.range(-175, 150);
    const z = r6.range(655, 935);
    if (onIsland(x, z) || inIsle(x, z)) continue;
    // 只要离水二十来米以内的一圈
    const wNear = Math.min(ground.landAt(x + 22, z), ground.landAt(x - 22, z), ground.landAt(x, z + 22), ground.landAt(x, z - 22));
    if (wNear > 0.5) continue;
    put('broadleaf', x, z, r6.range(8, 14), [1, 1], r6, r6.range(0.3, 0.9));
  }

  // ---- 寿山：松。两个时代都有（今天山还在，上面是杂树）----
  const r2 = new RNG(7002);
  const stops = capsuleTest([...viewPoints('jz').flat(), ...SPOT_CAMS].map((p) => [p, p, 9]));
  fixed = true;
  for (let i = 0; i < 85; i++) {
    const u = r2.range(-1, 1);
    const v = r2.range(-1, 1);
    if (u * u + v * v > 0.92) continue;
    const x = S.x + u * S.rx;
    const z = S.z + v * S.rz;
    if (stops(x, z) || v > 0.72) continue; // 殿后一面是石壁
    const tall = r2.range(7, 12);
    if (r2.chance(0.7)) put('pine', x, z, tall, [1, 1], r2);
    else put('broadleaf', x, z, tall, [1, 0], r2, r2.range(0.4, 1));
  }
  fixed = false;

  // ---- 前湖两岸（湖与岛之间、湖的东西两边）：柳 ----
  const r3 = new RNG(7003);
  for (let i = 0; i < 420; i++) {
    const x = X + r3.range(-150, 150);
    const z = r3.range(1056, 1128);
    if (Math.hypot((x - S.x) / (S.rx + 3), (z - S.z) / (S.rz + 3)) < 1) continue;
    if (inBox(J.cc, x, z) || inBox(J.qz, x, z)) continue;
    const today = r3.chance(0.75);
    const then = r3.chance(0.3);
    if (!today && !then) continue;
    put('willow', x, z, r3.range(8, 14), [today ? 1 : 0, then ? 1 : 0], r3, r3.range(0.3, 0.9));
  }

  // ---- 九州清晏岛 ----
  const r4 = new RNG(7004);
  // 今天：满岛的树林，只空出三座殿址和环岛的小路
  for (let i = 0; i < 900; i++) {
    const x = r4.range(I.x0 + 3, I.x1 - 3);
    const z = r4.range(I.z0 + 3, I.z1 - 3);
    const dx = Math.abs(x - X);
    if (dx < 21) continue; // 中路：清理出来的殿址
    if (Math.hypot(x - (X - 40), z - 986) < 9) continue; // 纪念碑周围
    if (Math.abs(x - (X + 22)) < 2.5) continue;
    const ring = Math.min(Math.abs(x - (I.x0 + 12)), Math.abs(x - (I.x1 - 12)), Math.abs(z - (I.z0 + 10)), Math.abs(z - (I.z1 - 9)));
    if (ring < 2.6) continue;
    const d = density.fbm(x * 0.03 + 2, z * 0.03 + 7, 256, 2, 0.5) * 0.5 + 0.5;
    if (r4.next() > 0.35 + d * 0.5) continue;
    mixed(x, z, r4, [1, 0], 8, 15);
  }
  // 盛时：墙外沿岸一圈柳，院子里零星几棵
  for (let i = 0; i < 120; i++) {
    const t = r4.next();
    const side = r4.int(0, 3);
    const x = side === 0 ? I.x0 + 2.8 : side === 1 ? I.x1 - 2.8 : I.x0 + 4 + t * (I.x1 - I.x0 - 8);
    const z = side === 2 ? I.z0 + 3.2 : side === 3 ? I.z1 - 2.6 : I.z0 + 4 + t * (I.z1 - I.z0 - 8);
    if (Math.abs(x - X) < 20) continue; // 中路南北两头：码头和殿门
    put('willow', x, z, r4.range(6.5, 10), [0, 1], r4, r4.range(0.2, 0.7));
  }
  fixed = true;
  for (const [dx, z, kind] of JZ.yardTrees) {
    if (kind === 'pine') put('pine', X + dx, z, r4.range(7, 10), [0, 1], r4);
    else put('broadleaf', X + dx, z, r4.range(7, 10), [0, 1], r4, r4.range(0.2, 0.7));
  }
  fixed = false;

  // ---- 正大光明的院子 ----
  const r5 = new RNG(7005);
  // 今天：殿址当中是草地，四周是树
  for (let i = 0; i < 700; i++) {
    const x = X + r5.range(-88, 88);
    const z = r5.range(1128, 1262);
    const dx = Math.abs(x - X);
    if (dx < 52 && z > 1134 && z < 1183) continue; // 草地
    if (Math.abs(z - 1186) < 4) continue; // 园路
    if (dx < 3 && z < 1186) continue;
    if (dx < 46 && z > 1208 && z < 1276) continue; // 门址一带：发掘区
    const d = density.fbm(x * 0.03 + 12, z * 0.03 + 1, 256, 2, 0.5) * 0.5 + 0.5;
    if (r5.next() > 0.2 + d * 0.5) continue;
    mixed(x, z, r5, [1, 0], 8, 15);
  }
  // 盛时：乾隆九年诗序说"前庭虛敞，四望牆外，林木陰湛"（《日下旧闻考》卷八十）—— 院子里空着，树都在墙外
  for (const s of [-1, 1]) {
    for (let k = 0; k < 26; k++) put(r5.chance(0.5) ? 'pine' : 'broadleaf', X + s * r5.range(ZD.wallX + 2.5, ZD.wallX + (s > 0 ? 7 : 20)), r5.range(1134, 1230), r5.range(8, 13), [0, 1], r5, r5.range(0.2, 0.6));
  }
  // 门外河边：柳
  for (let k = 0; k < 26; k++) {
    const x = X + r5.range(-96, 96);
    if (Math.abs(x - X) < 30) continue;
    put('willow', x, r5.chance(0.5) ? 1240.5 : 1253.5, r5.range(7, 10), [0, 1], r5, r5.range(0.2, 0.6));
  }

  // ---- 两侧两组 ----
  const inHouse = (list, x, z, pad) => list.some((h) => {
    const r = houseRect(h, pad, 2);
    return x > r[0] && x < r[2] && z > r[1] && z < r[3];
  });
  // 长春仙馆：今天岛上是一片草地，树长在岸边一圈和北岸；盛时岸边柳，院子里零星几棵
  const r7 = new RNG(7007);
  const CI = J.ccIsland;
  for (let i = 0; i < 900; i++) {
    const x = r7.range(J.cc.x0, J.cc.x1);
    const z = r7.range(J.cc.z0, J.cc.z1);
    const onIs = x > CI.x0 - 1 && x < CI.x1 + 1 && z > CI.z0 - 1 && z < CI.z1 + 1;
    const edge = Math.min(x - CI.x0, CI.x1 - x, z - CI.z0, CI.z1 - z);
    if (onIs) {
      // 岛上：只在靠岸六七米以内，北半边多一些
      if (edge > 7 || r7.next() > (z < 1125 ? 0.5 : 0.18)) continue;
      mixed(x, z, r7, [1, 0], 8, 14);
    } else {
      // 对岸：成片的树（南岸看岛的那片空地除外：自动机位从那里起）
      if (x > -1534 && x < -1490 && z > 1186) continue;
      const d = density.fbm(x * 0.03 + 4, z * 0.03 + 8, 256, 2, 0.5) * 0.5 + 0.5;
      if (r7.next() > 0.25 + d * 0.5) continue;
      mixed(x, z, r7, [1, 1], 8, 15);
    }
  }
  for (let i = 0; i < 90; i++) {
    const t = r7.next();
    const side = r7.int(0, 3);
    const x = side === 0 ? CI.x0 + 2.5 : side === 1 ? CI.x1 - 2.5 : CI.x0 + 3 + t * (CI.x1 - CI.x0 - 6);
    const z = side === 2 ? CI.z0 + 2.5 : side === 3 ? CI.z1 - 2.2 : CI.z0 + 3 + t * (CI.z1 - CI.z0 - 6);
    if (side === 3 && Math.abs(x - CC.x) < 34) continue; // 南岸的空场
    if (inHouse(changchun.houses, x, z, 1.5)) continue;
    put('broadleaf', x, z, r7.range(6.5, 10), [0, 1], r7, r7.range(0.2, 0.7));
  }
  fixed = true;
  for (const [x, z, kind] of changchun.trees || []) {
    if (kind === 'pine') put('pine', x, z, r7.range(7, 10), [0, 1], r7);
    else put('broadleaf', x, z, r7.range(7, 10), [0, 1], r7, r7.range(0.2, 0.7));
  }
  fixed = false;

  // 盛时院子里的树：《四十景图》上一进进院子里都有几株大树（松、槐）。在院墙以内的空地上撒，
  // 让开房子、廊子、墙、甬路和假山；株数、位置是推定的
  const segDist = (x, z, [ax, az, bx, bz]) => {
    const ux = bx - ax;
    const uz = bz - az;
    const l2 = ux * ux + uz * uz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / l2));
    return Math.hypot(x - ax - ux * t, z - az - uz * t);
  };
  const yardTrees = (G, rng, n, spacing) => {
    const placed = [];
    const Y = G.yard;
    for (let i = 0; i < n * 12 && placed.length < n; i++) {
      const x = rng.range(Y.x0 + 2, Y.x1 - 2);
      const z = rng.range(Y.z0 + 2, Y.z1 - 2);
      if (inHouse(G.houses, x, z, 2.6)) continue;
      if (G.lang.some((s) => segDist(x, z, s) < 3.4)) continue;
      if (G.walls.some((s) => segDist(x, z, s) < 2.6)) continue;
      if (G.paths.some(([px, z0, z1]) => Math.abs(x - px) < 3.2 && z > z0 - 1 && z < z1 + 1)) continue;
      if ((G.avoid || []).some(([a, b, c, d]) => x > a && x < c && z > b && z < d)) continue;
      if ((G.trees || []).some(([tx, tz]) => Math.hypot(x - tx, z - tz) < spacing)) continue;
      if (placed.some(([px, pz]) => Math.hypot(x - px, z - pz) < spacing)) continue;
      if (!put(rng.chance(0.55) ? 'pine' : 'broadleaf', x, z, rng.range(8, 12.5), [0, 1], rng, rng.range(0.2, 0.6))) continue;
      placed.push([x, z]);
    }
  };
  yardTrees(qinzheng, new RNG(7010), 46, 9);
  yardTrees(changchun, new RNG(7011), 10, 8);

  // 后湖各岛：今天院子的范围里是密林（卫星影像上各岛几乎全被树冠盖住）；盛时院里几株，株数按院子大小
  const r9 = new RNG(7012);
  const hillBoxes = J.hills.filter((h) => h.trees).map((h) => [h.x - h.rx, h.z - h.rz, h.x + h.rx, h.z + h.rz]);
  for (const I of ISLANDS) {
    const [x0, z0, x1, z1] = I.box;
    const area = (x1 - x0) * (z1 - z0);
    const open = I.openToday || []; // 今天清理出来的遗址（不长树）
    for (let i = 0; i < area / 55; i++) {
      const x = r9.range(x0, x1);
      const z = r9.range(z0, z1);
      if (open.some(([a, b, c, d]) => x > a && x < c && z > b && z < d)) continue;
      const d = density.fbm(x * 0.03 + 3, z * 0.03 + 5, 256, 2, 0.5) * 0.5 + 0.5;
      if (r9.next() > 0.35 + d * 0.5) continue;
      mixed(x, z, r9, [1, 0], 8, 15);
    }
    yardTrees({ yard: { x0, x1, z0, z1 }, houses: I.houses, lang: I.lang, walls: I.walls, paths: I.paths, avoid: [...I.avoid, ...hillBoxes], trees: I.trees }, r9, Math.round(area / 300), 8);
    fixed = true;
    for (const [x, z, kind] of I.trees) {
      if (kind === 'pine') put('pine', x, z, r9.range(8, 11), [0, 1], r9);
      else put('broadleaf', x, z, r9.range(8, 11), [0, 1], r9, r9.range(0.2, 0.6));
    }
    fixed = false;
  }

  // 勤政亲贤：今天是草地上散着十几棵大树，平房院子四周一圈树；盛时院子里几株松、槐
  const r8 = new RNG(7008);
  const inModern = (x, z, pad) => MODERN.some(([x0, z0, x1, z1]) => x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad);
  for (let i = 0; i < 1400; i++) {
    const x = r8.range(J.qz.x0, J.qz.x1);
    const z = r8.range(J.qz.z0, J.qz.z1);
    if (inModern(x, z, 3)) continue;
    if (Math.abs(z - 1186) < 4) continue; // 园路
    const lawn = x > -1300 && x < -1110 && z > 1032 && z < 1142; // 当中那一大片草地
    const d = density.fbm(x * 0.025 + 7, z * 0.025 + 3, 256, 2, 0.5) * 0.5 + 0.5;
    if (r8.next() > (lawn ? 0.03 + d * 0.06 : 0.22 + d * 0.5)) continue;
    mixed(x, z, r8, [1, 0], lawn ? 10 : 8, lawn ? 14 : 15); // 草地上的不高过 14 米：各处介绍卡之间的飞行路线从头顶二十米上下过
  }
  // 勤政亲贤西边、后湖各岛上的土山：两个时代都有树（《四十景图》上山上是松和杂树）
  for (const H of J.hills.filter((h) => h.qz || h.trees)) {
    for (let i = 0; i < 70; i++) {
      const u = r8.range(-1, 1);
      const v = r8.range(-1, 1);
      if (u * u + v * v > 0.85) continue;
      const x = H.x + u * H.rx;
      const z = H.z + v * H.rz;
      if (r8.chance(0.55)) put('pine', x, z, r8.range(8, 12), [1, 1], r8);
      else put('broadleaf', x, z, r8.range(9, 14), [1, 1], r8, r8.range(0.3, 0.9));
    }
  }
  fixed = true;
  for (const [x, z, kind] of qinzheng.trees || []) {
    if (kind === 'pine') put('pine', x, z, r8.range(7, 10.5), [0, 1], r8);
    else put('broadleaf', x, z, r8.range(7, 10.5), [0, 1], r8, r8.range(0.2, 0.7));
  }
  fixed = false;

  // 洞天深处：今天是草地上散着的树（2004 年整平后种的）；盛时四所院里几株，书院、四所以外的空地和水边一些。株数、位置是推定的
  const r10 = new RNG(7013);
  const D = J.dtBox;
  const built = (x, z) => (x > -1035 && x < -935 && z > 1030 && z < 1150) || (x > -1085 && x < -1045 && z > 1040 && z < 1138) || z > 1149;
  for (let i = 0; i < 1800; i++) {
    const x = r10.range(D.x0, D.x1);
    const z = r10.range(D.z0, D.z1);
    const d = density.fbm(x * 0.025 + 11, z * 0.025 + 4, 256, 2, 0.5) * 0.5 + 0.5;
    const then = !built(x, z) && r10.chance(0.06);
    const today = r10.next() < 0.06 + d * 0.16; // 影像上是草地上散着的树，一行一行的几处
    if (!today && !then) continue;
    mixed(x, z, r10, [today ? 1 : 0, then ? 1 : 0], 8, 15);
  }
  fixed = true;
  for (const [x, z, kind] of dongtian.trees) put(kind, x, z, r10.range(7, 10), [0, 1], r10, kind === 'pine' ? 0 : r10.range(0.2, 0.6));
  fixed = false;

  // ---- 林下、坡脚、水边的灌木 ----
  fixed = false;
  undergrowth(put, ground, grove, P, 7015);
}
