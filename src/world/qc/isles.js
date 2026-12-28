import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { hall, corridor } from '../jz/hall.js';
import { polyPavilion, flatBridge, zigzagBridge } from '../jz/compound.js';
import { rockSet, rockPile } from '../jz/jiuzhou.js';
import { extrudeOutline, lathe, merge } from '../../geo/kit.js';
import { yard } from '../xb/kit.js';
import { Q, QC_THEN, QC_BOTH, QC_PINES } from './layout.js';

/**
 * 湖里的几处：鉴碧亭、残桥和天心水面、涵秋馆和仙人承露台、凤麟洲、浩然亭。
 * 【文】（王开玺《圆明园三百年祭》、圆明园管理处的景点介绍，都是转引）
 *   鉴碧亭：宫门西北湖中小岛上，"重檐四方大亭，面阔三楹，四面皆出有回廊"；1992 年（一说 1993 年）原址复建。
 *   残桥：敷春堂西宫门外跨溪的单孔石券桥，"如今仍残留多半个单孔石拱"，是三园近二百座桥里唯一留到今天的。
 *   天心水面：鉴碧亭北、敷春堂西的小岛上，五间殿，前后各出抱厦三间。
 *   涵秋馆：南北长的岛，馆在北部，"南向七间双工字大殿，前后殿皆为七间前后有廊，双工字殿中间为叠石喷泉，殿东墙外设高台蓄水池供水"，
 *     "西侧为跨溪木桥一座，上覆五间桥廊"；1987 年清理基址，"古建基址今保存完好"。
 *   仙人承露台：涵秋馆东山外侧山凹，面东临湖，台前四柱石栏；青山石基高 1.28 米、砖砌方台 0.96 米、圆形石须弥座 2.66 米、铜仙人连莲座 2.43 米（百科称"依清代藏图"）。
 *     铜像早已不存，圆石座民国时移到中山公园；1989 年整理台基、重刻了一尊墨玉石仙人。
 *   凤麟洲：东湖里西大东小两座岛，曲桥相连；西岛由南往北绣漪轩（三间敞轩，南设码头）、凤麟洲殿（七间两卷，前接五间抱厦）、东跨院三间；
 *     东岛一座小四合院（正房五间、东西配房各三间）。1992 年整修驳岸、清理基址，"西岛东南隅之叠石为原存旧物"，西侧新修了一道九曲桥。
 *   浩然亭：凤麟洲正北隔水，原是重檐四方亭；1992 年在原址复建成了重檐六方亭。
 * 【遗址】岛和岸线照开放街道地图；鉴碧亭的位置、外廓（约 15 × 14 米）照开放地图上的建筑轮廓；残桥、天心水面、涵秋馆、凤麟洲的位置照开放地图上的标点；
 *   涵秋馆西侧今天那座桥的位置照开放地图（盛时的廊桥放在同一处）。残桥的标点在水道西岸上，桥挪到水道正中、东西向跨过去。
 *   残桥照咸丰五年（1855 年）档案里"一孔石券桥，桥通宽 4.06 米，通长 25.92 米，通高 4.80 米，金门面宽 3.20 米，中高 3.84 米，向东可通至敷春堂西宫门"的数做 ——
 *   位置和园方说的"敷春堂西宫门外跨溪石券桥"对得上，但没有人明说就是这一座。
 *   石栏、券石、桥面两边的仰天石照北京官式石桥的通例做（望柱、栏板、抱鼓石），残桥原来是不是这样的栏杆没有查到。
 * 【推定】各座的开间尺寸、柱高、屋顶样式；天心水面、涵秋馆、凤麟洲各座在岛上的具体位置；残桥的石栏、今天残存的是哪一半和残到什么样子；
 *   涵秋馆东山做成一道五米高的土冈；仙人的样子是示意；浩然亭的位置只知道"凤麟洲正北"，放在北岸上；今天各处基址露出多少是示意。
 */
const JB = { x: -166, z: 1338, ry: 0.22 };
const CQ = { x: -170, z: 1249 }; // 水道正中（开放地图的标点在西岸上）
const TX = { x: -222, z: 1222 };
const HQ = { x: -176, z: 990 };
const CL = { x: -128, z: 993 };
const FL = { x: -42, z: 962 };
const HR = { x: -45, z: 816 };

