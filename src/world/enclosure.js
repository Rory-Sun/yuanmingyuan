import { Builder } from './pieces.js';
import { L } from './layout.js';
import { yawOf } from './parts.js';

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
  run(S.x1, S.z0, S.x1, S.z1);
  run(S.x1, S.z1, S.x0, S.z1);
  // 西墙隔开两院，中间留一道门（门的位置是推测）：门垛加一根过梁
  const G = L.gate;
  run(S.x0, S.z1, S.x0, G.z1);
  run(S.x0, G.z0, S.x0, S.z0);
  for (const z of [G.z0, G.z1]) b.box(1.1, 4.3, 1.1, { x: S.x0, z, mat: 'stone', order: 0.5 });
  b.box(0.9, 0.5, G.z1 - G.z0 + 1.6, { x: S.x0, y: 4.3, z: (G.z0 + G.z1) / 2, mat: 'stone', order: 0.9 });
  b.box(1.3, 0.2, G.z1 - G.z0 + 2.2, { x: S.x0, y: 4.8, z: (G.z0 + G.z1) / 2, mat: 'tileGrey', order: 1 });
  // 西院：海晏堂的院墙
  const C = L.court;
  const bw = new Builder(pieces, { mat: 'redwall', group: 'wall', fate: 'rise', seed: 56, region: 'west' });
  const keep = b;
  const runW = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 10));
    const sl = len / n;
    bw.at({ x: ax, z: az, ry: yawOf(bx - ax, bz - az) }, (bb) => {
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
  runW(C.x0, C.z0, C.x0, C.z1);
  runW(C.x0, C.z1, C.x1, C.z1);
}
