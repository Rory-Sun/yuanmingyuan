import { Builder } from '../pieces.js';
import { hall } from '../jz/hall.js';
import { flatBridge } from '../jz/compound.js';
import { N, grid, XN_THEN, XN_NOW, XN_PINES } from './layout.js';
import { yard, ringWall, quad } from '../xb/kit.js';
import { paddies } from './paddy.js';

/**
 * 澹泊宁静（《四十景图》第二十景）：稻田当中一座"田"字形的殿，雍正五年（1727 年）以前建成，俗称田字房。
 * 【文】《日下旧闻考》卷八十一：「日天琳宇迤東稍南，稻田彌望，河水周環，中有田字式殿，凡四門，其東、北面皆有樓。北樓正宇為澹泊寧静，
 *   東為曙光樓。殿之東門外為翠扶樓。西門外別垣内宇為多稼軒，南向七楹。其東臨稻畦者，前為觀稼軒，後為怡情悦目、為稻香亭」；
 *   乾隆诗序：「仿田字為房，密室周遮，塵氛不到」。
 * 【遗址】2020 年起分三期发掘（北京市考古研究院、圆明园管理处、北京大学等；见 2022 年 11 月的报道）：田字房的基址整个露出来，
 *   三十三间，每间 4.48 米见方，廊深 1.28 米（和万方安和是同一套尺寸），台基残高约 0.55 米，局部留着虎皮石和阶条石；
 *   四个天井各 3.8 米见方（样式房图上画得比房间大，发掘改正了图）；殿北有稻田，田的南北两边有埂，一条约 12–13 米宽；东、西、北三面是稻田。
 *   我能看到的两套卫星影像都早于发掘，看不到基址：模型里的位置取的是林子里那块空地的中心（±10 米）。
 * 【图】《四十景图》（从南往北看，隔着池子）：田字房是一座低矮方正的单层房子，灰瓦，红柱，白台基，天井里有树长出来；
 *   它东面一架木架子（藤萝架），再东两座平顶带红栏的小房；左边远处是一块块稻田。画上看不出文字里说的"东、北面皆有楼"。
 * 【推定】三十三间的分法：横三条、竖三条，各七间，九个交点共用（3×7 + 3×7 − 9 = 33）。每条做成"一间进深、两面出廊"，这样天井是 6.4 米见方，
 *   比发掘量的 3.8 米大（要对上得把内廊去掉，没有做）；全做成单层（照画，没有做北楼和曙光楼）。
 *   翠扶楼、多稼轩和它的小院、观稼轩、稻香亭、藤萝架、通映水兰香的木桥的位置大小，稻田怎么分块，都是照文字和画配的。
 */
const D = N.db;
const at = (u, v) => grid(D.x, D.z, u, v);
N.boxes.xndb = { x0: -1456, x1: -1275, z0: 432, z1: 588 };
XN_THEN.push(quad(at, -58, -24, 60, 26));
// 今天：发掘出来的基址露着（据报道已向游人开放）
XN_NOW.push(quad(at, -25, -25, 25, 25));

const BAY = 4.48; // 面阔、进深：一丈四尺
const LANG = 1.28; // 廊深：四尺
const OUT = 0.86; // 台明出沿（同万方安和）
const TOP = 0.55; // 台基高（发掘：残高约 0.55 米）
const NOW = 0.35; // 今天露着的那一截
const OFF = 3 * BAY; // 外面两条的中线离当中一条多远
const LEN = 7 * BAY + 2 * LANG + 2 * OUT; // 一条的通长
const WID = BAY + 2 * LANG + 2 * OUT; // 一条的宽
// 天井里长出来的树（画上有）
for (const su of [-1, 1]) for (const sv of [-1, 1]) XN_PINES.push([...at(su * OFF * 0.5, sv * OFF * 0.5), 'broadleaf']);

