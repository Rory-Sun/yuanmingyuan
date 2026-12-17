import * as THREE from 'three';

/**
 * 室内用的几张贴图，都是在浏览器里现画的（没有外部图片）。
 *   art     —— 一张图集，4 × 4 格：挂毯四幅、地毯三张、屏风画、窗外的天光、青花瓶的花纹、天花的灯池、壁龛的花砖……
 *   wall    —— 墙上裱的织锦（缠枝花，浅色，颜色由每件的 tint 乘上去），一格一个循环
 *   parquet —— 拼花木地板，一格是一块（凡尔赛式：方框里斜拼）
 *   checker —— 黑白斜格的石地面
 * 这些画的内容全是我画的示意。挂毯：远瀛观那六幅是布歇（Boucher）设计、博韦厂 1758–60 年织的第二套《中国组画》
 * （法国人想象的中国：翘角亭子、大伞、戴斗笠的人）—— 这里只按这个路数画了四幅大意，不是摹本。
 */
export const ART_GRID = 6;
export const ART_TILES = { tapA: 0, tapB: 1, tapC: 2, tapD: 3, carpetRed: 4, carpetBlue: 5, carpetGreen: 6, screen: 7, window: 8, vase: 9, rose: 10, niche: 11, sunwin: 11, sky: 12, shadeBlob: 13, shadeGrad: 14, pool: 15, tjWall: 16, tjCeil: 17, euroVase: 18, brocade: 19, figSilk: 20, oil: 21, figSilkB: 22, figSilkC: 23, figSilkD: 24, relA: 25, relB: 26, relC: 27, dial: 28, portA: 29, portB: 30, portC: 31, portD: 32, grille: 33, coffer: 34, screenB: 35 };

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ell = (g, x, y, rx, ry, rot = 0) => {
  g.beginPath();
  g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2);
  g.fill();
};

/** 一朵小花：几瓣加一个心 */
function flower(g, x, y, r, petal, heart, n = 5) {
  g.fillStyle = petal;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    ell(g, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.55, r * 0.36, a);
  }
  g.fillStyle = heart;
  ell(g, x, y, r * 0.3, r * 0.3);
}

/** 一棵树：树干加一团团叶子，从暗到亮叠三层 */
function tree(g, R, x, base, h, w, tones) {
  g.strokeStyle = '#4a3a26';
  g.lineWidth = Math.max(0.5, w * 0.09);
  g.beginPath();
  g.moveTo(x, base);
  g.quadraticCurveTo(x + w * 0.1, base - h * 0.5, x - w * 0.05, base - h * 0.8);
  g.stroke();
  for (let layer = 0; layer < 3; layer++) {
    g.fillStyle = tones[layer];
    const n = 46 - layer * 12;
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2;
      const rr = Math.sqrt(R()) * (1 - layer * 0.18);
      const px = x + Math.cos(a) * rr * w * 0.5 + layer * w * 0.05;
      const py = base - h * 0.68 + Math.sin(a) * rr * h * 0.36 - layer * h * 0.04;
      ell(g, px, py, w * (0.07 + R() * 0.06), w * (0.045 + R() * 0.04), R() * 3);
    }
  }
}

function figure(g, x, y, s, robe, R) {
  g.fillStyle = robe;
  g.beginPath();
  g.moveTo(x - s * 0.34, y);
  g.quadraticCurveTo(x - s * 0.3, y - s * 0.7, x - s * 0.12, y - s * 1.02);
  g.lineTo(x + s * 0.12, y - s * 1.02);
  g.quadraticCurveTo(x + s * 0.34, y - s * 0.6, x + s * 0.4, y);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.28)';
  ell(g, x - s * 0.08, y - s * 0.6, s * 0.07, s * 0.36, 0.15);
  g.fillStyle = '#e8c9a6';
  ell(g, x, y - s * 1.14, s * 0.11, s * 0.13);
  // 斗笠：布歇画的"中国人"几乎人人一顶
  g.fillStyle = R() > 0.4 ? '#c9a24a' : '#a8443a';
  g.beginPath();
  g.moveTo(x - s * 0.24, y - s * 1.2);
  g.lineTo(x, y - s * 1.42);
  g.lineTo(x + s * 0.24, y - s * 1.2);
  g.closePath();
  g.fill();
  g.strokeStyle = robe;
  g.lineWidth = s * 0.09;
  g.beginPath();
  g.moveTo(x + s * 0.1, y - s * 0.9);
  g.lineTo(x + s * (0.3 + R() * 0.2), y - s * (0.6 + R() * 0.3));
  g.stroke();
}

/** 一幅挂毯。画在 A × 100 的逻辑画布上（A 是挂起来以后的宽高比），再压进方格里 */
function tapestry(g, S, seed, pal) {
  const R = rng(seed);
  const A = 72;
  g.save();
  g.scale(S / A, S / 100);
  // 边：深色地子、两道金线、一圈花环
  g.fillStyle = pal.border;
  g.fillRect(0, 0, A, 100);
  g.strokeStyle = '#c9a24a';
  g.lineWidth = 0.7;
  g.strokeRect(1.2, 1.2, A - 2.4, 97.6);
  g.strokeRect(7.4, 7.4, A - 14.8, 85.2);
  const garland = (x, y) => {
    g.fillStyle = '#4f6b3a';
    ell(g, x - 1.3, y, 1.5, 0.8, 0.5);
    ell(g, x + 1.3, y, 1.5, 0.8, -0.5);
    flower(g, x, y, 1.5, pal.flower[Math.floor(R() * pal.flower.length)], '#e9d27a');
  };
  for (let i = 0; i <= 12; i++) {
    const x = 4.4 + (i / 12) * (A - 8.8);
    garland(x, 4.4);
    garland(x, 95.6);
  }
  for (let i = 1; i < 17; i++) {
    const y = 4.4 + (i / 17) * 91.2;
    garland(4.4, y);
    garland(A - 4.4, y);
  }
  // 画心
  const X0 = 8;
  const Y0 = 8;
  const W = A - 16;
  const H = 84;
  g.beginPath();
  g.rect(X0, Y0, W, H);
  g.clip();
  const sky = g.createLinearGradient(0, Y0, 0, Y0 + H * 0.62);
  sky.addColorStop(0, pal.sky[0]);
  sky.addColorStop(1, pal.sky[1]);
  g.fillStyle = sky;
  g.fillRect(X0, Y0, W, H);
  g.fillStyle = 'rgba(255,250,235,0.55)';
  for (let i = 0; i < 5; i++) ell(g, X0 + R() * W, Y0 + 6 + R() * 16, 6 + R() * 7, 1.6 + R() * 1.6);
  // 远山
  for (let k = 0; k < 2; k++) {
    g.fillStyle = pal.hill[k];
    g.beginPath();
    g.moveTo(X0, Y0 + H);
    let y = Y0 + H * (0.46 + k * 0.07);
    g.lineTo(X0, y);
    for (let x = X0; x <= X0 + W + 6; x += 6) {
      y = Y0 + H * (0.4 + k * 0.08) + R() * 7;
      g.quadraticCurveTo(x - 3, y - 3 - R() * 3, x, y);
    }
    g.lineTo(X0 + W, Y0 + H);
    g.fill();
  }
  // 地面
  const gr = g.createLinearGradient(0, Y0 + H * 0.56, 0, Y0 + H);
  gr.addColorStop(0, pal.ground[0]);
  gr.addColorStop(1, pal.ground[1]);
  g.fillStyle = gr;
  g.fillRect(X0, Y0 + H * 0.58, W, H * 0.42);
  // 一座"中国亭子"：两重翘角的顶、细柱、台基（十八世纪法国人想象的样子），旁边一把大伞
  const bx = X0 + W * (0.34 + R() * 0.34);
  const by = Y0 + H * 0.66;
  g.fillStyle = '#d9cfba';
  g.fillRect(bx - 8, by - 1.6, 16, 1.6);
  g.fillStyle = '#a8443a';
  for (let i = 0; i < 4; i++) g.fillRect(bx - 6.4 + i * 4, by - 12, 0.8, 10.4);
  const roofTier = (y, w) => {
    g.fillStyle = pal.roof;
    g.beginPath();
    g.moveTo(bx - w - 1.6, y - 1.4);
    g.quadraticCurveTo(bx - w * 0.6, y + 0.6, bx - w * 0.3, y - 3.4);
    g.lineTo(bx + w * 0.3, y - 3.4);
    g.quadraticCurveTo(bx + w * 0.6, y + 0.6, bx + w + 1.6, y - 1.4);
    g.quadraticCurveTo(bx, y + 1.6, bx - w - 1.6, y - 1.4);
    g.fill();
    g.fillStyle = '#c9a24a';
    ell(g, bx - w - 1.4, y - 1.5, 0.5, 0.5);
    ell(g, bx + w + 1.4, y - 1.5, 0.5, 0.5);
  };
  roofTier(by - 12, 8);
  g.fillStyle = '#d9cfba';
  g.fillRect(bx - 2.6, by - 19.4, 5.2, 4);
  roofTier(by - 19.4, 4);
  g.fillStyle = '#c9a24a';
  g.fillRect(bx - 0.25, by - 26, 0.5, 3.4);
  ell(g, bx, by - 26.4, 0.8, 0.8);
  const ux = X0 + W * (0.3 + R() * 0.4);
  const uy = Y0 + H * 0.78;
  g.strokeStyle = '#5a4030';
  g.lineWidth = 0.4;
  g.beginPath();
  g.moveTo(ux, uy + 8);
  g.lineTo(ux, uy - 9);
  g.stroke();
  g.fillStyle = pal.flower[0];
  g.beginPath();
  g.moveTo(ux - 7, uy - 8);
  g.quadraticCurveTo(ux, uy - 15, ux + 7, uy - 8);
  g.quadraticCurveTo(ux, uy - 10, ux - 7, uy - 8);
  g.fill();
  // 两边的大树（挂毯上最占地方的就是树）
  tree(g, R, X0 + W * 0.13, Y0 + H * 0.86, H * 0.82, W * 0.5, pal.leaf);
  tree(g, R, X0 + W * 0.9, Y0 + H * 0.8, H * 0.7, W * 0.44, pal.leaf);
  tree(g, R, X0 + W * 0.62, Y0 + H * 0.64, H * 0.3, W * 0.2, pal.leaf);
  // 人物
  const robes = ['#b2473e', '#3f5f96', '#d1a544', '#7a5a8c', '#e4dccb'];
  const n = 3 + Math.floor(R() * 2);
  for (let i = 0; i < n; i++) figure(g, X0 + W * (0.3 + (i / n) * 0.46 + R() * 0.05), Y0 + H * (0.86 + R() * 0.06), 8.5 + R() * 2, robes[Math.floor(R() * robes.length)], R);
  // 前景的花草
  for (let i = 0; i < 46; i++) {
    const x = X0 + R() * W;
    const y = Y0 + H * (0.9 + R() * 0.1);
    g.fillStyle = '#3f5a30';
    ell(g, x, y, 0.5, 2 + R() * 1.6, (R() - 0.5) * 0.8);
    if (i % 3 === 0) flower(g, x, y - 2, 1, pal.flower[i % pal.flower.length], '#f0de90');
  }
  g.restore();
  // 织纹：横向的细线
  g.fillStyle = 'rgba(40,30,20,0.07)';
  for (let y = 0; y < S; y += 2) g.fillRect(0, y, S, 1);
  g.fillStyle = 'rgba(214,196,160,0.16)';
  g.fillRect(0, 0, S, S);
}

/** 一张地毯：四分之一画四遍，上下左右对称 */
function carpet(g, S, pal) {
  g.fillStyle = pal.border;
  g.fillRect(0, 0, S, S);
  const q = (fn) => {
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        g.save();
        g.translate(S / 2, S / 2);
        g.scale((sx * S) / 200, (sy * S) / 200);
        fn();
        g.restore();
      }
    }
  };
  q(() => {
    // 逻辑坐标：中心 (0,0)，四分之一是 100 × 100
    g.fillStyle = pal.field;
    g.fillRect(0, 0, 78, 78);
    g.strokeStyle = pal.line;
    g.lineWidth = 1.6;
    for (const e of [78, 94]) {
      g.beginPath();
      g.moveTo(0, e);
      g.lineTo(e, e);
      g.lineTo(e, 0);
      g.stroke();
    }
    // 边上的一串花
    for (let i = 0; i < 9; i++) {
      const t = 4 + i * 10.4;
      flower(g, t, 87, 3.6, pal.motif, pal.line, 6);
      flower(g, 87, t, 3.6, pal.motif, pal.line, 6);
      g.fillStyle = pal.leaf;
      ell(g, t + 5.2, 87, 2.4, 1, 0.6);
      ell(g, 87, t + 5.2, 1, 2.4, 0.6);
    }
    // 角上的花
    g.fillStyle = pal.corner;
    g.beginPath();
    g.moveTo(78, 78);
    g.lineTo(78, 40);
    g.quadraticCurveTo(58, 58, 40, 78);
    g.closePath();
    g.fill();
    flower(g, 66, 66, 7, pal.motif, pal.line, 8);
    // 中心团花
    g.fillStyle = pal.medal;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(46, 0);
    g.quadraticCurveTo(40, 22, 30, 30);
    g.quadraticCurveTo(22, 40, 0, 46);
    g.closePath();
    g.fill();
    g.strokeStyle = pal.line;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(46, 0);
    g.quadraticCurveTo(40, 22, 30, 30);
    g.quadraticCurveTo(22, 40, 0, 46);
    g.stroke();
    g.fillStyle = pal.field;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(28, 0);
    g.quadraticCurveTo(22, 22, 0, 28);
    g.closePath();
    g.fill();
    flower(g, 14, 14, 5, pal.motif, pal.line, 6);
    flower(g, 36, 8, 3.4, pal.corner, pal.line, 5);
    flower(g, 8, 36, 3.4, pal.corner, pal.line, 5);
    g.fillStyle = pal.motif;
    ell(g, 0, 0, 7, 7);
    // 地子上的散花和缠枝
    g.strokeStyle = pal.leaf;
    g.lineWidth = 0.8;
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const x = 12 + i * 19;
        const y = 12 + j * 19;
        if (x * x + y * y < 56 * 56 || (x > 52 && y > 52)) continue;
        g.beginPath();
        g.arc(x, y, 6, 0.4, 3.6);
        g.stroke();
        flower(g, x, y, 2.6, pal.motif, pal.line, 5);
      }
    }
  });
  g.fillStyle = 'rgba(30,20,10,0.06)';
  for (let y = 0; y < S; y += 3) g.fillRect(0, y, S, 1);
  for (let x = 0; x < S; x += 3) g.fillRect(x, 0, 1, S);
}

