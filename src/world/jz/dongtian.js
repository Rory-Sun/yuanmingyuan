import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { yardWall } from './hall.js';
import { polyPavilion, flatBridge } from './compound.js';
import { taihuStone } from './jiuzhou.js';
import { ribbonGeometry } from './ribbon.js';
import { J } from './layout.js';
import { yard, ringWall } from '../xb/kit.js';

/**
 * 洞天深处（《四十景图》第四十景）：皇子们读书、住的地方，在勤政亲贤以东、园南墙上的福园门里。
 * 【文】《日下旧闻考》卷八十二：「洞天深處在如意館西稍南」「前宇乃諸皇子所居，為四所，東西二街，南北一街，前為福園門」；
 *   四所以西是书院：「前有前垂天貺，中為中天景物，東宇為斯文在兹，後為後天不老」，斯文在兹供孔子，匾是雍正写的；
 *   乾隆九年诗序说这里有溪、曲径、叠石、小瀑布，称"予兄弟舊時讀書舎"。
 * 【低等级来源，没有核对】书院分南北两岛：南岛上前垂天贶、中天景物各五间，北岛上后天不老五间；
 *   东四所照"田"字排，二百二十三间，道光二十六年（1846 年）改成两座院子、一百六十六间；整片南北约 140 米、东西约 200 米。
 * 【遗址】卫星影像和开放地图（2026 年 12 月）：北面一道窄河从北往南、在 z≈1010 拐向西；南面今天公园的南界在 z≈1150；
 *   西面是勤政亲贤东边的土山；东到福园门一带（x≈-940）。地面上是草地和树，看不出基址。
 *   这一带直到 2000 年还是福缘门村和鸭场，2004 年整平种树（低等级来源）。
 * 【推定】书院两岛之间、书院和四所之间的水道，四所每一所的格局（门、前殿、后殿、东西厢）和大小，福园门的位置，
 *   各座房子的开间 —— 都是推定的。复原到 1783 年，所以四所照改建以前的"田"字四座院子做。
 */
const STREAMS = [
  { w: 6, line: [[-1045, 996], [-1041, 1016], [-1040, 1048], [-1037, 1082], [-1040, 1118], [-1040, 1150]] }, // 书院和四所之间（北头接那道河）
  { w: 6, line: [[-1101, 1076], [-1084, 1080], [-1062, 1076], [-1040, 1080]] }, // 书院南北两岛之间
  { w: 5, line: [[-1101, 1010], [-1101, 1022], [-1102, 1046], [-1101, 1076]] }, // 书院西面（靠勤政亲贤的土山）
];
J.waters.push(...STREAMS);
// 今天盖回平地的范围：北头让开今天还有水的那道河
const LIDS = [STREAMS[0].line.slice(1), STREAMS[1].line, STREAMS[2].line.slice(1)];

// 四所：田字四座院子的中心
const COURTS = [[-1009, 1062], [-961, 1062], [-1009, 1119], [-961, 1119]];

