import * as THREE from 'three';
import { extrudeOutline, merge, xf } from './kit.js';
import { mirrorX } from './classical.js';

// 门窗洞里嵌的两样东西：养雀笼正门的铁花门，五竹亭四壁的彩色玻璃花格。都是 2026 年 12 月 25 日对着铜版画做的。
//   铁花门（《养雀笼东面》）：两扇，每扇四周一圈小圆环、两环之间夹一个小十字；上半当中从顶上垂下一束花叶、底下一只双耳瓶，
//     一道横带，下半一株琴形的卷草，最下一道圆环带；门头半圆形的气窗分三圈 —— 外圈圆环、中圈一片片叶子、里圈一只花篮。
//   玻璃花格（《竹亭北面》）：每面墙是一块块带框的花格，当中一大块六角形（廊子上是圆形）的玻璃，上下各有小圆窗，其余满是细密的斜格；门洞的上沿是垂花形的。
//     画没有颜色，玻璃是什么颜色、哪块配哪块，都是我定的。

/** 一条铁：沿折线走，断面是个扁三角（正面一道脊，会接到一线高光） */
function wire(pts, w = 0.026, d = 0.03, w1 = w) {
  const n = pts.length;
  const L = [];
  const R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const c = pts[Math.min(n - 1, i + 1)];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const k = (w + ((w1 - w) * i) / (n - 1)) / 2;
    const nx = (-(c[1] - a[1]) / l) * k;
    const ny = ((c[0] - a[0]) / l) * k;
    L.push([pts[i][0] + nx, pts[i][1] + ny, 0]);
    R.push([pts[i][0] - nx, pts[i][1] - ny, 0]);
  }
  const pos = [];
  const quad = (a, b, c, e) => pos.push(...a, ...b, ...c, ...a, ...c, ...e);
  for (let i = 0; i < n - 1; i++) {
    const m0 = [pts[i][0], pts[i][1], d];
    const m1 = [pts[i + 1][0], pts[i + 1][1], d];
    quad(R[i], R[i + 1], m1, m0);
    quad(m0, m1, L[i + 1], L[i]);
    quad(L[i], L[i + 1], R[i + 1], R[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
const curve = (pts, n = 16) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(n).map((p) => [p.x, p.y]);
/** 卷头：从 (x, y) 为心、半径 r 的地方往里转 turns 圈 */
const curl = (x, y, r, a0, dir, turns = 1.3, w = 0.026) => {
  const n = Math.round(turns * 14);
  return wire(Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + dir * (i / n) * turns * Math.PI * 2;
    const q = r * (1 - 0.82 * (i / n));
    return [x + Math.cos(a) * q, y + Math.sin(a) * q];
  }), w, 0.03, w * 0.6);
};
/** 一个环；rx、ry 不等就是椭圆 */
const link = (x, y, rx, ry = rx, rot = 0, t = 0.011) => xf(new THREE.TorusGeometry(1, t / Math.min(rx, ry), 3, 12), { x, y, z: 0.012, rz: rot, sx: rx, sy: ry, sz: 1.2 * Math.min(rx, ry) });
const bar = (x0, y0, x1, y1, d = 0.05) => new THREE.BoxGeometry(x1 - x0, y1 - y0, d).translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
const both = (g) => [g, mirrorX(g)];
/** 正反两张片，隔开 d */
const twoFace = (g, d) => merge([xf(g, { z: d / 2 }), xf(g, { ry: Math.PI, z: -d / 2 })]);
const card = (w, h, d) => twoFace(new THREE.PlaneGeometry(w, h), d);
/** 一根细条，沿 x 走：两头总是插在别的东西里，不封口 */
const slat = (len, h, d) => {
  const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1, true).toNonIndexed();
  g.rotateY(Math.PI / 4).rotateZ(Math.PI / 2).scale(len, h, d);
  g.computeVertexNormals();
  return g;
};
/** 一片叶：根在 (x, y)，朝 a 的方向长 l */
const leaf = (x, y, a, l, w) => {
  const pos = [];
  const N = 6;
  const at = (i) => [w * Math.sin(Math.PI * (i / N) ** 0.75), (l * i) / N]; // 靠根的一头宽，往尖上收
  for (let i = 0; i < N; i++) {
    const [w0, y0] = at(i);
    const [w1, y1] = at(i + 1);
    for (const s of [1, -1]) {
      const q = [[0, y0, 0.026], [s * w0, y0, 0.004], [s * w1, y1, 0.004], [0, y1, 0.026]];
      for (const k of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) pos.push(...q[k]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return xf(g, { x, y, rz: a - Math.PI / 2 });
};
const flower = (x, y, r) => [link(x, y, r, r, 0, 0.012), xf(new THREE.SphereGeometry(r * 0.5, 6, 4), { x, y, z: 0.016, sz: 0.6 }), ...Array.from({ length: 6 }, (_, i) => leaf(x + Math.cos(i * 1.047) * r * 0.5, y + Math.sin(i * 1.047) * r * 0.5, i * 1.047, r * 0.75, r * 0.24))];

/** 一扇门：左下角在原点，宽 W 高 H */
function gateLeaf(W, H) {
  const gilt = [];
  const parts = [bar(0, 0, 0.05, H), bar(W - 0.05, 0, W, H), bar(0, 0, W, 0.06), bar(0, H - 0.06, W, H)];
  const m = 0.2; // 四周一圈环带的宽（连外框）
  const mid = H * 0.42;
  for (const [x0, y0, x1, y1] of [[m, m, W - m, mid - 0.09], [m, mid + 0.09, W - m, H - m]]) parts.push(bar(x0 - 0.028, y0 - 0.028, x0, y1 + 0.028, 0.04), bar(x1, y0 - 0.028, x1 + 0.028, y1 + 0.028, 0.04), bar(x0, y0 - 0.028, x1, y0, 0.04), bar(x0, y1, x1, y1 + 0.028, 0.04));
  // 环带：两个环一组，组与组之间一个小十字
  const row = (x0, y0, x1, y1, r) => {
    const L = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.round(L / (r * 5.4)));
    const [ux, uy] = [(x1 - x0) / L, (y1 - y0) / L];
    for (let i = 0; i < n; i++) {
      const c = ((i + 0.5) / n) * L;
      for (const s of [-1, 1]) parts.push(link(x0 + ux * (c + s * r * 1.06), y0 + uy * (c + s * r * 1.06), r));
      if (i) {
        const [px, py] = [x0 + (ux * L * i) / n, y0 + (uy * L * i) / n];
        parts.push(bar(px - 0.036, py - 0.008, px + 0.036, py + 0.008, 0.025), bar(px - 0.008, py - 0.036, px + 0.008, py + 0.036, 0.025));
      }
    }
  };
  const e = (0.05 + m - 0.028) / 2;
  row(e, m, e, H - m, 0.05);
  row(W - e, m, W - e, H - m, 0.05);
  row(m, e + 0.005, W - m, e + 0.005, 0.05);
  row(m, H - e - 0.005, W - m, H - e - 0.005, 0.05);
  row(m, mid, W - m, mid, 0.048);
  const cx = W / 2;
  const hw = W / 2 - m; // 门心的半宽
  // 上半：顶上垂下来的一束花叶
  const T = H - m;
  const at = (g) => xf(g, { x: cx });
  for (let i = 0; i < 7; i++) gilt.push(at(leaf(0, T - 0.03, -Math.PI / 2 + (i - 3) * 0.36, 0.3 - Math.abs(i - 3) * 0.03, 0.04)));
  for (const g of both(wire(curve([[0.04, T - 0.03], [hw * 0.55, T - 0.12], [hw * 0.8, T - 0.32], [hw * 0.62, T - 0.5]], 14), 0.024))) parts.push(at(g));
  for (const g of both(curl(hw * 0.5, T - 0.48, 0.075, 0, -1, 1.2, 0.022))) parts.push(at(g));
  parts.push(at(wire([[0, T - 0.3], [0, T - 0.58]], 0.022)));
  gilt.push(...flower(0, T - 0.62, 0.06).map(at));
  // 双耳瓶，瓶口插着三枝
  const B = mid + 0.09;
  const v = [[0.13, B + 0.02], [0.13, B + 0.05], [0.05, B + 0.08], [0.05, B + 0.12], [0.13, B + 0.2], [0.17, B + 0.31], [0.13, B + 0.41], [0.07, B + 0.46], [0.07, B + 0.5], [0.12, B + 0.54]];
  gilt.push(at(extrudeOutline([...v, ...v.map(([x, y]) => [-x, y]).reverse()], 0.03)));
  for (const x of [-0.08, 0, 0.08]) gilt.push(at(wire(curve([[x * 0.6, B + 0.14], [x * 1.25, B + 0.3], [x * 0.7, B + 0.44]], 6), 0.018, 0.045)));
  for (const g of both(wire(curve([[0.11, B + 0.5], [0.22, B + 0.5], [0.25, B + 0.38], [0.16, B + 0.27]], 12), 0.022))) gilt.push(at(g));
  parts.push(at(wire([[0, B + 0.54], [0, B + 0.76]], 0.02)));
  gilt.push(...flower(0, B + 0.8, 0.05).map(at));
  for (const g of both(wire(curve([[0.03, B + 0.54], [0.1, B + 0.68], [hw * 0.72, B + 0.72]], 10), 0.02))) parts.push(at(g));
  for (const g of both(curl(hw * 0.7, B + 0.65, 0.07, Math.PI / 2, -1, 1.2, 0.02))) parts.push(at(g));
  for (const a of [0.5, 1.15]) for (const g of both(leaf(0.07, B + 0.6, a, 0.15, 0.028))) gilt.push(at(g));
  // 下半：一株琴形的卷草
  const h2 = mid - 0.09 - m;
  const y = (t) => m + h2 * t;
  for (const g of both(wire(curve([[0.03, y(0.04)], [hw * 0.78, y(0.12)], [hw * 0.88, y(0.36)], [hw * 0.4, y(0.6)], [hw * 0.42, y(0.82)], [hw * 0.72, y(0.9)]], 26), 0.03))) parts.push(at(g));
  for (const g of both(curl(hw * 0.7, y(0.8), h2 * 0.1, Math.PI / 2, -1, 1.35))) parts.push(at(g));
  for (const g of both(curl(hw * 0.42, y(0.3), h2 * 0.13, 0, 1, 1.4))) parts.push(at(g));
  for (const g of both(leaf(hw * 0.5, y(0.55), 0.9, 0.17, 0.03))) gilt.push(at(g));
  parts.push(at(wire([[0, y(0.02)], [0, y(0.62)]], 0.026)));
  gilt.push(...flower(0, y(0.72), 0.07).map(at));
  for (const a of [0.55, 1.05]) for (const g of both(leaf(0, y(0.3), a, 0.17, 0.028))) gilt.push(at(g));
  return [merge(parts), merge(gilt)];
}

/** 养雀笼正门：洞口宽 w、总高 h（上头是半圆），原点在洞口底边正中，铁花朝 +z。返回 { iron 铁条, gilt 描金的花叶瓶篮 } */
export function ironGate(w = 2.4, h = 4.4) {
  const R = w / 2;
  const sy = h - R;
  const TB = 0.2; // 门扇和气窗之间的横楣
  const W = R - 0.045;
  const H = sy - TB - 0.03;
  const [one, two] = gateLeaf(W, H).map((g) => xf(g, { x: 0.02, y: 0.03 }));
  const gilt = [two, mirrorX(two)];
  const parts = [one, mirrorX(one), bar(-R, sy - TB, R, sy - TB + 0.05, 0.08), bar(-R, sy - 0.05, R, sy, 0.08)];
  for (let i = 0; i < 12; i++) parts.push(link(-R + ((i + 0.5) / 12) * w, sy - TB / 2, 0.08, 0.042));
  // 气窗：外圈环，中圈叶，里圈花篮
  const hoop = (r, t) => wire(Array.from({ length: 33 }, (_, i) => [Math.cos((i / 32) * Math.PI) * r, sy + Math.sin((i / 32) * Math.PI) * r]), t, 0.04);
  const [r1, r2, r3] = [R - 0.03, R * 0.8, R * 0.56];
  parts.push(hoop(r1, 0.05), hoop(r2, 0.034), hoop(r3, 0.034));
  for (let i = 0; i < 15; i++) {
    const a = ((i + 0.5) / 15) * Math.PI;
    const r = (r1 + r2) / 2;
    parts.push(link(Math.cos(a) * r, sy + Math.sin(a) * r, 0.105, 0.075, a + Math.PI / 2));
  }
  for (let i = 0; i < 17; i++) {
    const a = ((i + 0.5) / 17) * Math.PI;
    gilt.push(leaf(Math.cos(a) * (r3 + 0.015), sy + Math.sin(a) * (r3 + 0.015), a, r2 - r3 - 0.03, 0.05));
  }
  const b = [[0.16, sy + 0.03], [0.25, sy + 0.2], [0.27, sy + 0.23]];
  gilt.push(extrudeOutline([...b, ...b.map(([x, y]) => [-x, y]).reverse()], 0.03));
  for (const [x, y, r] of [[-0.17, 0.28, 0.06], [0, 0.31, 0.075], [0.17, 0.28, 0.06], [-0.09, 0.42, 0.055], [0.09, 0.42, 0.055]]) gilt.push(...flower(x, sy + y, r));
  parts.push(...both(wire(curve([[0.18, sy + 0.05], [r3 * 0.7, sy + 0.06], [r3 * 0.82, sy + 0.2]], 10), 0.024)), ...both(curl(r3 * 0.68, sy + 0.2, 0.09, 0, 1, 1.3)));
  const made = { iron: merge(parts), gilt: merge(gilt) };
  for (const g of Object.values(made)) g.userData.errs = [0, 0.016, 0.045, 0.13, 0.24, 0.5];
  return made;
}

// ---------------------------------------------------------------- 彩色玻璃
// 颜色是线性值，压得很深：玻璃从亮处往暗处看是深的，只在反天光的一角发亮
const GLASS = {
  pale: [0.13, 0.155, 0.135],
  aqua: [0.03, 0.088, 0.09],
  green: [0.026, 0.074, 0.036],
  amber: [0.17, 0.082, 0.016],
  ruby: [0.115, 0.011, 0.014],
  cobalt: [0.016, 0.034, 0.105],
};

/** 多边形按矩形（中心在 0，半宽 a，高 0…h）裁掉外面的 */
function clip(poly, a, h) {
  for (const [nx, ny, c] of [[1, 0, a], [-1, 0, a], [0, 1, h], [0, -1, 0]]) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const dp = c - nx * p[0] - ny * p[1];
      const dq = c - nx * q[0] - ny * q[1];
      if (dp >= 0) out.push(p);
      if (dp >= 0 !== dq >= 0) out.push([p[0] + ((q[0] - p[0]) * dp) / (dp - dq), p[1] + ((q[1] - p[1]) * dp) / (dp - dq)]);
    }
    poly = out;
  }
  return poly;
}

