import * as THREE from 'three';
import { RNG } from '../lib/rng.js';
import { L } from '../world/layout.js';

/**
 * 浮雕图集：西洋楼石构件上的雕刻（莨苕卷草、葡萄藤、垂饰、武备图）全部在这里"画"成高度图。
 *
 * 画法：在 2D 画布上用"变亮"混合叠加灰度 —— 越亮越高。每个笔触都带圆润的剖面
 * （圆丘、半圆棱、带中脉的叶片），叠起来就是一层层压着的浅浮雕。
 * 画完后转成浮点做平滑，再算出梯度（法线起伏）和遮蔽（凹处发暗、风化后积垢），打包成一张贴图：
 *   R = 高度   G,B = 梯度   A = 遮蔽
 * 每块雕刻在图集里占一格，单位用米，所以笔触粗细就是石头上的真实尺寸。
 */

const SIZE = 2048;
const GUTTER = 14;
export const RELIEF_GRAD_K = 4; // 梯度存储时的放大系数（着色器里要除回去）
export const RELIEF_SIZE = SIZE;

const DEG = Math.PI / 180;

export class Brush {
  constructor(g, rng) {
    this.g = g;
    this.rng = rng;
  }

  _gray(v) {
    const c = Math.round(Math.max(0, Math.min(1, v)) * 255);
    return `rgb(${c},${c},${c})`;
  }

  /** 圆丘：半球形隆起（葡萄、珠子、花心、盾心） */
  dome(x, y, r, h = 1, flat = 0) {
    const g = this.g;
    const grd = g.createRadialGradient(x, y, r * flat, x, y, r);
    for (const t of [0, 0.3, 0.55, 0.75, 0.9, 1]) grd.addColorStop(t, this._gray(h * Math.sqrt(1 - t * t)));
    g.globalCompositeOperation = 'lighten';
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  /** 椭圆丘（可旋转） */
  ellipse(x, y, rx, ry, ang, h = 1, flat = 0) {
    const g = this.g;
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.scale(1, ry / rx);
    this.dome(0, 0, rx, h, flat);
    g.restore();
  }

  /**
   * 棱：沿折线走的半圆形凸棱。半宽由 w0 渐变到 w1，高度由 h0 渐变到 h1。
   * 茎、藤、旗杆、缎带、边框都是它。
   */
  ridge(pts, w0, w1 = w0, h0 = 1, h1 = h0, levels = 6) {
    const g = this.g;
    g.globalCompositeOperation = 'lighten';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const n = pts.length;
    const uniform = Math.abs(w0 - w1) < 1e-6 && Math.abs(h0 - h1) < 1e-6;
    for (let k = 1; k <= levels; k++) {
      const d = 1 - (k - 0.5) / levels;
      const prof = Math.sqrt(1 - d * d);
      if (uniform) {
        g.lineWidth = 2 * w0 * d;
        g.strokeStyle = this._gray(h0 * prof);
        g.beginPath();
        g.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < n; i++) g.lineTo(pts[i][0], pts[i][1]);
        g.stroke();
      } else {
        for (let i = 0; i < n - 1; i++) {
          const t = (i + 0.5) / (n - 1);
          g.lineWidth = Math.max(1e-4, 2 * (w0 + (w1 - w0) * t) * d);
          g.strokeStyle = this._gray((h0 + (h1 - h0) * t) * prof);
          g.beginPath();
          g.moveTo(pts[i][0], pts[i][1]);
          g.lineTo(pts[i + 1][0], pts[i + 1][1]);
          g.stroke();
        }
      }
    }
  }

  /** 刻线：把已有高度压低一道细槽（叶脉、分缝） */
  groove(pts, w, depth = 0.3) {
    const g = this.g;
    g.globalCompositeOperation = 'multiply';
    g.lineCap = 'round';
    g.lineWidth = w;
    g.strokeStyle = this._gray(1 - depth);
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.stroke();
    g.globalCompositeOperation = 'lighten';
  }

  /** 一片叶：水滴形，中间鼓、带中脉。bend 让叶尖偏向一侧 */
  leaf(x, y, ang, len, wid, h = 1, bend = 0, vein = true) {
    const g = this.g;
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.globalCompositeOperation = 'lighten';
    const levels = 6;
    for (let k = 1; k <= levels; k++) {
      const s = 1 - (k - 0.5) / levels;
      const L = len * (0.72 + 0.28 * s);
      const tipY = bend * len * 0.5;
      g.fillStyle = this._gray(h * Math.sqrt(1 - s * s));
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(L * 0.42, wid * 1.35 * s + tipY * 0.5, L, tipY);
      g.quadraticCurveTo(L * 0.42, -wid * 1.35 * s + tipY * 0.5, 0, 0);
      g.fill();
    }
    if (vein) {
      const tipY = bend * len * 0.5;
      this.groove([[len * 0.05, 0], [len * 0.5, tipY * 0.32], [len * 0.9, tipY * 0.9]], Math.max(wid * 0.1, len * 0.012), 0.26);
    }
    g.restore();
  }

