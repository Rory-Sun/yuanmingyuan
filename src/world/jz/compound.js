import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { hall, yardWall, corridor, balustrade } from './hall.js';
import { TYPES, FACE, taihuStone } from './jiuzhou.js';

/**
 * 一组院落：按一张表搭（房子、院墙、游廊、假山），中轴两侧的勤政亲贤、长春仙馆都用它。
 * 坐标都是世界坐标。
 *
 *   houses [类型, x, z, 朝向, 棂心, { 另给的参数 }]   类型见 jiuzhou.js 的 TYPES，也可以直接给一份 hall() 参数
 *   walls  [[x0, z0, x1, z1], ...]   白粉墙
 *   lang   [[x0, z0, x1, z1], ...]   游廊
 *   rocks  [[x, z, 半径, 块数, 去留], ...]   去留缺省是 'rise'（今天不在）；今天还在的给 'survive'
 */
export function buildCompound(pieces, { name, seed, houses = [], walls = [], lang = [], rocks = [], phase = [0.24, 0.62], regionOf = null }) {
  const g = name;
  pieces.phase(g, phase[0], phase[1]);
  pieces.phase(g + '-roof', phase[0] + 0.28, Math.min(0.9, phase[1] + 0.2));
  pieces.phase(g + 'l', phase[0] + 0.1, phase[1] + 0.08);
  pieces.phase(g + 'l-roof', phase[0] + 0.34, Math.min(0.92, phase[1] + 0.24));
  const b = new Builder(pieces, { mat: 'stone', group: g, fate: 'rise', region: g, seed });
  const out = [];
  for (const [t, x, z, f, lat = 0, extra = {}] of houses) {
    const T = typeof t === 'string' ? TYPES[t] : t;
    // regionOf(x)：一大组拆成几个包围球（按路），镜头只看得到其中一路时，别的几路整批跳过
    b.at({ x, z, ry: FACE[f], region: regionOf ? regionOf(x) : g }, (c) => {
      const r = hall(c, pieces, {
        group: g, plinth: 0.45, out: 0.8, rows: 5, tile: 0.46, paint: 'su', lattice: lat,
        stairs: [{ side: 's', at: 0, w: 3.2 }, ...(T.porch === 'sn' || T.open ? [{ side: 'n', at: 0, w: 3.2 }] : [])],
        ...T,
        ...extra,
      });
      out.push({ x, z, f, ...r });
    });
  }
  const wo = { group: g + 'l', h: 2.5 };
  for (const [ax, az, bx, bz] of walls) yardWall(b, pieces, ax, az, bx, bz, wo);
  const lo = { group: g + 'l' };
  for (const [ax, az, bx, bz] of lang) corridor(b, pieces, ax, az, bx, bz, lo);
  if (rocks.length) {
    const stones = [0, 1, 2].map((k) => pieces.geo(`jz-taihu-${k}`, () => taihuStone(5 + k * 13)));
    const rr = b.rng;
    for (const [x, z, r, n, fate = 'rise'] of rocks) {
      for (let i = 0; i < n; i++) {
        const a = rr.range(0, Math.PI * 2);
        const d = Math.sqrt(rr.next()) * r;
        const px = x + Math.cos(a) * d;
        const pz = z + Math.sin(a) * d;
        const k = 1 - d / r;
        const sc = 0.7 + k * 1.3 + rr.range(0, 0.4);
        b.add(stones[i % 3], { x: px, y: pieces.groundY(px, pz) - 0.15, z: pz, sx: sc * rr.range(0.8, 1.3), sy: sc * rr.range(0.8, 1.5), sz: sc * rr.range(0.7, 1.1), ry: rr.range(0, 6.28), mat: 'stone', group: g + 'l', fate, tint: new THREE.Color(0.66, 0.68, 0.7) }); // 比九州清晏的湖石暗一些：画上是青灰色，太亮了在阳光下发白
      }
    }
  }
  return { b, halls: out };
}

/** 一座房子台基的范围加上门前一片铺地：[x0, z0, x1, z1]（铺地、种树都要躲开它） */
export function houseRect([t, x, z, f, , extra = {}], pad = 0.8, front = 3.2) {
  const T = { ...(typeof t === 'string' ? TYPES[t] : t), ...extra };
  const W = T.bays.reduce((a, c) => a + c, 0) + pad * 2;
  const D = T.deep.reduce((a, c) => a + c, 0) + pad * 2;
  const r = f === 's' || f === 'n' ? [x - W / 2, z - D / 2, x + W / 2, z + D / 2] : [x - D / 2, z - W / 2, x + D / 2, z + W / 2];
  if (f === 's') r[3] += front;
  if (f === 'n') r[1] -= front;
  if (f === 'e') r[2] += front;
  if (f === 'w') r[0] -= front;
  return r;
}

/**
 * 两层的楼阁（照九州清晏的清晖阁）：下层一圈腰檐，上层坐在平坐上、收进去一步，四周一圈栏杆。
 * bays / deep 是下层的；上层每间窄一点
 */
export function twoStorey(b, pieces, x, z, { group, bays, deep, lattice = 1, ry = 0, region }) {
  b.at({ x, z, ry, ...(region ? { region } : {}) }, (c) => {
    const lower = hall(c, pieces, {
      group, bays, deep, colH: 3.4, plinth: 0.6, roof: 'xieshan', porch: 'sn',
      doors: bays.map((_, i) => i).slice(1, -1), backDoors: [Math.floor(bays.length / 2)], over: 1.2, rise: 1.5, shou: 2.4, rows: 5, tile: 0.46, paint: 'su', lattice,
      stairs: [{ side: 's', at: 0, w: 4 }],
    });
    const up = bays.map((w, i) => (i === 0 || i === bays.length - 1 ? w - 0.2 : w));
    c.at({ y: lower.eaveY - 0.05 }, (u) => {
      const r = hall(u, pieces, {
        group, bays: up, deep: deep.map((d, i) => (i === 0 || i === deep.length - 1 ? d - 0.2 : d - 0.8)), colH: 3.1, plinth: 0.75, out: 0.35, roof: 'xieshan', porch: 'sn',
        doors: up.map((_, i) => i), backDoors: up.map((_, i) => i), over: 1.2, rows: 6, tile: 0.46, paint: 'su', lattice,
      });
      u.at({ y: r.y0 }, (q) => balustrade(q, r.W + 0.5, r.D + 0.5, { group, h: 0.95 }));
    });
  });
}
