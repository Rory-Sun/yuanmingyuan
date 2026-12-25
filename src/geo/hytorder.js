import * as THREE from 'three';
import { extrudeOutline, merge, spiralBand, xf } from './kit.js';
import { mirrorX, rosette, shellFan, urn } from './classical.js';
import { mergeR, panel, plain, skin } from './reliefgeo.js';

// 海晏堂正楼的门窗、壁柱、窗楣、山墙花匾。2026 年 12 月 25 日对着铜版画《海晏堂西面》《海晏堂北面》《海晏堂南面》逐处放大看着做的：
//   壁柱成对，柱身被四道箍分成五截，每截一块花心，柱头是上宽下窄的翻卷板；
//   窗全是方头的，两扇，每扇三列小方格，底下一截裙板；窗楣分三种 —— 端亭是三角楣、两翼是一对翻卷的弧形楣、正中和背面是小卷顶；
//   正门方头，两扇满刻圆花的门，门头一块大盾形花匾一直顶到楼顶的山花里；
//   两头的山墙不开窗：楼上一块双层的八角花匾，楼下一块削角的素面盲板。
// 画上看得出的是轮廓和分格；花心里具体刻什么看不清，用的是浮雕图集里现成的团窠和卷草。
// 约定：背面贴墙（z = 0），朝 +z 凸出；窗楣的原点在窗套顶边的正中，窗套、门套的原点在洞口底边的正中。

const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z + d / 2);
const curve = (pts, n = 18) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(n).map((p) => [p.x, p.y]);
const flip = (pts) => pts.map(([x, y]) => [-x, y]);
/** 右半边的轮廓（从上往下）拼成左右对称的一圈 */
const whole = (half) => [...half, ...flip(half).reverse()];

/** 沿折线走的一条石边：w 宽，d 厚，z 是背面离墙多远；w1 是末端的宽 */
export function ribbon(pts, w, d, z = 0, w1 = w) {
  const L = [];
  const R = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const c = pts[Math.min(n - 1, i + 1)];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const k = (w + ((w1 - w) * i) / (n - 1)) / 2;
    const nx = (-(c[1] - a[1]) / l) * k;
    const ny = ((c[0] - a[0]) / l) * k;
    L.push([pts[i][0] + nx, pts[i][1] + ny]);
    R.push([pts[i][0] - nx, pts[i][1] - ny]);
  }
  return extrudeOutline([...L, ...R.reverse()], d, { bevel: Math.min(0.02, w1 * 0.25, d * 0.25) }).translate(0, 0, z + d / 2);
}
const pair = (g) => [g, mirrorX(g)];
/** 一只卷涡 */
export const scroll = (x, y, r, d, z, a0, dir, turns = 1.4) => extrudeOutline(spiralBand(0, 0, r, r * 0.16, turns, r * 0.42, a0, dir, 26), d).translate(x, y, z + d / 2);

/** 多边形往里收 d（凸角、浅凹角都行）：花匾的框用 */
function inset(pts, d) {
  const n = pts.length;
  let area = 0;
  for (let i = 0; i < n; i++) area += pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1];
  const s = area > 0 ? 1 : -1;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n];
    const c = pts[(i + 1) % n];
    const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1;
    const l2 = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1;
    const n1 = [(-(p[1] - a[1]) / l1) * s, ((p[0] - a[0]) / l1) * s];
    const n2 = [(-(c[1] - p[1]) / l2) * s, ((c[0] - p[0]) / l2) * s];
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    return [p[0] + ((n1[0] + n2[0]) / k) * d, p[1] + ((n1[1] + n2[1]) / k) * d];
  });
}
const ring = (pts, w, d, z) => extrudeOutline(pts, d, { bevel: 0.015, holes: [inset(pts, w).reverse()] }).translate(0, 0, z + d / 2);