  /** 莨苕叶：一根主脉两侧排开的裂片，叶尖卷向一侧 —— 巴洛克石雕里最常见的母题 */
  acanthus(x, y, ang, len, wid, h = 1, curl = 0.35, lobes = 4) {
    const axis = [];
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = ang + curl * t * t * 2.2;
      const p = i === 0 ? [x, y] : [axis[i - 1][0] + (Math.cos(a) * len) / n, axis[i - 1][1] + (Math.sin(a) * len) / n];
      axis.push(p);
    }
    const at = (t) => {
      const f = t * n;
      const i = Math.min(n - 1, Math.floor(f));
      const k = f - i;
      const a = ang + curl * t * t * 2.2;
      return [axis[i][0] + (axis[i + 1][0] - axis[i][0]) * k, axis[i][1] + (axis[i + 1][1] - axis[i][1]) * k, a];
    };
    for (let j = 0; j < lobes; j++) {
      const t = 0.12 + (j / lobes) * 0.7;
      const [px, py, a] = at(t);
      const ll = len * (0.46 - 0.2 * t);
      const spread = (62 - 26 * t) * DEG;
      for (const s of [1, -1]) this.leaf(px, py, a + s * spread, ll, wid * 0.34, h * (0.72 + 0.2 * t), s * 0.35);
    }
    const [tx, ty, ta] = at(0.78);
    this.leaf(tx, ty, ta, len * 0.3, wid * 0.3, h, curl > 0 ? 0.5 : -0.5);
    this.ridge(axis, wid * 0.11, wid * 0.03, h * 0.95, h * 0.8, 4);
  }

  /** 涡卷：收向中心的螺旋棱，中心一颗"眼" */
  volute(cx, cy, r, a0, dir = 1, turns = 1.6, w = null, h = 1) {
    const pts = [];
    const n = Math.round(46 * turns);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = a0 + dir * t * turns * Math.PI * 2;
      const rr = r * (1 - 0.86 * t);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    const ww = w ?? r * 0.17;
    this.ridge(pts, ww, ww * 0.42, h, h * 0.9, 5);
    this.dome(pts[n][0], pts[n][1], r * 0.16, h);
    return pts[0];
  }

  /** 葡萄串：上宽下尖的一嘟噜圆丘 */
  grapes(x, y, size, h = 1, ang = -Math.PI / 2) {
    const r = size * 0.12;
    const rows = [3, 4, 4, 3, 3, 2, 1];
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    rows.forEach((n, ri) => {
      for (let i = 0; i < n; i++) {
        const lx = (ri + 0.2) * r * 1.5 + this.rng.range(-0.2, 0.2) * r;
        const ly = (i - (n - 1) / 2) * r * 1.7 + this.rng.range(-0.25, 0.25) * r;
        this.dome(x + ca * lx - sa * ly, y + sa * lx + ca * ly, r * this.rng.range(0.92, 1.12), h * this.rng.range(0.82, 1));
      }
    });
  }

  /** 葡萄叶：掌状五裂 */
  vineLeaf(x, y, ang, size, h = 1) {
    const lens = [0.55, 0.82, 1, 0.82, 0.55];
    [-78, -40, 0, 40, 78].forEach((d, i) => this.leaf(x, y, ang + d * DEG, size * lens[i], size * 0.2, h * (0.8 + 0.2 * lens[i]), 0, true));
    this.dome(x, y, size * 0.1, h * 0.9);
  }

  /** 卷须 */
  tendril(x, y, ang, size, h = 0.6, dir = 1) {
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      const a = ang + dir * t * 3.6 * Math.PI * t;
      pts.push([x + Math.cos(ang) * size * t * 0.7 + Math.cos(a) * size * 0.22 * t, y + Math.sin(ang) * size * t * 0.7 + Math.sin(a) * size * 0.22 * t]);
    }
    this.ridge(pts, size * 0.035, size * 0.018, h, h * 0.8, 3);
  }

  /** 蝴蝶结：两个环 + 结 + 两条飘带 */
  bow(x, y, size, h = 1) {
    for (const s of [1, -1]) {
      const loop = [];
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        loop.push([x + s * (size * 0.42 + Math.cos(a) * size * 0.4), y + Math.sin(a) * size * 0.2 + Math.cos(a) * s * size * 0.05]);
      }
      this.ridge(loop, size * 0.085, size * 0.085, h * 0.85, h * 0.85, 4);
      const tail = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        tail.push([x + s * (size * 0.1 + t * size * 0.55 + Math.sin(t * 7) * size * 0.07), y - t * size * 0.95]);
      }
      this.ridge(tail, size * 0.09, size * 0.04, h * 0.8, h * 0.55, 4);
    }
    this.dome(x, y, size * 0.16, h);
  }

  /** 团花 */
  rosette(x, y, r, petals = 8, h = 1) {
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      this.leaf(x + Math.cos(a) * r * 0.16, y + Math.sin(a) * r * 0.16, a, r * 0.84, r * 0.26, h * 0.85, 0, true);
    }
    this.dome(x, y, r * 0.26, h);
  }

  /** 贝壳：自铰点放射的棱 */
  shell(x, y, r, a0, a1, ribs = 9, h = 1) {
    for (let i = 0; i < ribs; i++) {
      const a = a0 + ((i + 0.5) / ribs) * (a1 - a0);
      const tip = [x + Math.cos(a) * r, y + Math.sin(a) * r];
      this.ridge([[x + Math.cos(a) * r * 0.1, y + Math.sin(a) * r * 0.1], [x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55], tip], r * 0.03, (r * (a1 - a0)) / ribs * 0.46, h * 0.7, h, 5);
      this.dome(tip[0], tip[1], (r * (a1 - a0)) / ribs * 0.5, h);
    }
    this.dome(x, y, r * 0.16, h);
  }

  /** 一串珠子 */
  beads(pts, r, h = 0.8) {
    for (const p of pts) this.dome(p[0], p[1], r, h);
  }

  /** 矩形起线边框 */
  frame(x0, y0, x1, y1, w, h = 0.7) {
    this.ridge([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], w, w, h, h, 4);
  }

  /** 沿一条曲线布置卷草：主茎起伏，两侧交替甩出涡卷与莨苕叶 */
  rinceau(pts, scale, h = 1, phase = 0) {
    this.ridge(pts, scale * 0.07, scale * 0.05, h * 0.9, h * 0.8, 4);
    let acc = 0;
    let side = phase ? -1 : 1;
    let next = scale * 0.5;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i][0] - pts[i - 1][0];
      const dy = pts[i][1] - pts[i - 1][1];
      acc += Math.hypot(dx, dy);
      if (acc >= next) {
        next += scale * 1.15;
        const a = Math.atan2(dy, dx);
        const nx = -Math.sin(a) * side;
        const ny = Math.cos(a) * side;
        const cx = pts[i][0] + nx * scale * 0.5;
        const cy = pts[i][1] + ny * scale * 0.5;
        this.volute(cx, cy, scale * 0.46, a - side * 1.7, side, 1.35, scale * 0.07, h);
        this.acanthus(pts[i][0], pts[i][1], a + side * 0.5, scale * 0.95, scale * 0.6, h * 0.92, side * 0.5, 3);
        this.acanthus(pts[i][0], pts[i][1], a - side * 2.2, scale * 0.6, scale * 0.45, h * 0.8, -side * 0.4, 2);
        this.rosette(cx, cy, scale * 0.17, 6, h);
        side = -side;
      }
    }
  }
}

