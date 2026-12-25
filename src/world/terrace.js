import { Builder } from './pieces.js';
import { L } from './layout.js';
import { extrudeOutline } from '../geo/kit.js';
import { baseProfile, corniceProfile, rectPath } from '../geo/classical.js';
import { sweep } from '../geo/kit.js';
import { balustrade } from './parts.js';
import { urn } from '../geo/classical.js';

/**
 * 远瀛观高台：包砌条石的台基、台面铺地、一圈宝瓶栏杆，以及南面两角通向水法广场的大台阶。
 * 今天包砌的石料几乎被拆运一空，只剩夯土台和零星条石（由 ground.js 的土丘表现）。
 */
export function buildTerrace(pieces) {
  const T = L.terrace;
  const W = T.x1 - T.x0;
  const D = T.z1 - T.z0;
  const cx = (T.x0 + T.x1) / 2;
  const cz = (T.z0 + T.z1) / 2;
  const STAIR_W = 6;
  const STAIR_X = 23.2; // 台阶中线
  const STEPS = 22;
  const RISE = T.top / STEPS;
  const TREAD = 0.37;

  pieces.zone('terrace', {
    cx: 0, cz: -6, rx: 36, rz: 9,
    piles: [[-20, -1, 5, 1.3], [21, -0.5, 5, 1.4], [-30, -14, 4, 1], [30, -16, 4, 1.1]],
    avoid: (x, z) => Math.abs(x) < L.niche.baseHalfW + 0.5 && z > L.niche.baseZ0 - 0.5 && z < L.niche.baseZ1 + 0.5,
  });
  pieces.phase('terrace', 0.06, 0.34);
  pieces.phase('terrace-top', 0.26, 0.44);

  const b = new Builder(pieces, { mat: 'stone', group: 'terrace', zone: 'terrace', seed: 77, lostAs: 'pop' });
  const wallOpt = { course: 0.6, block: 1.55, fate: [0.07, 0.07] };

  // ---------- 台帮：四面条石 ----------
  b.wall(W, T.top, 0.9, { x: cx, z: T.z1 - 0.45, ...wallOpt });
  b.wall(W, T.top, 0.9, { x: cx, z: T.z0 + 0.45, ...wallOpt, fate: [0.03, 0.05] });
  for (const s of [-1, 1]) {
    b.at({ x: s > 0 ? T.x1 - 0.45 : T.x0 + 0.45, z: cz, ry: Math.PI / 2 }, (bb) => bb.wall(D - 1.8, T.top, 0.9, { ...wallOpt, fate: [0.05, 0.06] }));
  }
  // 台脚的圭角与台口的压面石：沿四周放样
  const ring = rectPath(W, D, cx, cz);
  b.add(pieces.geo('terrace-foot', () => sweep(baseProfile(0.62, 0.2), ring, { closed: true })), { fate: 'rise', order: 0.1 });
  b.add(pieces.geo('terrace-coping', () => sweep(corniceProfile(0.36, 0.2), ring, { closed: true })), { y: T.top - 0.36, fate: 'rise', order: 0.9 });

  // ---------- 台面铺地 ----------
  const nx = 18;
  const nz = 13;
  const sw = (W - 1.8) / nx;
  const sd = (D - 1.8) / nz;
  const Y = L.yyg;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const x = T.x0 + 0.9 + (i + 0.5) * sw;
      const z = T.z0 + 0.9 + (j + 0.5) * sd;
      // 殿座下面看不见，不铺
      const lx = x - Y.x;
      const lz = z - Y.z;
      const under = (Math.abs(lx) < 8.2 && Math.abs(lz) < 5.2) || (Math.abs(lx) > 9 && Math.abs(lx) < 18 && lz > 0 && lz < 9);
      if (under) continue;
      b.box(sw - 0.016, 0.24, sd - 0.016, { x, y: T.top - 0.244, z, mat: 'paving', group: 'terrace-top', fate: 'pop' });
    }
  }

  // ---------- 栏杆 ----------
  const e = 0.42; // 栏杆中线距台边
  const inner = STAIR_X - STAIR_W / 2 - 0.25;
  const railOpt = { y: T.top, bay: 2.35, group: 'terrace-top', fate: [0.0, 0.02] };
  balustrade(b, [[-inner, T.z1 - e], [inner, T.z1 - e]], railOpt); // 南面，两座台阶之间
  balustrade(b, [[T.x1 - e, T.z1 - e], [T.x1 - e, T.z0 + e], [T.x0 + e, T.z0 + e], [T.x0 + e, T.z1 - e]], railOpt);

  // ---------- 南面两角的大台阶 ----------
  const run = STEPS * TREAD;
  const gStringer = pieces.geo('stair-stringer', () => {
    // 垂带：随台阶坡度下行的实心栏板（侧面轮廓在 z-y 平面内）
    const pts = [[0, 0], [run + 0.9, 0], [run + 0.9, 0.95], [run + 0.3, 0.95], [0, T.top + 0.95]];
    const g = extrudeOutline(pts, 0.55, { bevel: 0.03 });
    g.rotateY(-Math.PI / 2); // 轮廓的 x → 世界 +z
    return g;
  });
  for (const s of [-1, 1]) {
    b.at({ x: s * STAIR_X, z: T.z1 }, (bb) => {
      for (let k = 0; k < STEPS; k++) {
        bb.box(STAIR_W - 0.56, RISE + 0.02, TREAD + 0.03, { y: T.top - (k + 1) * RISE - 0.02, z: (k + 0.5) * TREAD, mat: 'paving', fate: [0.08, 0.08] });
      }
      for (const side of [-1, 1]) {
        bb.add(gStringer, { x: side * (STAIR_W / 2 - 0.02), fate: 'rise', mat: 'stoneAshlar' }); // 九米长的垂带是一块块石头拼的，不会整条倒在地上
        // 台阶脚下的抱鼓墩与宝瓶
        bb.box(0.9, 1.35, 0.9, { x: side * (STAIR_W / 2 - 0.02), z: run + 1.3, fate: [0.1, 0.3], mat: 'stone' });
        bb.box(1.06, 0.14, 1.06, { x: side * (STAIR_W / 2 - 0.02), y: 1.35, z: run + 1.3, fate: 'pop', mat: 'marble' });
        bb.add(pieces.geo('urn-l', () => urn(1.05, 0.34)), { x: side * (STAIR_W / 2 - 0.02), y: 1.49, z: run + 1.3, fate: 'pop', mat: 'marble', group: 'terrace-top' });
      }
    });
  }
}
