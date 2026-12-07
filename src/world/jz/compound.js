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
export function buildCompound(pieces, { name, seed, houses = [], walls = [], lang = [], rocks = [], phase = [0.24, 0.62], regionOf = null, region = null }) {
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
    ? { colH, plinth, doors: all.length > 2 ? all.slice(1, -1) : all, backDoors: [Math.floor(bays.length / 2)], stairs }
    : { colH: colH - 0.3, plinth: 0.75, out: 0.35, doors: all, backDoors: all, ...(upOpen ? { open: true, sideWalls: false } : {}) };
  const r = hall(c, pieces, {
    group, bays, deep, roof: last ? top : 'xieshan', porch: 'sn', over: 1.2, rows: last ? 6 : 5, tile: 0.46, paint: 'su', lattice,
    ...(last ? { roofMat } : { rise: 1.5, shou: 2.4 }),
    ...base,
  });
  if (level > 0) c.at({ y: r.y0 }, (q) => balustrade(q, r.W + 0.5, r.D + 0.5, { group, h: 0.95 }));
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

/**
 * 多角亭（六角、八角）：一圈柱子、檐枋、攒尖顶、宝顶。sides 边数，r 柱圈半径；stories = 2 时下层多一圈腰檐、上层收进去
 */
export function polyPavilion(b, pieces, x, z, { sides = 6, r = 2.2, colH = 3.0, group, region, plinth = 0.5, stories = 1, y = 0, walls = false } = {}) {
  const o = { group, fate: 'rise', ...(region ? { region } : {}) };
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
  const cone = pieces.geo(`jz-polyroof-${sides}`, () => {
    // 攒尖：屋面略往里凹（三段折线），檐口一圈
    // 轮廓从下往上排（底面中心 → 檐口 → 屋面 → 尖），旋出来的面朝外
    const pts = [new THREE.Vector2(0, -0.06), new THREE.Vector2(1, -0.06), new THREE.Vector2(1, 0), new THREE.Vector2(0.62, 0.26), new THREE.Vector2(0.28, 0.62), new THREE.Vector2(0, 1)];
    const g = new THREE.LatheGeometry(pts, sides);
    g.rotateY(Math.PI / sides);
    g.deleteAttribute('uv');
    g.computeVertexNormals();
    return g;
  });
  const ball = pieces.geo('jz-baoding', () => {
    const g = new THREE.SphereGeometry(0.5, 10, 8);
    g.deleteAttribute('uv');
    return g;
  });
  b.at({ x, z, ...(region ? { region } : {}) }, (c) => {
    let yy = y;
    let rr = r;
    c.add(base, { y: yy, sx: rr + 0.55, sy: plinth, sz: rr + 0.55, mat: 'stone', ...o });
    yy += plinth;
    for (let s = 0; s < stories; s++) {
      const last = s === stories - 1;
      const ch = s === 0 ? colH : colH * 0.85;
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        c.add(gCol, { x: Math.cos(a) * rr, y: yy, z: Math.sin(a) * rr, sx: 0.17, sy: ch, sz: 0.17, mat: 'wood', ...o });
      }
      // walls：柱间砌红墙（钟楼一类的楼阁），每面当中一扇窗（暗色）
      if (walls) {
        c.add(base, { y: yy, sx: rr * 0.93, sy: ch - 0.45, sz: rr * 0.93, mat: 'redwall', ...o });
        for (let i = 0; i < sides; i++) {
          const a = ((i + 0.5) / sides) * Math.PI * 2;
          const d = rr * 0.93 * Math.cos(Math.PI / sides) + 0.03;
          c.box(rr * 0.5, ch * 0.4, 0.06, { x: Math.cos(a) * d, y: yy + ch * 0.3, z: Math.sin(a) * d, ry: -a + Math.PI / 2, mat: 'glass', plain: true, ...o, noShadow: true });
        }
      }
      // 檐枋：一圈多边形的环
      c.add(base, { y: yy + ch - 0.45, sx: rr + 0.15, sy: 0.45, sz: rr + 0.15, mat: 'caihuaSu', ...o, noShadow: true });
      const rh = last ? rr * 1.5 + 0.8 : 1.0;
      c.add(cone, { y: yy + ch - 0.1, sx: rr + 1.1, sy: rh, sz: rr + 1.1, mat: 'tileGrey', ...ro });
      if (last) {
        c.add(ball, { y: yy + ch - 0.1 + rh + 0.15, sx: 0.55, sy: 0.75, sz: 0.55, mat: 'gold', ...ro, noShadow: true });
        break;
      }
      // 上层：坐在腰檐上，收进去一圈
      yy += ch + 0.35;
      rr *= 0.8;
      c.add(base, { y: yy - 0.2, sx: rr + 0.5, sy: 0.25, sz: rr + 0.5, mat: 'wood', ...o });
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