// ---------- 各块雕刻的画法（单位：米） ----------

/** 石墩嵌板的垂饰：缎带结下垂着葡萄、花果与叶，收成一个尖 */
function paintPendant(b, w, h) {
  b.frame(0.07, 0.07, w - 0.07, h - 0.07, 0.022, 0.55);
  const cx = w / 2;
  b.bow(cx, h - 0.27, 0.24, 0.95);
  b.ridge([[cx, h - 0.3], [cx, h - 0.52]], 0.022, 0.022, 0.7, 0.7, 3);
  b.vineLeaf(cx - 0.15, h - 0.62, 200 * DEG, 0.2, 0.85);
  b.vineLeaf(cx + 0.15, h - 0.62, -20 * DEG, 0.2, 0.85);
  b.grapes(cx, h - 0.6, 0.42, 1);
  b.acanthus(cx - 0.04, h - 1.02, 215 * DEG, 0.26, 0.2, 0.8, 0.5, 3);
  b.acanthus(cx + 0.04, h - 1.02, -35 * DEG, 0.26, 0.2, 0.8, -0.5, 3);
  b.rosette(cx, h - 1.1, 0.1, 6, 0.95);
  b.grapes(cx, h - 1.14, 0.3, 0.95);
  b.leaf(cx, h - 1.38, -90 * DEG, 0.2, 0.05, 0.85);
  b.leaf(cx, h - 1.36, -112 * DEG, 0.14, 0.04, 0.75);
  b.leaf(cx, h - 1.36, -68 * DEG, 0.14, 0.04, 0.75);
  b.dome(cx, h - 1.6, 0.03, 0.8);
}

/** 涡卷座：两侧大涡卷托着莨苕，正中一枚贝壳与垂叶。info 给出几何体上的关键位置 */
function paintConsole(b, w, h, info) {
  const { tw, bw, H } = info; // 顶半宽、底半宽、高
  const cx = w / 2;
  for (const s of [1, -1]) {
    // 外缘的大弧线：自墩身下角一路卷到底部的涡卷头
    const edge = [];
    const ex = bw - H * 0.045;
    const ey = H * 0.4;
    for (let i = 0; i <= 18; i++) {
      const a = (1 - i / 18) * (Math.PI / 2);
      edge.push([cx + s * (ex - (ex - tw) * Math.sin(a) - 0.1), H - (H - ey) * Math.cos(a) - 0.02]);
    }
    b.ridge(edge, 0.04, 0.05, 0.75, 0.9, 5);
    const eye = [cx + s * (bw - H * 0.03), H * 0.25];
    b.volute(eye[0], eye[1], H * 0.2, (s > 0 ? 100 : 80) * DEG, -s, 1.7, 0.036, 1);
    // 涡卷里翻出来的莨苕，向上攀
    b.acanthus(cx + s * (bw - 0.42), 0.34, (s > 0 ? 118 : 62) * DEG, 0.95, 0.52, 0.95, s * 0.42, 5);
    b.acanthus(cx + s * (bw - 0.5), 0.3, (s > 0 ? 165 : 15) * DEG, 0.62, 0.4, 0.85, -s * 0.5, 4);
    b.acanthus(cx + s * 0.28, 0.2, (s > 0 ? 62 : 118) * DEG, 0.8, 0.42, 0.85, -s * 0.3, 4);
    b.tendril(cx + s * (bw - 0.6), 0.75, (s > 0 ? 150 : 30) * DEG, 0.3, 0.6, s);
  }
  // 正中：贝壳、垂叶与底边的一道珠串
  b.shell(cx, 0.62, 0.34, 20 * DEG, 160 * DEG, 9, 1);
  b.acanthus(cx, 0.6, -90 * DEG, 0.42, 0.34, 0.9, 0, 3);
  b.acanthus(cx, 1.02, 90 * DEG, 0.62, 0.36, 0.9, 0, 4);
  b.rosette(cx, 0.98, 0.1, 6, 1);
  const beadRow = [];
  for (let x = cx - bw + 0.2; x <= cx + bw - 0.2; x += 0.085) beadRow.push([x, 0.085]);
  b.beads(beadRow, 0.034, 0.7);
}

/** 涡卷坡的侧面：沿坡势一路向下的卷草，收在下端的大涡卷里 */
function paintRamp(b, w, h, info) {
  const { len, h0, er } = info;
  const top = (x) => {
    const x0 = len - er + Math.cos(130 * DEG) * er;
    const y0 = er + Math.sin(130 * DEG) * er;
    const s = Math.min(1, Math.max(0, (x - x0) / (0.55 - x0)));
    return y0 + (h0 - y0) * (1 - (1 - s) * (1 - s));
  };
  // 上缘的起线
  const rim = [];
  for (let i = 0; i <= 30; i++) {
    const x = 0.2 + (i / 30) * (len - er - 0.3);
    rim.push([x, top(x) - 0.13]);
  }
  b.ridge(rim, 0.035, 0.035, 0.75, 0.75, 4);
  b.ridge([[0.12, 0.1], [len - er - 0.2, 0.1]], 0.03, 0.03, 0.7, 0.7, 4);
  b.volute(len - er, er, er * 0.82, 130 * DEG, -1, 1.7, 0.05, 1);
  // 主卷草：在坡身中线上起伏
  const stem = [];
  for (let i = 0; i <= 60; i++) {
    const x = 0.35 + (i / 60) * (len - er - 0.75);
    const mid = (top(x) - 0.13 + 0.1) / 2;
    stem.push([x, mid + Math.sin(i * 0.42) * (top(x) - 0.4) * 0.13]);
  }
  b.rinceau(stem, 0.62, 1);
  b.rosette(0.42, h0 * 0.42, 0.2, 8, 1);
}

