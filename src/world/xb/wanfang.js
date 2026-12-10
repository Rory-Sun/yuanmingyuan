import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { hall } from '../jz/hall.js';
import { flatBridge } from '../jz/compound.js';
import { X, grid } from './layout.js';
import { XB_THEN, XB_NOW } from './yards.js';

/**
 * 万方安和（《四十景图》第十三景）：湖里一座卍字形的殿，立在石台基上。雍正初年建（"万字房"见于雍正五年的活计档），雍正喜欢住在这里。
 * 【文】《日下旧闻考》卷八十一：「萬方安和在杏花春館西北，建宇池中，形如卍字」；匾挂在东南一路朝南的正室。
 *   同治重修估单（刘敦桢《同治重修圆明园史料》辑，故宫院刊 2016 年第 2 期转引）：「卍字殿一座，计三十三间，各面阔一丈四尺，进深一丈四尺，
 *   外周廊各深四尺，檐柱高一丈一尺五寸……七檩外卷棚，中井十字脊，四转角四歇山顶」—— 每间 4.48 米见方，廊深 1.28 米，檐柱高 3.68 米。
 *   三十三间的分法：同一篇论文说四路各五间、当中十字十三间。
 * 【遗址】卫星影像（Esri 冬季、谷歌夏季，2026 年 12 月量）：卍字基址完整露在水面上，十字两条各长约 45 米、宽约 10 米，
 *   折臂各长约 19 米；折向是"卍"（北头折向西、东头折向北、南头折向东、西头折向南）；比正南北偏约 4.5°。
 *   东侧偏北有一道通东岸的窄道，西北角有一道通北岸的。2002–2004 年发掘，2003、2016 年两次整修（补配的石料上刻着"2004年补"）。
 * 【图】《四十景图》（从南往北看）：一层，灰瓦卷棚歇山，四面出廊；白石台基高出水面一米上下，南面两处踏跺下到水边；
 *   东面一座白石桥通岸，西北一座红栏木桥；南岸西头一座十字形的亭子（十字亭）。
 * 【推定】"四路各五间"按"折臂连拐角那一间共五间"来读：十字两条各九间（共用中心一间，去掉四个拐角是十三间）、折臂各再出四间 ——
 *   这样外廓 9 × 4.48 + 廊 + 台明 = 44.6 米，和影像上量的 45 米对得上（若折臂在拐角之外另出五间，外廓要到 53 米，对不上）。
 *   门窗的分法、屋顶相交处的做法、台明出沿（0.86 米，公园方面的说法）、台基高出水面多少、桥和十字亭的大小。
 */
export const WF = X.wf;
const at = (u, v) => grid(WF.x, WF.z, u, v);
X.boxes.xbwf = { x0: -1775, x1: -1652, z0: 688, z1: 905 };

const BAY = 4.48; // 面阔：一丈四尺
const ROOM = 4.48; // 进深：一丈四尺
const LANG = 1.28; // 廊深：四尺
const OUT = 0.86; // 台明出沿
const HALF = ROOM / 2 + LANG + OUT; // 一条的半宽：4.38 米
const END = 4.5 * BAY + LANG + OUT; // 十字每条从中心到尽头：22.3 米
const TOP = 0.6; // 台面高（水面在 -0.55：高出水面一米一）
const NOW = 0.2; // 今天残存的台基面

// 岸上：亭子、桥头一带盛时不长树；今天万方安和四周是树林
XB_THEN.push([at(-36, -36), at(36, -36), at(36, 36), at(-36, 36)]);
XB_NOW.push([-1740, 876, -1690, 900]);

/** 卍字的六块：[中心 u, 中心 v, 沿 u 的半长, 沿 v 的半长]（互不重叠） */
const FOOT = [
  [0, 0, END, HALF], // 东西一条
  [0, -(HALF + END) / 2, HALF, (END - HALF) / 2], // 南北一条的北半
  [0, (HALF + END) / 2, HALF, (END - HALF) / 2], // 南半
  [-(HALF + END) / 2, -(END - HALF), (END - HALF) / 2, HALF], // 北头折向西
  [END - HALF, -(HALF + END) / 2, HALF, (END - HALF) / 2], // 东头折向北
  [(HALF + END) / 2, END - HALF, (END - HALF) / 2, HALF], // 南头折向东
  [-(END - HALF), (HALF + END) / 2, HALF, (END - HALF) / 2], // 西头折向南
];

