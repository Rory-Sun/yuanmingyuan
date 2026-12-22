import { Builder } from '../pieces.js';
import { buildCompound, houseRect, twoStorey } from './compound.js';
import { hall } from './hall.js';
import { MODERN, modernShed } from './today.js';
import { makeBamboo } from './reeds.js';

/**
 * 勤政亲贤：正大光明东面的一组院落，皇帝驻园时日常办事、召见臣工的地方。
 *
 * 依据：
 *   文献：《日下旧闻考》卷八十："勤政亲贤正殿五楹"；飞云轩"东有阁为静鉴"，静鉴阁东为芳碧丛；"保合太和正殿三楹，后为富春楼，楼东为竹林清响"。
 *         《紫禁城》贺艳、吴祥艳文：整组近方形，分东、中、西三路，主要建筑朝南；西路自南而北司房、飞云轩、怀清芬、秀木佳荫、生秋庭；
 *         勤政殿在飞云轩西南再往西伸出的小跨院里，殿前近方形的回廊院，南面正中垂花门，殿后靠墙叠太湖石；
 *         中路倒座房、芳碧丛、保合太和殿、富春楼，竹林清响在富春楼东北的小跨院；东路吉祥所是几层小合院；东、北两面土山围合。
 *         圆明园管理处：芳碧丛是南向四面围廊的五间敞厅，保合太和九间、前接三间抱厦（和《日下旧闻考》的"三楹"不合，这里取九间）
 *   遗址量测：今天西南角（勤政殿、飞云轩一带）压着一组现代办公平房（-1309…-1226，1103…1176），其余是草地和树
 *   图像（《圆明园四十景图》"勤政亲贤"）：南面一长排房子，当中门前一道红色影壁；后面几进院子，游廊相连，白墙灰瓦
 *   推定：每座房子的位置、进深、开间宽窄（只有勤政殿、芳碧丛、保合太和的间数有记载）；整组的四至（取南北约 140 米、东西约 158 米，
 *         一说南北 150、东西 170 米）；院墙和游廊的走法；土山的位置和高矮
 */
export const QZ = {
  qin: { x: -1274, z: 1140 }, // 勤政殿
  xw: -1245, // 西路
  xc: -1195, // 中路
  xe: -1151, // 东路
  south: 1178, // 南墙
  north: 1040, // 北墙
  west: -1290,
  east: -1132,
};
const { xw: XW, xc: XC, xe: XE } = QZ;
// 三路各一个包围球
const REG = (x) => (x < -1222 ? 'qzw' : x < -1170 ? 'qzc' : 'qze');

// 勤政殿：五间，前出三间抱厦（一说前后各接抱厦三间，这里只做了前面的）
const QIN = { bays: [3.4, 3.8, 4.2, 3.8, 3.4], deep: [1.4, 6.2, 1.4], colH: 4.1, plinth: 0.8, out: 1.0, roof: 'xieshan', porch: 'sn', doors: [1, 2, 3], backDoors: [2], over: 1.3, rows: 7, lattice: 2 };
// 芳碧丛：南向五间敞厅，四面围廊
const FANG = { bays: [1.4, 3.6, 3.9, 4.2, 3.9, 3.6, 1.4], deep: [1.4, 4.4, 4.4, 1.4], colH: 3.8, plinth: 0.7, out: 1.1, roof: 'xieshan', ring: true, doors: [0, 1, 2, 3, 4], backDoors: [0, 1, 2, 3, 4], open: true, over: 1.3, rows: 7, lattice: 1 };
// 保合太和殿：九间，前接三间抱厦
const BAO = { bays: [3.3, 3.5, 3.6, 3.7, 4.0, 3.7, 3.6, 3.5, 3.3], deep: [1.5, 6.4, 1.5], colH: 4.3, plinth: 0.9, out: 1.1, roof: 'xieshan', porch: 'sn', doors: [3, 4, 5], backDoors: [4], over: 1.35, rows: 8, lattice: 2 };
// 垂花门：一间
const CHUI = { bays: [3.4], deep: [1.7, 1.7], colH: 3.2, plinth: 0.45, roof: 'xuanshan', doors: [0], backDoors: [0], open: true, sideWalls: false, over: 1.0 };