/** 券顶右半：券洞上的两道线脚、拱肩里的卷叶、与卷耳对应的涡卷，正中半枚花饰 */
function paintArch(b, w, h, info) {
  const { a, rise, xout, htop, rr } = info;
  const R = (a * a + rise * rise) / (2 * rise);
  const cy = rise - R;
  const a0 = Math.asin(a / R);
  for (const dr of [0.1, 0.26]) {
    const arc = [];
    for (let i = 0; i <= 20; i++) {
      const t = Math.PI / 2 - (i / 20) * a0 * 0.98;
      arc.push([Math.cos(t) * (R + dr), cy + Math.sin(t) * (R + dr)]);
    }
    b.ridge(arc, 0.03, 0.03, dr > 0.2 ? 0.85 : 0.7, dr > 0.2 ? 0.85 : 0.7, 4);
  }
  const rcx = xout - 0.5;
  const rcy = htop - 0.04;
  b.volute(rcx, rcy, rr * 0.86, 165 * DEG, -1, 1.7, 0.05, 1);
  b.acanthus(a + 0.12, 0.12, 62 * DEG, 0.62, 0.42, 0.95, -0.5, 4);
  b.acanthus(rcx - rr - 0.02, rcy - 0.1, 205 * DEG, 0.7, 0.4, 0.9, 0.5, 4);
  b.shell(0, htop - 0.34, 0.3, 10 * DEG, 170 * DEG, 8, 1);
  b.rosette(0, htop - 0.4, 0.09, 6, 1);
  b.ridge([[0.05, htop - 0.07], [rcx - rr * 0.9, htop - 0.07]], 0.028, 0.028, 0.7, 0.7, 4);
}

/** 观水法屏风的"武备图"：三种构图 */
function paintTrophy(b, w, h, kind) {
  const cx = w / 2;
  const cy = h / 2;
  b.frame(0.09, 0.09, w - 0.09, h - 0.09, 0.03, 0.6);
  b.frame(0.17, 0.17, w - 0.17, h - 0.17, 0.014, 0.42);
  b.bow(cx, h - 0.42, 0.3, 0.9);
  // 背后交叉的长兵：枪、戟、旗杆
  const pole = (ang, len, tip) => {
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const p0 = [cx - ca * len * 0.5, cy - 0.05 - sa * len * 0.5];
    const p1 = [cx + ca * len * 0.5, cy - 0.05 + sa * len * 0.5];
    b.ridge([p0, p1], 0.02, 0.02, 0.5, 0.5, 3);
    if (tip === 'spear') {
      b.leaf(p1[0], p1[1], ang, 0.2, 0.045, 0.7, 0, true);
      b.dome(p1[0], p1[1], 0.035, 0.7);
    } else if (tip === 'halberd') {
      b.leaf(p1[0], p1[1], ang, 0.18, 0.035, 0.7);
      b.ellipse(p1[0] - ca * 0.07 - sa * 0.07, p1[1] - sa * 0.07 + ca * 0.07, 0.11, 0.06, ang + 0.5, 0.65, 0.3);
    } else if (tip === 'flag') {
      // 飘卷的军旗：几道平行的褶
      for (let k = 0; k < 6; k++) {
        const o = 0.04 + k * 0.055;
        const fold = [];
        for (let i = 0; i <= 14; i++) {
          const t = i / 14;
          const along = -o - t * 0.02;
          const out = 0.03 + t * 0.52;
          fold.push([p1[0] + ca * along + sa * out * (ang > Math.PI / 2 ? 1 : -1) + Math.sin(t * 6 + k) * 0.012, p1[1] + sa * along - ca * out * (ang > Math.PI / 2 ? 1 : -1) + Math.sin(t * 5 + k * 0.7) * 0.02]);
        }
        b.ridge(fold, 0.034, 0.026, 0.62 - k * 0.03, 0.5 - k * 0.02, 4);
      }
      b.dome(p1[0], p1[1], 0.04, 0.75);
    }
  };
  if (kind === 0) {
    pole(58 * DEG, 1.9, 'flag');
    pole(122 * DEG, 1.9, 'flag');
    pole(74 * DEG, 1.8, 'spear');
    pole(106 * DEG, 1.8, 'halberd');
    // 正中：圆盾
    b.dome(cx, cy - 0.02, 0.42, 0.72, 0.55);
    b.ridge(ring(cx, cy - 0.02, 0.42), 0.03, 0.03, 0.85, 0.85, 4);
    b.ridge(ring(cx, cy - 0.02, 0.3), 0.014, 0.014, 0.8, 0.8, 3);
    b.rosette(cx, cy - 0.02, 0.2, 8, 0.95);
    b.dome(cx, cy - 0.02, 0.085, 1);
    // 盔
    helmet(b, cx, cy + 0.6, 0.26);
    // 下方：一对火炮、鼓
    cannon(b, cx - 0.36, cy - 0.74, 200 * DEG, 0.62);
    cannon(b, cx + 0.36, cy - 0.74, -20 * DEG, 0.62);
    drum(b, cx, cy - 0.68, 0.2);
  } else if (kind === 1) {
    pole(64 * DEG, 1.9, 'spear');
    pole(116 * DEG, 1.9, 'spear');
    pole(40 * DEG, 1.7, 'halberd');
    pole(140 * DEG, 1.7, 'halberd');
    // 正中：尖底盾
    heaterShield(b, cx, cy + 0.04, 0.52);
    helmet(b, cx, cy + 0.74, 0.22);
    // 箭囊与剑
    quiver(b, cx - 0.5, cy - 0.5, 115 * DEG, 0.62);
    sword(b, cx + 0.5, cy - 0.5, 62 * DEG, 0.9);
    drum(b, cx, cy - 0.72, 0.19);
  } else {
    pole(52 * DEG, 1.9, 'flag');
    pole(128 * DEG, 1.9, 'flag');
    pole(90 * DEG, 1.75, 'spear');
    // 正中：椭圆盾 + 交叉的剑
    sword(b, cx, cy, 38 * DEG, 1.3);
    sword(b, cx, cy, 142 * DEG, 1.3);
    b.ellipse(cx, cy, 0.4, 0.5, Math.PI / 2, 0.72, 0.5);
    b.ridge(ring(cx, cy, 0.37, 0.47), 0.028, 0.028, 0.86, 0.86, 4);
    b.acanthus(cx, cy - 0.3, 90 * DEG, 0.5, 0.32, 0.95, 0, 4);
    b.dome(cx, cy + 0.26, 0.07, 1);
    trumpet(b, cx - 0.42, cy - 0.66, 160 * DEG, 0.7);
    trumpet(b, cx + 0.42, cy - 0.66, 20 * DEG, 0.7);
    cannon(b, cx, cy - 0.8, 0, 0.5);
  }
  // 垂下的缎带与叶
  b.acanthus(cx - 0.12, 0.42, 205 * DEG, 0.36, 0.26, 0.75, 0.5, 3);
  b.acanthus(cx + 0.12, 0.42, -25 * DEG, 0.36, 0.26, 0.75, -0.5, 3);
  b.dome(cx, 0.36, 0.05, 0.85);
}

