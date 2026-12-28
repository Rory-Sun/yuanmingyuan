import * as THREE from 'three';
import { extrudeOutline, merge, spiralBand, surface as grid, xf } from './kit.js';
import { shellFan } from './classical.js';

/**
 * 海晏堂正面的大石蚌，连同它的石座、脚下的叠石和墙顶的雕饰。原点在石壁的正面、中轴上，+z 朝水池。
 *
 * 【遗址】2021 年 3 月的实地照片（新浪博客《北京瞬间（5067）：游圆明园海晏堂》）上看得很清楚：石蚌不是一把立着的扇子，
 *   是横着的一只浅盆，宽约是高的两倍，由三四块大石拼成；一道道棱从正中一朵卷叶往上往两边散开，下唇翻卷着往外鼓，
 *   棱一直包到盆底；上边是平的（石头拼缝处断开）。它坐在一段半圆的石座上，底下一面斜坡是叠石：几大块石头拼成，面上雕满大小不一的疙瘩，
 *   坡脚散着几块真的石头；两侧各立着两根方石墩。
 * 【铜版画】《海晏堂西面》：同一只石蚌，上边还有一道波浪形的圆边（今天没有了），上方一只阔口的出水盆，水从那里泻进石蚌、
 *   漫过前唇淌在叠石上；墙顶一道线脚，线脚以上是一块两边带涡卷的雕饰，当中一只倒垂的贝壳、一只心形的团窠。
 * 【推定】尺寸：遗址照片按两排石台里端的间距（航拍图上量的）折算，宽约 3.4 米；画上按这个宽度折算，墙顶的线脚正好落在
 *   一层的高度上，两头对得上。棱的条数、卷叶的瓣数、雕饰的细部是按照片和画配的。
 */
/** 这里的面都是 u 逆时针（或从右往左）、v 往外走：反着铺，正面才朝外 */
const surface = (fn, nu, nv) => grid((u, v, p) => fn(1 - u, v, p), nu, nv);
const N = 30; // 一圈多少道棱
const CUT = 1.6; // 今天剩到多高（底边算 0）
const YC = 0.86;
const UP = 1.02;
const pw = (v, k) => Math.sign(v) * Math.abs(v) ** k;
const step = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const HINGE = [0, 0.6, 0.86];
/** 盆口的一圈：a 从 +x 起逆时针 */
function rim(a, out = 0) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const k = (1 + 0.026 * Math.abs(Math.sin((N * a) / 2))) * (1 + out * 0.045);
  return [1.66 * pw(c, 0.8) * k, YC + (s > 0 ? UP * s ** 0.95 : -0.36 * (-s) ** 0.9) * k, 0.16 + 0.78 * ((1 - s) / 2) ** 0.75 - out * 0.03];
}
/** 盆里：t 从卷叶到盆口。棱先往上走、再往两边弯 */
function inner(a, t, p) {
  const r = rim(a);
  const g = 1 - Math.abs(Math.sin((N * a) / 2));
  const z = HINGE[2] + (r[2] - HINGE[2]) * t - 0.42 * Math.sin(Math.PI * t ** 0.75) + 0.075 * t ** 0.7 * g ** 1.6;
  p.set(r[0] * t ** 1.22, HINGE[1] + (r[1] - HINGE[1]) * t ** 0.82, Math.max(0.07, z));
}
/** 盆外：从盆口翻下去，收到底下的石座上（两侧收到石壁上） */
function outer(a, t, p) {
  const r = rim(a, 1);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const w = step(-0.5, 0.15, s);
  const base = [(1.02 * (1 - w) + r[0] * pw(c, 0) * 0.97 * w) * (w < 1 ? pw(c, 0.8 * (1 - w)) : 1) * 1, r[1] * w, 0.52 * (1 - w) * Math.abs(s) ** 0.6];
  if (w >= 1) base[0] = r[0] * 0.97;
  const b = Math.sin(Math.PI * Math.min(1, t * 1.05));
  const rib = 0.055 * Math.abs(Math.sin((N * a) / 2)) ** 0.7 * Math.min(1, t * 7) * (1 - 0.35 * t);
  const d = Math.max(0, -s);
  p.set(
    r[0] + (base[0] - r[0]) * t + c * (0.13 * b + rib),
    r[1] + (base[1] - r[1]) * t - d * (0.05 * b + rib * 0.7),
    r[2] + (base[2] - r[2]) * t + 0.16 * b * (0.35 + 0.65 * d) + rib * 0.6,
  );
}
/** 盆口高过今天的断口的那一段，从断口的哪里算起 */
const tCut = (a) => {
  const y = rim(a)[1];
  return y <= CUT ? 1 : ((CUT - HINGE[1]) / (y - HINGE[1])) ** (1 / 0.82);
};
const A1 = Math.asin(((CUT - YC) / UP) ** (1 / 0.95)); // 盆口和断口相交的角度