Q.boxes.qcjb = { x0: -205, x1: -128, z0: 1305, z1: 1370 };
Q.boxes.qctx = { x0: -268, x1: -168, z0: 1172, z1: 1272 };
Q.boxes.qchq = { x0: -240, x1: -112, z0: 940, z1: 1040 };
Q.boxes.qcfl = { x0: -112, x1: 30, z0: 800, z1: 1000 };
Q.hills.push({ x: -148, z: 992, rx: 9, rz: 24, h: 5 });
QC_BOTH.push([JB.x - 11, JB.z - 11, JB.x + 11, JB.z + 11], [CQ.x - 15, CQ.z - 5, CQ.x + 15, CQ.z + 5], [CL.x - 4, CL.z - 5, CL.x + 9, CL.z + 5], [HR.x - 6, HR.z - 6, HR.x + 6, HR.z + 6]);
QC_THEN.push([TX.x - 14, TX.z - 12, TX.x + 14, TX.z + 12], [HQ.x - 18, HQ.z - 18, HQ.x + 24, HQ.z + 18], [FL.x - 16, FL.z - 14, FL.x + 26, FL.z + 28], [FL.x + 35, FL.z - 24, FL.x + 57, FL.z - 2]);
QC_PINES.push([HQ.x - 22, HQ.z + 22, 'broadleaf'], [HQ.x + 20, HQ.z + 24, 'broadleaf'], [TX.x - 18, TX.z + 16, 'broadleaf'], [TX.x + 18, TX.z - 14, 'pine'], [FL.x - 20, FL.z + 6, 'broadleaf'], [FL.x - 19, FL.z - 20, 'pine']);

const B7 = [3.2, 3.3, 3.4, 3.7, 3.4, 3.3, 3.2];
const B5 = [3.2, 3.4, 3.6, 3.4, 3.2];
const OPEN5 = { open: true, sideWalls: false, doors: [0, 1, 2, 3, 4], backDoors: [0, 1, 2, 3, 4] };
const OPEN3 = { open: true, sideWalls: false, doors: [0, 1, 2], backDoors: [0, 1, 2] };

// 残桥的侧面轮廓（x 沿桥、y 向上），拉伸成桥身。照咸丰五年档案里那座一孔石券桥的数：通长 25.92 米、通宽 4.06 米、
// 金门（券洞）面宽 3.20 米、中高 3.84 米、通高 4.80 米；从河底（y = -2）量起。R 券洞的半径，券脚在 y = SP
const R = 1.6;
const BW = 4.06;
const BL = 25.92;
const SP = -2 + 3.84 - R;
const TOP = -2 + 4.8;
function extrude(shape) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: BW, bevelEnabled: false, curveSegments: 18 });
  g.translate(0, 0, -BW / 2);
  g.deleteAttribute('uv');
  return g;
}
function bridgeWhole() {
  const s = new THREE.Shape();
  s.moveTo(-BL / 2, -2.2);
  s.lineTo(-BL / 2, 0.3);
  s.quadraticCurveTo(-BL / 4, TOP, 0, TOP);
  s.quadraticCurveTo(BL / 4, TOP, BL / 2, 0.3);
  s.lineTo(BL / 2, -2.2);
  s.lineTo(-BL / 2, -2.2);
  const h = new THREE.Path();
  h.moveTo(-R, -2.2);
  h.lineTo(-R, SP);
  h.absarc(0, SP, R, Math.PI, 0, true);
  h.lineTo(R, -2.2);
  h.lineTo(-R, -2.2);
  s.holes.push(h);
  return extrude(s);
}
// 今天剩下的：西边的桥台、从西边起拱越过拱顶的大半圈拱券，东边只剩桥台的下半截
function bridgeRemnant() {
  const Ro = R + 0.7;
  const a1 = Math.PI * 0.3;
  const s = new THREE.Shape();
  s.moveTo(-5.5, -2.2);
  s.lineTo(-5.5, 0.4);
  s.lineTo(-Ro - 0.6, SP + 0.9);
  s.lineTo(-Ro, SP);
  s.absarc(0, SP, Ro, Math.PI, a1, true);
  s.lineTo(Math.cos(a1) * R, SP + Math.sin(a1) * R);
  s.absarc(0, SP, R, a1, Math.PI, false);
  s.lineTo(-R, -2.2);
  s.lineTo(-5.5, -2.2);
  return extrude(s);
}