function ring(cx, cy, rx, ry = rx, n = 40) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

function helmet(b, x, y, s) {
  b.ellipse(x, y, s, s * 0.86, 0, 0.85, 0.2);
  b.ridge([[x - s * 1.05, y - s * 0.32], [x, y - s * 0.46], [x + s * 1.05, y - s * 0.32]], s * 0.1, s * 0.1, 0.8, 0.8, 4);
  b.ridge([[x, y - s * 0.4], [x, y + s * 0.9]], s * 0.07, s * 0.05, 0.95, 0.95, 3);
  // 盔缨
  b.acanthus(x, y + s * 0.85, 60 * DEG, s * 1.5, s * 0.8, 0.85, 0.7, 4);
  b.acanthus(x, y + s * 0.85, 120 * DEG, s * 1.2, s * 0.7, 0.8, -0.7, 3);
  b.dome(x, y + s * 0.9, s * 0.16, 1);
}

function cannon(b, x, y, ang, len) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const p0 = [x - ca * len * 0.5, y - sa * len * 0.5];
  const p1 = [x + ca * len * 0.5, y + sa * len * 0.5];
  b.ridge([p0, p1], len * 0.14, len * 0.095, 0.85, 0.8, 6);
  for (const t of [0.04, 0.3, 0.62, 0.95]) {
    const q = [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t];
    const hw = len * (0.15 - 0.045 * t);
    b.ridge([[q[0] - sa * hw, q[1] + ca * hw], [q[0] + sa * hw, q[1] - ca * hw]], len * 0.03, len * 0.03, 0.95, 0.95, 3);
  }
  b.dome(p0[0] - ca * len * 0.08, p0[1] - sa * len * 0.08, len * 0.07, 0.9);
  // 炮车轮
  const wx = x - ca * len * 0.12;
  const wy = y - Math.abs(len) * 0.2;
  b.ridge(ring(wx, wy, len * 0.2), len * 0.03, len * 0.03, 0.7, 0.7, 3);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI;
    b.ridge([[wx - Math.cos(a) * len * 0.2, wy - Math.sin(a) * len * 0.2], [wx + Math.cos(a) * len * 0.2, wy + Math.sin(a) * len * 0.2]], len * 0.014, len * 0.014, 0.6, 0.6, 2);
  }
  b.dome(wx, wy, len * 0.05, 0.8);
}

function drum(b, x, y, s) {
  // 侧放的军鼓：鼓身是横卧的圆柱
  const g = b.g;
  g.globalCompositeOperation = 'lighten';
  for (let k = 1; k <= 6; k++) {
    const d = 1 - (k - 0.5) / 6;
    g.fillStyle = b._gray(0.8 * Math.sqrt(1 - d * d));
    g.fillRect(x - s * 1.1, y - s * 0.75 * d, s * 2.2, s * 1.5 * d);
  }
  for (const sx of [-1, 1]) b.ridge([[x + sx * s * 1.1, y - s * 0.8], [x + sx * s * 1.1, y + s * 0.8]], s * 0.1, s * 0.1, 0.95, 0.95, 4);
  for (let k = 0; k < 6; k++) {
    const x0 = x - s + (k / 6) * 2 * s;
    b.ridge([[x0, y - s * 0.7], [x0 + s / 6, y + s * 0.7], [x0 + s / 3, y - s * 0.7]], s * 0.03, s * 0.03, 0.9, 0.9, 2);
  }
}

/** 尖底盾：上缘平、两侧收成一个尖，盾面微鼓，一道斜带，正中团花 */
function heaterShield(b, x, y, s) {
  const outline = (k) => {
    const pts = [];
    const top = 0.62 * s * k;
    const hw = 0.6 * s * k;
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      pts.push([x - hw + t * 2 * hw, y + top - Math.sin(t * Math.PI) * 0.05 * s]);
    }
    for (let i = 1; i <= 14; i++) {
      const t = i / 14; // 右侧：先直后收
      pts.push([x + hw * Math.cos(t * Math.PI * 0.5) ** 0.75, y + top - t * (top + 0.84 * s * k)]);
    }
    for (let i = 13; i >= 1; i--) {
      const t = i / 14;
      pts.push([x - hw * Math.cos(t * Math.PI * 0.5) ** 0.75, y + top - t * (top + 0.84 * s * k)]);
    }
    return pts;
  };
  const g = b.g;
  g.globalCompositeOperation = 'lighten';
  [[1, 0.3], [0.94, 0.5], [0.87, 0.62], [0.78, 0.7], [0.66, 0.74]].forEach(([k, h]) => {
    const pts = outline(k);
    g.fillStyle = b._gray(h);
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    g.fill();
  });
  const rim = outline(1);
  rim.push(rim[0]);
  b.ridge(rim, s * 0.05, s * 0.05, 0.9, 0.9, 4);
  b.ridge([[x - s * 0.5, y + s * 0.5], [x + s * 0.42, y - s * 0.36]], s * 0.07, s * 0.07, 0.86, 0.86, 4);
  b.rosette(x, y + s * 0.08, s * 0.2, 8, 1);
}

function sword(b, x, y, ang, len) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const p0 = [x - ca * len * 0.5, y - sa * len * 0.5];
  const p1 = [x + ca * len * 0.5, y + sa * len * 0.5];
  const guard = [p0[0] + ca * len * 0.2, p0[1] + sa * len * 0.2];
  b.ridge([guard, p1], len * 0.034, len * 0.008, 0.72, 0.6, 4);
  b.ridge([p0, guard], len * 0.028, len * 0.028, 0.8, 0.8, 3);
  b.ridge([[guard[0] - sa * len * 0.1, guard[1] + ca * len * 0.1], [guard[0] + sa * len * 0.1, guard[1] - ca * len * 0.1]], len * 0.026, len * 0.026, 0.9, 0.9, 3);
  b.dome(p0[0], p0[1], len * 0.045, 0.9);
}