/** 石蚌今天还在的部分（断口以下）；top = true 是断口以上的一道圆边（只有盛时） */
export function basinShell(top = false) {
  const q = new THREE.Vector3();
  const TAU = Math.PI * 2;
  const parts = [];
  if (!top) {
    parts.push(surface((u, v, p) => inner(u * TAU, 0.05 + v * (tCut(u * TAU) - 0.05), p), N * 6, 12));
    const lo = Math.PI - A1;
    const span = Math.PI + 2 * A1;
    parts.push(surface((u, v, p) => {
      const a = lo + u * span;
      const [i, o] = [rim(a), rim(a, 1)];
      p.set(i[0] + (o[0] - i[0]) * v, i[1] + (o[1] - i[1]) * v, i[2] + (o[2] - i[2]) * v + 0.02 * Math.sin(Math.PI * v));
    }, N * 5, 3));
    parts.push(surface((u, v, p) => outer(lo + u * span, v, p), N * 5, 9));
    // 断口：平的一条，从盆面接到后面的石头上
    parts.push(surface((u, v, p) => {
      const a = A1 + u * (Math.PI - 2 * A1);
      inner(a, tCut(a), q);
      p.set(q.x, CUT, q.z * (1 - v));
    }, 60, 1));
  } else {
    const span = Math.PI - 2 * A1;
    parts.push(surface((u, v, p) => {
      const a = A1 + u * span;
      const t = tCut(a);
      inner(a, t + v * (1 - t), p);
    }, N * 3, 5));
    parts.push(surface((u, v, p) => {
      const a = A1 + u * span;
      const [i, o] = [rim(a), rim(a, 1)];
      if (v < 0.5) p.set(i[0] + (o[0] - i[0]) * v * 2, i[1] + (o[1] - i[1]) * v * 2, i[2]);
      else p.set(o[0], o[1], i[2] * (2 - 2 * v));
    }, N * 3, 4));
  }
  return merge(parts);
}

/** 石蚌正中的卷叶：外面一圈叶瓣，里头一层压一层的三道半圆 */
export function shellPalmette() {
  const parts = [];
  // 两层叶瓣错开着，瓣尖微微往外翘
  for (const [n, len, w, z, a0, a1] of [[12, 0.33, 0.15, 0, 0.9, 1.2], [9, 0.25, 0.14, 0.05, 0.96, 1.08]]) {
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (a0 + (i / (n - 1)) * a1);
      const leaf = new THREE.SphereGeometry(1, 8, 6);
      leaf.scale(w, len, 0.06);
      leaf.translate(0, len, 0);
      leaf.rotateX(0.1);
      leaf.rotateZ(a - Math.PI / 2);
      leaf.scale(1, 0.84, 1);
      leaf.translate(0, 0, z);
      parts.push(leaf);
    }
  }
  // 当中一层压一层的半圆，底边齐着
  for (const [r, z] of [[0.36, 0.05], [0.28, 0.085], [0.2, 0.12], [0.12, 0.15]]) {
    const g = new THREE.SphereGeometry(1, 22, 8);
    g.scale(r, r * 0.8, 0.07);
    g.translate(0, r * 0.45 - 0.14, z);
    parts.push(g);
  }
  return merge(parts);
}

/** 石蚌底下的半圆石座：两皮石头 */
export function shellPedestal(h = 1) {
  const parts = [];
  for (const [y, k] of [[0, 1.03], [h / 2, 1]]) {
    const g = new THREE.CylinderGeometry(1.28 * k, 1.28 * k, h / 2 - 0.014, 26, 1, false, -Math.PI / 2, Math.PI);
    g.scale(1, 1, 0.66);
    g.translate(0, y + h / 4, 0);
    parts.push(g);
  }
  return merge(parts);
}

