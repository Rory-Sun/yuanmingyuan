import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { J } from './layout.js';
import { hall, platform, yardWall, corridor } from './hall.js';

/**
 * 九州清晏岛：前湖与后湖之间的一座方岛，中轴上自南向北三座殿 —— 圆明园殿、奉三无私殿、九洲清晏殿，两侧是东西两片院落。
 *
 * 依据：
 *   文献：圆明园殿五楹、奉三无私殿七楹、九洲清晏殿七间带北面三间抱厦和周围廊；圆明园殿后檐到奉三无私殿前檐十丈六尺（33.9 米）；
 *         中路院子宽约 26 米（同治重修图）；西路有乐安和、怡情书史、清晖阁（两层）、鱼池，东路是天地一家春（三进）
 *   图像（《圆明园四十景图》"九洲清晏"）：一色的灰瓦卷棚顶、红柱、青绿枋子、白墙，游廊相连，西北角一座两层楼，西边一座红栏木桥
 *   遗址量测：岛的范围（东西约 242 米、南北约 113 米）、四面水道的位置和宽度、今天岛东南角和西南角的两座桥
 *   推定：三座殿各自的开间和进深、屋顶样式；东西两路每一座房子的位置、朝向和大小（只知道"有哪几组"，没有可用的平面尺寸）
 */
const X = J.x;
export const JZ = {
  yuan: { z: 1030 }, // 圆明园殿
  feng: { z: 984.5 }, // 奉三无私殿
  qing: { z: 952.5 }, // 九洲清晏殿
  courtW: 26,
  pond: [X - 110, 957, X - 94, 968, 3], // 西路的鱼池
  stoneBridges: [-86, 86], // 南面水道上的两座石桥（今天还在：重修过的）
  woodBridges: [[-1, 978], [1, 978], [1, 946]], // 东西水道上的木桥：[哪一边, z]
};
J.waters.push(JZ.pond);

// 东西两路的房子：[x（相对中轴）, z, 朝向, 类型]。朝向 0 = 坐北朝南
const E = -Math.PI / 2; // 脸朝西
const W = Math.PI / 2; // 脸朝东
const SIDE = [
  // 西路
  [-45, 1026, 0, 'A'], [-45, 1004, 0, 'A'], [-45, 981, 0, 'C'], [-45, 957, 0, 'A'],
  [-86, 1026, 0, 'A'], [-86, 1003, 0, 'A'], [-86, 980, 0, 'A'],
  [-65, 1015, W, 'B'], [-65, 992, E, 'B'], [-106, 1015, W, 'B'], [-106, 991, W, 'B'],
  // 东路：天地一家春，三进
  [45, 1026, 0, 'A'], [45, 1003, 0, 'C'], [45, 980, 0, 'A'], [45, 957, 0, 'C'],
  [86, 1026, 0, 'A'], [86, 1003, 0, 'A'], [86, 980, 0, 'A'], [86, 956, 0, 'A'],
  [65, 1015, E, 'B'], [65, 992, W, 'B'], [65, 968, E, 'B'], [106, 1015, E, 'B'], [106, 991, E, 'B'],
];
const TYPES = {
  A: { bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [5.2, 1.4], colH: 3.5 },
  B: { bays: [3.3, 3.6, 3.3], deep: [4.6, 1.3], colH: 3.2 },
  C: { bays: [3.2, 3.3, 3.4, 3.6, 3.4, 3.3, 3.2], deep: [5.6, 1.5], colH: 3.7 },
};

