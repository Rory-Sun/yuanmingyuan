import { balustrade } from '../jz/hall.js';
import { latticeAt, latticePanel } from '../../geo/croof.js';
import { RNG } from '../../lib/rng.js';
import { lotusField, riseSummer, sinkAutumn } from '../fu/lotus.js';
import { N, grid, XN_THEN, XN_NOW } from './layout.js';
import { yard, ringWall, quad } from '../xb/kit.js';

/**
 * 濂溪乐处（《四十景图》第二十三景）：湖心岛上一组看荷花的殿宇，南岸是祭花神的汇万总春之庙。雍正年间建，乾隆四年挂"濂溪乐处"匾。
 * 【文】《日下旧闻考》卷八十二：「水木明瑟西北，環池帶河，為濓溪樂處。正殿九楹，後為雲香清勝，東垣為芰荷深處，折而東北為香雪廊，
 *   其東有樓為雲霞舒卷，樓北亭為臨泉」；殿额"慎修思永"。乾隆九年诗序：「苑中菡萏甚多，此處特盛。小殿數楹，流水周環於其下」。
 *   「濓溪樂處之南為彚萬總春之廟，正殿為蕃育羣芳，五楹。殿東北樓為香逺益清，樓西為樂天和、為味真書屋，又西為池水共心月同明」。
 * 【遗址】冬季卫星影像（Esri，2026 年 12 月量）：岛上露着几块台基的外廓 —— 当中一块最大（宽约 44 米、深约 28 米），北面隔一条窄带是一块
 *   宽约 30 米、深约 13 米的，西面一块约 20 × 30 米；岛东水里一圈方的平台曲廊（约 28 米见方）是近年修的。这一组比正南北偏约 7.5°。
 *   南岸今天是一片铺装的小广场和几间现代小房，看不出庙的基址。
 * 【图】《四十景图》（从南往北看）：岛上正殿朝南，灰瓦卷棚歇山，前面出抱厦，红柱；后面一座后殿；殿西一座平顶、白墙、顶上围红栏的房子。
 *   从正殿东头起一道廊子往南、折东、再折北，围着一方水 —— 凹字形的水廊，外角上有亭子。满湖荷花。
 * 【推定】正殿放在当中那块台基上，后殿（云香清胜）放在北面那块上，西面那块放平顶房和一座配房 —— 这是我的对法。九间的面阔、抱厦五间、
 *   水廊三段的长短（照今天那圈平台的位置）、芰荷深处（五间，放在南廊当中）、香雪廊（三间敞厅，放在东廊北头）、云霞舒卷楼和临泉亭的位置大小，
 *   花神庙各座的位置大小、红墙，都是照文字和画配的。乾隆四十七年（1782 年）后殿改建成知过堂，这里做的是改建以前的样子。
 */
const L = N.lx;
const at = (u, v) => grid(L.x, L.z, u, v);
// 花神庙：正殿的位置（南岸，推定）
const T0 = { x: -1628, z: 416 };
const atT = (u, v) => grid(T0.x, T0.z, u, v);
N.boxes.xnlx = { x0: -1702, x1: -1500, z0: 224, z1: 442 };
XN_THEN.push(quad(at, -44, -42, 62, 32), quad(atT, -32, -24, 28, 20));
// 今天：岛的南半是露着台基的空地，南岸是小广场
XN_NOW.push(quad(at, -44, -40, 26, 28), [-1675, 388, -1592, 426]);

// 正殿慎修思永：九间，前后廊；前面的抱厦五间
const HALL9 = { bays: [3.4, 3.6, 3.8, 3.8, 4.0, 3.8, 3.8, 3.6, 3.4], deep: [1.4, 6.4, 1.4], colH: 4.0, roof: 'xieshan', porch: 'sn', doors: [3, 4, 5], backDoors: [4], over: 1.3, plinth: 0.7 };
const BAOXIA = { bays: [3.8, 3.8, 4.0, 3.8, 3.8], deep: [4.4], colH: 3.8, roof: 'xieshan', open: true, sideWalls: false, doors: [0, 1, 2, 3, 4], backDoors: [0, 1, 2, 3, 4], over: 1.1, plinth: 0.7 };
const CT = Math.cos(N.tilt);
const ST = Math.sin(N.tilt);
const LOU3 = { bays: [3.2, 3.6, 3.2], deep: [1.2, 4.6, 1.2], colH: 3.3 };
// 芰荷深处：五间，四面出廊（立在水里的石台上）
const JIHE = { bays: [1.3, 3.2, 3.4, 3.6, 3.4, 3.2, 1.3], deep: [1.3, 4.6, 1.3], colH: 3.3, roof: 'xieshan', ring: true, doors: [2, 3, 4], backDoors: [2, 3, 4], over: 1.1, plinth: 0.3 };
// 香雪廊：三间的敞厅
const XIANGXUE = { bays: [3.2, 3.6, 3.2], deep: [3.4], colH: 3.1, roof: 'xieshan', open: true, sideWalls: false, doors: [0, 1, 2], backDoors: [0, 1, 2], over: 1.0, plinth: 0.3 };
// 水廊三段（格子坐标）：从正殿东头接出来，往南、折东、再折北
const LEGS = [[18, 2, 29, 2], [29, 2, 29, 27], [29, 27, 33, 27], [52, 27, 56, 27], [56, 27, 56, 8]];
// 今天露着的台基外廓（影像上量的）
const FOUND = [[-22, -14, 22, 14], [-13, -39, 17, -26], [-10, -26, 14, -14], [-41, -3, -21, 26]];