/** 脚下的叠石：一面斜坡，一颗挨一颗的石头，尖都朝上（照片上是一块块大石头雕成这样再拼起来的）。h 坡顶的高，len 坡脚伸出多远 */
export function shellRocks(h = 2.4, len = 3.3) {
  const cellW = 0.34;
  const cellH = 0.44;
  const rnd = (i, j, k) => {
    const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  /** 每颗石头自己一个歪的多边形；返回离石缝多远（0 = 正在缝上）、是哪一颗、在这颗石头上的位置 */
  const cell = (x, y) => {
    let [f1, f2, id, ox, oy] = [9, 9, 0, 0, 0];
    const [ci, cj] = [Math.floor(x / cellW), Math.floor(y / cellH)];
    for (let i = ci - 2; i <= ci + 2; i++) {
      for (let j = cj - 2; j <= cj + 2; j++) {
        if (rnd(i, j, 6) < 0.24) continue; // 缺一颗，四周的就长大些：大大小小才不像鱼鳞
        const big = 0.6 + 0.85 * rnd(i, j, 5);
        const dx = (x - (i + 0.5 + (rnd(i, j, 1) - 0.5) * 0.9 + (j % 2) * 0.4) * cellW) / (cellW * big);
        const dy = (y - (j + 0.5 + (rnd(i, j, 2) - 0.5) * 0.8) * cellH) / (cellH * big);
        const turn = rnd(i, j, 4) * 3.14;
        let d = 0;
        for (let k = 0; k < 5; k++) d = Math.max(d, Math.cos(turn + k * 1.257) * dx + Math.sin(turn + k * 1.257) * dy);
        d = d * 0.5 + Math.hypot(dx, dy) * 0.5; // 半是棱角半是圆：风化的疙瘩石
        if (d < f1) [f2, f1, id, ox, oy] = [f1, d, rnd(i, j, 3), dx, dy];
        else if (d < f2) f2 = d;
      }
    }
    return [f2 - f1, id, ox, oy];
  };
  const slope = Math.hypot(h, len);
  return surface((u, v, p) => {
    const e = u * 2 - 1;
    const half = 1.55 + 1.6 * v ** 0.9;
    const x = e * half;
    const along = v * slope;
    const wx = 0.05 * Math.sin(along * 7 + x * 2) + 0.025 * Math.sin(along * 17 - x * 5);
    const [gap, id, ox, oy] = cell(x + 50 + wx, along + 50 + 0.05 * Math.sin(x * 8 + along * 3));
    // 一颗石头：缝边陡起来，顶面朝各自的方向歪着，尖在上头
    const top = 0.62 + (id - 0.5) * 0.7 * ox - 0.32 * oy;
    const pit = Math.max(0, Math.sin(x * 13 + 5 * id + 1.7 * Math.sin(along * 9)) * Math.sin(along * 15 + 9 * id) - 0.35);
    let lump = (0.1 + 0.3 * id) * Math.min(1, gap * 1.7) ** 0.6 * Math.max(0.15, top) - 0.09 * pit + 0.02 * Math.sin(x * 31 + along * 9) * Math.sin(along * 27 + x * 5);
    // 几大块石头的拼缝：两道横的，竖的上下错开
    const row = along < slope * 0.3 ? 0 : along < slope * 0.64 ? 1 : 2;
    const seam = Math.min(Math.abs(along - slope * 0.3), Math.abs(along - slope * 0.64), ...[[-0.5, 0.72], [-1.15, 0.12, 1.3], [-1.9, -0.62, 0.55, 1.75]][row].map((s) => Math.abs(x - s)));
    lump = Math.max(-0.03, lump) * Math.min(1, 0.25 + seam * 9);
    const fall = 1 - 0.28 * Math.abs(e) ** 3;
    // 坡面：上头陡、下头缓；石头顺着坡面往外、往上鼓
    p.set(x + (id - 0.5) * 0.06, Math.max(-0.1, h * (1 - v) ** 1.12 * fall + lump * 0.95), len * v ** 0.92 * (1 - 0.1 * e * e) + lump * 0.8);
  }, 124, 76);
}

/** 石蚌上方的出水盆：半个阔口浅盆，嵌在石壁上 */
export function spoutDish() {
  const g = new THREE.LatheGeometry([[0, -0.1], [0.2, -0.08], [0.32, 0], [0.62, 0.1], [0.8, 0.22], [0.86, 0.27], [0.84, 0.31], [0.76, 0.27], [0.4, 0.16], [0, 0.13]].map(([r, y]) => new THREE.Vector2(r, y)), 28, -Math.PI / 2, Math.PI);
  g.scale(1, 1, 0.86);
  const lip = Array.from({ length: 15 }, (_, i) => {
    const a = ((i + 0.5) / 15) * Math.PI;
    return xf(new THREE.SphereGeometry(1, 6, 5), { x: Math.cos(a) * 0.74, y: 0.13, z: Math.sin(a) * 0.62, ry: Math.PI / 2 - a, rx: 0.55, sx: 0.05, sy: 0.035, sz: 0.17 });
  });
  return merge([g, ...lip]);
}

/** 墙顶的雕饰（底边 y = 0）：当中一块、两边各一片矮的，边上都卷成涡；正中倒垂一只贝壳，压着线脚一只心形团窠 */
export function shellCrest() {
  const mir = (half) => [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])];
  const parts = [];
  const body = [[0, 1.16], [0.45, 1.2], [0.86, 1.33], [1.02, 1.2], [1.24, 1.1], [1.46, 1.08], [1.5, 0.98], [1.32, 0.84], [1.2, 0.62], [1.19, 0.4], [1.3, 0.2], [1.36, 0]];
  parts.push(extrudeOutline(mir(body), 0.5, { bevel: 0.03 }));
  const edge = (pts, z, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, z)), false, 'catmullrom', 0.3), pts.length * 5, r, 6, false);
  const wing = [[1.2, 0], [1.24, 0.72], [1.5, 0.78], [1.85, 0.8], [2.14, 0.88], [2.24, 0.78], [2.1, 0.6], [2.02, 0.38], [2.08, 0.16], [2.22, 0]];
  const curl = (x, y, r, rot, dir) => xf(extrudeOutline(spiralBand(0, 0, r, r * 0.2, 1.7, r * 0.3, rot, dir, 26), 0.56), { x, y });
  for (const s of [-1, 1]) {
    parts.push(extrudeOutline((s > 0 ? wing : wing.map(([x, y]) => [-x, y]).reverse()), 0.36, { bevel: 0.03 }));
    const f = (pts) => pts.map(([x, y]) => [s * x, y]);
    parts.push(edge(f([[0, 1.16], [0.45, 1.2], [0.86, 1.33], [1.02, 1.2], [1.24, 1.1], [1.46, 1.08]]), 0.25, 0.05));
    parts.push(edge(f([[1.4, 0.94], [1.27, 0.8], [1.17, 0.6], [1.17, 0.4], [1.3, 0.2]]), 0.25, 0.045));
    parts.push(edge(f([[1.3, 0.74], [1.6, 0.76], [1.9, 0.8], [2.14, 0.87]]), 0.18, 0.04));
    parts.push(edge(f([[2.12, 0.66], [2.02, 0.45], [2.04, 0.22], [2.16, 0.08]]), 0.18, 0.04));
    parts.push(curl(s * 1.5, 1.0, 0.15, s > 0 ? Math.PI / 2 : Math.PI / 2, -s), curl(s * 1.42, 0.2, 0.18, -Math.PI / 2, s), curl(s * 2.2, 0.77, 0.12, Math.PI / 2, -s), curl(s * 2.2, 0.12, 0.12, -Math.PI / 2, s));
    // 两侧的卷叶
    for (const [x, y, r, k] of [[0.62, 0.62, 0.7, 1], [0.78, 0.5, 1.2, 0.85], [0.86, 0.36, 1.7, 0.7], [0.7, 0.3, 2.3, 0.6]]) parts.push(xf(new THREE.SphereGeometry(1, 7, 5), { x: s * x, y, z: 0.27, rz: -s * r, sx: 0.06 * k, sy: 0.2 * k, sz: 0.045 }));
  }
  parts.push(xf(shellFan(0.66, 0.16, 8), { y: 1.1, z: 0.25, rz: Math.PI }));
  // 心形团窠：一圈圆边，上头两只小涡，里头凹进去、刻着放射的瓣
  const [HY, HZ] = [-0.12, 0.62]; // 团窠压在线脚前头
  parts.push(xf(new THREE.TorusGeometry(0.42, 0.075, 8, 30), { y: HY, z: HZ }), xf(new THREE.TorusGeometry(0.31, 0.035, 6, 26), { y: HY, z: HZ + 0.02 }));
  parts.push(xf(new THREE.CylinderGeometry(0.44, 0.44, 0.5, 26).rotateX(Math.PI / 2), { y: HY, z: HZ - 0.28 }));
  for (let i = 0; i < 12; i++) parts.push(xf(new THREE.SphereGeometry(1, 6, 5), { x: Math.cos((i / 12) * 6.283) * 0.15, y: HY + Math.sin((i / 12) * 6.283) * 0.15, z: HZ - 0.03, rz: (i / 12) * 6.283 - Math.PI / 2, sx: 0.035, sy: 0.12, sz: 0.03 }));
  for (const s of [-1, 1]) parts.push(xf(extrudeOutline(spiralBand(0, 0, 0.12, 0.024, 1.7, 0.036, Math.PI / 2, s, 26), 0.2), { x: s * 0.13, y: HY + 0.42, z: HZ }));
  return merge(parts);
}
