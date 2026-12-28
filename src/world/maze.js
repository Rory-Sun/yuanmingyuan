import * as THREE from 'three';
import { Builder } from './pieces.js';
import { L } from './layout.js';
import { extrudeOutline, lathe, merge } from '../geo/kit.js';
import { tiledRoof } from '../geo/roof.js';
import { balustrade, column, yawOf } from './parts.js';
import { carvedCartouche } from '../geo/carved.js';
import { mergeR, panel } from '../geo/reliefgeo.js';
import { arcWall, polyRoof, ringOf } from './fangwaiguan.js';

/**
 * 黄花阵（万花阵）和它南面的花园门。
 *
 * 依据分三等：
 *   【遗址】阵墙一道道的走向、阵心圆台、四座花架、入口的弧墙、北面院子的位置：照卫星影像逐道描的（±0.5 米）。
 *           今天这座迷宫是 1987–89 年在原基址上重建的；描出来南北 88.5 米、东西 59 米，和文献说的 89 米对得上，
 *           走向也和铜版画逐处对得上（四角圆花架、阵心两侧的 U 形弯、入口内的弧墙、西侧门内的圆场）。
 *           西半描得细，东半大体是它的镜像（东侧门内的两圈弧墙不同，照样描了），被树挡住的几道按对称补。
 *   【铜版画】《花园正面》：墙身上一道卷草、下一道斜万字，石压顶；一棵棵修剪成三层的小树；阵心八角亭带翘角的檐、
 *           起棱的瓦圆顶和顶上的小灯亭，左右两道弧形台阶；四角是藤萝盖顶的圆花架；北头一座瓦顶、当中起巴洛克山花的厅；
 *           南口一对高柱，柱头是松果。《花园门北面》：花园门和门北的桥。
 *   【推定】亭子的高度按影像上影子的长度估（檐口离地四米半上下）；瓦的颜色、厅的进深和高度、小树具体在哪一处；
 *           今天那座亭子的顶是什么石头没有查到，按灰白石头做；河和花园门那道墙的确切位置。
 */

const HW = 29.4;
const ARC = (cx, cz, r, a0, a1, n) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  });

