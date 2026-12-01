import * as THREE from 'three';
import { extrudeOutline, lathe, merge, spiralBand, strip, surface, sweep, xf } from './kit.js';

// 西洋楼的巴洛克构件：涡卷、线脚、宝瓶、柱式。形状参照遗址实物照片推定。

const DEG = Math.PI / 180;

/** 沿 X 镜像一个几何体（修正绕序与法线） */
export function mirrorX(geo) {
  const g = strip(geo.clone());
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 3) {
    p[i] = -p[i];
    n[i] = -n[i];
  }
  for (let i = 0; i < p.length; i += 9) {
    for (let k = 0; k < 3; k++) {
      let t = p[i + 3 + k];
      p[i + 3 + k] = p[i + 6 + k];
      p[i + 6 + k] = t;
      t = n[i + 3 + k];
      n[i + 3 + k] = n[i + 6 + k];
      n[i + 6 + k] = t;
    }
  }
  return g;
}

const arc = (cx, cy, r, a0, a1, steps) => {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = (a0 + ((a1 - a0) * i) / steps) * DEG;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
};

// ---------- 线脚剖面（[外挑, 高度]，自下而上） ----------

/** 檐口：下枭、挑檐、上枭。h 总高，p 总外挑 */
export function corniceProfile(h = 0.7, p = 0.32) {
  return [
    [0, 0], [p * 0.12, 0], [p * 0.12, h * 0.1], [p * 0.05, h * 0.14], [p * 0.05, h * 0.26],
    [p * 0.2, h * 0.34], [p * 0.42, h * 0.46], [p * 0.5, h * 0.5], [p * 0.5, h * 0.58],
    [p * 0.86, h * 0.62], [p * 0.86, h * 0.8], [p, h * 0.86], [p, h], [0, h],
  ];
}

/** 柱础 / 勒脚：下大上小的叠涩 */
export function baseProfile(h = 0.5, p = 0.18) {
  return [
    [0, 0], [p, 0], [p, h * 0.34], [p * 0.82, h * 0.42], [p * 0.92, h * 0.56], [p * 0.6, h * 0.7],
    [p * 0.3, h * 0.8], [p * 0.3, h * 0.92], [0, h],
  ];
}

/** 腰线：一道凸圆线 */
export function bandProfile(h = 0.16, p = 0.06) {
  return [[0, 0], [p * 0.5, 0], [p, h * 0.3], [p, h * 0.7], [p * 0.5, h], [0, h]];
}

export function rectPath(w, d, cx = 0, cz = 0) {
  const hw = w / 2;
  const hd = d / 2;
  return [[cx - hw, cz - hd], [cx + hw, cz - hd], [cx + hw, cz + hd], [cx - hw, cz + hd]];
}

/** 绕矩形一圈的线脚（檐口、柱帽、勒脚） */
export function ringMolding(profile, w, d) {
  return sweep(profile, rectPath(w, d), { closed: true });
}

// ---------- 大水法石龛构件 ----------

/**
 * 涡卷基座：大水法每根石墩下部向两侧张开的巨大涡卷托座（现存遗址最具辨识度的造型）。
 * tw/bw 为顶、底的半宽，h 高，depth 进深。正面为 XY 平面，底在 y=0。
 */
export function consoleBase(tw, bw, h, depth) {
  const right = [[0, 0], [bw, 0], [bw, h * 0.1]];
  right.push(...arc(bw - h * 0.03, h * 0.25, h * 0.15, -78, 96, 9)); // 下端外鼓的涡卷头
  const ex = bw - h * 0.045;
  const ey = h * 0.4;
  for (let i = 1; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2); // 内凹的大弧，收到墩身宽度
    right.push([ex - (ex - tw) * Math.sin(a), h - (h - ey) * Math.cos(a)]);
  }
  right.push([0, h]);
  const left = right.slice(1, -1).reverse().map((p) => [-p[0], p[1]]);
  const outline = right.concat(left);
  const body = extrudeOutline(outline, depth, { bevel: 0.045 });
  // 涡卷头正背两面的螺旋浮雕
  const parts = [body];
  for (const sx of [1, -1]) {
    for (const sz of [1, -1]) {
      const sp = extrudeOutline(spiralBand(0, 0, h * 0.135, h * 0.02, 1.5, h * 0.045, -90 * DEG, 1, 30), 0.05);
      const g = sx > 0 ? sp : mirrorX(sp);
      parts.push(xf(g, { x: sx * (bw - h * 0.03), y: h * 0.25, z: sz * (depth / 2 + 0.012) }));
    }
  }
  return merge(parts);
}

