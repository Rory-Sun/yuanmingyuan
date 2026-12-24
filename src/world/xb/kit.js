import { Builder } from '../pieces.js';
import { hall, yardWall, corridor } from '../jz/hall.js';
import { twoStorey, polyPavilion } from '../jz/compound.js';
import { TYPES, FACE } from '../jz/jiuzhou.js';
import { X } from './layout.js';

/**
 * 一组院落，按一张表搭 —— 同 jz/compound.js 的 buildCompound，只是坐标是这一组自己的格子
 * （原点 origin，u 朝东、v 朝南，整组按 X.tilt 偏过去），不是世界坐标。
 *
 *   houses [类型, u, v, 朝向, 棂心, { 另给的参数；two: true = 两层楼 }]
 *   walls  [[u0, v0, u1, v1], ...]   院墙（wall 给墙的做法，缺省白粉墙）
 *   lang   [[u0, v0, u1, v1], ...]   游廊
 *   paint  额枋彩画：缺省苏式（园居）；寺庙给 'xuan'（旋子）
 *   pavs   [[u, v, { polyPavilion 的参数 }], ...]
 *   found  [[u0, v0, u1, v1], ...]   今天露在地面上的台基（卫星影像上量的外廓），做成一块块矮石台
 *   extra(c, b)  另外要搭的东西，c 是这一组的坐标系
 *   tiles { roofMat, ridgeMat }  这一组所有屋面换一种瓦（月地云居的灰瓦绿剪边）
 *   foundLean  台基在遗址里歪多少（缺省随机歪一点；台面上还要填土的给一个极小的数，免得翘角）
 *   tilt  这一组偏多少（缺省是西部的格网方向；北部景区另给）
 *   houses 的另给参数里 mats { 原材质: 换成的材质 }：这一座换一套材质（山高水长楼的素木）
 */
/** fn 里搭的东西，材质照 map 换一遍（Builder.add 是所有构件的出口） */
export function withMats(b, map, fn) {
  if (!map) return fn();
  const add = b.add;
  b.add = function (ref, o = {}) {
    return add.call(this, ref, o.mat && map[o.mat] ? { ...o, mat: map[o.mat] } : o);
  };
  try {
    fn();
  } finally {
    delete b.add;
  }
}

export function yard(pieces, { name, seed, origin, region, houses = [], walls = [], lang = [], pavs = [], found = [], wall = {}, phase = [0.24, 0.62], extra = null, paint = 'su', tiles = null, tilt = X.tilt, foundLean }) {
  pieces.phase(name, phase[0], phase[1]);
  pieces.phase(name + '-roof', phase[0] + 0.28, Math.min(0.9, phase[1] + 0.2));
  pieces.phase(name + 'l', phase[0] + 0.1, phase[1] + 0.08);
  pieces.phase(name + 'l-roof', phase[0] + 0.34, Math.min(0.92, phase[1] + 0.24));
  pieces.phase(name + '-base', 0, 1);
  pieces.phase(name + '-now', 0.02, 0.18);
  const b = new Builder(pieces, { mat: 'stone', group: name, fate: 'rise', region, seed });
  b.at({ x: origin[0], z: origin[1], ry: tilt }, (c) => {
    for (const [t, u, v, f, lat = 0, more = {}] of houses) {
      const T = typeof t === 'string' ? TYPES[t] : t;
      const { two, mats, ...o } = more;
      if (two) {
        withMats(c, mats, () => twoStorey(c, pieces, u, v, { ry: FACE[f], group: name, paint, lattice: lat, bays: T.bays, deep: T.deep, colH: T.colH, ...(tiles ? { ...tiles, allMat: true } : {}), ...o }));
        continue;
      }
      withMats(c, mats, () => c.at({ x: u, z: v, ry: FACE[f] }, (q) => hall(q, pieces, {
        group: name, plinth: 0.45, out: 0.8, rows: 5, tile: 0.46, paint, lattice: lat,
        stairs: [{ side: 's', at: 0, w: 3.2 }, ...(T.porch === 'sn' || T.open ? [{ side: 'n', at: 0, w: 3.2 }] : [])],
        ...T, ...(tiles || {}), ...o,
      })));
    }
    for (const [u0, v0, u1, v1] of walls) yardWall(c, pieces, u0, v0, u1, v1, { group: name + 'l', h: 2.5, ...wall });
    for (const [u0, v0, u1, v1] of lang) corridor(c, pieces, u0, v0, u1, v1, { group: name + 'l' });
    for (const [u, v, o] of pavs) polyPavilion(c, pieces, u, v, { group: name, paint, ...(tiles ? { roofMat: tiles.roofMat } : {}), ...o });
    for (const [u0, v0, u1, v1] of found) c.box(u1 - u0, 0.8, v1 - v0, { x: (u0 + u1) / 2, y: -0.48, z: (v0 + v1) / 2, mat: 'stone', group: name + '-base', fate: 'survive', plain: true, ...(foundLean ? { lean: foundLean } : null) });
    if (extra) extra(c, b);
  });
  return b;
}

/** 一圈院墙：[u0, v0, u1, v1] 的四边，gaps = [[边 'n'|'s'|'e'|'w', 位置, 宽], ...] 留门口 */
export function ringWall(u0, v0, u1, v1, gaps = []) {
  const out = [];
  const side = (k, a0, a1, fixed, horiz) => {
    const cuts = gaps.filter(([s]) => s === k).map(([, p, w]) => [p - w / 2, p + w / 2]).sort((p, q) => p[0] - q[0]);
    let a = a0;
    for (const [c0, c1] of [...cuts, [a1, a1]]) {
      if (c0 - a > 0.3) out.push(horiz ? [a, fixed, c0, fixed] : [fixed, a, fixed, c0]);
      a = Math.max(a, c1);
    }
  };
  side('n', u0, u1, v0, true);
  side('s', u0, u1, v1, true);
  side('w', v0, v1, u0, false);
  side('e', v0, v1, u1, false);
  return out;
}

/** 一组的外廓（格子坐标）换成世界坐标的多边形：种树让开用 */
export function quad(at, u0, v0, u1, v1) {
  return [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
}