export const lianxi = {
  name: 'lianxi',
  pave({ R, S, B }) {
    S.blur(3); // 《四十景图》上院子画成素土（见 ../ground.js 的 gYard），只有甬路是砖
    R.blur(0.5);
    S.poly(quad(at, -23, -15, 23, 22));
    S.poly(quad(at, -13, -40, 17, -15));
    S.poly(quad(at, -41, -3, -21, 26));
    R.blur(1.2);
    S.poly(quad(atT, -19, -8, 19, 15));
    R.blur(0);
    B.blur(1.5);
    B.line(-1608, 273, -1598, 300, 3);
    B.line(-1598, 300, -1593, 333, 3);
    B.line(-1672, 393, -1596, 399, 9);
    B.blur(0);
  },
  build(pieces) {
    // ---- 岛上 ----
    yard(pieces, {
      name: 'xnlx', seed: 8101, origin: [L.x, L.z], region: 'xnLx', tilt: N.tilt, phase: [0.2, 0.58],
      houses: [
        [HALL9, 0, 0, 's', 2], // 慎修思永
        [BAOXIA, 0, 7.4, 's', 0], // 抱厦
        ['C', 2, -32, 's', 1], // 云香清胜（后殿，七间）
        ['B', -31, -8, 'e', 0], // 西面的配房
        [LOU3, 25, -22, 'e', 1, { two: true }], // 云霞舒卷楼
        ['P', 26, -37, 's', 0], // 临泉亭
        [JIHE, 42.5, 27, 's', 1], // 芰荷深处
        [XIANGXUE, 56, 3.5, 'e', 0], // 香雪廊
        ['P', 59.5, 17, 'e', 0], // 水廊东面伸出去的方亭（荷香亭）
      ],
      lang: [[2, -28, 2, -5.4], ...LEGS],
      found: FOUND,
      foundLean: 1e-6,
      extra(c) {
        const g = { group: 'xnlx', plain: true };
        // 殿西的平顶房：白墙，顶上一圈红栏（画上是这个样子）
        c.at({ x: -31, z: 12 }, (q) => {
          q.box(12.2, 0.4, 8.6, { mat: 'stone', ...g });
          q.box(11, 3.5, 7.4, { y: 0.4, mat: 'whitewash', ...g });
          for (const x of [-5.28, 5.28]) for (const z of [-3.48, 3.48]) q.box(0.62, 3.5, 0.62, { x, y: 0.4, z, mat: 'brick', ...g }); // 四角的砖垛
          q.box(11.3, 0.14, 7.7, { y: 3.62, mat: 'brick', ...g, noShadow: true }); // 砖檐：一层层挑出来
          q.box(11.56, 0.14, 7.96, { y: 3.76, mat: 'brick', ...g, noShadow: true });
          q.box(11.8, 0.26, 8.2, { y: 3.9, mat: 'stone', ...g });
          q.box(11, 0.05, 7.4, { y: 4.15, mat: 'floorBrick', ...g, noShadow: true }); // 屋面墁方砖
          q.box(11.04, 0.8, 7.44, { y: 0.4, mat: 'brick', ...g });
          // 门窗：红框里装棂格
          const open = (x, y, w, h, n, kind) => {
            q.box(w + 0.24, h + 0.12, 0.14, { x, y, z: 3.7, mat: 'wood', ...g, noShadow: true });
            q.box(w, h, 0.04, { x, y: y + 0.02, z: 3.76, mat: 'glass', ...g, noShadow: true });
            q.add(pieces.geo('jz-lat', latticePanel), { x, y: y + 0.02, z: 3.79, ...latticeAt(w, h, n, kind, 1), mat: 'lattice', group: 'xnlx', noShadow: true });
          };
          open(0, 0.4, 1.6, 2.3, 2, 0);
          for (const x of [-3.4, 3.4]) open(x, 1.5, 1.6, 1.3, 2, 1);
          q.at({ y: 4.16 }, (r) => balustrade(r, 11, 7.4, { group: 'xnlx', h: 0.95 }));
        });
        // 盛时台面墁砖，四周留一圈阶条石
        for (const [u0, v0, u1, v1] of FOUND) c.box(u1 - u0 - 1, 0.03, v1 - v0 - 1, { x: (u0 + u1) / 2, y: 0.305, z: (v0 + v1) / 2, mat: 'floorBrick', group: 'xnlx', plain: true, noShadow: true });
        // 今天的台基只剩一圈外廓，里面是土（影像上是这个样子）：石台里填一层土，复原时沉下去
        for (const [u0, v0, u1, v1] of FOUND) c.box(u1 - u0 - 1.4, 0.8, v1 - v0 - 1.4, { x: (u0 + u1) / 2, y: -0.36, z: (v0 + v1) / 2, mat: 'earth', group: 'xnlx-now', fate: 'rubble', plain: true, noShadow: true });
        // 水廊和水榭底下的石台（立在水里；今天这一圈是近年修的平台，这里两个时代都留着石台）
        const base = { mat: 'stone', group: 'xnlx-base', fate: 'survive', plain: true };
        for (const [u0, v0, u1, v1] of [[18, 2, 29, 2], [29, 0.5, 29, 28.5], [29, 27, 56, 27], [56, 28.5, 56, 0]]) {
          const len = Math.hypot(u1 - u0, v1 - v0) + 3.4;
          c.at({ x: (u0 + u1) / 2, z: (v0 + v1) / 2, ry: u0 === u1 ? Math.PI / 2 : 0 }, (q) => q.box(len, 2.3, 3.4, { y: -2.28, ...base }));
        }
        c.box(22, 2.3, 9.4, { x: 42.5, y: -2.27, z: 27, ...base });
        c.box(6.4, 2.3, 12, { x: 56, y: -2.27, z: 3.5, ...base });
        c.box(6, 2.3, 6, { x: 59.5, y: -2.27, z: 17, ...base });
      },
    });
    // ---- 南岸：汇万总春之庙（花神庙）----
    yard(pieces, {
      name: 'xnlx', seed: 8102, origin: [T0.x, T0.z], region: 'xnLxS', tilt: N.tilt, phase: [0.26, 0.62],
      houses: [
        ['F', 0, -2, 's', 2], // 蕃育群芳：五间
        [{ bays: [3.0, 3.6, 3.0], deep: [2.2, 2.2], colH: 3.4, roof: 'xuanshan', doors: [1], backDoors: [1], open: true }, 0, 15, 's', 0], // 山门
        [LOU3, 19, -19, 's', 1, { two: true }], // 香远益清楼（殿东北）
        ['B', 4, -19, 's', 0], // 乐天和
        ['B', -9, -19, 's', 0], // 味真书屋
        ['B', -22, -19, 's', 0], // 池水共心月同明
      ],
      walls: ringWall(-19, -10, 19, 15, [['s', 0, 6.6]]),
      wall: { mat: 'redwall', h: 2.6 },
    });
  },
  // 满湖的荷（"苑中菡萏甚多，此處特盛"；今天夏季影像上岛的西、南、东三面也铺满荷叶）：两个时代都在，今天是深秋的，盛时是夏天开着花的
  attach(group, ground) {
    const rng = new RNG(8117);
    const pts = [];
    const wet = (x, z) => ground.landAt(x, z) < 0.02;
    for (let i = 0; i < 16000; i++) {
      const x = rng.range(-1688, -1540);
      const z = rng.range(240, 384);
      const d = Math.hypot(x - -1622, z - 304);
      if (rng.next() < Math.max(0, (d - 62) / 40)) continue;
      // 水廊的石台上不铺
      const u = (x - L.x) * CT - (z - L.z) * ST;
      const v = (x - L.x) * ST + (z - L.z) * CT;
      if ((u > 15 && u < 31.5 && v > -1.5 && v < 30.5) || (u > 27 && u < 58 && v > 21 && v < 33) || (u > 52 && u < 63.5 && v > -4 && v < 30.5)) continue;
      if (!(wet(x, z) && wet(x + 2.5, z) && wet(x - 2.5, z) && wet(x, z + 2.5) && wet(x, z - 2.5))) continue;
      pts.push([x, z]);
    }
    this.mesh = lotusField(pts, N.waterY, rng);
    this.summer = lotusField(pts, N.waterY, new RNG(8127), true);
    this.summer.visible = false;
    group.add(this.mesh, this.summer);
  },
  setProgress(p) {
    if (!this.mesh) return;
    sinkAutumn(this.mesh, p);
    riseSummer(this.summer, p);
  },
};
