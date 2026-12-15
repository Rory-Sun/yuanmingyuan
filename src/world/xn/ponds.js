import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { deerStatue } from '../../geo/statues.js';
import { N, grid } from './layout.js';
import { XN_PINES } from './layout.js';

/**
 * 北部补的几处小景（2026 年 12 月）：映水兰香的印月池、濯鳞沼，文源阁院里东北角的小池，阁前月台上的一对铜鹿。
 * 【文】《日下旧闻考》卷八十一：映水兰香「北為印月池，池北為知耕織，又北稍東為濯鱗沼」；
 *   文源阁院里东北角有小池、阁前一对铜鹿（转述，没有核对原文）。
 * 【推定】三个池子的位置、大小、方圆（文字只有先后方位）；铜鹿的姿态、大小（借用大水法"猎狗逐鹿"那尊铜鹿缩小）。
 *   三个池子今天都没有，"今天"那一面盖回平地。
 */
const YS = { x: -1496, z: 494 }; // 映水兰香
const W = N.wy;
// [原点, u0, v0, u1, v1]：映水兰香格子里的印月池、濯鳞沼，文源阁格子里的东北小池
const PONDS = [
  [YS, -6, -22, 8, -12],
  [YS, 6, -50, 18, -40],
  [W, 15, -21, 22.5, -13],
];
const corners = ([o, u0, v0, u1, v1]) => [grid(o.x, o.z, u0, v0), grid(o.x, o.z, u1, v0), grid(o.x, o.z, u1, v1), grid(o.x, o.z, u0, v1)];
for (const p of PONDS) N.waters.push({ poly: corners(p) });
// 让开池子：原来种在这几处的松挪一挪
for (let i = XN_PINES.length - 1; i >= 0; i--) {
  const [x, z] = XN_PINES[i];
  if (PONDS.some(([o, u0, v0, u1, v1]) => {
    const dx = x - o.x;
    const dz = z - o.z;
    const s = Math.sin(N.tilt);
    const c = Math.cos(N.tilt);
    const u = dx * c - dz * s;
    const v = dx * s + dz * c;
    return u > u0 - 3 && u < u1 + 3 && v > v0 - 3 && v < v1 + 3;
  })) XN_PINES.splice(i, 1);
}

export const ponds = {
  name: 'ponds',
  build(pieces) {
    // 池岸一圈条石
    const b = new Builder(pieces, { mat: 'stone', group: 'xnpd', fate: 'rise', region: 'xnYs', seed: 8701 });
    pieces.phase('xnpd', 0.3, 0.6);
    for (const [o, u0, v0, u1, v1] of PONDS) {
      b.at({ x: o.x, z: o.z, ry: N.tilt }, (c) => {
        const k = { y: -0.35, plain: true };
        c.box(u1 - u0 + 1.2, 0.5, 0.6, { x: (u0 + u1) / 2, z: v0 - 0.3, ...k });
        c.box(u1 - u0 + 1.2, 0.5, 0.6, { x: (u0 + u1) / 2, z: v1 + 0.3, ...k });
        c.box(0.6, 0.5, v1 - v0, { x: u0 - 0.3, z: (v0 + v1) / 2, ...k });
        c.box(0.6, 0.5, v1 - v0, { x: u1 + 0.3, z: (v0 + v1) / 2, ...k });
      });
    }
    // 文源阁阁前月台上的一对铜鹿（月台在阁的格子里 v≈9.6，台面高 0.5 米；鼎在 u=±7 外侧）
    const deer = pieces.geo('xn-deer', () => deerStatue());
    const bd = new Builder(pieces, { mat: 'bronze', group: 'xnwy', fate: 'rise', region: 'xnWy', seed: 8702 });
    bd.at({ x: W.x, z: W.z, ry: N.tilt }, (c) => {
      for (const s of [-1, 1]) {
        c.box(1.6, 0.45, 0.9, { x: 0.8 + s * 3.6, y: 0.5, z: 9.8, mat: 'marble', plain: true });
        c.add(deer, { x: 0.8 + s * 3.6, y: 0.95, z: 9.8, sx: 0.55, sy: 0.55, sz: 0.55, ry: s > 0 ? Math.PI : 0, mat: 'bronze' });
      }
    });
  },
  // 三个池子今天都没有：盖一层和四周一样的地面，复原时沉下去
  attach(group, ground) {
    this.fills = PONDS.map(([o, u0, v0, u1, v1]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0 + 3, v1 - v0 + 3).rotateX(-Math.PI / 2), ground.fillMaterial());
      const [x, z] = grid(o.x, o.z, (u0 + u1) / 2, (v0 + v1) / 2);
      m.position.set(x, 0.03, z);
      m.rotation.y = N.tilt;
      m.receiveShadow = true;
      group.add(m);
      return m;
    });
  },
  setProgress(p) {
    if (!this.fills) return;
    const k = Math.min(1, Math.max(0, (p - 0.12) / 0.16));
    for (const f of this.fills) {
      f.position.y = 0.03 - k * k * (3 - 2 * k) * 2.6;
      f.visible = k < 1;
    }
  },
};