export const danbo = {
  name: 'danbo',
  build(pieces, ground) {
    pieces.phase('xndb', 0.24, 0.6);
    pieces.phase('xndb-roof', 0.48, 0.78);
    pieces.phase('xndb-base', 0, 1);
    const g = { group: 'xndb' };
    const b = new Builder(pieces, { mat: 'stone', group: 'xndb', fate: 'rise', region: 'xnDb', seed: 8401 });
    b.at({ x: D.x, z: D.z, ry: N.tilt }, (c) => {
      const body = { ...g, colH: 3.68, roof: 'xieshan', ring: true, plinth: 0.14, out: OUT, rows: 6, tile: 0.44, paint: 'su', lattice: 1, over: 1.2, sideWalls: true };
      const bar = [LANG, BAY, BAY, BAY, BAY, BAY, BAY, BAY, LANG];
      const deep = [LANG, BAY, LANG];
      let k = 0;
      for (const o of [-OFF, 0, OFF]) {
        // 台基：今天还在的下半截（幸存），盛时再高出一截
        c.box(LEN, NOW + 0.6, WID, { y: -0.6, z: o, mat: 'stone', group: 'xndb-base', fate: 'survive', plain: true });
        c.box(WID, NOW + 0.6, LEN, { x: o, y: -0.6, mat: 'stone', group: 'xndb-base', fate: 'survive', plain: true });
        c.box(LEN - 0.04, TOP - NOW - 0.14, WID - 0.04, { y: NOW, z: o, mat: 'stone', ...g, plain: true, order: 0 });
        c.box(WID - 0.04, TOP - NOW - 0.14, LEN - 0.04, { x: o, y: NOW, mat: 'stone', ...g, plain: true, order: 0 });
        // 横三条、竖三条叠在一起（屋顶相交处自然成沟；台面各错开一厘米）
        c.at({ y: TOP - 0.14 + 0.01 * k++, z: o }, (q) => hall(q, pieces, { ...body, bays: bar, deep, doors: [4], backDoors: [4] }));
        c.at({ x: o, y: TOP - 0.14 + 0.01 * k++, ry: Math.PI / 2 }, (q) => hall(q, pieces, { ...body, bays: bar, deep, doors: [4], backDoors: [4] }));
      }
      // 四门的踏跺（如意踏跺；发掘见到）
      for (const [x, z, ry] of [[0, LEN / 2, 0], [0, -LEN / 2, Math.PI], [LEN / 2, 0, Math.PI / 2], [-LEN / 2, 0, -Math.PI / 2]]) {
        c.at({ x, z, ry }, (q) => {
          for (let i = 0; i < 3; i++) q.box(3.4 - i * 0.3, 0.18, 0.34, { y: TOP - 0.18 * (i + 1), z: 0.34 * (i + 0.5), mat: 'stone', ...g, plain: true, order: 0.03 });
        });
      }
      // 藤萝架：殿东、翠扶楼西
      c.at({ x: 24, z: -2 }, (q) => {
        const w = { mat: 'wood', ...g, plain: true, noShadow: true };
        for (const x of [-2, 2]) for (const z of [-3.6, 0, 3.6]) q.box(0.18, 2.7, 0.18, { x, z, ...w });
        for (const x of [-2, 2]) q.box(0.14, 0.16, 8.4, { x, y: 2.7, ...w });
        for (let i = 0; i < 9; i++) q.box(5, 0.1, 0.12, { y: 2.86, z: -4 + i, ...w });
      });
    });

    // ---- 四周的几座：翠扶楼（东门外）、多稼轩一院（西门外）、观稼轩和稻香亭（东面临稻田）----
    const by = yard(pieces, {
      name: 'xndb', seed: 8402, origin: [D.x, D.z], region: 'xnDb', tilt: N.tilt, phase: [0.3, 0.66],
      houses: [
        [{ bays: [3.2, 3.6, 3.2], deep: [1.2, 4.6, 1.2], colH: 3.3 }, 33, -2, 's', 1, { two: true }], // 翠扶楼：三间，朝南
        ['C', -41, 1, 's', 1], // 多稼轩：朝南七间
        ['B', 50, 15, 'e', 0], // 观稼轩
        ['P', 50, -8, 'e', 0], // 稻香亭
      ],
      walls: ringWall(-56, -9, -27, 13, [['s', -41, 3], ['e', 2, 2.4]]),
    });
    // 殿北的稻田（一条 12–13 米宽）、东面的稻田
    paddies(pieces, ground, [D.x, D.z], [-30, -37, 30, -24.5], { nu: 5, nv: 1, group: 'xndb', region: 'xnDb', seed: 8403 });
    paddies(pieces, ground, [D.x, D.z], [60, -44, 116, 26], { nu: 4, nv: 5, group: 'xndb', region: 'xnDb', seed: 8404 });
    // "度河桥而西为映水兰香"：西南那条河上的木桥
    flatBridge(by, -1458, 541, { ry: 0.5, len: 12, w: 2.6, kind: 'wood', group: 'xndb', region: 'xnDb' });
  },
};