/** 阵墙的走向：一条条折线，以阵心的亭子为原点，x 向东、z 向南，单位米 */
export function mazeWalls(ZS = L.maze.south, ZN = -L.maze.north) {
  const both = []; // 东西两半都有（按 x > 0 写，另一半照镜像）
  const one = []; // 只有一边有，照原样写
  // ---- 外圈
  both.push([[8.2, ZN], [HW, ZN]]);
  both.push([[3.5, 28.5], [3.5, ZS], [HW, ZS]]); // 南口两侧往里折
  one.push([[-HW, ZN], [-HW, -2.5]], [[-HW, 3.2], [-HW, ZS]]); // 西面、东面各一个侧门
  one.push([[HW, ZN], [HW, -3.4]], [[HW, 0.7], [HW, ZS]]);
  // ---- 南头几道长墙
  both.push([[3.5, 28.5], [24, 28.5]]);
  both.push([[6, 30.9], [26.4, 30.9], [26.4, 20.9], [23.8, 18.3], [19.8, 18.3]]); // 花架外的一圈
  both.push([[3.7, 26], ...ARC(0, 27.3, 3.9, -19.5, -90, 6).slice(1)]); // 入口内的弧墙
  both.push([[3.7, 26], [10.2, 26]], [[12.2, 26], [18.8, 26]]);
  both.push([[5, 23.2], [16.4, 23.2]]);
  one.push([[-15.3, 20.7], [17.2, 20.7]]);
  one.push([[-18.4, 21.3], [-14.4, 16.9], [-12.2, 18.2], [3, 18.2]]);
  one.push([[4.6, 18.2], [14, 18.2], [18.8, 13.2], ...ARC(17.4, 0.2, 3.9, 68, -24, 5)]); // 东侧：绕到侧门里的圆场
  one.push([[17, 17.6], [18.5, 19.6]]);
  // ---- 围着阵心的几道
  both.push([[5.7, -10.6], [8.4, -6.3], [8.4, 6.6], [7, 8.3], [5.9, 10.6]]);
  both.push([[8.4, -10.7], [11, -8.4], [11, -4.4], ...ARC(13.6, -4.4, 2.6, 180, 0, 8).slice(1), [16.2, -11.7], [12.4, -15.8], [1.9, -15.8]]);
  both.push([[13.6, -4.6], [13.6, -10.4], [11.1, -13.2], [1.9, -13.2]]);
  both.push([[5.9, 10.7], [8.2, 10.7], [11, 8.4], [11, 4.6], ...ARC(13.6, 4.6, 2.6, 180, 360, 8).slice(1), [16.2, 12.2], [12.4, 15.7], [1.9, 15.7]]);
  both.push([[13.6, 4.7], [13.6, 10.9], [11.1, 13.3], [1.9, 13.3]]);
  one.push([[13.6, -1.8], [13.6, 2]]);
  // ---- 两侧门里的圆场
  one.push([[-16.6, -14.5], [-18.8, -12], ...ARC(-17.4, 0.2, 3.9, 249, 170, 5)]);
  one.push([...ARC(-17.4, 0.2, 3.9, 148, 108, 3), [-18.7, 13.4]]);
  one.push([[-HW, -2.5], [-22.6, -2.5], [-21.4, -4.4], [-21.4, -15.9]]);
  one.push([[-HW, 3.2], [-20.7, 3.2]]);
  one.push([[-27.2, 19.1], [-24.8, 16.1], [-17.6, 16.1], [-15, 13.6]]);
  one.push([[-26.3, 13.9], [-26.3, 5.7], [-21, 5.7], [-21, 16.1]], [[-23.6, 7.9], [-23.6, 16.1]]);
  one.push([[-26.3, -13.4], [-26.3, -2.5]], [[-27.1, -16.9], [-23.9, -13.6], [-23.9, -4.9]]);
  one.push([[16.6, -14.5], [18.8, -12], [18.8, -4.9]]);
  one.push([[21.3, -15.6], [21.3, -6.4]], ARC(17.5, -0.3, 6.6, -47, 54, 8), [[21.4, 5], [21.4, 15]]);
  one.push([[23.8, -16.4], [23.8, -7]], [[24, 5.1], [24, 15]]);
  one.push([[26.6, -19], [26.6, -3.4]], [[26.6, 0.7], [26.6, 20.9]]);
  one.push([[27.2, 19.1], [24.8, 16.1], [19.2, 16.1]]);
  // ---- 北面花架一圈，连着那道通长的墙
  both.push([[2.9, -21.2], [18.1, -21.2], [18.1, -24.4], [19.5, -26.5], [23.4, -26.9], [26.3, -24.4], [26.1, -20.9], [24.4, -18.9], [19.9, -19.1], [16.6, -14.6], [13.4, -18.5], [0, -18.5]]);
  both.push([[6.1, -23.8], [16.4, -23.8]]);
  both.push([[17.5, -26.3], [3.87, -26.3], ...ARC(0, -26.8, 3.9, 7.5, 90, 6).slice(1)]); // 院子南头的凹弧
  // ---- 北半：一道道东西向的长墙，夹着正中的院子
  both.push([[11.5, -36.7], [11.5, -49.6]]);
  one.push([[-27, -28.9], [-5, -28.9]], [[-26.9, -31.5], [-7.6, -31.5]], [[-26.2, -34], [-9, -34]], [[-24.4, -36.7], [-11.5, -36.7]]);
  one.push([[-27, -33.5], [-27, -39.2], [-13.6, -39.2]], [[-24.4, -41.6], [-11.5, -41.6]], [[-26.4, -44.1], [-11.5, -44.1]], [[-26.4, -46.7], [-13.6, -46.7]], [[-24.4, -49.6], [-11.5, -49.6]], [[-26.4, -52.2], [-10, -52.2]], [[-26.9, -40.9], [-26.9, -49]]);
  one.push([[4.4, -28.9], [11.5, -28.9]], [[13.4, -28.9], [HW, -28.9]], [[8.4, -31.6], [26.4, -31.6]], [[10.4, -34.1], [26.4, -34.1]], [[11.5, -36.7], [26.4, -36.7]]);
  one.push([[13.2, -39.4], [HW, -39.4]], [[11.5, -42], [26.4, -42]], [[13.4, -44.5], [HW, -44.5]], [[11.5, -47], [25.7, -47], [25.7, -52.2], [22.9, -52.2]], [[11.5, -49.6], [23.4, -49.6]], [[10, -52.2], [17, -52.2]]);
  return [...both, ...both.map((r) => r.map(([x, z]) => [-x, z])), ...one];
}

export const ARBORS = [[-22.6, 23.2], [22.6, 23.2], [-22.3, -22.6], [22.3, -22.6]];