/** 屏风上的一扇青绿山水：旧绢地，几重山一重比一重淡，山脚化进云气里，近处坡岸、松树、一角亭子。v 换一种布局（主峰在左 / 在右） */
function screenPanel(g, S, v = 0) {
  const R = rng(7 + v * 31);
  const silk = g.createLinearGradient(0, 0, 0, S);
  silk.addColorStop(0, '#b6a273');
  silk.addColorStop(0.55, '#c8b88a');
  silk.addColorStop(1, '#b09a66');
  g.fillStyle = silk;
  g.fillRect(0, 0, S, S);
  const side = v ? -1 : 1;
  // 一重山：山脊是几座尖峰叠起来的折线（不是圆头），上实下虚；再顺着山势加皴线，脊上勾一道墨线
  const range = (base, peaks, col, alpha, ink) => {
    const ridge = (x) => {
      let y = base;
      for (const [px, ph, pw] of peaks) {
        const d = Math.abs(x - px * S) / (pw * S);
        if (d < 1) y = Math.min(y, base - ph * S * (1 - d) ** 0.8 * (1 + 0.1 * Math.sin(x * 0.11 + px * 9)));
      }
      return y + Math.sin(x * 0.045 + base) * S * 0.006;
    };
    const gr = g.createLinearGradient(0, base - S * 0.42, 0, base + S * 0.06);
    gr.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${alpha})`);
    gr.addColorStop(0.6, `rgba(${col[0] + 24},${col[1] + 20},${col[2]},${alpha * 0.7})`);
    gr.addColorStop(1, `rgba(${col[0] + 70},${col[1] + 60},${col[2] + 20},0)`);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, base + S * 0.08);
    for (let x = 0; x <= S; x += S / 128) g.lineTo(x, ridge(x));
    g.lineTo(S, base + S * 0.08);
    g.closePath();
    g.fill();
    // 石绿罩在向阳的一面
    g.save();
    g.clip();
    for (const [px, ph, pw] of peaks) {
      const lg = g.createLinearGradient((px - pw * 0.5) * S, 0, (px + pw * 0.2) * S, 0);
      lg.addColorStop(0, `rgba(${col[0] + 40},${col[1] + 56},${col[2] - 10},${alpha * 0.55})`);
      lg.addColorStop(1, `rgba(${col[0] + 40},${col[1] + 56},${col[2] - 10},0)`);
      g.fillStyle = lg;
      g.fillRect((px - pw) * S, base - ph * S * 1.1, pw * S * 1.2, ph * S * 0.8);
      // 皴：从脊上顺坡往下的碎线，背阴一面密
      for (let k = 0; k < 46; k++) {
        const x0 = (px + (R() - 0.5) * pw * 1.7) * S;
        const y0 = ridge(x0) + R() * ph * S * 0.12;
        const len = ph * S * (0.12 + R() * 0.3);
        const lean = (x0 - px * S) / (pw * S);
        g.strokeStyle = `rgba(${col[0] - 30},${col[1] - 26},${col[2] - 20},${alpha * (lean > 0 ? 0.5 : 0.28)})`;
        g.lineWidth = S * (0.0018 + R() * 0.002);
        g.beginPath();
        g.moveTo(x0, y0);
        g.quadraticCurveTo(x0 + lean * len * 0.25, y0 + len * 0.5, x0 + lean * len * 0.5 + (R() - 0.5) * S * 0.01, y0 + len);
        g.stroke();
      }
    }
    g.restore();
    g.strokeStyle = `rgba(36,40,34,${ink})`;
    g.lineWidth = S * 0.003;
    g.beginPath();
    for (let x = 0; x <= S; x += S / 128) (x ? g.lineTo(x, ridge(x)) : g.moveTo(x, ridge(x)));
    g.stroke();
  };
  const mist = (y, a) => {
    for (let k = 0; k < 5; k++) {
      const cx = S * (0.1 + R() * 0.8);
      const mg2 = g.createRadialGradient(cx, y, 0, cx, y, S * 0.3);
      mg2.addColorStop(0, `rgba(226,214,180,${a})`);
      mg2.addColorStop(1, 'rgba(226,214,180,0)');
      g.fillStyle = mg2;
      g.save();
      g.translate(0, y);
      g.scale(1, 0.16);
      g.translate(0, -y);
      g.fillRect(0, y - S * 0.3, S, S * 0.6);
      g.restore();
    }
  };
  const mx = side > 0 ? 0.3 : 0.7;
  range(S * 0.5, [[mx + side * 0.42, 0.2, 0.3], [mx + side * 0.16, 0.14, 0.24], [mx - side * 0.2, 0.1, 0.3]], [118, 140, 142], 0.42, 0.12);
  mist(S * 0.5, 0.5);
  range(S * 0.68, [[mx, 0.44, 0.26], [mx + side * 0.2, 0.3, 0.2], [mx - side * 0.22, 0.2, 0.2], [mx + side * 0.5, 0.16, 0.22]], [58, 106, 112], 0.8, 0.3);
  mist(S * 0.69, 0.6);
  range(S * 0.88, [[mx - side * 0.12, 0.2, 0.24], [mx + side * 0.36, 0.15, 0.26], [mx + side * 0.62, 0.1, 0.2]], [44, 86, 70], 0.92, 0.45);
  // 水岸：几道平的淡墨线
  g.strokeStyle = 'rgba(70,74,60,0.35)';
  g.lineWidth = S * 0.002;
  for (let k = 0; k < 9; k++) {
    const y = S * (0.9 + R() * 0.08);
    const x = S * R() * 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + S * (0.08 + R() * 0.16), y);
    g.stroke();
  }
  // 亭子：山腰上一角
  const ax = S * (mx + side * 0.2);
  const ay = S * 0.64;
  g.fillStyle = 'rgba(150,60,44,0.85)';
  g.fillRect(ax - S * 0.022, ay - S * 0.03, S * 0.044, S * 0.03);
  g.fillStyle = 'rgba(40,44,40,0.9)';
  g.beginPath();
  g.moveTo(ax - S * 0.04, ay - S * 0.028);
  g.quadraticCurveTo(ax, ay - S * 0.045, ax, ay - S * 0.062);
  g.quadraticCurveTo(ax, ay - S * 0.045, ax + S * 0.04, ay - S * 0.028);
  g.closePath();
  g.fill();
  // 近处一道坡脚：淡墨染出来的斜坡，上头几丛点叶的小树（不画松：这么小的画幅上松针只会糊成黑道）
  const sg = g.createLinearGradient(0, S * 0.84, 0, S);
  sg.addColorStop(0, 'rgba(70,84,62,0)');
  sg.addColorStop(1, 'rgba(70,84,62,0.5)');
  g.fillStyle = sg;
  g.beginPath();
  g.moveTo(0, S);
  for (let x = 0; x <= S; x += S / 64) g.lineTo(x, S * (0.93 - side * (x / S - 0.5) * 0.08 + 0.012 * Math.sin(x * 0.05)));
  g.lineTo(S, S);
  g.closePath();
  g.fill();
  for (let i = 0; i < 7; i++) {
    const x = S * (0.06 + R() * 0.88);
    const y = S * (0.9 + R() * 0.05);
    const h = S * (0.035 + R() * 0.03);
    g.strokeStyle = 'rgba(70,54,38,0.6)';
    g.lineWidth = S * 0.003;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + S * 0.004, y - h);
    g.stroke();
    for (let k = 0; k < 16; k++) {
      g.fillStyle = `rgba(${40 + R() * 30},${84 + R() * 30},${58 + R() * 20},0.55)`;
      ell(g, x + (R() - 0.5) * h * 1.3, y - h - (R() - 0.3) * h * 0.8, S * 0.008, S * 0.005, R() * 3);
    }
  }
}

/** 井格天花的一块板心：暖白的板，四周一圈退进去的线脚，当中一朵浅浮雕的团花，四角卷草。只有明暗，没有彩色 */
function cofferPanel(g, S) {
  g.fillStyle = '#bdb39c';
  g.fillRect(0, 0, S, S);
  const LOWT = ['#958b76', '#c4baa3', '#e6dfcc'];
  raised(g, S, (c) => {
    c.lineWidth = S * 0.02;
    c.strokeRect(S * 0.04, S * 0.04, S * 0.92, S * 0.92);
    c.lineWidth = S * 0.008;
    c.strokeRect(S * 0.1, S * 0.1, S * 0.8, S * 0.8);
  }, LOWT, 0.7);
  raised(g, S, (c) => {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ell(c, S * 0.5 + Math.cos(a) * S * 0.13, S * 0.5 + Math.sin(a) * S * 0.13, S * 0.085, S * 0.034, a);
    }
  }, LOWT, 0.8);
  raised(g, S, (c) => {
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * Math.PI * 2;
      ell(c, S * 0.5 + Math.cos(a) * S * 0.06, S * 0.5 + Math.sin(a) * S * 0.06, S * 0.045, S * 0.024, a);
    }
    ell(c, S * 0.5, S * 0.5, S * 0.035, S * 0.035);
    c.lineWidth = S * 0.01;
    c.beginPath();
    c.arc(S * 0.5, S * 0.5, S * 0.245, 0, Math.PI * 2);
    c.stroke();
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = S * (0.5 + sx * 0.31);
      const y = S * (0.5 + sy * 0.31);
      for (let k = 0; k < 3; k++) {
        const a = Math.atan2(-sy, -sx) + (k - 1) * 0.8;
        ell(c, x + Math.cos(a) * S * 0.035, y + Math.sin(a) * S * 0.035, S * 0.045, S * 0.016, a);
      }
      c.beginPath();
      c.arc(x, y, S * 0.05, Math.atan2(sy, sx) - 1.3, Math.atan2(sy, sx) + 1.3);
      c.stroke();
    }
  }, LOWT, 0.9);
  const R = rng(55);
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = i % 2 ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.03)';
    g.fillRect(R() * S, R() * S, 2, 2);
  }
}

/** 一张地毯（栽绒）：四分之一画四遍。纹样全用连续的曲线 —— 边上一条缠枝，地子上卷草托着团花，当中一个八瓣的大团花；最后撒一层细绒点 */
function carpetFine(g, S, pal, seed) {
  g.fillStyle = pal.border;
  g.fillRect(0, 0, S, S);
  const two = (x, y, r, n, c1, c2) => {
    flower(g, x, y, r, c1, pal.line, n);
    flower(g, x, y, r * 0.55, c2, pal.line, n);
  };
  const q = (fn) => {
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        g.save();
        g.translate(S / 2, S / 2);
        g.scale((sx * S) / 200, (sy * S) / 200);
        fn();
        g.restore();
      }
    }
  };
  const lobed = (r, n, k, col) => {
    g.fillStyle = col;
    g.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const rr = r * (1 + k * Math.cos(n * a));
      i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(rr, 0);
    }
    g.fill();
  };
  q(() => {
    g.fillStyle = pal.field;
    g.fillRect(0, 0, 76, 76);
    // 边：外一道素边，两道细线夹一条缠枝花带
    g.strokeStyle = pal.line;
    for (const [e, w] of [[76, 1.0], [79, 0.5], [95, 0.5], [97.5, 1.2]]) {
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(0, e);
      g.lineTo(e, e);
      g.lineTo(e, 0);
      g.stroke();
    }
    for (const horiz of [true, false]) {
      g.strokeStyle = pal.leaf;
      g.lineWidth = 0.9;
      g.beginPath();
      for (let t = 0; t <= 86; t += 0.5) {
        const o = 87 + Math.sin((t / 86) * Math.PI * 7) * 3.2;
        const [x, y] = horiz ? [t, o] : [o, t];
        t ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
      for (let i = 0; i < 7; i++) {
        const t = (i + 0.5) * (86 / 7);
        const o = 87 + (i % 2 ? 3.4 : -3.4);
        const [x, y] = horiz ? [t, o] : [o, t];
        two(x, y, 3.1, 6, i % 2 ? pal.motif : pal.corner, pal.motif);
        g.fillStyle = pal.leaf;
        const [lx, ly] = horiz ? [t + 6.1, 87] : [87, t + 6.1];
        ell(g, lx, ly, 2.6, 0.9, horiz ? 0.7 : 0.9);
        ell(g, lx, ly, 2.6, 0.9, horiz ? -0.7 : 2.3);
      }
    }
    two(87, 87, 4.6, 8, pal.motif, pal.corner);
    // 角花：四分之一个多瓣的角隅
    g.save();
    g.beginPath();
    g.rect(0, 0, 76, 76);
    g.clip();
    g.translate(76, 76);
    lobed(30, 8, 0.1, pal.corner);
    g.strokeStyle = pal.line;
    g.lineWidth = 0.7;
    g.beginPath();
    g.arc(0, 0, 24, Math.PI, Math.PI * 1.5);
    g.stroke();
    two(-13, -13, 5.2, 8, pal.motif, pal.field);
    two(-23, -5, 2.6, 6, pal.motif, pal.leaf);
    two(-5, -23, 2.6, 6, pal.motif, pal.leaf);
    g.restore();
    // 当中的大团花：八瓣的外圈、内圈、花心
    lobed(44, 8, 0.07, pal.line);
    lobed(42.6, 8, 0.07, pal.medal);
    lobed(27, 8, 0.1, pal.line);
    lobed(25.8, 8, 0.1, pal.field);
    for (let k = 0; k < 4; k++) {
      const a = ((k + 0.5) / 16) * Math.PI * 2 * 2;
      two(Math.cos(a) * 34.5, Math.sin(a) * 34.5, 3.6, 6, pal.motif, pal.corner);
      g.fillStyle = pal.leaf;
      const b = a + Math.PI / 8;
      ell(g, Math.cos(b) * 34.5, Math.sin(b) * 34.5, 3.2, 1.1, b + Math.PI / 2);
    }
    two(13, 13, 5.4, 8, pal.motif, pal.corner);
    g.fillStyle = pal.leaf;
    ell(g, 21, 6, 3.4, 1.2, 0.3);
    ell(g, 6, 21, 3.4, 1.2, 1.27);
    lobed(7.5, 8, 0.12, pal.motif);
    lobed(3.4, 8, 0, pal.corner);
    // 地子：卷草（一个个回旋的弧）托着小团花
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 5; j++) {
        const x = 9 + i * 15.5 + (j % 2) * 4;
        const y = 9 + j * 15.5;
        if (x * x + y * y < 52 * 52 || (76 - x) ** 2 + (76 - y) ** 2 < 34 * 34 || x > 72 || y > 72) continue;
        g.strokeStyle = pal.leaf;
        g.lineWidth = 0.7;
        g.beginPath();
        for (let t = 0; t <= 1; t += 0.04) {
          const a = t * Math.PI * 2.4 + i + j;
          const r = 1.5 + t * 5.2;
          t ? g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        }
        g.stroke();
        g.fillStyle = pal.leaf;
        const a1 = Math.PI * 2.4 + i + j;
        ell(g, x + Math.cos(a1) * 7.6, y + Math.sin(a1) * 7.6, 2.1, 0.8, a1 + 1);
        two(x, y, 2.5, 6, pal.motif, (i + j) % 2 ? pal.corner : pal.medal);
      }
    }
  });
  // 绒面：一层细点，再顺着织的方向压一点点行纹
  const im = g.getImageData(0, 0, S, S);
  const d = im.data;
  const R = rng(seed);
  for (let i = 0; i < d.length; i += 4) {
    const row = ((i / 4 / S) | 0) % 3 === 0 ? -5 : 0;
    const n = (R() - 0.5) * 26 + row;
    d[i] = Math.max(0, Math.min(255, d[i] * 0.94 + 6 + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] * 0.94 + 5 + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] * 0.94 + 4 + n));
  }
  g.putImageData(im, 0, 0);
}

/** 三张地毯单占一张大图（2 × 2 格，每格 1024）：地毯总压在镜头最前面，和别的画挤在一张图集里不够细 */
export function makeCarpets(T = 1024) {
  const [cv, g] = canvas(T * 2);
  const [tc, tg] = canvas(T);
  const pals = [
    { border: '#2a2f55', field: '#8a2e2a', line: '#d6bb78', motif: '#e3d3a4', leaf: '#4c7a5c', corner: '#33507c', medal: '#33507c' },
    { border: '#6e2c28', field: '#2f4674', line: '#d8c48a', motif: '#e9dcb4', leaf: '#8fae8a', corner: '#8e3a32', medal: '#8e3a32' },
    { border: '#7a2f2a', field: '#2f5c4c', line: '#dcc890', motif: '#efe2bc', leaf: '#c89a5a', corner: '#243f5c', medal: '#243f5c' },
  ];
  pals.forEach((p, i) => {
    carpetFine(tg, T, p, 300 + i);
    g.drawImage(tc, (i % 2) * T, Math.floor(i / 2) * T);
  });
  const tex = finish(cv);
  tex.generateMipmaps = true;
  return tex;
}
/** 挂毯四周压一圈浓荫（博韦的挂毯是满幅的枝叶，人物只在当中露出一块）：顶上一片树冠、两边垂下来的枝叶、脚下一带草花 */
function verdure(g, S, seed, tones) {
  const R = rng(seed);
  const m = S * 0.1;
  g.save();
  g.beginPath();
  g.rect(m, m, S - 2 * m, S - 2 * m);
  g.clip();
  const leaf = (x, y, r) => {
    g.fillStyle = tones[Math.floor(R() * tones.length)];
    ell(g, x, y, r * (0.6 + R() * 0.6), r * (0.35 + R() * 0.3), R() * Math.PI);
  };
  for (let i = 0; i < 520; i++) {
    const t = R();
    const side = R() < 0.5 ? -1 : 1;
    let x;
    let y;
    if (t < 0.45) {
      x = m + R() * (S - 2 * m);
      y = m + R() ** 1.6 * S * 0.3; // 树冠
    } else if (t < 0.8) {
      const dpt = R() ** 1.8 * S * 0.2;
      x = side < 0 ? m + dpt : S - m - dpt; // 两边
      y = m + R() * (S - 2 * m);
    } else {
      x = m + R() * (S - 2 * m);
      y = S - m - R() ** 2 * S * 0.12; // 脚下
    }
    leaf(x, y, S * (0.012 + R() * 0.02));
  }
  g.restore();
}
/** 窗外：屋里看出去，窗子是过曝的 —— 一片发白的天光，底下隐约一带树影，没有轮廓 */
function windowView(g, S) {
  const R = rng(5);
  const sky = g.createLinearGradient(0, 0, 0, S);
  sky.addColorStop(0, '#dfe9f2');
  sky.addColorStop(0.5, '#f6f6f1');
  sky.addColorStop(0.8, '#f3f1e4');
  sky.addColorStop(1, '#d9dfca');
  g.fillStyle = sky;
  g.fillRect(0, 0, S, S);
  g.filter = `blur(${S * 0.03}px)`;
  for (let pass = 0; pass < 2; pass++) {
    g.fillStyle = pass ? 'rgba(150,168,132,0.4)' : 'rgba(186,198,170,0.45)';
    for (let i = 0; i < 26; i++) ell(g, R() * S, S * (0.9 + pass * 0.05 + R() * 0.08), S * (0.05 + R() * 0.06), S * (0.03 + R() * 0.04));
  }
  g.filter = 'none';
}
/** 青花瓶身的花纹：横着绕瓶一圈，上下各一道边 */
function vaseSkin(g, S) {
  // 青花缠枝莲：上下各一圈莲瓣和回纹，中间一带缠枝 —— 六朵大莲花，枝子一左一右绕着走，满挂小叶；青料有深有浅
  g.fillStyle = '#f1f0e8';
  g.fillRect(0, 0, S, S);
  const deep = '#1f3c86';
  const mid = '#3c5ca8';
  const pale = '#8098cc';
  g.fillStyle = deep;
  for (const y of [0.03, 0.2, 0.235, 0.765, 0.8, 0.955]) g.fillRect(0, S * y, S, S * 0.007);
  // 回纹
  g.strokeStyle = mid;
  g.lineWidth = S * 0.004;
  for (let i = 0; i < 36; i++) {
    const x = (i / 36) * S;
    g.strokeRect(x + S * 0.004, S * 0.208, S * 0.02, S * 0.02);
    g.strokeRect(x + S * 0.004, S * 0.773, S * 0.02, S * 0.02);
  }
  // 莲瓣
  for (let i = 0; i < 18; i++) {
    const x = ((i + 0.5) / 18) * S;
    for (const [y0, dir] of [[0.19, -1], [0.81, 1]]) {
      g.strokeStyle = deep;
      g.fillStyle = pale;
      g.beginPath();
      g.moveTo(x - S * 0.024, S * y0);
      g.quadraticCurveTo(x - S * 0.026, S * (y0 + dir * 0.09), x, S * (y0 + dir * 0.135));
      g.quadraticCurveTo(x + S * 0.026, S * (y0 + dir * 0.09), x + S * 0.024, S * y0);
      g.fill();
      g.stroke();
      g.fillStyle = deep;
      ell(g, x, S * (y0 + dir * 0.06), S * 0.006, S * 0.03);
    }
  }
  // 缠枝
  const R = rng(19);
  g.strokeStyle = mid;
  g.lineWidth = S * 0.006;
  g.beginPath();
  for (let x = 0; x <= S; x += 2) {
    const y = S * (0.5 + 0.13 * Math.sin((x / S) * Math.PI * 6));
    if (x === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  for (let i = 0; i < 90; i++) {
    const x = R() * S;
    const y = S * (0.5 + 0.13 * Math.sin((x / S) * Math.PI * 6)) + (R() - 0.5) * S * 0.2;
    g.fillStyle = [deep, mid, pale][i % 3];
    ell(g, x, y, S * (0.014 + R() * 0.01), S * 0.006, R() * Math.PI);
  }
  for (let i = 0; i < 6; i++) {
    const x = ((i + 0.5) / 6) * S;
    const y = S * (i % 2 ? 0.4 : 0.6);
    for (let ring = 0; ring < 3; ring++) {
      const n = 10 - ring * 2;
      const rr = S * (0.062 - ring * 0.018);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + ring * 0.3;
        g.fillStyle = ring === 1 ? pale : ring ? mid : deep;
        ell(g, x + Math.cos(a) * rr * 0.62, y + Math.sin(a) * rr * 0.62, rr * 0.5, rr * 0.24, a);
        g.fillStyle = '#f1f0e8';
        ell(g, x + Math.cos(a) * rr * 0.66, y + Math.sin(a) * rr * 0.66, rr * 0.3, rr * 0.08, a);
      }
    }
    g.fillStyle = deep;
    ell(g, x, y, S * 0.012, S * 0.012);
  }
}
/** 天花正中的灯池：白地上描金的一圈圈花叶 */
function ceilingRose(g, S) {
  g.fillStyle = '#efe9db';
  g.fillRect(0, 0, S, S);
  g.translate(S / 2, S / 2);
  const gold = '#c7a04a';
  g.strokeStyle = gold;
  for (const [r, w] of [[0.47, 0.012], [0.43, 0.004], [0.3, 0.008], [0.13, 0.006]]) {
    g.lineWidth = S * w;
    g.beginPath();
    g.arc(0, 0, S * r, 0, Math.PI * 2);
    g.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.fillStyle = i % 2 ? gold : '#dcc27e';
    ell(g, Math.cos(a) * S * 0.365, Math.sin(a) * S * 0.365, S * 0.06, S * 0.022, a);
    ell(g, Math.cos(a + 0.2) * S * 0.215, Math.sin(a + 0.2) * S * 0.215, S * 0.075, S * 0.026, a + 0.2);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.fillStyle = '#b7c7d6';
    ell(g, Math.cos(a) * S * 0.065, Math.sin(a) * S * 0.065, S * 0.05, S * 0.02, a);
  }
  g.fillStyle = gold;
  ell(g, 0, 0, S * 0.03, S * 0.03);
  g.setTransform(1, 0, 0, 1, 0, 0);
}

/** 壁龛里的花砖：蓝绿地子上的八角星，一道尖券 */
function niche(g, S) {
  g.fillStyle = '#1f4c6e';
  g.fillRect(0, 0, S, S);
  const c = S / 8;
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const x = (i + 0.5) * c;
      const y = (j + 0.5) * c;
      g.fillStyle = (i + j) % 2 ? '#2f8f8a' : '#e8e0c8';
      g.save();
      g.translate(x, y);
      for (const r of [0, Math.PI / 4]) {
        g.save();
        g.rotate(r);
        g.fillRect(-c * 0.3, -c * 0.3, c * 0.6, c * 0.6);
        g.restore();
      }
      g.fillStyle = '#c7a04a';
      ell(g, 0, 0, c * 0.1, c * 0.1);
      g.restore();
    }
  }
  // 尖券以外盖成深色，券边描金
  g.fillStyle = '#16324a';
  g.beginPath();
  g.rect(0, 0, S, S);
  g.moveTo(S * 0.12, S);
  g.lineTo(S * 0.12, S * 0.42);
  g.quadraticCurveTo(S * 0.14, S * 0.16, S * 0.5, S * 0.04);
  g.quadraticCurveTo(S * 0.86, S * 0.16, S * 0.88, S * 0.42);
  g.lineTo(S * 0.88, S);
  g.closePath();
  g.fill('evenodd');
  g.strokeStyle = '#c7a04a';
  g.lineWidth = S * 0.016;
  g.beginPath();
  g.moveTo(S * 0.12, S);
  g.lineTo(S * 0.12, S * 0.42);
  g.quadraticCurveTo(S * 0.14, S * 0.16, S * 0.5, S * 0.04);
  g.quadraticCurveTo(S * 0.86, S * 0.16, S * 0.88, S * 0.42);
  g.lineTo(S * 0.88, S);
  g.stroke();
}

/** 天花板心里画的天：发灰的蓝、晕开的云（天顶画，年久发暗；画的什么不知道，只画了天） */
function skyPanel(g, S) {
  const R = rng(19);
  const gr = g.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S * 0.75);
  gr.addColorStop(0, '#dcdfd6');
  gr.addColorStop(1, '#aab8bf');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  g.filter = `blur(${S * 0.035}px)`;
  for (let i = 0; i < 22; i++) {
    g.fillStyle = `rgba(${226 + Math.floor(R() * 14)},${214 + Math.floor(R() * 12)},${192 + Math.floor(R() * 16)},${0.3 + R() * 0.3})`;
    ell(g, R() * S, R() * S, S * (0.06 + R() * 0.1), S * (0.025 + R() * 0.035), R() * 0.6);
  }
  for (let i = 0; i < 8; i++) {
    g.fillStyle = `rgba(96,108,120,${0.12 + R() * 0.12})`;
    ell(g, R() * S, R() * S, S * (0.08 + R() * 0.1), S * (0.03 + R() * 0.03), R() * 0.6);
  }
  g.filter = 'none';
}

// ---- 阴影和光斑的贴片（黑底；亮的地方是"有"，暗片取它当透明度，光斑取它直接加亮）
function shadeBlob(g, S) {
  g.fillStyle = '#000';
  g.fillRect(0, 0, S, S);
  // 一块四边晕开的方影：中间实，往外一圈淡出（贴片比家具 / 画框大一圈，露出来的就是那圈软影）
  g.filter = `blur(${S * 0.055}px)`;
  g.fillStyle = '#fff';
  g.fillRect(S * 0.17, S * 0.17, S * 0.66, S * 0.66);
  g.filter = 'none';
}
/** 太阳照进来的那扇窗：白的是玻璃，暗条是窗棂（投到地上就是一格一格的光） */
function sunWindow(g, S) {
  g.fillStyle = '#000';
  g.fillRect(0, 0, S, S);
  g.filter = `blur(${S * 0.012}px)`;
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(S * 0.06, S * 0.97);
  g.lineTo(S * 0.06, S * 0.3);
  g.ellipse(S * 0.5, S * 0.3, S * 0.44, S * 0.26, 0, Math.PI, 0);
  g.lineTo(S * 0.94, S * 0.97);
  g.closePath();
  g.fill();
  g.strokeStyle = '#000';
  g.lineWidth = S * 0.028;
  for (const x of [0.28, 0.5, 0.72]) {
    g.beginPath();
    g.moveTo(S * x, 0);
    g.lineTo(S * x, S);
    g.stroke();
  }
  for (const y of [0.2, 0.39, 0.58, 0.77]) {
    g.beginPath();
    g.moveTo(0, S * y);
    g.lineTo(S, S * y);
    g.stroke();
  }
  g.filter = 'none';
}
function shadeGrad(g, S) {
  const gr = g.createLinearGradient(0, S, 0, 0); // 贴图下边最暗，往上淡出
  gr.addColorStop(0, '#fff');
  gr.addColorStop(0.18, '#b4b4b4');
  gr.addColorStop(0.5, '#4a4a4a');
  gr.addColorStop(1, '#000');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
}
function lightPool(g, S) {
  g.fillStyle = '#000';
  g.fillRect(0, 0, S, S);
  g.filter = `blur(${S * 0.045}px)`;
  const gr = g.createLinearGradient(0, S, 0, 0); // 下边贴着窗，最亮
  gr.addColorStop(0.06, 'rgba(255,255,255,1)');
  gr.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  gr.addColorStop(0.9, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(S * 0.26, S * 0.94);
  g.lineTo(S * 0.74, S * 0.94);
  g.lineTo(S * 0.9, S * 0.1);
  g.lineTo(S * 0.1, S * 0.1);
  g.closePath();
  g.fill();
  // 窗棂的影子：几道淡淡的暗条
  g.filter = `blur(${S * 0.012}px)`;
  g.strokeStyle = 'rgba(0,0,0,0.3)';
  g.lineWidth = S * 0.016;
  for (const t of [0.36, 0.5, 0.64]) {
    g.beginPath();
    g.moveTo(S * (0.26 + (t - 0.26) * 1), S * 0.94);
    g.lineTo(S * (0.5 + (t - 0.5) * 1.6), S * 0.1);
    g.stroke();
  }
  for (const y of [0.78, 0.6, 0.4]) {
    g.beginPath();
    g.moveTo(0, S * y);
    g.lineTo(S, S * y);
    g.stroke();
  }
  g.filter = 'none';
  g.fillStyle = '#000'; // 四边收黑，贴片的边才不显
  g.fillRect(0, 0, S, S * 0.02);
  g.fillRect(0, S * 0.98, S, S * 0.02);
  g.fillRect(0, 0, S * 0.02, S);
  g.fillRect(S * 0.98, 0, S * 0.02, S);
}

/** 把画过的一格做旧：略微晕开（去掉平涂的硬边）、褪色、加织物 / 颜料的颗粒。weave：经纬纹的深浅 */
function age(g, x, y, S, { blur = 1.1, fade = 0.3, grain = 9, weave = 0.05, tone = [150, 138, 112], seed = 3 } = {}) {
  if (blur > 0) {
    g.save();
    g.globalAlpha = 0.65;
    g.filter = `blur(${blur}px)`;
    g.drawImage(g.canvas, x, y, S, S, x, y, S, S);
    g.restore();
  }
  const im = g.getImageData(x, y, S, S);
  const d = im.data;
  const R = rng(seed);
  for (let j = 0; j < S; j++) {
    // 大块的深浅不匀（褪色不是均匀的）
    for (let i = 0; i < S; i++) {
      const k = (j * S + i) * 4;
      const blot = 0.5 + 0.5 * Math.sin(i * 0.013 + Math.sin(j * 0.021) * 2.1) * Math.cos(j * 0.017 + Math.sin(i * 0.009) * 1.7);
      const f = fade * (0.7 + 0.6 * blot);
      const n = (R() - 0.5) * 2 * grain;
      const wv = 1 - weave * ((i % 3 === 0 ? 1 : 0) + (j % 3 === 0 ? 0.7 : 0));
      const lum = d[k] * 0.3 + d[k + 1] * 0.55 + d[k + 2] * 0.15;
      for (let c = 0; c < 3; c++) {
        let v = d[k + c] + (lum - d[k + c]) * f * 0.8; // 去饱和
        v += (tone[c] - v) * f * 0.45; // 往旧色上靠
        d[k + c] = Math.max(0, Math.min(255, v * wv + n));
      }
    }
  }
  g.putImageData(im, x, y);
}
/** 一团树：几百个小色点，上亮下暗、朝光一侧偏暖，叠出来的是一片有体积的树冠，而不是一个圆球 */
function mass(g, R, x, base, h, w, tones, n = 260) {
  g.strokeStyle = 'rgba(70,52,34,0.8)';
  g.lineWidth = Math.max(0.6, w * 0.035);
  g.beginPath();
  g.moveTo(x, base);
  g.quadraticCurveTo(x + w * 0.06, base - h * 0.4, x - w * 0.04, base - h * 0.7);
  g.stroke();
  const lobes = Array.from({ length: 5 }, () => [x + (R() - 0.5) * w * 0.7, base - h * (0.5 + R() * 0.4), w * (0.2 + R() * 0.16)]);
  for (let i = 0; i < n; i++) {
    const [lx, ly, lr] = lobes[Math.floor(R() * lobes.length)];
    const a = R() * Math.PI * 2;
    const rr = Math.sqrt(R()) * lr;
    const px = lx + Math.cos(a) * rr;
    const py = ly + Math.sin(a) * rr * 0.8;
    const lit = (ly - py) / lr * 0.5 + (px - lx) / lr * -0.3 + 0.45 + (R() - 0.5) * 0.5;
    g.fillStyle = tones[lit > 0.62 ? 2 : lit > 0.3 ? 1 : 0];
    g.globalAlpha = 0.55 + R() * 0.4;
    ell(g, px, py, w * (0.022 + R() * 0.03), w * (0.014 + R() * 0.02), R() * 3);
  }
  g.globalAlpha = 1;
}

/** 一个有明暗的人物：袍子分亮面、本色、褶子暗部三个明度，有袖、腰带、衣褶，头上发髻或笠。pose 0 站、1 坐、2 跪；face 朝左还是朝右 */
function person(g, R, x, y, s, robe, dark, pose = 0, face = 1) {
  const hf = [1, 0.66, 0.78][pose];
  const wf = [1, 1.5, 1.25][pose];
  g.save();
  g.translate(x, y);
  g.scale(face, 1);
  g.rotate((R() - 0.5) * 0.14 + (pose === 2 ? 0.16 : 0));
  g.fillStyle = 'rgba(40,36,24,0.25)';
  ell(g, s * 0.1, 0, s * 0.44 * wf, s * 0.055);
  const H = s * hf;
  const gr = g.createLinearGradient(-s * 0.3 * wf, 0, s * 0.36 * wf, 0);
  gr.addColorStop(0, robe);
  gr.addColorStop(0.5, robe);
  gr.addColorStop(1, dark);
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(-s * 0.3 * wf, 0);
  g.bezierCurveTo(-s * 0.32 * wf, -H * 0.45, -s * 0.2, -H * 0.8, -s * 0.13, -H * 0.98);
  g.lineTo(s * 0.13, -H * 0.98);
  g.bezierCurveTo(s * 0.24, -H * 0.75, s * 0.34 * wf, -H * 0.4, s * 0.38 * wf, 0);
  g.closePath();
  g.fill();
  // 亮面
  g.fillStyle = 'rgba(255,250,236,0.3)';
  g.beginPath();
  g.moveTo(-s * 0.26 * wf, -H * 0.04);
  g.bezierCurveTo(-s * 0.28 * wf, -H * 0.45, -s * 0.17, -H * 0.8, -s * 0.1, -H * 0.95);
  g.bezierCurveTo(-s * 0.1, -H * 0.6, -s * 0.16 * wf, -H * 0.3, -s * 0.14 * wf, -H * 0.04);
  g.closePath();
  g.fill();
  // 衣褶
  g.strokeStyle = dark;
  g.lineWidth = s * 0.012;
  for (let k = 0; k < 6; k++) {
    const fx = (-0.2 + k * 0.1) * s * wf;
    g.globalAlpha = 0.3 + k * 0.07;
    g.beginPath();
    g.moveTo(fx * 0.45, -H * 0.56);
    g.quadraticCurveTo(fx * 0.9, -H * 0.3, fx + (R() - 0.5) * s * 0.04, -H * 0.02);
    g.stroke();
  }
  g.globalAlpha = 1;
  // 下摆的镶边、腰带
  g.strokeStyle = dark;
  g.lineWidth = s * 0.022;
  g.beginPath();
  g.moveTo(-s * 0.29 * wf, -H * 0.02);
  g.lineTo(s * 0.37 * wf, -H * 0.02);
  g.stroke();
  g.fillStyle = dark;
  g.fillRect(-s * 0.19, -H * 0.6, s * 0.4, s * 0.03);
  // 袖
  const arm = R() * 0.9 - 0.2;
  const hx = s * (0.27 + arm * 0.22);
  const hy = -H * 0.98 + s * (0.36 - arm * 0.3);
  g.lineCap = 'round';
  g.strokeStyle = dark;
  g.lineWidth = s * 0.115;
  g.beginPath();
  g.moveTo(s * 0.1, -H * 0.98 + s * 0.1);
  g.quadraticCurveTo(s * 0.27, -H * 0.98 + s * 0.26, hx, hy);
  g.stroke();
  g.strokeStyle = robe;
  g.lineWidth = s * 0.085;
  g.stroke();
  g.fillStyle = '#e6c8aa';
  ell(g, hx + s * 0.03, hy, s * 0.032, s * 0.03);
  // 头
  const hY = -H * 0.98 - s * 0.12;
  ell(g, s * 0.02, hY, s * 0.09, s * 0.11);
  g.fillStyle = 'rgba(180,128,100,0.45)';
  ell(g, -s * 0.03, hY + s * 0.01, s * 0.04, s * 0.08);
  g.fillStyle = '#2c2420';
  if (R() > 0.45) {
    g.beginPath();
    g.ellipse(-s * 0.005, hY - s * 0.03, s * 0.1, s * 0.1, 0, Math.PI * 0.95, Math.PI * 2.1);
    g.fill();
    ell(g, -s * 0.03, hY - s * 0.15, s * 0.04, s * 0.045);
  } else {
    g.fillStyle = '#b09458';
    g.beginPath();
    g.moveTo(-s * 0.2, hY - s * 0.06);
    g.quadraticCurveTo(0, hY - s * 0.3, s * 0.22, hY - s * 0.06);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(90,70,30,0.4)';
    g.beginPath();
    g.moveTo(0, hY - s * 0.19);
    g.quadraticCurveTo(s * 0.12, hY - s * 0.16, s * 0.22, hY - s * 0.06);
    g.lineTo(0, hY - s * 0.06);
    g.fill();
  }
  g.restore();
}
/** 给一张画罩一层"手画"的不匀：几百个很淡的明暗色斑，打散大片平涂，再整体虚一点 */
function painterly(g, x, y, S, seed, { n = 260, amp = 0.07, blur = 1.2 } = {}) {
  const R = rng(seed);
  const [t, tg] = canvas(S);
  tg.filter = `blur(${blur}px)`;
  tg.drawImage(g.canvas, x, y, S, S, 0, 0, S, S);
  tg.filter = `blur(${S * 0.012}px)`;
  for (let i = 0; i < n; i++) {
    tg.fillStyle = R() > 0.5 ? `rgba(255,246,224,${amp * R()})` : `rgba(40,30,20,${amp * 1.3 * R()})`;
    ell(tg, R() * S, R() * S, S * (0.02 + R() * 0.07), S * (0.012 + R() * 0.04), R() * 3);
  }
  tg.filter = 'none';
  g.drawImage(t, x, y);
}
// ---------------------------------------------------------------- 按史料补的几张画
/**
 * 挂毯：布歇《中国组画》的路数（洛可可）—— 大片浅亮的天，粉、浅蓝、米黄的调子，近处几个大人物，棕榈、华盖、伞、瓷瓶，
 * 四边织成一圈仿镀金画框。1783 年时才织成二十来年，颜色是鲜的。六幅各画什么、构图怎样，这里只取其大意，不是摹本
 */
function boucher(g, S, seed, pal) {
  const R = rng(seed);
  const m = S * 0.075;
  // 仿金框的边
  const fr = g.createLinearGradient(0, 0, S, S);
  fr.addColorStop(0, '#c9a55a');
  fr.addColorStop(0.5, '#e4c888');
  fr.addColorStop(1, '#b08c44');
  g.fillStyle = fr;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(90,62,24,0.55)';
  g.lineWidth = S * 0.006;
  g.strokeRect(m * 0.25, m * 0.25, S - m * 0.5, S - m * 0.5);
  g.strokeRect(m * 0.8, m * 0.8, S - m * 1.6, S - m * 1.6);
  g.fillStyle = 'rgba(255,240,200,0.5)';
  for (let i = 0; i < 44; i++) {
    const t = i / 44;
    const k = Math.floor(t * 4);
    const u = (t * 4 - k) * (S - m);
    const [x, y] = k === 0 ? [m / 2 + u, m / 2] : k === 1 ? [S - m / 2, m / 2 + u] : k === 2 ? [S - m / 2 - u, S - m / 2] : [m / 2, S - m / 2 - u];
    ell(g, x, y, S * 0.012, S * 0.007, (k * Math.PI) / 2);
  }
  g.save();
  g.beginPath();
  g.rect(m, m, S - 2 * m, S - 2 * m);
  g.clip();
  const hz = S * (0.44 + R() * 0.04);
  const sky = g.createLinearGradient(0, m, 0, hz);
  sky.addColorStop(0, pal.sky[0]);
  sky.addColorStop(1, pal.sky[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, S, hz);
  g.fillStyle = 'rgba(255,250,240,0.6)';
  for (let i = 0; i < 7; i++) for (let k = 0; k < 6; k++) ell(g, ((i * 0.17 + 0.1) % 1) * S + (R() - 0.5) * S * 0.1, m + S * (0.04 + (i % 3) * 0.06) + (R() - 0.5) * S * 0.03, S * (0.03 + R() * 0.04), S * (0.012 + R() * 0.012));
  // 远处：一带淡山，一座塔
  g.fillStyle = pal.hill;
  g.beginPath();
  g.moveTo(0, hz);
  for (let x = 0; x <= S; x += S / 10) g.lineTo(x, hz - S * (0.03 + R() * 0.08));
  g.lineTo(S, hz);
  g.fill();
  const tx = S * (0.7 + R() * 0.12);
  for (let k = 0; k < 4; k++) {
    g.fillStyle = '#c9c0b0';
    g.fillRect(tx - S * (0.02 - k * 0.003), hz - S * (0.04 + k * 0.035), S * (0.04 - k * 0.006), S * 0.03);
    g.fillStyle = '#9c8a80';
    g.beginPath();
    g.moveTo(tx - S * (0.036 - k * 0.004), hz - S * (0.065 + k * 0.035));
    g.lineTo(tx + S * (0.036 - k * 0.004), hz - S * (0.065 + k * 0.035));
    g.lineTo(tx + S * (0.02 - k * 0.003), hz - S * (0.078 + k * 0.035));
    g.lineTo(tx - S * (0.02 - k * 0.003), hz - S * (0.078 + k * 0.035));
    g.fill();
  }
  const gr = g.createLinearGradient(0, hz, 0, S);
  gr.addColorStop(0, pal.ground[0]);
  gr.addColorStop(1, pal.ground[1]);
  g.fillStyle = gr;
  g.fillRect(0, hz, S, S - hz);
  // 两边的树压进画面，棕榈从后头伸出来
  mass(g, R, S * 0.1, hz + S * 0.16, S * 0.6, S * 0.42, pal.leaf, 520);
  mass(g, R, S * 0.92, hz + S * 0.12, S * 0.5, S * 0.34, pal.leaf, 420);
  const palm = (x, base, h) => {
    g.strokeStyle = '#8a6a48';
    g.lineWidth = S * 0.013;
    g.beginPath();
    g.moveTo(x, base);
    g.quadraticCurveTo(x + h * 0.16, base - h * 0.5, x + h * 0.05, base - h);
    g.stroke();
    for (let i = 0; i < 11; i++) {
      const a = -Math.PI * (0.02 + (i / 10) * 0.96);
      const ex = x + h * 0.05 + Math.cos(a) * h * 0.4;
      const ey = base - h + Math.sin(a) * h * 0.14 + h * 0.14;
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = pal.leaf[k];
        g.lineWidth = S * (0.012 - k * 0.003);
        g.beginPath();
        g.moveTo(x + h * 0.05, base - h);
        g.quadraticCurveTo(x + h * 0.05 + Math.cos(a) * h * 0.28, base - h + Math.sin(a) * h * 0.32 - k * S * 0.004, ex, ey);
        g.stroke();
      }
    }
  };
  palm(S * (0.24 + R() * 0.06), hz + S * 0.14, S * 0.5);
  // 伞盖：一把大伞斜撑在人物头上，边上一圈流苏
  const cx = S * (0.5 + (R() - 0.5) * 0.1);
  const uy = hz - S * 0.16;
  g.strokeStyle = '#7c6240';
  g.lineWidth = S * 0.009;
  g.beginPath();
  g.moveTo(cx + S * 0.05, uy);
  g.lineTo(cx + S * 0.13, hz + S * 0.3);
  g.stroke();
  const ug = g.createLinearGradient(cx - S * 0.2, 0, cx + S * 0.24, 0);
  ug.addColorStop(0, pal.tent[1]);
  ug.addColorStop(0.5, pal.tent[0]);
  ug.addColorStop(1, pal.tentDark);
  g.fillStyle = ug;
  g.beginPath();
  g.moveTo(cx - S * 0.2, uy + S * 0.05);
  g.quadraticCurveTo(cx - S * 0.02, uy - S * 0.13, cx + S * 0.05, uy - S * 0.1);
  g.quadraticCurveTo(cx + S * 0.2, uy - S * 0.07, cx + S * 0.26, uy + S * 0.06);
  g.quadraticCurveTo(cx + S * 0.03, uy - S * 0.0, cx - S * 0.2, uy + S * 0.05);
  g.fill();
  g.strokeStyle = pal.tentDark;
  g.lineWidth = S * 0.004;
  for (let k = 0; k < 7; k++) {
    g.beginPath();
    g.moveTo(cx + S * 0.05, uy - S * 0.1);
    g.lineTo(cx - S * 0.2 + (k / 6) * S * 0.46, uy + S * 0.055 - Math.sin((k / 6) * Math.PI) * S * 0.035);
    g.stroke();
  }
  g.fillStyle = pal.tentDark;
  for (let k = 0; k <= 22; k++) ell(g, cx - S * 0.2 + (k / 22) * S * 0.46, uy + S * 0.062 - Math.sin((k / 22) * Math.PI) * S * 0.035, S * 0.004, S * 0.012);
  // 人物：沿对角线前后叠着的一组 —— 后头站的，中间坐的，前头跪的，朝向各不相同
  const by = hz + S * 0.2;
  const grp = [
    [-0.2, -0.02, 0.24, 0, 1], [0.2, -0.04, 0.25, 0, -1], [-0.04, 0.0, 0.26, 0, 1],
    [0.08, 0.1, 0.3, 1, -1], [-0.16, 0.16, 0.3, 2, 1], [0.24, 0.2, 0.28, 2, -1],
  ];
  // 坐的人底下一张矮榻
  g.fillStyle = '#8c5a48';
  g.fillRect(cx - S * 0.06, by + S * 0.06, S * 0.3, S * 0.05);
  g.fillStyle = '#c8a05c';
  g.fillRect(cx - S * 0.06, by + S * 0.06, S * 0.3, S * 0.008);
  grp.forEach(([dx, dy, fs, pose, face], i) => person(g, R, cx + dx * S + (R() - 0.5) * S * 0.03, by + dy * S, fs * S, pal.robe[i % pal.robe.length], pal.dark[i % pal.dark.length], pose, face));
  // 前景：矮几上的瓷瓶和果盘、地上的花
  const kx = S * (0.7 + R() * 0.06);
  const ky = S * 0.84;
  g.fillStyle = '#6c4634';
  g.fillRect(kx - S * 0.09, ky, S * 0.18, S * 0.012);
  g.fillRect(kx - S * 0.08, ky, S * 0.01, S * 0.05);
  g.fillRect(kx + S * 0.07, ky, S * 0.01, S * 0.05);
  const vg = g.createLinearGradient(kx - S * 0.07, 0, kx - S * 0.01, 0);
  vg.addColorStop(0, '#f6f3ea');
  vg.addColorStop(1, '#b4bcc4');
  g.fillStyle = vg;
  ell(g, kx - S * 0.04, ky - S * 0.04, S * 0.026, S * 0.04);
  g.fillRect(kx - S * 0.05, ky - S * 0.09, S * 0.02, S * 0.02);
  g.fillStyle = '#6484ac';
  for (let k = 0; k < 5; k++) ell(g, kx - S * 0.04 + (R() - 0.5) * S * 0.03, ky - S * 0.04 + (R() - 0.5) * S * 0.05, S * 0.006, S * 0.004, R() * 3);
  g.fillStyle = '#c8b078';
  g.beginPath();
  g.ellipse(kx + S * 0.04, ky - S * 0.012, S * 0.04, S * 0.014, 0, 0, Math.PI);
  g.fill();
  for (let k = 0; k < 5; k++) {
    g.fillStyle = ['#d89870', '#e4c070', '#c87868'][k % 3];
    ell(g, kx + S * (0.02 + k * 0.01), ky - S * (0.02 + (k % 2) * 0.012), S * 0.011, S * 0.011);
  }
  for (let i = 0; i < 60; i++) {
    const fx = m + R() * (S - 2 * m);
    const fy = S - m - R() * S * 0.11;
    g.fillStyle = pal.leaf[i % 3];
    ell(g, fx, fy + S * 0.012, S * 0.014, S * 0.005, R() * 3);
    if (i % 2) flower(g, fx, fy, S * (0.007 + R() * 0.007), pal.flower[i % pal.flower.length], '#e8d28a');
  }
  g.restore();
}
/** 通景画的一间墙：画出来的两根柱子、一道券、一带栏杆，栏杆外头是园子 —— 天、远山、树、一座亭子。画的什么档案没说（仿倦勤斋通景画的路数），是我配的 */
function tongjingWall(g, S) {
  const R = rng(41);
  const hz = S * 0.62;
  const sky = g.createLinearGradient(0, 0, 0, hz);
  sky.addColorStop(0, '#a4c6e6');
  sky.addColorStop(0.7, '#d8e6ea');
  sky.addColorStop(1, '#e9e2cc');
  g.fillStyle = sky;
  g.fillRect(0, 0, S, hz);
  g.filter = `blur(${S * 0.014}px)`;
  g.fillStyle = 'rgba(255,252,244,0.7)';
  for (let i = 0; i < 7; i++) ell(g, R() * S, S * (0.1 + R() * 0.3), S * (0.08 + R() * 0.1), S * (0.02 + R() * 0.025));
  g.fillStyle = '#a9bcc4';
  g.beginPath();
  g.moveTo(0, hz);
  for (let x = 0; x <= S; x += S / 10) g.lineTo(x, hz - S * (0.04 + R() * 0.1));
  g.lineTo(S, hz);
  g.fill();
  g.filter = 'none'; // 树不虚：一团团有亮面暗面的树冠，和画实的券柱是一个画法
  for (let i = 0; i < 9; i++) mass(g, R, S * (0.1 + i * 0.1 + (R() - 0.5) * 0.06), hz + S * 0.02, S * (0.14 + R() * 0.1), S * (0.16 + R() * 0.08), ['#5c7c5c', '#86a070', '#b4c088'], 160);
  for (let i = 0; i < 3; i++) mass(g, R, S * [0.2, 0.84, 0.36][i], hz + S * 0.07, S * (0.3 + R() * 0.08), S * 0.26, ['#3e6040', '#648850', '#a0b468'], 300);
  // 亭子：攒尖顶、四根柱
  const px = S * 0.56;
  g.fillStyle = '#d4ccba';
  for (const dx of [-0.045, -0.015, 0.015, 0.045]) g.fillRect(px + S * dx - S * 0.004, hz - S * 0.1, S * 0.008, S * 0.1);
  g.fillStyle = '#8a9498';
  g.beginPath();
  g.moveTo(px - S * 0.08, hz - S * 0.095);
  g.quadraticCurveTo(px - S * 0.03, hz - S * 0.12, px, hz - S * 0.19);
  g.quadraticCurveTo(px + S * 0.03, hz - S * 0.12, px + S * 0.08, hz - S * 0.095);
  g.closePath();
  g.fill();
  g.filter = 'none';
  // 地：草地、一条甬路
  const gd = g.createLinearGradient(0, hz, 0, S);
  gd.addColorStop(0, '#93a274');
  gd.addColorStop(1, '#6f8458');
  g.fillStyle = gd;
  g.fillRect(0, hz, S, S - hz);
  g.fillStyle = '#cfc6ae';
  g.beginPath();
  g.moveTo(px - S * 0.02, hz);
  g.lineTo(px + S * 0.02, hz);
  g.lineTo(S * 0.72, S);
  g.lineTo(S * 0.34, S);
  g.closePath();
  g.fill();
  // 栏杆：汉白玉的宝瓶栏杆
  const by = S * 0.8;
  const stone = (x, y, w, h) => {
    const sg = g.createLinearGradient(x, 0, x + w, 0);
    sg.addColorStop(0, '#f1ece0');
    sg.addColorStop(0.6, '#ddd6c6');
    sg.addColorStop(1, '#b9b1a0');
    g.fillStyle = sg;
    g.fillRect(x, y, w, h);
  };
  for (let i = 0; i < 9; i++) {
    const bx = S * (0.13 + i * 0.0925);
    const sg = g.createLinearGradient(bx - S * 0.02, 0, bx + S * 0.02, 0);
    sg.addColorStop(0, '#f1ece0');
    sg.addColorStop(1, '#a9a190');
    g.fillStyle = sg;
    ell(g, bx, by + S * 0.085, S * 0.02, S * 0.045);
    g.fillRect(bx - S * 0.008, by + S * 0.02, S * 0.016, S * 0.13);
  }
  g.fillStyle = '#e6dfd0';
  g.fillRect(0, by, S, S * 0.028);
  g.fillStyle = '#c9c1b0';
  g.fillRect(0, by + S * 0.028, S, S * 0.008);
  g.fillStyle = '#d8d0c0';
  g.fillRect(0, S * 0.945, S, S * 0.055);
  // 两边的柱子、顶上的券（相邻两间拼起来就是一排券廊）
  for (const sx of [0, 1]) {
    const x = sx ? S * 0.925 : 0;
    stone(x, 0, S * 0.075, S);
    g.fillStyle = 'rgba(80,70,54,0.35)';
    g.fillRect(sx ? x : x + S * 0.07, 0, S * 0.005, S);
    // 柱头：几道线脚一层层挑出来；柱础：一个方墩加一道圆线
    for (let k = 0; k < 4; k++) {
      const w = S * (0.08 + k * 0.006);
      const xx = sx ? S - w : 0;
      stone(xx, S * (0.232 - k * 0.012), w, S * 0.011);
      g.fillStyle = 'rgba(70,60,44,0.45)';
      g.fillRect(xx, S * (0.243 - k * 0.012) - 1, w, 1.2);
    }
    stone(sx ? S * 0.905 : 0, S * 0.9, S * 0.095, S * 0.1);
    g.fillStyle = 'rgba(70,60,44,0.45)';
    g.fillRect(sx ? S * 0.905 : 0, S * 0.9, S * 0.095, 1.5);
    g.fillStyle = 'rgba(255,252,240,0.5)';
    g.fillRect(sx ? S * 0.925 : 0, 0, S * 0.012, S * 0.9);
  }
  g.fillStyle = '#ddd6c6';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(S, 0);
  g.lineTo(S, S * 0.22);
  g.lineTo(S * 0.925, S * 0.22);
  g.ellipse(S / 2, S * 0.22, S * 0.425, S * 0.15, 0, 0, Math.PI, true);
  g.lineTo(0, S * 0.22);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(90,80,62,0.5)';
  g.lineWidth = S * 0.006;
  g.beginPath();
  g.ellipse(S / 2, S * 0.22, S * 0.425, S * 0.15, 0, 0, Math.PI, true);
  g.stroke();
  // 券脸上两道线脚、正中一块券心石、顶上一道檐
  g.beginPath();
  g.ellipse(S / 2, S * 0.22, S * 0.445, S * 0.168, 0, 0, Math.PI, true);
  g.stroke();
  g.fillStyle = '#cfc7b4';
  g.beginPath();
  g.moveTo(S * 0.475, S * 0.035);
  g.lineTo(S * 0.525, S * 0.035);
  g.lineTo(S * 0.515, S * 0.085);
  g.lineTo(S * 0.485, S * 0.085);
  g.fill();
  g.stroke();
  stone(0, 0, S, S * 0.02);
  g.fillStyle = 'rgba(70,60,44,0.5)';
  g.fillRect(0, S * 0.02, S, 1.5);
}

/** 通景画的天花：一架竹篱，爬满藤萝，花穗垂下来，篱缝里是天（倦勤斋的平顶就是这样画的；这几座楼画的什么没有记载） */
function tongjingCeil(g, S) {
  const R = rng(43);
  g.fillStyle = '#b4d0e6';
  g.fillRect(0, 0, S, S);
  g.filter = `blur(${S * 0.03}px)`;
  for (let i = 0; i < 14; i++) {
    g.fillStyle = R() > 0.5 ? 'rgba(244,246,240,0.55)' : 'rgba(140,180,214,0.4)';
    ell(g, R() * S, R() * S, S * 0.2, S * 0.12, R() * 3);
  }
  g.filter = 'none';
  // 竹篱：正的方格，每根竹子一边亮一边暗
  const n = 3;
  for (const horiz of [0, 1]) {
    for (let i = 0; i < n; i++) {
      const o = ((i + 0.5) * S) / n;
      const w = S * 0.03;
      const gr = horiz ? g.createLinearGradient(0, o - w / 2, 0, o + w / 2) : g.createLinearGradient(o - w / 2, 0, o + w / 2, 0);
      gr.addColorStop(0, '#8a7a50');
      gr.addColorStop(0.4, '#c8b884');
      gr.addColorStop(1, '#6a5c3a');
      g.fillStyle = gr;
      if (horiz) g.fillRect(0, o - w / 2, S, w);
      else g.fillRect(o - w / 2, 0, w, S);
      // 竹节
      g.fillStyle = 'rgba(70,58,30,0.6)';
      for (let k = 0; k < 7; k++) {
        const p = ((k + 0.3 + i * 0.37) % 7) * (S / 7);
        if (horiz) g.fillRect(p, o - w / 2, S * 0.004, w);
        else g.fillRect(o - w / 2, p, w, S * 0.004);
      }
    }
  }
  // 交叉的地方用篾条绑着
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = ((i + 0.5) * S) / n;
    const y = ((j + 0.5) * S) / n;
    g.strokeStyle = '#7a643c';
    g.lineWidth = S * 0.005;
    for (const d of [-1, 0, 1]) {
      g.beginPath();
      g.moveTo(x - S * 0.02 + d * S * 0.006, y - S * 0.02);
      g.lineTo(x + S * 0.02 + d * S * 0.006, y + S * 0.02);
      g.moveTo(x + S * 0.02 + d * S * 0.006, y - S * 0.02);
      g.lineTo(x - S * 0.02 + d * S * 0.006, y + S * 0.02);
      g.stroke();
    }
  }
  // 藤：几根沿着篱走的老藤，叶子一簇一簇长在藤上，花穗挂在叶簇底下
  const tones = ['#4a6a3c', '#6c8c48', '#a4b85c'];
  const wrap = (fn) => {
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      g.save();
      g.translate(ox, oy);
      fn();
      g.restore();
    }
  };
  for (let v = 0; v < 20; v++) {
    // 叶簇长在竹竿上
    const on = (Math.floor(R() * n) + 0.5) * (S / n) + (R() - 0.5) * S * 0.05;
    const al = R() * S;
    const cx = v % 2 ? on : al;
    const cy = v % 2 ? al : on;
    const rr = S * (0.05 + R() * 0.05);
    const seed = 100 + v;
    wrap(() => {
      const Q = rng(seed);
      for (let i = 0; i < 46; i++) {
        const a = Q() * Math.PI * 2;
        const d = Math.sqrt(Q()) * rr;
        g.fillStyle = tones[Math.floor(Q() * 3)];
        g.globalAlpha = 0.7 + Q() * 0.3;
        ell(g, cx + Math.cos(a) * d * 1.5, cy + Math.sin(a) * d, S * (0.011 + Q() * 0.008), S * (0.005 + Q() * 0.004), a + 0.6);
      }
      g.globalAlpha = 1;
      const nr = 3 + Math.floor(Q() * 3);
      for (let r = 0; r < nr; r++) {
        const fx = cx + (Q() - 0.5) * rr * 2;
        const fy = cy + (Q() - 0.2) * rr;
        for (let k = 0; k < 16; k++) {
          g.fillStyle = k % 3 ? '#a488cc' : '#d0c0e8';
          const t = 1 - k / 18;
          ell(g, fx + (Q() - 0.5) * S * 0.022 * t, fy + k * S * 0.0075, S * 0.01 * t, S * 0.0075 * t);
        }
      }
    });
  }
  g.filter = 'none';
}
/** 西洋瓷花尊（【文献】海晏堂的陈设里有"西洋瓷花尊"）：色地、开光里画花、描金 —— 塞夫尔那一路，是我配的 */
function euroVase(g, S) {
  const R = rng(47);
  const gd = g.createLinearGradient(0, 0, 0, S);
  gd.addColorStop(0, '#2f6f86');
  gd.addColorStop(1, '#27586e');
  g.fillStyle = gd;
  g.fillRect(0, 0, S, S);
  const gold = '#d9b660';
  g.fillStyle = gold;
  for (const y of [0.04, 0.2, 0.86, 0.95]) g.fillRect(0, S * y, S, S * 0.018);
  for (const cx of [0.25, 0.75]) {
    g.fillStyle = gold;
    ell(g, S * cx, S * 0.53, S * 0.185, S * 0.27);
    g.fillStyle = '#f3efe4';
    ell(g, S * cx, S * 0.53, S * 0.165, S * 0.25);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = ['#5c7c4a', '#7a9a5a'][i % 2];
      ell(g, S * cx + (R() - 0.5) * S * 0.2, S * 0.56 + (R() - 0.5) * S * 0.28, S * 0.025, S * 0.01, R() * 3);
    }
    for (let i = 0; i < 9; i++) flower(g, S * cx + (R() - 0.5) * S * 0.17, S * 0.5 + (R() - 0.5) * S * 0.26, S * (0.025 + R() * 0.02), ['#d47a8c', '#e8b4bc', '#c8a0d0', '#e8d48a'][i % 4], '#f0e0a0');
  }
  g.strokeStyle = gold;
  g.lineWidth = S * 0.006;
  for (const cx of [0, 0.5, 1]) {
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      g.arc(S * cx, S * (0.3 + k * 0.11), S * 0.03, 0, Math.PI * 1.5);
      g.stroke();
    }
  }
}

/** 一块锦：浅地子上一排排团花，花和地差得不多（用的时候再染色：明黄的绣褥、藕色的洋锦） */
function brocade(g, S) {
  g.fillStyle = '#e4dfd2';
  g.fillRect(0, 0, S, S);
  const n = 8;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = ((i + 0.5 + (j % 2) * 0.5) % n) * (S / n);
      const y = (j + 0.5) * (S / n);
      const r = S / n / 2.7;
      for (const ox of [-S, 0, S]) {
        flower(g, x + ox, y, r, 'rgba(246,242,230,0.9)', 'rgba(150,120,90,0.45)', 8);
        flower(g, x + ox, y, r * 0.5, 'rgba(190,176,140,0.55)', 'rgba(120,130,150,0.5)', 6);
        g.strokeStyle = 'rgba(150,134,100,0.4)';
        g.lineWidth = S * 0.003;
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          g.arc(x + ox + Math.cos((k * Math.PI) / 2 + 0.8) * r * 1.3, y + Math.sin((k * Math.PI) / 2 + 0.8) * r * 1.3, r * 0.45, k * 1.57, k * 1.57 + 3);
          g.stroke();
        }
      }
    }
  }
}
/** 绢地上的人物画（【文献】方外观楼上四扇挂屏，贴王致诚画的人物绢画；画的是谁、什么样没有记载） */
function figureSilk(g, S, seed = 53, robe = '#a8646c', dark = '#5c3038', pose = 0, face = 1) {
  const R = rng(seed);
  const silk = g.createLinearGradient(0, 0, 0, S);
  silk.addColorStop(0, '#d8cba8');
  silk.addColorStop(1, '#c9b98e');
  g.fillStyle = silk;
  g.fillRect(0, 0, S, S);
  g.filter = `blur(${S * 0.004}px)`;
  const tx = face > 0 ? 0.22 : 0.78;
  mass(g, R, S * tx, S * 0.86, S * (0.6 + R() * 0.2), S * 0.5, ['#5a6a4a', '#74845a', '#96a06c'], 300);
  g.fillStyle = 'rgba(120,130,96,0.5)';
  g.fillRect(0, S * 0.84, S, S * 0.16);
  // 一块湖石、几丛花
  g.fillStyle = '#8c8878';
  ell(g, S * (1 - tx) + face * S * 0.1, S * 0.86, S * 0.1, S * 0.07, 0.3);
  g.fillStyle = '#a8a494';
  ell(g, S * (1 - tx) + face * S * 0.08, S * 0.84, S * 0.05, S * 0.04, 0.3);
  for (let i = 0; i < 9; i++) flower(g, S * (0.1 + R() * 0.8), S * (0.9 + R() * 0.06), S * 0.014, ['#c88c94', '#e4dcc8', '#b4a0c4'][i % 3], '#d8c080');
  person(g, R, S * (face > 0 ? 0.6 : 0.4), S * 0.92, S * 0.5, robe, dark, pose, face);
  g.filter = 'none';
  g.strokeStyle = 'rgba(70,52,30,0.6)';
  g.lineWidth = S * 0.012;
  g.strokeRect(S * 0.03, S * 0.03, S * 0.94, S * 0.94);
}

/** 一幅西洋油画的风景（【文献】谐奇趣有"油画挂屏"，画的什么没有记载）：暗的树、亮的天、一带水，罩着发黄的光油 */
function oilLandscape(g, S) {
  const R = rng(59);
  const sky = g.createLinearGradient(0, 0, 0, S * 0.6);
  sky.addColorStop(0, '#6f8a9c');
  sky.addColorStop(1, '#e0cfa2');
  g.fillStyle = sky;
  g.fillRect(0, 0, S, S);
  g.filter = `blur(${S * 0.01}px)`;
  g.fillStyle = 'rgba(245,236,210,0.7)';
  for (let i = 0; i < 6; i++) ell(g, R() * S, S * (0.12 + R() * 0.3), S * (0.1 + R() * 0.1), S * 0.03);
  g.fillStyle = '#7c8c7c';
  g.fillRect(0, S * 0.56, S, S * 0.08);
  g.fillStyle = '#a8b4a4';
  g.fillRect(0, S * 0.62, S, S * 0.12);
  g.fillStyle = '#4a4630';
  g.fillRect(0, S * 0.74, S, S * 0.26);
  g.filter = `blur(${S * 0.005}px)`;
  mass(g, R, S * 0.2, S * 0.84, S * 0.8, S * 0.5, ['#23301f', '#35442a', '#57603a'], 420);
  mass(g, R, S * 0.86, S * 0.8, S * 0.55, S * 0.36, ['#27341f', '#3a482c', '#5c643c'], 300);
  g.filter = 'none';
  const v = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.75);
  v.addColorStop(0, 'rgba(60,40,10,0.05)');
  v.addColorStop(1, 'rgba(40,26,8,0.55)');
  g.fillStyle = v;
  g.fillRect(0, 0, S, S);
}
// ---------------------------------------------------------------- 浮雕、钟面、半身像、风琴的花板
/** 压一层浮雕：同一个形先往右下印一道暗的、往左上印一道亮的，再盖上本色 —— 形就从底子上鼓出来了。draw 里只管描形、fill / stroke，不改颜色 */
function emboss(g, S, draw, mid, k = 1) {
  const d = S * 0.006 * k;
  const put = (dx, dy, c) => {
    g.save();
    g.translate(dx, dy);
    g.fillStyle = c;
    g.strokeStyle = c;
    draw();
    g.restore();
  };
  put(d, d, `rgba(0,0,0,${0.62 * Math.min(1, k)})`);
  put(-d * 0.8, -d * 0.8, `rgba(255,244,226,${0.6 * Math.min(1, k)})`);
  put(0, 0, mid);
}

/** 西洋装束的男子：三角帽、假发和发辫、收腰的长外套、及膝裤、长袜（看得出小腿肚）、带扣的鞋；一手叉腰，一手拄手杖。f 是他脸朝的方向 */
function gentleman(g, x, y, s, f) {
  for (const dx of [-f * 0.075, f * 0.06]) {
    const lx = x + dx * s;
    g.beginPath();
    g.moveTo(lx - s * 0.05, y - s * 0.46);
    g.lineTo(lx + s * 0.05, y - s * 0.46);
    g.quadraticCurveTo(lx + s * 0.045, y - s * 0.31, lx + s * 0.03, y - s * 0.275);
    g.quadraticCurveTo(lx + s * 0.056, y - s * 0.18, lx + s * 0.02, y - s * 0.035);
    g.lineTo(lx - s * 0.02, y - s * 0.035);
    g.quadraticCurveTo(lx - s * 0.05, y - s * 0.18, lx - s * 0.03, y - s * 0.275);
    g.quadraticCurveTo(lx - s * 0.045, y - s * 0.31, lx - s * 0.05, y - s * 0.46);
    g.fill();
    g.beginPath();
    g.moveTo(lx - f * s * 0.035, y - s * 0.045);
    g.quadraticCurveTo(lx + f * s * 0.05, y - s * 0.06, lx + f * s * 0.105, y - s * 0.008);
    g.lineTo(lx + f * s * 0.105, y);
    g.lineTo(lx - f * s * 0.04, y);
    g.closePath();
    g.fill();
  }
  // 外套：肩宽、腰收、下摆撒开到膝上
  g.beginPath();
  g.moveTo(x - s * 0.15, y - s * 0.955);
  g.quadraticCurveTo(x, y - s * 1.0, x + s * 0.15, y - s * 0.955);
  g.quadraticCurveTo(x + s * 0.085, y - s * 0.74, x + s * 0.1, y - s * 0.68);
  g.quadraticCurveTo(x + s * 0.2, y - s * 0.52, x + s * 0.23, y - s * 0.34);
  g.quadraticCurveTo(x, y - s * 0.3, x - s * 0.23, y - s * 0.34);
  g.quadraticCurveTo(x - s * 0.2, y - s * 0.52, x - s * 0.1, y - s * 0.68);
  g.quadraticCurveTo(x - s * 0.085, y - s * 0.74, x - s * 0.15, y - s * 0.955);
  g.fill();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // 后头那只手叉在腰上
  g.lineWidth = s * 0.07;
  g.beginPath();
  g.moveTo(x - f * s * 0.14, y - s * 0.92);
  g.lineTo(x - f * s * 0.25, y - s * 0.74);
  g.lineTo(x - f * s * 0.13, y - s * 0.64);
  g.stroke();
  // 前头那只手抬起来拄着手杖，袖口翻出一圈宽边
  g.beginPath();
  g.moveTo(x + f * s * 0.14, y - s * 0.92);
  g.lineTo(x + f * s * 0.23, y - s * 0.74);
  g.lineTo(x + f * s * 0.33, y - s * 0.66);
  g.stroke();
  g.lineWidth = s * 0.1;
  g.beginPath();
  g.moveTo(x + f * s * 0.285, y - s * 0.695);
  g.lineTo(x + f * s * 0.32, y - s * 0.668);
  g.stroke();
  ell(g, x + f * s * 0.36, y - s * 0.645, s * 0.03, s * 0.026);
  g.lineWidth = s * 0.018;
  g.beginPath();
  g.moveTo(x + f * s * 0.36, y - s * 0.68);
  g.lineTo(x + f * s * 0.39, y);
  g.stroke();
  // 颈、假发、脸（鼻子朝 f）、脑后一条系着结的发辫
  g.fillRect(x - s * 0.03, y - s * 1.03, s * 0.06, s * 0.06);
  ell(g, x - f * s * 0.045, y - s * 1.08, s * 0.085, s * 0.1);
  ell(g, x + f * s * 0.012, y - s * 1.09, s * 0.072, s * 0.092);
  g.beginPath();
  g.moveTo(x + f * s * 0.07, y - s * 1.11);
  g.lineTo(x + f * s * 0.105, y - s * 1.065);
  g.lineTo(x + f * s * 0.07, y - s * 1.05);
  g.fill();
  g.lineWidth = s * 0.03;
  g.beginPath();
  g.moveTo(x - f * s * 0.1, y - s * 1.0);
  g.quadraticCurveTo(x - f * s * 0.15, y - s * 0.94, x - f * s * 0.13, y - s * 0.84);
  g.stroke();
  ell(g, x - f * s * 0.115, y - s * 0.985, s * 0.035, s * 0.016, 0.5 * f);
  // 三角帽
  g.beginPath();
  g.moveTo(x - s * 0.2, y - s * 1.15);
  g.quadraticCurveTo(x, y - s * 1.2, x + s * 0.2, y - s * 1.15);
  g.quadraticCurveTo(x + s * 0.12, y - s * 1.2, x + s * 0.07, y - s * 1.29);
  g.quadraticCurveTo(x, y - s * 1.25, x - s * 0.07, y - s * 1.29);
  g.quadraticCurveTo(x - s * 0.12, y - s * 1.2, x - s * 0.2, y - s * 1.15);
  g.fill();
}
/** 西洋装束的女子：高发髻、紧身上衣、肘上一圈花边、两边撑开的大裙子；一手提裙，一手举扇 */
function lady(g, x, y, s, f) {
  // 裙：腰下立刻撑开，下摆一道波浪边
  g.beginPath();
  g.moveTo(x - s * 0.07, y - s * 0.64);
  g.bezierCurveTo(x - s * 0.5, y - s * 0.63, x - s * 0.46, y - s * 0.2, x - s * 0.45, y - s * 0.02);
  for (let k = 0; k < 9; k++) g.quadraticCurveTo(x - s * 0.45 + (k + 0.5) * s * 0.1, y + (k % 2 ? -0.03 : 0.012) * s, x - s * 0.45 + (k + 1) * s * 0.1, y - s * 0.02);
  g.bezierCurveTo(x + s * 0.46, y - s * 0.2, x + s * 0.5, y - s * 0.63, x + s * 0.07, y - s * 0.64);
  g.fill();
  ell(g, x + f * s * 0.2, y - s * 0.005, s * 0.055, s * 0.02); // 裙下露出的鞋尖
  // 上衣：倒三角，腰尖
  g.beginPath();
  g.moveTo(x - s * 0.135, y - s * 0.955);
  g.quadraticCurveTo(x, y - s * 0.93, x + s * 0.135, y - s * 0.955);
  g.quadraticCurveTo(x + s * 0.07, y - s * 0.76, x + s * 0.02, y - s * 0.58);
  g.lineTo(x - s * 0.02, y - s * 0.58);
  g.quadraticCurveTo(x - s * 0.07, y - s * 0.76, x - s * 0.135, y - s * 0.955);
  g.fill();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // 后头那只手垂下去提着裙子
  g.lineWidth = s * 0.055;
  g.beginPath();
  g.moveTo(x - f * s * 0.125, y - s * 0.93);
  g.lineTo(x - f * s * 0.2, y - s * 0.76);
  g.lineTo(x - f * s * 0.27, y - s * 0.6);
  g.stroke();
  ell(g, x - f * s * 0.2, y - s * 0.755, s * 0.055, s * 0.032, -0.6 * f);
  // 前头那只手弯起来举着扇子
  g.beginPath();
  g.moveTo(x + f * s * 0.125, y - s * 0.93);
  g.lineTo(x + f * s * 0.2, y - s * 0.77);
  g.lineTo(x + f * s * 0.3, y - s * 0.86);
  g.stroke();
  ell(g, x + f * s * 0.2, y - s * 0.765, s * 0.055, s * 0.032, 0.6 * f);
  g.beginPath();
  g.moveTo(x + f * s * 0.3, y - s * 0.86);
  g.arc(x + f * s * 0.3, y - s * 0.86, s * 0.15, f > 0 ? -1.9 : -Math.PI + 0.3, f > 0 ? -0.3 : -Math.PI + 1.9);
  g.closePath();
  g.fill();
  // 颈、脸（鼻子朝 f）、高髻、脑后垂下的一绺卷发
  g.fillRect(x - s * 0.025, y - s * 1.02, s * 0.05, s * 0.08);
  ell(g, x + f * s * 0.008, y - s * 1.085, s * 0.068, s * 0.088);
  g.beginPath();
  g.moveTo(x + f * s * 0.062, y - s * 1.105);
  g.lineTo(x + f * s * 0.094, y - s * 1.062);
  g.lineTo(x + f * s * 0.062, y - s * 1.048);
  g.fill();
  ell(g, x - f * s * 0.025, y - s * 1.2, s * 0.085, s * 0.12, -0.25 * f);
  for (let k = 0; k < 3; k++) ell(g, x - f * s * (0.085 + k * 0.012), y - s * (1.03 - k * 0.05), s * 0.028, s * 0.028);
}
const gentLines = (g, x, y, s, f) => {
  const L = (a, b, c, d) => {
    g.beginPath();
    g.moveTo(x + a * s, y - b * s);
    g.lineTo(x + c * s, y - d * s);
    g.stroke();
  };
  L(f * 0.03, 0.97, f * 0.045, 0.33); // 对襟
  for (let k = 0; k < 7; k++) ell(g, x + f * (0.065 + k * 0.004) * s, y - (0.9 - k * 0.075) * s, s * 0.009, s * 0.009); // 一排扣子
  for (const sx of [-1, 1]) {
    L(sx * 0.1, 0.66, sx * 0.17, 0.36); // 下摆的褶
    L(sx * 0.12, 0.62, sx * 0.21, 0.38);
    L(sx * 0.1, 0.6, sx * 0.19, 0.585); // 袋盖
    L(sx * 0.1, 0.56, sx * 0.19, 0.545);
  }
  for (const dx of [-f * 0.075, f * 0.06]) {
    L(dx - 0.035, 0.285, dx + 0.035, 0.285); // 膝下的裤口
    g.strokeRect(x + (dx + f * 0.02) * s - s * 0.014, y - s * 0.05, s * 0.028, s * 0.022); // 鞋上的方扣
  }
  L(f * 0.275, 0.715, f * 0.31, 0.64); // 翻袖口
  L(-0.19, 1.165, 0.19, 1.165); // 帽檐
  L(f * 0.0, 1.0, f * 0.05, 0.93); // 领巾
  L(f * 0.06, 1.0, f * 0.02, 0.92);
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    g.arc(x - f * s * 0.07, y - s * (1.13 - k * 0.035), s * 0.03, f > 0 ? 1.8 : -0.6, f > 0 ? 3.7 : 1.3); // 假发的卷
    g.stroke();
  }
  ell(g, x + f * s * 0.04, y - s * 1.1, s * 0.008, s * 0.006); // 眼
};
const ladyLines = (g, x, y, s, f) => {
  for (let k = -4; k <= 4; k++) {
    g.beginPath();
    g.moveTo(x + k * s * 0.016, y - s * 0.6);
    g.quadraticCurveTo(x + k * s * 0.085, y - s * 0.4, x + k * s * 0.105, y - s * 0.1);
    g.stroke();
  }
  for (const yy of [0.1, 0.17]) {
    g.beginPath();
    g.moveTo(x - s * 0.44, y - s * (yy + 0.02));
    g.quadraticCurveTo(x, y - s * (yy - 0.05), x + s * 0.44, y - s * (yy + 0.02));
    g.stroke();
  }
  for (let k = 0; k < 11; k++) {
    g.beginPath();
    g.arc(x - s * 0.4 + k * s * 0.08, y - s * 0.115, s * 0.03, 0.2, Math.PI - 0.2); // 花边
    g.stroke();
  }
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + sx * s * 0.12, y - s * 0.95);
    g.lineTo(x, y - s * 0.62);
    g.stroke();
  }
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    g.moveTo(x - s * (0.05 - k * 0.01), y - s * (0.88 - k * 0.06)); // 胸前的系带
    g.lineTo(x + s * (0.05 - k * 0.01), y - s * (0.88 - k * 0.06));
    g.stroke();
  }
  for (const r of [0.07, 0.11]) {
    g.beginPath();
    g.arc(x + f * s * 0.3, y - s * 0.86, s * r, f > 0 ? -1.9 : -Math.PI + 0.3, f > 0 ? -0.3 : -Math.PI + 1.9);
    g.stroke();
  }
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    g.arc(x - f * s * 0.025, y - s * 1.2, s * (0.025 + k * 0.022), Math.PI * 1.05, Math.PI * 1.95);
    g.stroke();
  }
  ell(g, x + f * s * 0.035, y - s * 1.095, s * 0.008, s * 0.006);
};/** 起得高、边上带圆的浮雕：形先在另一张画布上做出"朝光的一边亮、背光的一边暗"，再连同一道投影盖到底子上。draw(ctx) 只管描形 */
function raised(g, S, draw, tone, k = 1) {
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    return c;
  };
  const d = S * 0.007 * k;
  const shape = (ctx, dx, dy, col) => {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    draw(ctx);
    ctx.restore();
  };
  const L = mk();
  const lg = L.getContext('2d');
  shape(lg, 0, 0, tone[0]);
  lg.globalCompositeOperation = 'source-atop';
  lg.filter = `blur(${d * 0.9}px)`;
  shape(lg, -d, -d, tone[1]);
  lg.filter = 'none';
  const M = mk();
  const m = M.getContext('2d');
  shape(m, 0, 0, tone[2]);
  m.globalCompositeOperation = 'destination-out';
  m.filter = `blur(${d * 0.3}px)`;
  shape(m, d * 0.5, d * 0.5, '#000');
  lg.drawImage(M, 0, 0);
  g.save();
  g.filter = `blur(${d * 0.9}px)`;
  g.globalAlpha = 0.6;
  shape(g, d * 1.5, d * 1.5, '#000');
  g.restore();
  g.drawImage(L, 0, 0);
}
/** 刻进去的线：一道暗的，右下贴一道亮的 */
function engrave(g, S, draw) {
  g.save();
  g.lineCap = 'round';
  g.lineWidth = S * 0.0045;
  g.strokeStyle = 'rgba(0,0,0,0.6)';
  g.fillStyle = 'rgba(0,0,0,0.6)';
  draw(g);
  g.translate(S * 0.003, S * 0.003);
  g.lineWidth = S * 0.0025;
  g.strokeStyle = 'rgba(255,240,220,0.32)';
  g.fillStyle = 'rgba(255,240,220,0.32)';
  draw(g);
  g.restore();
}
/** 紫檀雕板的一块：深底子上起地的西洋人物（【文献】"紫檀雕西洋人物大挂屏"；雕的是谁、什么场面没有记载）。只画灰度，用的时候染成紫檀色 */
function reliefPanel(g, S, kind) {
  g.fillStyle = '#3e3e3e';
  g.fillRect(0, 0, S, S);
  const R = rng(80 + kind);
  // 底子上錾的细地纹
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = i % 2 ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.05)';
    g.fillRect(R() * S, R() * S, 1.6, 1.6);
  }
  const LOW = ['#3a3a3a', '#5e5e5e', '#8a8a8a'];
  const HIGH = ['#565656', '#9c9c9c', '#e6e6e6'];
  // 浅浮雕的背景：一排连券的廊子、一道栏杆、一棵树、几朵云
  raised(g, S, (c) => {
    for (let i = 0; i < 3; i++) {
      const cx = S * (0.2 + i * 0.3);
      c.fillRect(cx - S * 0.135, S * 0.22, S * 0.03, S * 0.44);
      c.fillRect(cx + S * 0.105, S * 0.22, S * 0.03, S * 0.44);
      c.lineWidth = S * 0.028;
      c.beginPath();
      c.arc(cx, S * 0.3, S * 0.115, Math.PI, 0);
      c.stroke();
    }
    c.fillRect(S * 0.06, S * 0.13, S * 0.88, S * 0.035);
    c.fillRect(S * 0.06, S * 0.655, S * 0.88, S * 0.02);
    c.fillRect(S * 0.06, S * 0.775, S * 0.88, S * 0.02);
    for (let i = 0; i < 17; i++) ell(c, S * (0.085 + i * 0.052), S * 0.725, S * 0.013, S * 0.045);
  }, LOW, 0.55);
  raised(g, S, (c) => {
    const tx = S * (kind === 1 ? 0.5 : kind ? 0.82 : 0.2);
    c.fillRect(tx - S * 0.014, S * 0.4, S * 0.028, S * 0.26);
    for (let i = 0; i < 46; i++) ell(c, tx + (R() - 0.5) * S * 0.2, S * 0.4 + (R() - 0.6) * S * 0.16, S * 0.032, S * 0.017, R() * 3);
  }, LOW, 0.7);
  // 地面
  raised(g, S, (c) => c.fillRect(S * 0.06, S * 0.86, S * 0.88, S * 0.07), LOW, 0.6);
  // 人物：起得高
  // 人物分前后两层：后头的先雕、起得低一点，前头的压住它一角
  const MID = ['#484848', '#808080', '#d0d0d0'];
  HIGH[2] = '#ffffff';
  const who = [
    [[gentleman, 0.36, 0.5, 1, 0], [lady, 0.62, 0.47, -1, 1]],
    [[gentleman, 0.66, 0.5, -1, 0], [lady, 0.4, 0.47, 1, 1]],
    [[gentleman, 0.25, 0.47, 1, 0], [gentleman, 0.8, 0.48, -1, 0], [lady, 0.52, 0.45, 1, 1]],
  ][kind];
  for (const [fn, fx, fs, ff, front] of who) {
    const gy = S * (front ? 0.885 : 0.87);
    raised(g, S, (c) => fn(c, S * fx, gy, S * fs, ff), front ? HIGH : MID, front ? 1.3 : 0.95);
    engrave(g, S, (c) => (fn === lady ? ladyLines : gentLines)(c, S * fx, gy, S * fs, ff));
  }
  // 一圈雕花边：两道线夹一串卷草
  raised(g, S, (c) => {
    c.lineWidth = S * 0.01;
    c.strokeRect(S * 0.012, S * 0.012, S * 0.976, S * 0.976);
    c.strokeRect(S * 0.066, S * 0.066, S * 0.868, S * 0.868);
    c.lineWidth = S * 0.009;
    const N = 16;
    for (let i = 0; i < N; i++) {
      for (const [hx, hy, a0] of [[(i + 0.5) / N, 0.039, 0], [(i + 0.5) / N, 0.961, Math.PI], [0.039, (i + 0.5) / N, -Math.PI / 2], [0.961, (i + 0.5) / N, Math.PI / 2]]) {
        if (hx < 0.07 && (hy < 0.07 || hy > 0.93)) continue;
        if (hx > 0.93 && (hy < 0.07 || hy > 0.93)) continue;
        c.beginPath();
        c.arc(S * hx, S * hy, S * 0.014, a0 + (i % 2 ? 0 : Math.PI), a0 + (i % 2 ? 0 : Math.PI) + Math.PI * 1.5);
        c.stroke();
        ell(c, S * hx + Math.cos(a0) * S * 0.026, S * hy + Math.sin(a0) * S * 0.026, S * 0.008, S * 0.008);
      }
    }
  }, HIGH, 0.6);
}
/** 钟面：白珐琅盘，一圈罗马数字，外圈分钟的刻度和小号的阿拉伯数字，两根镂空的镀金花针 */
function clockDial(g, S) {
  g.fillStyle = '#20180f';
  g.fillRect(0, 0, S, S);
  const c = S / 2;
  const en = g.createRadialGradient(c - S * 0.1, c - S * 0.12, S * 0.05, c, c, S * 0.5);
  en.addColorStop(0, '#fbf8ee');
  en.addColorStop(1, '#e2dccb');
  g.fillStyle = en;
  ell(g, c, c, S * 0.5, S * 0.5);
  g.strokeStyle = '#1c1c20';
  g.fillStyle = '#1c1c20';
  for (const [r, w] of [[0.47, 0.004], [0.405, 0.003], [0.385, 0.003]]) {
    g.lineWidth = S * w;
    g.beginPath();
    g.arc(c, c, S * r, 0, Math.PI * 2);
    g.stroke();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const RN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  for (let k = 0; k < 60; k++) {
    g.save();
    g.translate(c, c);
    g.rotate((k / 60) * Math.PI * 2);
    g.fillRect(-S * (k % 5 ? 0.0015 : 0.004), -S * 0.405, S * (k % 5 ? 0.003 : 0.008), S * 0.02);
    if (k % 5 === 0) {
      g.font = `${S * 0.036}px Georgia, "Times New Roman", serif`;
      g.fillText(String(k || 60), 0, -S * 0.437);
      g.font = `${S * 0.105}px Georgia, "Times New Roman", serif`;
      g.fillText(RN[k / 5], 0, -S * 0.31);
    }
    g.restore();
  }
  // 花针
  const hand = (ang, len, w) => {
    g.save();
    g.translate(c, c);
    g.rotate(ang);
    for (const [col, lw] of [['#5a4210', 1.5], ['#c9a03c', 1]]) {
      g.strokeStyle = col;
      g.fillStyle = col;
      g.lineWidth = S * w * lw;
      g.beginPath();
      g.moveTo(0, S * 0.04);
      g.lineTo(0, -S * len * 0.55);
      g.stroke();
      g.beginPath();
      g.arc(0, -S * len * 0.66, S * len * 0.11, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.moveTo(-S * w * 2.2, -S * len * 0.78);
      g.quadraticCurveTo(0, -S * len * 0.86, 0, -S * len);
      g.quadraticCurveTo(0, -S * len * 0.86, S * w * 2.2, -S * len * 0.78);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.restore();
  };
  hand(-1.05, 0.25, 0.012);
  hand(1.3, 0.38, 0.008);
  g.fillStyle = '#c9a03c';
  ell(g, c, c, S * 0.026, S * 0.026);
  g.fillStyle = '#5a4210';
  ell(g, c, c, S * 0.01, S * 0.01);
}

/** 绢地的半身像（【文献】方外观楼上四扇挂屏贴"王致诚画的人物绢画"；画的是谁没有记载）：素绢地，侧着一点身子，看得见脸和手，脸上有晕染 */
function portrait(g, S, v) {
  const R = rng(90 + v);
  const silk = g.createLinearGradient(0, 0, S, S);
  silk.addColorStop(0, '#cdbf98');
  silk.addColorStop(1, '#b6a47c');
  g.fillStyle = silk;
  g.fillRect(0, 0, S, S);
  const P = [
    { robe: '#7c3a40', dark: '#3c1820', lite: '#a8585c', trim: '#c8b070', turn: 1, man: false },
    { robe: '#34507a', dark: '#16263e', lite: '#5878a4', trim: '#b8b09c', turn: -1, man: true },
    { robe: '#a48840', dark: '#5c4818', lite: '#c8ac60', trim: '#4c6c90', turn: -1, man: false },
    { robe: '#44685a', dark: '#1e3a32', lite: '#6c9484', trim: '#c8a090', turn: 1, man: false },
  ][v];
  const t = P.turn;
  const cx = S * (0.5 + t * 0.03);
  // 身子：一边肩膀近、一边远
  const body = () => {
    g.beginPath();
    g.moveTo(S * (0.5 - 0.44 - t * 0.04), S);
    g.bezierCurveTo(S * (0.5 - 0.42 - t * 0.04), S * 0.72, S * (0.5 - 0.26 - t * 0.03), S * 0.6, cx - S * 0.055, S * 0.565);
    g.lineTo(cx + S * 0.055, S * 0.565);
    g.bezierCurveTo(S * (0.5 + 0.26 - t * 0.03), S * 0.6, S * (0.5 + 0.42 - t * 0.04), S * 0.72, S * (0.5 + 0.44 - t * 0.04), S);
    g.closePath();
  };
  body();
  g.fillStyle = P.robe;
  g.fill();
  g.save();
  body();
  g.clip();
  const sh = g.createLinearGradient(S * (0.5 - t * 0.4), 0, S * (0.5 + t * 0.45), 0);
  sh.addColorStop(0, P.lite);
  sh.addColorStop(0.45, P.robe);
  sh.addColorStop(1, P.dark);
  g.fillStyle = sh;
  g.globalAlpha = 0.85;
  g.fillRect(0, S * 0.5, S, S * 0.5);
  g.globalAlpha = 1;
  // 衣褶：先铺几道宽的软影（肩窝、臂弯、胸前），再勾暗影和亮棱
  g.filter = `blur(${S * 0.012}px)`;
  for (const [ax, ay, bx, by, w, c] of [[0.3, 0.64, 0.22, 1.0, 0.05, P.dark], [0.7, 0.64, 0.8, 1.0, 0.06, P.dark], [0.5, 0.7, 0.46, 1.0, 0.04, P.dark], [0.4, 0.66, 0.34, 1.0, 0.035, P.lite], [0.6, 0.68, 0.64, 1.0, 0.03, P.lite]]) {
    g.strokeStyle = c;
    g.globalAlpha = c === P.dark ? 0.55 : 0.4;
    g.lineWidth = S * w;
    g.beginPath();
    g.moveTo(S * ax, S * ay);
    g.lineTo(S * bx, S * by);
    g.stroke();
  }
  g.filter = 'none';
  g.globalAlpha = 1;
  for (let k = 0; k < 9; k++) {
    const x0 = S * (0.16 + k * 0.085 + R() * 0.02);
    g.strokeStyle = k % 2 ? P.dark : P.lite;
    g.globalAlpha = k % 2 ? 0.5 : 0.3;
    g.lineWidth = S * (0.008 + R() * 0.01);
    g.beginPath();
    g.moveTo(x0, S * (0.68 + Math.abs(k - 4) * 0.012));
    g.quadraticCurveTo(x0 - S * 0.03 * (k - 4) * 0.3, S * 0.85, x0 - S * 0.02 * (k - 4), S * 1.02);
    g.stroke();
  }
  g.globalAlpha = 1;
  // 大襟：从领口斜到腋下的一道镶边
  g.strokeStyle = P.trim;
  g.lineWidth = S * 0.026;
  g.beginPath();
  g.moveTo(cx - S * 0.05, S * 0.575);
  g.bezierCurveTo(cx + S * 0.02, S * 0.64, cx + S * 0.16, S * 0.66, S * 0.5 + S * 0.3, S * 0.8);
  g.stroke();
  g.strokeStyle = P.dark;
  g.globalAlpha = 0.5;
  g.lineWidth = S * 0.004;
  g.beginPath();
  g.moveTo(cx - S * 0.05, S * 0.59);
  g.bezierCurveTo(cx + S * 0.02, S * 0.655, cx + S * 0.16, S * 0.675, S * 0.5 + S * 0.3, S * 0.815);
  g.stroke();
  g.globalAlpha = 1;
  g.restore();
  // 领子、颈
  g.fillStyle = '#c4a284';
  g.fillRect(cx - S * 0.04, S * 0.47, S * 0.08, S * 0.1);
  g.fillStyle = 'rgba(90,56,40,0.4)';
  g.fillRect(cx - S * 0.04, S * 0.47, S * 0.08, S * 0.035);
  g.strokeStyle = P.trim;
  g.lineWidth = S * 0.022;
  g.beginPath();
  g.ellipse(cx, S * 0.565, S * 0.055, S * 0.018, 0, 0, Math.PI);
  g.stroke();
  // 脸：鹅蛋形，下巴收一点；背光的一侧罩一层暗。整个头压扁一点、往下落一点（脸别太长，脖子别太长）
  const fy = S * 0.36;
  g.save();
  g.translate(0, fy + S * 0.082);
  g.scale(1.1, 0.9);
  g.translate(0, -fy);
  const face = () => {
    g.beginPath();
    g.moveTo(cx - S * 0.086, fy - S * 0.02);
    g.bezierCurveTo(cx - S * 0.09, fy - S * 0.13, cx + S * 0.09, fy - S * 0.13, cx + S * 0.086, fy - S * 0.02);
    g.bezierCurveTo(cx + S * 0.084, fy + S * 0.07, cx + S * 0.04, fy + S * 0.125, cx, fy + S * 0.128);
    g.bezierCurveTo(cx - S * 0.04, fy + S * 0.125, cx - S * 0.084, fy + S * 0.07, cx - S * 0.086, fy - S * 0.02);
    g.closePath();
  };
  face();
  g.fillStyle = '#e6cbb0';
  g.fill();
  g.save();
  face();
  g.clip();
  const fs = g.createLinearGradient(cx - t * S * 0.09, 0, cx + t * S * 0.09, 0);
  fs.addColorStop(0, 'rgba(255,244,228,0.5)');
  fs.addColorStop(0.5, 'rgba(255,244,228,0)');
  fs.addColorStop(0.72, 'rgba(150,100,76,0.12)');
  fs.addColorStop(1, 'rgba(110,70,52,0.5)');
  g.fillStyle = fs;
  g.fillRect(cx - S * 0.1, fy - S * 0.14, S * 0.2, S * 0.28);
  const jaw = g.createLinearGradient(0, fy + S * 0.06, 0, fy + S * 0.13);
  jaw.addColorStop(0, 'rgba(130,84,62,0)');
  jaw.addColorStop(1, 'rgba(130,84,62,0.3)');
  g.fillStyle = jaw;
  g.fillRect(cx - S * 0.1, fy, S * 0.2, S * 0.14);
  const ex = cx + t * S * 0.012;
  for (const sx of [-1, 1]) {
    const bl = g.createRadialGradient(ex + sx * S * 0.045, fy + S * 0.045, 0, ex + sx * S * 0.045, fy + S * 0.045, S * 0.04);
    bl.addColorStop(0, 'rgba(206,120,108,0.22)');
    bl.addColorStop(1, 'rgba(206,120,108,0)');
    g.fillStyle = bl;
    g.fillRect(cx - S * 0.1, fy - S * 0.02, S * 0.2, S * 0.12);
  }
  g.restore();
  // 五官（西法：先铺明暗，再勾线）：眼窝、鼻梁的亮棱、鼻底和唇下的暗
  g.save();
  face();
  g.clip();
  for (const sx of [-1, 1]) {
    const so = g.createRadialGradient(ex + sx * S * 0.036, fy - S * 0.004, 0, ex + sx * S * 0.036, fy - S * 0.004, S * 0.03);
    so.addColorStop(0, 'rgba(120,78,60,0.13)');
    so.addColorStop(1, 'rgba(120,78,60,0)');
    g.fillStyle = so;
    g.fillRect(cx - S * 0.1, fy - S * 0.05, S * 0.2, S * 0.1);
  }
  g.filter = `blur(${S * 0.004}px)`;
  g.strokeStyle = 'rgba(255,248,236,0.6)';
  g.lineWidth = S * 0.008;
  g.beginPath();
  g.moveTo(ex - t * S * 0.004, fy - S * 0.01);
  g.lineTo(ex - t * S * 0.003, fy + S * 0.042);
  g.stroke();
  g.strokeStyle = 'rgba(110,68,52,0.38)';
  g.lineWidth = S * 0.009;
  g.beginPath();
  g.moveTo(ex + t * S * 0.012, fy - S * 0.012);
  g.quadraticCurveTo(ex + t * S * 0.02, fy + S * 0.03, ex + t * S * 0.016, fy + S * 0.05);
  g.stroke();
  g.fillStyle = 'rgba(110,68,52,0.5)';
  ell(g, ex + t * S * 0.004, fy + S * 0.06, S * 0.02, S * 0.006);
  ell(g, ex, fy + S * 0.1, S * 0.018, S * 0.006);
  g.fillStyle = 'rgba(255,248,236,0.4)';
  ell(g, ex - t * S * 0.045, fy + S * 0.025, S * 0.022, S * 0.014);
  ell(g, ex - t * S * 0.01, fy - S * 0.07, S * 0.04, S * 0.02);
  ell(g, ex - t * S * 0.006, fy + S * 0.112, S * 0.014, S * 0.008);
  g.filter = 'none';
  g.restore();
  for (const sx of [-1, 1]) {
    const k = sx === t ? 0.8 : 1; // 远的那只眼睛窄一点
    const exx = ex + sx * S * 0.036 * (sx === t ? 0.9 : 1);
    g.fillStyle = '#e9e0d2';
    ell(g, exx, fy, S * 0.0135 * k, S * 0.0052);
    g.fillStyle = '#3a271c';
    ell(g, exx + t * S * 0.002, fy, S * 0.0052, S * 0.0052);
    g.fillStyle = '#120c0a';
    ell(g, exx + t * S * 0.002, fy, S * 0.003, S * 0.003);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    ell(g, exx + t * S * 0.002 - S * 0.0025, fy - S * 0.0025, S * 0.0014, S * 0.0014);
    g.strokeStyle = 'rgba(36,24,18,0.85)';
    g.lineWidth = S * 0.003;
    g.beginPath();
    g.moveTo(exx - S * 0.018 * k, fy + S * 0.002);
    g.quadraticCurveTo(exx, fy - S * 0.012, exx + S * 0.018 * k, fy + S * 0.002);
    g.stroke();
    g.strokeStyle = 'rgba(120,80,64,0.5)';
    g.lineWidth = S * 0.002;
    g.beginPath();
    g.moveTo(exx - S * 0.015 * k, fy + S * 0.004);
    g.quadraticCurveTo(exx, fy + S * 0.011, exx + S * 0.015 * k, fy + S * 0.004);
    g.stroke();
    g.strokeStyle = 'rgba(40,28,22,0.6)';
    g.lineWidth = S * 0.0035;
    g.beginPath();
    g.moveTo(exx - S * 0.022 * k, fy - S * 0.026);
    g.quadraticCurveTo(exx, fy - S * 0.037, exx + S * 0.024 * k, fy - S * 0.024);
    g.stroke();
  }
  g.fillStyle = 'rgba(100,60,46,0.55)';
  ell(g, ex + t * S * 0.008, fy + S * 0.054, S * 0.0045, S * 0.003);
  ell(g, ex - t * S * 0.009, fy + S * 0.055, S * 0.0035, S * 0.0025);
  g.fillStyle = '#a45a50';
  ell(g, ex, fy + S * 0.082, S * 0.013, S * 0.0038);
  g.fillStyle = '#c08478';
  ell(g, ex - t * S * 0.002, fy + S * 0.088, S * 0.01, S * 0.0035);
  g.strokeStyle = 'rgba(90,40,34,0.7)';
  g.lineWidth = S * 0.0018;
  g.beginPath();
  g.moveTo(ex - S * 0.016, fy + S * 0.085);
  g.quadraticCurveTo(ex, fy + S * 0.088, ex + S * 0.016, fy + S * 0.085);
  g.stroke();  // 头发 / 帽子
  g.fillStyle = '#1a1512';
  if (P.man) {
    // 暖帽：一圈翻起的帽檐，红缨，顶珠
    g.beginPath();
    g.ellipse(cx, fy - S * 0.085, S * 0.1, S * 0.06, 0, Math.PI, 0);
    g.fill();
    g.fillStyle = '#2a211c';
    g.beginPath();
    g.ellipse(cx, fy - S * 0.075, S * 0.115, S * 0.03, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#8c2c28';
    g.beginPath();
    g.ellipse(cx, fy - S * 0.115, S * 0.075, S * 0.038, 0, Math.PI, 0);
    g.fill();
    g.strokeStyle = 'rgba(60,14,12,0.5)';
    g.lineWidth = S * 0.003;
    for (let k = -5; k <= 5; k++) {
      g.beginPath();
      g.moveTo(cx, fy - S * 0.152);
      g.lineTo(cx + k * S * 0.014, fy - S * 0.115);
      g.stroke();
    }
    g.fillStyle = '#c8a850';
    ell(g, cx, fy - S * 0.158, S * 0.011, S * 0.011);
  } else {
    // 包头、脑后低低的两把头，鬓边两朵花
    g.beginPath();
    g.moveTo(cx - S * 0.09, fy - S * 0.015);
    g.bezierCurveTo(cx - S * 0.1, fy - S * 0.15, cx + S * 0.1, fy - S * 0.15, cx + S * 0.09, fy - S * 0.015);
    g.bezierCurveTo(cx + S * 0.07, fy - S * 0.085, cx - S * 0.07, fy - S * 0.085, cx - S * 0.09, fy - S * 0.015);
    g.fill();
    ell(g, cx, fy - S * 0.128, S * 0.082, S * 0.02); // 低平的小两把头
    g.fillStyle = 'rgba(255,255,255,0.1)';
    ell(g, cx - t * S * 0.03, fy - S * 0.105, S * 0.03, S * 0.01, -t * 0.3);
    flower(g, cx - t * S * 0.085, fy - S * 0.1, S * 0.02, ['#c88088', '#d8d0bc', '#8ca0c0', '#d0b060'][v], '#d8c070', 6);
    flower(g, cx - t * S * 0.05, fy - S * 0.135, S * 0.014, ['#d8d0bc', '#c88088', '#d0b060', '#8ca0c0'][v], '#d8c070', 5);
    g.strokeStyle = '#b89848';
    g.lineWidth = S * 0.003;
    g.beginPath();
    g.moveTo(cx - t * S * 0.088, fy + S * 0.045);
    g.lineTo(cx - t * S * 0.088, fy + S * 0.09);
    g.stroke();
  }
  g.restore();
  // 手：近的那只手抬在胸前，拿一样东西（扇、书、花）
  const hx = S * (0.5 - t * 0.14);
  const hy = S * 0.82;
  g.strokeStyle = P.lite;
  g.lineCap = 'round';
  g.lineWidth = S * 0.12;
  g.beginPath();
  g.moveTo(hx - t * S * 0.2, S * 1.0);
  g.lineTo(hx - t * S * 0.05, hy + S * 0.05);
  g.stroke();
  g.strokeStyle = P.trim;
  g.lineWidth = S * 0.02;
  g.beginPath();
  g.moveTo(hx - t * S * 0.085, hy);
  g.lineTo(hx - t * S * 0.015, hy + S * 0.1);
  g.stroke();
  if (v === 0) {
    g.fillStyle = '#ddd6c2';
    g.beginPath();
    g.moveTo(hx, hy);
    g.arc(hx, hy, S * 0.15, -2.2, -0.95);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(110,96,64,0.7)';
    g.lineWidth = S * 0.0025;
    for (let k = 0; k <= 8; k++) {
      g.beginPath();
      g.moveTo(hx, hy);
      g.lineTo(hx + Math.cos(-2.2 + k * 0.156) * S * 0.15, hy + Math.sin(-2.2 + k * 0.156) * S * 0.15);
      g.stroke();
    }
  } else if (v === 1) {
    g.save();
    g.translate(hx, hy);
    g.rotate(-0.25);
    g.fillStyle = '#d8d0b8';
    g.fillRect(-S * 0.03, -S * 0.15, S * 0.12, S * 0.16);
    g.fillStyle = '#34507a';
    g.fillRect(-S * 0.03, -S * 0.15, S * 0.018, S * 0.16);
    g.strokeStyle = 'rgba(60,50,36,0.5)';
    g.lineWidth = S * 0.002;
    for (let k = 0; k < 4; k++) g.strokeRect(S * (0.005 + k * 0.02), -S * 0.135, 0.1, S * 0.13);
    g.restore();
  } else {
    g.strokeStyle = '#46643e';
    g.lineWidth = S * 0.005;
    g.beginPath();
    g.moveTo(hx, hy);
    g.quadraticCurveTo(hx + t * S * 0.04, hy - S * 0.1, hx + t * S * 0.01, hy - S * 0.19);
    g.stroke();
    g.fillStyle = '#56784c';
    ell(g, hx + t * S * 0.04, hy - S * 0.09, S * 0.026, S * 0.01, -0.7 * t);
    ell(g, hx - t * S * 0.01, hy - S * 0.13, S * 0.024, S * 0.009, 0.8 * t);
    flower(g, hx + t * S * 0.01, hy - S * 0.19, S * 0.036, v === 2 ? '#e0d8c4' : '#cc8088', '#d8b858', 8);
    flower(g, hx + t * S * 0.01, hy - S * 0.19, S * 0.02, v === 2 ? '#efe8d8' : '#dc9ca0', '#d8b858', 6);
  }
  // 手指
  g.fillStyle = '#e2c6aa';
  ell(g, hx, hy, S * 0.036, S * 0.026, 0.5 * t);
  for (let k = 0; k < 4; k++) ell(g, hx + t * S * (0.012 + k * 0.004), hy - S * 0.018 + k * S * 0.011, S * 0.022, S * 0.0058, -0.15 * t);
  g.fillStyle = 'rgba(120,76,58,0.35)';
  ell(g, hx + t * S * 0.006, hy + S * 0.016, S * 0.03, S * 0.01, 0.5 * t);
  g.fillStyle = 'rgba(255,246,232,0.45)';
  ell(g, hx - t * S * 0.01, hy - S * 0.012, S * 0.016, S * 0.007, 0.5 * t);
  g.strokeStyle = 'rgba(140,96,76,0.6)';
  g.lineWidth = S * 0.002;
  for (let k = 0; k < 3; k++) {
    g.beginPath();
    g.moveTo(hx - t * S * 0.008, hy - S * 0.012 + k * S * 0.011);
    g.lineTo(hx + t * S * 0.034, hy - S * 0.013 + k * S * 0.011);
    g.stroke();
  }
  // 描金的窄边
  g.strokeStyle = 'rgba(90,66,30,0.7)';
  g.lineWidth = S * 0.01;
  g.strokeRect(S * 0.025, S * 0.025, S * 0.95, S * 0.95);
}
/** 风琴箱正面的镂空镀金花板，后头隐约一排平口的锡管 */
function organGrille(g, S) {
  g.fillStyle = '#120d09';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 17; i++) {
    const x = S * (0.06 + i * 0.055);
    const k = i % 6;
    const top = S * (0.5 - 0.3 * (1 - Math.abs(k - 2.5) / 3.2));
    const pg = g.createLinearGradient(x - S * 0.02, 0, x + S * 0.02, 0);
    pg.addColorStop(0, '#5c5c58');
    pg.addColorStop(0.4, '#b8b8b0');
    pg.addColorStop(1, '#3c3c3a');
    g.fillStyle = pg;
    g.fillRect(x - S * 0.02, top, S * 0.04, S - top);
    g.fillStyle = '#0c0a08';
    g.fillRect(x - S * 0.012, S * 0.82, S * 0.024, S * 0.02);
  }
  g.fillStyle = 'rgba(8,6,4,0.45)';
  g.fillRect(0, 0, S, S);
  // 花板：斜格的卷草，交点上一朵小花
  const gold = (w, c) => {
    g.strokeStyle = c;
    g.lineWidth = S * w;
  };
  for (const [w, c, o] of [[0.016, '#5c420c', S * 0.004], [0.012, '#d4a840', 0], [0.004, '#f4dc90', -S * 0.003]]) {
    gold(w, c);
    for (let i = -6; i <= 12; i++) {
      for (const dir of [1, -1]) {
        g.beginPath();
        for (let t = 0; t <= 1.001; t += 0.02) {
          const x = (i / 6) * S + t * S * dir * 1 + (dir < 0 ? S : 0) * 0;
          const y = t * S;
          const xx = (dir > 0 ? (i / 6) * S + t * S : (i / 6) * S + S - t * S) + Math.sin(t * Math.PI * 12) * S * 0.012 + o;
          if (t === 0) g.moveTo(xx, y + o);
          else g.lineTo(xx, y + o);
        }
        g.stroke();
      }
    }
  }
  for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) flower(g, (i / 6) * S + ((j % 2) * S) / 12, (j / 6) * S, S * 0.022, '#d4a840', '#f4dc90', 6);
  gold(0.03, '#d4a840');
  g.strokeRect(S * 0.015, S * 0.015, S * 0.97, S * 0.97);
  gold(0.006, '#f4dc90');
  g.strokeRect(S * 0.012, S * 0.012, S * 0.97, S * 0.97);
}
function finish(cv, { repeat = false } = {}) {
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

function canvas(S) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  return [cv, cv.getContext('2d')];
}

export function makeInteriorArt(T = 512) {
  const [cv, g] = canvas(T * ART_GRID);
  const at = (i, fn) => {
    g.save();
    g.translate((i % ART_GRID) * T, Math.floor(i / ART_GRID) * T);
    g.beginPath();
    g.rect(0, 0, T, T);
    g.clip();
    fn();
    g.restore();
  };
  const P = {
    a: { border: '#6e2a2a', sky: ['#a9c4d6', '#ecdfc0'], hill: ['#8fa7b0', '#7f9a84'], ground: ['#8a9a62', '#5f7440'], leaf: ['#2f4a34', '#4b6b3c', '#7f9550'], flower: ['#d98a7a', '#e8d9a0', '#b9c7e0'], roof: '#8f6a5a' },
    b: { border: '#2c3f63', sky: ['#c9d3d0', '#f0dcb4'], hill: ['#9aa7a0', '#86956e'], ground: ['#94975a', '#6a6f3c'], leaf: ['#34503e', '#587548', '#93a45c'], flower: ['#e0a070', '#f0e2b0', '#d07068'], roof: '#5f7a8c' },
    c: { border: '#5a4a24', sky: ['#b4c8cf', '#eadcbc'], hill: ['#7f98a6', '#6f8c78'], ground: ['#7f9460', '#56703f'], leaf: ['#274436', '#44684a', '#789a5e'], flower: ['#c97a8a', '#e6d090', '#a8c0d8'], roof: '#9a5a4a' },
    d: { border: '#4c2c4a', sky: ['#bfd0dc', '#f2e2c4'], hill: ['#93a4b4', '#8a9c80'], ground: ['#8c9c66', '#637642'], leaf: ['#30493a', '#507046', '#88a058'], flower: ['#dca0b0', '#ecdca0', '#9fb6d6'], roof: '#70608a' },
  };
  const BP = [
    { sky: ['#a8c6e0', '#f3e6cf'], hill: '#b9c9d2', ground: ['#c9cf9c', '#a9b47c'], leaf: ['#5f8458', '#86a66a', '#b4c486'], tent: ['#d49a9c', '#f0e4cc'], tentDark: '#9c5c64', robe: ['#e0a0a4', '#86a6c8', '#e8d090', '#c0a4cc', '#ece8dc'], dark: ['#a86068', '#4c6a90', '#a88c48', '#806490', '#a8a090'], flower: ['#e58a94', '#f4f0e6', '#9ab6dc'] },
    { sky: ['#b4cfe4', '#f6ead4'], hill: '#c2cfd0', ground: ['#d2cc9a', '#b2ae78'], leaf: ['#64885c', '#8caa6c', '#bcc888'], tent: ['#8ca8c8', '#eee6d2'], tentDark: '#4c6c90', robe: ['#e8cc84', '#d8949a', '#8cae9e', '#ece8de', '#b49cc4'], dark: ['#a48844', '#9c5c64', '#507464', '#a8a090', '#74608c'], flower: ['#f0c070', '#f4f0e6', '#e0909c'] },
    { sky: ['#a0c0dc', '#f0e2c8'], hill: '#b2c4cc', ground: ['#c4cc98', '#a2b078'], leaf: ['#587e56', '#80a068', '#aec084'], tent: ['#dcbc74', '#f0e6cc'], tentDark: '#a08440', robe: ['#88a8cc', '#e0a0a4', '#ece8dc', '#e0c880', '#9cbca4'], dark: ['#4c6c94', '#a0646a', '#a8a090', '#a08840', '#5c8068'], flower: ['#e890a0', '#f0e8a0', '#a4bce0'] },
    { sky: ['#b0cade', '#f4e8d2'], hill: '#bccacc', ground: ['#ccca96', '#aeb07a'], leaf: ['#608458', '#88a468', '#b6c486'], tent: ['#bc9cbc', '#efe6d4'], tentDark: '#7c5c84', robe: ['#ece8dc', '#dc989e', '#84a4c4', '#e4cc84', '#cca0ae'], dark: ['#a8a090', '#9c5c66', '#486890', '#a48c48', '#90606c'], flower: ['#d898c0', '#f4f0e6', '#f0c878'] },
  ];
  at(ART_TILES.tapA, () => boucher(g, T, 11, BP[0]));
  at(ART_TILES.tapB, () => boucher(g, T, 24, BP[1]));
  at(ART_TILES.tapC, () => boucher(g, T, 37, BP[2]));
  at(ART_TILES.tapD, () => boucher(g, T, 52, BP[3]));
  at(ART_TILES.tjWall, () => tongjingWall(g, T));
  at(ART_TILES.tjCeil, () => tongjingCeil(g, T));
  at(ART_TILES.euroVase, () => euroVase(g, T));
  at(ART_TILES.brocade, () => brocade(g, T));
  at(ART_TILES.figSilk, () => figureSilk(g, T));
  for (let k = 0; k < 3; k++) at(ART_TILES.relA + k, () => reliefPanel(g, T, k));
  at(ART_TILES.dial, () => clockDial(g, T));
  for (let k = 0; k < 4; k++) at(ART_TILES.portA + k, () => portrait(g, T, k));
  at(ART_TILES.grille, () => organGrille(g, T));
  at(ART_TILES.figSilkB, () => figureSilk(g, T, 61, '#7c94b4', '#3c5070', 1, -1));
  at(ART_TILES.figSilkC, () => figureSilk(g, T, 67, '#c8b47c', '#806c38', 0, -1));
  at(ART_TILES.figSilkD, () => figureSilk(g, T, 71, '#8ca890', '#48644c', 2, 1));
  for (let k = 0; k < 4; k++) {
    painterly(g, ((ART_TILES.portA + k) % ART_GRID) * T, Math.floor((ART_TILES.portA + k) / ART_GRID) * T, T, 120 + k, { amp: 0.05, blur: 0.6 });
    age(g, ((ART_TILES.portA + k) % ART_GRID) * T, Math.floor((ART_TILES.portA + k) / ART_GRID) * T, T, { blur: 0, fade: 0.06, grain: 5, weave: 0.04, seed: 130 + k });
  }
  for (const i of [ART_TILES.figSilkB, ART_TILES.figSilkC, ART_TILES.figSilkD]) age(g, (i % ART_GRID) * T, Math.floor(i / ART_GRID) * T, T, { blur: 0, fade: 0.1, grain: 5, weave: 0.03, seed: 31 + i });
  at(ART_TILES.oil, () => oilLandscape(g, T));  at(ART_TILES.carpetRed, () => carpet(g, T, { border: '#2a2f55', field: '#8e2f2a', line: '#d8bd7a', motif: '#e3d3a4', leaf: '#3f6a52', corner: '#33507c', medal: '#33507c' }));
  at(ART_TILES.carpetBlue, () => carpet(g, T, { border: '#6e2c28', field: '#2f4674', line: '#d8c48a', motif: '#e9dcb4', leaf: '#8fae8a', corner: '#8e3a32', medal: '#8e3a32' }));
  at(ART_TILES.carpetGreen, () => carpet(g, T, { border: '#7a2f2a', field: '#2f5c4c', line: '#dcc890', motif: '#efe2bc', leaf: '#c08a4a', corner: '#243f5c', medal: '#243f5c' }));
  at(ART_TILES.screen, () => screenPanel(g, T, 0));
  at(ART_TILES.screenB, () => screenPanel(g, T, 1));
  at(ART_TILES.coffer, () => cofferPanel(g, T));
  at(ART_TILES.window, () => windowView(g, T));
  at(ART_TILES.vase, () => vaseSkin(g, T));
  at(ART_TILES.rose, () => ceilingRose(g, T));
  at(ART_TILES.sunwin, () => sunWindow(g, T));
  at(ART_TILES.sky, () => skyPanel(g, T));
  at(ART_TILES.shadeBlob, () => shadeBlob(g, T));
  at(ART_TILES.shadeGrad, () => shadeGrad(g, T));
  at(ART_TILES.pool, () => lightPool(g, T));
  // 做旧：挂毯（羊毛织的，褪色、有经纬）、地毯、屏风、天顶画
  const cell = (i) => [(i % ART_GRID) * T, Math.floor(i / ART_GRID) * T];
  for (const i of [ART_TILES.tapA, ART_TILES.tapB, ART_TILES.tapC, ART_TILES.tapD]) age(g, ...cell(i), T, { blur: 0, fade: 0.2, grain: 8, weave: 0.16, tone: [214, 204, 184], seed: 3 + i }); // 1783 年时才织成二十来年：不做旧，只留织物的经纬和颗粒
  for (const i of [ART_TILES.carpetRed, ART_TILES.carpetBlue, ART_TILES.carpetGreen]) age(g, ...cell(i), T, { blur: 0.8, fade: 0.1, grain: 10, weave: 0.06, tone: [96, 84, 70], seed: 9 + i });
  for (const i of [ART_TILES.screen, ART_TILES.screenB]) age(g, ...cell(i), T, { blur: 0, fade: 0.08, grain: 5, weave: 0.03, tone: [150, 128, 84], seed: 21 + i });
  for (const i of [ART_TILES.tapA, ART_TILES.tapB, ART_TILES.tapC, ART_TILES.tapD]) painterly(g, ...cell(i), T, 60 + i, { amp: 0.06, blur: 0 });
  painterly(g, ...cell(ART_TILES.tjWall), T, 71, { amp: 0.05, blur: 0 });
  painterly(g, ...cell(ART_TILES.tjCeil), T, 72, { amp: 0.04, blur: 0 });
  painterly(g, ...cell(ART_TILES.oil), T, 73, { amp: 0.12, blur: 1.8 });
  painterly(g, ...cell(ART_TILES.figSilk), T, 74, { amp: 0.07, blur: 1.2 });
  painterly(g, ...cell(ART_TILES.euroVase), T, 75, { amp: 0.05, blur: 0.8 });
  age(g, ...cell(ART_TILES.tjWall), T, { blur: 0, fade: 0.08, grain: 4, weave: 0, seed: 27 });
  age(g, ...cell(ART_TILES.tjCeil), T, { blur: 0, fade: 0.04, grain: 4, weave: 0, seed: 29 });
  age(g, ...cell(ART_TILES.figSilk), T, { blur: 0.8, fade: 0.1, grain: 5, weave: 0.03, seed: 31 });
  age(g, ...cell(ART_TILES.oil), T, { blur: 1.2, fade: 0.0, grain: 5, weave: 0, seed: 33 });
  age(g, ...cell(ART_TILES.brocade), T, { blur: 0.6, fade: 0.0, grain: 6, weave: 0.05, seed: 35 });
  age(g, ...cell(ART_TILES.sky), T, { blur: 0, fade: 0.2, grain: 6, weave: 0, seed: 23 });
  age(g, ...cell(ART_TILES.vase), T, { blur: 0.7, fade: 0.1, grain: 3, weave: 0, tone: [200, 200, 196], seed: 25 });
  return finish(cv);
}

/** 墙上的织锦：浅地子上一格一朵缠枝花，上下左右接得上 */
export function makeDamask(S = 256) {
  const [cv, g] = canvas(S);
  g.fillStyle = '#e9e6de';
  g.fillRect(0, 0, S, S);
  const motif = (x, y) => {
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(120,112,96,0.3)';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ell(g, Math.cos(a) * S * 0.07, Math.sin(a) * S * 0.07, S * 0.06, S * 0.026, a);
    }
    g.fillStyle = 'rgba(255,255,255,0.5)';
    ell(g, 0, 0, S * 0.035, S * 0.035);
    g.strokeStyle = 'rgba(120,112,96,0.3)';
    g.lineWidth = S / 90;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, s * S * 0.13);
      g.quadraticCurveTo(s * S * 0.2, s * S * 0.2, s * S * 0.24, s * S * 0.36);
      g.stroke();
      g.beginPath();
      g.moveTo(0, s * S * 0.13);
      g.quadraticCurveTo(-s * S * 0.2, s * S * 0.2, -s * S * 0.24, s * S * 0.36);
      g.stroke();
      g.fillStyle = 'rgba(120,112,96,0.24)';
      ell(g, s * S * 0.17, s * S * 0.2, S * 0.05, S * 0.02, s * 0.9);
      ell(g, -s * S * 0.17, s * S * 0.2, S * 0.05, S * 0.02, -s * 0.9);
    }
    g.restore();
  };
  motif(S * 0.5, S * 0.5);
  for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) motif(S * cx, S * cy);
  // 缎地暗花：花和地是一个颜色，只差一点深浅（压掉大半对比）；一块墙面贴片里排三乘三个花头，花型才是二三十厘米一朵
  g.fillStyle = 'rgba(233,230,222,0.5)';
  g.fillRect(0, 0, S, S);
  const [cv2, g2] = canvas(S * 2);
  const n = 3;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g2.drawImage(cv, (i * S * 2) / n, (j * S * 2) / n, (S * 2) / n, (S * 2) / n);
  g2.fillStyle = 'rgba(60,50,40,0.05)';
  for (let x = 0; x < S * 2; x += 2) g2.fillRect(x, 0, 1, S * 2);
  return finish(cv2, { repeat: true });
}

/** 拼花木地板的一块：四边一圈框，里面斜着编的方格 */
export function makeParquet(S = 512) {
  const [cv, g] = canvas(S);
  const R = rng(3);
  const wood = () => {
    const v = 0.82 + R() * 0.3;
    return `rgb(${Math.round(150 * v)},${Math.round(104 * v)},${Math.round(62 * v)})`;
  };
  g.fillStyle = '#7a5230';
  g.fillRect(0, 0, S, S);
  g.save();
  g.translate(S / 2, S / 2);
  g.rotate(Math.PI / 4);
  const c = S / 5.657; // 斜放以后正好四格对角
  for (let i = -5; i < 5; i++) {
    for (let j = -5; j < 5; j++) {
      const horiz = (i + j) % 2 === 0;
      for (let k = 0; k < 3; k++) {
        g.fillStyle = wood();
        if (horiz) g.fillRect(i * c + 1, j * c + (k * c) / 3 + 1, c - 2, c / 3 - 1.5);
        else g.fillRect(i * c + (k * c) / 3 + 1, j * c + 1, c / 3 - 1.5, c - 2);
      }
    }
  }
  g.restore();
  const b = S * 0.07;
  for (const [x, y, w, h] of [[0, 0, S, b], [0, S - b, S, b], [0, 0, b, S], [S - b, 0, b, S]]) {
    g.fillStyle = wood();
    g.fillRect(x, y, w, h);
  }
  g.strokeStyle = 'rgba(50,30,14,0.7)';
  g.lineWidth = 2;
  g.strokeRect(1, 1, S - 2, S - 2);
  g.strokeRect(b, b, S - 2 * b, S - 2 * b);
  // 木纹
  g.strokeStyle = 'rgba(60,36,18,0.1)';
  g.lineWidth = 1;
  for (let i = 0; i < 260; i++) {
    const x = R() * S;
    const y = R() * S;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (R() - 0.5) * 40, y + (R() - 0.5) * 40);
    g.stroke();
  }
  return finish(cv, { repeat: true });
}

/** 石地面：一格里四块，黑白相间，带一点石纹 */
export function makeChecker(S = 256) {
  const [cv, g] = canvas(S);
  const R = rng(9);
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      g.fillStyle = (i + j) % 2 ? '#5d605f' : '#e4dfd2';
      g.fillRect((i * S) / 2, (j * S) / 2, S / 2, S / 2);
    }
  }
  g.lineWidth = 1;
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = `rgba(${R() > 0.5 ? '255,255,255' : '40,40,40'},0.12)`;
    const x = R() * S;
    const y = R() * S;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + (R() - 0.5) * 80, y + (R() - 0.5) * 80, x + (R() - 0.5) * 120, y + (R() - 0.5) * 120);
    g.stroke();
  }
  g.strokeStyle = 'rgba(30,30,30,0.5)';
  g.lineWidth = 1.5;
  for (const t of [0, S / 2, S]) {
    g.beginPath();
    g.moveTo(t, 0);
    g.lineTo(t, S);
    g.moveTo(0, t);
    g.lineTo(S, t);
    g.stroke();
  }
  return finish(cv, { repeat: true });
}