/** 带箍的壁柱：五截，每截一块花心；柱头是上宽下窄的翻卷板，当中垂一滴 */
export function bandedPilaster(w = 0.56, p = 0.2, h = 6) {
  const parts = [plain(box(w + 0.14, 0.26, p + 0.07)), plain(box(w, h - 0.26 - 0.9, p, 0, 0.26))];
  const y0 = 0.26;
  const seg = (h - y0 - 0.95) / 5;
  for (let i = 0; i < 5; i++) {
    const y = y0 + i * seg;
    parts.push(plain(box(w + 0.12, 0.15, p + 0.07, 0, y + seg - 0.12)));
    parts.push(panel(w - 0.13, seg - 0.28, 0, y + (seg - 0.12) / 2, p + 0.004, 'cartouche'));
  }
  const cy = h - 0.95;
  const half = [[w / 2 + 0.11, cy + 0.82], [w / 2 + 0.11, cy + 0.7], [w / 2 + 0.04, cy + 0.6], [w / 2 - 0.01, cy + 0.42], [w / 2 - 0.05, cy + 0.2], [w / 2 - 0.03, cy + 0.02]];
  parts.push(plain(extrudeOutline(whole(half), p + 0.12, { bevel: 0.02 }).translate(0, 0, (p + 0.12) / 2)));
  parts.push(plain(xf(new THREE.SphereGeometry(0.085, 7, 5), { y: cy + 0.44, z: p + 0.12, sy: 1.5, sz: 0.6 })));
  for (const g of pair(scroll(w / 2 + 0.01, cy + 0.68, 0.1, p + 0.17, 0, Math.PI * 0.9, -1, 1.1))) parts.push(plain(g));
  parts.push(plain(box(w + 0.23, 0.13, p + 0.2, 0, h - 0.13)));
  return mergeR(parts);
}

/** 方头的窗套：外框、里口一道细线、上角一对耳、窗台；apron 是窗台底下的托花（画上背面的窗都有） */
export function sqSurround(w, h, { t = 0.2, d = 0.2, apron = false } = {}) {
  const r = (a, b, e) => [[-a, -e], [a, -e], [a, b], [-a, b]];
  const parts = [
    extrudeOutline(r(w / 2 + t, h + t, 0.02), d, { bevel: 0.02, holes: [r(w / 2, h, -0.02).reverse()] }).translate(0, 0, d / 2),
    extrudeOutline(r(w / 2 + 0.06, h + 0.06, 0.02), d + 0.05, { holes: [r(w / 2, h, -0.02).reverse()] }).translate(0, 0, (d + 0.05) / 2),
    box(w + t * 2 + 0.24, 0.13, d + 0.16, 0, -0.13),
    box(w + t * 2 + 0.1, 0.07, d + 0.08, 0, -0.2),
  ];
  for (const s of [-1, 1]) parts.push(box(0.1, 0.36, d * 0.8, s * (w / 2 + t + 0.05), h + t - 0.36), box(0.07, 0.12, d * 0.6, s * (w / 2 + t + 0.035), h + t - 0.5));
  if (apron) {
    const half = [[w * 0.42, -0.2], [w * 0.4, -0.34], [w * 0.27, -0.38], [w * 0.2, -0.52], [w * 0.08, -0.6], [0.03, -0.7]];
    parts.push(extrudeOutline(whole(half), d * 0.7, { bevel: 0.02 }).translate(0, 0, d * 0.35), xf(shellFan(0.2, 0.08, 5), { y: -0.24, z: d * 0.7, rz: Math.PI }));
  }
  return merge(parts);
}

/** 窗扇：两扇，每扇三列小方格，底下一截裙板 */
export function sqSash(w, h, { rows = 12, skirt = 0.62 } = {}) {
  const parts = [box(0.09, h, 0.07, 0, 0, -0.035), box(w, 0.07, 0.07, 0, h - 0.07, -0.035), box(w, 0.07, 0.07, 0, skirt, -0.035), box(w, 0.08, 0.07, 0, 0, -0.035)];
  for (const s of [-1, 1]) {
    parts.push(box(0.07, h, 0.07, s * (w / 2 - 0.035), 0, -0.035));
    for (const k of [1, 2]) parts.push(box(0.036, h - skirt, 0.05, s * (k * w) / 6, skirt, -0.025));
    parts.push(box(w / 2 - 0.06, skirt - 0.06, 0.03, (s * w) / 4, 0.05, -0.02), box(w / 2 - 0.26, skirt - 0.28, 0.05, (s * w) / 4, 0.16, -0.02));
  }
  for (let j = 1; j < rows; j++) parts.push(box(w - 0.1, 0.036, 0.05, 0, skirt + ((h - skirt) * j) / rows - 0.018, -0.025));
  return merge(parts);
}

