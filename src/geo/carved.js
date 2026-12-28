import * as THREE from 'three';
import { chamferBox, extrudeOutline, spiralBand, xf } from './kit.js';
import { getRelief } from '../materials/relief.js';
import { mergeR, panel, plain, shaft, skin } from './reliefgeo.js';

// 带雕刻的石构件：石身（素面）+ 贴合轮廓的浮雕面皮，合成一个构件。
// 轮廓函数同时供浮雕的画法使用，保证画出来的卷草正好落在石头的涡卷上。

const DEG = Math.PI / 180;
const arc = (cx, cy, r, a0, a1, steps) => {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = (a0 + ((a1 - a0) * i) / steps) * DEG;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
};
const tileSize = (name) => {
  const t = getRelief().tiles[name];
  return [t.w, t.h];
};
const SKIN = 0.004; // 面皮浮在石面上的距离：够避开深度冲突，肉眼看不出

/** 涡卷座的正面轮廓（tw/bw 顶、底半宽，h 高） */
export function consoleOutline(tw, bw, h) {
  const right = [[0, 0], [bw, 0], [bw, h * 0.1]];
  right.push(...arc(bw - h * 0.03, h * 0.25, h * 0.15, -78, 96, 9));
  const ex = bw - h * 0.045;
  const ey = h * 0.4;
  for (let i = 1; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    right.push([ex - (ex - tw) * Math.sin(a), h - (h - ey) * Math.cos(a)]);
  }
  right.push([0, h]);
  const left = right.slice(1, -1).reverse().map((p) => [-p[0], p[1]]);
  return right.concat(left);
}

/** 大水法石墩下的涡卷座：两侧莨苕卷草，正中贝壳 */
export function carvedConsole(tw, bw, h, depth) {
  const outline = consoleOutline(tw, bw, h);
  const [W, Ht] = tileSize('console');
  const bbox = [-W / 2, 0, W, Ht];
  const parts = [plain(extrudeOutline(outline, depth, { bevel: 0.045 }))];
  // 涡卷头保留真正凸出来的螺旋：这里的起伏最深，光靠贴图的明暗撑不住
  for (const sx of [1, -1]) {
    for (const sz of [1, -1]) {
      const sp = extrudeOutline(spiralBand(0, 0, h * 0.135, h * 0.02, 1.5, h * 0.045, -90 * DEG, sx, 30), 0.06);
      parts.push(plain(xf(sp, { x: sx * (bw - h * 0.03), y: h * 0.25, z: sz * (depth / 2 + 0.02) })));
    }
  }
  parts.push(skin(outline, depth / 2 + SKIN, 'console', bbox, { res: 0.04 }));
  parts.push(skin(outline, -depth / 2 - SKIN, 'console', bbox, { back: true }));
  return mergeR(parts);
}

/** 石龛券顶右半的轮廓。原点在起拱线中点 */
export function archOutline(a, rise, xout, htop, rr) {
  const R = (a * a + rise * rise) / (2 * rise);
  const cy = rise - R;
  const a0 = Math.asin(a / R) / DEG;
  const pts = [];
  pts.push(...arc(0, cy, R, 90, 90 - a0, 10));
  pts.push([xout, 0], [xout, 0.35]);
  pts.push(...arc(xout - 0.5, htop - 0.04, rr, -60, 165, 18));
  pts.push([0, htop]);
  return pts;
}

/** 卷耳券顶的右半（左半用 mirrorR） */
export function carvedArchHalf(a, rise, xout, htop, depth, rr) {
  const outline = archOutline(a, rise, xout, htop, rr);
  const [W, Ht] = tileSize('arch');
  const bbox = [0, 0, W, Ht];
  const parts = [plain(extrudeOutline(outline, depth, { bevel: 0.04 }))];
  for (const sz of [1, -1]) {
    const sp = extrudeOutline(spiralBand(0, 0, rr * 0.9, 0.05, 1.7, 0.14, 165 * DEG, -1, 36), 0.07);
    parts.push(plain(xf(sp, { x: xout - 0.5, y: htop - 0.04, z: sz * (depth / 2 + 0.022) })));
  }
  parts.push(skin(outline, depth / 2 + SKIN, 'arch', bbox, { res: 0.04 }));
  parts.push(skin(outline, -depth / 2 - SKIN, 'arch', bbox, { back: true }));
  return mergeR(parts);
}

/** 涡卷坡的侧面轮廓。原点在靠石墩一侧的底角，向 +x 降低 */
export function rampOutline(len, h0, er = 0.5) {
  const pts = [[0, 0], [len, 0]];
  pts.push(...arc(len - er, er, er, -90, 130, 14));
  const x0 = len - er + Math.cos(130 * DEG) * er;
  const y0 = er + Math.sin(130 * DEG) * er;
  const x1 = 0.55;
  for (let i = 1; i <= 14; i++) {
    const s = i / 14;
    pts.push([x0 + (x1 - x0) * s, y0 + (h0 - y0) * (1 - (1 - s) * (1 - s))]);
  }
  pts.push(...arc(0.3, h0 - 0.3, 0.3, 60, 180, 6));
  return pts;
}

