// 场地总平面（单位：米）。原点在大水法石龛正面基座中央；+x 为东，+z 为南，建筑群坐北朝南。
// 各组之间的相对位置是在卫星影像上量的（2026 年 12 月复核）：以海晏堂大石蚌为基准、沿海晏堂中轴的一套坐标里，
// 大水法石龛正面在 (东 26, 北 16.5) 米处 —— 所以海晏堂及以西各组在这里都是"遗址坐标 − (26, −16.5)"。
// 整个景区并不在一张严格的方格网上（各组的朝向彼此差一两度），这里统一按海晏堂的朝向摆，由此带来的误差在两三米以内。
// 尺寸依据遗址现状照片与乾隆朝铜版画的比例推定，属于有据的艺术复原，而非测绘数据。

export const L = {
  // 大水法石龛
  // 比例取自正面照片：石墩中距 S，墩宽≈0.31S，墩高（含涡卷座、柱帽）≈1.24S，券顶≈1.64S
  niche: { baseTop: 2.1, baseHalfW: 13, baseZ0: -2.4, baseZ1: 1.7, pierZ: -1.0, pierD: 1.15, pierW: 1.2, span: 3.7, sideX: 5.3 },
  // 石龛雕刻构件的尺寸：几何体与浮雕画法共用，保证画出来的卷草正好落在石头的涡卷上
  carve: {
    console: { tw: 0.6, bw: 1.42, H: 1.85 },
    arch: { a: 1.25, rise: 0.45, xout: 2.5, htop: 1.02, rr: 0.55 },
    ramp: { len: 5.3, h0: 2.3, er: 0.5 },
  },
  // 远瀛观高台
  terrace: { x0: -27, x1: 27, z0: -44, z1: -2.4, top: 4.2 },
  // 远瀛观主殿（台上）
  yyg: { x: 0, z: -25 },
  // 菊花式喷水池
  // 【遗址】池子今天还在：卫星图上水面东西约 23.5 米、南北约 10 米，北沿离石龛正面约 4 米；池形（菊花瓣）照铜版画
  pool: { cx: 0, cz: 9.0, a: 12, b: 5.6, lobes: 14, k: 0.045, zMin: 3.4, water: 0.34, rim: 0.66 },
  // 两座十三级喷水塔。【遗址】两个圆池今天还在：圆心离中轴约 33 米、在石龛正面以南约 15 米（和大水池在一条东西线上），池径约 17.5 米
  towers: [
    { x: -33, z: 14.5 },
    { x: 33, z: 14.5 },
  ],
  towerPoolR: 8.8,
  // 水法广场
  plaza: { x0: -48, x1: 48, z0: 1.7, z1: 62 },
  // 观水法（宝座与石屏风，坐南朝北）
  guan: { x: 0, z: 55 },
  // 西洋楼景区围墙范围（之外是树林与远山）
  site: { x0: -64, x1: 64, z0: -58, z1: 70 },
  // 海晏堂所在的西院。两院之间没有墙：蓄水楼的东头（大台阶）直接对着大水法这一院的西边 ——
  // 遗址上蓄水楼的土台东端离大水法中轴约 82 米（早先记成"四十米上下"是算错了：那时把大水法的位置摆偏了 26 米）。
  // 蓄水楼东头的大台阶到大水法广场西缘之间有二十多米，今天是树和现代的路；这里原先有没有墙、路怎么接，没有依据 —— 没有做墙，只铺了一条甬路。
  // x1 只是两院在地面、树木布置上的分界线
  // 西墙就是养雀笼所在的那道墙（x0）；再往西是谐奇趣和黄花阵所在的最西头一院（west2）
  court: { x0: -328, x1: -64, z0: -29.5, z1: 78.5 },
  apronX: -366,
  // 最西头一院：南半是谐奇趣（坐北朝南，面湖），北半是黄花阵。墙的位置是我定的 —— 只知道它们各在一圈墙里
  west2: { x0: -414, x1: -328, z0: -115.5, z1: 128.5 },
  // 谐奇趣：x 是中轴，z 是主楼的中心。【遗址】卫星图上残石堆在海晏堂大石蚌以西 185–212 米、轴线以南 30–48 米，
  // 往南一直散到 65 米处，再南就是今天的湖；楼北 29 米处有一座圆池（外圈半径约 5.5 米，里面是六角的池心）
  xqq: { x: -364, z: 62.5, fountainZ: 33.5 },
  // 黄花阵（万花阵）：x、z 是阵心圆台上那座亭子的中心。【遗址】今天的迷宫是 1987–89 年在原基础上重建的：
  // 东西约 58 米（卫星图量），南缘在轴线以北 42 米，亭子在南缘以北 35 米；南北全长取通常引用的 89 米
  maze: { x: -369.5, z: -51, hw: 29.4, south: 33.5, north: 55 },
  // 海晏堂楼前月台的西缘。早先西院的院墙立在这里（我想出来的）；遗址上这一带是连着的：
  // 方外观门前的水沟一直通到海晏堂这边，中间没有墙。现在只当作"海晏堂一带 / 方外观一带"的分界
  hytWest: -232,
  // 海晏堂：坐东朝西。x、z 是正楼的中心；正楼面阔（南北向）w、进深 d
  hyt: { x: -148, z: 24.5, w: 46, d: 13 },
  // 方外观：坐北朝南。x 是中轴，z 是正面墙脚。位置按遗址量：残存的方石柱南北两排、东西四根，
  // 中轴在大石蚌以西约 82 米，前排在海晏堂中轴以北约 13–14 米（卫星图，±1 米）
  fwg: { x: -246.7, z: 10.5 },
  // 五竹亭：在方外观正南，隔着水沟和东西向的甬路。z 是正中那座亭子的中心。遗址在树下看不到，位置按铜版画《竹亭北面》与方外观的关系推定
  zhu: { x: -246.7, z: 57.5 },
  // 养雀笼：东西向甬路尽头的一座门楼。遗址今天压在石构件堆场底下，认不出来；位置是推定的（堆场正中、海晏堂的中轴线上）
  yql: { x: -328, z: 24.5 },
  // 东段：线法山门、线法山、线法山东门、方河、线法画，从大水法这一院的东墙一直排到最东头。
  // 【遗址】沿轴线的位置是在卫星图上相对"真实的大水法"量的（±2 米）：往东的游人道在大水法以东约 96 米处到头（取作线法山门），
  //         约 192 米处林间有一小块浅色（取作东门），方河今天还在：西头在 226 米、东头在 367 米。
  //         线法山整个在树冠底下，量不到：山心取两座门的正中，底径、山高（通常说约 8 米）、盘道几圈都是推定。
  // 【遗址】南北位置：往东的土路在石龛正面以南约 15 米一线（和两座喷水塔在一条线上）；方河北岸在石龛正面以北约 14 米，
  //         南岸压在树影下、看得到的水面到以南 28 米为止（可见水面宽约 42 米，实际更宽）。
  // 【推定】轴线取喷水塔那条线（z），方河按南北对称于这条线、宽 51 米摆（北岸因此比量到的偏南约 3 米）；南北两道墙各离轴线 46 米
  east: { x0: 64, x1: 452, z0: -31.5, z1: 60.5 },
  xf: {
    z: 14.5, gateX: 96, hillX: 144, hillR: 30, hillTop: 7, hillH: 8, turns: 2.5, pathW: 2.6, egateX: 192,
    lakeX0: 226, lakeX1: 367, lakeHW: 25.5, flatX0: 388, backX: 444,
  },
};