/** 三角楣（端亭的窗）：两道斜檐，当中一块心形的盾，两头各一只卷涡托着 */
export function gablePediment(w = 2.2) {
  const a = w / 2;
  const y0 = 0.36;
  const r = 0.56;
  const chev = (lo, hi, d) => extrudeOutline([[-a, y0 + lo], [0, y0 + r + lo], [a, y0 + lo], [a, y0 + hi], [0, y0 + r + hi], [-a, y0 + hi]], d, { bevel: 0.015 }).translate(0, 0, d / 2);
  const parts = [chev(0, 0.13, 0.34), chev(0.13, 0.21, 0.44)];
  parts.push(extrudeOutline([[-a * 0.78, 0], [a * 0.78, 0], [a * 0.86, y0 + 0.02], [0, y0 + r + 0.02], [-a * 0.86, y0 + 0.02]], 0.14).translate(0, 0, 0.07));
  const heart = whole([[0.02, y0 + 0.4], [0.12, y0 + 0.42], [0.24, y0 + 0.3], [0.25, y0 + 0.12], [0.14, y0 - 0.1], [0.05, y0 - 0.28]]);
  parts.push(ring(heart, 0.06, 0.14, 0.12), xf(new THREE.SphereGeometry(0.11, 8, 6), { y: y0 + 0.1, z: 0.16, sy: 1.5, sz: 0.7 }));
  const side = curve([[a * 0.98, y0 + 0.02], [a * 0.84, y0 - 0.12], [a * 0.8, y0 - 0.28], [a * 0.94, 0.0]], 10);
  parts.push(...pair(ribbon(side, 0.11, 0.24)), ...pair(scroll(a * 0.52, 0.16, 0.17, 0.2, 0.04, Math.PI * 0.5, 1, 1.5)), ...pair(scroll(a * 1.0, -0.1, 0.11, 0.24, 0, Math.PI, -1, 1.2)));
  return merge(parts);
}

/** 弧形楣（两翼的窗）：两道翻卷的厚边从窗两旁升起来、在正中对着卷下去，底下一块半圆的刻花 */
export function scrollHood(w = 1.4) {
  const a = w / 2 + 0.82;
  const path = [
    ...scrollEnd(a + 0.14, -0.3, 0.14, Math.PI * 1.9, Math.PI * 0.95),
    ...curve([[a, -0.24], [a - 0.02, 0.1], [a - 0.22, 0.56], [a * 0.62, 0.9], [a * 0.36, 1.08], [0.24, 1.14], [0.13, 1.07]], 20),
    ...scrollEnd(0.2, 0.98, 0.1, Math.PI * 0.75, Math.PI * 2.0),
  ];
  const parts = [...pair(ribbon(path, 0.2, 0.32, 0, 0.12)), ...pair(ribbon(path, 0.07, 0.4, 0, 0.05))].map(plain);
  const N = 16;
  const lune = [[-a + 0.1, 0], [a - 0.1, 0]];
  for (let i = 1; i < N; i++) lune.push([Math.cos((i / N) * Math.PI) * (a - 0.1), Math.sin((i / N) * Math.PI) ** 0.85 * 0.98]);
  parts.push(plain(extrudeOutline(lune, 0.1).translate(0, 0, 0.05)), skin(lune, 0.105, 'cartouche', [-a + 0.1, -0.05, 2 * a - 0.2, 1.05]));
  parts.push(plain(xf(new THREE.ConeGeometry(0.1, 0.26, 4), { y: 0.62, z: 0.12, sz: 0.6 })));
  return mergeR(parts);
}
const scrollEnd = (cx, cy, r, a0, a1) => Array.from({ length: 7 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / 6;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
});