/** 桥面的高：两头 0.3，当中最高 */
const deckY = (x) => 0.3 + (TOP - 0.3) * (1 - (Math.abs(x) / (BL / 2)) ** 2);
/** 券洞口一圈券石：一块块楔形的石头，比桥身凸出来几厘米，正中一块龙门石大一些 */
function archStones() {
  const n = 15;
  const parts = [];
  for (let i = 0; i < n; i++) {
    const g = 0.012;
    const [a, c] = [(i / n) * Math.PI + g, ((i + 1) / n) * Math.PI - g];
    const key = i === (n - 1) / 2;
    const Ro = R + (key ? 0.62 : 0.46);
    parts.push(extrudeOutline([[Math.cos(a) * R, Math.sin(a) * R], [Math.cos(a) * Ro, Math.sin(a) * Ro], [Math.cos(c) * Ro, Math.sin(c) * Ro], [Math.cos(c) * R, Math.sin(c) * R]], BW + (key ? 0.24 : 0.14), { bevel: 0.015 }));
  }
  for (const s of [-1, 1]) for (let j = 0; j < 4; j++) parts.push(extrudeOutline([[s * R, -0.56 * (j + 1) + 0.012], [s * (R + 0.46), -0.56 * (j + 1) + 0.012], [s * (R + 0.46), -0.56 * j - 0.012], [s * R, -0.56 * j - 0.012]], BW + 0.14, { bevel: 0.015 }));
  const g = merge(parts);
  g.translate(0, SP, 0);
  g.deleteAttribute('uv');
  return g;
}
/** 桥面边上的仰天石和桥面：随弧线走的一条，比桥身宽出十几厘米 */
function deckBand() {
  const N = 26;
  const up = Array.from({ length: N + 1 }, (_, i) => { const x = -BL / 2 + (BL * i) / N; return [x, deckY(x) + 0.05]; });
  const g = extrudeOutline([...up, ...up.map(([x, y]) => [x, y - 0.27]).reverse()], BW + 0.3);
  g.deleteAttribute('uv');
  return g;
}