/** 线法山：圆形土山，一条盘道从西麓起、逆时针绕两圈半上到山顶的平台（俗称"转马台"）。返回山面高度 */
export function hillHeight(x, z) {
  const X = L.xf;
  const dx = x - X.hillX;
  const dz = z - X.z;
  const r = Math.hypot(dx, dz);
  if (r >= X.hillR) return 0;
  if (r <= X.hillTop) return X.hillH;
  const pitch = (X.hillR - X.hillTop) / X.turns;
  const u = (X.hillR - r) / pitch;
  let th = (Math.atan2(dz, dx) - Math.PI) / (Math.PI * 2);
  th -= Math.floor(th);
  const k = Math.floor(u - th);
  const f = u - th - k;
  const fw = X.pathW / pitch;
  const lvl = (kk) => Math.min(X.hillH, Math.max(0, (X.hillH * (kk + th)) / X.turns));
  if (f < fw) return lvl(k);
  const s = (f - fw) / (1 - fw);
  return lvl(k) + (lvl(k + 1) - lvl(k)) * s * s * (3 - 2 * s);
}

/** 点是否落在线法山的盘道上（m：两边各放宽多少米） */
export function hillOnPath(x, z, m = 0) {
  const X = L.xf;
  const dx = x - X.hillX;
  const dz = z - X.z;
  const r = Math.hypot(dx, dz);
  if (r >= X.hillR + m) return false;
  if (r <= X.hillTop + m) return true;
  const pitch = (X.hillR - X.hillTop) / X.turns;
  const u = (X.hillR - r) / pitch;
  let th = (Math.atan2(dz, dx) - Math.PI) / (Math.PI * 2);
  th -= Math.floor(th);
  const f = u - th - Math.floor(u - th);
  return f < (X.pathW + m) / pitch || f > 1 - m / pitch;
}