// 房子：[类型, x, z, 朝向, 棂心, 另给的参数, 名字]
// 南面：西路的值房和中路的倒座房连成一长排，背朝外（《四十景图》前景就是这样一长排房子，当中门前一道红影壁）
const HOUSES = [
  // 西路
  ['C', XW, 1173, 'n', 0, {}, '司房'],
  ['F', XW, 1151, 's', 1, {}, '飞云轩'],
  ['F', XW, 1127, 's', 3, {}, '怀清芬'],
  ['A', XW, 1104, 's', 1, { roof: 'xuanshan' }, '秀木佳荫'],
  ['D', XW, 1082, 's', 0, {}, '生秋庭'],
  // 中路
  ['G', XC, 1173, 'n', 3, {}, '宫门'],
  ['A', XC - 15.2, 1173, 'n', 0, {}, '倒座房'],
  ['A', XC + 15.2, 1173, 'n', 0, {}, '倒座房'],
  [FANG, XC, 1150, 's', 1, {}, '芳碧丛'],
  [BAO, XC, 1112, 's', 2, {}, '保合太和殿'],
  ['D', XC + 15, 1056, 's', 2, {}, '竹林清响'],
  // 东路：吉祥所，几层小合院
  ['G', XE, 1173, 's', 0, {}, '吉祥所'],
  ['A', XE, 1153, 's', 0, {}, '吉祥所'],
  ['B', XE - 12, 1136, 'e', 0, {}, '吉祥所'],
  ['B', XE + 12, 1136, 'w', 0, {}, '吉祥所'],
  ['A', XE, 1120, 's', 0, {}, '吉祥所'],
  ['A', XE, 1094, 's', 0, { roof: 'xuanshan' }, '吉祥所'],
  ['B', XE, 1068, 's', 0, {}, '吉祥所'],
];
const W0 = QZ.west;
const W1 = QZ.east;
const S = QZ.south;
const N = QZ.north;
const WALLS = [
  // 外圈（西墙南段就是正大光明东墙，不另砌）
  [-1260.5, 1124, -1260.5, N], [-1260.5, N, W1, N], [W1, N, W1, S], // 西路北段以西是土山，墙收在西路旁边
  [W0, S, QZ.qin.x - 2.5, S], [QZ.qin.x + 2.5, S, W0 + 32, S], // 勤政殿小院
  [XW + 12.6, 1176.6, XC - 24.4, 1176.6], // 值房和倒座房之间
  [-1170, S, XE - 5.6, S], [XE + 5.6, S, W1, S], // 东路
  // 勤政殿小院：东墙、北墙（殿后靠墙叠石）
  [W0 + 32, S, W0 + 32, 1124], [W0, 1124, W0 + 32, 1124],
  // 三路之间
  [-1222, 1135, -1222, N], [-1170, S, -1170, N],
  // 东路的几层院子
  [-1170, 1108, XE - 3, 1108], [XE + 3, 1108, W1, 1108], [-1170, 1081, XE - 3, 1081], [XE + 3, 1081, W1, 1081],
  // 竹林清响的小院（富春楼东北）
  [XC + 5, 1068, -1170, 1068], [XC + 5, 1068, XC + 5, 1058.5], [XC + 5, 1055.5, XC + 5, N],
];
// 游廊（《四十景图》上一进进院子之间都连着廊子）
const LANG = [
  // 勤政殿前的回廊院：东西两边、南面（当中垂花门）
  [W0 + 3, 1149, W0 + 3, 1172], [W0 + 29, 1149, W0 + 29, 1172],
  [W0 + 3, 1173.5, QZ.qin.x - 2.6, 1173.5], [QZ.qin.x + 2.6, 1173.5, W0 + 29, 1173.5],
  // 西路：两边各一道南北长廊，从值房一直到生秋庭
  [XW - 10.6, 1167.5, XW - 10.6, 1088], [XW + 10.6, 1167.5, XW + 10.6, 1088],
  // 飞云轩—静鉴阁—芳碧丛：一道东西向的廊
  [XW + 12, 1149, -1229, 1149], [-1215, 1149, XC - 12.2, 1149],
  // 中路：倒座房到芳碧丛、芳碧丛到保合太和殿的抱厦、保合太和殿到富春楼，东西各一道
  [XC - 13.4, 1168, XC - 13.4, 1152], [XC + 13.4, 1168, XC + 13.4, 1152],
  [XC - 9, 1143, XC - 9, 1119], [XC + 9, 1143, XC + 9, 1119],
  [XC - 12, 1104.5, XC - 12, 1083.5], [XC + 12, 1104.5, XC + 12, 1083.5],
  // 东路：门到前院正房
  [XE - 10.6, 1169.5, XE - 10.6, 1153], [XE + 10.6, 1169.5, XE + 10.6, 1153],
];
const ROCKS = [[QZ.qin.x - 4, 1128.5, 3.6, 9], [QZ.qin.x + 7, 1129, 2.4, 5], [XC - 14, 1132, 2.6, 6, 'survive'], [XC + 14, 1134, 2.2, 4, 'survive'], [XW - 5, 1116, 2, 4], [XW + 5, 1093, 1.8, 3], [XC + 6, 1064, 2.2, 5]];
const TREES = [
  [W0 + 9, 1158, 'pine'], [W0 + 23, 1158, 'pine'], [W0 + 9, 1166, 'pine'], [W0 + 23, 1166, 'pine'],
  [XC - 6, 1162, 'pine'], [XC + 6, 1162, 'pine'],
  [XW + 6, 1139, 'broadleaf'], [XW - 6, 1139, 'pine'], [XW - 6, 1093, 'broadleaf'], [XW + 6, 1116, 'pine'],
  [XC - 17.5, 1092, 'pine'], [XC + 17.5, 1092, 'broadleaf'],
  [XE + 4, 1145, 'broadleaf'], [XE - 6, 1101.5, 'broadleaf'], [XE + 10, 1074, 'pine'], [XE - 5, 1127.5, 'pine'],
];