function quiver(b, x, y, ang, len) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const p0 = [x - ca * len * 0.5, y - sa * len * 0.5];
  const p1 = [x + ca * len * 0.5, y + sa * len * 0.5];
  b.ridge([p0, p1], len * 0.1, len * 0.14, 0.78, 0.82, 5);
  for (let k = -2; k <= 2; k++) {
    const q = [p1[0] + ca * len * 0.3 - sa * k * len * 0.05, p1[1] + sa * len * 0.3 + ca * k * len * 0.05];
    b.ridge([p1, q], len * 0.012, len * 0.012, 0.6, 0.6, 2);
    b.leaf(q[0], q[1], ang + k * 0.05, len * 0.12, len * 0.03, 0.7, 0, false);
  }
  b.ridge([[p1[0] - sa * len * 0.15, p1[1] + ca * len * 0.15], [p1[0] + sa * len * 0.15, p1[1] - ca * len * 0.15]], len * 0.025, len * 0.025, 0.95, 0.95, 3);
}

function trumpet(b, x, y, ang, len) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const p0 = [x - ca * len * 0.5, y - sa * len * 0.5];
  const p1 = [x + ca * len * 0.5, y + sa * len * 0.5];
  b.ridge([p0, [x, y], p1], len * 0.03, len * 0.13, 0.75, 0.85, 5);
  b.dome(p1[0], p1[1], len * 0.13, 0.9, 0.35);
}

/** 葡萄柱：绕柱一周的藤蔓，满挂葡萄与叶。左右首尾相接 */
function paintVine(b, w, h) {
  const draw = (ox) => {
    // 两根主藤呈"之"字盘上去
    for (let v = 0; v < 2; v++) {
      const stem = [];
      for (let i = 0; i <= 80; i++) {
        const t = i / 80;
        stem.push([ox + w * (0.25 + 0.5 * v) + Math.sin(t * Math.PI * 4 + v * Math.PI) * w * 0.2, t * h]);
      }
      b.ridge(stem, 0.03, 0.03, 0.7, 0.7, 4);
      for (let k = 0; k < 9; k++) {
        const i = 5 + k * 8 + v * 4;
        if (i >= stem.length - 1) break;
        const p = stem[i];
        const dir = Math.cos((i / 80) * Math.PI * 4 + v * Math.PI) > 0 ? 1 : -1;
        if (k % 2 === 0) {
          b.vineLeaf(p[0] + dir * 0.16, p[1] + 0.05, (dir > 0 ? 20 : 160) * DEG, 0.27, 0.85);
          b.grapes(p[0] - dir * 0.14, p[1] - 0.02, 0.4, 1);
        } else {
          b.grapes(p[0] + dir * 0.18, p[1], 0.36, 1);
          b.vineLeaf(p[0] - dir * 0.16, p[1] + 0.1, (dir > 0 ? 150 : 30) * DEG, 0.24, 0.8);
          b.tendril(p[0] - dir * 0.06, p[1] + 0.22, (dir > 0 ? 130 : 50) * DEG, 0.26, 0.55, dir);
        }
      }
    }
  };
  draw(-w);
  draw(0);
  draw(w);
}

/** 壁柱上的垂饰：缎带结下一长串花、果、叶 */
function paintPilaster(b, w, h) {
  const cx = w / 2;
  b.frame(0.05, 0.05, w - 0.05, h - 0.05, 0.016, 0.5);
  b.bow(cx, h - 0.26, 0.2, 0.9);
  b.ridge([[cx, h - 0.3], [cx, 0.5]], 0.014, 0.014, 0.6, 0.6, 3);
  let y = h - 0.55;
  let k = 0;
  while (y > 0.55) {
    const kind = k % 3;
    if (kind === 0) {
      b.acanthus(cx, y, 205 * DEG, 0.2, 0.16, 0.8, 0.5, 3);
      b.acanthus(cx, y, -25 * DEG, 0.2, 0.16, 0.8, -0.5, 3);
      b.rosette(cx, y, 0.085, 6, 1);
      y -= 0.3;
    } else if (kind === 1) {
      b.vineLeaf(cx, y + 0.02, 90 * DEG, 0.14, 0.75);
      b.grapes(cx, y, 0.3, 1);
      y -= 0.44;
    } else {
      for (const s of [-1, 1]) b.dome(cx + s * 0.07, y, 0.062, 0.9);
      b.dome(cx, y - 0.07, 0.07, 1);
      b.leaf(cx, y + 0.05, 150 * DEG, 0.16, 0.045, 0.75);
      b.leaf(cx, y + 0.05, 30 * DEG, 0.16, 0.045, 0.75);
      y -= 0.3;
    }
    k++;
  }
  b.leaf(cx, 0.52, -90 * DEG, 0.22, 0.05, 0.85);
  b.dome(cx, 0.24, 0.03, 0.8);
}

/** 檐壁的连续卷草（左右可平铺） */
function paintFrieze(b, w, h) {
  const draw = (ox) => {
    const stem = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      stem.push([ox + t * w, h * 0.5 + Math.sin(t * Math.PI * 4) * h * 0.2]);
    }
    b.ridge(stem, 0.02, 0.02, 0.8, 0.8, 3);
    for (let k = 0; k < 4; k++) {
      const x = ox + (k + 0.5) * (w / 4);
      const up = k % 2 === 0 ? 1 : -1;
      b.volute(x, h * 0.5 + up * h * 0.1, h * 0.26, (up > 0 ? -70 : 70) * DEG, up, 1.4, 0.022, 1);
      b.acanthus(x - w * 0.11, h * 0.5 - up * h * 0.12, (up > 0 ? 30 : -30) * DEG, h * 0.5, h * 0.4, 0.9, up * 0.6, 3);
      b.rosette(x, h * 0.5 + up * h * 0.1, h * 0.085, 6, 1);
    }
  };
  draw(-w);
  draw(0);
  draw(w);
  b.ridge([[-1, 0.03], [w + 1, 0.03]], 0.014, 0.014, 0.6, 0.6, 3);
  b.ridge([[-1, h - 0.03], [w + 1, h - 0.03]], 0.014, 0.014, 0.6, 0.6, 3);
}