export function buildMaze(pieces, out, { G, need, mk, potted, gUrn, gCrest, gLat, floorTint }) {
  const M = L.maze;
  const ZS = M.south;
  const ZN = -M.north;
  const WATER = L.pool.water;
  const regionOfZ = (z) => (z > 13 ? 'mazeS' : z > -19 ? 'mazeC' : 'mazeN');
  const root = new Builder(pieces, { mat: 'stone', group: 'maze', seed: 1989, region: 'mazeC', fate: 'survive', dirt: 0.08 });
  root.at({ x: M.x, z: M.z }, (b) => {
    // ====================== 阵墙 ======================
    // 青砖墙身，上一道卷草、下一道斜万字（【铜版画】），石压顶（今天重建的墙高约 1.2 米）
    const T = 0.42;
    const WH = 1.1;
    const brick = new THREE.Color(0.2, 0.215, 0.24);
    const carve = new THREE.Color(0.27, 0.285, 0.31);
    const capTint = new THREE.Color(0.94, 0.94, 0.94);
    // 上下两道合成一块面皮；长墙用两幅连着的一块，少画几次
    const band = (len, u) => () => mergeR([panel(len, 0.3, len / 2, 0.15 + 0.72, 0, 'frieze', { uRepeat: u }), panel(len, 0.44, len / 2, 0.22 + 0.18, 0, 'fret', { uRepeat: u })]);
    const gBand2 = G('maze-band-2', band(4.8, 2.0002));
    const gBand = G('maze-band', band(2.4, 1.0001));
    const gBandS = G('maze-band-s', band(0.6, 0.25));
    const walls = mazeWalls(ZS, ZN);
    const flat = []; // 切成小段以后的墙，种小树时避让用
    for (const run of walls) {
      for (let i = 0; i < run.length - 1; i++) {
        const [ax, az] = run[i];
        const [cx, cz] = run[i + 1];
        const len = Math.hypot(cx - ax, cz - az);
        if (len < 0.05) continue;
        const ux = (cx - ax) / len;
        const uz = (cz - az) / len;
        // 折角处两头各伸出一点，正好把外角填满
        const ext = (p, q) => {
          if (!p || !q) return 0;
          const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
          const dot = Math.max(-0.5, Math.min(1, (ux * (q[0] - p[0]) + uz * (q[1] - p[1])) / l));
          return (T / 2) * Math.sqrt((1 - dot) / (1 + dot));
        };
        const e0 = ext(run[i - 1], run[i]);
        const e1 = ext(run[i + 1], run[i + 2]);
        const parts = Math.max(1, Math.ceil(len / 12));
        const bl = len / parts;
        for (let k = 0; k < parts; k++) {
          const s0 = k * bl - (k === 0 ? e0 : 0);
          const s1 = (k + 1) * bl + (k === parts - 1 ? e1 : 0);
          const sm = (s0 + s1) / 2;
          const bx = ax + ux * sm;
          const bz = az + uz * sm;
          const sl = s1 - s0;
          flat.push([ax + ux * s0, az + uz * s0, ax + ux * s1, az + uz * s1]);
          b.at({ x: bx, z: bz, ry: yawOf(ux, uz), region: regionOfZ(bz) }, (bb) => {
            bb.box(sl, WH, T, { tint: brick, plain: true });
            bb.box(sl + 0.02, 0.1, T + 0.1, { mat: 'stone', plain: true });
            bb.box(sl + 0.08, 0.13, T + 0.16, { y: WH, mat: 'marble', tint: capTint, group: 'maze-top', plain: true });
            const unit = bl >= 1.9 ? 2.4 : 0.6;
            const n = Math.max(1, Math.round(bl / unit));
            const sx = bl / n / unit;
            const x0 = k * bl - sm;
            for (let j = 0; j < n; ) {
              const two = unit === 2.4 && j + 1 < n;
              for (const sd of [1, -1]) {
                bb.add(two ? gBand2 : unit === 2.4 ? gBand : gBandS, { x: sd > 0 ? x0 + j * unit * sx : x0 + bl - j * unit * sx, z: sd * (T / 2 + 0.006), ry: sd > 0 ? 0 : Math.PI, sx, mat: 'marbleRelief', tint: carve, noShadow: true });
              }
              j += two ? 2 : 1;
            }
          });
        }
      }
    }
    // 阵里的地面：今天也是墁着砖的
    for (const [z0, z1, reg] of [[13, ZS + 1.2, 'mazeS'], [-19, 13, 'mazeC'], [ZN - 1.2, -19, 'mazeN']]) {
      b.box(2 * HW + 2.4, 0.06, z1 - z0, { z: (z0 + z1) / 2, y: -0.02, mat: 'paving', tint: new THREE.Color(1.02, 0.98, 0.9), noShadow: true, region: reg, dirt: 0.15 });
    }

    // ====================== 修剪成三层的小树（【铜版画】阵里沿着墙一棵一棵）======================
    const gTier = G('maze-tier', () => {
      const parts = [];
      const trunk = new THREE.CylinderGeometry(0.03, 0.045, 1.9, 5, 1, true);
      trunk.translate(0, 0.95, 0);
      parts.push(trunk);
      for (const [r, h, y, n, m] of [[0.5, 0.2, 0.86, 9, 5], [0.39, 0.17, 1.43, 8, 5], [0.27, 0.15, 1.93, 7, 4]]) {
        const s = new THREE.SphereGeometry(1, n, m);
        const p = s.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i);
          const z = p.getZ(i);
          const k = 1 + 0.1 * Math.sin(x * 7 + y * 5) * Math.sin(z * 8 + 1.3) + 0.05 * Math.sin(x * 17 + z * 13);
          p.setXYZ(i, x * r * k, y + p.getY(i) * h * k, z * r * k);
        }
        s.deleteAttribute('uv');
        s.computeVertexNormals();
        parts.push(s);
      }
      for (const g of parts) if (g.attributes.uv) g.deleteAttribute('uv');
      return merge(parts);
    });
    const dist = (x, z, [ax, az, cx, cz]) => {
      const dx = cx - ax;
      const dz = cz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - ax - dx * t, z - az - dz * t);
    };
    const spots = [];
    for (const [ax, az, cx, cz] of flat) {
      if (Math.abs(az - cz) > 0.1 || Math.abs(cx - ax) < 5) continue; // 只沿东西向的长墙
      const n = Math.max(1, Math.round(Math.abs(cx - ax) / 6.2));
      for (let k = 0; k < n; k++) {
        const x = ax + ((k + 0.5) * (cx - ax)) / n;
        const z = az - 0.84;
        if (z < ZN + 0.4) continue;
        if (Math.hypot(x, z) < 7.5 || (Math.abs(x) < 10.8 && z < -29.5) || ARBORS.some(([px, pz]) => Math.hypot(x - px, z - pz) < 4.4)) continue;
        if (flat.some((w) => dist(x, z, w) < 0.72)) continue;
        spots.push([x, z]);
      }
    }
    spots.forEach(([x, z], i) => b.add(gTier, { x, z, s: 1.22 + 0.12 * Math.sin(i * 7.7), ry: i * 1.9, mat: 'hedge', group: 'garden', fate: 'rise', region: regionOfZ(z) }));

    // ====================== 阵心：圆台上的八角亭 ======================
    const PH = 1.5;
    const RD = 3.9;
    const RS = 5.25; // 台阶外沿
    b.add(G('maze-drum', () => lathe([[0, 0], [RD + 0.16, 0], [RD + 0.16, 0.14], [RD + 0.04, 0.22], [RD, 0.3], [RD, PH - 0.24], [RD + 0.1, PH - 0.16], [RD + 0.14, PH - 0.02], [RD + 0.08, PH], [0, PH]], 40)), { mat: 'marble' });
    const gDrumPanel = G('maze-drum-panel', () => carvedCartouche(0.84));
    for (let k = 0; k < 22; k++) {
      const a = ((k + 0.5) / 22) * Math.PI * 2;
      if (Math.cos(a) < 0.5 && Math.cos(a) > -0.1) continue; // 被台阶挡住的两侧
      b.add(gDrumPanel, { x: Math.sin(a) * (RD - 0.075), y: 0.31, z: Math.cos(a) * (RD - 0.075), ry: a, mat: 'marbleRelief' });
    }
    // 左右两道弧形台阶：从南面正前方分开，贴着圆台绕上去，到正东、正西登台（【铜版画】；影像上今天的亭子两侧也各有一弯白石）
    const TH0 = 0.5;
    const TH1 = Math.PI / 2 - 0.12;
    const NST = 10;
    const stepY = (th) => (PH * Math.max(0, Math.min(1, (th - TH0) / (TH1 - TH0))));
    for (const s of [1, -1]) {
      for (let k = 0; k < NST; k++) {
        const w = (TH1 - TH0) / NST;
        const a = s * (TH0 + (k + 0.5) * w);
        const rm = (RD + RS) / 2 - 0.02;
        b.box(RS * w + 0.05, (PH * (k + 1)) / NST, RS - RD - 0.02, { x: Math.sin(a) * rm, z: Math.cos(a) * rm, ry: a, mat: 'marble', plain: true });
      }
      b.box(1.3, PH, RS - RD, { x: (s * (RD + RS)) / 2, z: 0.02, ry: s * (Math.PI / 2), mat: 'marble', plain: true });
      const turn = { ry: (-s * Math.PI) / 2, mat: 'marble', group: 'maze-top' };
      const on = (th) => th >= TH0 - 0.03;
      const m = { mirror: s < 0 };
      b.add(G(`maze-stair-string${s}`, () => arcWall(RS + 0.02, 0.24, 30, (th) => (on(th) ? stepY(th) + 0.24 : 0.02), m)), turn);
      b.add(G(`maze-stair-rail${s}`, () => arcWall(RS + 0.02, 0.26, 30, (th) => (on(th) ? stepY(th) + 1.0 : 0.02), { ...m, y0: (th) => (on(th) ? stepY(th) + 0.88 : 0) })), turn);
      const gBal = G('maze-bal', () => lathe([[0, 0], [0.075, 0], [0.045, 0.08], [0.085, 0.24], [0.035, 0.46], [0.07, 0.56], [0.07, 0.64], [0, 0.64]], 6));
      for (let k = 0; k <= 16; k++) {
        const th = TH0 + ((Math.PI / 2 - TH0) * k) / 16;
        b.add(gBal, { x: s * Math.sin(th) * (RS + 0.02), y: stepY(th) + 0.24, z: Math.cos(th) * (RS + 0.02), mat: 'marble', group: 'maze-top' });
      }
      for (const [th, y] of [[TH0 - 0.05, 0], [Math.PI / 2 + 0.04, 0]]) {
        const x = s * Math.sin(th) * (RS + 0.02);
        const z = Math.cos(th) * (RS + 0.02);
        const h = th < 1 ? 1.25 : PH + 1.2;
        b.box(0.36, h, 0.36, { x, y, z, ry: s * th, mat: 'marble' });
        b.add(G('maze-ball', () => new THREE.SphereGeometry(0.19, 12, 8).deleteAttribute('uv').translate(0, 0.17, 0)), { x, y: h, z, mat: 'marble', group: 'maze-top' });
      }
    }
    // 亭身：八面都是券洞，角上各一根细柱
    const AP = 2.72;
    const CH = 2.95;
    const RC = AP / Math.cos(Math.PI / 8);
    const side = 2 * RC * Math.sin(Math.PI / 8);
    const gFace = G('maze-pav-face', () => {
      const w = side / 2 + 0.03;
      const r = 0.66;
      const sy = 1.72;
      const hole = [[-r, 0.32], [-r, sy]];
      for (let i = 11; i >= 1; i--) hole.push([Math.cos((i / 12) * Math.PI) * r, sy + Math.sin((i / 12) * Math.PI) * r]);
      hole.push([r, sy], [r, 0.32]);
      const g = extrudeOutline([[-w, 0], [w, 0], [w, CH], [-w, CH]], 0.3, { holes: [hole] });
      const key = new THREE.BoxGeometry(0.3, 0.42, 0.44).translate(0, sy + r + 0.12, 0).toNonIndexed().deleteAttribute('uv');
      const imp = [-1, 1].map((s) => new THREE.BoxGeometry(0.2, 0.12, 0.42).translate(s * (r + 0.1), sy, 0).toNonIndexed().deleteAttribute('uv'));
      return merge([g, key, ...imp]);
    });
    const gPavCol = G('maze-pav-col', () => lathe([[0, 0], [0.21, 0], [0.21, 0.26], [0.15, 0.32], [0.16, 0.4], [0.12, 0.46], [0.105, 2.5], [0.14, 2.54], [0.13, 2.6], [0.2, 2.78], [0.23, 2.95], [0, 2.95]], 10));
    const corner = ringOf(RC + 0.12, 8, Math.PI / 8);
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      b.add(gFace, { x: Math.sin(a) * AP, y: PH, z: Math.cos(a) * AP, ry: a, mat: 'marble', group: 'maze-top' });
      b.add(gPavCol, { x: corner[j][0], y: PH, z: corner[j][1], mat: 'marble', group: 'maze-top' });
      b.box(side + 0.3, 0.42, 0.52, { x: Math.sin(a) * (AP + 0.04), y: PH + CH, z: Math.cos(a) * (AP + 0.04), ry: a, mat: 'marble', group: 'maze-top' });
      b.add(G('maze-fret-s', () => panel(0.6, 0.44, 0.3, 0.22, 0, 'fret', { uRepeat: 0.25 })), { x: Math.sin(a) * (AP + 0.31) - Math.cos(a) * side * 0.46, y: PH + CH + 0.06, z: Math.cos(a) * (AP + 0.31) + Math.sin(a) * side * 0.46, ry: a, sx: (side * 0.92) / 0.6, mat: 'marbleRelief', group: 'maze-top', noShadow: true });
    }
    // 翘角的八角檐、起棱的瓦圆顶。今天那座是石头的，盛时按琉璃瓦（颜色推定）
    const EY = PH + CH + 0.42;
    const eave = () => polyRoof({ n: 8, r: 4.15, topR: 2.75, rise: 0.62, tile: 0.26, curl: 0.5 });
    const dome = () => polyRoof({ n: 8, r: 2.85, topR: 0.5, rise: 2.0, tile: 0.24, sag: -0.32, curl: 0 });
    const roofParts = [
      ['maze-eave-soffit', () => eave().soffit, EY + 0.1, 'marble', 'marble'],
      ['maze-eave-tiles', () => eave().tiles, EY, 'tileGreyRoof', 'glazeGreen'],
      ['maze-eave-hips', () => eave().hips, EY, 'marble', 'glazeYellow'],
      ['maze-dome-tiles', () => dome().tiles, EY + 0.72, 'tileGreyRoof', 'glazeGreen'],
      ['maze-dome-hips', () => dome().hips, EY + 0.72, 'marble', 'glazeYellow'],
    ];
    for (const [key, f, y, today, then] of roofParts) {
      if (today === then) b.add(G(key, f), { y, mat: today, group: 'maze-top' });
      else {
        b.add(G(key, f), { y, mat: today, group: 'maze-now', fate: 'rubble' });
        b.add(G(key, f), { y, mat: then, group: 'maze-top', fate: 'rise', order: 0.85 });
      }
    }
    b.add(G('maze-dome-ring', () => new THREE.CylinderGeometry(2.86, 2.95, 0.34, 8, 1).rotateY(Math.PI / 8).deleteAttribute('uv')), { y: EY + 0.62, mat: 'marble', group: 'maze-top' });
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2;
      b.add(gCrest, { x: Math.sin(a) * 2.72, y: EY + 0.78, z: Math.cos(a) * 2.72, ry: a, s: 0.42, mat: 'marble', group: 'maze-top' });
    }
    b.add(G('maze-lantern', () => {
      const parts = [
        lathe([[0, 0], [0.62, 0], [0.66, 0.1], [0.56, 0.2], [0, 0.2]], 16),
        lathe([[0, 0.72], [0.52, 0.72], [0.62, 0.84], [0.46, 0.96], [0.3, 1.04], [0.17, 1.22], [0.1, 1.4], [0, 1.4]], 16),
        lathe([[0, 0.2], [0.26, 0.2], [0.26, 0.72], [0, 0.72]], 8),
      ];
      for (let i = 0; i < 8; i++) {
        const c = new THREE.CylinderGeometry(0.055, 0.065, 0.54, 6).deleteAttribute('uv').toNonIndexed();
        c.translate(Math.cos((i / 8) * Math.PI * 2) * 0.44, 0.46, Math.sin((i / 8) * Math.PI * 2) * 0.44);
        parts.push(c);
      }
      return merge(parts);
    }), { y: EY + 2.68, mat: 'marble', group: 'maze-top' });
    const gBall = G('maze-finial', () => lathe([[0, 0], [0.09, 0], [0.07, 0.1], [0.16, 0.16], [0.25, 0.3], [0.27, 0.42], [0.22, 0.56], [0.1, 0.66], [0, 0.68]], 14));
    b.add(gBall, { y: EY + 4.06, mat: 'marble', group: 'maze-now', fate: 'rubble' });
    b.add(gBall, { y: EY + 4.06, mat: 'gold', group: 'maze-top', fate: 'pop', order: 1 });

    // ====================== 四角的圆花架 ======================
    // 【铜版画】一圈细木柱撑着藤萝盖的顶（藤萝在 vegetation.js 里种）；【遗址】今天是几级八角石台，当中长着树
    for (const [ax, az] of ARBORS) {
      b.at({ x: ax, z: az, region: regionOfZ(az) }, (bb) => {
        for (const [r, h] of [[3.15, 0.14], [2.7, 0.28]]) bb.add(G(`maze-arbor-step-${r}`, () => new THREE.CylinderGeometry(r, r + 0.04, h, 8).rotateY(Math.PI / 8).translate(0, h / 2, 0).deleteAttribute('uv')), { mat: 'stone', dirt: 0.5 });
        bb.at({ fate: 'rise', group: 'garden', mat: 'wood', plain: true }, (w) => {
          for (let k = 0; k < 14; k++) {
            const a = (k / 14) * Math.PI * 2;
            w.box(0.09, 2.5, 0.09, { x: Math.cos(a) * 2.9, z: Math.sin(a) * 2.9, ry: -a });
            const c = ((k + 0.5) / 14) * Math.PI * 2;
            w.box(0.09, 0.09, 1.34, { x: Math.cos(c) * 2.86, y: 2.42, z: Math.sin(c) * 2.86, ry: -c });
            if (k < 7) w.box(5.9, 0.07, 0.07, { y: 2.5, ry: a });
          }
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            w.box(0.12, 2.6, 0.12, { x: Math.cos(a) * 1.2, z: Math.sin(a) * 1.2 });
          }
        });
      });
    }

    // ====================== 北头的厅（【铜版画】瓦顶，当中一座巴洛克山花；今天无存，只剩一片树）======================
    b.at({ z: ZN + 3.4, region: 'mazeN', fate: 'rise', mat: 'marble', group: 'maze-top' }, (h) => {
      const W = 7.8; // 半宽
      const D = 3.1; // 半进深
      const B = 0.9;
      const H = 3.9;
      h.box(2 * W + 0.8, B, 2 * D + 0.6, { mat: 'stone' });
      h.box(2 * W, H, 2 * D, { y: B, mat: 'plaster', plain: true });
      for (const x of [-W + 0.3, -4.7, -2.3, 2.3, 4.7, W - 0.3]) h.box(0.5, H, 0.3, { x, y: B, z: D + 0.06 });
      h.box(2 * W + 0.3, 0.42, 2 * D + 0.4, { y: B + H });
      const door = mk(1.9, 3.1, true);
      h.add(door.sur, { y: B, z: D });
      for (const x of [-1, 1]) h.add(gLat, { x: x * 0.45, y: B, z: D + 0.12, sx: 0.88, sy: 2.2, mat: 'wood' });
      h.box(1.8, 3.0, 0.06, { y: B, z: D + 0.03, mat: 'wood', plain: true });
      // 两旁的椭圆窗
      const gOval = G('maze-hall-oval', () => {
        const o = [];
        const q = [];
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          o.push([Math.cos(a) * 0.72, Math.sin(a) * 0.98]);
          q.push([Math.cos(-a) * 0.5, Math.sin(-a) * 0.74]);
        }
        return extrudeOutline(o, 0.2, { bevel: 0.03, holes: [q] });
      });
      const gPane = G('maze-hall-pane', () => new THREE.CylinderGeometry(0.55, 0.55, 0.05, 20).rotateX(Math.PI / 2).scale(1, 1.42, 1).deleteAttribute('uv'));
      for (const x of [-5.95, -3.5, 3.5, 5.95]) {
        h.add(gOval, { x, y: B + 2.2, z: D + 0.1 });
        h.add(gPane, { x, y: B + 2.2, z: D + 0.02, mat: 'glass' });
      }
      const spec = { w: 2 * W + 1.6, d: 2 * D + 1.6, topW: 2 * W - 1.2, topD: 0, rise: 2.3, tile: 0.34, rows: 8, seed: 57 };
      let made = null;
      const get = () => (made ||= tiledRoof(spec));
      const ry = B + H + 0.42;
      h.add(G('maze-hall-soffit', () => get().soffit), { y: ry, mat: 'soffit' });
      h.add(G('maze-hall-tiles', () => get().tiles), { y: ry, mat: 'tileGreen', order: 0.8 });
      h.add(G('maze-hall-hips', () => get().hips), { y: ry, mat: 'glazeYellow', order: 0.9 });
      h.add(G('maze-hall-ridge', () => get().ridge), { y: ry, mat: 'glazeYellow', order: 1 });
      // 当中的山花：两肩卷涡，顶上断开
      h.add(G('maze-hall-gable', () => {
        const r = [[2.7, 0], [2.7, 0.35], [2.2, 0.5], [2.0, 0.95], [1.65, 1.35], [1.6, 1.85], [1.25, 2.3], [0.7, 2.55], [0, 2.62]];
        return extrudeOutline([...r, ...r.slice(0, -1).reverse().map(([x, y]) => [-x, y])], 0.5, { bevel: 0.05 });
      }), { y: ry - 0.05, z: D + 0.35 });
      h.add(G('maze-hall-medal', () => carvedCartouche(1.3)), { y: ry + 0.35, z: D + 0.6, mat: 'marbleRelief' });
      h.add(gCrest, { y: ry + 2.45, z: D + 0.35, s: 0.55, fate: 'pop' });
      // 厅前的石台、栏杆、当中的台阶
      h.box(2 * W, B - 0.06, 3.4, { z: D + 2.0, mat: 'paving' });
      const tz = D + 3.5;
      for (const s of [-1, 1]) balustrade(h, [[s * 1.9, tz], [s * (W - 0.2), tz], [s * (W - 0.2), D + 0.5]], { y: B - 0.06, h: 0.95, bay: 1.9, lod: true });
      for (let k = 0; k < 5; k++) h.box(3.4, (B - 0.06) * (1 - (k + 1) / 6), 0.36, { z: D + 3.88 + k * 0.36, mat: 'stone' });
    });

    // ====================== 南口、两侧门 ======================
    const gCone = G('maze-pinecone', () => {
      // 松果：一圈圈错开的鳞
      const parts = [new THREE.SphereGeometry(0.36, 12, 9).scale(1, 1.5, 1).translate(0, 0.62, 0).deleteAttribute('uv').toNonIndexed()];
      for (let j = 0; j < 7; j++) {
        const t = -0.75 + (j / 6) * 1.6;
        const r = 0.36 * Math.cos(t * 0.92);
        for (let i = 0; i < 9; i++) {
          const a = ((i + (j % 2) / 2) / 9) * Math.PI * 2;
          const c = new THREE.ConeGeometry(0.1, 0.17, 4).deleteAttribute('uv').toNonIndexed();
          c.rotateX(0.75);
          c.translate(0, 0, r);
          c.rotateY(a);
          c.translate(0, 0.62 + Math.sin(t * 0.92) * 0.54, 0);
          parts.push(c);
        }
      }
      parts.push(lathe([[0, 0], [0.3, 0], [0.32, 0.06], [0.16, 0.13], [0, 0.13]], 12));
      return merge(parts);
    });
    // 【铜版画】柱身是嵌板，柱头四面卷涡，顶上一颗大松果
    b.at({ region: 'mazeS', mat: 'marble', fate: 'rise', group: 'maze-top' }, (bb) => {
      for (const s of [-1, 1]) {
        bb.at({ x: s * 4.05, z: ZS + 0.1 }, (p) => {
          p.box(1.3, 0.42, 1.3, { mat: 'stone' });
          p.box(1.02, 2.7, 1.02, { y: 0.42 });
          for (let k = 0; k < 4; k++) p.box(0.62, 2.0, 0.06, { x: Math.sin((k * Math.PI) / 2) * 0.52, y: 0.76, z: Math.cos((k * Math.PI) / 2) * 0.52, ry: (k * Math.PI) / 2, mat: 'stone' });
          p.box(1.22, 0.16, 1.22, { y: 3.12 });
          p.box(0.98, 0.34, 0.98, { y: 3.28 });
          const gVol = G('maze-volute', () => new THREE.CylinderGeometry(0.17, 0.17, 0.3, 12).rotateX(Math.PI / 2).deleteAttribute('uv'));
          for (let k = 0; k < 4; k++) p.add(gVol, { x: Math.cos((k + 0.5) * (Math.PI / 2)) * 0.66, y: 3.46, z: Math.sin((k + 0.5) * (Math.PI / 2)) * 0.66, ry: -(k + 0.5) * (Math.PI / 2) + Math.PI / 2 });
          p.box(1.3, 0.14, 1.3, { y: 3.62 });
          p.add(gCone, { y: 3.76, s: 1.15, fate: 'pop' });
        });
      }
    });
    // 两侧门：一对石墩托着松果，中间铁花门（【铜版画】西边那座露出来了；【遗址】东边影像上今天也是一座白石的门）
    for (const [x, z0, z1] of [[-HW, -2.5, 3.2], [HW, -3.4, 0.7]]) {
      b.at({ x, mat: 'marble' }, (bb) => {
        for (const z of [z0, z1]) {
          bb.box(0.74, 1.95, 0.74, { z });
          bb.box(0.94, 0.16, 0.94, { z, y: 1.95 });
          bb.add(gCone, { z, y: 2.11, s: 0.78, group: 'maze-top' });
        }
        for (const [z, d] of [[z0, 1], [z1, -1]]) bb.add(gLat, { x: Math.sign(x) * -0.62, z: z + d * 0.42, ry: Math.PI * 0.06, sx: 1.2, sy: 1.9, mat: 'iron', fate: 'rise' });
      });
    }

    // ====================== 阵南的小河和花园门（【铜版画·花园门北面】门北是一座桥；河和墙的确切位置是我定的）======================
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