/** 小卷顶（正中两窗、背面、一层的窗）：一条刻花的横额，当中拱起一道小弧，弧里一朵团花 */
export function crestHead(w = 1.8) {
  const parts = [plain(box(w, 0.34, 0.12)), panel(w - 0.06, 0.3, 0, 0.17, 0.124, 'frieze', { uRepeat: 1 })];
  const arc = Array.from({ length: 13 }, (_, i) => [-Math.cos((i / 12) * Math.PI) * 0.36, 0.34 + Math.sin((i / 12) * Math.PI) * 0.34]);
  const top = [[-w / 2 - 0.05, 0.38], [-0.56, 0.38], [-0.44, 0.36], ...arc, [0.44, 0.36], [0.56, 0.38], [w / 2 + 0.05, 0.38]];
  parts.push(plain(ribbon(top, 0.11, 0.28)));
  parts.push(plain(extrudeOutline([...arc, [0.36, 0.1], [-0.36, 0.1]], 0.16).translate(0, 0, 0.08)), plain(xf(rosette(0.22, 6, 0.08), { y: 0.4, z: 0.18 })));
  return mergeR(parts);
}

/** 墙上的一挂花饰（端亭两窗之间）：上头一只圆球，中间一副两头宽、腰里细的卷边，底下一块小搁板和垂尖。原点在垂尖 */
export function lyrePendant(h = 2.7) {
  const k = h / 2.7;
  const half = curve([[0.03, 2.36], [0.2, 2.34], [0.3, 2.18], [0.25, 2.02], [0.31, 1.84], [0.27, 1.5], [0.15, 1.18], [0.11, 0.9], [0.17, 0.76]].map(([x, y]) => [x, y * k]), 22);
  const body = whole(half.slice().sort((a, b) => b[1] - a[1]));
  const parts = [plain(extrudeOutline(body, 0.05).translate(0, 0, 0.025)), ...pair(ribbon(half, 0.055, 0.13)).map(plain)];
  parts.push(panel(0.26, 1.2 * k, 0, 1.55 * k, 0.054, 'pendant'));
  parts.push(plain(box(0.6, 0.07, 0.24, 0, 0.7 * k)));
  parts.push(plain(extrudeOutline(whole([[0.25, 0.7], [0.22, 0.58], [0.12, 0.46], [0.13, 0.34], [0.06, 0.22], [0.03, 0]].map(([x, y]) => [x, y * k])), 0.16, { bevel: 0.02 }).translate(0, 0, 0.08)));
  parts.push(plain(xf(new THREE.SphereGeometry(0.15, 10, 7), { y: 2.52 * k, z: 0.06, sz: 0.7 })));
  return mergeR(parts);
}

/** 两翼两窗之间：一块托座，上面立一只石瓶。原点在托座的垂尖 */
export function bracketUrn() {
  const parts = [xf(urn(1.05, 0.3), { y: 0.86, z: 0.26, sz: 0.75 }), box(1.1, 0.09, 0.46, 0, 0.77)];
  parts.push(extrudeOutline(whole([[0.5, 0.77], [0.46, 0.62], [0.28, 0.5], [0.24, 0.32], [0.1, 0.16], [0.04, 0]]), 0.26, { bevel: 0.02 }).translate(0, 0, 0.13));
  parts.push(...pair(scroll(0.44, 0.46, 0.15, 0.2, 0, Math.PI * 0.5, 1, 1.3)));
  return merge(parts);
}

/** 正门的门套：方头，门框上走一圈卷草 */
export function doorSurround(w, h, t = 0.32, d = 0.26) {
  const parts = [plain(sqSurround(w, h, { t, d }))];
  const z = d + 0.004;
  parts.push(panel(w + t * 2 - 0.1, t - 0.12, 0, h + t / 2 + 0.03, z, 'frieze', { uRepeat: 2 }));
  for (const s of [-1, 1]) {
    const g = panel(h - 0.1, t - 0.12, 0, 0, 0, 'frieze', { uRepeat: 3 });
    g.rotateZ((s * -Math.PI) / 2);
    parts.push(g.translate(s * (w / 2 + t / 2 + 0.03), h / 2, z));
  }
  return mergeR(parts);
}