/** 斜万字锦（黄花阵阵墙下半截）：一个个斜放的万字，左右可平铺 */
function paintFret(b, w, h) {
  const n = 8;
  const c = w / n;
  const a = c * 0.36;
  const q = Math.SQRT1_2;
  const at = (x, y, u, v) => [x + (u - v) * q * a, y + (u + v) * q * a];
  for (let j = -1; j <= Math.ceil(h / (c / 2)); j++) {
    for (let i = -1; i <= n; i++) {
      const x = (i + (j & 1 ? 0.5 : 0)) * c;
      const y = h * 0.5 + (j - 1.5) * (c / 2);
      for (const [u, v] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) b.ridge([at(x, y, 0, 0), at(x, y, u, v), at(x, y, u - v, v + u)], 0.017, 0.017, 0.85, 0.85, 3);
    }
  }
  b.ridge([[-1, 0.03], [w + 1, 0.03]], 0.018, 0.018, 0.8, 0.8, 3);
  b.ridge([[-1, h - 0.03], [w + 1, h - 0.03]], 0.018, 0.018, 0.8, 0.8, 3);
}

/** 团窠：椭圆牌面，上贝壳、两侧涡卷与莨苕（石龛翼墙、台帮上用） */
function paintCartouche(b, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  b.ridge(ring(cx, cy, w * 0.26, h * 0.3), 0.045, 0.045, 0.9, 0.9, 5);
  b.ellipse(cx, cy, w * 0.22, h * 0.26, 0, 0.5, 0.75);
  b.rosette(cx, cy, w * 0.13, 8, 0.95);
  b.shell(cx, cy + h * 0.3, w * 0.17, 15 * DEG, 165 * DEG, 7, 1);
  for (const s of [1, -1]) {
    b.volute(cx + s * w * 0.34, cy - h * 0.12, w * 0.11, (s > 0 ? 180 : 0) * DEG, -s, 1.5, 0.03, 1);
    b.volute(cx + s * w * 0.3, cy + h * 0.2, w * 0.085, (s > 0 ? 200 : -20) * DEG, s, 1.4, 0.026, 0.95);
    b.acanthus(cx + s * w * 0.27, cy - h * 0.02, (s > 0 ? 35 : 145) * DEG, w * 0.27, w * 0.2, 0.9, s * 0.6, 4);
    b.acanthus(cx + s * w * 0.2, cy - h * 0.27, (s > 0 ? -50 : 230) * DEG, w * 0.24, w * 0.18, 0.85, -s * 0.5, 3);
  }
  b.acanthus(cx, cy - h * 0.3, -90 * DEG, h * 0.18, w * 0.16, 0.9, 0, 3);
}

// ---------- 图集 ----------

const TILES = [
  // [名称, 宽(米), 高(米), 每米像素, 画法]
  ['trophy0', 2.05, 2.3, 250, (b, w, h) => paintTrophy(b, w, h, 0)],
  ['trophy1', 2.05, 2.3, 250, (b, w, h) => paintTrophy(b, w, h, 1)],
  ['trophy2', 2.05, 2.3, 250, (b, w, h) => paintTrophy(b, w, h, 2)],
  ['pendant', 0.9, 1.8, 300, paintPendant],
  ['vine', 2.76, 4.1, 150, paintVine],
  ['console', 3.3, 1.9, 240, null],
  ['arch', 2.7, 1.6, 250, null],
  ['ramp', 5.4, 2.4, 190, null],
  ['cartouche', 1.6, 1.6, 250, paintCartouche],
  ['pilaster', 0.6, 3.4, 188, paintPilaster],
  ['frieze', 2.4, 0.5, 220, paintFrieze],
  ['fret', 2.4, 0.5, 220, paintFret],
];

/**
 * 把一行打包成 RGBA。单独写成一个小函数、一行调一次：调上几百次它就被编译成优化过的机器码；
 * 写在 getRelief 那个大函数里的话，整个循环只进一次，大半时间跑的是没优化的代码
 */
function packRow(data, o, H, row, up, dn, Ws, sw, sh, fyRaw, QD, GK) {
  const fy = Math.min(sh - 1.001, Math.max(0, fyRaw));
  const y0 = Math.floor(fy);
  const ty = fy - y0;
  const w0 = y0 * sw;
  const w1 = w0 + sw;
  const last = SIZE - 1;
  for (let xx = 0; xx < SIZE; xx++, o += 4) {
    const fx = Math.min(sw - 1.001, Math.max(0, (xx + 0.5) / QD - 0.5));
    const x0 = fx | 0;
    const tx = fx - x0;
    const a = Ws[w0 + x0] + (Ws[w0 + x0 + 1] - Ws[w0 + x0]) * tx;
    const b = Ws[w1 + x0] + (Ws[w1 + x0 + 1] - Ws[w1 + x0]) * tx;
    const h = H[row + xx];
    const xl = H[row + (xx > 0 ? xx - 1 : 0)];
    const xr = H[row + (xx < last ? xx + 1 : xx)];
    data[o] = h * 255;
    data[o + 1] = (xr - xl) * GK + 127.5;
    data[o + 2] = (H[up + xx] - H[dn + xx]) * GK + 127.5; // 贴图里 v 向上
    data[o + 3] = (1 - Math.max(0, a + (b - a) * ty - h) * 2.6) * 255;
  }
}

/** 横向 / 纵向的 [1 2 3 2 1] / 9 平滑，各一行（同样为了让它们早点被优化，单独成函数） */
function blurRowH(H, tmp, o) {
  const K = 1 / 9;
  for (let xx = 2; xx < SIZE - 2; xx++) tmp[o + xx] = (H[o + xx - 2] + H[o + xx + 2] + 2 * (H[o + xx - 1] + H[o + xx + 1]) + 3 * H[o + xx]) * K;
  for (const xx of [0, 1, SIZE - 2, SIZE - 1]) {
    const c = (d) => H[o + Math.min(SIZE - 1, Math.max(0, xx + d))];
    tmp[o + xx] = (c(-2) + c(2) + 2 * (c(-1) + c(1)) + 3 * c(0)) * K;
  }
}
function blurRowV(tmp, S, o, a2, a1, b1, b2) {
  const K = 1 / 9;
  for (let xx = 0; xx < SIZE; xx++) S[o + xx] = (tmp[a2 + xx] + tmp[b2 + xx] + 2 * (tmp[a1 + xx] + tmp[b1 + xx]) + 3 * tmp[o + xx]) * K;
}