/** 场地的中轴线段：从大水法到海晏堂。很多"离场地多远"的判断要按到这条线段的距离算，而不是到一个点 */
export function distToAxis(x, z) {
  const ax = L.apronX + 10;
  const t = Math.min(0, Math.max(ax, x));
  // 最西头一院是南北向的：谐奇趣到黄花阵北头另算一段
  const t2 = Math.min(L.xqq.z + 38, Math.max(L.maze.z - 35, z));
  // 东段另算一段：从大水法往东到线法画
  const t3 = Math.min(440, Math.max(0, x));
  return Math.min(Math.hypot(x - t, z - L.hyt.z), Math.hypot(x - L.xqq.x, z - t2), Math.hypot(x - t3, z - L.xf.z));
}

const smooth = (a, b, t) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** 菊花式水池的池岸线（逆时针一圈的 [x, z]）。offset 向外扩张，用于池沿、铺地等同心轮廓 */
export function poolOutline(n = 168, offset = 0, lobeScale = 1) {
  const { cx, cz, a, b, lobes, zMin } = L.pool;
  const k = L.pool.k * lobeScale;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const s = 1 + k * Math.cos(lobes * t);
    const x = cx + (a + offset) * Math.cos(t) * s;
    let z = cz + (b + offset) * Math.sin(t) * s;
    z = Math.max(z, zMin - offset * 0.5);
    pts.push([x, z]);
  }
  return pts;
}

/** 点是否在水池内（含 offset） */
export function inPool(x, z, offset = 0) {
  const { cx, cz, a, b, lobes, k, zMin } = L.pool;
  if (z < zMin - offset * 0.5) return false;
  const dx = x - cx;
  const dz = z - cz;
  const t = Math.atan2(dz / (b + offset), dx / (a + offset));
  const s = 1 + k * Math.cos(lobes * t);
  const ex = dx / ((a + offset) * s);
  const ez = dz / ((b + offset) * s);
  return ex * ex + ez * ez < 1;
}

/** 远瀛观高台在遗址状态下的土丘高度：台基包砌的石料被拆运一空，只剩夯土坍成的缓坡 */
export function moundRuinHeight(x, z, noise) {
  const t = L.terrace;
  const dx = Math.max(t.x0 + 3 - x, 0, x - (t.x1 - 3));
  const dz = Math.max(t.z0 + 3 - z, 0, z - (t.z1 - 2.2));
  const d = Math.hypot(dx, dz);
  const n = noise ? noise(x, z) : 0;
  const talus = 1 - smooth(0, 7.5 + n * 2.2, d);
  return Math.max(0, (t.top - 0.35 + n * 0.5) * talus);
}