/**
 * 一块花格：宽 w 高 h，底边在 y = 0。medals 是嵌的大块玻璃 [x, y, 半径, 几条边, 芯的颜色, 边的颜色]。
 * 返回 { bars, glass }：竹条（配 bamboo），玻璃（带顶点色，配 glassColor）
 */
function lattice(w, h, medals, frames, cell = 0.17) {
  const a = w / 2;
  const bars = [];
  const lite = []; // 十几米外用的简版：条和圈都只剩正反两张片，小圆窗里的分瓣不画
  const near = { pos: [], nor: [], col: [] }; // 玻璃
  const far = { pos: [], nor: [], col: [] }; // 同上，十几米外用：嵌的大块只画朝外的一面，圆的少一半边
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.07;
  const pane = (poly, c, z, rough = poly) => {
    if (poly.length < 3) return;
    const [tx, ty] = [rnd(), rnd()]; // 每块玻璃都装得略有些歪：反的光一块和一块不一样；手工吹的玻璃，深浅也不一样
    const lum = 1 + rnd() * 9;
    const put = (to, q, s) => {
      for (let i = 1; i < q.length - 1; i++) {
        for (const p of s > 0 ? [q[0], q[i], q[i + 1]] : [q[0], q[i + 1], q[i]]) {
          to.pos.push(p[0], p[1], s * z);
          to.nor.push(tx, ty, s);
          to.col.push(c[0] * lum, c[1] * lum, c[2] * lum);
        }
      }
    };
    put(near, poly, 1);
    if (z) put(near, poly, -1); // 斜格的小块只做一片（材质两面都画）；嵌的大块要压在它前头，正反各一片
    put(far, rough, 1);
  };
  const inside = (x, y, k = 1) => medals.some(([mx, my, r]) => Math.hypot(x - mx, y - my) < r * k);
  // 斜格的小块玻璃：左右对称的一套配色
  const D = cell * Math.SQRT1_2;
  const n = Math.ceil((w + h) / cell) + 2;
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const cx = (i - j) * D;
      const cy = h / 2 + (i + j) * D;
      if (Math.abs(cx) > a + D || cy < -D || cy > h + D || inside(cx, cy, 0.8)) continue;
      const k = (((i + j) % 4) + 4) % 4;
      const c = k === 0 ? GLASS.pale : k === 2 ? (Math.abs(i - j) % 4 === 0 ? GLASS.amber : GLASS.green) : GLASS.aqua;
      pane(clip([[cx, cy - D], [cx + D, cy], [cx, cy + D], [cx - D, cy]], a, h), c, 0);
    }
  }
  // 斜条：遇到大块玻璃就断开
  for (const s of [1, -1]) {
    for (let i = -n; i <= n; i++) {
      const y0 = h / 2 + (2 * i + 1) * D; // 过 (0, y0)、斜率 s 的一条
      let run = null;
      const flush = (x) => {
        if (run !== null && x - run > 0.05) {
          const len = (x - run) * Math.SQRT2;
          const at = { x: (x + run) / 2, y: y0 + (s * (x + run)) / 2, rz: (s * Math.PI) / 4 };
          bars.push(xf(slat(len, 0.018, 0.028), at));
          lite.push(xf(card(len, 0.018, 0.028), at));
        }
        run = null;
      };
      const steps = 60;
      for (let q = 0; q <= steps; q++) {
        const x = -a + (q / steps) * w;
        const y = y0 + s * x;
        if (y >= 0 && y <= h && !inside(x, y, 0.97)) {
          if (run === null) run = x;
        } else flush(x);
      }
      flush(a);
    }
  }
  // 大块玻璃：一圈边、一个芯，外面箍一道框
  for (const [mx, my, r, sides, core, edge] of medals) {
    const ringAt = (k) => Array.from({ length: sides }, (_, i) => {
      const t = ((i + 0.5) / sides) * Math.PI * 2;
      return [mx + Math.cos(t) * r * k, my + Math.sin(t) * r * k];
    });
    const [O, I] = [ringAt(1), ringAt(0.62)];
    const big = r > 0.17; // 小圆窗的芯是整块的，不再分瓣
    // 芯：当中一小块，四周一圈瓣，不是整块的
    const C = ringAt(0.26);
    const petals = sides > 8 ? sides / 2 : sides;
    const step = sides / petals;
    const few = (ring) => ring.filter((_, i) => i % step === 0);
    if (big) pane(C, GLASS[edge], 0.012, few(C));
    else pane(I, GLASS[core], 0.012, few(I));
    for (let i = 0; i < sides; i += step) {
      const ids = Array.from({ length: step + 1 }, (_, q) => (i + q) % sides);
      const petal = (A, B, c) => pane([...ids.map((q) => A[q]), ...ids.map((q) => B[q]).reverse()], c, 0.012, [A[i], A[ids[step]], B[ids[step]], B[i]]);
      petal(O, I, GLASS[(i / step) % 2 ? 'pale' : edge]);
      if (big) petal(I, C, GLASS[core]);
    }
    for (const [k, t] of big ? [[1, 0.024], [0.62, 0.012], [0.26, 0.008]] : [[1, 0.024], [0.62, 0.012]]) bars.push(xf(new THREE.TorusGeometry(r * k, t, k === 1 ? 4 : 3, sides), { x: mx, y: my, rz: Math.PI / sides }));
    for (const [k, t] of big ? [[1, 0.024], [0.62, 0.012]] : [[1, 0.024]]) {
      const flat = xf(new THREE.RingGeometry(r * k - t, r * k + t, sides, 1), { rz: Math.PI / sides });
      lite.push(xf(flat, { x: mx, y: my, z: t }), xf(mirrorX(xf(flat, { ry: Math.PI })), { x: mx, y: my, z: -t }));
    }
    const from = big ? 0.26 : 0.62;
    for (let i = 0; i < sides; i += step) bars.push(xf(slat(r * (1 - from), 0.012, 0.032).translate((r * (1 + from)) / 2, 0, 0), { rz: ((i + 0.5) / sides) * Math.PI * 2, x: mx, y: my }));
  }
  for (const [x0, y0, x1, y1] of [[-a, 0, a, h], ...frames]) {
    for (const [p, q, u, v] of [[x0, y0, x0 + 0.045, y1], [x1 - 0.045, y0, x1, y1], [x0, y0, x1, y0 + 0.045], [x0, y1 - 0.045, x1, y1]]) {
      bars.push(bar(p, q, u, v, 0.06));
      lite.push(xf(card(u - p, v - q, 0.06), { x: (p + u) / 2, y: (q + v) / 2 }));
    }
  }
  const sheet = ({ pos, nor, col }) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.normalizeNormals();
    return g;
  };
  const glass = sheet(near);
  glass.userData.lite = { geo: sheet(far), err: 0.016 };
  const frame = merge(bars);
  frame.userData.lite = { geo: merge(lite), err: 0.016 }; // 条细而密，十几米外就换简版（见 pieces.js 的 geo）
  return { bars: frame, glass };
}