/** 两扇门板：每扇上头一块椭圆的大团花，底下一块方的 */
export function doorLeaves(w, h) {
  const parts = [plain(box(w, h, 0.05))];
  for (const s of [-1, 1]) {
    const x = (s * w) / 4;
    const lw = w / 2 - 0.05;
    parts.push(plain(box(lw, h - 0.04, 0.05, x, 0.02, 0.03)));
    parts.push(panel(lw - 0.2, (lw - 0.2) * 1.35, x, h * 0.72, 0.085, 'cartouche'), panel(lw - 0.2, (lw - 0.2) * 1.35, x, h * 0.38, 0.085, 'cartouche'), panel(lw - 0.2, h * 0.12, x, h * 0.09, 0.085, 'frieze'));
    for (const y of [0.02, h * 0.18, h * 0.54, h - 0.1]) parts.push(plain(box(lw, 0.07, 0.03, x, y, 0.08)));
    for (const e of [-1, 1]) parts.push(plain(box(0.07, h - 0.04, 0.03, x + e * (lw / 2 - 0.035), 0.02, 0.08)));
  }
  return mergeR(parts);
}

/** 门头的大盾形花匾：两肩翻卷，当中一块素盾，往上收成一道颈，接到楼顶山花里的那块大匾 */
export function doorShield(h = 2.7, d = 0.6) {
  const k = h / 2.7;
  const at = (l) => l.map(([x, y]) => [x, y * k]);
  // 外形分两层：后面一层是带颈的底板，前面一圈厚边从颈上翻下来、绕过两肩、在脚下卷进去，圈里凹下去，凹处当中一块凸起的素盾
  const edge = curve(at([[0.3, 2.72], [0.27, 2.4], [0.36, 2.12], [0.7, 1.9], [1.06, 1.64], [1.2, 1.3], [1.1, 0.98], [0.84, 0.76], [0.74, 0.54], [0.9, 0.3], [1.14, 0.2]]), 30);
  const parts = [plain(extrudeOutline(whole([...edge, [1.14, 0], [0.04, 0]]), d * 0.66).translate(0, 0, d * 0.33))];
  parts.push(...pair(ribbon(edge, 0.2, d, 0, 0.16)).map(plain), ...pair(ribbon(edge, 0.07, d + 0.09, 0, 0.06)).map(plain));
  parts.push(...pair(scroll(1.04, 0.16 * k, 0.18, d + 0.04, 0, Math.PI * 0.5, -1, 1.3)).map(plain));
  // 两边各一只大卷涡，从圈里往当中的盾卷
  parts.push(...pair(scroll(0.72, 1.42 * k, 0.3, d + 0.02, 0, Math.PI * 0.35, 1, 1.35)).map(plain), ...pair(scroll(0.46, 0.5 * k, 0.24, d, 0, Math.PI * 1.1, -1, 1.35)).map(plain));
  const pent = whole(at([[0.24, 1.6], [0.37, 1.26], [0.24, 0.94], [0.04, 0.82]]));
  parts.push(plain(ring(inset(pent, -0.1), 0.09, d + 0.04, 0)), plain(extrudeOutline(pent, d - 0.04, { bevel: 0.05 }).translate(0, 0, (d - 0.04) / 2)));
  parts.push(plain(xf(shellFan(0.34, 0.16, 7), { y: 1.8 * k, z: d * 0.66 })), panel(2.0, 0.24, 0, 0.13, d * 0.66 + 0.004, 'frieze', { uRepeat: 1 }));
  return mergeR(parts);
}

const chamfer = (a, b, c) => [[c === 0 ? a : a - c, b], [a, b - c], [a, -b + c], [a - c, -b], [-a + c, -b], [-a, -b + c], [-a, b - c], [-a + c, b]];

