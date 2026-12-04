import { RNG } from '../../lib/rng.js';
import { createNoise2D } from '../../lib/noise.js';
import { J } from './layout.js';

/**
 * 中轴景区的树。life = [今天在不在, 盛时在不在]。
 * 今天：岛上、寿山上、殿址四周都是自生的杂树林，正大光明殿址当中是一片草地；
 * 盛时：寿山上是松（《四十景图》上画着），院子里靠御路两边几株松柏，岛上的院落里零星几棵，水边是柳（用阔叶树代）。
 * 具体哪里有哪一棵树，没有任何记录 —— 全是按画面的意思布的。
 */
export function plantJz(add, ground) {
  const density = createNoise2D(5519);
  const X = J.x;
  const I = J.island;
  const S = J.shou;
  const put = (kind, x, z, h, life, rng, autumn = 0, far = false) => {
    if (ground.landAt(x, z) < 0.985) return false;
    add(kind, x, ground.groundY(x, z) - 0.12, z, h, life, rng, autumn, far);
    return true;
  };
  const mixed = (x, z, rng, life, lo = 8, hi = 15, far = false) => {
    const q = rng.next();
    if (q < 0.62) return put('broadleaf', x, z, rng.range(lo, hi), life, rng, rng.range(0.35, 1), far);
    if (q < 0.86) return put('pine', x, z, rng.range(lo, hi - 1), life, rng, 0, far);
    return put('cypress', x, z, rng.range(lo - 1, hi - 3), life, rng, 0, far);
  };
  const onIsland = (x, z) => x > I.x0 - 2 && x < I.x1 + 2 && z > I.z0 - 2 && z < I.z1 + 2;
  const inCourt = (x, z) => Math.abs(x - X) < 88 && z > 1126 && z < 1262; // 正大光明的院子连门外的河

  // ---- 四周的林带：两个时代都在 ----
  const rng = new RNG(7001);
  let n = 0;
  for (let i = 0; i < 12000 && n < 1500; i++) {
    const x = X + rng.range(-520, 520);
    const z = rng.range(560, 1500);
    const dx = Math.abs(x - X);
    if (onIsland(x, z) || inCourt(x, z)) continue;
    if (dx < 150 && z > 925 && z < 1128) continue; // 前湖两岸和寿山：下面单独布
    const d = density.fbm(x * 0.012 + 5, z * 0.012 + 9, 256, 3, 0.5) * 0.5 + 0.5;
    // 靠近湖和院子的地方密一些：从水面望出去，岸上应当是连成一线的树
    const near = dx < 230 && z > 640 && z < 1330 ? 1.5 : 1;
    if (rng.next() > d * 1.25 * near) continue;
    const far = dx > 260 || z < 760 || z > 1330;
    if (mixed(x, z, rng, [1, 1], 9, 16, far)) n++;
  }

  // ---- 后湖四岸：沿岸一圈树，隔水望过去是连成一线的 ----
  const r6 = new RNG(7006);
  for (let i = 0; i < 520; i++) {
    const x = X + r6.range(-175, 150);
    const z = r6.range(655, 935);
    if (onIsland(x, z)) continue;
    // 只要离水二十来米以内的一圈
    const wNear = Math.min(ground.landAt(x + 22, z), ground.landAt(x - 22, z), ground.landAt(x, z + 22), ground.landAt(x, z - 22));
    if (wNear > 0.5) continue;
    put('broadleaf', x, z, r6.range(8, 14), [1, 1], r6, r6.range(0.3, 0.9));
  }

  // ---- 寿山：松。两个时代都有（今天山还在，上面是杂树）----
  const r2 = new RNG(7002);
  for (let i = 0; i < 70; i++) {
    const u = r2.range(-1, 1);
    const v = r2.range(-1, 1);
    if (u * u + v * v > 0.92) continue;
    const x = S.x + u * S.rx;
    const z = S.z + v * S.rz;
    const tall = r2.range(7, 12);
    if (r2.chance(0.7)) put('pine', x, z, tall, [1, 1], r2);
    else put('broadleaf', x, z, tall, [1, 0], r2, r2.range(0.4, 1));
  }

  // ---- 前湖两岸（湖与岛之间、湖的东西两边）：柳 ----
  const r3 = new RNG(7003);
  for (let i = 0; i < 420; i++) {
    const x = X + r3.range(-150, 150);
    const z = r3.range(1056, 1128);
    if (Math.hypot((x - S.x) / (S.rx + 3), (z - S.z) / (S.rz + 3)) < 1) continue;
    const today = r3.chance(0.75);
    const then = r3.chance(0.3);
    if (!today && !then) continue;
    put('broadleaf', x, z, r3.range(8, 14), [today ? 1 : 0, then ? 1 : 0], r3, r3.range(0.3, 0.9));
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
    put('broadleaf', x, z, r4.range(6.5, 10), [0, 1], r4, r4.range(0.2, 0.7));
  }
  const yards = [[-66, 1003], [-66, 968], [-98, 1004], [-30, 1016], [-30, 969], [-98, 975], [66, 1004], [66, 980], [98, 1004], [30, 1016], [30, 992], [98, 968], [30, 946], [-30, 946]];
  for (const [dx, z] of yards) {
    if (r4.chance(0.5)) put('pine', X + dx + r4.range(-1, 1), z + r4.range(-1, 1), r4.range(7, 10), [0, 1], r4);
    else put('broadleaf', X + dx + r4.range(-1, 1), z + r4.range(-1, 1), r4.range(7, 10), [0, 1], r4, r4.range(0.2, 0.7));
  }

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
  // 盛时：御路两边各一行松柏；院墙里边靠墙一带的树
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      put('pine', X + s * 11, 1192 + k * 9.5, r5.range(8, 10.5), [0, 1], r5);
      put('cypress', X + s * 24, 1190 + k * 9.5, r5.range(7, 9), [0, 1], r5);
    }
    for (let k = 0; k < 16; k++) put(r5.chance(0.5) ? 'pine' : 'broadleaf', X + s * r5.range(64, 80), r5.range(1134, 1226), r5.range(8, 13), [0, 1], r5, r5.range(0.2, 0.6));
  }
  // 门外河边：柳
  for (let k = 0; k < 26; k++) {
    const x = X + r5.range(-96, 96);
    if (Math.abs(x - X) < 30) continue;
    put('broadleaf', x, r5.chance(0.5) ? 1240.5 : 1253.5, r5.range(7, 10), [0, 1], r5, r5.range(0.2, 0.6));
  }
}