export const jiuzhou = {
  pave({ R, G, B }) {
    const I = J.island;
    // 盛时：岛上几乎全是院子，砖墁地；靠岸一圈和院子之间留着草地
    G.blur(5);
    G.rect(I.x0 + 2, I.z0 + 2, I.x1 - 2, I.z1 - 2);
    G.blur(0);
    R.blur(1.5);
    R.rect(X - 18, 936, X + 18, 1040); // 中路
    for (const s of [-1, 1]) R.rect(X + s * 24, 942, X + s * 113, 1036); // 东西两路
    R.rect(X - 8, 930, X + 8, 940); // 码头
    for (const bx of JZ.stoneBridges) R.rect(X + bx - 3, 1036, X + bx + 3, 1062);
    R.blur(0);
    // 今天：岛上一圈环路，穿过三座殿址的一条南北小路
    B.blur(2);
    B.line(I.x0 + 12, I.z0 + 10, I.x1 - 12, I.z0 + 10, 3);
    B.line(I.x0 + 12, I.z1 - 9, I.x1 - 12, I.z1 - 9, 3);
    B.line(I.x0 + 12, I.z0 + 10, I.x0 + 12, I.z1 - 9, 3);
    B.line(I.x1 - 12, I.z0 + 10, I.x1 - 12, I.z1 - 9, 3);
    B.line(X + 22, I.z0 + 10, X + 22, I.z1 - 9, 2.4);
    for (const bx of JZ.stoneBridges) B.line(X + bx, I.z1 - 9, X + bx, 1066, 3.4);
    B.line(X - 190, 1066, X - 60, 1066, 3.4);
    B.line(X + 58, 1066, X + 190, 1066, 3.4);
    B.blur(0);
  },

  build(pieces) {
    pieces.phase('jzc', 0.1, 0.5);
    pieces.phase('jzc-roof', 0.4, 0.7);
    pieces.phase('jzs', 0.24, 0.62);
    pieces.phase('jzs-roof', 0.52, 0.82);
    pieces.phase('jzl', 0.36, 0.7);
    pieces.phase('jzl-roof', 0.6, 0.86);
    pieces.phase('jzruin', 0.02, 0.2);
    const b = new Builder(pieces, { mat: 'stone', group: 'jzc', fate: 'rise', region: 'jzc', seed: 913 });

    // ---- 中路三殿 ----
    // 圆明园殿：五间，前后出廊，当中三间开门（这是岛的正门，穿堂而过）
    let yuan;
    b.at({ x: X, z: JZ.yuan.z }, (c) => {
      yuan = hall(c, pieces, {
        group: 'jzc', bays: [3.8, 4.2, 4.6, 4.2, 3.8], deep: [1.5, 6, 1.5], colH: 4.1, plinth: 0.75, roof: 'xieshan', porch: 'sn',
        doors: [1, 2, 3], backDoors: [1, 2, 3], over: 1.3, rows: 8,
        stairs: [{ side: 's', at: 0, w: 8 }, { side: 'n', at: 0, w: 8 }],
      });
    });
    // 奉三无私殿：七间，前后廊
    let feng;
    b.at({ x: X, z: JZ.feng.z }, (c) => {
      feng = hall(c, pieces, {
        group: 'jzc', bays: [3.6, 4.0, 4.2, 4.5, 4.2, 4.0, 3.6], deep: [1.5, 10, 1.5], colH: 4.5, plinth: 0.9, roof: 'xieshan', porch: 'sn',
        doors: [2, 3, 4], backDoors: [3], over: 1.4, rows: 9, shou: 3.2,
        stairs: [{ side: 's', at: 0, w: 8 }, { side: 'n', at: 0, w: 5 }],
      });
    });
    // 九洲清晏殿：七间，周围廊，北面出三间抱厦，对着后湖
    let qing;
    b.at({ x: X, z: JZ.qing.z }, (c) => {
      qing = hall(c, pieces, {
        group: 'jzc', bays: [1.5, 3.9, 4.1, 4.3, 4.6, 4.3, 4.1, 3.9, 1.5], deep: [1.5, 4, 4, 4, 1.5], colH: 4.6, plinth: 1.0, roof: 'xieshan', ring: true,
        doors: [2, 3, 4], backDoors: [2, 3, 4], over: 1.4, rows: 9,
        stairs: [{ side: 's', at: 0, w: 8 }, { side: 'e', at: 0, w: 3 }, { side: 'w', at: 0, w: 3 }],
      });
      // 抱厦：三间，敞着，屋顶和大殿的后坡勾连搭
      c.at({ z: -(qing.D / 2 + 1.1 + 2.6) }, (p) => {
        hall(p, pieces, {
          group: 'jzc', bays: [4.3, 4.6, 4.3], deep: [5.2], colH: 4.0, plinth: 1.0, out: 0.9, roof: 'xuanshan',
          doors: [0, 1, 2], backDoors: [0, 1, 2], open: true, sideWalls: false, over: 1.0, rows: 6,
          stairs: [{ side: 'n', at: 0, w: 6 }],
        });
      });
    });

    // ---- 中路的游廊：三座殿之间，沿院子两边 ----
    const cw = JZ.courtW / 2;
    const lo = { group: 'jzl' };
    const zY = JZ.yuan.z - yuan.D / 2 - 1.2; // 圆明园殿的后檐
    const zF0 = JZ.feng.z + feng.D / 2 + 1.2;
    const zF1 = JZ.feng.z - feng.D / 2 - 1.2;
    const zQ = JZ.qing.z + qing.D / 2 + 1.3;
    for (const s of [-1, 1]) {
      const x = X + s * cw;
      corridor(b, pieces, X + s * (yuan.W / 2 + 1.2), JZ.yuan.z, x, JZ.yuan.z, lo); // 从殿的山墙接出来
      corridor(b, pieces, x, JZ.yuan.z + 1, x, zF0 - 5, lo);
      corridor(b, pieces, x, zF0 - 5, X + s * (feng.W / 2 + 1.2), zF0 - 5, lo);
      corridor(b, pieces, X + s * (feng.W / 2 + 1.2), zF1 + 4, x + s * 5, zF1 + 4, lo);
      corridor(b, pieces, x + s * 5, zF1 + 5, x + s * 5, zQ - 6, lo);
      corridor(b, pieces, x + s * 5, zQ - 6, X + s * (qing.W / 2 + 1.3), zQ - 6, lo);
    }

    // ---- 东西两路 ----
    const bs = new Builder(pieces, { mat: 'stone', group: 'jzs', fate: 'rise', region: 'jzc', seed: 917 });
    for (const [dx, z, ry, t] of SIDE) {
      const T = TYPES[t];
      bs.at({ x: X + dx, z, ry }, (c) => {
        hall(c, pieces, { group: 'jzs', ...T, plinth: 0.45, out: 0.8, roof: 'yingshan', porch: 's', doors: [(T.bays.length - 1) / 2], rows: 5, tile: 0.46, stairs: [{ side: 's', at: 0, w: 3.2 }] });
      });
    }
    // 清晖阁：西北角的两层楼，七间，对着后湖。下层的檐子做成一圈腰檐，上层收进去一步
    bs.at({ x: X - 82, z: 953 }, (c) => {
      const lower = hall(c, pieces, {
        group: 'jzs', bays: [3.1, 3.3, 3.4, 3.6, 3.4, 3.3, 3.1], deep: [1.4, 6.2, 1.4], colH: 3.4, plinth: 0.6, roof: 'xieshan', porch: 'sn',
        doors: [2, 3, 4], backDoors: [2, 3, 4], over: 1.2, rise: 1.5, shou: 2.4, rows: 5, tile: 0.46,
        stairs: [{ side: 's', at: 0, w: 4 }],
      });
      c.at({ y: lower.y0 + 3.4 + 0.25 }, (u) => {
        hall(u, pieces, {
          group: 'jzs', bays: [2.9, 3.3, 3.4, 3.6, 3.4, 3.3, 2.9], deep: [1.1, 5.2, 1.1], colH: 3.1, plinth: 0.75, out: 0.35, roof: 'xieshan', porch: 'sn',
          doors: [1, 2, 3, 4, 5], backDoors: [1, 2, 3, 4, 5], over: 1.2, rows: 6, tile: 0.46,
        });
      });
    });
    // 院墙：两路各围一圈，白粉墙
    const wo = { group: 'jzs', h: 2.5 };
    for (const s of [-1, 1]) {
      const xa = X + s * 23;
      const xb = X + s * 114;
      yardWall(bs, pieces, xa, 1037, xb, 1037, wo);
      yardWall(bs, pieces, xb, 1037, xb, 940, wo);
      yardWall(bs, pieces, xa, 940, xb, 940, wo);
      // 两路中间的隔墙（把每一路分成前后几进）
      yardWall(bs, pieces, xa + s * 8, 1015, xa + s * 30, 1015, wo);
      yardWall(bs, pieces, xa + s * 8, 992, xa + s * 30, 992, wo);
      yardWall(bs, pieces, xa + s * 8, 969, xa + s * 30, 969, wo);
      // 各进之间的游廊
      corridor(bs, pieces, X + s * 34.5, 1022, X + s * 34.5, 1008, lo);
      corridor(bs, pieces, X + s * 55.5, 999, X + s * 55.5, 985, lo);
      corridor(bs, pieces, X + s * 75, 1022, X + s * 75, 1007, lo);
      corridor(bs, pieces, X + s * 97, 999, X + s * 97, 984, lo);
    }

    // ---- 码头：九洲清晏殿抱厦北面，伸进后湖 ----
    b.at({ x: X, z: J.island.z0 + 1 }, (c) => {
      c.box(14, 1.6, 7, { y: -1.2, mat: 'stone', group: 'jzl' });
      for (let i = 0; i < 4; i++) c.box(8, 0.16, 0.4, { y: 0.24 - i * 0.16, z: -3.5 - 0.2 - i * 0.4, mat: 'stone', plain: true, group: 'jzl' });
    });

    // ---- 驳岸：岛的四边是条石砌的直岸（《四十景图》上岛岸是齐整的石岸）----
    {
      const I = J.island;
      const bank = { mat: 'stoneAshlar', group: 'jzl', order: 0 };
      b.box(I.x1 - I.x0 + 1.2, 1.9, 0.9, { x: X, y: -1.75, z: I.z1 + 0.9, ...bank });
      b.box(180, 1.9, 0.9, { x: X - 12, y: -1.75, z: I.z0 - 0.9, ...bank });
      for (const s of [-1, 1]) b.box(0.9, 1.9, I.z1 - I.z0 + 2.6, { x: X + s * (I.x1 - X + 0.9), y: -1.75, z: (I.z0 + I.z1) / 2, ...bank });
    }

    // ---- 桥 ----
    // 南面水道上的两座石桥：今天还在（重修过），所以是"幸存"
    for (const bx of JZ.stoneBridges) {
      b.at({ x: X + bx, z: 1048.5, group: 'jzl', fate: 'survive' }, (c) => {
        const L = 15;
        c.box(5.2, 0.5, L, { y: 0.0, mat: 'stone', plain: true, dirt: 0.2 });
        for (const pz of [-3, 3]) c.box(4.6, 1.6, 0.9, { y: -1.6, z: pz, mat: 'stone', plain: true });
        for (const s of [-1, 1]) {
          c.box(0.22, 0.6, L - 0.4, { x: s * 2.45, y: 0.5, mat: 'marble', plain: true, dirt: 0.15 });
          for (let i = 0; i <= 6; i++) c.box(0.26, 1.0, 0.26, { x: s * 2.45, y: 0.5, z: -L / 2 + 0.3 + (i / 6) * (L - 0.6), mat: 'marble', dirt: 0.15 });
        }
      });
    }
    // 东西水道上的木桥：红栏杆、木板桥面（《四十景图》西边画着一座）
    for (const [s, z] of JZ.woodBridges) {
      b.at({ x: X + s * 128.5, z, group: 'jzl' }, (c) => {
        const L = 19;
        c.box(L, 0.22, 3.2, { y: 0.1, mat: 'wood', plain: true });
        for (const px of [-5, 0, 5]) for (const pz of [-1.3, 1.3]) c.box(0.3, 2.4, 0.3, { x: px, y: -2.2, z: pz, mat: 'wood', plain: true });
        for (const sz of [-1, 1]) {
          c.box(L, 0.09, 0.09, { y: 1.2, z: sz * 1.5, mat: 'wood', plain: true });
          c.box(L, 0.07, 0.07, { y: 0.75, z: sz * 1.5, mat: 'wood', plain: true });
          for (let i = 0; i <= 8; i++) c.box(0.13, 1.1, 0.13, { x: -L / 2 + (i / 8) * L, y: 0.3, z: sz * 1.5, mat: 'wood', plain: true });
        }
      });
    }

    // ---- 今天：三座殿的台基清理出来了，是一圈矮矮的条石边、里面填土；复原时沉下去，换成完整的台基 ----
    const ruin = { fate: 'rubble', group: 'jzruin', noShadow: false };
    for (const [h, zc] of [[yuan, JZ.yuan.z], [feng, JZ.feng.z], [qing, JZ.qing.z]]) {
      const w = h.W + 2.4;
      const d = h.D + 2.4;
      b.at({ x: X, z: zc }, (c) => {
        c.box(w - 0.5, 0.3, d - 0.5, { mat: 'earth', plain: true, ...ruin });
        c.box(w, 0.36, 0.4, { z: d / 2, ...ruin });
        c.box(w, 0.36, 0.4, { z: -d / 2, ...ruin });
        c.box(0.4, 0.36, d, { x: w / 2, ...ruin });
        c.box(0.4, 0.36, d, { x: -w / 2, ...ruin });
        // 几块露出来的柱础
        for (let i = 0; i < 6; i++) c.box(0.7, 0.2, 0.7, { x: -w / 2 + 2 + ((i * 7.3) % (w - 4)), y: 0.28, z: ((i % 3) - 1) * (d / 2 - 2), ...ruin });
      });
    }
    // 三一八烈士纪念碑：民国十八年立在岛上的，今天还在；位置只是示意（在奉三无私殿址西侧）
    b.at({ x: X - 40, z: 986 }, (c) => {
      const hex = pieces.geo('jz-318-base', () => {
        const g = new THREE.CylinderGeometry(4.6, 5, 1.2, 6);
        g.translate(0, 0.6, 0);
        g.deleteAttribute('uv');
        return g;
      });
      const shaft = pieces.geo('jz-318-shaft', () => {
        const g = new THREE.CylinderGeometry(0.42, 0.85, 8.4, 6);
        g.translate(0, 4.2, 0);
        g.deleteAttribute('uv');
        return g;
      });
      c.add(hex, { mat: 'stone', ...ruin });
      c.add(shaft, { y: 1.2, mat: 'marble', ...ruin });
    });
  },
};