let instance = null;

/** 取得浮雕图集（首次调用时绘制） */
export function getRelief() {
  const info = L.carve;
  if (instance) return instance;
  const t0 = performance.now();
  const cv = document.createElement('canvas');
  cv.width = cv.height = SIZE;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000';
  g.fillRect(0, 0, SIZE, SIZE);
  const rng = new RNG(3301);
  const tiles = {};
  let x = GUTTER;
  let y = GUTTER;
  let rowH = 0;
  let usedH = 0;
  const painters = { console: (b, w, h) => paintConsole(b, w, h, info.console), arch: (b, w, h) => paintArch(b, w, h, info.arch), ramp: (b, w, h) => paintRamp(b, w, h, info.ramp) };
  for (const [name, wm, hm, ppm, fn] of TILES) {
    const w = Math.round(wm * ppm);
    const h = Math.round(hm * ppm);
    if (x + w + GUTTER > SIZE) {
      x = GUTTER;
      y += rowH + GUTTER;
      rowH = 0;
    }
    if (y + h + GUTTER > SIZE) throw new Error(`浮雕图集放不下：${name}`);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    // 局部坐标：原点在左下角，y 向上，单位米
    g.translate(x, y + h);
    g.scale(ppm, -ppm);
    (fn || painters[name])(new Brush(g, rng), wm, hm);
    g.restore();
    tiles[name] = { rect: [x / SIZE, 1 - (y + h) / SIZE, w / SIZE, h / SIZE], w: wm, h: hm };
    x += w + GUTTER;
    rowH = Math.max(rowH, h);
    usedH = Math.max(usedH, y + h + GUTTER);
  }
  // 留一小格纯平的：给没有雕刻的面用
  tiles.blank = { rect: [(SIZE - 10) / SIZE, 6 / SIZE, 4 / SIZE, 4 / SIZE], w: 1, h: 1 };
  g.fillStyle = '#000';
  g.fillRect(SIZE - 20, SIZE - 20, 20, 20);

  const tPaint = performance.now();
  // ---------- 高度图 → 浮点平滑 → 梯度 + 遮蔽 ----------
  const rows = Math.min(SIZE, usedH);
  const img = g.getImageData(0, 0, SIZE, SIZE).data;
  const n = SIZE * SIZE;
  let H = new Float32Array(n);
  for (let i = 0; i < n; i++) H[i] = img[i * 4] / 255;
  const tmp = new Float32Array(n);
  // 平滑：抹掉 8 位灰度的台阶，否则法线上会出现一圈圈等高线。
  // 核是 [1 2 3 2 1] / 9（等于连做两遍三点方框模糊），横竖各一遍；四百万像素，写成整行直通的循环
  const S = new Float32Array(n);
  for (let yy = 0; yy < rows; yy++) blurRowH(H, tmp, yy * SIZE);
  for (let yy = 0; yy < rows; yy++) blurRowV(tmp, S, yy * SIZE, Math.max(0, yy - 2) * SIZE, Math.max(0, yy - 1) * SIZE, Math.min(rows - 1, yy + 1) * SIZE, Math.min(rows - 1, yy + 2) * SIZE);
  H = S;
  // 大半径模糊 → 遮蔽：比周围低的地方（被高处围住的凹处）发暗
  // 这张图只要"周围大致多高"，所以缩到四分之一再模糊，用的时候插值：比在原尺寸上做快十几倍
  const QD = 4;
  const sw = SIZE / QD;
  const sh = Math.ceil(rows / QD);
  let Ws = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      let acc = 0;
      for (let dy = 0; dy < QD; dy++) {
        const o = Math.min(rows - 1, y * QD + dy) * SIZE + x * QD;
        acc += H[o] + H[o + 1] + H[o + 2] + H[o + 3];
      }
      Ws[y * sw + x] = acc / (QD * QD);
    }
  }
  for (let pass = 0; pass < 4; pass++) {
    const dst = new Float32Array(sw * sh);
    const vert = pass % 2 === 1;
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        let acc = 0;
        for (let k = -2; k <= 2; k++) acc += vert ? Ws[Math.min(sh - 1, Math.max(0, y + k)) * sw + x] : Ws[y * sw + Math.min(sw - 1, Math.max(0, x + k))];
        dst[y * sw + x] = acc / 5;
      }
    }
    Ws = dst;
  }
  const tBlur = performance.now();
  // 打包成 RGBA：高度、两个方向的梯度、遮蔽。四百万像素 —— 写成整行直通的循环：
  // 四分之一尺寸的那张"周围多高"按行按列插值（行上的权重一行算一次），取整和截断交给 Uint8ClampedArray
  const data = new Uint8ClampedArray(n * 4);
  const GK = RELIEF_GRAD_K * 0.5 * 0.5 * 255;
  for (let yy = 0; yy < SIZE; yy++) {
    const dstRow = (SIZE - 1 - yy) * SIZE * 4; // 画布第 0 行在上，贴图 v=0 在下
    if (yy >= rows) {
      for (let xx = 0, o = dstRow; xx < SIZE; xx++, o += 4) {
        data[o] = 0;
        data[o + 1] = 128;
        data[o + 2] = 128;
        data[o + 3] = 255;
      }
      continue;
    }
    packRow(data, dstRow, H, yy * SIZE, Math.max(0, yy - 1) * SIZE, Math.min(rows - 1, yy + 1) * SIZE, Ws, sw, sh, (yy + 0.5) / QD - 0.5, QD, GK);
  }
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;

  // height：平滑后的高度图（画布的行序，第 0 行在上）。搭建几何体时按它把浮雕真正顶起来；世界搭完后调 release() 释放
  instance = {
    texture: tex,
    tiles,
    canvas: cv,
    height: H,
    rows,
    ms: Math.round(performance.now() - t0),
    parts: [Math.round(tPaint - t0), Math.round(tBlur - tPaint), Math.round(performance.now() - tBlur)],
    release() {
      this.height = null;
    },
  };
  return instance;
}