// 竹林清响：富春楼东北的小院，院里一片竹子（名字就是这个意思；竹子的多少、位置是推定的）
const BAMBOO = [XC + 6.2, 1042.5, -1172, 1066.5];

export const qinzheng = {
  houses: HOUSES,
  trees: TREES,
  walls: WALLS,
  lang: LANG,
  // 院子的范围（在这里面的空地上补种院中树）和各路的甬路
  yard: { x0: -1290, x1: W1, z0: N, z1: S },
  paths: [[XC, 1084, 1171], [XW, 1086, 1169], [XE, 1072, 1170]],
  // 不在 HOUSES 表里的几座（勤政殿和它的院子、两座抱厦、静鉴阁、富春楼）、竹林清响的小院、西边的土山
  avoid: [[-1295, N - 5, -1260.5, 1124], [-1290, 1124, -1258, 1178], [XC - 7, 1116, XC + 7, 1126], [-1228, 1144, -1216, 1155], [XC - 10.5, 1072, XC + 10.5, 1084.5], [XC + 5, N, -1170, 1068]],
  attach(group, ground) {
    const zl = HOUSES.find((h) => h[6] === '竹林清响');
    const r = houseRect(zl, 1.0, 2);
    this.bamboo = makeBamboo(BAMBOO, 70, ground.groundY, (x, z) => (x > r[0] && x < r[2] && z > r[1] && z < r[3]) || Math.abs(x - (XC + 12)) < 1.8 || Math.hypot(x - (XC + 6), z - 1064) < 3);
    group.add(this.bamboo);
  },
  setProgress(p) {
    if (!this.bamboo) return;
    // 和院里的树一样，复原快结束时长出来
    const k = Math.min(1, Math.max(0, (p - 0.62) / 0.3));
    this.bamboo.visible = k > 0;
    this.bamboo.position.y = -6.5 * (1 - k * k * (3 - 2 * k));
  },
  pave({ R, S: Y, B }) {
    R.blur(1.5);
    for (const h of HOUSES) {
      const [x0, z0, x1, z1] = houseRect(h, 1.2);
      R.rect(x0, z0, x1, z1);
    }
    const q = houseRect([QIN, QZ.qin.x, QZ.qin.z, 's'], 1.2, 7);
    R.rect(q[0], q[1], q[2], q[3]);
    R.rect(W0 + 14, 1147, W0 + 18, 1172); // 勤政殿前的甬路
    // 《四十景图》"勤政親賢"上几路院子都是素土；靠北生秋庭后面、富春楼四周留着草木
    Y.blur(3);
    Y.rect(W0 + 1, 1084, W1 - 1, S - 1);
    // 各路当中一条甬路
    R.rect(XC - 2, 1155, XC + 2, 1171);
    R.rect(XC - 2, 1121, XC + 2, 1145);
    R.rect(XC - 2, 1084, XC + 2, 1106);
    R.rect(XW - 1.8, 1086, XW + 1.8, 1169);
    R.rect(XE - 1.8, 1072, XE + 1.8, 1170);
    R.rect(W0 + 10, S, XE + 8, S + 5); // 南墙外一溜
    R.blur(0);
    // 今天：平房院子里的水泥地、门前的路
    B.blur(1.5);
    B.rect(-1298, 1121, -1274, 1156);
    B.line(-1262, 1152, -1215, 1146, 4);
    B.line(-1215, 1146, -1160, 1150, 3);
    B.blur(0);
  },
  build(pieces) {
    const { b, halls } = buildCompound(pieces, { name: 'qz', seed: 1303, houses: HOUSES, walls: WALLS, lang: LANG, rocks: ROCKS, regionOf: REG });
    this.halls = halls;
    // 勤政殿和它前面的三间抱厦
    b.at({ x: QZ.qin.x, z: QZ.qin.z, region: 'qzw' }, (c) => {
      const r = hall(c, pieces, { group: 'qz', paint: 'xuan', stairs: [{ side: 'n', at: 0, w: 3 }], ...QIN });
      // 东书房：殿东的一间套间（夏天在殿里召见，春秋在书房 ——《竹叶亭杂记》）。做成接在东山墙外的一间耳房，样子是推定的
      c.at({ x: r.W / 2 + 1.0 + 2.1, z: -0.8 }, (e) => {
        hall(e, pieces, { group: 'qz', bays: [3.6], deep: [4.2], colH: 3.1, plinth: 0.6, out: 0.3, roof: 'yingshan', doors: [0], rows: 4, tile: 0.46, paint: 'su', lattice: 2, stairs: [] });
      });
      c.at({ z: r.D / 2 + 1.0 + 2.3 }, (p) => {
        hall(p, pieces, {
          group: 'qz', bays: [3.8, 4.2, 3.8], deep: [4.6], colH: 3.7, plinth: 0.8, out: 0.8, roof: 'xuanshan',
          doors: [0, 1, 2], backDoors: [0, 1, 2], open: true, sideWalls: false, over: 1.0, rows: 6, paint: 'xuan',
          stairs: [{ side: 's', at: 0, w: 5 }],
        });
      });
    });
    // 垂花门
    b.at({ x: QZ.qin.x, z: 1173.5, region: 'qzw' }, (c) => hall(c, pieces, { group: 'qz', rows: 4, tile: 0.46, paint: 'su', stairs: [{ side: 's', at: 0, w: 3 }, { side: 'n', at: 0, w: 3 }], ...CHUI }));
    // 保合太和殿前的三间抱厦
    b.at({ x: XC, z: 1112 + 9.4 / 2 + 1.1 + 2.3, region: 'qzc' }, (c) => {
      hall(c, pieces, {
        group: 'qz', bays: [3.7, 4.0, 3.7], deep: [4.6], colH: 3.9, plinth: 0.9, out: 0.8, roof: 'xuanshan',
        doors: [0, 1, 2], backDoors: [0, 1, 2], open: true, sideWalls: false, over: 1.0, rows: 6,
        stairs: [{ side: 's', at: 0, w: 5 }],
      });
    });
    // 静鉴阁：飞云轩东面的一座阁（两层）
    twoStorey(b, pieces, -1222, 1149, { group: 'qz', bays: [3.0, 3.4, 3.0], deep: [1.2, 4.6, 1.2], lattice: 1, region: 'qzc' });
    // 富春楼：保合太和殿后的一座楼（两层五间）
    twoStorey(b, pieces, XC, 1078, { group: 'qz', bays: [3.2, 3.4, 3.7, 3.4, 3.2], deep: [1.3, 5.6, 1.3], lattice: 2, region: 'qzc' });
    // 宫门前的红影壁（《四十景图》）
    b.box(16, 3.2, 0.9, { x: XC, z: S + 7.5, mat: 'wood', plain: true, group: 'qzl' });
    b.box(16.6, 0.4, 1.3, { x: XC, y: 3.2, z: S + 7.5, mat: 'tileGrey', plain: true, group: 'qzl' });
    b.box(16.4, 0.5, 1.1, { x: XC, z: S + 7.5, mat: 'stone', plain: true, group: 'qzl' });

    // ---- 今天：西南角的现代平房 ----
    pieces.phase('qz-now', 0.02, 0.18);
    const bn = new Builder(pieces, { mat: 'stone', group: 'qz-now', fate: 'rubble', region: 'qz', seed: 1301 });
    for (const m of MODERN) modernShed(bn, m, 'qz-now');
    // 芳碧丛、保合太和殿一带草地里散着的柱础（文献说今天能看到；块数和位置是示意）
    const rr = bn.rng;
    for (let i = 0; i < 14; i++) {
      const x = XC + rr.range(-17, 17);
      const z = rr.range(1104, 1156);
      bn.box(0.85, 0.28, 0.85, { x, y: -0.06, z, ry: rr.range(-0.3, 0.3), mat: 'stone', group: 'qz-now', fate: 'rubble' });
    }
  },
};