/** 涡卷坡：侧面满刻卷草（右侧一块；左侧用 mirrorR） */
export function carvedRamp(len, h0, depth, er = 0.5) {
  const outline = rampOutline(len, h0, er);
  const [W, Ht] = tileSize('ramp');
  const bbox = [0, 0, W, Ht];
  const parts = [plain(extrudeOutline(outline, depth, { bevel: 0.05 }))];
  for (const sz of [1, -1]) {
    const sp = extrudeOutline(spiralBand(0, 0, er * 0.88, 0.05, 1.6, 0.13, 130 * DEG, -1, 32), 0.07);
    parts.push(plain(xf(sp, { x: len - er, y: er, z: sz * (depth / 2 + 0.022) })));
  }
  parts.push(skin(outline, depth / 2 + SKIN, 'ramp', bbox, { res: 0.05 }));
  parts.push(skin(outline, -depth / 2 - SKIN, 'ramp', bbox, { back: true }));
  return mergeR(parts);
}

/** 石墩墩身：正面嵌板里一挂垂饰。底面在 y = 0 */
export function carvedPierShaft(w, h, d) {
  const body = chamferBox(w, h, d, 0.03);
  body.translate(0, h / 2, 0);
  const [tw, th] = tileSize('pendant');
  const parts = [plain(body)];
  parts.push(panel(tw, th, 0, h / 2, d / 2 + SKIN, 'pendant', { res: 0.035 }));
  // 侧面各一道素框，免得侧面太光
  for (const sx of [-1, 1]) {
    for (const [bw, bh, by] of [[0.05, h - 0.4, h / 2]]) {
      const bar = new THREE.BoxGeometry(0.03, bh, bw);
      bar.translate(sx * (w / 2 + 0.012), by, d / 2 - 0.16);
      const bar2 = new THREE.BoxGeometry(0.03, bh, bw);
      bar2.translate(sx * (w / 2 + 0.012), by, -d / 2 + 0.16);
      parts.push(plain(bar), plain(bar2));
    }
  }
  return mergeR(parts);
}

/** 观水法的一扇石雕屏风心：w × h 的石板，正面满刻"武备图"。底面在 y = 0，正面朝 +z */
export function carvedScreen(w, h, kind, flip = false) {
  const slab = new THREE.BoxGeometry(w, h, 0.42);
  slab.translate(0, h / 2, 0);
  const [tw, th] = tileSize(`trophy${kind}`);
  return mergeR([plain(slab), panel(tw, th, 0, h / 2, 0.21 + SKIN, `trophy${kind}`, { flipU: flip, res: 0.045 })]);
}

/** 满刻葡萄藤的柱身（远瀛观正门两侧的巨柱） */
export function carvedGrapeShaft(r, h) {
  const parts = [shaft(r, h, 'vine')];
  for (const t of [0.012, 0.985]) {
    const ring = new THREE.TorusGeometry(r * (1 - 0.14 * t * t) + 0.012, 0.045, 6, 24);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, h * t, 0);
    parts.push(plain(ring));
  }
  return mergeR(parts);
}

/** 贴墙的方壁柱，柱面上一长串垂饰。原点在底面中心，背面贴墙，向 +z 凸出 */
export function carvedPilaster(w = 0.8, proj = 0.2, h = 6.2) {
  const parts = [];
  const box = (bw, bh, bd, y) => {
    const g = new THREE.BoxGeometry(bw, bh, bd);
    g.translate(0, y + bh / 2, bd / 2);
    return plain(g);
  };
  parts.push(box(w + 0.16, 0.42, proj + 0.08, 0));
  parts.push(box(w, h - 0.42 - 0.66, proj, 0.42));
  parts.push(box(w + 0.1, 0.16, proj + 0.05, h - 0.66));
  parts.push(box(w + 0.26, 0.3, proj + 0.13, h - 0.5));
  parts.push(box(w + 0.4, 0.2, proj + 0.2, h - 0.2));
  const [, th] = tileSize('pilaster');
  // 矮壁柱（谐奇趣上两层的）柱身不到图样那么长：把垂饰压短一些
  parts.push(panel(w - 0.2, Math.min(th, h - 1.24), 0, 0.42 + (h - 1.08) / 2, proj + SKIN, 'pilaster'));
  return mergeR(parts);
}

/** 一块嵌在墙上的团窠石板（石龛翼墙等处） */
export function carvedCartouche(size = 1.5) {
  const slab = new THREE.BoxGeometry(size + 0.1, size + 0.1, 0.1);
  slab.translate(0, (size + 0.1) / 2, 0.05);
  const make = (res) => mergeR([plain(slab.clone()), panel(size, size, 0, (size + 0.1) / 2, 0.1 + SKIN, 'cartouche', { res })]);
  const g = make(0.04);
  g.userData.lite = { geo: make(0), err: 0.045 }; // 浮雕件不做自动精简（见 lod.js），自己带一份远处用的：花样只画在平板上，不顶起来
  return g;
}

/** 檐壁上的一段连续卷草（按墙长平铺）。原点在这段墙的起点，沿 +x 展开，朝 +z */
export function carvedFrieze(len, h = 0.5) {
  const [tw] = tileSize('frieze');
  return panel(len, h, len / 2, h / 2, 0, 'frieze', { uRepeat: len / tw });
}
