import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { extrudeOutline, lathe, merge } from '../../geo/kit.js';
import { colBase, hall, yardWall, corridor, balustrade, paintedBeam } from './hall.js';
import { TYPES, FACE, taihuStone } from './jiuzhou.js';
import { latticePanel, pavilionRoof } from '../../geo/croof.js';

/**
 * 一组院落：按一张表搭（房子、院墙、游廊、假山），中轴两侧的勤政亲贤、长春仙馆都用它。
 * 坐标都是世界坐标。
 *
 *   houses [类型, x, z, 朝向, 棂心, { 另给的参数 }]   类型见 jiuzhou.js 的 TYPES，也可以直接给一份 hall() 参数
 *   walls  [[x0, z0, x1, z1], ...]   白粉墙
 *   lang   [[x0, z0, x1, z1], ...]   游廊
 *   rocks  [[x, z, 半径, 块数, 去留], ...]   去留缺省是 'rise'（今天不在）；今天还在的给 'survive'
 */
export function buildCompound(pieces, { name, seed, houses = [], walls = [], lang = [], rocks = [], phase = [0.24, 0.62], regionOf = null, region = null, paint = 'su' }) {
  const g = name;
  pieces.phase(g, phase[0], phase[1]);
  pieces.phase(g + '-roof', phase[0] + 0.28, Math.min(0.9, phase[1] + 0.2));
  pieces.phase(g + 'l', phase[0] + 0.1, phase[1] + 0.08);
  pieces.phase(g + 'l-roof', phase[0] + 0.34, Math.min(0.92, phase[1] + 0.24));
  const reg = region || g;
  const b = new Builder(pieces, { mat: 'stone', group: g, fate: 'rise', region: reg, seed });
  const out = [];
  for (const [t, x, z, f, lat = 0, extra = {}] of houses) {
    const T = typeof t === 'string' ? TYPES[t] : t;
    // regionOf(x)：一大组拆成几个包围球（按路），镜头只看得到其中一路时，别的几路整批跳过
    b.at({ x, z, ry: FACE[f], region: regionOf ? regionOf(x) : reg }, (c) => {
      const r = hall(c, pieces, {
        group: g, plinth: 0.45, out: 0.8, rows: 5, tile: 0.46, paint, lattice: lat,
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
        b.add(stones[i % 3], { x: px, y: pieces.groundY(px, pz) - 0.15, z: pz, sx: sc * rr.range(0.8, 1.3), sy: sc * rr.range(0.8, 1.5), sz: sc * rr.range(0.7, 1.1), ry: rr.range(0, 6.28), mat: 'taihu', group: g + 'l', fate });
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
 * 两层（或更多层）的楼阁（照九州清晏的清晖阁）：下面每层一圈腰檐，上一层坐在平坐上、收进去一点，四周一圈栏杆。
 * paint：额枋彩画，缺省苏式（园居）；寺庙给 'xuan'（旋子）。
 * bays / deep 是底层的，往上每层每间窄一点。n = 层数；roofMat 给顶层的屋面（琉璃瓦）用；top = 顶层的屋顶样式
 */
export function twoStorey(b, pieces, x, z, { ry = 0, region, ...o }) {
  b.at({ x, z, ry, ...(region ? { region } : {}) }, (c) => storey(c, pieces, { n: 2, colH: 3.4, top: 'xieshan', plinth: 0.6, lattice: 1, stairs: [{ side: 's', at: 0, w: 4 }], ...o, level: 0 }));
}

function storey(c, pieces, o) {
  const { group, bays, deep, lattice, colH, roofMat, top, n, level, plinth, stairs, upOpen } = o;
  const last = level === n - 1;
  const all = bays.map((_, i) => i);
  const base = level === 0
    ? { colH, plinth, doors: all.length > 2 ? all.slice(1, -1) : all, backDoors: [Math.floor(bays.length / 2)], stairs, ...(o.downOpen ? { open: true, sideWalls: false, doors: all, backDoors: all } : {}) }
    : { colH: o.upColH ? o.upColH[level - 1] : colH - 0.3, plinth: 0.75, out: 0.35, doors: all, backDoors: all, ...(upOpen ? { open: true, sideWalls: false } : {}) };
  const r = hall(c, pieces, {
    group, bays, deep, roof: last ? top : 'xieshan', porch: 'sn', over: 1.2, rows: last ? 6 : 5, tile: 0.46, paint: o.paint || 'su', lattice,
    // 琉璃瓦的楼（roofMat）：腰檐也用同一种瓦；ridgeMat 给脊
    ...(last ? { roofMat, zheng: o.zheng } : { rise: 1.5, shou: 2.4, ...(o.allMat && roofMat ? { roofMat } : {}) }),
    ...(o.ridgeMat ? { ridgeMat: o.ridgeMat } : {}),
    ...(o.fate ? { fate: o.fate } : {}), // 今天还立着的楼（正觉寺最上楼）
    ...base,
  });
  if (level > 0) c.at({ y: r.y0 }, (q) => balustrade(q, r.W + 0.5, r.D + 0.5, { group, h: 0.95 }));
  // 戏台（wells = 四角的井离台心多远）。寿台（底层）台面上六块地井的盖板：当中一大，四角和台后五小；
  // 禄台（二层）地面是寿台的天花，七个天井：当中的中井、左右两条细长的"云渡"、四角四个小的；福台（三层）当中是中井，四角方柱架着木架
  if (o.wells) {
    const w = { group, plain: true, noShadow: true };
    const g = o.wells;
    c.at({ y: r.y0 }, (q) => {
      const pad = (sx, sz, x, z, mat) => q.box(sx, 0.04, sz, { x, y: 0.004, z, mat, ...w });
      if (level === 0) {
        for (const [i, j, sz] of [[0, 0, 2.2], [-1, -1, 1.2], [1, -1, 1.2], [-1, 1, 1.2], [1, 1, 1.2], [0, -1, 1.2]]) {
          pad(sz, sz, i * g, j * g, 'woodBare');
          for (const t of [-1, 1]) q.box(sz + 0.12, 0.05, 0.08, { x: i * g, y: 0.004, z: j * g + t * (sz / 2 + 0.02), mat: 'wood', ...w });
        }
        // 仙楼：寿台后部的一层木阁楼（比禄台矮），前沿一道栏杆，两头各一道木梯（"搭垛"）下到寿台。
        // 有仙楼是文献上的；多高、多深、梯子在哪儿是示意
        const sw = { group, plain: true };
        const XH = 2.3;
        const XW = g * 4;
        const z0 = -g * 1.76; // 阁楼的中线
        const zf = z0 + 1.1; // 前沿
        q.box(XW, 0.16, 2.2, { y: XH, z: z0, mat: 'woodBare', ...sw });
        q.box(XW, 0.26, 0.2, { y: XH - 0.26, z: zf - 0.1, mat: 'wood', ...sw, noShadow: true });
        for (const x of [-XW / 2 + 0.15, -g * 0.8, g * 0.8, XW / 2 - 0.15]) q.box(0.22, XH - 0.26, 0.22, { x, z: zf - 0.1, mat: 'wood', ...sw });
        // 栏杆（梯口留空）
        const rl = XW - 2.6;
        q.box(rl, 0.08, 0.08, { y: XH + 1.0, z: zf - 0.05, mat: 'wood', ...sw, noShadow: true });
        q.box(rl, 0.06, 0.06, { y: XH + 0.58, z: zf - 0.05, mat: 'wood', ...sw, noShadow: true });
        for (let k = 0; k <= 10; k++) q.box(0.09, 0.92, 0.09, { x: -rl / 2 + (k / 10) * rl, y: XH + 0.16, z: zf - 0.05, mat: 'wood', ...sw, noShadow: true });
        for (const t of [-1, 1]) {
          const x = t * (XW / 2 - 0.62);
          for (let k = 0; k < 9; k++) q.box(1.0, 0.07, 0.3, { x, y: XH + 0.09 - (k + 1) * (XH / 9), z: zf + 0.15 + k * 0.3, mat: 'woodBare', ...sw, noShadow: true });
          for (const e of [-1, 1]) q.box(0.07, 0.2, Math.hypot(XH, 2.7), { x: x + e * 0.5, y: XH / 2 - 0.1, z: zf + 1.35, rx: Math.atan2(XH, 2.7), mat: 'wood', ...sw, noShadow: true });
        }
      } else if (level === 1) {
        pad(2.6, 2.6, 0, 0, 'soffit');
        balustrade(q, 2.9, 2.9, { group, h: 0.6 });
        for (const t of [-1, 1]) pad(0.9, 3.4, t * g, 0, 'soffit');
        for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pad(1.0, 1.0, i * g, j * g, 'soffit');
        // 中井上的辘轳：两个木架托一根轴，轴上绕绳，两头有摇把（"天井……设辘轳"；样子是示意）
        const sw = { group, plain: true, noShadow: true };
        for (const t of [-1, 1]) {
          q.box(0.16, 1.3, 0.16, { x: t * 1.75, mat: 'wood', ...sw });
          q.box(0.16, 0.14, 1.0, { x: t * 1.75, mat: 'wood', ...sw });
          q.box(0.08, 0.08, 0.5, { x: t * 1.95, y: 1.12, z: 0.2, mat: 'wood', ...sw });
        }
        q.box(3.9, 0.12, 0.12, { y: 1.1, mat: 'wood', ...sw });
        q.box(1.5, 0.34, 0.34, { y: 0.99, mat: 'woodBare', ...sw });
      } else {
        pad(2.4, 2.4, 0, 0, 'soffit');
        for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) q.box(0.3, 2.0, 0.3, { x: i * 1.35, z: j * 1.35, mat: 'wood', group, plain: true });
        for (const t of [-1, 1]) {
          q.box(3.0, 0.22, 0.22, { y: 2.0, z: t * 1.35, mat: 'wood', group, plain: true });
          q.box(0.22, 0.22, 3.0, { x: t * 1.35, y: 2.0, mat: 'wood', group, plain: true });
        }
      }
    });
  }
  if (last) return;
  // upBays：上一层的开间另给（比如上下天光楼下五间、楼上三间）
  const nb = level === 0 && o.upBays ? o.upBays : bays.map((w, i) => (i === 0 || i === bays.length - 1 ? Math.max(0.9, w - 0.2) : w));
  const nd = deep.map((d, i) => (i === 0 || i === deep.length - 1 ? Math.max(0.8, d - 0.2) : Math.max(1.6, d - 0.8)));
  c.at({ y: r.eaveY - 0.05 }, (u) => storey(u, pieces, { ...o, bays: nb, deep: nd, level: level + 1 }));
}

/**
 * 曲折的平桥：沿折线一段段木板桥面，两边红栏杆，水里立桩。pts = [[x, z], ...]，w 桥面宽，y 桥面高（地面是 0，水面 -0.55）
 */
export function zigzagBridge(b, pts, { w = 2.2, y = 0.3, group, region } = {}) {
  const o = { mat: 'wood', plain: true, group, ...(region ? { region } : {}) };
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    b.at({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) }, (c) => {
      c.box(len + w, 0.2, w, { y, ...o, mat: 'paving' }); // 桥面浅色，栏杆和桩是红的
      const m = Math.max(1, Math.round(len / 3));
      for (let k = 0; k <= m; k++) for (const s of [-1, 1]) c.box(0.22, 2.4 + y, 0.22, { x: -len / 2 + (k / m) * len, y: -2.4, z: (s * (w - 0.3)) / 2, ...o });
      for (const s of [-1, 1]) {
        c.box(len, 0.08, 0.08, { y: y + 0.95, z: (s * w) / 2, ...o, noShadow: true });
        c.box(len, 0.06, 0.06, { y: y + 0.5, z: (s * w) / 2, ...o, noShadow: true });
        const q = Math.max(1, Math.round(len / 1.6));
        for (let k = 0; k <= q; k++) c.box(0.1, 0.95, 0.1, { x: -len / 2 + (k / q) * len, y, z: (s * w) / 2, ...o, noShadow: true });
      }
    });
  }
}

/** 重檐亭子下檐顶上那一圈的半径（按下檐角上的半径算） */
export const SKIRT_TOP = 0.57;

/**
 * 没有瓦垄的攒尖屋面：草亭的茅草顶、法慧寺琉璃塔的小檐用；一般的亭子用 croof.js 的 pavilionRoof（单位尺寸：角上半径 1、高 1，用的时候按实际半径、高缩放）。
 * 每面一片曲面：屋面下凹，翼角起翘、往外探；uv 和殿座的瓦面一样（u：第几垄，v：沿坡往上的米数），着色器据此画出一块块瓦。
 * 屋面底下一层望板、檐口一圈封檐，四角的戗脊也在这一个几何体里（顶点色压暗、不画瓦）。
 * rTop = 0：攒尖到顶；rTop > 0：重檐的下檐，只做到 rTop 那一圈。
 */
export function polyRoofGeometry(sides, rTop = 0, dense = 1) {
  const top = rTop === 0;
  const NS = 8;
  const NT = 10;
  const P = [];
  const C = [];
  const U = [];
  const I = [];
  const step = (Math.PI * 2) / sides;
  const a0 = Math.PI / 2 - Math.PI / sides;
  const EXP = top ? 1.45 : 1.15; // 屋面下凹的程度
  const LIFT = top ? 0.11 : 0.45; // 翼角起翘（按高的比例；顶檐高三米上下、下檐高半米多）
  const EXT = 0.07; // 翼角往外探（按半径的比例）
  const TH = top ? 0.045 : 0.13; // 屋面厚
  const RW = 0.03; // 戗脊半宽（按半径）
  const RH = top ? 0.07 : 0.3; // 戗脊高（按高）
  // dense：屋面比寻常的亭子大几倍（鱼跃鸢飞的方楼），瓦垄、瓦的排数照样加密，不然一垄瓦被拉成半米宽
  const nCols = Math.max(6, Math.round((2 * Math.sin(Math.PI / sides) * 3 * dense) / 0.27));
  const slant = (top ? 3.6 : 1.5) * dense;
  const surf = (k, s, t) => {
    const a = a0 + k * step;
    const b = a + step;
    const e = (s + 1) / 2;
    const cx = Math.cos(a) * (1 - e) + Math.cos(b) * e;
    const cz = Math.sin(a) * (1 - e) + Math.sin(b) * e;
    const u2 = s * s;
    const fade = (1 - t) * (1 - t);
    const rho = (1 - t * (1 - rTop)) * (1 + EXT * u2 * u2 * fade);
    return new THREE.Vector3(cx * rho, Math.pow(t, EXP) + LIFT * u2 * fade, cz * rho);
  };
  const vert = (p, c, u, v) => {
    P.push(p.x, p.y, p.z);
    C.push(c, c, c);
    U.push(u, v);
    return P.length / 3 - 1;
  };
  const at = (i) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  // 四边形 a b c d（依次相邻），按 out 的方向定绕向，面朝外
  const quad = (a, b, c, d, out) => {
    const pa = at(a);
    const n = at(b).sub(pa).cross(at(d).sub(pa));
    if (n.dot(out) >= 0) I.push(a, b, c, a, c, d);
    else I.push(a, d, c, a, c, b);
  };
  for (let k = 0; k < sides; k++) {
    const mid = a0 + (k + 0.5) * step;
    const outward = new THREE.Vector3(Math.cos(mid), 0, Math.sin(mid));
    const up = new THREE.Vector3(Math.cos(mid), 1.5, Math.sin(mid));
    const down = new THREE.Vector3(0, -1, 0);
    const grid = (dy, col, vv) => {
      const base = P.length / 3;
      for (let j = 0; j <= NT; j++) {
        for (let i = 0; i <= NS; i++) {
          const s = -1 + (2 * i) / NS;
          const t = j / NT;
          const p = surf(k, s, t);
          p.y -= dy;
          vert(p, col(t), ((s + 1) / 2) * nCols, vv(t));
        }
      }
      return base;
    };
    // 瓦面：越往上越亮一点，檐口一排略暗
    const g0 = grid(0, (t) => (t === 0 ? 0.8 : 0.9 + 0.1 * t), (t) => t * slant);
    // 望板（底面）：暗，不画瓦
    const g1 = grid(TH, () => 0.42, () => -1);
    for (let j = 0; j < NT; j++) {
      for (let i = 0; i < NS; i++) {
        const o = j * (NS + 1) + i;
        quad(g0 + o, g0 + o + 1, g0 + o + NS + 2, g0 + o + NS + 1, up);
        quad(g1 + o, g1 + o + 1, g1 + o + NS + 2, g1 + o + NS + 1, down);
      }
    }
    // 檐口的封檐：瓦面和望板之间的一条
    for (let i = 0; i < NS; i++) {
      const s0 = -1 + (2 * i) / NS;
      const s1 = -1 + (2 * (i + 1)) / NS;
      const p0 = surf(k, s0, 0);
      const p1 = surf(k, s1, 0);
      const a = vert(p0, 0.6, 0, -1);
      const b = vert(p1, 0.6, 0, -1);
      const c = vert(p1.clone().setY(p1.y - TH), 0.6, 0, -1);
      const d = vert(p0.clone().setY(p0.y - TH), 0.6, 0, -1);
      quad(a, b, c, d, outward);
    }
    // 戗脊：顺着角上那条线，一根方条（两侧往下插进屋面里）
    const ca = a0 + k * step;
    const dir = new THREE.Vector3(Math.cos(ca), 0, Math.sin(ca));
    const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(RW);
    const rows = [];
    for (let j = 0; j <= NT; j++) {
      const p = surf(k, -1, j / NT);
      const lo = p.clone().setY(p.y - RH * 0.6);
      const hi = p.clone().setY(p.y + RH);
      rows.push([lo.clone().sub(side), hi.clone().sub(side), hi.clone().add(side), lo.clone().add(side)]);
    }
    const strips = [
      [0, 1, side.clone().negate().add(new THREE.Vector3(0, 0.3, 0))],
      [1, 2, new THREE.Vector3(0, 1, 0)],
      [2, 3, side.clone().add(new THREE.Vector3(0, 0.3, 0))],
    ];
    for (const [m, n, out] of strips) {
      for (let j = 0; j < NT; j++) {
        const a = vert(rows[j][m], 0.74, 0, -1);
        const b = vert(rows[j][n], 0.74, 0, -1);
        const c = vert(rows[j + 1][n], 0.74, 0, -1);
        const d = vert(rows[j + 1][m], 0.74, 0, -1);
        quad(a, b, c, d, out);
      }
    }
    // 戗脊在檐口的端头
    const e = rows[0];
    const a = vert(e[0], 0.7, 0, -1);
    const b = vert(e[1], 0.7, 0, -1);
    const c = vert(e[2], 0.7, 0, -1);
    const d = vert(e[3], 0.7, 0, -1);
    quad(a, b, c, d, dir.clone());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

/** 攒尖顶上的宝顶：一圈座、一道束腰、一颗宝珠，高一米半，底面在 y = 0 */
export const baoding = (pieces) => pieces.geo('jz-baoding', () => lathe([[0, 0], [0.3, 0], [0.34, 0.1], [0.16, 0.24], [0.3, 0.44], [0.36, 0.66], [0.26, 0.9], [0.12, 1.02], [0.2, 1.16], [0.16, 1.32], [0, 1.5]], 14));

const RIDGE_OF = { tileYellow: 'glazeYellow', tileGreenJ: 'glazeYellow', tileBlueJ: 'glazeYellow', tileBlackGJ: 'glazeGreen', tileGreyGJ: 'glazeGreen' };
/**
 * 多角亭（四角、六角、八角）：一圈柱子、檐枋、攒尖顶、宝顶。sides 边数，r 柱圈半径；stories = 2 时下层多一圈腰檐、上层收进去。
 * walls：false 只有四角的柱子；'open' 每面照 wallBays 分间、敞着；'lattice' 门窗；true 红墙。paint：额枋彩画，同 buildCompound
 */
/** 雀替：柱头两旁托着额枋的一只花牙，绿地金边。原点在柱边、枋底，往 +x 伸 */
function quetiGeometry() {
  const line = [[0, 0], [0.64, 0], [0.62, -0.07], [0.46, -0.1], [0.4, -0.17], [0.27, -0.2], [0.2, -0.29], [0.07, -0.35], [0, -0.35]];
  const parts = [[1, 0.07, [0.62, 0.36, 0.06]], [0.86, 0.1, [0.045, 0.25, 0.15]]].map(([k, d, c]) => {
    const g = extrudeOutline(line.map(([x, y]) => [x * k + (1 - k) * 0.12, y * k - (1 - k) * 0.1]), d);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count * 3 }, (_, i) => c[i % 3]), 3));
    return g;
  });
  return mergeGeometries(parts, false);
}
/** 倒挂楣子：枋底下挂的一扇细木格，两头各一只花牙子；宽 w，高 0.36 */
function hangingLattice(w) {
  const bar = (bw, bh, x, y, d = 0.045) => new THREE.BoxGeometry(bw, bh, d).translate(x, y, 0);
  const parts = [bar(w, 0.05, 0, -0.03, 0.06), bar(w, 0.05, 0, -0.35, 0.06)];
  const n = Math.max(3, Math.round(w / 0.24));
  for (let i = 0; i <= n; i++) parts.push(bar(i % n ? 0.028 : 0.05, 0.3, (i / n - 0.5) * (w - 0.05), -0.19, i % n ? 0.03 : 0.06));
  for (let i = 0; i < n; i++) parts.push(bar(w / n, 0.028, ((i + 0.5) / n - 0.5) * (w - 0.05), i % 2 ? -0.13 : -0.25, 0.03));
  for (const s of [-1, 1]) parts.push(extrudeOutline([[0, 0], [0.26, 0], [0.24, -0.05], [0.12, -0.08], [0.08, -0.19], [0, -0.22]], 0.035).scale(s, 1, 1).translate((-s * w) / 2, -0.375, 0));
  return merge(parts);
}

export function polyPavilion(b, pieces, x, z, { sides = 6, r = 2.2, colH = 3.0, group, region, plinth = 0.5, stories = 1, y = 0, walls = false, roofMat = 'tileGreyRoof', upper = 0.85, fate = 'rise', plinthMat = 'stone', wallBays = 0, colMat = 'wood', gallery = 0, doors = 'south', paint = 'su', ridgeMat = RIDGE_OF[roofMat] || 'tileGrey' } = {}) {
  const o = { group, fate, ...(region ? { region } : {}) };
  const ro = { ...o, group: group + '-roof' };
  // 和殿座的柱子共用一份几何体（hall.js 里同名同形）
  const gCol = pieces.geo('jz-col-unit', () => new THREE.CylinderGeometry(0.94, 1, 1, 14, 1, true).translate(0, 0.5, 0));
  const base = pieces.geo(`jz-polybase-${sides}`, () => {
    const g = new THREE.CylinderGeometry(1, 1, 1, sides);
    g.translate(0, 0.5, 0);
    g.rotateY(Math.PI / sides);
    g.deleteAttribute('uv');
    return g;
  });
  // 屋面：大小按半米归档，差的一点用缩放补（尺寸相近的亭子共用一份几何体）；草亭的茅草顶没有瓦垄，用素的
  const roof = (c, R, h, skirt, y0) => {
    if (roofMat === 'meadow') {
      c.add(pieces.geo(`jz-poly${skirt ? 'skirt' : 'roof2'}-${sides}`, () => polyRoofGeometry(sides, skirt ? SKIRT_TOP : 0)), { y: y0, sx: R, sy: h, sz: R, mat: roofMat, ...ro });
      return;
    }
    const q = Math.max(1, Math.round(R * 2) / 2);
    const s = R / q;
    const key = `jz-pav${skirt ? 'low' : 'top'}-${sides}-${q}`;
    let T = null;
    const G = (k) => pieces.geo(`${key}-${k[0]}`, () => (T ||= pavilionRoof({ sides, r: q, topR: skirt ? q * SKIRT_TOP : 0, rise: h / s, tile: q > 8 ? 0.38 : q > 5 ? 0.34 : 0.3, rows: skirt ? 4 : q > 8 ? 9 : 6, seed: sides + q }))[k]);
    c.add(G('tiles'), { y: y0, sx: s, sy: s, sz: s, mat: roofMat, ...ro });
    c.add(G('ridges'), { y: y0, sx: s, sy: s, sz: s, mat: ridgeMat, ...ro });
    c.add(G('soffit'), { y: y0, sx: s, sy: s, sz: s, mat: 'soffit', ...ro, noShadow: true });
  };
  const ball = baoding(pieces);
  b.at({ x, z, ...(region ? { region } : {}) }, (c) => {
    let yy = y;
    let rr = r;
    c.add(base, { y: yy, sx: rr + 0.55, sy: plinth, sz: rr + 0.55, mat: plinthMat, ...o });
    yy += plinth;
    for (let s = 0; s < stories; s++) {
      const last = s === stories - 1;
      // upper：上面几层的柱高（按底层的几成）。0.85 是楼阁；重檐亭的上檐底下只露一圈矮柱，给 0.4 上下
      const ch = s === 0 ? colH : colH * upper;
      // 柱子立在台基、屋顶的角上（几何体的角在 90° ± 180°/边数：正面朝南）
      for (let i = 0; i < sides; i++) {
        const a = Math.PI / 2 - Math.PI / sides + (i / sides) * Math.PI * 2;
        c.add(gCol, { x: Math.cos(a) * rr, y: yy, z: Math.sin(a) * rr, sx: 0.17, sy: ch, sz: 0.17, mat: colMat, ...o });
        if (s === 0) c.add(colBase(pieces), { x: Math.cos(a) * rr, y: yy - 0.02, z: Math.sin(a) * rr, sx: 0.18, sz: 0.18, mat: 'stone', ...o, noShadow: true });
      }
      // 敞着的亭子：walls = 'open' 每面分 wallBays 间，缺省一面一间。额枋底下，官式彩画的安雀替，画苏画的园亭挂倒挂楣子
      if (s === 0 && (walls === 'open' || walls === false)) {
        const side = 2 * rr * Math.sin(Math.PI / sides);
        const d = rr * Math.cos(Math.PI / sides);
        const nb = walls === 'open' ? wallBays : 1;
        const w = side / nb - 0.3;
        for (let i = 0; i < sides; i++) {
          const a = Math.PI / 2 + (i / sides) * Math.PI * 2;
          c.at({ x: Math.cos(a) * d, y: yy, z: Math.sin(a) * d, ry: Math.PI / 2 - a }, (q) => {
            for (let k = 0; k < nb; k++) {
              const u = -side / 2 + ((k + 0.5) * side) / nb;
              if (k) {
                q.add(gCol, { x: u - side / nb / 2, sx: 0.17, sy: ch, sz: 0.17, mat: colMat, ...o });
                q.add(colBase(pieces), { x: u - side / nb / 2, y: -0.02, sx: 0.18, sz: 0.18, mat: 'stone', ...o, noShadow: true });
              }
              if (w < 0.9 || roofMat === 'meadow') continue;
              if (paint === 'xuan') for (const e of [-1, 1]) q.add(pieces.geo('jz-queti', quetiGeometry), { x: u + (e * w) / 2, y: ch - 0.41, ry: e < 0 ? 0 : Math.PI, s: Math.min(1, w / 2), mat: 'dougongC', ...o, noShadow: true });
              else {
                const wq = Math.max(1, Math.round(w * 2) / 2);
                q.add(pieces.geo(`jz-guaguo-${wq}`, () => hangingLattice(wq)), { x: u, y: ch - 0.41, sx: w / wq, mat: 'wood', ...o, noShadow: true });
              }
            }
          });
        }
      }
      // 重檐亭上檐底下那一圈矮柱之间是实的（走马板），不然从低处看得穿
      if (s > 0 && upper <= 0.6 && walls !== true && walls !== 'lattice') c.add(base, { y: yy - 0.1, sx: rr * 0.97, sy: ch, sz: rr * 0.97, mat: 'wood', ...o });
      // walls = 'lattice'：柱间装隔扇、槛窗。
      // 一面宽过五米半的分成三间（加两根柱子）；底层正面（朝南）当中一间是隔扇门，其余是槛窗（下面一道砖槛墙）；上层一圈矮窗
      if (walls === 'lattice') {
        const side = 2 * rr * Math.sin(Math.PI / sides);
        // wallBays 可以按层给 [下层, 上层]；gallery > 0：底层的门窗从柱圈往里收这么多，外面留一圈廊子（周围廊），
        // 檐柱照 wallBays 分间，墙只占当中的几间（两头各一间是廊子）。doors = 'all'：底层每一面当中都开门
        const nb = (Array.isArray(wallBays) ? wallBays[s] : wallBays) || (side > 5.5 ? 3 : 1);
        const g0 = s === 0 ? gallery : 0;
        const sideW = side - 2 * g0;
        const wb = g0 ? Math.max(1, nb - 2) : nb;
        const d = rr * Math.cos(Math.PI / sides) - g0;
        const top = ch - 0.5;
        const sill = s === 0 ? 0.9 : 0.25;
        for (let i = 0; i < sides; i++) {
          const a = Math.PI / 2 + (i / sides) * Math.PI * 2;
          c.at({ x: Math.cos(a) * d, z: Math.sin(a) * d, ry: Math.PI / 2 - a }, (q) => {
            for (let k = 1; k < nb; k++) q.add(gCol, { x: -side / 2 + (k * side) / nb, y: yy, z: g0, sx: 0.15, sy: ch, sz: 0.15, mat: 'wood', ...o });
            if (g0) q.add(gCol, { x: -sideW / 2, y: yy, sx: 0.15, sy: ch, sz: 0.15, mat: 'wood', ...o }); // 墙角的金柱
            for (let k = 0; k < wb; k++) {
              const u = -sideW / 2 + ((k + 0.5) * sideW) / wb;
              const w = sideW / wb - 0.3;
              const door = s === 0 && (i === 0 || doors === 'all') && k === (wb - 1) / 2;
              const y1 = door ? 0.1 : sill + 0.07;
              const kind = door ? 0 : 1;
              const ph = top - y1;
              const leaves = Math.max(2, Math.round(w / 1.15));
              const hq = Math.max(0.5, Math.round(ph * 4) / 4);
              const pg = pieces.geo(`jz-lat-${leaves}-${hq}-${kind}-1`, () => latticePanel(1, hq, leaves, kind, 1));
              if (!door) {
                q.box(w, sill, 0.3, { x: u, y: yy, mat: s === 0 ? 'brick' : 'wood', plain: true, ...o });
                q.box(w + 0.1, 0.07, 0.38, { x: u, y: yy + sill, mat: 'stone', plain: true, ...o, noShadow: true });
              } else q.box(w, 0.1, 0.16, { x: u, y: yy, mat: 'wood', plain: true, ...o });
              q.add(pg, { x: u, y: yy + y1, z: 0.02, sx: w, sy: ph / hq, mat: 'lattice', ...o, noShadow: true });
              q.box(w, ph, 0.04, { x: u, y: yy + y1, z: -0.06, mat: 'glass', plain: true, ...o, noShadow: true });
              q.box(sideW / wb - 0.2, 0.5, 0.14, { x: u, y: yy + top, mat: 'wood', plain: true, ...o, noShadow: true }); // 上槛与横披
            }
          });
        }
      } else if (walls === true) {
      // walls = true：柱间砌红墙（碑亭、钟楼一类），每面当中一扇槛窗，棂子和同一处的殿一样
        c.add(base, { y: yy, sx: rr * 0.93, sy: ch - 0.45, sz: rr * 0.93, mat: 'redwall', ...o });
        for (let i = 0; i < sides; i++) {
          const a = Math.PI / 2 + (i / sides) * Math.PI * 2;
          const d = rr * 0.93 * Math.cos(Math.PI / sides) + 0.03;
          const [w, h] = [rr * 0.5, ch * 0.4];
          const [leaves, hq, pat] = [Math.max(2, Math.round(w / 1.15)), Math.max(0.5, Math.round(h * 4) / 4), paint === 'xuan' ? 2 : 1];
          c.at({ x: Math.cos(a) * d, y: yy + ch * 0.3, z: Math.sin(a) * d, ry: -a + Math.PI / 2 }, (q) => {
            q.box(w + 0.2, h + 0.2, 0.05, { y: -0.1, mat: 'wood', plain: true, ...o, noShadow: true });
            q.box(w, h, 0.07, { mat: 'glass', plain: true, ...o, noShadow: true });
            q.add(pieces.geo(`jz-lat-${leaves}-${hq}-1-${pat}`, () => latticePanel(1, hq, leaves, 1, pat)), { z: 0.045, sx: w, sy: h / hq, mat: 'lattice', ...o, noShadow: true });
          });
        }
      }
      const R = rr + 1.1; // 檐口角上的半径
      const y0 = yy + ch - 0.1;
      // 攒尖的高：按檐口到每一面正中的距离算，平均坡度五十度上下（四角亭不至于尖成一根锥子）；下檐三十度上下
      const rise = last ? R * Math.cos(Math.PI / sides) * 1.1 + 0.2 : R * (1 - SKIRT_TOP) * Math.cos(Math.PI / sides) * 0.55;
      // 檐枋：每一面一根画了彩画的枋子；枋子背后、往上到檐底是实的木件（天花也在这里），挡住天光
      const under = rise * Math.pow(1.05 / (R * (last ? 1 : 1 - SKIRT_TOP)), last ? 1.4 : 1.12) - 0.06; // 柱头那一圈的瓦底比檐口高多少
      c.add(base, { y: yy + ch - 0.4, sx: rr + 0.02, sy: 0.3 + under, sz: rr + 0.02, mat: 'wood', ...o, noShadow: true });
      {
        const side = 2 * rr * Math.sin(Math.PI / sides);
        const d = rr * Math.cos(Math.PI / sides) + 0.04;
        const nb = Math.max(1, Math.round(side / 3.6));
        for (let i = 0; i < sides; i++) {
          const a = Math.PI / 2 + (i / sides) * Math.PI * 2;
          c.at({ x: Math.cos(a) * d, z: Math.sin(a) * d, ry: Math.PI / 2 - a }, (q) => {
            for (let k = 0; k < nb; k++) {
              const alt = (i + k) % 2;
              q.add(pieces.geo(`jz-pav-fang-${alt}`, () => paintedBeam(1, 0.4, 0.2, alt === 1)), { x: -side / 2 + ((k + 0.5) * side) / nb, y: yy + ch - 0.42, sx: side / nb, mat: paint === 'su' ? 'caihuaSu' : 'caihua', ...o, noShadow: true });
            }
          });
        }
      }
      if (last) {
        const rh = rise;
        roof(c, R, rh, false, y0);
        // 宝顶：琉璃顶的是鎏金的，灰瓦、茅草顶的是灰陶的
        c.add(ball, { y: y0 + rh - 0.04, s: Math.min(1, Math.max(0.5, R / 7)), mat: /^tile(?!Grey)/.test(roofMat) ? 'gold' : 'tileGrey', ...ro, noShadow: true });
        break;
      }
      // 下檐（腰檐）：顶上接一圈红色的承椽枋，上层的柱子立在它上面、收进去一圈
      const hs = rise;
      roof(c, R, hs, true, y0);
      const rb = R * SKIRT_TOP + 0.02;
      c.add(base, { y: y0 + hs - 0.3, sx: rb, sy: 0.75, sz: rb, mat: 'wood', ...o });
      yy = y0 + hs + 0.45;
      rr = rb - 0.14;
    }
  });
}

/**
 * 一座跨河的平桥：桥面、两边栏杆、水里的桩。kind = 'wood'（红栏木桥）或 'stone'（石平桥，汉白玉栏板）。
 * ry = 桥的走向（0 = 沿 x）；fate 缺省 'rise'，今天还在（重修过）的给 'survive'
 */
export function flatBridge(b, x, z, { ry = 0, len = 16, w = 2.8, kind = 'wood', group, region, fate = 'rise' } = {}) {
  const o = { plain: true, group, fate, ...(region ? { region } : {}) };
  b.at({ x, z, ry, ...(region ? { region } : {}) }, (c) => {
    if (kind === 'stone') {
      c.box(len, 0.45, w, { y: -0.15, mat: 'stone', ...o });
      for (const px of [-len / 4, len / 4]) c.box(1.0, 1.8, w - 0.4, { x: px, y: -1.9, mat: 'stone', ...o });
      for (const s of [-1, 1]) {
        c.box(len - 0.4, 0.55, 0.2, { y: 0.3, z: (s * (w - 0.2)) / 2, mat: 'marble', ...o });
        const n = Math.max(2, Math.round(len / 2.6));
        for (let i = 0; i <= n; i++) c.box(0.24, 0.9, 0.24, { x: -len / 2 + 0.2 + (i / n) * (len - 0.4), y: 0.3, z: (s * (w - 0.2)) / 2, mat: 'marble', ...o });
      }
      return;
    }
    c.box(len, 0.22, w, { y: 0.15, mat: 'paving', ...o });
    for (const px of [-len / 3, 0, len / 3]) for (const pz of [-(w / 2 - 0.3), w / 2 - 0.3]) c.box(0.28, 2.4, 0.28, { x: px, y: -2.15, z: pz, mat: 'wood', ...o });
    for (const s of [-1, 1]) {
      c.box(len, 0.08, 0.08, { y: 1.12, z: (s * w) / 2, mat: 'wood', ...o, noShadow: true });
      c.box(len, 0.06, 0.06, { y: 0.7, z: (s * w) / 2, mat: 'wood', ...o, noShadow: true });
      const n = Math.max(2, Math.round(len / 2));
      for (let i = 0; i <= n; i++) c.box(0.12, 1.05, 0.12, { x: -len / 2 + (i / n) * len, y: 0.25, z: (s * w) / 2, mat: 'wood', ...o, noShadow: true });
    }
  });
}