/**
 * 石龛券顶的右半：下缘是一道平缓的弧券，外轮廓在上角卷成一个大涡卷（遗址上那对"卷耳"）。
 * a 半跨，rise 矢高，xout 外半宽，htop 中部顶高，rr 卷耳半径。原点在起拱线中点。左半用 mirrorX。
 */
export function archHalf(a = 1.25, rise = 0.45, xout = 2.5, htop = 1.02, depth = 1.15, rr = 0.55) {
  const R = (a * a + rise * rise) / (2 * rise);
  const cy = rise - R;
  const a0 = Math.asin(a / R) / DEG;
  const rcx = xout - 0.5;
  const rcy = htop - 0.04;
  const pts = [];
  pts.push(...arc(0, cy, R, 90, 90 - a0, 10)); // 弧券下缘
  pts.push([xout, 0], [xout, 0.35]);
  pts.push(...arc(rcx, rcy, rr, -60, 165, 18)); // 卷耳
  pts.push([0, htop]);
  const body = extrudeOutline(pts, depth, { bevel: 0.04 });
  const parts = [body];
  for (const sz of [1, -1]) {
    const sp = extrudeOutline(spiralBand(0, 0, rr * 0.9, 0.05, 1.7, 0.14, 165 * DEG, -1, 36), 0.06);
    parts.push(xf(sp, { x: rcx, y: rcy, z: sz * (depth / 2 + 0.015) }));
  }
  // 券脸：沿券洞的一道凸线
  const face = [];
  face.push(...arc(0, cy, R + 0.3, 90, 90 - a0 * 0.92, 10));
  face.push(...arc(0, cy, R + 0.1, 90 - a0 * 0.92, 90, 10));
  for (const sz of [1, -1]) parts.push(xf(extrudeOutline(face, 0.07), { z: sz * (depth / 2 + 0.02) }));
  return merge(parts);
}

/** 垂挂的葡萄串（远瀛观石柱"下垂式葡萄花纹"、石墩嵌板上的垂饰） */
export function pendant(h = 0.9, w = 0.3) {
  const parts = [];
  const rows = 6;
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1);
    const n = Math.max(1, Math.round(3 * (1 - t * 0.75)));
    const rad = w * (0.2 - 0.07 * t);
    for (let i = 0; i < n; i++) {
      const g = new THREE.IcosahedronGeometry(rad, 1);
      g.scale(1, 1, 0.7);
      g.translate((i - (n - 1) / 2) * rad * 1.5 + (rnd() - 0.5) * rad * 0.5, -h * (0.22 + 0.7 * t), rad * 0.5);
      parts.push(g);
    }
  }
  // 顶部两片叶
  for (const s of [1, -1]) {
    const leaf = new THREE.SphereGeometry(w * 0.34, 8, 6);
    leaf.scale(1, 0.55, 0.35);
    leaf.rotateZ(s * 0.5);
    leaf.translate(s * w * 0.3, -h * 0.08, w * 0.06);
    parts.push(leaf);
  }
  return merge(parts);
}

/**
 * 涡卷坡：石龛两翼由高到低的巨型涡卷石（遗址右侧那块"滑梯"状的大石）。
 * 原点在靠石墩一侧的底角，向 +x 降低。len 长，h0 内端高，depth 进深。
 */
