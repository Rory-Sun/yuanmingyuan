import * as THREE from 'three';
import { extrudeOutline, lathe, merge } from './kit.js';

/**
 * 华表的三件：八角须弥座、盘龙柱身、云板和承露盘（顶上的蹲兽借 beast.js 的石兽）。通高 8 米、座高 1.24 米有实物的数；
 * 龙怎么盘、云纹怎么分布、云板的轮廓都照一般清代华表来，不是照原物描的。
 */
const [Y0, Y1] = [1.24, 6.76]; // 柱身从哪儿到哪儿
const R = 0.42;
const C = Math.PI * 2 * R; // 柱身展开的宽
const wrap = (s) => s - C * Math.round(s / C);
const ease = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function huabiaoBase() {
  const g = lathe([[0, 0], [1.2, 0], [1.2, 0.2], [1.1, 0.24], [1.1, 0.36], [0.94, 0.48], [0.9, 0.5], [0.9, 0.78], [0.94, 0.8], [1.08, 0.92], [1.08, 1.06], [1.02, 1.08], [1.02, 1.24], [0, 1.24]], 8).toNonIndexed();
  g.rotateY(Math.PI / 8);
  g.computeVertexNormals(); // 八个面是平的
  return g;
}

/** 柱身：把圆柱面摊平成 (s 横, y 竖)，算每一点的浮雕鼓出多高 */
export function huabiaoShaft() {
  const TURN = 1.27; // 龙身每升高一米横着走多远：上下盘两圈多
  const mid = (y) => TURN * y + 0.22 * Math.sin(y * 2.7);
  const HEAD = 6.02;
  const TAIL = 1.75;
  const leg = (y, side) => {
    // 一条腿：从龙身上伸出去，折一下，脚上三个爪
    const [a, b, c] = [[mid(y), y], [mid(y) + side * 0.3, y + 0.2], [mid(y) + side * 0.5, y + 0.02]];
    const seg = [[a, b, 0.075, 0.055], [b, c, 0.055, 0.04]];
    for (const k of [-1, 0, 1]) seg.push([c, [c[0] + side * (0.13 - Math.abs(k) * 0.03), c[1] - 0.05 + k * 0.1], 0.032, 0.012]);
    return seg;
  };
  const limbs = [...leg(2.7, 1), ...leg(3.15, -1), ...leg(4.65, 1), ...leg(5.1, -1),
    [[mid(HEAD) - 0.02, HEAD + 0.1], [mid(HEAD) - 0.24, HEAD + 0.36], 0.04, 0.018], [[mid(HEAD) + 0.08, HEAD + 0.12], [mid(HEAD) - 0.04, HEAD + 0.42], 0.04, 0.018]]; // 四条腿、两只角
  const lumps = [[0, 0, 0.25, 0.21, 0.16], [0.25, 0.0, 0.18, 0.085, 0.15], [0.22, -0.14, 0.15, 0.05, 0.12], [0.12, 0.11, 0.075, 0.06, 0.19], [0.4, 0.045, 0.06, 0.055, 0.165], [-0.22, -0.02, 0.13, 0.1, 0.12], [-0.2, -0.17, 0.13, 0.09, 0.11], [-0.24, 0.12, 0.12, 0.08, 0.11]]; // 头：额、张开的上下颚、眼、鼻、腮后三绺鬃
  const clouds = [];
  for (let i = 0; i < 40; i++) {
    const y = Y0 + 0.2 + (i / 40) * (Y1 - Y0 - 0.35);
    const s = (i * 0.618034 * C * 1.7) % C;
    const d = Math.abs(wrap(s - mid(y))) / 1.6;
    if (d > 0.3 || y < TAIL || y > HEAD + 0.45) clouds.push([s, y, i % 2 ? 1 : -1]);
  }
  const relief = (s, y) => {
    let h = 0;
    for (const [cs, cy, sd] of clouds) {
      // 一朵云：当中一个卷，两旁各一个小的，后面拖一条尾
      if (Math.abs(y - cy) > 0.2) continue;
      const u = wrap(s - cs) * sd;
      if (Math.abs(u) > 0.5) continue;
      for (const [du, dy, r] of [[0, 0, 0.16], [0.19, -0.06, 0.1], [-0.18, -0.07, 0.095]]) {
        const [p, q] = [u - du, y - cy - dy];
        const m = Math.hypot(p, q);
        if (m < r) h = Math.max(h, 0.058 * ease(r, r * 0.82, m) * (0.55 + 0.45 * Math.cos(m * 72 + Math.atan2(q, p))));
      }
      if (u < -0.12 && u > -0.48) h = Math.max(h, 0.045 * ease(0.045, 0.018, Math.abs(y - cy + 0.1 + (u + 0.12) * 0.25)));
    }
    if (y > TAIL && y < HEAD + 0.1) {
      const slope = TURN + 0.594 * Math.cos(y * 2.7);
      const n = Math.sqrt(1 + slope * slope);
      const d = wrap(s - mid(y)) / n;
      const w = 0.05 + 0.13 * ease(TAIL, TAIL + 1.1, y) - 0.03 * ease(HEAD - 0.6, HEAD, y);
      if (Math.abs(d) < w) {
        const t = (y + slope * wrap(s - mid(y))) / n + (y - TAIL) * (n - 1 / n); // 顺着身子走了多远
        const body = 0.12 * Math.sqrt(1 - (d / w) ** 4);
        const scale = 0.016 * Math.abs(Math.sin(t * 24) * Math.cos((d / w) * 5));
        const fin = Math.abs(d + w * 0.55) < 0.032 ? 0.045 * (0.5 + 0.5 * Math.sin(t * 42)) : 0;
        h = Math.max(h, body + scale + fin);
      }
    }
    for (const [a, b, ra, rb] of limbs) {
      const [ps, py] = [wrap(s - a[0]), y - a[1]];
      const [ds, dy] = [b[0] - a[0], b[1] - a[1]];
      const t = Math.min(1, Math.max(0, (ps * ds + py * dy) / (ds * ds + dy * dy)));
      const m = Math.hypot(ps - ds * t, py - dy * t) / (ra + (rb - ra) * t);
      if (m < 1) h = Math.max(h, 0.1 * Math.sqrt(1 - m * m) * (0.75 + 0.25 * (1 - t)));
    }
    if (y > HEAD - 0.35) for (const [ds, dy, rs, ry, top] of lumps) {
      const m = Math.hypot(wrap(s - mid(HEAD) - ds) / rs, (y - HEAD - dy) / ry);
      if (m < 1) h = Math.max(h, top * Math.sqrt(1 - m * m));
    }
    return h;
  };
  const [NS, NY] = [112, 216];
  const pos = [];
  const idx = [];
  for (let j = 0; j <= NY; j++) {
    const y = Y0 + (j / NY) * (Y1 - Y0);
    const r0 = 0.445 - 0.045 * (j / NY); // 往上略收
    for (let i = 0; i < NS; i++) {
      const a = (i / NS) * Math.PI * 2;
      const r = r0 + relief(a * R, y);
      pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
      if (j === NY) continue;
      const [p, q] = [j * NS + i, j * NS + ((i + 1) % NS)];
      idx.push(p, q, q + NS, p, q + NS, p + NS);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 云板：一整片横穿柱身，一头长一头短，边上是一朵朵云头；顶上仰莲托着承露盘。蹲兽坐在 y = 7.16 */
export function huabiaoTop() {
  const edge = (sgn, L, from, to, step) => {
    const out = [];
    for (let i = from; i !== to + step; i += step) {
      const t = i / 48;
      const half = (0.3 - 0.12 * t + 0.055 * Math.abs(Math.sin(t * Math.PI * 4))) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.84) / 0.16) ** 2));
      out.push([L * t, 0.16 * t * t + sgn * half]);
    }
    return out;
  };
  const pts = [...edge(1, -1.35, 48, 0, -1), ...edge(1, 1.95, 1, 48, 1), ...edge(-1, 1.95, 47, 0, -1), ...edge(-1, -1.35, 1, 47, 1)];
  const parts = [extrudeOutline(pts, 0.18, { bevel: 0.03 }).translate(0, 5.72, 0)];
  for (const s of [-1, 1]) for (const [x, y, r, a] of [[0.76, 0.05, 0.13, 0.6], [1.18, 0.04, 0.12, 2.2], [1.58, 0.13, 0.1, 0.4], [-0.74, 0.05, 0.12, 2.6], [-1.08, 0.1, 0.1, 0.8]]) {
    parts.push(new THREE.TorusGeometry(r, 0.026, 5, 14, 5).rotateZ(a).translate(x, 5.72 + y, s * 0.09), new THREE.SphereGeometry(0.04, 8, 6).translate(x, 5.72 + y, s * 0.09));
  }
  parts.push(lathe([[0.3, 6.7], [0.47, 6.72], [0.47, 6.8], [0.4, 6.84], [0.44, 6.9], [0.6, 7.0], [0.68, 7.02], [0.68, 7.1], [0.6, 7.16], [0, 7.16]], 24));
  for (let i = 0; i < 12; i++) parts.push(new THREE.SphereGeometry(0.13, 8, 6).scale(1, 1.05, 0.4).rotateX(0.7).translate(0, 6.92, 0.52).rotateY((i / 12) * Math.PI * 2));
  return merge(parts);
}