export const isles = {
  name: 'isles',
  pave({ R: P, B }) {
    P.blur(1.0);
    P.rect(HQ.x - 15, HQ.z - 15, HQ.x + 15, HQ.z + 15);
    P.rect(FL.x - 13, FL.z - 12, FL.x + 13, FL.z + 6);
    P.rect(-4, 939, 11, 953);
    P.rect(FL.x - 2, FL.z + 6, FL.x + 2, FL.z + 20);
    P.rect(TX.x - 10, TX.z - 9, TX.x + 10, TX.z + 9);
    P.blur(0);
    for (const g of [P, B]) {
      g.blur(1.0);
      g.rect(CL.x - 3, CL.z - 4, CL.x + 8, CL.z + 4);
      g.blur(0);
    }
  },
  build(pieces) {
    const stones = rockSet(pieces);
    // ---- 今天还在的：鉴碧亭（复建）、残桥、仙人承露台的台基、凤麟洲的叠石 ----
    pieces.phase('qcjb', 0, 1);
    pieces.phase('qcjb-roof', 0, 1);
    const bs = new Builder(pieces, { mat: 'stone', group: 'qcjb', fate: 'survive', region: 'qcJb', seed: 8301 });
    bs.at({ x: JB.x, z: JB.z, ry: JB.ry }, (c) => polyPavilion(c, pieces, 0, 0, { sides: 4, r: 9.4, colH: 4.2, group: 'qcjb', plinth: 0.9, stories: 2, upper: 0.42,
      walls: 'lattice', wallBays: [5, 3], gallery: 2.6, doors: 'all', fate: 'survive' }));

    pieces.phase('qctx', 0.3, 0.64);
    pieces.phase('qctx-roof', 0.52, 0.82);
    const b = new Builder(pieces, { mat: 'stone', group: 'qctx', fate: 'rise', region: 'qcTx', seed: 8302 });
    // 残桥：整座桥是盛时的，今天只留大半个拱
    bs.at({ x: CQ.x, z: CQ.z }, (c) => {
      c.add(pieces.geo('qc-canqiao-now', bridgeRemnant), { mat: 'stoneAshlar', group: 'qcjb', fate: 'rubble', plain: true });
    });
    b.at({ x: CQ.x, z: CQ.z }, (c) => {
      c.add(pieces.geo('qc-canqiao', bridgeWhole), { mat: 'stoneAshlar', group: 'qctx', plain: true });
      c.add(pieces.geo('qc-canqiao-arch', archStones), { mat: 'stone', tint: new THREE.Color(0.86, 0.85, 0.82), group: 'qctx', plain: true });
      c.add(pieces.geo('qc-canqiao-deck', deckBand), { mat: 'stone', group: 'qctx', plain: true });
      // 桥面两边的石栏：一根望柱夹一块栏板，顺着桥面的弧线走；两头各一块抱鼓石
      const N = 14;
      const L2 = BL - 1.6;
      const gCap = pieces.geo('qc-canqiao-cap', () => lathe([[0, 0], [0.09, 0], [0.12, 0.05], [0.07, 0.09], [0.13, 0.17], [0.13, 0.3], [0.06, 0.38], [0, 0.4]], 10));
      const m = { mat: 'marble', group: 'qctx', plain: true };
      for (const s of [-1, 1]) {
        const z = s * (BW / 2 - 0.06);
        for (let k = 0; k <= N; k++) {
          const x = -L2 / 2 + (L2 * k) / N;
          c.box(0.23, 1.06, 0.23, { x, y: deckY(x), z, ...m });
          c.add(gCap, { x, y: deckY(x) + 1.06, z, ...m });
          if (k === N) break;
          const x1 = x + L2 / N;
          const [y0, y1] = [deckY(x), deckY(x1)];
          const o = { x: (x + x1) / 2, z, rz: Math.atan2(y1 - y0, x1 - x), ...m };
          const len = Math.hypot(x1 - x, y1 - y0) - 0.2;
          c.box(len, 0.5, 0.12, { ...o, y: (y0 + y1) / 2 + 0.04 });
          c.box(len, 0.14, 0.18, { ...o, y: (y0 + y1) / 2 + 0.72 });
          for (const q of [-0.28, 0, 0.28]) c.box(0.13, 0.2, 0.1, { ...o, x: o.x + q * (x1 - x), y: (y0 + y1) / 2 + 0.53 + q * (y1 - y0), rz: 0, noShadow: true });
        }
        for (const e of [-1, 1]) c.box(0.75, 0.62, 0.16, { x: e * (L2 / 2 + 0.45), y: deckY(L2 / 2 + 0.45), z, ...m });
      }
    });
    // 天心水面：五间殿，前后各出抱厦三间
    b.at({ x: TX.x, z: TX.z, ry: 0.1 }, (c) => {
      const S = { group: 'qctx', paint: 'su', tile: 0.46, rows: 5, plinth: 0.6, out: 0.9 };
      hall(c, pieces, { ...S, bays: B5, deep: [1.3, 5.2, 1.3], colH: 3.7, roof: 'xieshan', porch: 'sn', doors: [1, 2, 3], backDoors: [1, 2, 3], over: 1.2, lattice: 1 });
      for (const s of [-1, 1]) {
        c.at({ z: s * 6.3 }, (q) => hall(q, pieces, { ...S, bays: [3.4, 3.6, 3.4], deep: [3.4], colH: 3.4, roof: 'xuanshan', ...OPEN3, stairs: [{ side: s > 0 ? 's' : 'n', at: 0, w: 3.4 }] }));
      }
    });

    // ---- 涵秋馆 ----
    yard(pieces, {
      name: 'qchq', seed: 8303, origin: [HQ.x, HQ.z], region: 'qcHq', tilt: 0, phase: [0.3, 0.66],
      houses: [
        ['K', 0, 10.5, 's', 1],
        ['K', 0, -10.5, 's', 1],
        // 双工字：前后殿之间两道穿堂
        [{ bays: [4.0, 4.2, 4.0], deep: [3.6], colH: 3.4, roof: 'xuanshan', doors: [], backDoors: [] }, -7.6, 0, 'w', 0, { stairs: [], plinth: 0.45 }],
        [{ bays: [4.0, 4.2, 4.0], deep: [3.6], colH: 3.4, roof: 'xuanshan', doors: [], backDoors: [] }, 7.6, 0, 'e', 0, { stairs: [], plinth: 0.45 }],
      ],
      found: [[-13.6, 6, 13.6, 15], [-13.6, -15, 13.6, -6], [-9.6, -6, -5.6, 6], [5.6, -6, 9.6, 6]],
      extra(c) {
        // 两道穿堂之间的叠石（喷泉的水法没有做）
        const br = new Builder(pieces, { mat: 'taihu', group: 'qchq', fate: 'rise', region: 'qcHq', seed: 8304 });
        for (const [dx, dz, sc] of [[0, 0, 2.6], [-2, 1.6, 1.6], [1.8, -1.4, 1.8]]) rockPile(br, stones, HQ.x + dx, HQ.z + dz, sc, pieces.groundY(HQ.x + dx, HQ.z + dz), { peak: dx === 0 });
        // 殿东墙外的高台蓄水池
        c.box(5.4, 3.4, 5.4, { x: 19.5, z: 0, mat: 'brick', plain: true, group: 'qchq' });
        c.box(5.8, 0.4, 5.8, { x: 19.5, y: 3.4, z: 0, mat: 'stone', plain: true, group: 'qchq' });
        // 池沿高出水面一尺多：从上面看，水在四道石沿里头
        for (const s of [-1, 1]) {
          c.box(5.8, 0.45, 0.5, { x: 19.5, y: 3.8, z: s * 2.65, mat: 'stone', plain: true, group: 'qchq' });
          c.box(0.5, 0.45, 4.8, { x: 19.5 + s * 2.65, y: 3.8, z: 0, mat: 'stone', plain: true, group: 'qchq' });
        }
        c.box(4.8, 0.06, 4.8, { x: 19.5, y: 3.8, z: 0, mat: 'tankWater', tint: new THREE.Color(0.3, 0.36, 0.3), plain: true, group: 'qchq', noShadow: true });
      },
    });
    // 西侧跨溪的廊桥：木桥上五间桥廊
    const bh = new Builder(pieces, { mat: 'stone', group: 'qchq', fate: 'rise', region: 'qcHq', seed: 8305 });
    flatBridge(bh, -209.5, 988.5, { ry: 0.04, len: 27, w: 3.6, kind: 'wood', group: 'qchq' });
    bh.at({ x: -209.5, y: 0.34, z: 988.5, ry: 0.04 }, (c) => corridor(c, pieces, -9.5, 0, 9.5, 0, { group: 'qchq', w: 2.6 }));

    // ---- 仙人承露台：面东 ----
    pieces.phase('qccl', 0.3, 0.6);
    const gSeat = pieces.geo('qc-chenglu-seat', () => lathe([[0, 0], [1.05, 0], [1.05, 0.32], [0.9, 0.46], [0.62, 0.9], [0.62, 1.74], [0.9, 2.2], [1.05, 2.34], [1.05, 2.66], [0, 2.66]], 24));
    const gBody = pieces.geo('qc-chenglu-body', () => lathe([[0, 0], [0.55, 0], [0.55, 0.22], [0.4, 0.3], [0.36, 0.75], [0.28, 1.3], [0.32, 1.62], [0.2, 1.76], [0.15, 1.86], [0.19, 1.98], [0.15, 2.1], [0, 2.12]], 14));
    const gDish = pieces.geo('qc-chenglu-dish', () => lathe([[0, 0], [0.1, 0], [0.42, 0.1], [0.46, 0.16], [0, 0.12]], 16));
    bs.at({ x: CL.x, z: CL.z, ry: -Math.PI / 2 }, (c) => {
      const o = { group: 'qcjb', fate: 'survive', plain: true };
      c.box(4.8, 1.28, 4.8, { y: -0.1, mat: 'stoneAshlar', ...o });
      c.box(3.4, 0.96, 3.4, { y: 1.18, mat: 'brick', ...o });
      c.add(gSeat, { y: 2.14, mat: 'marble', ...o });
      // 台前四柱石栏
      for (let k = 0; k < 4; k++) c.box(0.24, 1.2, 0.24, { x: -2.7 + k * 1.8, z: 4.2, mat: 'marble', ...o });
      c.box(5.6, 0.2, 0.18, { y: 0.8, z: 4.2, mat: 'marble', ...o, noShadow: true });
      c.box(5.6, 0.14, 0.14, { y: 0.4, z: 4.2, mat: 'marble', ...o, noShadow: true });
      // 仙人：盛时是铜的，今天是 1989 年重刻的墨玉石像
      for (const [mat, fate, group] of [['bronze', 'rise', 'qccl'], ['glass', 'rubble', 'qcjb']]) {
        const f = { group, fate, mat };
        c.add(gBody, { y: 4.8, ...f });
        for (const s of [-1, 1]) c.box(0.1, 0.62, 0.1, { x: s * 0.2, y: 6.36, rz: s * 0.2, plain: true, ...f, noShadow: true });
        c.add(gDish, { y: 6.92, ...f });
      }
    });

    // ---- 凤麟洲 ----
    yard(pieces, {
      name: 'qcfl', seed: 8306, origin: [FL.x, FL.z], region: 'qcFl', tilt: 0, phase: [0.34, 0.7],
      houses: [
        ['D', -8, 23, 's', 0, { ...OPEN3 }], // 绣漪轩
        // 凤麟洲殿：七间两卷（前后两道卷棚勾连），前接五间抱厦
        [{ bays: B7, deep: [1.4, 4.6], colH: 3.8, roof: 'yingshan', porch: 's', doors: [2, 3, 4] }, 0, -3, 's', 1, { stairs: [] }],
        [{ bays: B7, deep: [4.6, 1.4], colH: 3.8, roof: 'yingshan', porch: 'n', doors: [], backDoors: [3] }, 0, -9, 's', 1, { stairs: [{ side: 'n', at: 0, w: 3.2 }] }],
        [{ bays: B5, deep: [3.6], colH: 3.6, roof: 'xuanshan', ...OPEN5 }, 0, 2.1, 's', 0],
        ['B', 19, -6, 's', 0], // 东跨院
        // 东岛的小四合院（今天这座岛约 22 × 22 米：正房五间、东西配房各三间都做得窄一些）
        [{ bays: [2.5, 2.6, 2.8, 2.6, 2.5], deep: [4.2, 1.2], colH: 3.1, roof: 'yingshan', porch: 's', doors: [2] }, 46.5, -18, 's', 0, { plinth: 0.4, out: 0.6 }],
        [{ bays: [2.4, 2.6, 2.4], deep: [3.0, 1.0], colH: 2.9, roof: 'yingshan', porch: 's', doors: [1] }, 41.5, -8, 'e', 0, { plinth: 0.4, out: 0.5 }],
        [{ bays: [2.4, 2.6, 2.4], deep: [3.0, 1.0], colH: 2.9, roof: 'yingshan', porch: 's', doors: [1] }, 52.5, -8, 'w', 0, { plinth: 0.4, out: 0.5 }],
      ],
      found: [[-12.4, -12.6, 12.4, 0.6], [14, -10, 24, -2], [39.5, -22, 53.5, -15]],
    });
    const bf = new Builder(pieces, { mat: 'wood', group: 'qcfl', fate: 'rise', region: 'qcFl', seed: 8307 });
    zigzagBridge(bf, [[-17, 954], [-13.5, 951], [-10, 954], [-6.5, 951]], { group: 'qcfl', region: 'qcFl', w: 2 });
    bf.box(5, 0.45, 6, { x: FL.x - 8, y: -0.2, z: FL.z + 30, mat: 'stone', plain: true, group: 'qcfl' }); // 绣漪轩南的码头
    // 西岛东南角的叠石：原物
    for (const [x, z, sc] of [[-38, 979, 2.4], [-35, 975, 1.8], [-41, 983, 1.6], [-33, 971, 1.5]]) rockPile(bs, stones, x, z, sc, pieces.groundY(x, z), { opt: { mat: 'taihu', group: 'qcjb', fate: 'survive' } });

    // ---- 浩然亭：盛时重檐四方，今天复建成了重檐六方 ----
    polyPavilion(bf, pieces, HR.x, HR.z, { sides: 4, r: 3.5, colH: 3.5, group: 'qcfl', region: 'qcFl', plinth: 0.7, stories: 2, upper: 0.4 });
    pieces.phase('qc-now2', 0.02, 0.2);
    pieces.phase('qc-now2-roof', 0.02, 0.2);
    polyPavilion(bf, pieces, HR.x, HR.z, { sides: 6, r: 3.3, colH: 3.5, group: 'qc-now2', region: 'qcFl', plinth: 0.7, stories: 2, upper: 0.4, fate: 'rubble' });
  },
};
