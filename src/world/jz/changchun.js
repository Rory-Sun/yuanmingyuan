import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { J } from './layout.js';
import { buildCompound, houseRect } from './compound.js';
import { ribbonGeometry } from './ribbon.js';
import { makeReeds } from './reeds.js';
import { hall } from './hall.js';
import { TYPES } from './jiuzhou.js';

/**
 * 长春仙馆：正大光明西面隔水的一座岛。乾隆做皇子时住在这里；即位后逢节庆迎皇太后来住。
 *
 * 依据：
 *   文献（《日下旧闻考》卷八十一）：东院"门三楹，正殿五楹，后殿为绿荫轩，正殿西廊后为丽景轩"；
 *         西院"长春仙馆之西为含碧堂五楹，堂后为林虚桂静，左为古香斋……林虚桂静东稍南为墨池云，后有殿为随安室"
 *   遗址量测：岛和四面河道的位置、宽窄（岛上草地东西约 104 米、南北约 64 米）；西面的河今天还有水，北东南三面是芦苇荡；东南角今天有一座小桥
 *   图像（《圆明园四十景图》"长春仙馆"）：灰瓦卷棚、红柱、白墙；南岸临水一片空场，红色矮栏杆、湖石；
 *         北面河上一座带亭子的石拱桥，东南一座红栏木桥，西面一座红栏平桥；西院里一座方亭
 *   推定：每座房子的位置、进深和开间宽窄（只知道间数的几座照间数做），两院之间的墙和门，游廊的走法，桥的确切位置；
 *         "左为古香斋"的"左"按坐北朝南理解成东，但放不下，放在了林虚桂静西侧（存疑）；抑斋、服务用房没有做
 */
const CI = J.ccIsland;
export const CC = {
  x: -1542, // 岛的东西正中
  xe: -1522, // 东院（正殿长春仙馆）的中线
  xw: -1568, // 西院（含碧堂）的中线
  bridgeN: { x: -1522, z: 1096.5 }, // 北面的亭桥（正对东院）
  bridgeW: { x: -1601.5, z: 1128 }, // 西面的红栏平桥
  bridgeSE: { x: -1484, z: 1162 }, // 东南的红栏木桥（今天这里也有一座小桥）
};
const X = CC.x;
const XE = CC.xe;
const XW = CC.xw;
// 房子：[类型, x, z, 朝向, 棂心, 另给的参数, 名字]
const HOUSES = [
  // 东院：门三楹、正殿五楹（长春仙馆）、东西厢、后殿绿荫轩、正殿西廊后的丽景轩
  ['G', XE, 1155, 's', 3, {}, '宫门'],
  ['F', XE, 1138, 's', 2, {}, '长春仙馆'],
  ['B', XE - 14.5, 1147.5, 'e', 0, {}, '西厢'],
  ['B', XE + 14.5, 1147.5, 'w', 0, {}, '东厢'],
  ['A', XE, 1119, 's', 1, { roof: 'xuanshan' }, '绿荫轩'],
  ['D', XE - 16, 1121, 's', 3, {}, '丽景轩'],
  // 西院：含碧堂五楹、堂后林虚桂静、古香斋、墨池云、随安室、院中方亭
  ['F', XW, 1155, 's', 1, {}, '含碧堂'],
  ['A', XW - 4, 1132, 's', 3, {}, '林虚桂静'],
  ['B', XW - 17.5, 1132, 'e', 0, {}, '古香斋'],
  ['D', XW + 15, 1138, 's', 1, {}, '墨池云'],
  ['D', XW + 12, 1116, 's', 2, {}, '随安室'],
  ['P', XW - 12, 1145, 's', 0, {}, '方亭'],
];
// 院墙：南面一道接在含碧堂、宫门的两山上（前廊对着南岸的空场）
const WALLS = [
  [-1590, 1155, XW - 9.2, 1155], [XW + 9.2, 1155, XE - 5.6, 1155], [XE + 5.6, 1155, -1500, 1155],
  [-1590, 1155, -1590, 1106], [-1500, 1155, -1500, 1106],
  [-1590, 1106, XE - 6, 1106], [XE + 6, 1106, -1500, 1106], // 北墙让出一个口子：出去就是亭桥
  // 两院之间，当中留一道门
  [-1546, 1155, -1546, 1131], [-1546, 1128, -1546, 1106],
];
const LANG = [
  // 东院：正殿西廊（往北通到丽景轩），东边一道对称的
  [XE - 10, 1133, XE - 10, 1124.5], [XE + 10, 1133, XE + 10, 1123],
  // 西院：含碧堂背后沿西墙一条廊，接到古香斋
  [-1587.6, 1149.5, -1587.6, 1139],
];
// 湖石：南岸一溜、院子里几堆
const ROCKS = [[X - 26, 1167.5, 3.5, 7], [X + 12, 1168, 3, 6], [X + 30, 1166.5, 2.5, 4], [XW + 2, 1144, 2, 4], [-1550, 1124, 1.6, 3]];
const TREES = [[XE - 5.5, 1128, 'pine'], [XE + 5.5, 1128, 'pine'], [XW + 6, 1147, 'broadleaf'], [XW - 14, 1121, 'broadleaf'], [-1553, 1126, 'pine'], [X - 22, 1163, 'broadleaf'], [X + 24, 1163, 'broadleaf']];