export function scrollRamp(len = 5.2, h0 = 2.7, depth = 1.45) {
  const er = 0.5;
  const pts = [[0, 0], [len, 0]];
  pts.push(...arc(len - er, er, er, -90, 130, 14)); // 下端的卷头
  const x0 = len - er + Math.cos(130 * DEG) * er;
  const y0 = er + Math.sin(130 * DEG) * er;
  const x1 = 0.55;
  for (let i = 1; i <= 14; i++) {
    const s = i / 14; // 上缘：向外鼓起的弧
    const k = 1 - (1 - s) * (1 - s);
    pts.push([x0 + (x1 - x0) * s, y0 + (h0 - y0) * k]);
  }
  pts.push(...arc(0.3, h0 - 0.3, 0.3, 60, 180, 6)); // 上端的小卷
  const body = extrudeOutline(pts, depth, { bevel: 0.05 });
  const parts = [body];
  for (const sz of [1, -1]) {
    const sp = extrudeOutline(spiralBand(0, 0, er * 0.88, 0.05, 1.6, 0.13, 130 * DEG, -1, 32), 0.06);
    parts.push(xf(sp, { x: len - er, y: er, z: sz * (depth / 2 + 0.015) }));
    // 侧面的弧形起线，暗示原有的卷草浮雕
    const band = [];
    for (let i = 0; i <= 12; i++) {
      const s = i / 12;
      const k = 1 - (1 - s) * (1 - s);
      band.push([x0 + (x1 - x0) * s - 0.1, (y0 + (h0 - y0) * k) * 0.72 - 0.05]);
    }
    for (let i = 12; i >= 0; i--) {
      const s = i / 12;
      const k = 1 - (1 - s) * (1 - s);
      band.push([x0 + (x1 - x0) * s - 0.1, (y0 + (h0 - y0) * k) * 0.72 - 0.19]);
    }
    parts.push(xf(extrudeOutline(band, 0.05), { z: sz * (depth / 2 + 0.012) }));
  }
  return merge(parts);
}

// ---------- 通用装饰件 ----------

/** 宝瓶 / 花盆 */
export function urn(h = 1.2, r = 0.36) {
  const p = [
    [0, 0], [r * 0.62, 0], [r * 0.62, h * 0.06], [r * 0.3, h * 0.1], [r * 0.24, h * 0.2], [r * 0.5, h * 0.3],
    [r * 0.95, h * 0.46], [r, h * 0.56], [r * 0.86, h * 0.68], [r * 0.5, h * 0.76], [r * 0.44, h * 0.82],
    [r * 0.62, h * 0.86], [r * 0.58, h * 0.9], [r * 0.2, h * 0.95], [r * 0.12, h], [0, h],
  ];
  return lathe(p, 16);
}

/** 方尖塔式望柱头（石墩顶、观水法两侧的石塔） */
export function obelisk(base = 0.9, h = 2.4) {
  const g = new THREE.CylinderGeometry(base * 0.16, base * 0.7071, h * 0.86, 4, 1);
  g.rotateY(Math.PI / 4);
  g.translate(0, h * 0.43, 0);
  const ball = new THREE.SphereGeometry(base * 0.2, 12, 8);
  ball.translate(0, h * 0.86 + base * 0.14, 0);
  return merge([g, ball]);
}

/** 西式宝瓶栏杆的一根瓶柱 */
export function baluster(h = 0.62, r = 0.1) {
  // 全场有七百多根瓶柱，每根不到一米高：轮廓取 11 个点、周向 8 段就够了（原来 14 点 10 段，占了全场四分之一的三角形）
  const p = [
    [0, 0], [r * 0.9, 0], [r * 0.9, h * 0.07], [r * 0.5, h * 0.12], [r, h * 0.36],
    [r * 0.92, h * 0.48], [r * 0.42, h * 0.72], [r * 0.62, h * 0.87],
    [r * 0.85, h * 0.94], [r * 0.85, h], [0, h],
  ];
  return lathe(p, 8);
}

/** 圆花饰 */
export function rosette(r = 0.3, petals = 8, depth = 0.1) {
  const pts = [];
  const n = petals * 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.72 + 0.28 * Math.abs(Math.cos((petals * a) / 2));
    pts.push([Math.cos(a) * r * k, Math.sin(a) * r * k]);
  }
  const g = extrudeOutline(pts, depth, { bevel: depth * 0.3 });
  const boss = new THREE.SphereGeometry(r * 0.28, 10, 8);
  boss.scale(1, 1, 0.6);
  boss.translate(0, 0, depth * 0.5);
  return merge([g, boss]);
}

