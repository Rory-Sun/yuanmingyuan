import * as THREE from 'three';
import { Builder } from './pieces.js';
import { interiorKit } from './interior.js';
import { L } from './layout.js';
import { extrudeOutline, flatShape, lathe, merge, sweep } from '../geo/kit.js';
import { corniceProfile, urn } from '../geo/classical.js';
import { tiledRoof } from '../geo/roof.js';
import { archGlassGeo, balustrade, carvedSurroundGeo, column, muntinGeo, yawOf } from './parts.js';
import { carvedFrieze, carvedPilaster } from '../geo/carved.js';
import { mergeR, panel, plain } from '../geo/reliefgeo.js';
import { crownSpout, jetVase, tazza } from '../geo/fountainware.js';
import { FISH_MOUTH, GOOSE_MOUTH, RAM_MOUTH, fountainFish, fountainGoose, fountainRam } from '../geo/statues.js';
import { RIM, arcWall, polyRoof, ringOf } from './fangwaiguan.js';

/**
 * 最西头一院：谐奇趣（乾隆十六年，西洋楼里最早的一座）和它北面的黄花阵（万花阵）。
 *
 * 依据分三等，代码里逐处注明：
 *   【遗址】卫星图上量的（±1 米）：谐奇趣残石场的范围和中轴、楼北圆池的位置和大小、南面的湖；
 *           黄花阵今天立着的那座迷宫（1987–89 年在原基础上重建）的四至、阵心圆台和亭子的位置、
 *           阵墙的大格局（南北两头是东西向的长墙、当中围着亭子是几圈八角、两侧是南北向的折返墙、墙距约 2.5 米）。
 *   【铜版画】《谐奇趣南面》《谐奇趣北面》《花园正面》《花园门北面》：楼几间几层、屋顶和台阶的式样、
 *           两翼弧形游廊接八角楼、楼前的水池和临湖的栏杆、花园门、阵心的亭子、四角的圆花架。
 *   【推定】我按比例和对称补的：所有高度和进深、瓦的颜色、八角楼离主楼多远、湖岸的走向、
 *           阵墙每一段的确切位置（只照大格局排，没有逐段照描）、花园门那道墙和墙后的小河在哪里。
 */

/** 券洞上方的一块墙：下边挖去半圆。单位宽 1（−0.5…0.5），高 0.72，用时横向缩放 */
export function archHead() {
  const pts = [[-0.5, 0], [-0.5, 0.72], [0.5, 0.72], [0.5, 0]];
  const a = 0.4;
  pts.push([a, 0]);
  for (let i = 1; i < 12; i++) pts.push([Math.cos((i / 12) * Math.PI) * a, Math.sin((i / 12) * Math.PI) * a * 1.2]);
  pts.push([-a, 0]);
  return extrudeOutline(pts, 0.4);
}