/** 山墙楼上的八角花匾：外框削四角，里框四角带折、两腰收进去，当中一枚竖长的花饰。原点在正中 */
export function octPanel(w = 2.5, h = 4.8) {
  const a = w / 2;
  const b = h / 2;
  const parts = [plain(ring(chamfer(a, b, 0.56), 0.13, 0.12, 0)), plain(ring(inset(chamfer(a, b, 0.56), 0.13), 0.05, 0.07, 0))];
  const c = a - 0.32;
  const e = b - 0.4;
  const q = [[0.4, e], [0.4, e - 0.09], [0.52, e - 0.09], [c - 0.08, e - 0.46], [c - 0.08, e - 0.58], [c, e - 0.58], [c, 0.42], [c - 0.13, 0.16]];
  const right = [...q, ...q.map(([x, y]) => [x, -y]).reverse()];
  parts.push(plain(ring([...right, ...flip(right).reverse()], 0.085, 0.1, 0)));
  // 当中的花饰：一朵团花，上下各一只贝壳、一对卷涡
  const disc = Array.from({ length: 24 }, (_, i) => [Math.cos((i / 12) * Math.PI) * 0.56, Math.sin((i / 12) * Math.PI) * 0.56]);
  parts.push(plain(extrudeOutline(disc, 0.05, { bevel: 0.015 }).translate(0, 0, 0.025)), skin(inset(disc, 0.02), 0.054, 'cartouche', [-0.6, -0.6, 1.2, 1.2], { res: 0.05 }), plain(ring(Array.from({ length: 16 }, (_, i) => [Math.cos((i / 8) * Math.PI) * 0.24, Math.sin((i / 8) * Math.PI) * 0.24]), 0.05, 0.11, 0)));
  for (const s of [1, -1]) {
    const o = [xf(shellFan(0.27, 0.12, 7), { y: 0.78, z: 0.01 }), ...pair(scroll(0.2, 0.68, 0.14, 0.08, 0, Math.PI * 0.1, 1, 1.3)), ...pair(scroll(0.13, 1.17, 0.11, 0.07, 0, Math.PI * 1.3, -1, 1.3)), xf(new THREE.SphereGeometry(0.08, 7, 5), { y: 1.3, z: 0.03, sy: 1.5, sz: 0.6 })];
    for (const g of o) parts.push(plain(s > 0 ? g : xf(g, { rz: Math.PI })));
  }
  return mergeR(parts);
}

/** 山墙楼下的盲板：一圈削角的框。原点在正中 */
export const blindFrame = (w = 2.2, h = 3.6) => merge([ring(chamfer(w / 2, h / 2, 0.4), 0.12, 0.12, 0), ring(inset(chamfer(w / 2, h / 2, 0.4), 0.12), 0.05, 0.07, 0)]);
export const blindField = (w = 2.2, h = 3.6) => extrudeOutline(inset(chamfer(w / 2, h / 2, 0.4), 0.1), 0.03);

/** 阳台底下的托石：侧面是一道翻卷的弯，从墙上挑出 d 米。顶面在 y = 0 */
export function balconyConsole(d = 1.2, h = 1.2, w = 0.36) {
  const side = [[0, 0], [0, -h], [0.12, -h - 0.04], [0.24, -h * 0.94], [0.28, -h * 0.76], [0.22, -h * 0.62], [0.36, -h * 0.44], [d * 0.62, -h * 0.34], [d * 0.84, -h * 0.4], [d * 0.96, -h * 0.28], [d * 0.96, 0]];
  const g = merge([extrudeOutline(side, w, { bevel: 0.03 }), extrudeOutline(side.map(([x, y]) => [x * 1.04, y * 1.02]), w * 0.4, { bevel: 0.02 })]);
  return g.rotateY(-Math.PI / 2);
}