export const dongtian = {
  name: 'dongtian',
  trees: [],
  pave(g) {
    const { R } = g;
    R.blur(1.2);
    R.rect(-990, 1034, -980, 1152); // 南北一街（福园门进来）
    R.rect(-1032, 1087, -938, 1095); // 东西街（两排院子之间）
    R.rect(-1032, 1030, -938, 1037); // 东西街（北头）
    for (const [x, z] of COURTS) R.rect(x - 5, z - 12, x + 5, z + 18);
    R.rect(-1080, 1108, -1064, 1124); // 书院前院
    R.blur(0);
  },
  build(pieces) {
    const ph = [0.3, 0.68];
    // ---- 书院：南岛前垂天贶、中天景物，东宇斯文在兹；北岛后天不老 ----
    const b = yard(pieces, {
      name: 'jzdt', seed: 8101, origin: [-1072, 1100], region: 'jzdt', phase: ph, tilt: 0,
      houses: [
        ['F', 0, 30, 's', 1], // 前垂天贶
        ['F', 0, 4, 's', 2], // 中天景物
        ['B', 21, 17, 'w', 1], // 斯文在兹（供孔子）
        ['A', 0, -50, 's', 1], // 后天不老
      ],
      lang: [[0, 8.5, 0, 25.5]],
    });
    const o = { group: 'jzdt', region: 'jzdt' };
    polyPavilion(b, pieces, -1090, 1036, { ...o, sides: 4, r: 2.0, colH: 2.9, plinth: 0.5 });
    // 过水的几座小桥
    flatBridge(b, -1072, 1078, { ry: -Math.PI / 2, len: 11, w: 2.4, kind: 'stone', ...o });
    flatBridge(b, -1040, 1104, { ry: 0, len: 11, w: 2.6, kind: 'stone', ...o });
    flatBridge(b, -1040, 1040, { ry: 0, len: 11, w: 2.4, kind: 'wood', ...o });
    // 叠石、小瀑布：书院西南、两岛之间水道的西头（"疊石""小瀑布"；位置示意）
    const stones = [0, 1, 2].map((k) => pieces.geo(`jz-taihu-${k}`, () => taihuStone(5 + k * 13)));
    const rr = b.rng;
    for (const [hx, hz, n, r] of [[-1097, 1084, 9, 3.6], [-1097, 1069, 6, 2.6], [-1056, 1090, 4, 2]]) {
      for (let i = 0; i < n; i++) {
        const a = rr.range(0, 6.28);
        const d = rr.range(0, r) * (i === 0 ? 0.2 : 1);
        const sc = rr.range(1.0, 1.9) * (i === 0 ? 1.4 : 1);
        b.add(stones[(i + n) % 3], { x: hx + Math.cos(a) * d, y: -0.5 + (i === 0 ? 0 : rr.range(0, 1.6)), z: hz + Math.sin(a) * d * 0.8, sx: sc * rr.range(0.9, 1.4), sy: sc * rr.range(0.8, 1.4), sz: sc, ry: rr.range(0, 6.28), mat: 'taihu', group: 'jzdt' });
      }
    }
    // 小瀑布：叠石上挂下来的一道水（一片竖着的水面）
    b.box(1.6, 2.6, 0.12, { x: -1096, y: -0.5, z: 1080.6, mat: 'glass', group: 'jzdt', plain: true, noShadow: true });

    // ---- 四所：田字四座院子，每所 门、前殿、后殿、东西厢 ----
    COURTS.forEach(([cx, cz], i) => {
      yard(pieces, {
        name: 'jzdt', seed: 8110 + i, origin: [cx, cz], region: 'jzdt', phase: ph, tilt: 0,
        houses: [
          ['B', 0, 19, 's', 0], // 门
          ['A', 0, 1, 's', 1], // 前殿
          ['A', 0, -16, 's', 2], // 后殿
          ['B', -14.5, -4, 'e', 0], ['B', 14.5, -4, 'w', 0], // 东西厢
        ],
        walls: ringWall(-19, -23, 19, 22.5, [['s', 0, 4]]),
      });
      dongtian.trees.push([cx - 8, cz + 10, 'pine'], [cx + 8, cz + 10, 'broadleaf']);
    });
    // 四所外围一圈墙；南墙上福园门
    for (const [x0, z0, x1, z1] of ringWall(-1032, 1033, -938, 1148, [['s', -985, 12], ['n', -985, 10], ['w', 1091, 8]])) yardWall(b, pieces, x0, z0, x1, z1, { group: 'jzdtl', h: 3, mat: 'whitewash' });
    yard(pieces, {
      name: 'jzdt', seed: 8120, origin: [-985, 1153], region: 'jzdt', phase: ph, tilt: 0,
      houses: [[{ bays: [3.2, 3.6, 3.2], deep: [2.3, 2.3], colH: 3.6, roof: 'xieshan', doors: [1], backDoors: [1], open: true }, 0, 0, 's', 3]], // 福园门
    });
    // 园南墙（虎皮石）：福园门两边，书院前留出水口
    yardWall(b, pieces, -1108, 1154, -1045, 1154, { group: 'jzdtl', h: 4.2, mat: 'rubbleWall', t: 0.7 });
    yardWall(b, pieces, -1035, 1154, -991, 1154, { group: 'jzdtl', h: 4.2, mat: 'rubbleWall', t: 0.7 });
    yardWall(b, pieces, -979, 1154, -936, 1154, { group: 'jzdtl', h: 4.2, mat: 'rubbleWall', t: 0.7 });
  },
  // 书院的几道水今天没有：盖一层和四周一样的地面，复原时沉下去
  attach(group, ground) {
    const m = new THREE.Mesh(ribbonGeometry(LIDS, () => 4.2), ground.fillMaterial());
    m.position.y = 0.03;
    m.receiveShadow = true;
    group.add(m);
    this.fill = m;
  },
  setProgress(p) {
    if (!this.fill) return;
    const k = Math.min(1, Math.max(0, (p - 0.12) / 0.16));
    this.fill.position.y = 0.03 - k * k * (3 - 2 * k) * 2.6;
    this.fill.visible = k < 1;
  },
};