export function buildXieqiqu(pieces) {
  const G = (key, f) => pieces.geo(key, f);
  const WATER = L.pool.water;
  const out = { waters: [], pool: [] };
  const need = (k) =>
    pieces.geo(k, () => {
      throw new Error('几何体 ' + k + ' 应当已由前面的搭建步骤建好');
    });
  const gCone = need('topiary-cone');
  const gBalls = need('topiary-balls');
  const gPlanter = need('planter');
  const gCrest = need('yyg-door-crest');
  const rocks = [0, 1, 2].map((k) => need(`bank-rock-${k}`));
  const gLat = need('lattice-unit');
  const floorTint = new THREE.Color(0.42, 0.5, 0.5);
  const brick = new THREE.Color(0.42, 0.43, 0.45);
  const brickCap = new THREE.Color(0.56, 0.57, 0.58);

  for (const g of ['xqq-base', 'xqq-wall', 'xqq-order', 'xqq-roof', 'xqq-top']) pieces.patina(g, 0.2);
  pieces.phase('xqq-base', 0.2, 0.38);
  pieces.phase('xqq-wall', 0.3, 0.6);
  pieces.phase('xqq-order', 0.32, 0.62);
  pieces.phase('xqq-roof', 0.56, 0.78);
  pieces.phase('xqq-top', 0.7, 0.88);
  pieces.phase('xqq-rubble', 0.01, 0.15);
  pieces.phase('maze', 0.3, 0.6);
  pieces.phase('maze-top', 0.6, 0.85);

  const green = { mat: 'hedge', group: 'garden', fate: 'rise' };
  const potted = (b, x, z, kind = 'cone', s = 1) => {
    b.add(gPlanter, { x, z, s, mat: 'marble', group: 'planter', fate: 'pop' });
    b.add(kind === 'ball' ? gBalls : gCone, { x, y: 0.72 * s, z, s, ...green });
  };
  const gUrn = G('xqq-urn', () => urn(1.0, 0.3));
  const gArchHead = G('xqq-arch-head', archHead);
  const mk = (w, h, door) => ({
    w,
    h,
    sur: G(`xqq-sur-${w}-${h}`, () => carvedSurroundGeo(w, h, 0.3, 0.3)),
    glass: G(`xqq-glass-${w}-${h}`, () => archGlassGeo(w, h)),
    mun: G(`xqq-mun-${w}-${h}-${door}`, () => muntinGeo(w, h, 0.4, door)),
  });
  const opening = (bb, d, x, y, z = 0, crest = 0) => {
    bb.add(d.glass, { x, y, z: z + 0.05, mat: 'glass', group: 'xqq-wall', fate: 'rise' });
    bb.add(d.mun, { x, y, z: z + 0.1, mat: 'marble', group: 'xqq-wall', fate: 'rise' });
    bb.add(d.sur, { x, y, z, mat: 'marbleRelief', group: 'xqq-order', fate: [0, 0.3] });
    if (crest) bb.add(gCrest, { x, y: y + d.h + 0.2, z: z + 0.14, s: crest, group: 'xqq-top', fate: 'pop' });
  };
  // 池沿下的水面：一圈石头围着
  const bankRocks = (b, pts, rr, o = {}) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const c = pts[i + 1];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const n = Math.max(1, Math.round(len / 0.7));
      for (let k = 0; k < n; k++) {
        const t = (k + rr.range(0.2, 0.8)) / n;
        const s = rr.chance(0.2) ? rr.range(0.7, 1.0) : rr.range(0.35, 0.6);
        b.add(rr.pick(rocks), {
          x: a[0] + (c[0] - a[0]) * t + rr.range(-0.2, 0.2), y: 0.02, z: a[1] + (c[1] - a[1]) * t + rr.range(-0.2, 0.2), ry: rr.range(0, 6.28),
          sx: s * rr.range(0.8, 1.3), sy: s * rr.range(0.7, 1.1), sz: s * rr.range(0.8, 1.2), mat: 'stone', tint: new THREE.Color(0.62 + s * 0.1, 0.62 + s * 0.1, 0.6 + s * 0.08), ...o,
        });
      }
    }
  };

  // ====================================================================== 谐奇趣
  {
    const Q = L.xqq;
    pieces.zone('xqq', { cx: Q.x + 1, cz: Q.z + 4, rx: 15, rz: 13, piles: [{ x: Q.x - 6, z: Q.z - 2, r: 5 }, { x: Q.x + 8, z: Q.z + 2, r: 5 }, { x: Q.x, z: Q.z + 16, r: 6 }] });
    const root = new Builder(pieces, { mat: 'marble', group: 'xqq-order', zone: 'xqq', seed: 1751, lostAs: 'pop', region: 'xqq' });
    root.at({ x: Q.x, z: Q.z }, (b) => {
      // 【铜版画】主楼七间：正中三间三层、上覆庑殿顶，两翼各两间两层、平顶绕一圈栏杆。
      // 【遗址】残石场东西宽约 27 米 —— 主楼通面阔取 25.6 米；【推定】进深 10 米，层高 4.0 / 4.4 / 3.6 米
      const ST = 0.6;
      const GH = 4.0;
      const UH = 4.4;
      const TH = 3.6;
      const HW = 12.8;
      const CW = 5.7; // 正中三间的半宽
      const D2 = 5; // 半进深
      const PJ = 0.8; // 正中三间前后各凸出
      const Y1 = ST + GH;
      const Y2 = Y1 + UH;
      const Y3 = Y2 + TH;
      const OUT = [[-HW, D2], [HW, D2], [HW, -D2], [-HW, -D2]];
      const CEN = [[-CW, D2 + PJ], [CW, D2 + PJ], [CW, -D2 - PJ], [-CW, -D2 - PJ]];
      const along = (poly, i, y, fn) => {
        const a = poly[i];
        const c = poly[(i + 1) % 4];
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
        b.at({ x: a[0], y, z: a[1], ry: yawOf(c[0] - a[0], c[1] - a[1]) }, (bb) => fn(bb, len, i));
      };
      const ruinWall = { h: 0.25, vary: 0.35, debris: 0.2 };

      // ---- 台明
      for (let i = 0; i < 12; i++) {
        for (let j = 0; j < 5; j++) {
          const sw = (2 * HW + 1.4) / 12;
          const sd = (2 * D2 + 1.4) / 5;
          b.box(sw - 0.014, ST, sd - 0.014, { x: -HW - 0.7 + (i + 0.5) * sw, z: -D2 - 0.7 + (j + 0.5) * sd, mat: 'stone', group: 'xqq-base', fate: [0.45, 0.2], old: true, sink: 0.12 });
        }
      }
      b.box(2 * CW + 1.0, ST, 2 * (D2 + PJ) + 1.0, { mat: 'stone', group: 'xqq-base', fate: [0.5, 0.2], old: true, sink: 0.1 });

      // ---- 下层：一皮一皮的条石墙，横缝很深（画上是一格一格的"棋盘"墙面）
      for (let i = 0; i < 4; i++) along(OUT, i, ST, (bb, len) => bb.wall(len, GH, 0.6, { x: len / 2, z: -0.3, mat: 'stone', group: 'xqq-wall', course: GH / 8, block: 1.1, ruin: ruinWall }));
      for (const i of [0, 2]) along(CEN, i, ST, (bb, len) => bb.wall(len, GH, PJ + 0.1, { x: len / 2, z: -(PJ + 0.1) / 2, mat: 'stone', group: 'xqq-wall', course: GH / 8, block: 1.1, ruin: ruinWall }));
      const dG = mk(1.7, 2.9, false);
      const dDoor = mk(2.0, 3.3, true);
      const dU = mk(1.8, 3.2, false);
      const dT = mk(1.6, 2.6, false);
      const wingX = [-10.95, -7.55, 7.55, 10.95];
      const cenX = [-3.6, 0, 3.6];
      for (const i of [0, 2]) {
        along(OUT, i, 0, (bb, len) => wingX.forEach((x) => opening(bb, dG, len / 2 + x, ST + 0.5, 0.02)));
        // 正中三间的下层：南面被大台阶的平台挡住，只开两侧；北面同
        along(CEN, i, 0, (bb, len) => [-3.6, 3.6].forEach((x) => opening(bb, dG, len / 2 + x, ST + 0.5, 0.02)));
      }
      for (const i of [1, 3]) along(OUT, i, 0, (bb, len) => [-2.4, 2.4].forEach((x) => opening(bb, dG, len / 2 + x, ST + 0.5, 0.02)));
      b.add(G('xqq-cornice-1', () => sweep(corniceProfile(0.42, 0.28), OUT, { closed: true })), { y: Y1 - 0.42, group: 'xqq-wall', fate: 'rise', order: 0.95 });
      b.add(G('xqq-cornice-1c', () => sweep(corniceProfile(0.42, 0.28), CEN, { closed: true })), { y: Y1 - 0.42, group: 'xqq-wall', fate: 'rise', order: 0.95 });

      // ---- 二层：抹灰墙、壁柱分间、券窗
      const gPil = G('xqq-pil-u', () => carvedPilaster(0.62, 0.2, UH - 0.75)); // 壁柱面上一挂垂饰（花样同远瀛观，是通用的；画上看不清刻的什么）
      const gPilT = G('xqq-pil-t', () => carvedPilaster(0.56, 0.18, TH - 0.7));
      for (let i = 0; i < 4; i++) along(OUT, i, Y1, (bb, len) => bb.box(len, UH, 0.5, { x: len / 2, z: -0.27, mat: 'plaster', group: 'xqq-wall', fate: 'rise' }));
      for (const i of [0, 2]) {
        along(CEN, i, Y1, (bb, len) => bb.box(len, UH, PJ, { x: len / 2, z: -PJ / 2 - 0.02, mat: 'plaster', group: 'xqq-wall', fate: 'rise' }));
        along(OUT, i, 0, (bb, len) => {
          wingX.forEach((x) => opening(bb, dU, len / 2 + x, Y1 + 0.45, 0));
          for (const x of [-12.45, -9.25, -6.05, 6.05, 9.25, 12.45]) bb.add(gPil, { x: len / 2 + x, y: Y1, z: 0.0, mat: 'marbleRelief', fate: [0, 0.25] });
        });
        along(CEN, i, 0, (bb, len) => {
          cenX.forEach((x) => opening(bb, x === 0 ? dDoor : dU, len / 2 + x, Y1 + (x === 0 ? 0.05 : 0.45), 0, 0.42));
          // 【铜版画·北面】正中三间用成对的柱子分间
          for (const x of [-5.35, -1.8, 1.8, 5.35]) for (const dx of [-0.36, 0.36]) if (Math.abs(x + dx) < CW) bb.add(gPil, { x: len / 2 + x + dx, y: Y1, z: 0, sx: 0.8, mat: 'marbleRelief', fate: [0, 0.25] });
        });
      }
      for (const i of [1, 3]) {
        along(OUT, i, 0, (bb, len) => {
          [-2.4, 2.4].forEach((x) => opening(bb, dU, len / 2 + x, Y1 + 0.45, 0));
          for (const x of [-4.65, 0, 4.65]) bb.add(gPil, { x: len / 2 + x, y: Y1, z: 0, mat: 'marbleRelief', fate: [0, 0.25] });
        });
      }
      const ENT = [[0, 0], [0.05, 0], [0.05, 0.14], [0.09, 0.14], [0.09, 0.3], [0.04, 0.32], [0.04, 0.5], [0.1, 0.54], [0.16, 0.62], [0.3, 0.68], [0.38, 0.75], [0.38, 0.8], [0, 0.8]];
      b.add(G('xqq-entab-2', () => sweep(ENT, OUT, { closed: true })), { y: Y2 - 0.8, group: 'xqq-wall', fate: 'rise', order: 0.96 });
      b.add(G('xqq-entab-2c', () => sweep(ENT, CEN, { closed: true })), { y: Y2 - 0.8, group: 'xqq-wall', fate: 'rise', order: 0.96 });

      // ---- 两翼的平顶：一圈栏杆，转角立石瓶（画上是人像，我用石瓶代替）
      for (const s of [-1, 1]) {
        b.box(HW - CW + 0.3, 0.2, 2 * D2 + 0.3, { x: s * (HW + CW) / 2, y: Y2 - 0.02, mat: 'stone', group: 'xqq-wall', fate: 'rise' });
        const x0 = s * (CW + 0.2);
        const x1 = s * (HW - 0.15);
        balustrade(b, [[x0, D2 - 0.15], [x1, D2 - 0.15], [x1, -D2 + 0.15], [x0, -D2 + 0.15]], { y: Y2 + 0.18, bay: 2.3, lod: true, group: 'xqq-top', fate: [0, 0.03] });
        for (const z of [D2 - 0.15, -D2 + 0.15]) b.add(gUrn, { x: x1, y: Y2 + 1.55, z, group: 'xqq-top', fate: 'pop' });
      }

      // ---- 三层（只正中三间）
      const TOP = [[-CW, D2 + PJ], [CW, D2 + PJ], [CW, -D2 - PJ], [-CW, -D2 - PJ]];
      for (let i = 0; i < 4; i++) {
        along(TOP, i, Y2, (bb, len) => {
          bb.box(len, TH, 0.5, { x: len / 2, z: -0.27, mat: 'plaster', group: 'xqq-wall', fate: 'rise' });
          const xs = i % 2 === 0 ? cenX : [-2.9, 2.9];
          xs.forEach((x) => opening(bb, dT, len / 2 + x, 0.5, 0));
          const ps = i % 2 === 0 ? [-5.4, -1.8, 1.8, 5.4] : [-5.5, 0, 5.5];
          for (const x of ps) bb.add(gPilT, { x: len / 2 + x, z: 0, mat: 'marbleRelief', group: 'xqq-order', fate: 'pop' });
        });
      }
      b.add(G('xqq-entab-3', () => sweep(ENT, TOP, { closed: true })), { y: Y3 - 0.8, group: 'xqq-wall', fate: 'rise', order: 0.97 });
      // ---- 屋顶：【铜版画】一座出檐的庑殿顶，脊上立西洋式的脊饰。蓝瓦黄剪边是我定的（遗址出土过蓝、黄、绿、紫几色琉璃，哪座楼用哪色没有定论）
      b.at({ y: Y3, group: 'xqq-roof' }, (bb) => {
        const spec = { w: 2 * CW + 2.2, d: 2 * (D2 + PJ) + 2.2, topW: 5.0, topD: 0, rise: 3.1, tile: 0.34, rows: 10, seed: 51 };
        let made = null;
        const get = () => (made ||= tiledRoof(spec));
        const o = { y: 0.05, fate: 'rise' };
        bb.add(G('xqq-roof-soffit', () => get().soffit), { ...o, mat: 'soffit' });
        bb.add(G('xqq-roof-tiles', () => get().tiles), { ...o, mat: 'tileBlue', order: 0.8 });
        bb.add(G('xqq-roof-hips', () => get().hips), { ...o, mat: 'glazeYellow', order: 0.9 });
        bb.add(G('xqq-roof-ridge', () => get().ridge), { ...o, mat: 'gold', order: 1, fate: 'pop' });
        bb.add(gCrest, { y: 3.25, s: 0.7, mat: 'gold', group: 'xqq-top', fate: 'pop', order: 1 });
      });

      // ---- 室内（构件见 interior.js）
      // 【文献·二手转引内务府活计档，未见档案原件】（"乾隆的娱乐空间——谐奇趣"一文；晁俊秀 1786 年信）：
      //   乾隆十五年旨：郎世宁起稿、王致诚放大，水法殿"棚顶连墙"画通景画；十七、十八年送进西洋陈设二百余件（玻璃挂灯、钟表、天体仪、珐琅、桌椅）；
      //   二十五年清单：水法殿玻璃灯八盏、油画挂屏、"西洋琴"；东八方楼下"水银筋斗人"；西八方亭"风琴时钟"；每座楼里都有宝座。
      // 照这些做的：二层正厅八盏灯、天花画天、墙上挂屏、一架西洋琴、宝座、天体仪和钟表；八方亭里的两样见下面八角楼一段。
      // 没有记载、我定的：哪一层是"水法殿"正厅（放在二层 —— 正门在二层）、西洋琴是哪种琴（做成羽管键琴）、各样东西的位置；通景画画的什么（只画了天）。
      // "乐队在这里演奏"只是一说：查到的档案里太监学西洋乐器是在紫禁城，不在这里，所以没有摆乐队的坐席。
      {
        const I = interiorKit(pieces, 'xqq-wall', 'xqqIn');
        const IX = HW - 0.5;
        const IZ = D2 - 0.5;
        const ls = (side, xs, w, h, sill) => xs.map((at) => ({ side, at, w, h, sill }));
        const both = (xs, w, h, sill) => [...ls('s', xs, w, h, sill), ...ls('n', xs, w, h, sill)];
        const ends = (zs, w, h, sill) => [...ls('e', zs, w, h, sill), ...ls('w', zs, w, h, sill)];
        const BLUE = I.C(0.86, 0.98, 1.06);
        // 一层：石地面的门厅
        I.room(b, { x0: -IX + 0.12, x1: IX - 0.12, z0: -IZ + 0.12, z1: IZ - 0.12, y: ST, h: GH, floor: 'stone', dado: 0, wall: I.C(1.0, 1.06, 1.06), lights: [...both([...wingX, -3.6, 3.6], 1.7, 2.9, 0.5), ...ends([-2.4, 2.4], 1.7, 2.9, 0.5)] });
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) I.vase(b, { x: sx * 5.6, y: ST, z: sz * (IZ - 0.7) });
          I.chandelier(b, { x: sx * 6.4, y: ST + GH, z: 0, s: 1.0, drop: 1.1 });
          I.clock(b, { x: sx * (IX - 0.55), y: ST, z: 0, ry: (-sx * Math.PI) / 2 });
          I.torchere(b, { x: sx * 1.9, y: ST, z: -IZ + 0.7 });
        }
        // 二层：正厅
        I.room(b, { x0: -IX, x1: IX, z0: -IZ, z1: IZ, y: Y1, h: UH, slab: 0.1, wall: BLUE, tongjing: true, lights: [...both([...wingX, -3.6, 3.6], 1.8, 3.2, 0.45), ...both([0], 2.0, 3.3, 0.05), ...ends([-2.4, 2.4], 1.8, 3.2, 0.45)] });
        for (const x of [-9.3, -3.1, 3.1, 9.3]) for (const z of [-2.2, 2.2]) I.chandelier(b, { x, y: Y1 + UH, z, s: 0.8, drop: 1.2, rose: false }); // 玻璃灯八盏
        I.throne(b, { x: -IX + 2.3, y: Y1, z: 0, ry: Math.PI / 2 });
        I.carpet(b, { x: -3.2, y: Y1, z: 0, w: 6.4, d: 3.4 });
        I.harpsichord(b, { x: 6.2, y: Y1, z: 1.9, ry: Math.PI / 2 });
        for (const z of [-1.5, 0.3]) I.chair(b, { x: 4.6 + z, y: Y1, z: -0.4, ry: 0 });
        I.table(b, { x: 8.6, y: Y1, z: -2.1, w: 2.0, d: 1.0, marble: true });
        I.curio(b, { x: IX - 1.0, y: Y1, z: 0, ry: -Math.PI / 2, kind: 2 }); // 天体仪
        for (const sz of [-1, 1]) {
          I.curio(b, { x: IX - 1.0, y: Y1, z: sz * 1.3, ry: -Math.PI / 2, kind: sz > 0 ? 0 : 3 });
          // 窗间墙：油画挂屏和镜子隔着排
          for (const sx of [-1, 1]) {
            I.tapestry(b, { x: sx * 5.62, y: Y1 + 1.2, z: sz * (IZ - 0.06), ry: sz > 0 ? Math.PI : 0, w: 0.95, h: 1.3, art: 21 }); // 油画挂屏
            I.mirror(b, { x: sx * 9.25, y: Y1 + 1.05, z: sz * (IZ - 0.06), ry: sz > 0 ? Math.PI : 0, w: 0.9, h: 2.2 });
            I.mirror(b, { x: sx * 1.8, y: Y1 + 1.05, z: sz * (IZ - 0.06), ry: sz > 0 ? Math.PI : 0, w: 0.7, h: 2.2 });
            I.torchere(b, { x: sx * 5.62, y: Y1, z: sz * (IZ - 0.5) });
          }
        }
        // 三层：只有正中三间，一间小阁
        const TX = CW - 0.5;
        const TZ = D2 + PJ - 0.5;
        I.room(b, { x0: -TX, x1: TX, z0: -TZ, z1: TZ, y: Y2, h: TH, slab: 0.1, wall: I.C(1.0, 0.96, 0.84), lights: [...both(cenX, 1.6, 2.6, 0.5), ...ends([-2.9, 2.9], 1.6, 2.6, 0.5)] });
        I.carpet(b, { x: 0, y: Y2, z: 0, w: 4.0, d: 5, tint: I.C(0.3, 0.42, 0.36) });
        I.table(b, { x: 0, y: Y2, z: 0, w: 1.25, d: 1.25, marble: true, wood: I.C(2.3, 1.9, 1.7) }); // 这间屋暗：木色提一档，腿和牙板才看得出来
        for (let k = 0; k < 4; k++) I.chair(b, { x: Math.sin((k * Math.PI) / 2) * 1.2, y: Y2, z: Math.cos((k * Math.PI) / 2) * 1.2, ry: (k * Math.PI) / 2 + Math.PI, wood: I.C(2.3, 1.9, 1.7) });
        I.chandelier(b, { x: 0, y: Y2 + TH, z: 0, s: 1.0, drop: 0.95 });
        for (const sx of [-1, 1]) I.vase(b, { x: sx * (TX - 0.6), y: Y2, z: 0 });
      }
      // ---- 南面：左右两道弧形大台阶，绕上二层正门前的平台（【铜版画·南面】）
      const LW = 2.6; // 平台半宽
      const LZ0 = D2 + PJ;
      const LD = 3.0;
      b.at({ z: LZ0 + LD / 2 }, (bb) => {
        bb.wall(2 * LW, Y1 - 0.25, LD, { mat: 'stone', group: 'xqq-wall', course: (Y1 - 0.25) / 9, block: 1.05, ruin: { h: 0.35, vary: 0.3, debris: 0.2 } });
        bb.box(2 * LW + 0.3, 0.25, LD + 0.3, { y: Y1 - 0.25, group: 'xqq-wall', fate: 'rise' });
      });
      opening(b, dG, 0, 0.1, LZ0 + LD + 0.02); // 平台下正中一个券洞
      balustrade(b, [[-LW + 0.1, LZ0 + LD + 0.0], [LW - 0.1, LZ0 + LD + 0.0]], { y: Y1, bay: 1.7, group: 'xqq-top', fate: [0, 0.03] });
      const NS = 26;
      const SR = 5.2;
      const SWD = 2.4;
      const wallTop = (th) => (Y1 * th) / (Math.PI / 2) + 0.95;
      for (const s of [-1, 1]) {
        const cx = s * LW;
        const cz = LZ0 + LD / 2 + SR;
        for (let i = 0; i < NS; i++) {
          const th = (((i + 0.5) / NS) * Math.PI) / 2;
          b.box(SWD, ((i + 1) / NS) * Y1, ((SR + SWD / 2) * (Math.PI / 2)) / NS + 0.03, {
            x: cx + s * SR * Math.cos(th), z: cz - SR * Math.sin(th), ry: s > 0 ? th : Math.PI - th,
            mat: 'stone', group: 'xqq-base', fate: i < 4 ? [0.6, 0.2] : [0, 0.15], plain: true,
          });
        }
        for (const [k, rr] of [['o', SR + SWD / 2 + 0.15], ['i', SR - SWD / 2 - 0.15]]) {
          b.add(G(`xqq-stair-wall-${k}-${s}`, () => arcWall(rr, 0.3, 16, wallTop, { mirror: s < 0 })), { x: cx, z: cz, group: 'xqq-wall', fate: 'rise' });
          b.add(G(`xqq-stair-cope-${k}-${s}`, () => arcWall(rr, 0.46, 16, (th) => wallTop(th) + 0.12, { y0: wallTop, mirror: s < 0 })), { x: cx, z: cz, group: 'xqq-top', fate: 'rise' });
          b.box(0.6, 1.4, 0.6, { x: cx + s * rr, z: cz + 0.38, group: 'xqq-order', fate: [0.2, 0.3] });
          b.add(gUrn, { x: cx + s * rr, y: 1.4, z: cz + 0.38, group: 'xqq-top', fate: 'pop' });
        }
      }

      // ---- 北面：两道直台阶贴着墙从两边升到正中的平台（【铜版画·北面】）
      const NZ = -D2 - PJ;
      const ND = 2.6;
      b.at({ z: NZ - ND / 2 }, (bb) => {
        bb.wall(2 * LW, Y1 - 0.25, ND, { mat: 'stone', group: 'xqq-wall', course: (Y1 - 0.25) / 9, block: 1.05, ruin: { h: 0.3, vary: 0.3, debris: 0.2 } });
        bb.box(2 * LW + 0.3, 0.25, ND + 0.3, { y: Y1 - 0.25, group: 'xqq-wall', fate: 'rise' });
      });
      balustrade(b, [[LW - 0.1, NZ - ND], [-LW + 0.1, NZ - ND]], { y: Y1, bay: 1.7, group: 'xqq-top', fate: [0, 0.03] });
      b.at({ z: NZ - ND - 0.02, ry: Math.PI }, (bb) => opening(bb, dG, 0, 0.1, 0)); // 平台下正中一个券洞
      const NN = 24;
      const NL = 8.6;
      for (const s of [-1, 1]) {
        for (let i = 0; i < NN; i++) {
          const x = s * (LW + NL - (i + 0.5) * (NL / NN));
          const h = ((i + 1) / NN) * Y1;
          b.box(NL / NN + 0.01, h, ND, { x, z: NZ - ND / 2, mat: 'stone', group: 'xqq-base', fate: i < 4 ? [0.55, 0.2] : [0, 0.15], plain: true });
        }
        // 外侧的扶手墙：一道斜墙跟着台阶升上去
        b.add(G(`xqq-nramp-${s}`, () => extrudeOutline([[0, 0], [s * NL, 0], [s * NL, 1.0], [0, Y1 + 1.0], [0, 0]].slice(0, 4), 0.3)), { x: s * LW, z: NZ - ND, group: 'xqq-wall', fate: 'rise' });
        b.add(G(`xqq-nramp-cope-${s}`, () => extrudeOutline([[0, Y1 + 1.0], [s * NL, 1.0], [s * NL, 1.14], [0, Y1 + 1.14]], 0.46)), { x: s * LW, z: NZ - ND, group: 'xqq-top', fate: 'rise' });
        b.box(0.6, 1.3, 0.6, { x: s * (LW + NL + 0.3), z: NZ - ND, group: 'xqq-order', fate: [0.2, 0.3] });
        b.add(gUrn, { x: s * (LW + NL + 0.3), y: 1.3, z: NZ - ND, group: 'xqq-top', fate: 'pop' });
      }

      // ---- 两翼：弧形游廊向前伸出，各接一座八角楼（【铜版画·南面】。相传八角楼是演奏西洋音乐的地方）
      // 【推定】游廊是四分之一圆、半径 10 米：从翼楼尽头向外、再折向南；八角楼中心离中轴 22.8 米。
      // 【遗址】东侧离中轴 14–19 米、主楼中线以南 7–17 米有一堆残石，大致就是这个位置
      const GR = 10;
      const GWD = 3.2;
      const NB = 7;
      const GYT = ST + 3.5; // 廊柱顶
      const gPavBase = G('xqq-pav-base', () => {
        const g = new THREE.CylinderGeometry(4.3, 4.5, ST, 8);
        g.rotateY(Math.PI / 8);
        g.translate(0, ST / 2, 0);
        return g;
      });
      const gPavRing = G('xqq-pav-ring', () => {
        const g = new THREE.CylinderGeometry(4.05, 3.85, 0.4, 8);
        g.rotateY(Math.PI / 8);
        g.translate(0, 0.2, 0);
        return g;
      });
      const pr = () => polyRoof({ n: 8, r: 4.5, topR: 0, rise: 2.5, tile: 0.3 });
      const gFinial = G('xqq-pav-finial', () => lathe([[0, 0], [0.36, 0], [0.38, 0.12], [0.2, 0.24], [0.16, 0.42], [0.32, 0.66], [0.38, 0.92], [0.27, 1.16], [0.1, 1.3], [0.07, 1.52], [0.13, 1.62], [0, 1.76]], 12));
      const dPav = mk(1.3, 2.4, false);
      for (const s of [-1, 1]) {
        const reg = s > 0 ? 'xqqE' : 'xqqW';
        const cx = s * HW;
        const cz = 2 + GR;
        const P = (r, th) => [cx + s * r * Math.sin(th), cz - r * Math.cos(th)];
        b.at({ region: reg }, (bb) => {
          const ri = GR - GWD / 2;
          const ro = GR + GWD / 2;
          const inner = [];
          const outer = [];
          for (let k = 0; k <= NB; k++) {
            const th = (k / NB) * (Math.PI / 2);
            inner.push(P(ri, th));
            outer.push(P(ro, th));
          }
          for (let k = 0; k < NB; k++) {
            const thm = ((k + 0.5) / NB) * (Math.PI / 2);
            const dir = [s * Math.cos(thm), Math.sin(thm)];
            const ry = yawOf(dir[0], dir[1]);
            const [mx, mz] = P(GR, thm);
            const chord = 2 * GR * Math.sin(Math.PI / 4 / NB);
            // 地面的条石、屋面板
            bb.box(chord + 0.5, ST, GWD + 0.7, { x: mx, z: mz, ry, mat: 'stone', group: 'xqq-base', fate: [0.4, 0.2], old: true, sink: 0.1 });
            bb.box(chord + 0.62, 0.3, GWD + 0.9, { x: mx, y: GYT + 0.72, z: mz, ry, group: 'xqq-wall', fate: 'rise' });
            for (const [ring, r] of [[inner, ri], [outer, ro]]) {
              const a = ring[k];
              const c = ring[k + 1];
              const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
              const [hx, hz] = P(r, thm);
              bb.add(gArchHead, { x: hx, y: GYT, z: hz, ry, sx: len, group: 'xqq-wall', fate: 'rise' });
            }
          }
          for (let k = 0; k <= NB; k++) {
            const th = (k / NB) * (Math.PI / 2);
            for (const ring of [inner, outer]) bb.box(0.5, GYT - ST, 0.5, { x: ring[k][0], y: ST, z: ring[k][1], ry: -s * th, group: 'xqq-order', fate: [0.05, 0.3] });
          }
          balustrade(bb, outer, { y: GYT + 1.02, bay: 2.4, lod: true, group: 'xqq-top', fate: [0, 0.03] });
          balustrade(bb, inner, { y: GYT + 1.02, bay: 2.0, lod: true, group: 'xqq-top', fate: [0, 0.03] });

          // 八角楼：上下两层，每面一个券窗，攒尖顶
          const px = cx + s * GR;
          const pz = cz + 3.9;
          bb.at({ x: px, z: pz }, (p) => {
            p.add(gPavBase, { mat: 'stone', group: 'xqq-base', fate: s > 0 ? 'survive' : 'rise', old: true, sink: 0.25, dirt: 0.85 });
            const R = 3.7;
            const ap = R * Math.cos(Math.PI / 8);
            const side = 2 * R * Math.sin(Math.PI / 8);
            const H1 = 3.7;
            const H2 = 3.3;
            // 【文献·二手转引】乾隆二十五年清单：西八方亭"风琴时钟"，东八方楼下"水银筋斗人"（一种靠水银流动翻跟头的机械人偶，样子是我配的）
            {
              const I = interiorKit(pieces, 'xqq-wall', 'xqqIn');
              // 内墙面：八面各一段裱糊的墙、一扇券窗（朝游廊那面是门）；石地面、白顶。装修是我配的
              const ai = ap - 0.47;
              const il = 2 * ai * Math.tan(Math.PI / 8);
              pieces.hall(p.M, { x0: -ai, x1: ai, y: ST, h: H1 - 0.1, z0: -ai, z1: ai });
              for (let j = 0; j < 8; j++) {
                const a = Math.PI / 4 + (j / 8) * Math.PI * 2;
                p.at({ x: Math.cos(a) * ai, z: Math.sin(a) * ai, ry: (3 * Math.PI) / 2 - a }, (f) =>
                  I.room(f, { x0: -il / 2, x1: il / 2, z0: 0, z1: 0.02, y: ST, h: H1 - 0.1, open: 'swe', ceil: false, dado: 0, drape: null, tile: 0.55, bead: true, wall: I.C(1.0, 1.04, 1.0), lights: s < 0 && j === 1 ? [] : [{ side: 'n', at: 0, w: 1.3, h: 2.4, sill: j === 5 ? 0.05 : 0.6 }] })); // 西亭正对门的那面不开窗（做成实墙）：风琴钟靠在它前面，不逆光
              }
              p.add(G('xqq-pav-infloor', () => new THREE.CylinderGeometry(ai / Math.cos(Math.PI / 8), ai / Math.cos(Math.PI / 8), 0.04, 8).rotateY(Math.PI / 8)), { ...I.base, y: ST + 0.005, mat: 'inMarble' });
              p.add(G('xqq-pav-inceil', () => new THREE.CylinderGeometry(ai / Math.cos(Math.PI / 8), ai / Math.cos(Math.PI / 8), 0.06, 8).rotateY(Math.PI / 8)), { ...I.base, y: ST + H1 - 0.16 });
              I.chandelier(p, { x: 0, y: ST + H1 - 0.1, z: 0, s: 0.7, drop: 0.8 });
              I.carpet(p, { x: 0, y: ST + 0.0, z: 0, w: 4.2, d: 4.2, tint: s > 0 ? null : I.C(0.3, 0.36, 0.56) });
              if (s < 0) I.organClock(p, { x: 0, y: ST, z: ai - 0.45, ry: Math.PI });
              else for (const k of [-1, 0, 1]) I.curio(p, { x: k * 1.2, y: ST, z: -1.5 + Math.abs(k) * 0.5, kind: k + 1 }); // 清单上这里是"水银筋斗人"：不知道样子，没有做，摆的是几件钟表仪器
            }
            const v = ringOf(R, 8, Math.PI / 8);
            for (let j = 0; j < 8; j++) {
              const a = Math.PI / 4 + (j / 8) * Math.PI * 2;
              const ry = Math.PI / 2 - a;
              const fx = Math.cos(a) * ap;
              const fz = Math.sin(a) * ap;
              p.at({ x: fx, z: fz, ry }, (f) => {
                f.wall(side, H1, 0.45, { y: ST, z: -0.225, plain: true, mat: 'stone', group: 'xqq-wall', course: H1 / 7, block: 1.0, ruin: { h: 0.15, vary: 0.2, debris: 0.15 } });
                f.box(side, H2, 0.42, { y: ST + H1, z: -0.23, mat: 'plaster', group: 'xqq-wall', fate: 'rise' });
                // 朝游廊的一面开门，其余开窗
                opening(f, dPav, 0, ST + (j === (s > 0 ? 5 : 5) ? 0.05 : 0.6), 0);
                opening(f, dPav, 0, ST + H1 + 0.45, 0);
              });
              p.box(0.5, H1 + H2, 0.5, { x: v[j][0], y: ST, z: v[j][1], ry: -(Math.PI / 8 + (j / 8) * Math.PI * 2), group: 'xqq-order', fate: [0.04, 0.25] });
            }
            p.add(gPavRing, { y: ST + H1 - 0.2, group: 'xqq-wall', fate: 'rise' });
            p.add(gPavRing, { y: ST + H1 + H2 - 0.3, s: 1.04, group: 'xqq-wall', fate: 'rise' });
            const roof = { group: 'xqq-roof', fate: 'rise' };
            const ry0 = ST + H1 + H2 + 0.12;
            p.add(G('xqq-pav-soffit', () => pr().soffit), { y: ry0 + 0.1, mat: 'wood', ...roof });
            p.add(G('xqq-pav-tiles', () => pr().tiles), { y: ry0, mat: 'glazeBlue', ...roof, order: 0.8 });
            p.add(G('xqq-pav-hips', () => pr().hips), { y: ry0, mat: 'glazeYellow', ...roof, order: 0.9 });
            p.add(gFinial, { y: ry0 + 2.4, mat: 'gold', group: 'xqq-top', fate: 'pop', order: 1 });
          });
        });
      }

      // ---- 楼前月台、海棠式水池、临湖的栏杆（【铜版画·南面】）
      b.at({ region: 'xqqS' }, (bb) => {
        // 【铜版画·南面】一个又宽又浅的海棠式池子：两头是圆的，前沿正中往里凹进去一道弧、弧的两端各一个尖角，后沿微微往前鼓。
        // 尺寸是按画上与主楼的比例估的（通宽约 24 米）；遗址上没有量过。以前这里是一个四瓣的小池、当中一座三层水盘，画上没有，2026 年 12 月 25 日照画重做了。
        const HALF = [];
        const smooth = (pts, n) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))).getPoints(n).map((p) => [p.x, p.z]);
        for (let i = 0; i < 10; i++) HALF.push([i * 0.55, 15.2 - 0.5 * (i / 10) ** 2]);
        HALF.push(...smooth([[5.5, 14.7], [7.7, 15.4], [9.9, 16.8], [11.5, 18.7], [12.05, 20.6], [11.6, 22.4], [10.3, 23.6], [8.6, 24.05]], 44));
        HALF.push([7.4, 24.2], [6.2, 24.38], [5.2, 24.55], [3.9, 25.3]);
        for (let i = 1; i < 14; i++) HALF.push([3.9 * (1 - i / 14), 22.9 + 2.4 * (1 - i / 14) ** 1.7]);
        HALF.push([0, 22.9]);
        const PC = 20; // 几何体的原点放在哪
        const pool = [...HALF, ...HALF.slice(1, -1).reverse().map(([x, z]) => [-x, z])].map(([x, z]) => [x, z - PC]);
        bb.add(G('xqq-pool-rim', () => sweep(RIM, pool, { closed: true })), { z: PC, mat: 'marble', group: 'xqq-base', fate: [0, 0], lostAs: 'rise' });
        bb.add(G('xqq-pool-floor', () => flatShape(pool, 0.04)), { z: PC, mat: 'paving', group: 'xqq-base', fate: 'rise', order: 0, noShadow: true, tint: floorTint });
        out.waters.push({ outline: pool.map(([x, z]) => [Q.x + x, Q.z + PC + z]), level: WATER, floor: 0.05 });
        const pop = { group: 'xqq-top', fate: 'pop' };
        const W3 = (x, y, z) => [Q.x + x, y, Q.z + z];
        // 池心靠前：一条翻尾的大石鱼，嘴朝天，一股大水直冲起来
        bb.box(1.3, 0.18, 2.1, { ...pop, y: 0.04, z: 20.3, mat: 'stone' });
        bb.add(G('xqq-fish', fountainFish), { ...pop, y: 0.2, z: 20.3, mat: 'marbleFine' });
        out.pool.push({ at: W3(0, 0.2 + FISH_MOUTH[1] - 0.06, 20.3 + FISH_MOUTH[0]), v: 9.6, r: 0.1 });
        // 六只铜鹅伏在池沿的小座上，伸着脖子往池里喷水：两头各两只，前沿两只；[x, z, 朝着哪一点, 水落在哪]
        const gGoose = G('xqq-goose', fountainGoose);
        const gRam = G('xqq-ram', fountainRam);
        const mouth = (x, y, z, ry, [mf, mh]) => W3(x + Math.sin(ry) * mf, y + mh, z + Math.cos(ry) * mf);
        for (const s of [-1, 1]) {
          for (const [x, z, tx, tz, lx, lz] of [[11.15, 23.35, 3.5, 17.5, 5.6, 19.2], [10.35, 16.6, 2.5, 19.5, 5.2, 18.6], [7.6, 24.4, 0.8, 21.4, 3.4, 22.2]]) {
            const ry = Math.atan2(s * (tx - x), tz - z);
            bb.box(0.62, 0.66, 1.05, { x: s * x, z, ry, group: 'xqq-order', fate: [0, 0.3] });
            bb.box(0.74, 0.08, 1.17, { x: s * x, y: 0.66, z, ry, group: 'xqq-order', fate: [0, 0.2] });
            bb.add(gGoose, { ...pop, x: s * x, y: 0.73, z, ry, mat: 'bronzeOld' });
            out.pool.push({ at: mouth(s * x, 0.73, z, ry, GOOSE_MOUTH), to: W3(s * lx, WATER, lz), e: 0.62, r: 0.03, n: 18 });
          }
          // 后沿一排卧着的铜羊，一边四只，水从嘴里高高地射起来、落进池里
          for (const x of [0.95, 2.6, 4.25, 5.85]) {
            const z = 15.2 - 0.5 * (x / 5.5) ** 2 - 0.42;
            const ry = s * x * 0.035;
            bb.box(0.86, 0.6, 1.62, { x: s * x, z, ry, group: 'xqq-order', fate: [0, 0.3] });
            bb.box(0.98, 0.08, 1.74, { x: s * x, y: 0.6, z, ry, group: 'xqq-order', fate: [0, 0.2] });
            bb.add(gRam, { ...pop, x: s * x, y: 0.67, z, ry, mat: 'bronzeOld' });
            out.pool.push({ at: mouth(s * x, 0.67, z, ry, RAM_MOUTH), to: W3(s * (x * 1.03 + 0.1), WATER, z + 3.0), e: 1.22, r: 0.028, n: 14 });
          }
          // 前沿两角的大喷水瓶
          bb.box(1.16, 0.62, 1.16, { x: s * 5.2, z: 24.75, group: 'xqq-order', fate: [0.05, 0.3] });
          bb.box(1.3, 0.12, 1.3, { x: s * 5.2, y: 0.62, z: 24.75, group: 'xqq-order', fate: [0, 0.2] });
          bb.box(0.94, 0.14, 0.94, { x: s * 5.2, y: 0.74, z: 24.75, group: 'xqq-order', fate: [0, 0.2] });
          bb.add(G('xqq-jet-vase', jetVase), { ...pop, x: s * 5.2, y: 0.88, z: 24.75 });
          out.pool.push({ at: W3(s * 5.2, 3.7, 24.75), v: 3.4, r: 0.02, small: true, land: 2.6 });
          // 池里靠后的高脚水盘
          bb.add(G('xqq-tazza', tazza), { ...pop, x: s * 7.0, y: 0.04, z: 17.6 });
          out.pool.push({ at: W3(s * 7.0, 1.28, 17.6), v: 3.2, r: 0.02, small: true, land: WATER });
          // 水里五小丛叠石，石缝里冒着小水柱（画上是一簇簇尖尖的东西、当中一股白的，我读作叠石和小喷头）
          for (const [x, z, k] of [[9.3, 21.0, 0], [6.7, 21.9, 1], [4.2, 23.2, 2], [2.8, 21.7, 1], [1.7, 19.2, 0]]) {
            // 当中一块高的，四周六块矮的挤着它，歪着放
            for (let i = 0; i < 7; i++) {
              const a = i * 1.05 + k + x;
              const h = i ? 0.3 + 0.17 * ((i * 5 + k) % 3) : 0.86;
              const d = i ? 0.3 : 0.08;
              const w = i ? 0.16 + 0.04 * ((i * 3 + k) % 3) : 0.21;
              bb.add(rocks[(i + k) % 3], { ...pop, x: s * (x + Math.cos(a) * d), y: 0.02, z: z + Math.sin(a) * d * 0.85, ry: a * 2.1, rx: Math.sin(a) * 0.22, rz: -Math.cos(a) * 0.22 * s, sx: w, sy: h, sz: w * 0.9, mat: 'taihu', tint: new THREE.Color(1.25, 1.22, 1.12) });
            }
            out.pool.push({ at: W3(s * x, 0.62, z), v: 4, r: 0.022, small: true, land: WATER });
          }
          // 池外两侧各一个小圆池，在弧形游廊的圆心上
          const [bx, bz] = [s * 13.6, 12.2];
          const br = ringOf(1.55, 30);
          bb.add(G('xqq-bell-rim', () => sweep(RIM.map(([o, y]) => [o * 0.7, y * 0.8]), br, { closed: true })), { x: bx, z: bz, mat: 'marble', group: 'xqq-base', fate: [0, 0], lostAs: 'rise' });
          bb.add(G('xqq-bell-floor', () => flatShape(ringOf(1.6, 30), 0.04)), { x: bx, z: bz, mat: 'paving', group: 'xqq-base', fate: 'rise', order: 0, noShadow: true, tint: floorTint });
          out.waters.push({ outline: ringOf(1.58, 30).map(([x, z]) => [Q.x + bx + x, Q.z + bz + z]), level: WATER, floor: 0.05 });
          bb.add(G('xqq-crown-spout', crownSpout), { ...pop, x: bx, y: 0.04, z: bz });
          out.pool.push({ at: W3(bx, 0.62, bz), v: 4.4, r: 0.03, small: true, land: WATER });
        }
        for (const s of [-1, 1]) for (const z of [27.4, 30.6]) potted(bb, s * 13.4, z, 'cone', 1.2);
        // 临湖：一道条石驳岸托着栏杆，正中向湖里凸出一个半圆
        const EZ = 33.5;
        const ER = 6;
        const edge = [[-30, EZ]];
        for (let i = 0; i <= 12; i++) {
          const a = Math.PI - (i / 12) * Math.PI;
          edge.push([Math.cos(a) * ER, EZ + Math.sin(a) * ER]);
        }
        edge.push([30, EZ]);
        for (let i = 0; i < edge.length - 1; i++) {
          const a = edge[i];
          const c = edge[i + 1];
          const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
          const n = Math.max(1, Math.round(len / 1.4));
          for (let k = 0; k < n; k++) {
            const t = (k + 0.5) / n;
            bb.box(len / n + 0.02, 0.62, 0.6, { x: a[0] + (c[0] - a[0]) * t, z: a[1] + (c[1] - a[1]) * t, ry: yawOf(c[0] - a[0], c[1] - a[1]), mat: 'stone', group: 'xqq-base', fate: [0.25, 0.15], old: true, sink: 0.2, plain: true, region: a[0] < -8 ? 'lakeW' : a[0] > 7.9 ? 'lakeE' : 'xqqS' });
          }
        }
        balustrade(bb, edge.slice(0, 2), { y: 0.62, bay: 2.4, lod: true, group: 'xqq-top', fate: [0, 0.03], region: 'lakeW' });
        balustrade(bb, edge.slice(1, 14), { y: 0.62, bay: 1.6, group: 'xqq-top', fate: [0, 0.03] });
        balustrade(bb, edge.slice(13), { y: 0.62, bay: 2.4, lod: true, group: 'xqq-top', fate: [0, 0.03], region: 'lakeE' });

        // ---- 湖：【遗址】今天楼南还是一片水面（卫星图上长满了荷叶）。岸线是我画的
        const lake = [];
        for (const p of edge) lake.push([p[0], p[1] + 0.3]);
        const shore = [[31, EZ + 2], [32.5, EZ + 9], [31.5, EZ + 17], [27.5, EZ + 24], [20, EZ + 28], [8, EZ + 29.5], [-6, EZ + 28.5], [-19, EZ + 29.5], [-30, EZ + 25], [-36, EZ + 17], [-37, EZ + 8], [-33, EZ + 2]];
        lake.push(...shore);
        const lakeW = lake.map(([x, z]) => [Q.x + x, Q.z + z]);
        out.waters.push({ outline: lakeW, level: WATER, floor: 0.06 });
        bb.add(G('xqq-lake-floor', () => flatShape(lake, 0.04)), { mat: 'paving', group: 'xqq-base', fate: 'rise', order: 0, noShadow: true, tint: new THREE.Color(0.3, 0.38, 0.36), region: 'lake' });
        // 今天的水面：一塘暗绿的静水（只属于遗址态，复原时让位给上面那张会动的水面）
        bb.add(G('xqq-lake-now', () => flatShape(lake, 0.07)), { mat: 'glass', group: 'xqq-rubble', fate: 'rubble', noShadow: true, tint: new THREE.Color(1.5, 2.3, 1.2), region: 'lake' });
        const rr = bb.rng;
        const sh = [edge[edge.length - 1], ...shore, edge[0]];
        const half = Math.floor(sh.length / 2);
        bankRocks(bb, sh.slice(0, half + 1), rr, { group: 'xqq-wall', fate: [0.5, 0], region: 'lakeE' });
        bankRocks(bb, sh.slice(half), rr, { group: 'xqq-wall', fate: [0.5, 0], region: 'lakeW' });
      });

      // ---- 楼北的圆池（【遗址】外圈石沿半径约 5.5 米、里面一座六角的池心，今天都还在；【铜版画·北面】池心一座层叠的水盘，四周一圈矮石桩）
      b.at({ z: Q.fountainZ - Q.z, region: 'xqqN' }, (bb) => {
        const R = 5.5;
        bb.add(G('xqq-nf-rim', () => sweep(RIM, ringOf(R, 48), { closed: true })), { mat: 'marble', group: 'xqq-base', fate: 'survive', old: true, sink: 0.22, dirt: 0.8 });
        bb.add(G('xqq-nf-floor', () => flatShape(ringOf(R + 0.1, 48), 0.04)), { mat: 'paving', group: 'xqq-base', fate: 'survive', old: true, order: 0, noShadow: true, tint: floorTint, dirt: 1 });
        bb.add(G('xqq-nf-hex', () => {
          const g = new THREE.CylinderGeometry(2.3, 2.5, 0.7, 6);
          g.translate(0, 0.35, 0);
          return g;
        }), { mat: 'stone', group: 'xqq-base', fate: 'survive', old: true, sink: 0.1, dirt: 0.7 });
        bb.add(G('xqq-nf-centre', () => lathe([[0, 0], [1.7, 0], [1.76, 0.12], [0.5, 0.24], [0.34, 0.8], [1.2, 1.05], [1.25, 1.15], [0.3, 1.22], [0.24, 1.7], [0.7, 1.86], [0.74, 1.95], [0, 2.02]], 18)), { y: 0.7, group: 'xqq-top', fate: 'pop' });
        out.waters.push({ outline: ringOf(R + 0.05, 40).map(([x, z]) => [Q.x + x, Q.fountainZ + z]), level: WATER, floor: 0.05 });
        out.pool.push({ at: [Q.x, 2.72, Q.fountainZ], v: 7.5, r: 0.08 });
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          out.pool.push({ at: [Q.x + Math.cos(a) * 3.9, WATER, Q.fountainZ + Math.sin(a) * 3.9], v: 4.6, r: 0.05 });
        }
        for (let k = 0; k < 16; k++) {
          const a = ((k + 0.5) / 16) * Math.PI * 2;
          bb.box(0.34, 0.8, 0.34, { x: Math.cos(a) * 8.4, z: Math.sin(a) * 8.4, ry: -a, group: 'xqq-order', fate: [0, 0.1] });
        }
        for (const [x, z] of [[-11, 4], [11, 4], [-11, 9.5], [11, 9.5], [-6.5, 14], [6.5, 14]]) potted(bb, x, z, 'ball', 1.15);
      });
    });
    // 今天：一大片倒卧的石构件（【遗址】卫星图上残石从主楼的位置一直散到湖边）
    pieces.rubble(190, 'xqq', { seed: 1860, group: 'xqq-rubble', min: 0.4, max: 2.1, region: 'xqq' });
  }

  // ====================================================================== 谐奇趣的蓄水楼
  // 【文献】谐奇趣的喷泉由楼西北的一座蓄水楼供水。
  // 【铜版画·第三幅《蓄水楼东面》】从东往西看：两层五间的楼，庑殿顶、脊上立着脊饰；下层正中开门，其余是带花框的长方窗；
  //   楼的北头接出一段只有一层的平顶房，顶上一圈栏杆；门前一条甬路笔直朝东，两旁是修剪成一层层的树。
  // 【推定】位置（只知道"在西北"；遗址上这一带是树林，量不出来）、所有尺寸（按画上"间宽 : 层高"的比例和谐奇趣的层高定的）、
  //   瓦色（照谐奇趣）、平顶上放着水柜（画上只见栏杆；水得存在高处，放在这里是我的推断）、窗框上刻的花。
  {
    const Q = L.xqq;
    const RX = Q.x - 37; // 楼的中心
    const RZ = Q.z - 18.5;
    pieces.zone('xqqRes', { cx: RX, cz: RZ, rx: 9, rz: 11 });
    for (const g of ['xres-wall', 'xres-order', 'xres-roof', 'xres-top']) pieces.patina(g, 0.2);
    pieces.phase('xres-wall', 0.3, 0.58);
    pieces.phase('xres-order', 0.34, 0.62);
    pieces.phase('xres-roof', 0.56, 0.78);
    pieces.phase('xres-top', 0.7, 0.88);
    const root = new Builder(pieces, { mat: 'marble', group: 'xres-order', zone: 'xqqRes', seed: 1752, fate: 'rise', region: 'xqq' });
    // 局部坐标：+z 朝东（正面），+x 朝北（接平顶房的一头）
    root.at({ x: RX, z: RZ, ry: Math.PI / 2 }, (b) => {
      const ST = 0.5;
      const GH = 3.7;
      const UH = 3.5;
      const HW = 6.6; // 五间，间宽 2.64
      const D2 = 3.9;
      const Y1 = ST + GH;
      const Y2 = Y1 + UH;
      const BAY = (2 * HW) / 5;
      const OUT = [[-HW, D2], [HW, D2], [HW, -D2], [-HW, -D2]];
      const along = (poly, i, y, fn) => {
        const a = poly[i];
        const c = poly[(i + 1) % poly.length];
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
        b.at({ x: a[0], y, z: a[1], ry: yawOf(c[0] - a[0], c[1] - a[1]) }, (bb) => fn(bb, len, i));
      };
      // 长方窗：石框（上有窗楣、下有窗台），框的上槛刻一道卷草；窗楣上一块团窠
      const rectWin = (w, h, door) => {
        const t = 0.24;
        const dp = 0.24;
        const b0 = door ? 0 : 0.14;
        return {
          w, h,
          sur: G(`xres-sur-${w}-${h}-${door}`, () => {
            const outer = [[-w / 2 - t, 0], [w / 2 + t, 0], [w / 2 + t, h + t], [-w / 2 - t, h + t]];
            const inner = [[-w / 2, b0], [-w / 2, h], [w / 2, h], [w / 2, b0]];
            const frame = extrudeOutline(outer, dp, { bevel: 0.025, holes: [inner] });
            frame.translate(0, 0, dp / 2);
            const head = new THREE.BoxGeometry(w + 2 * t + 0.3, 0.16, dp + 0.14);
            head.translate(0, h + t + 0.08, (dp + 0.14) / 2);
            const sill = new THREE.BoxGeometry(w + 2 * t + 0.24, 0.16, dp + 0.16);
            sill.translate(0, door ? -0.08 : 0.08, (dp + 0.16) / 2);
            const bandW = w + 2 * t - 0.08;
            return mergeR([
              plain(merge([frame, head, sill])),
              panel(bandW, t * 0.8, 0, h + t / 2, dp + 0.004, 'frieze', { uRepeat: Math.max(1.0001, bandW / (2.4 * ((t * 0.8) / 0.5))) }),
              panel(0.5, 0.5, 0, h + t + 0.16 + 0.27, 0.012, 'cartouche'),
            ]);
          }),
          glass: G(`xres-glass-${w}-${h}`, () => {
            const g = new THREE.BoxGeometry(w, h - b0, 0.05);
            g.translate(0, (h + b0) / 2, 0);
            return g;
          }),
          mun: G(`xres-mun-${w}-${h}-${door}`, () => {
            const parts = [];
            const nx = Math.max(2, Math.round(w / 0.4));
            const ny = Math.max(2, Math.round(h / 0.42));
            for (let i = 0; i <= nx; i++) {
              const bar = new THREE.BoxGeometry(i === nx / 2 ? 0.1 : 0.045, h - b0, 0.05);
              bar.translate(-w / 2 + (i / nx) * w, (h + b0) / 2, 0);
              parts.push(bar);
            }
            for (let j = 1; j < ny; j++) {
              const bar = new THREE.BoxGeometry(w, 0.045, 0.05);
              bar.translate(0, b0 + (j / ny) * (h - b0), 0);
              parts.push(bar);
            }
            if (door) {
              const skirt = new THREE.BoxGeometry(w, 0.85, 0.06);
              skirt.translate(0, 0.425, 0);
              parts.push(skirt);
            }
            return merge(parts);
          }),
        };
      };
      const win = (bb, d, x, y, group = 'xres-wall') => {
        bb.add(d.glass, { x, y, z: 0.05, mat: 'glass', group });
        bb.add(d.mun, { x, y, z: 0.1, mat: 'marble', group });
        bb.add(d.sur, { x, y, z: 0, mat: 'marbleRelief', group: 'xres-order' });
      };
      const dWin = rectWin(1.3, 2.1, false);
      const dWinU = rectWin(1.3, 1.9, false);
      const dDoor = rectWin(1.6, 2.7, true);

      // ---- 台明、下层条石墙、上层抹灰墙
      b.box(2 * HW + 1.2, ST, 2 * D2 + 1.2, { mat: 'stone', group: 'xres-wall' });
      for (let k = 0; k < 3; k++) b.box(3.2 + k * 0.5, ST - (k + 1) * 0.12, 0.36, { z: D2 + 0.6 + (k + 0.5) * 0.36, mat: 'stone', group: 'xres-wall' });
      for (let i = 0; i < 4; i++) {
        along(OUT, i, ST, (bb, len) => bb.wall(len, GH, 0.5, { x: len / 2, z: -0.25, mat: 'stone', group: 'xres-wall', course: GH / 8, block: 1.1, fate: 'rise' }));
        along(OUT, i, Y1, (bb, len) => bb.box(len, UH, 0.46, { x: len / 2, z: -0.25, mat: 'plaster', group: 'xres-wall' }));
      }
      const gPil = G('xres-pil', () => carvedPilaster(0.5, 0.16, UH - 0.7));
      for (const i of [0, 2]) {
        along(OUT, i, 0, (bb, len) => {
          for (let k = 0; k < 5; k++) {
            const x = (k + 0.5) * BAY;
            // 【铜版画】只有朝东的正面正中是门
            if (i === 0 && k === 2) win(bb, dDoor, x, ST);
            else win(bb, dWin, x, ST + 0.9);
            win(bb, dWinU, x, Y1 + 0.75);
          }
          for (let k = 0; k <= 5; k++) bb.add(gPil, { x: Math.min(len - 0.3, Math.max(0.3, k * BAY)), y: Y1, mat: 'marbleRelief' });
        });
      }
      along(OUT, 3, 0, (bb, len) => {
        for (const x of [len / 2 - 1.9, len / 2 + 1.9]) {
          win(bb, dWin, x, ST + 0.9);
          win(bb, dWinU, x, Y1 + 0.75);
        }
      });
      along(OUT, 1, 0, (bb, len) => [len / 2 - 1.9, len / 2 + 1.9].forEach((x) => win(bb, dWinU, x, Y1 + 0.75)));
      b.add(G('xres-cornice-1', () => sweep(corniceProfile(0.36, 0.24), OUT, { closed: true })), { y: Y1 - 0.36, group: 'xres-wall', order: 0.95 });
      b.add(G('xres-cornice-2', () => sweep(corniceProfile(0.5, 0.36), OUT, { closed: true })), { y: Y2 - 0.5, group: 'xres-wall', order: 0.96 });
      // ---- 庑殿顶
      b.at({ y: Y2, group: 'xres-roof' }, (bb) => {
        const spec = { w: 2 * HW + 2.0, d: 2 * D2 + 2.0, topW: 6.4, topD: 0, rise: 2.7, tile: 0.34, rows: 9, seed: 53 };
        let made = null;
        const get = () => (made ||= tiledRoof(spec));
        bb.add(G('xres-roof-soffit', () => get().soffit), { y: 0.05, mat: 'soffit' });
        bb.add(G('xres-roof-tiles', () => get().tiles), { y: 0.05, mat: 'tileBlue', order: 0.8 });
        bb.add(G('xres-roof-hips', () => get().hips), { y: 0.05, mat: 'glazeYellow', order: 0.9 });
        bb.add(G('xres-roof-ridge', () => get().ridge), { y: 0.05, mat: 'gold', order: 1 });
        // 【铜版画】正脊两头、四条垂脊的下端各立一只宝瓶
        for (const sx of [-1, 1]) bb.add(gUrn, { x: sx * 3.0, y: 2.75, s: 0.7, mat: 'gold', group: 'xres-top', order: 1 });
      });

      // ---- 北头的平顶房：一层三间，顶上一圈栏杆，栏杆里是水柜
      const WL = 8.2;
      const WD = 3.3;
      const WH = ST + GH;
      const WX0 = HW;
      const WING = [[WX0, WD], [WX0 + WL, WD], [WX0 + WL, -WD], [WX0, -WD]];
      b.box(WL + 0.6, ST, 2 * WD + 1.2, { x: WX0 + WL / 2 + 0.3, mat: 'stone', group: 'xres-wall' });
      for (const i of [0, 1, 2]) along(WING, i, ST, (bb, len) => bb.wall(len, GH, 0.5, { x: len / 2, z: -0.25, mat: 'stone', group: 'xres-wall', course: GH / 8, block: 1.1, fate: 'rise' }));
      for (const i of [0, 2]) along(WING, i, 0, (bb, len) => { for (let k = 0; k < 3; k++) win(bb, dWin, (k + 0.5) * (len / 3), ST + 0.9); });
      along(WING, 1, 0, (bb, len) => win(bb, dWin, len / 2, ST + 0.9));
      b.add(G('xres-wing-cornice', () => sweep(corniceProfile(0.36, 0.24), WING)), { y: WH - 0.36, group: 'xres-wall', order: 0.95 });
      b.box(WL + 0.2, 0.2, 2 * WD + 0.3, { x: WX0 + WL / 2, y: WH - 0.02, mat: 'stone', group: 'xres-wall' });
      balustrade(b, [[WX0 + 0.3, WD - 0.15], [WX0 + WL - 0.15, WD - 0.15], [WX0 + WL - 0.15, -WD + 0.15], [WX0 + 0.3, -WD + 0.15]], { y: WH + 0.18, bay: 2.0, lod: true, group: 'xres-top', fate: 'rise' });
      b.box(WL - 1.6, 0.9, 2 * WD - 1.6, { x: WX0 + WL / 2, y: WH + 0.18, mat: 'stone', group: 'xres-top', plain: true });
      b.box(WL - 2.0, 0.04, 2 * WD - 2.0, { x: WX0 + WL / 2, y: WH + 1.06, mat: 'tankWater', group: 'xres-top', plain: true, noShadow: true });

      // ---- 门前的甬路两旁：修剪成塔形的树（【铜版画】画上是一层层的大树，这里用现成的塔形盆栽，放大一些）
      for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) potted(b, sx * 3.4, D2 + 4.5 + k * 5.2, 'cone', 1.7);
      for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) potted(b, sx * 7.6, D2 + 7.1 + k * 5.2, 'cone', 1.45);
    });
  }
  // ====================================================================== 黄花阵
  {
    const M = L.maze;
    const ZS = M.south; // 南缘（局部 z）
    const ZN = -M.north; // 北缘
    const HWm = M.hw;
    const regionOfZ = (z) => (z > 13 ? 'mazeS' : z > -19 ? 'mazeC' : 'mazeN');
    const root = new Builder(pieces, { mat: 'stone', group: 'maze', seed: 1989, region: 'mazeC', fate: 'survive', dirt: 0.08 });
    root.at({ x: M.x, z: M.z }, (b) => {
      // ---- 墙的走向。阵里不能有墙的地方：四角的圆花架、北半正中的一块空场、阵心的圆场
      const arbors = [[-20.5, 26.2], [20.5, 26.2], [-20.5, -40.5], [20.5, -40.5]];
      const hole = (x, z) => arbors.some(([ax, az]) => Math.hypot(x - ax, z - az) < 3.9) || (Math.abs(x) < 7.2 && z < -27.5 && z > -45.8);
      const runs = [];
      const seg = (x0, z0, x1, z1, gaps = []) => {
        const len = Math.hypot(x1 - x0, z1 - z0);
        const n = Math.max(1, Math.round(len / 0.25));
        let start = -1;
        const emit = (i0, i1) => {
          // 太长的墙切成十来米一段，各归各的一片
          const parts = Math.max(1, Math.ceil(((i1 - i0) * len) / n / 12));
          for (let k = 0; k < parts; k++) {
            const t0 = (i0 + ((i1 - i0) * k) / parts) / n;
            const t1 = (i0 + ((i1 - i0) * (k + 1)) / parts) / n;
            runs.push([x0 + (x1 - x0) * t0, z0 + (z1 - z0) * t0, x0 + (x1 - x0) * t1, z0 + (z1 - z0) * t1]);
          }
        };
        for (let i = 0; i <= n; i++) {
          const t = (i + 0.5) / n;
          const x = x0 + (x1 - x0) * t;
          const z = z0 + (z1 - z0) * t;
          const d = t * len;
          const open = i === n || hole(x, z) || gaps.some(([g, w = 2.2]) => Math.abs(d - g) < w / 2);
          if (!open && start < 0) start = i;
          if (open && start >= 0) {
            if (i - start > 2) emit(start, i);
            start = -1;
          }
        }
      };
      const H = (z, x0, x1, gapsX = []) => seg(x0, z, x1, z, gapsX.map((g) => [g - x0]));
      const V = (x, z0, z1, gapsZ = []) => seg(x, z0, x, z1, gapsZ.map((g) => [g - z0]));
      // 外圈：南面正中是入口，北面正中是出口
      H(ZS, -HWm, HWm, [0]);
      H(ZN, -HWm, HWm, [0]);
      V(-HWm, ZN, ZS);
      V(HWm, ZN, ZS);
      const IN = HWm - 2.5;
      // 南头：七道东西向的长墙，一道留东头、一道留西头
      for (let k = 0; k < 7; k++) {
        const z = ZS - 2.5 * (k + 1);
        if (k % 2 === 0) H(z, -IN, IN - 2.5, k === 0 ? [-13, 13] : [k * 3 - 14]);
        else H(z, -IN + 2.5, IN, [10 - k * 3]);
      }
      // 北头：十四道
      for (let k = 0; k < 14; k++) {
        const z = -19.5 - 2.5 * k;
        if (k % 2 === 0) H(z, -IN, IN - 2.5, [-16 + k * 1.5, 15]);
        else H(z, -IN + 2.5, IN, [16 - k * 1.5, -15]);
      }
      V(-7.2, -45.8, -27.5, [-36.5]);
      V(7.2, -45.8, -27.5, [-36.5]);
      // 两侧：南北向的折返墙
      for (const s of [-1, 1]) {
        V(s * 26.5, -14.5, 15);
        V(s * 24, -17, 12.5, [-2]);
        V(s * 21.5, -14.5, 15);
        V(s * 19, -17, 12.5, [4]);
      }
      // 当中：围着阵心的三圈八角，缺口一圈开南北、一圈开东西
      const oct = (ap, openNS) => {
        const v = ringOf(ap / Math.cos(Math.PI / 8), 8, Math.PI / 8);
        for (let j = 0; j < 8; j++) {
          const a = v[j];
          const c = v[(j + 1) % 8];
          const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
          // 第 j 边的法向角：π/4 + j·π/4；1、5 是南北两面，3、7 是东西两面
          const isNS = j === 1 || j === 5;
          const isEW = j === 3 || j === 7;
          seg(a[0], a[1], c[0], c[1], (openNS ? isNS : isEW) ? [[len / 2, 2.4]] : []);
        }
      };
      oct(16, true);
      oct(13.5, false);
      oct(11, true);
      // 八角外的四个角上各补一道斜墙
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) seg(sx * 17, sz * 10.5, sx * 10.5, sz * 17);

      // ---- 砌墙：灰砖墙身、石压顶（今天重建的阵墙高约 1.2 米）
      const WH = 1.2;
      const gMazeCarve = G('maze-carve', () => carvedFrieze(2.4, 0.5));
      const brickCarve = new THREE.Color(0.5, 0.51, 0.53);
      for (const [x0, z0, x1, z1] of runs) {
        const len = Math.hypot(x1 - x0, z1 - z0);
        const o = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: yawOf(x1 - x0, z1 - z0), region: regionOfZ((z0 + z1) / 2) };
        b.box(len + 0.4, WH, 0.42, { ...o, tint: brick, plain: true });
        b.box(len + 0.5, 0.12, 0.56, { ...o, y: WH, tint: brickCap, group: 'maze-top', plain: true });
        // 墙身两面各一道砖雕的卷草带（史料说阵墙是"雕花砖墙"；雕的什么花没有查到，用的是通用的卷草）。
        // 一块 2.4 米的雕花板沿墙排过去，零头摊在每块上：全阵共用一份几何体，只多一次绘制
        const nP = Math.max(1, Math.round(len / 2.4));
        const sx = len / nP / 2.4;
        b.at(o, (bb) => {
          for (let k = 0; k < nP; k++) for (const sd of [1, -1]) bb.add(gMazeCarve, { x: sd * (-len / 2 + k * 2.4 * sx), y: 0.36, z: sd * 0.214, ry: sd > 0 ? 0 : Math.PI, sx, mat: 'marbleRelief', tint: brickCarve });
        });
      }
      // 阵里的地面：今天也是墁着砖的
      for (const [z0, z1, reg] of [[13, ZS + 1.2, 'mazeS'], [-19, 13, 'mazeC'], [ZN - 1.2, -19, 'mazeN']]) {
        b.box(2 * HWm + 2.4, 0.06, z1 - z0, { z: (z0 + z1) / 2, y: -0.02, mat: 'paving', tint: new THREE.Color(0.92, 0.9, 0.86), noShadow: true, region: reg, dirt: 0.15 });
      }

      // ---- 阵心：圆台上的八角亭（【遗址】今天的亭子是重建的汉白玉西式亭；【铜版画】圆台带栏杆和台阶，亭上一个圆顶）
      const PH = 1.3;
      b.add(G('maze-platform', () => {
        const g = new THREE.CylinderGeometry(4.8, 4.95, PH, 32);
        g.translate(0, PH / 2, 0);
        return g;
      }), { mat: 'marble' });
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        for (let st = 0; st < 5; st++) b.box(2.2, (PH * (5 - st)) / 6, 0.34, { x: Math.sin(a) * (4.95 + st * 0.34), z: Math.cos(a) * (4.95 + st * 0.34), ry: a, mat: 'marble' });
      }
      const pr = ringOf(4.5, 24, Math.PI / 24);
      for (let q = 0; q < 4; q++) {
        // 每个象限一段栏杆，四面台阶处断开
        const arc = [];
        for (let i = 1; i <= 5; i++) arc.push(pr[(q * 6 + i + 2) % 24]);
        balustrade(b, arc, { y: PH, h: 0.9, bay: 1.2, mat: 'marble', group: 'maze-top' });
      }
      const gMazeCol = G('maze-pav-col', () => lathe([[0, 0], [0.34, 0], [0.34, 0.42], [0.25, 0.5], [0.27, 0.6], [0.2, 0.68], [0.18, 3.3], [0.22, 3.36], [0.2, 3.44], [0.3, 3.62], [0.33, 3.8], [0, 3.8]], 12));
      const cv = ringOf(2.7, 8, Math.PI / 8);
      for (let j = 0; j < 8; j++) {
        b.add(gMazeCol, { x: cv[j][0], y: PH, z: cv[j][1], mat: 'marble', group: 'maze-top' });
        const c = cv[(j + 1) % 8];
        const len = Math.hypot(c[0] - cv[j][0], c[1] - cv[j][1]);
        b.box(len + 0.36, 0.5, 0.5, { x: (cv[j][0] + c[0]) / 2, y: PH + 3.8, z: (cv[j][1] + c[1]) / 2, ry: yawOf(c[0] - cv[j][0], c[1] - cv[j][1]), mat: 'marble', group: 'maze-top' });
      }
      b.add(G('maze-pav-cornice', () => {
        const g = new THREE.CylinderGeometry(3.25, 2.95, 0.3, 8);
        g.rotateY(Math.PI / 8);
        g.translate(0, 0.15, 0);
        return g;
      }), { y: PH + 4.3, mat: 'marble', group: 'maze-top' });
      b.add(G('maze-pav-dome', () => {
        const pts = [];
        for (let i = 0; i <= 10; i++) {
          const t = (i / 10) * (Math.PI / 2);
          pts.push([Math.cos(t) * 2.85, Math.sin(t) * 2.0]);
        }
        return lathe([[0, 0], ...pts], 24);
      }), { y: PH + 4.6, mat: 'marble', group: 'maze-top' });
      b.add(G('maze-pav-finial', () => lathe([[0, 0], [0.3, 0], [0.32, 0.1], [0.14, 0.2], [0.12, 0.4], [0.26, 0.6], [0.28, 0.8], [0.1, 1.0], [0, 1.25]], 12)), { y: PH + 6.55, mat: 'marble', group: 'maze-top' });

      // ---- 四角的圆花架（【铜版画】阵的四角各有一座爬满藤萝的圆架；今天这几处是树）
      const gArborDome = G('maze-arbor-dome', () => {
        const g = new THREE.SphereGeometry(3.3, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2);
        g.scale(1, 0.62, 1);
        g.deleteAttribute('uv');
        return g;
      });
      for (const [ax, az] of arbors) {
        b.at({ x: ax, z: az, region: regionOfZ(az), fate: 'rise', group: 'garden' }, (bb) => {
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            bb.box(0.16, 2.7, 0.16, { x: Math.cos(a) * 3.0, z: Math.sin(a) * 3.0, mat: 'wood', plain: true });
          }
          bb.add(gArborDome, { y: 2.7, mat: 'hedge' });
        });
      }

      // ---- 南口：一对石柱，柱头是松果（【铜版画·花园正面】）
      const gCone2 = G('maze-pinecone', () => {
        const g = new THREE.SphereGeometry(0.36, 10, 8);
        g.scale(1, 1.5, 1);
        g.translate(0, 0.5, 0);
        g.deleteAttribute('uv');
        return g;
      });
      b.at({ region: 'mazeS', mat: 'marble', fate: 'rise', group: 'maze-top' }, (bb) => {
        for (const s of [-1, 1]) {
          bb.box(0.8, 2.3, 0.8, { x: s * 1.9, z: ZS });
          bb.box(1.0, 0.2, 1.0, { x: s * 1.9, y: 2.3, z: ZS });
          bb.add(gCone2, { x: s * 1.9, y: 2.5, z: ZS, fate: 'pop' });
        }
      });

      // ---- 阵南的小河和花园门（【铜版画·花园门北面】门北是一座桥；河和墙的确切位置是我定的）
      const RZ0 = ZS + 2.6;
      const RZ1 = ZS + 6.0;
      const GZ = ZS + 10;
      const RX = 39.5;
      const river = [[-RX, RZ0], [RX, RZ0], [RX, RZ1], [-RX, RZ1]];
      out.waters.push({ outline: river.map(([x, z]) => [M.x + x, M.z + z]), level: WATER, floor: 0.05 });
      for (let j = 0; j < 3; j++) {
        const x0 = -RX + (j * 2 * RX) / 3;
        const x1 = -RX + ((j + 1) * 2 * RX) / 3;
        const reg = ['gateW', 'gate', 'gateE'][j];
        b.box(x1 - x0, 0.04, RZ1 - RZ0, { x: (x0 + x1) / 2, z: (RZ0 + RZ1) / 2, mat: 'paving', tint: floorTint, fate: 'rise', noShadow: true, region: reg });
        for (const z of [RZ0 - 0.21, RZ1 + 0.21]) {
          const n = Math.round((x1 - x0) / 1.3);
          for (let k = 0; k < n; k++) {
            const x = x0 + ((k + 0.5) * (x1 - x0)) / n;
            if (Math.abs(x) < 2.3) continue;
            b.box((x1 - x0) / n - 0.012, 0.52, 0.42, { x, z, mat: 'stone', fate: 'rise', region: reg, plain: true });
          }
        }
      }
      b.at({ region: 'gate', fate: 'rise', mat: 'marble' }, (bb) => {
        // 桥
        for (let k = 0; k < 3; k++) bb.box(4.3, 0.34, 1.5, { y: 0.5, z: RZ0 - 0.5 + 0.75 + k * 1.5, mat: 'stone' });
        for (const [z, d] of [[RZ0 - 0.5, -1], [RZ1 + 0.5, 1]]) {
          bb.box(4.3, 0.56, 0.42, { z: z + d * 0.21, mat: 'stone' });
          bb.box(4.3, 0.28, 0.42, { z: z + d * 0.63, mat: 'stone' });
        }
        for (const s of [-1, 1]) balustrade(bb, [[s * 1.98, RZ0 - 0.45], [s * 1.98, RZ1 + 0.45]], { y: 0.84, bay: 1.5, group: 'maze-top' });
        // 花园门：一对对的圆柱托着断开的卷草山花，门洞里是铁花门
        bb.at({ z: GZ }, (g) => {
          const dGate = mk(2.6, 4.3, true);
          g.add(dGate.sur, { z: 0.3 });
          g.add(dGate.sur, { z: -0.3, ry: Math.PI });
          g.add(gLat, { x: -1.3 + 0.62, sx: 1.2, sy: 3.0, mat: 'bronze' });
          g.add(gLat, { x: 1.3 - 0.62, sx: 1.2, sy: 3.0, mat: 'bronze' });
          for (const s of [-1, 1]) {
            g.box(2.6, 5.2, 0.9, { x: s * 3.1, mat: 'stone' });
            for (const z of [-0.75, 0.75]) for (const dx of [-0.62, 0.62]) column(g, { x: s * 3.1 + dx, z, r: 0.24, pedestal: 0.9, shaft: 3.2, capH: 0.5 });
            g.box(2.9, 0.55, 2.3, { x: s * 3.1, y: 5.0 });
            g.box(3.2, 0.2, 2.6, { x: s * 3.1, y: 5.55 });
            g.add(gUrn, { x: s * 3.1, y: 5.75, group: 'maze-top', fate: 'pop' });
          }
          g.box(3.8, 0.7, 0.9, { y: 4.9 });
          g.add(gCrest, { y: 5.6, z: 0.3, s: 0.9, group: 'maze-top', fate: 'pop' });
          g.add(gCrest, { y: 5.6, z: -0.3, ry: Math.PI, s: 0.9, group: 'maze-top', fate: 'pop' });
        });
      });
      // 花园门两边的墙：石墙身，一间一块凹进去的雕花心（【铜版画】）
      for (const s of [-1, 1]) {
        const xa = 4.5;
        const xb = s > 0 ? L.west2.x1 - M.x : M.x - L.west2.x0;
        const n = Math.round((xb - xa) / 4.2);
        const bl = (xb - xa) / n;
        for (let k = 0; k < n; k++) {
          const x = s * (xa + (k + 0.5) * bl);
          const reg = k < 3 ? 'gate' : s > 0 ? 'gateE' : 'gateW';
          const o = { x, z: GZ, fate: 'rise', region: reg, plain: true };
          b.box(bl + 0.01, 0.5, 0.7, { ...o, mat: 'stone' });
          b.box(bl + 0.01, 2.6, 0.5, { ...o, y: 0.5, mat: 'plaster' });
          b.box(bl - 1.0, 1.7, 0.56, { ...o, y: 0.95, mat: 'marble' });
          b.box(0.5, 2.8, 0.66, { ...o, x: s * (xa + k * bl), y: 0.5, mat: 'marble' });
          b.box(bl + 0.01, 0.22, 0.8, { ...o, y: 3.1, mat: 'marble', group: 'maze-top' });
        }
      }
      // 门内两侧、河边的盆栽
      b.at({ region: 'gate' }, (bb) => {
        for (const s of [-1, 1]) for (const x of [5, 9, 13]) potted(bb, s * x, GZ + 2.2, 'cone', 1.15);
      });
    });
  }

  return out;
}