/** 贝壳形龛顶 / 冠饰：带放射棱的扇面 */
export function shellFan(r = 1.0, depth = 0.35, ribs = 9) {
  return surface(
    (u, v, p) => {
      const a = Math.PI * u;
      const rad = r * (0.12 + 0.88 * v) * (1 + 0.07 * Math.cos(ribs * 2 * a) * v);
      const bulge = Math.sin(v * Math.PI * 0.5) * depth * (1 + 0.25 * Math.cos(ribs * 2 * a));
      p.set(-Math.cos(a) * rad, Math.sin(a) * rad, bulge * (1 - v * 0.55));
    },
    ribs * 4,
    6,
    { doubleSided: true },
  );
}

// ---------- 柱式 ----------

/** 圆柱身：带收分与卷杀 */
export function roundShaft(r = 0.42, h = 5, seg = 20) {
  const pts = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const k = 1 - 0.14 * t * t + 0.02 * Math.sin(Math.PI * t);
    pts.push([r * k, h * t]);
  }
  pts.unshift([0, 0]);
  pts.push([0, h]);
  return lathe(pts, seg);
}

/** 柱础：方础上叠圆盘线脚 */
export function columnBase(r = 0.42, h = 0.5) {
  const plinth = new THREE.BoxGeometry(r * 2.7, h * 0.36, r * 2.7);
  plinth.translate(0, h * 0.18, 0);
  const p = [
    [0, h * 0.36], [r * 1.3, h * 0.36], [r * 1.34, h * 0.5], [r * 1.24, h * 0.6], [r * 1.08, h * 0.64],
    [r * 1.05, h * 0.74], [r * 1.18, h * 0.84], [r * 1.14, h * 0.94], [r * 1.02, h], [0, h],
  ];
  return merge([plinth, lathe(p, 20)]);
}

/** 复合式柱头：钟形头身 + 两圈莨苕叶 + 四角涡卷 + 方形顶板 */
export function capital(r = 0.42, h = 0.9) {
  const parts = [];
  const bell = lathe(
    [[0, 0], [r * 0.9, 0], [r * 0.98, h * 0.04], [r * 0.9, h * 0.08], [r * 0.92, h * 0.4], [r * 1.12, h * 0.7], [r * 1.34, h * 0.84], [0, h * 0.84]],
    16,
  );
  parts.push(bell);
  const leaf = (row) =>
    surface(
      (u, v, p) => {
        const w = (1 - Math.pow(Math.abs(u * 2 - 1), 2.2)) * (1 - v * 0.55);
        const side = (u - 0.5) * r * 0.62 * (0.35 + 0.65 * Math.sqrt(Math.max(0, 1 - v * v * 0.7)));
        const lift = v * h * (row ? 0.56 : 0.36) + (row ? h * 0.12 : h * 0.06);
        const out = r * 0.94 + r * 0.16 * v + r * 0.34 * Math.pow(v, 3) + w * r * 0.05;
        p.set(side, lift - Math.pow(v, 4) * h * 0.09, out);
      },
      4,
      5,
      { doubleSided: true },
    );
  for (let row = 0; row < 2; row++) {
    const g = leaf(row);
    for (let i = 0; i < 8; i++) parts.push(xf(g, { ry: ((i + row * 0.5) / 8) * Math.PI * 2 }));
  }
  const vol = extrudeOutline(spiralBand(0, 0, h * 0.2, h * 0.03, 1.4, h * 0.07, 200 * DEG, -1, 20), r * 0.3);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    parts.push(xf(vol, { ry: a - Math.PI / 2, x: Math.sin(a) * r * 1.42, y: h * 0.68, z: Math.cos(a) * r * 1.42 }));
  }
  const abacus = new THREE.BoxGeometry(r * 3.0, h * 0.14, r * 3.0);
  abacus.translate(0, h * 0.93, 0);
  parts.push(abacus);
  return merge(parts);
}

/** 方墩柱帽（矩形平面的檐口块，实心） */
export function pierCap(w, d, h = 0.7, p = 0.3) {
  const ring = ringMolding(corniceProfile(h, p), w, d);
  const core = new THREE.BoxGeometry(w, h, d);
  core.translate(0, h / 2, 0);
  const top = new THREE.BoxGeometry(w + p * 2, 0.02, d + p * 2);
  top.translate(0, h - 0.01, 0);
  return merge([ring, core, top]);
}