/**
 * 把一件东西沿一条弯的路弯过去：件的 +z 顺着路走。at(d) 给出路上 d 米处的 { x, z, tx, tz }（tx、tz 是路的方向）；
 * d0 是件的原点放在哪，dir = -1 时件的 +z 朝路的起点。池沿上的鱼龙和卷草用
 */
export function bendAlong(geo, at, d0, dir = 1) {
  const g = geo.clone();
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const q = at(d0 + dir * p.getZ(i));
    const [fx, fz] = [q.tx * dir, q.tz * dir];
    const x = p.getX(i);
    p.setXYZ(i, q.x + fz * x, p.getY(i), q.z - fx * x); // 件的 +x = 上 × 前 = (fz, 0, -fx)
    const [nx, nz] = [n.getX(i), n.getZ(i)];
    n.setXYZ(i, fz * nx + fx * nz, n.getY(i), -fx * nx + fz * nz);
  }
  return g;
}

/** 海晏堂池沿上的卷草，半边（从正中往外 +x，长约 4.9 米，立在 y = 0 上）：贴着花瓶一只立着的卷，接一条长长的横卷，末了一丛贝叶 */
export function kerbScroll() {
  const d = 0.34;
  const z = -d / 2;
  const parts = [
    ribbon(curve([[0.36, 0.05], [0.66, 0.1], [0.92, 0.32], [0.96, 0.62], [0.82, 0.9]], 22), 0.17, d, z, 0.1),
    scroll(0.66, 0.87, 0.21, d, z, 0.1, 1, 1.35),
    ribbon(curve([[0.8, 0.07], [1.5, 0.08], [2.15, 0.22], [2.75, 0.5], [3.3, 0.74], [3.75, 0.72]], 34), 0.13, d, z, 0.2),
    scroll(3.72, 0.46, 0.33, d + 0.04, z - 0.02, Math.PI * 0.45, -1, 1.45),
    ribbon(curve([[1.75, 0.06], [2.35, 0.09], [2.85, 0.24], [3.1, 0.36]], 16), 0.08, d * 0.7, z * 0.7, 0.06),
    scroll(3.02, 0.24, 0.13, d * 0.7, z * 0.7, Math.PI * 0.4, -1, 1.25),
    scroll(1.42, 0.3, 0.15, d * 0.6, z * 0.6, -Math.PI * 0.4, 1, 1.3),
  ];
  // 立着的卷里头撑着一片叶
  parts.push(xf(shellFan(0.34, 0.1, 5), { x: 0.6, y: 0.3, z: 0.02, rz: -0.7 }));
  // 贝叶：五片从根上往外翻的长叶
  for (let k = 0; k < 6; k++) {
    const a = 0.25 + k * 0.3;
    const L = 0.62 - Math.abs(k - 2) * 0.05;
    const leaf = curve([[4.15, 0.06], [4.15 + Math.cos(a) * L * 0.55, 0.06 + Math.sin(a) * L * 0.6], [4.15 + Math.cos(a - 0.25) * L, 0.06 + Math.sin(a - 0.25) * L]], 10);
    parts.push(ribbon(leaf, 0.17, d * (0.75 - (k % 2) * 0.2), z * (0.75 - (k % 2) * 0.2), 0.04));
  }
  return merge(parts);
}

/** 池沿正中的花瓶：带瓜棱的瓶身、瓶口一只圆球，高约 1.15 米 */
export function kerbBoss() {
  const p = [[0, 0], [0.16, 0], [0.2, 0.05], [0.12, 0.12], [0.24, 0.24], [0.38, 0.46], [0.4, 0.6], [0.46, 0.66], [0.46, 0.74], [0.28, 0.8], [0.2, 0.86], [0.26, 0.92], [0.24, 1.02], [0.12, 1.1], [0.05, 1.18], [0, 1.2]];
  const parts = [new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 26)];
  for (let i = 0; i < 14; i++) parts.push(xf(new THREE.SphereGeometry(1, 6, 6).scale(0.068, 0.2, 0.05).rotateX(0.42).translate(0, 0.4, 0.335), { ry: (i / 14) * Math.PI * 2 }));
  return merge(parts);
}
