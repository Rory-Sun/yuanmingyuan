import { Builder } from './pieces.js';
import { L } from './layout.js';
import { yawOf } from './parts.js';
import { northWall, eastWall, northEnd, NE_CORNER, NORTH_X1 } from './northwall.js';

/**
 * 西洋楼景区的围墙：红墙身、青灰瓦顶。
 * 西洋楼是长春园北端被墙围起来的一条狭长景区，墙外才是中式的山水园林。今天围墙无存。
 */
export function buildEnclosure(pieces) {
  const S = L.site;
  pieces.phase('wall', 0.48, 0.74);
  const b = new Builder(pieces, { mat: 'redwall', group: 'wall', fate: 'rise', seed: 55 });
  const run = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 10));
    const sl = len / n;
    b.at({ x: ax, z: az, ry: yawOf(bx - ax, bz - az) }, (bb) => {
      for (let k = 0; k < n; k++) {
        const x = (k + 0.5) * sl;
        const order = k / n; // 沿墙依次升起
        bb.box(sl + 0.01, 0.6, 0.74, { x, mat: 'stone', order });
        bb.box(sl + 0.01, 2.5, 0.6, { x, y: 0.6, order });
        bb.box(sl + 0.01, 0.16, 0.92, { x, y: 3.1, mat: 'tileGrey', order });
        bb.box(sl + 0.01, 0.2, 0.62, { x, y: 3.26, mat: 'tileGrey', order });
        bb.box(sl + 0.01, 0.16, 0.26, { x, y: 3.46, mat: 'tileGrey', order });
      }
    });
  };
  run(S.x0, S.z0, S.x1, S.z0);
  // 东墙：两座喷水塔那条线上的横路从这里出去，通线法山门（遗址上往东的土路就在这条线上；豁口多宽是我定的）
  run(S.x1, S.z0, S.x1, L.xf.z - 4.5);
  run(S.x1, L.xf.z + 4.5, S.x1, S.z1);
  run(S.x1, S.z1, S.x0, S.z1);
  // 两院之间不设墙（蓄水楼横跨在这条线上，见 layout.js 的说明）；东院比西院南北各宽出一截，只在这两处补上转折的短墙
  const C = L.court;
  run(S.x0, S.z1, S.x0, C.z1);
  run(S.x0, C.z0, S.x0, S.z0);
  // 西院：海晏堂的院墙
  const bw = new Builder(pieces, { mat: 'redwall', group: 'wall', fate: 'rise', seed: 56, region: 'west' });
  const keep = b;
  const runW = (ax, az, bx, bz, region = 'west') => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 10));
    const sl = len / n;
    bw.at({ x: ax, z: az, ry: yawOf(bx - ax, bz - az), region }, (bb) => {
      for (let k = 0; k < n; k++) {
        const x = (k + 0.5) * sl;
        const order = k / n;
        bb.box(sl + 0.01, 0.6, 0.74, { x, mat: 'stone', order });
        bb.box(sl + 0.01, 2.5, 0.6, { x, y: 0.6, order });
        bb.box(sl + 0.01, 0.16, 0.92, { x, y: 3.1, mat: 'tileGrey', order });
        bb.box(sl + 0.01, 0.2, 0.62, { x, y: 3.26, mat: 'tileGrey', order });
      }
    });
  };
  void keep;
  runW(C.x1, C.z0, C.x0, C.z0);
  // 西墙正中是养雀笼和它两边的笼舍（南北共四十多米），墙在那里断开
  runW(C.x0, C.z0, C.x0, L.yql.z - 22.5);
  runW(C.x0, L.yql.z + 22.5, C.x0, C.z1);
  runW(C.x0, C.z1, C.x1, C.z1);
  // 最西头一院（谐奇趣、黄花阵）：三面墙，东面借养雀笼那道墙往南北各接一段。各段归各自的一小片，站在院里才画
  const W2 = L.west2;
  const M = L.maze;
  const gz = M.z + M.south + 10; // 花园门所在的那道横墙
  const seg = (region, ax, az, bx, bz) => runW(ax, az, bx, bz, region);
  seg('w2-1', W2.x1, W2.z0, W2.x0, W2.z0);
  seg('w2-2', W2.x0, W2.z0, W2.x0, M.z - 12);
  seg('w2-3', W2.x0, M.z - 12, W2.x0, gz);
  seg('w2-4', W2.x0, gz, W2.x0, L.xqq.z);
  seg('w2-5', W2.x0, L.xqq.z, W2.x0, W2.z1);
  seg('w2-6', W2.x0, W2.z1, W2.x1, W2.z1);
  seg('w2-7', W2.x1, W2.z1, W2.x1, C.z1);
  seg('w2-8', W2.x1, C.z0, W2.x1, M.z - 12);
  seg('w2-9', W2.x1, M.z - 12, W2.x1, W2.z0);
  // 东段（线法山、方河、线法画）：南北两道长墙和最东头一道。位置是我定的；每五十米上下一段，各归各的一片
  const E = L.east;
  const NE = 8;
  for (let k = 0; k < NE; k++) {
    const xa = E.x0 + ((E.x1 - E.x0) * k) / NE;
    const xb = E.x0 + ((E.x1 - E.x0) * (k + 1)) / NE;
    seg('e-n' + k, xa, E.z0, xb, E.z0);
    seg('e-s' + k, xb, E.z1, xa, E.z1);
  }
  seg('e-e0', E.x1, E.z0, E.x1, L.xf.z);
  seg('e-e1', E.x1, L.xf.z, E.x1, E.z1);
  // 圆明园的园墙（northwall.js）：从谐奇趣、黄花阵这一院往西、往北望得见的两段 ——
  // 东墙（两园分界，在这一院西墙外三到十几米）和北墙的东头（x -331 往西，再折回来接上这一院的东北角）。和别的景区里搭的是同一道墙
  northWall(pieces, XY_WALLS.northX0, NORTH_X1 + 0.35, { group: 'xynw', region: 'xyNw', seed: 57, phase: [0.48, 0.74] });
  eastWall(pieces, NE_CORNER[1] - 0.35, XY_WALLS.eastZ1, { group: 'xyew', region: 'xyEw', seed: 58, phase: [0.48, 0.74], water: false });
  northEnd(pieces, { group: 'xyne', region: 'xyNe', seed: 59, phase: [0.48, 0.74] });
}
/** 西洋楼景区里搭的那两段圆明园园墙的范围（种树也照这个让开） */
export const XY_WALLS = { northX0: -1040, eastZ1: 260 }; // 北墙往西接到远处雾里，断头才看不出来
