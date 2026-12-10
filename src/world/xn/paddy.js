import { Builder } from '../pieces.js';
import { N, grid, XN_THEN } from './layout.js';

/**
 * 一片稻田：格子坐标 [u0, v0, u1, v1]（绕 origin 偏 N.tilt）里分成 nu × nv 块，块和块之间留一道田埂。
 * 盛时才有（"稻田彌望"、"鱗塍參差"）；每一块有多大、怎么分，没有记录 —— 示意。落在水里的那几块不做。
 */
export function paddies(pieces, ground, origin, [u0, v0, u1, v1], { nu, nv, group, region, seed = 1 }) {
  const b = new Builder(pieces, { mat: 'paddy', group, fate: 'rise', region, seed });
  const at = (u, v) => grid(origin[0], origin[1], u, v);
  XN_THEN.push([at(u0 - 2, v0 - 2), at(u1 + 2, v0 - 2), at(u1 + 2, v1 + 2), at(u0 - 2, v1 + 2)]);
  const du = (u1 - u0) / nu;
  const dv = (v1 - v0) / nv;
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const [x, z] = at(u0 + (i + 0.5) * du, v0 + (j + 0.5) * dv);
      const corners = [[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]].map(([a, c]) => at(u0 + (i + 0.5 + a) * du, v0 + (j + 0.5 + c) * dv));
      if (corners.some(([cx, cz]) => ground.landAt(cx, cz) < 0.98)) continue;
      const y = Math.min(...corners.map(([cx, cz]) => ground.groundY(cx, cz)), ground.groundY(x, z));
      b.at({ x, y, z, ry: N.tilt }, (c) => {
        // 田埂（土），里面一块灌了水的田
        c.box(du - 0.1, 0.5, dv - 0.1, { y: -0.3, mat: 'earth', plain: true, noShadow: true });
        c.box(du - 1.3, 0.5, dv - 1.3, { y: -0.24, mat: 'paddy', plain: true, noShadow: true });
      });
    }
  }
  return b;
}