export const wanfang = {
  name: 'wanfang',
  build(pieces) {
    pieces.phase('xbwf', 0.24, 0.6);
    pieces.phase('xbwf-roof', 0.48, 0.78);
    pieces.phase('xbwf-base', 0, 1);
    const g = { group: 'xbwf' };
    const b = new Builder(pieces, { mat: 'stone', group: 'xbwf', fate: 'rise', region: 'xbWf', seed: 7101 });
    b.at({ x: WF.x, z: WF.z, ry: X.tilt }, (c) => {
      // ---- 台基：今天还在的下半截（幸存），盛时再高出一截 ----
      for (const [u, v, hu, hv] of FOOT) {
        c.box(hu * 2, NOW + 2.4, hv * 2, { x: u, y: -2.4, z: v, mat: 'marbleAshlar', group: 'xbwf-base', fate: 'survive', plain: true });
        c.box(hu * 2 - 0.04, TOP - NOW - 0.14, hv * 2 - 0.04, { x: u, y: NOW, z: v, mat: 'marbleAshlar', ...g, plain: true, order: 0 });
      }
      // 殿身：十字两条通长各一座，四个折臂各一座，叠在一起（屋顶相交处自然成沟；台面各错开一厘米，免得两层面打架）
      const body = { ...g, colH: 3.68, roof: 'xieshan', ring: true, plinth: 0.14, out: OUT, rows: 6, tile: 0.44, paint: 'su', lattice: 1, over: 1.2, sideWalls: true };
      const bar = [LANG, BAY, BAY, BAY, BAY, BAY, BAY, BAY, BAY, BAY, LANG];
      const deep = [LANG, ROOM, LANG];
      c.at({ y: TOP - 0.14 }, (q) => hall(q, pieces, { ...body, bays: bar, deep, doors: [1, 4, 7], backDoors: [1, 4, 7] }));
      c.at({ y: TOP - 0.13, ry: Math.PI / 2 }, (q) => hall(q, pieces, { ...body, bays: bar, deep, doors: [1, 4, 7], backDoors: [1, 4, 7] }));
      // 折臂：从十字那一条的侧墙往外四间；里头一间埋在那一条里
      const hook = [2.6, BAY, BAY, BAY, BAY, LANG];
      const hookLen = hook.reduce((a, x) => a + x, 0);
      const hookMid = ROOM / 2 - 2.6 + hookLen / 2; // 折臂中点离那一条中线多远
      const arms = [
        [-hookMid, -(END - HALF), Math.PI], // 北头折向西
        [END - HALF, -hookMid, Math.PI / 2], // 东头折向北
        [hookMid, END - HALF, 0], // 南头折向东
        [-(END - HALF), hookMid, -Math.PI / 2], // 西头折向南
      ];
      for (const [u, v, ry] of arms) {
        c.at({ x: u, y: TOP - 0.12, z: v, ry }, (q) => hall(q, pieces, { ...body, bays: hook, deep, doors: [2], backDoors: [2] }));
      }
      // 南面下到水边的踏跺（图上南头两处）
      for (const [u, v] of [[-(END - HALF), END], [END - HALF - 9, END - HALF + HALF]]) {
        const n = 8;
        for (let i = 0; i < n; i++) c.box(3.6, 0.19, 0.34, { x: u, y: TOP - 0.19 * (i + 1), z: v + 0.34 * (i + 0.5), mat: 'marble', ...g, plain: true, order: 0.03 });
        c.box(4.2, 1.6, n * 0.34, { x: u, y: -2.4, z: v + (n * 0.34) / 2, mat: 'marbleAshlar', ...g, plain: true, order: 0 });
      }
    });

    // ---- 东面的白石拱桥（影像上这条窄道在折臂北半截）----
    const [ex, ez] = at(END + 5.5, -15);
    b.at({ x: ex, z: ez, ry: X.tilt }, (c) => {
      const L = 12;
      const w = 3.2;
      const top = TOP + 1.5;
      const arch = pieces.geo('xb-wf-arch', () => {
        const sh = new THREE.Shape();
        sh.moveTo(-L / 2, -2.2);
        sh.lineTo(-L / 2, TOP);
        sh.quadraticCurveTo(0, top + 0.9, L / 2, TOP);
        sh.lineTo(L / 2, -2.2);
        sh.lineTo(2.2, -2.2);
        sh.lineTo(2.2, -0.55);
        sh.absarc(0, -0.55, 2.2, 0, Math.PI, false);
        sh.lineTo(-2.2, -2.2);
        sh.lineTo(-L / 2, -2.2);
        const geo = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 18 });
        geo.translate(0, 0, -w / 2);
        geo.deleteAttribute('uv');
        geo.computeVertexNormals();
        return geo;
      });
      c.add(arch, { mat: 'marble', ...g });
      // 栏板：顺着桥面的弧线分成几段
      for (const s of [-1, 1]) {
        for (let k = 0; k < 8; k++) {
          const t0 = k / 8;
          const t1 = (k + 1) / 8;
          const P = (t) => [-L / 2 + t * L, TOP + 2 * t * (1 - t) * (top + 0.9 - TOP)];
          const [x0, y0] = P(t0);
          const [x1, y1] = P(t1);
          const len = Math.hypot(x1 - x0, y1 - y0);
          c.at({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: s * (w / 2 - 0.12) }, (q) => q.add(pieces.plainBox, { rz: Math.atan2(y1 - y0, x1 - x0), sx: len + 0.04, sy: 0.7, sz: 0.16, y: 0.35, mat: 'marble', ...g, noShadow: true }));
        }
      }
    });
    // ---- 西北角的红栏木桥 ----
    const [nx, nz] = at(-(END + 5), -(END + 2.5));
    flatBridge(b, nx, nz, { ry: X.tilt + 0.5, len: 13, w: 2.6, kind: 'wood', group: 'xbwf', region: 'xbWf' });

    // ---- 南岸西头的十字亭：两座三间的敞厅十字相交（画上是这个样子；尺寸是推定）----
    b.at({ x: -1719, z: 889, ry: X.tilt }, (c) => {
      const T = { ...g, bays: [2.3, 3.2, 2.3], deep: [3.2], colH: 3.1, roof: 'xieshan', open: true, sideWalls: false, doors: [0, 1, 2], backDoors: [0, 1, 2], plinth: 0.6, out: 0.7, rows: 5, tile: 0.44, paint: 'su', over: 1.1 };
      hall(c, pieces, { ...T, stairs: [{ side: 's', at: 0, w: 2.4 }, { side: 'n', at: 0, w: 2.4 }] });
      c.at({ ry: Math.PI / 2, y: 0.01 }, (q) => hall(q, pieces, { ...T, stairs: [{ side: 's', at: 0, w: 2.4 }, { side: 'n', at: 0, w: 2.4 }] }));
    });
  },
};