/** 亭子的一块：当中一大块六角，上下各一只小圆窗、四角各一只更小的 */
export function pavilionPanel(w, h, tone = 0) {
  const [c, e] = tone ? ['ruby', 'amber'] : ['cobalt', 'aqua'];
  const r = Math.min(w * 0.36, h * 0.24);
  const s = Math.min(0.15, w * 0.13);
  const medals = [[0, h / 2, r, 6, c, e], [0, h * 0.14, s, 12, 'amber', 'ruby'], [0, h * 0.86, s, 12, 'amber', 'ruby']];
  for (const x of [-1, 1]) for (const y of [0.14, 0.86]) medals.push([x * w * 0.33, h * y, s * 0.72, 12, 'green', 'cobalt']);
  return lattice(w, h, medals, []);
}

/** 廊子的一块：并排三条窄格，每条当中一块圆的，上下各一只小的 */
export function galleryPanel(w, h) {
  const b = w / 3;
  const medals = [];
  const frames = [];
  for (const k of [-1, 0, 1]) {
    medals.push([k * b, h / 2, b * 0.36, 16, k ? 'cobalt' : 'ruby', k ? 'aqua' : 'amber'], [k * b, h * 0.17, b * 0.17, 12, 'amber', 'green'], [k * b, h * 0.83, b * 0.17, 12, 'amber', 'green']);
    frames.push([k * b - b / 2, 0, k * b + b / 2, h]);
  }
  return lattice(w, h, medals, frames, 0.15);
}

/** 门洞上沿的垂花板：底边是三道连着的弧，两头垂得低、当中高 */
export function lambrequin(w, h = 0.62) {
  const pts = [[-w / 2, h], [-w / 2, 0], [-w / 2 + 0.07, 0]];
  const arc = (cx, r, y, n) => {
    for (let i = 0; i <= n; i++) {
      const a = Math.PI - (i / n) * Math.PI;
      pts.push([cx + Math.cos(a) * r, y + Math.sin(a) * r * 0.8]);
    }
  };
  const r1 = w * 0.12;
  const r2 = (w - 0.14 - r1 * 4) / 2;
  arc(-w / 2 + 0.07 + r1, r1, 0.06, 6);
  arc(0, r2, 0.16, 12);
  arc(w / 2 - 0.07 - r1, r1, 0.06, 6);
  pts.push([w / 2 - 0.07, 0], [w / 2, 0], [w / 2, h]);
  return extrudeOutline(pts, 0.06);
}