export const changchun = {
  houses: HOUSES,
  trees: TREES,
  attach(group, ground) {
    // 今天北、东、南三面的河道淤成了芦苇荡：盖一层比水面高一点的低洼地，复原时沉下去
    const dry = J.ccRivers.filter((r) => !r.wet);
    const geo = ribbonGeometry(dry.map((r) => r.line), (M) => dry.find((r) => r.line === M).w / 2 + 0.8);
    this.fill = new THREE.Mesh(geo, ground.fillMaterial());
    this.fill.receiveShadow = true;
    this.fill.position.y = J.waterY + 0.32;
    group.add(this.fill);
    // 苇地上一丛丛的芦苇
    this.reeds = makeReeds(dry, ground.landAt, this.fill.position.y);
    group.add(this.reeds);
  },
  setProgress(p) {
    if (!this.fill) return;
    const k = Math.min(1, Math.max(0, (p - 0.1) / 0.16));
    this.fill.position.y = J.waterY + 0.32 - k * k * (3 - 2 * k) * 1.8;
    this.fill.visible = k < 1;
    this.reeds.position.y = this.fill.position.y - k * 1.2;
    this.reeds.visible = k < 1;
  },

  pave({ R, G, B }) {
    // 盛时：院子里砖墁地，房前一片；南岸临水的空场；其余是草地
    // 南岸临水的空场留成野草地（画上是土地夹着几片草，不是修剪的草坪，也不铺砖）
    G.blur(5);
    G.rect(CI.x0 + 2, CI.z0 + 2, CI.x1 - 2, 1159.5);
    G.rect(CI.x0 + 2, 1159.5, X - 34, CI.z1 - 2);
    G.rect(X + 34, 1159.5, CI.x1 - 2, CI.z1 - 2);
    G.blur(0);
    R.blur(1.5);
    for (const h of HOUSES) {
      const [x0, z0, x1, z1] = houseRect(h, 1.2);
      R.rect(x0, z0, x1, z1);
    }
    R.blur(0);
    // 今天：岛上一片草地，一条小路从东南的桥上来
    B.blur(2);
    B.line(CC.bridgeSE.x, CC.bridgeSE.z, X + 20, 1150, 2.2);
    B.blur(0);
  },

  build(pieces) {
    pieces.phase('ccw', 0.3, 0.7);
    pieces.phase('cc-now', 0.02, 0.18);
    const b = new Builder(pieces, { mat: 'stone', group: 'ccw', fate: 'rise', region: 'cc', seed: 1201 });
    buildCompound(pieces, { name: 'cc', seed: 1203, houses: HOUSES, walls: WALLS, lang: LANG, rocks: ROCKS });

    // ---- 南岸：一道红色矮栏杆，岸边一溜湖石（《四十景图》）----
    const rail = (x0, x1, z) => {
      const len = x1 - x0;
      b.at({ x: (x0 + x1) / 2, z }, (c) => {
        const n = Math.max(1, Math.round(len / 1.8));
        for (let i = 0; i <= n; i++) c.box(0.12, 0.85, 0.12, { x: -len / 2 + (i / n) * len, mat: 'wood', plain: true, noShadow: true });
        c.box(len, 0.08, 0.08, { y: 0.78, mat: 'wood', plain: true, noShadow: true });
        c.box(len, 0.06, 0.06, { y: 0.38, mat: 'wood', plain: true, noShadow: true });
      });
    };
    rail(XW - 10, XW + 10, 1166.8);
    rail(XE - 9, XE + 9, 1166.8);

    // ---- 桥 ----
    // 北面：石拱桥上一座方亭（亭桥）
    b.at({ x: CC.bridgeN.x, z: CC.bridgeN.z, ry: Math.PI / 2, group: 'ccw' }, (c) => {
      const L = 17;
      const w = 4.4;
      c.box(L, 1.0, w, { y: 0.2, mat: 'stone', plain: true });
      c.box(6, 1.4, w, { y: 1.0, mat: 'stone', plain: true }); // 拱背
      for (const s of [-1, 1]) {
        c.box(L - 1, 0.55, 0.22, { y: 1.2, z: s * (w / 2 - 0.11), mat: 'marble', plain: true });
      }
      c.box(4.6, 0.3, 4.6, { y: 2.4, mat: 'stone', plain: true });
      c.at({ y: 2.55 }, (t) => hall(t, pieces, { ...TYPES.P, group: 'ccw', plinth: 0.12, out: 0.35, rows: 5, tile: 0.46, paint: 'su' }));
    });
    // 东南：红栏木桥
    b.at({ x: CC.bridgeSE.x, z: CC.bridgeSE.z, ry: -0.42, group: 'ccw' }, (c) => {
      const L = 18;
      c.box(L, 0.22, 2.6, { y: 0.15, mat: 'wood', plain: true });
      for (const px of [-5, 0, 5]) for (const pz of [-1.1, 1.1]) c.box(0.28, 2.4, 0.28, { x: px, y: -2.1, z: pz, mat: 'wood', plain: true });
      for (const sz of [-1, 1]) {
        c.box(L, 0.08, 0.08, { y: 1.15, z: sz * 1.25, mat: 'wood', plain: true });
        c.box(L, 0.06, 0.06, { y: 0.7, z: sz * 1.25, mat: 'wood', plain: true });
        for (let i = 0; i <= 8; i++) c.box(0.12, 1.05, 0.12, { x: -L / 2 + (i / 8) * L, y: 0.25, z: sz * 1.25, mat: 'wood', plain: true });
      }
    });
    // 西面：红栏平桥
    b.at({ x: CC.bridgeW.x, z: CC.bridgeW.z, group: 'ccw' }, (c) => {
      const L = 16;
      c.box(L, 0.22, 2.8, { y: 0.15, mat: 'wood', plain: true });
      for (const px of [-4.5, 0, 4.5]) for (const pz of [-1.2, 1.2]) c.box(0.28, 2.4, 0.28, { x: px, y: -2.1, z: pz, mat: 'wood', plain: true });
      for (const sz of [-1, 1]) {
        c.box(L, 0.08, 0.08, { y: 1.15, z: sz * 1.35, mat: 'wood', plain: true });
        c.box(L, 0.06, 0.06, { y: 0.7, z: sz * 1.35, mat: 'wood', plain: true });
        for (let i = 0; i <= 7; i++) c.box(0.12, 1.05, 0.12, { x: -L / 2 + (i / 7) * L, y: 0.25, z: sz * 1.35, mat: 'wood', plain: true });
      }
    });

    // ---- 今天：东南角那座小桥（灰色桥面、铁栏杆，示意）----
    b.at({ x: CC.bridgeSE.x, z: CC.bridgeSE.z, ry: -0.42 }, (c) => {
      const o = { group: 'cc-now', fate: 'rubble', plain: true };
      c.box(17, 0.2, 2.2, { y: 0.35, mat: 'stone', ...o });
      for (const sz of [-1, 1]) {
        c.box(17, 0.06, 0.06, { y: 1.35, z: sz * 1.05, mat: 'tileGrey', ...o, noShadow: true });
        for (let i = 0; i <= 6; i++) c.box(0.07, 1.0, 0.07, { x: -8.5 + (i / 6) * 17, y: 0.4, z: sz * 1.05, mat: 'tileGrey', ...o, noShadow: true });
      }
    });
  },
};
