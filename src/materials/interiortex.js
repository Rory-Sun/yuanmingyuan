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
export const ART_TILES = { tjWallB: 0, tjWallC: 1, tjWallD: 2, tapD: 3, star: 4, earth: 5, savon: 6, screen: 7, window: 8, vase: 9, rose: 10, niche: 11, sunwin: 11, sky: 12, shadeBlob: 13, shadeGrad: 14, pool: 15, tjWall: 16, tjCeil: 17, euroVase: 18, brocade: 19, figSilk: 20, oil: 21, figSilkB: 22, figSilkC: 23, figSilkD: 24, relA: 25, relB: 26, relC: 27, dial: 28, portA: 29, portB: 30, portC: 31, portD: 32, grille: 33, coffer: 34, screenB: 35 };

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
    // 苔点：脊上、坡上一簇簇横的小墨点；近的山再点几丛小树（一根干、三四团点叶）
    for (let k = 0; k < 90 * ink * 2; k++) {
      const x = R() * S;
      const y = ridge(x) + R() ** 2 * S * 0.07;
      g.fillStyle = `rgba(24,44,34,${0.35 + ink * 0.6})`;
      for (let m = 0; m < 3; m++) ell(g, x + (m - 1) * S * 0.005, y + (R() - 0.5) * S * 0.003, S * 0.0035, S * 0.0018);
    }
    if (ink > 0.25) for (let k = 0; k < 14; k++) {
      const x = R() * S;
      const y = ridge(x) + S * (0.03 + R() * 0.08);
      const h = S * (0.018 + ink * 0.03) * (0.7 + R() * 0.6);
      g.strokeStyle = 'rgba(50,38,28,0.8)';
      g.lineWidth = S * 0.0022;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + S * 0.002, y - h);
      g.stroke();
      for (let m = 0; m < 4; m++) {
        g.fillStyle = [`rgba(28,70,50,0.9)`, `rgba(52,104,66,0.9)`, `rgba(96,140,84,0.85)`][m % 3];
        ell(g, x + (R() - 0.5) * h * 0.7, y - h * (0.6 + R() * 0.6), h * 0.36, h * 0.2);
      }
    }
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
  range(S * 0.5, [[mx + side * 0.42, 0.2, 0.3], [mx + side * 0.16, 0.14, 0.24], [mx - side * 0.2, 0.1, 0.3]], [96, 132, 150], 0.6, 0.12);
  mist(S * 0.5, 0.5);
  range(S * 0.68, [[mx, 0.44, 0.26], [mx + side * 0.2, 0.3, 0.2], [mx - side * 0.22, 0.2, 0.2], [mx + side * 0.5, 0.16, 0.22]], [34, 90, 126], 0.95, 0.3);
  mist(S * 0.69, 0.6);
  range(S * 0.88, [[mx - side * 0.12, 0.2, 0.24], [mx + side * 0.36, 0.15, 0.26], [mx + side * 0.62, 0.1, 0.2]], [36, 108, 74], 1.0, 0.45);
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
  // 青花大瓶的一圈皮（上边是瓶口）：口沿回纹、颈上蕉叶、肩上如意云头、腹部满铺缠枝莲、足上莲瓣，各段之间两道弦线。蓝分浓淡两档
  g.fillStyle = '#eef0ec';
  g.fillRect(0, 0, S, S);
  const DEEP = '#1c3f8a';
  const PALE = '#5f83c4';
  const band = (y) => {
    g.fillStyle = DEEP;
    g.fillRect(0, S * y, S, S * 0.006);
    g.fillRect(0, S * (y + 0.012), S, S * 0.004);
  };
  // 口沿：一圈回纹
  g.strokeStyle = DEEP;
  g.lineWidth = S * 0.005;
  for (let i = 0; i < 24; i++) {
    const x = (i / 24) * S;
    const w = S / 24;
    g.beginPath();
    g.moveTo(x + w * 0.1, S * 0.05);
    g.lineTo(x + w * 0.1, S * 0.015);
    g.lineTo(x + w * 0.85, S * 0.015);
    g.lineTo(x + w * 0.85, S * 0.04);
    g.lineTo(x + w * 0.4, S * 0.04);
    g.lineTo(x + w * 0.4, S * 0.028);
    g.stroke();
  }
  band(0.058);
  // 颈：一圈朝上的蕉叶，叶心一道中脉、两边斜脉
  for (let i = 0; i < 10; i++) {
    const x = ((i + 0.5) / 10) * S;
    const w = S / 10;
    for (const [k, col] of [[1, PALE], [0.72, '#eef0ec']]) {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x - w * 0.46 * k, S * 0.215);
      g.quadraticCurveTo(x - w * 0.4 * k, S * 0.13, x, S * (0.085 + (1 - k) * 0.06));
      g.quadraticCurveTo(x + w * 0.4 * k, S * 0.13, x + w * 0.46 * k, S * 0.215);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = DEEP;
    g.lineWidth = S * 0.004;
    g.beginPath();
    g.moveTo(x, S * 0.215);
    g.lineTo(x, S * 0.12);
    for (let k = 0; k < 4; k++) for (const sx of [-1, 1]) {
      g.moveTo(x, S * (0.2 - k * 0.02));
      g.lineTo(x + sx * w * (0.24 - k * 0.04), S * (0.185 - k * 0.02));
    }
    g.stroke();
  }
  band(0.222);
  // 肩：如意云头，一正一反
  for (let i = 0; i < 12; i++) {
    const x = ((i + 0.5) / 12) * S;
    const r = S / 12 / 2;
    g.fillStyle = DEEP;
    g.beginPath();
    g.moveTo(x - r * 0.95, S * 0.245);
    g.bezierCurveTo(x - r * 1.1, S * 0.29, x - r * 0.3, S * 0.275, x, S * 0.31);
    g.bezierCurveTo(x + r * 0.3, S * 0.275, x + r * 1.1, S * 0.29, x + r * 0.95, S * 0.245);
    g.closePath();
    g.fill();
    g.fillStyle = '#eef0ec';
    ell(g, x, S * 0.266, r * 0.42, S * 0.012);
    g.fillStyle = PALE;
    ell(g, x, S * 0.266, r * 0.2, S * 0.006);
  }
  band(0.318);
  // 腹：缠枝莲。一根波浪形的主藤绕一圈，上下两排莲花错开，藤上到处分出卷须和小叶，铺满
  const y0 = S * 0.34;
  const y1 = S * 0.81;
  const ym = (y0 + y1) / 2;
  const amp = (y1 - y0) * 0.22;
  const N = 6;
  const vine = (x) => ym + Math.sin((x / S) * Math.PI * 2 * N) * amp;
  g.strokeStyle = DEEP;
  g.lineWidth = S * 0.007;
  g.beginPath();
  for (let x = 0; x <= S; x += 2) (x ? g.lineTo(x, vine(x)) : g.moveTo(x, vine(x)));
  g.stroke();
  const lotus = (x, y, r) => {
    for (const ox of [-S, 0, S]) {
      for (let k = 0; k < 9; k++) {
        const a = -Math.PI / 2 + (k - 4) * 0.36;
        g.fillStyle = k % 2 ? PALE : DEEP;
        g.beginPath();
        g.moveTo(x + ox, y);
        g.quadraticCurveTo(x + ox + Math.cos(a - 0.3) * r * 0.75, y + Math.sin(a - 0.3) * r * 0.75, x + ox + Math.cos(a) * r, y + Math.sin(a) * r);
        g.quadraticCurveTo(x + ox + Math.cos(a + 0.3) * r * 0.75, y + Math.sin(a + 0.3) * r * 0.75, x + ox, y);
        g.fill();
      }
      for (let k = 0; k < 5; k++) {
        const a = Math.PI / 2 + (k - 2) * 0.5;
        g.fillStyle = k % 2 ? DEEP : PALE;
        ell(g, x + ox + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.3, r * 0.13, a);
      }
      g.fillStyle = '#eef0ec';
      ell(g, x + ox, y, r * 0.2, r * 0.2);
      g.fillStyle = DEEP;
      ell(g, x + ox, y, r * 0.1, r * 0.1);
    }
  };
  const R = rng(25);
  for (let i = 0; i < N; i++) {
    const xa = ((i + 0.25) / N) * S; // 藤的波峰（朝下）
    const xb = ((i + 0.75) / N) * S; // 波谷（朝上）
    lotus(xa, ym - amp * 0.15, S * 0.043);
    lotus(xb, ym + amp * 0.15, S * 0.043);
  }
  // 卷须和小叶：沿主藤每隔一段朝两边分出去
  for (let i = 0; i < 96; i++) {
    const x = (i / 96) * S + R() * 4;
    const y = vine(x);
    const up = i % 2 ? -1 : 1;
    const len = S * (0.035 + R() * 0.05);
    const ex = x + (R() - 0.5) * len * 1.2;
    const ey = y + up * len;
    if (ey < y0 + S * 0.01 || ey > y1 - S * 0.01) continue;
    g.strokeStyle = i % 3 ? DEEP : PALE;
    g.lineWidth = S * 0.004;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + (ex - x) * 0.2 + up * len * 0.4, y + up * len * 0.5, ex, ey);
    g.arc(ex - S * 0.008, ey, S * 0.008, 0, Math.PI * 1.6 * up, up < 0);
    g.stroke();
    g.fillStyle = i % 3 ? PALE : DEEP;
    ell(g, (x + ex) / 2 + up * S * 0.012, (y + ey) / 2, S * 0.016, S * 0.007, R() * 3);
    ell(g, ex + S * 0.012, ey - up * S * 0.01, S * 0.013, S * 0.006, R() * 3);
  }
  // 上下空处再补一排小花头
  for (let i = 0; i < N * 2; i++) {
    const x = ((i + 0.5) / (N * 2)) * S;
    const top = i % 2 === 0;
    lotus(x, top ? y0 + S * 0.045 : y1 - S * 0.04, S * 0.024);
  }
  band(0.82);
  // 足：一圈仰莲瓣
  for (let i = 0; i < 14; i++) {
    const x = ((i + 0.5) / 14) * S;
    const w = S / 14;
    g.fillStyle = DEEP;
    g.beginPath();
    g.moveTo(x - w * 0.46, S * 0.95);
    g.quadraticCurveTo(x - w * 0.5, S * 0.875, x, S * 0.845);
    g.quadraticCurveTo(x + w * 0.5, S * 0.875, x + w * 0.46, S * 0.95);
    g.closePath();
    g.fill();
    g.fillStyle = '#eef0ec';
    g.beginPath();
    g.moveTo(x - w * 0.3, S * 0.945);
    g.quadraticCurveTo(x - w * 0.34, S * 0.89, x, S * 0.865);
    g.quadraticCurveTo(x + w * 0.34, S * 0.89, x + w * 0.3, S * 0.945);
    g.closePath();
    g.fill();
    g.fillStyle = PALE;
    ell(g, x, S * 0.915, w * 0.1, S * 0.022);
  }
  band(0.955);
}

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
// ---------------------------------------------------------------- 挂毯（单独一张大图）
/**
 * 挂毯上的一个人（布歇《中国组画》那种欧洲人想象的"中国人"）：上衣、宽袖、长裙三块互相压着，各有明暗两面和几道衣褶；
 * 脸是四分之三侧面，有眉眼鼻口和腮红；头上是尖顶笠、缠头或插翎的小帽。原点在脚下正中，s 是站直时的身高
 * pose：0 站 1 坐 2 跪。f：朝左 / 朝右
 */
function tapFigure(g, R, x, y, s, c, pose = 0, f = 1, hat = 0) {
  const wy = [0.56, 0.4, 0.31][pose] * s; // 腰离地多高
  const hw = [0.25, 0.36, 0.4][pose] * s; // 裙摆半宽
  const SKIN = '#edcdb0';
  const SKIND = '#c89c7c';
  g.save();
  g.translate(x, y);
  g.scale(f, 1);
  // 脚下的影子
  const sg = g.createRadialGradient(s * 0.08, 0, 0, s * 0.08, 0, hw * 1.5);
  sg.addColorStop(0, 'rgba(50,52,30,0.4)');
  sg.addColorStop(1, 'rgba(50,52,30,0)');
  g.fillStyle = sg;
  g.save();
  g.scale(1, 0.2);
  g.fillRect(-hw * 2, -hw * 1.5, hw * 4, hw * 3);
  g.restore();
  if (pose === 2) g.rotate(0.12);
  const two = (x0, x1, a, b) => {
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, a);
    gr.addColorStop(0.45, a);
    gr.addColorStop(1, b);
    return gr;
  };
  // 裙：腰上收、往下散开，下摆一道镶边；褶是从腰往下撒开的暗线，线旁边压一道亮线
  const back = pose === 2 ? -hw * 0.5 : 0; // 跪着的人，裙子拖在身后
  g.fillStyle = two(-hw, hw, c.robe, c.dark);
  g.beginPath();
  g.moveTo(-s * 0.1, -wy);
  g.bezierCurveTo(-s * 0.16, -wy * 0.6, -hw + back, -wy * 0.3, -hw * 1.05 + back, 0);
  g.quadraticCurveTo(back * 0.5, s * 0.025, hw, 0);
  g.bezierCurveTo(hw * 0.9, -wy * 0.35, s * 0.15, -wy * 0.7, s * 0.1, -wy);
  g.closePath();
  g.fill();
  g.save();
  g.clip();
  for (let k = 0; k < 7; k++) {
    const t = (k + 0.5) / 7;
    const bx = -hw + back * (1 - t) + t * 2 * hw + (R() - 0.5) * s * 0.02;
    const tx = (t - 0.5) * s * 0.18;
    g.strokeStyle = c.dark;
    g.globalAlpha = 0.35 + 0.4 * t;
    g.lineWidth = s * (0.008 + R() * 0.008);
    g.beginPath();
    g.moveTo(tx, -wy * 0.96);
    g.quadraticCurveTo(tx + (bx - tx) * 0.35, -wy * 0.5, bx, s * 0.02);
    g.stroke();
    g.strokeStyle = 'rgba(255,250,235,0.5)';
    g.globalAlpha = 0.5 * (1 - t);
    g.lineWidth = s * 0.007;
    g.beginPath();
    g.moveTo(tx - s * 0.012, -wy * 0.9);
    g.quadraticCurveTo(tx + (bx - tx) * 0.35 - s * 0.014, -wy * 0.5, bx - s * 0.016, s * 0.02);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.strokeStyle = c.trim;
  g.lineWidth = s * 0.03;
  g.beginPath();
  g.moveTo(-hw * 1.05 + back, -s * 0.012);
  g.quadraticCurveTo(back * 0.5, s * 0.012, hw, -s * 0.012);
  g.stroke();
  g.restore();
  if (pose === 0) {
    // 鞋尖
    g.fillStyle = '#3c2c28';
    ell(g, s * 0.1, -s * 0.004, s * 0.045, s * 0.016, -0.1);
  }
  // 身后那只袖
  const sh = -wy - s * 0.27; // 肩的高度
  const arm = (ax, ay, hx, hy, col, dk, w) => {
    const nx = hy - ay;
    const ny = -(hx - ax);
    const L = Math.hypot(nx, ny) || 1;
    const ux = (nx / L) * w;
    const uy = (ny / L) * w;
    g.fillStyle = two(Math.min(ax, hx) - w, Math.max(ax, hx) + w, col, dk);
    g.beginPath();
    g.moveTo(ax - ux * 0.5, ay - uy * 0.5);
    g.quadraticCurveTo((ax + hx) / 2 - ux * 1.5, (ay + hy) / 2 - uy * 1.5, hx - ux * 1.25, hy - uy * 1.25);
    g.lineTo(hx + ux * 1.25, hy + uy * 1.25);
    g.quadraticCurveTo((ax + hx) / 2 + ux * 1.2, (ay + hy) / 2 + uy * 1.2, ax + ux * 0.5, ay + uy * 0.5);
    g.closePath();
    g.fill();
    // 袖口：一道镶边，里头露一点白衬
    g.strokeStyle = c.trim;
    g.lineWidth = s * 0.02;
    g.beginPath();
    g.moveTo(hx - ux * 1.25, hy - uy * 1.25);
    g.lineTo(hx + ux * 1.25, hy + uy * 1.25);
    g.stroke();
    g.strokeStyle = dk;
    g.globalAlpha = 0.6;
    g.lineWidth = s * 0.007;
    for (const t of [0.35, 0.6]) {
      g.beginPath();
      g.moveTo(ax + (hx - ax) * t - ux * 0.9, ay + (hy - ay) * t - uy * 0.9);
      g.quadraticCurveTo(ax + (hx - ax) * (t + 0.08), ay + (hy - ay) * (t + 0.08), ax + (hx - ax) * t + ux * 0.9, ay + (hy - ay) * t + uy * 0.9);
      g.stroke();
    }
    g.globalAlpha = 1;
    // 手：手掌加三根并着的指头
    const dx = (hx - ax) / (Math.hypot(hx - ax, hy - ay) || 1);
    const dy = (hy - ay) / (Math.hypot(hx - ax, hy - ay) || 1);
    g.fillStyle = SKIN;
    ell(g, hx + dx * s * 0.022, hy + dy * s * 0.022, s * 0.026, s * 0.02, Math.atan2(dy, dx));
    g.strokeStyle = SKIND;
    g.lineWidth = s * 0.004;
    for (const o of [-0.4, 0.3]) {
      g.beginPath();
      g.moveTo(hx + dx * s * 0.02 - dy * s * 0.012 * o, hy + dy * s * 0.02 + dx * s * 0.012 * o);
      g.lineTo(hx + dx * s * 0.046 - dy * s * 0.012 * o, hy + dy * s * 0.046 + dx * s * 0.012 * o);
      g.stroke();
    }
  };
  const lift = R();
  arm(-s * 0.09, sh + s * 0.04, -s * 0.02 + lift * s * 0.05, sh + s * 0.3, c.dark2, c.dark2, s * 0.045);
  // 上衣：比裙短，下摆略撒开，对襟一道镶边，腰里束带
  g.fillStyle = two(-s * 0.14, s * 0.16, c.robe2, c.dark2);
  g.beginPath();
  g.moveTo(-s * 0.11, sh);
  g.quadraticCurveTo(-s * 0.15, -wy - s * 0.05, -s * 0.16, -wy + s * 0.1);
  g.quadraticCurveTo(0, -wy + s * 0.13, s * 0.17, -wy + s * 0.09);
  g.quadraticCurveTo(s * 0.15, -wy - s * 0.08, s * 0.11, sh);
  g.quadraticCurveTo(0, sh - s * 0.03, -s * 0.11, sh);
  g.fill();
  g.strokeStyle = c.trim;
  g.lineWidth = s * 0.018;
  g.beginPath();
  g.moveTo(s * 0.01, sh - s * 0.01);
  g.quadraticCurveTo(s * 0.06, -wy - s * 0.1, s * 0.05, -wy + s * 0.1);
  g.stroke();
  g.lineWidth = s * 0.022;
  g.beginPath();
  g.moveTo(-s * 0.16, -wy + s * 0.1);
  g.quadraticCurveTo(0, -wy + s * 0.13, s * 0.17, -wy + s * 0.09);
  g.stroke();
  g.strokeStyle = c.dark;
  g.lineWidth = s * 0.022;
  g.beginPath();
  g.moveTo(-s * 0.135, -wy - s * 0.015);
  g.quadraticCurveTo(0, -wy + s * 0.012, s * 0.14, -wy - s * 0.02);
  g.stroke();
  // 上衣的暗面和两道褶
  g.fillStyle = 'rgba(40,30,30,0.16)';
  g.beginPath();
  g.moveTo(s * 0.06, sh);
  g.quadraticCurveTo(s * 0.16, -wy - s * 0.08, s * 0.17, -wy + s * 0.09);
  g.lineTo(s * 0.07, -wy + s * 0.1);
  g.closePath();
  g.fill();
  // 身前那只袖：有的抬着（撑伞、指点、递东西），有的垂着
  const hx = s * (0.14 + lift * 0.16);
  const hy = sh + s * (0.3 - lift * 0.42);
  arm(s * 0.09, sh + s * 0.045, hx, hy, c.robe2, c.dark2, s * 0.052);
  // 颈
  g.fillStyle = SKIND;
  g.fillRect(-s * 0.022, sh - s * 0.045, s * 0.05, s * 0.06);
  g.fillStyle = c.trim;
  g.beginPath();
  g.moveTo(-s * 0.05, sh - s * 0.005);
  g.lineTo(s * 0.006, sh + s * 0.04);
  g.lineTo(s * 0.06, sh - s * 0.008);
  g.lineTo(s * 0.035, sh - s * 0.022);
  g.lineTo(s * 0.006, sh + s * 0.008);
  g.lineTo(-s * 0.028, sh - s * 0.02);
  g.closePath();
  g.fill();
  // 头：四分之三侧面。后脑是头发，脸朝 +x
  const hY = sh - s * 0.115;
  const rx = s * 0.062;
  const ry = s * 0.078;
  g.fillStyle = '#2a2220';
  ell(g, -s * 0.018, hY - s * 0.012, rx * 1.02, ry * 0.98);
  g.fillStyle = SKIN;
  g.beginPath();
  g.moveTo(-s * 0.012, hY - ry * 0.86);
  g.bezierCurveTo(rx * 0.9, hY - ry * 1.02, rx * 1.12, hY - ry * 0.2, rx * 0.96, hY + ry * 0.22);
  g.bezierCurveTo(rx * 0.9, hY + ry * 0.66, rx * 0.5, hY + ry * 1.02, rx * 0.18, hY + ry * 1.0);
  g.bezierCurveTo(-rx * 0.3, hY + ry * 0.95, -rx * 0.62, hY + ry * 0.5, -rx * 0.6, hY + ry * 0.1);
  g.bezierCurveTo(-rx * 0.62, hY - ry * 0.4, -rx * 0.4, hY - ry * 0.8, -s * 0.012, hY - ry * 0.86);
  g.fill();
  g.save();
  g.clip();
  // 后半边脸在暗里
  const fg = g.createLinearGradient(-rx * 0.7, 0, rx * 0.5, 0);
  fg.addColorStop(0, 'rgba(150,104,80,0.75)');
  fg.addColorStop(1, 'rgba(150,104,80,0)');
  g.fillStyle = fg;
  g.fillRect(-rx, hY - ry, rx * 2, ry * 2.2);
  g.fillStyle = 'rgba(226,120,110,0.4)';
  ell(g, rx * 0.42, hY + ry * 0.3, rx * 0.3, ry * 0.2);
  g.restore();
  // 耳
  g.fillStyle = SKIND;
  ell(g, -rx * 0.5, hY + ry * 0.08, rx * 0.16, ry * 0.2);
  // 眉、眼（上眼睑一道线，底下一点瞳仁）、鼻、口
  g.strokeStyle = '#3a2a24';
  g.lineCap = 'round';
  g.lineWidth = s * 0.006;
  for (const ex of [rx * 0.08, rx * 0.62]) {
    const w = ex > rx * 0.4 ? rx * 0.17 : rx * 0.24;
    g.beginPath();
    g.moveTo(ex - w, hY - ry * 0.3);
    g.quadraticCurveTo(ex, hY - ry * 0.4, ex + w, hY - ry * 0.3);
    g.stroke();
    g.beginPath();
    g.moveTo(ex - w * 0.9, hY - ry * 0.1);
    g.quadraticCurveTo(ex, hY - ry * 0.18, ex + w * 0.9, hY - ry * 0.08);
    g.stroke();
    g.fillStyle = '#1e1614';
    ell(g, ex + w * 0.1, hY - ry * 0.07, s * 0.006, s * 0.006);
  }
  g.strokeStyle = 'rgba(150,100,80,0.9)';
  g.lineWidth = s * 0.005;
  g.beginPath();
  g.moveTo(rx * 0.42, hY - ry * 0.12);
  g.quadraticCurveTo(rx * 0.62, hY + ry * 0.22, rx * 0.5, hY + ry * 0.3);
  g.lineTo(rx * 0.34, hY + ry * 0.3);
  g.stroke();
  g.strokeStyle = '#b4483c';
  g.lineWidth = s * 0.008;
  g.beginPath();
  g.moveTo(rx * 0.22, hY + ry * 0.56);
  g.quadraticCurveTo(rx * 0.42, hY + ry * 0.62, rx * 0.6, hY + ry * 0.54);
  g.stroke();
  // 帽
  const top = hY - ry * 0.86;
  if (hat === 0) {
    // 尖顶的草笠：一个扁的尖锥，受光一面亮
    g.fillStyle = two(-s * 0.17, s * 0.16, '#d8bc78', '#9a7c44');
    g.beginPath();
    g.moveTo(-s * 0.17, top + s * 0.035);
    g.quadraticCurveTo(-s * 0.03, top - s * 0.05, -s * 0.005, top - s * 0.105);
    g.quadraticCurveTo(s * 0.04, top - s * 0.05, s * 0.16, top + s * 0.03);
    g.quadraticCurveTo(0, top + s * 0.06, -s * 0.17, top + s * 0.035);
    g.fill();
    g.strokeStyle = 'rgba(110,84,40,0.6)';
    g.lineWidth = s * 0.004;
    for (let k = -3; k <= 3; k++) {
      g.beginPath();
      g.moveTo(-s * 0.005, top - s * 0.1);
      g.lineTo(k * s * 0.05, top + s * 0.04 - Math.abs(k) * s * 0.003);
      g.stroke();
    }
    g.fillStyle = '#b8483c';
    ell(g, -s * 0.005, top - s * 0.108, s * 0.012, s * 0.012);
  } else if (hat === 1) {
    // 缠头：几道斜缠的布，顶上一颗珠
    g.fillStyle = two(-rx * 1.3, rx * 1.3, '#f2ece0', '#b8ae9c');
    ell(g, -s * 0.006, top + s * 0.012, rx * 1.2, ry * 0.56);
    g.strokeStyle = 'rgba(120,108,92,0.8)';
    g.lineWidth = s * 0.005;
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.moveTo(-rx * 1.1, top + s * (0.03 - k * 0.018));
      g.quadraticCurveTo(0, top + s * (0.0 - k * 0.02), rx * 1.1, top + s * (0.035 - k * 0.012));
      g.stroke();
    }
    g.fillStyle = c.trim;
    ell(g, rx * 0.3, top - s * 0.012, s * 0.014, s * 0.014);
    g.strokeStyle = c.dark2;
    g.lineWidth = s * 0.008;
    g.beginPath();
    g.moveTo(rx * 0.3, top - s * 0.02);
    g.quadraticCurveTo(rx * 0.2, top - s * 0.09, -rx * 0.3, top - s * 0.1);
    g.stroke();
  } else {
    // 小圆帽，帽后插一枝翎
    g.fillStyle = two(-rx, rx, c.robe, c.dark);
    g.beginPath();
    g.moveTo(-rx * 0.95, top + s * 0.03);
    g.quadraticCurveTo(-rx * 0.8, top - s * 0.05, 0, top - s * 0.055);
    g.quadraticCurveTo(rx * 0.85, top - s * 0.05, rx * 0.95, top + s * 0.025);
    g.closePath();
    g.fill();
    g.strokeStyle = c.trim;
    g.lineWidth = s * 0.014;
    g.beginPath();
    g.moveTo(-rx * 0.98, top + s * 0.028);
    g.quadraticCurveTo(0, top + s * 0.045, rx * 0.98, top + s * 0.024);
    g.stroke();
    g.fillStyle = '#c8483c';
    ell(g, 0, top - s * 0.06, s * 0.013, s * 0.013);
    g.strokeStyle = '#5c7c8c';
    g.lineWidth = s * 0.012;
    g.beginPath();
    g.moveTo(-rx * 0.5, top - s * 0.03);
    g.quadraticCurveTo(-rx * 1.8, top - s * 0.06, -rx * 2.3, top + s * 0.04);
    g.stroke();
  }
  g.restore();
  return [x + f * hx, y + hy - (pose === 2 ? 0 : 0)]; // 身前那只手在哪儿（好往手里放东西）
}

/**
 * 一幅挂毯（竖幅，W × H）：布歇《中国组画》的路数 —— 上半是亮的天、压进画面的大树和棕榈，中间一座条纹布的凉棚，
 * 远处一带淡山和一座塔；下半一组人物（站的、坐的、跪的，前后叠压），身边摆着瓷瓶、果盘、香炉、栏杆；四周一圈织出来的花边。
 * 六幅原作各画什么这里只取大意，不是摹本
 */
function boucherTall(g, W, H, seed, pal, v) {
  const R = rng(seed);
  const m = W * 0.07;
  // 花边：深地子上一圈缠枝花，里外各一道金线
  g.fillStyle = pal.edge;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#d8bc74';
  g.lineWidth = W * 0.008;
  g.strokeRect(m * 0.14, m * 0.14, W - m * 0.28, H - m * 0.28);
  g.strokeRect(m * 0.9, m * 0.9, W - m * 1.8, H - m * 1.8);
  const per = 2 * (W + H - 2 * m);
  const n = Math.round(per / (m * 0.9));
  for (let i = 0; i < n; i++) {
    let d = (i / n) * per;
    let x;
    let y;
    let a = 0;
    if (d < W - m) [x, y] = [m / 2 + d, m / 2];
    else if ((d -= W - m) < H - m) [x, y, a] = [W - m / 2, m / 2 + d, 1.57];
    else if ((d -= H - m) < W - m) [x, y] = [W - m / 2 - d, H - m / 2];
    else [x, y, a] = [m / 2, H - m / 2 - (d - (W - m)), 1.57];
    g.fillStyle = pal.leaf[1 + (i % 2)];
    ell(g, x - Math.cos(a) * m * 0.3, y - Math.sin(a) * m * 0.3, m * 0.2, m * 0.07, a + 0.5);
    ell(g, x + Math.cos(a) * m * 0.3, y + Math.sin(a) * m * 0.3, m * 0.2, m * 0.07, a - 0.5);
    flower(g, x, y, m * 0.17, pal.flower[i % pal.flower.length], '#f0e0a0', 6);
  }
  g.save();
  g.beginPath();
  g.rect(m, m, W - 2 * m, H - 2 * m);
  g.clip();
  const hz = H * 0.56;
  const sky = g.createLinearGradient(0, m, 0, hz);
  sky.addColorStop(0, pal.sky[0]);
  sky.addColorStop(1, pal.sky[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, hz);
  // 云：几团叠着的亮块，底下一抹暖灰
  for (let i = 0; i < 5; i++) {
    const cx = W * (0.15 + R() * 0.7);
    const cy = H * (0.1 + R() * 0.22);
    for (let k = 0; k < 9; k++) {
      g.fillStyle = k < 3 ? 'rgba(206,196,190,0.35)' : 'rgba(255,251,242,0.5)';
      ell(g, cx + (R() - 0.5) * W * 0.26, cy + (k < 3 ? H * 0.014 : 0) + (R() - 0.5) * H * 0.03, W * (0.06 + R() * 0.07), H * (0.012 + R() * 0.012));
    }
  }
  // 远山两重、一座塔
  for (let L = 0; L < 2; L++) {
    g.fillStyle = L ? pal.hill2 : pal.hill;
    g.beginPath();
    g.moveTo(0, hz);
    for (let x = 0; x <= W; x += W / 24) g.lineTo(x, hz - H * (0.02 + L * -0.008 + (0.05 - L * 0.02) * Math.abs(Math.sin(x * 0.011 * (L + 1) + seed + L * 2))));
    g.lineTo(W, hz);
    g.fill();
  }
  const tx = W * (v % 2 ? 0.26 : 0.74);
  for (let k = 0; k < 5; k++) {
    const w = W * (0.05 - k * 0.006);
    const yy = hz - H * (0.012 + k * 0.03);
    g.fillStyle = '#d6cdbc';
    g.fillRect(tx - w * 0.6, yy - H * 0.022, w * 1.2, H * 0.022);
    g.fillStyle = 'rgba(120,104,96,0.5)';
    g.fillRect(tx, yy - H * 0.022, w * 0.6, H * 0.022);
    g.fillStyle = '#a08478';
    g.beginPath();
    g.moveTo(tx - w * 1.15, yy - H * 0.02);
    g.quadraticCurveTo(tx, yy - H * 0.028, tx + w * 1.15, yy - H * 0.02);
    g.lineTo(tx + w * 0.6, yy - H * 0.032);
    g.lineTo(tx - w * 0.6, yy - H * 0.032);
    g.fill();
  }
  // 地：远处冷而淡，近处暖而深
  const gr = g.createLinearGradient(0, hz, 0, H);
  gr.addColorStop(0, pal.ground[0]);
  gr.addColorStop(0.5, pal.ground[1]);
  gr.addColorStop(1, pal.ground[2]);
  g.fillStyle = gr;
  g.fillRect(0, hz, W, H - hz);
  for (let i = 0; i < 260; i++) {
    const yy = hz + (H - hz) * R() ** 1.4;
    g.fillStyle = R() > 0.5 ? 'rgba(255,246,210,0.1)' : 'rgba(40,60,30,0.1)';
    ell(g, R() * W, yy, W * (0.02 + R() * 0.05), H * 0.003);
  }
  // 两边的大树压进画面：干、三个明度的叶团；棕榈从后头斜出来
  const side = v % 2 ? 1 : -1;
  const trunk = (x0, y0, x1, y1, w) => {
    g.strokeStyle = '#6c5440';
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x0, y0);
    g.bezierCurveTo(x0 + (x1 - x0) * 0.1, y0 + (y1 - y0) * 0.5, x1 - (x1 - x0) * 0.4, y1 - (y1 - y0) * 0.3, x1, y1);
    g.stroke();
    g.strokeStyle = 'rgba(190,160,120,0.5)';
    g.lineWidth = w * 0.3;
    g.stroke();
  };
  const bx = side < 0 ? W * 0.14 : W * 0.86;
  trunk(bx, hz + H * 0.12, bx - side * W * 0.1, H * 0.2, W * 0.05);
  trunk(bx - side * W * 0.03, H * 0.34, bx - side * W * 0.32, H * 0.2, W * 0.022);
  mass(g, R, bx - side * W * 0.12, H * 0.3, W * 0.62, H * 0.24, pal.leaf, 700);
  mass(g, R, bx - side * W * 0.36, H * 0.24, W * 0.3, H * 0.1, pal.leaf, 240);
  mass(g, R, W - bx + side * W * 0.04, hz + H * 0.02, W * 0.34, H * 0.2, pal.leaf, 320);
  const palm = (x, base, h) => {
    trunk(x, base, x + h * 0.08, base - h, W * 0.02);
    for (let i = 0; i < 13; i++) {
      const a = -Math.PI * (0.02 + (i / 12) * 0.96);
      const ex = x + h * 0.08 + Math.cos(a) * h * 0.42;
      const ey = base - h + Math.sin(a) * h * 0.14 + h * 0.16;
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = pal.leaf[k];
        g.lineWidth = W * (0.016 - k * 0.004);
        g.beginPath();
        g.moveTo(x + h * 0.08, base - h);
        g.quadraticCurveTo(x + h * 0.08 + Math.cos(a) * h * 0.3, base - h + Math.sin(a) * h * 0.34 - k * W * 0.005, ex, ey);
        g.stroke();
      }
    }
  };
  const sc = v % 4; // 四幅的主景各不相同：0 凉棚和棕榈，1 重檐亭，2 水上的帆船和拱桥，3 花架和灯
  if (sc === 0) palm(W * (side < 0 ? 0.7 : 0.3), hz + H * 0.02, H * 0.34);
  // 凉棚：四根细柱撑一顶条纹布篷，篷边一圈垂穗；棚后一段栏杆
  const cx = W * (0.5 + side * 0.04);
  const cy = hz - H * 0.13;
  const cw = W * 0.3;
  if (sc === 0) {
  g.strokeStyle = '#8a6c48';
  g.lineWidth = W * 0.012;
  for (const sx of [-1, -0.35, 0.4, 1]) {
    g.beginPath();
    g.moveTo(cx + sx * cw * 0.92, cy + H * 0.02);
    g.lineTo(cx + sx * cw * 0.92, hz + H * (0.04 + Math.abs(sx) * 0.03));
    g.stroke();
  }
  const ng = 9;
  for (let k = 0; k < ng; k++) {
    const t0 = k / ng;
    const t1 = (k + 1) / ng;
    g.fillStyle = k % 2 ? pal.tent[0] : pal.tent[1];
    g.beginPath();
    g.moveTo(cx - cw * 0.12 + t0 * cw * 0.24, cy - H * 0.07);
    g.lineTo(cx - cw * 0.12 + t1 * cw * 0.24, cy - H * 0.07);
    g.lineTo(cx - cw + t1 * cw * 2, cy + H * 0.02 + Math.sin(t1 * Math.PI) * H * 0.012);
    g.lineTo(cx - cw + t0 * cw * 2, cy + H * 0.02 + Math.sin(t0 * Math.PI) * H * 0.012);
    g.closePath();
    g.fill();
  }
  const tg2 = g.createLinearGradient(cx - cw, 0, cx + cw, 0);
  tg2.addColorStop(0, 'rgba(255,250,230,0.25)');
  tg2.addColorStop(0.5, 'rgba(0,0,0,0)');
  tg2.addColorStop(1, 'rgba(50,30,40,0.4)');
  g.fillStyle = tg2;
  g.fillRect(cx - cw, cy - H * 0.08, cw * 2, H * 0.12);
  for (let k = 0; k <= 26; k++) {
    const t = k / 26;
    g.fillStyle = pal.tentDark;
    ell(g, cx - cw + t * cw * 2, cy + H * 0.028 + Math.sin(t * Math.PI) * H * 0.012, W * 0.006, H * 0.011);
  }
  g.fillStyle = '#c8a04c';
  ell(g, cx, cy - H * 0.076, W * 0.018, W * 0.018);
  } else if (sc === 1) {
    // 重檐亭：石台、四根红柱、两层翘角的顶、宝顶
    const b0 = hz + H * 0.03;
    g.fillStyle = '#cfc6b4';
    g.fillRect(cx - cw * 0.95, b0 - H * 0.012, cw * 1.9, H * 0.022);
    g.fillStyle = 'rgba(70,60,60,0.35)';
    g.fillRect(cx - cw * 0.95, b0 + H * 0.004, cw * 1.9, H * 0.006);
    g.fillStyle = 'rgba(60,70,80,0.45)';
    g.fillRect(cx - cw * 0.66, b0 - H * 0.15, cw * 1.32, H * 0.14);
    for (const sx of [-0.7, -0.24, 0.24, 0.7]) {
      const pg = g.createLinearGradient(cx + sx * cw - W * 0.012, 0, cx + sx * cw + W * 0.012, 0);
      pg.addColorStop(0, '#c8685c');
      pg.addColorStop(1, '#6c2c2c');
      g.fillStyle = pg;
      g.fillRect(cx + sx * cw - W * 0.011, b0 - H * 0.15, W * 0.022, H * 0.14);
    }
    const roof = (y, hw, hh) => {
      const rg = g.createLinearGradient(0, y - hh, 0, y);
      rg.addColorStop(0, pal.tent[0]);
      rg.addColorStop(1, pal.tentDark);
      g.fillStyle = rg;
      g.beginPath();
      g.moveTo(cx - hw * 1.18, y - hh * 0.22);
      g.quadraticCurveTo(cx - hw * 0.8, y + hh * 0.1, cx - hw * 0.5, y - hh * 0.05);
      g.lineTo(cx + hw * 0.5, y - hh * 0.05);
      g.quadraticCurveTo(cx + hw * 0.8, y + hh * 0.1, cx + hw * 1.18, y - hh * 0.22);
      g.quadraticCurveTo(cx + hw * 0.5, y - hh * 0.3, cx + hw * 0.16, y - hh);
      g.lineTo(cx - hw * 0.16, y - hh);
      g.quadraticCurveTo(cx - hw * 0.5, y - hh * 0.3, cx - hw * 1.18, y - hh * 0.22);
      g.fill();
      g.strokeStyle = 'rgba(255,240,200,0.35)';
      g.lineWidth = W * 0.003;
      for (let k = -4; k <= 4; k++) {
        g.beginPath();
        g.moveTo(cx + k * hw * 0.035, y - hh);
        g.quadraticCurveTo(cx + k * hw * 0.12, y - hh * 0.4, cx + k * hw * 0.24, y - hh * 0.04);
        g.stroke();
      }
      g.fillStyle = 'rgba(30,20,30,0.4)';
      g.fillRect(cx - hw * 0.72, y - hh * 0.04, hw * 1.44, H * 0.008);
    };
    roof(b0 - H * 0.15, cw * 0.86, H * 0.07);
    g.fillStyle = '#8c4a40';
    g.fillRect(cx - cw * 0.34, b0 - H * 0.245, cw * 0.68, H * 0.03);
    roof(b0 - H * 0.245, cw * 0.5, H * 0.075);
    g.fillStyle = '#d8b050';
    ell(g, cx, b0 - H * 0.328, W * 0.014, H * 0.012);
    ell(g, cx, b0 - H * 0.345, W * 0.007, H * 0.008);
  } else if (sc === 2) {
    // 水面、三孔拱桥、一条张着席帆的船
    const wg = g.createLinearGradient(0, hz - H * 0.035, 0, hz + H * 0.05);
    wg.addColorStop(0, '#c4d6d8');
    wg.addColorStop(1, '#7ea0a4');
    g.fillStyle = wg;
    g.fillRect(0, hz - H * 0.035, W, H * 0.085);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = 'rgba(255,255,250,0.35)';
      ell(g, R() * W, hz - H * 0.03 + R() * H * 0.075, W * (0.01 + R() * 0.03), H * 0.0014);
    }
    const bxc = W * (0.5 - side * 0.2);
    g.fillStyle = '#d8d0c0';
    g.fillRect(bxc - W * 0.2, hz - H * 0.052, W * 0.4, H * 0.03);
    g.fillStyle = '#7ea0a4';
    for (const k of [-1, 0, 1]) {
      g.beginPath();
      g.ellipse(bxc + k * W * 0.115, hz - H * 0.022, W * (k ? 0.036 : 0.048), H * (k ? 0.018 : 0.024), 0, Math.PI, 0);
      g.fill();
    }
    g.strokeStyle = '#a89c8c';
    g.lineWidth = W * 0.005;
    g.beginPath();
    g.moveTo(bxc - W * 0.2, hz - H * 0.052);
    g.quadraticCurveTo(bxc, hz - H * 0.072, bxc + W * 0.2, hz - H * 0.052);
    g.stroke();
    const sx0 = W * (0.5 + side * 0.17);
    const sy0 = hz + H * 0.012;
    g.fillStyle = '#6c4a38';
    g.beginPath();
    g.moveTo(sx0 - W * 0.15, sy0 - H * 0.02);
    g.quadraticCurveTo(sx0, sy0 + H * 0.016, sx0 + W * 0.16, sy0 - H * 0.03);
    g.lineTo(sx0 + W * 0.12, sy0 + H * 0.004);
    g.quadraticCurveTo(sx0, sy0 + H * 0.022, sx0 - W * 0.11, sy0 + H * 0.004);
    g.fill();
    g.fillStyle = pal.tent[0];
    g.fillRect(sx0 - W * 0.06, sy0 - H * 0.04, W * 0.1, H * 0.03);
    g.strokeStyle = '#5c4434';
    g.lineWidth = W * 0.008;
    g.beginPath();
    g.moveTo(sx0 + W * 0.01, sy0 - H * 0.01);
    g.lineTo(sx0 + W * 0.01, sy0 - H * 0.27);
    g.stroke();
    for (let k = 0; k < 7; k++) {
      const yy = sy0 - H * (0.06 + k * 0.028);
      const ww = W * (0.13 - Math.abs(k - 2.5) * 0.012);
      g.fillStyle = k % 2 ? '#d8c08c' : '#c4a870';
      g.beginPath();
      g.moveTo(sx0 + W * 0.01 - ww * 0.35, yy);
      g.lineTo(sx0 + W * 0.01 + ww, yy - H * 0.004);
      g.quadraticCurveTo(sx0 + W * 0.02 + ww * 1.06, yy - H * 0.016, sx0 + W * 0.01 + ww, yy - H * 0.027);
      g.lineTo(sx0 + W * 0.01 - ww * 0.35, yy - H * 0.026);
      g.fill();
    }
    g.fillStyle = '#c05048';
    g.beginPath();
    g.moveTo(sx0 + W * 0.01, sy0 - H * 0.27);
    g.lineTo(sx0 - W * 0.07, sy0 - H * 0.262);
    g.lineTo(sx0 + W * 0.01, sy0 - H * 0.25);
    g.fill();
  } else {
    // 花架：两根柱子撑一道圆拱，爬满花；拱下吊一只灯
    const b0 = hz + H * 0.05;
    const rr = cw * 0.8;
    const top = b0 - H * 0.16;
    g.strokeStyle = '#8a6c48';
    g.lineWidth = W * 0.016;
    g.beginPath();
    g.moveTo(cx - rr, b0);
    g.lineTo(cx - rr, top);
    g.arc(cx, top, rr, Math.PI, 0);
    g.lineTo(cx + rr, b0);
    g.stroke();
    g.lineWidth = W * 0.005;
    for (let k = 1; k < 8; k++) {
      const a = Math.PI + (k / 8) * Math.PI;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * rr * 0.86, top + Math.sin(a) * rr * 0.86);
      g.lineTo(cx + Math.cos(a) * rr * 1.14, top + Math.sin(a) * rr * 1.14);
      g.stroke();
    }
    for (let i = 0; i < 150; i++) {
      const t = R();
      let fx;
      let fy;
      if (t < 0.6) {
        const a = Math.PI + (t / 0.6) * Math.PI;
        const r2 = rr * (0.86 + R() * 0.34);
        fx = cx + Math.cos(a) * r2;
        fy = top + Math.sin(a) * r2;
      } else {
        fx = cx + (t < 0.8 ? -1 : 1) * rr + (R() - 0.5) * W * 0.05;
        fy = top + R() * (b0 - top);
      }
      g.fillStyle = pal.leaf[i % 3];
      ell(g, fx, fy, W * 0.02, H * 0.005, R() * 3);
      if (i % 3 === 0) flower(g, fx, fy, W * (0.012 + R() * 0.01), pal.flower[i % pal.flower.length], '#f0e0a0', 5);
    }
    g.strokeStyle = '#7c6240';
    g.lineWidth = W * 0.004;
    g.beginPath();
    g.moveTo(cx, top - rr);
    g.lineTo(cx, top - rr * 0.45);
    g.stroke();
    const lg = g.createLinearGradient(cx - W * 0.03, 0, cx + W * 0.03, 0);
    lg.addColorStop(0, '#f0d890');
    lg.addColorStop(1, '#b06c48');
    g.fillStyle = lg;
    ell(g, cx, top - rr * 0.3, W * 0.03, H * 0.024);
    g.fillStyle = '#8c3c38';
    g.fillRect(cx - W * 0.02, top - rr * 0.47, W * 0.04, H * 0.006);
    g.fillRect(cx - W * 0.02, top - rr * 0.3 + H * 0.022, W * 0.04, H * 0.006);
    g.fillRect(cx - W * 0.003, top - rr * 0.3 + H * 0.028, W * 0.006, H * 0.03);
  }
  // 栏杆
  g.strokeStyle = '#b8a48c';
  g.lineWidth = W * 0.009;
  const ry0 = hz + H * 0.035;
  g.beginPath();
  g.moveTo(m, ry0 - H * 0.035);
  g.lineTo(W - m, ry0 - H * 0.035);
  g.moveTo(m, ry0);
  g.lineTo(W - m, ry0);
  g.stroke();
  g.lineWidth = W * 0.005;
  for (let x = m; x < W - m; x += W * 0.04) {
    g.beginPath();
    g.moveTo(x, ry0 - H * 0.035);
    g.lineTo(x, ry0);
    g.stroke();
  }
  // 人物：后头两三个站的，中间一个坐在榻上，前头两个跪 / 坐的，互相压着
  const C = (i) => {
    const j = (i + v) % pal.robe.length;
    const k = (i + v + 2) % pal.robe.length;
    return { robe: pal.robe[j], dark: pal.dark[j], robe2: pal.robe[k], dark2: pal.dark[k], trim: ['#e8d090', '#f0ece0', '#b8504c', '#4c6c94'][(i + v) % 4] };
  };
  const by = H * 0.8;
  const fs = H * 0.23;
  const mid = W * (0.5 - side * 0.03);
  // 榻
  const couch = (x0, w0, y0) => {
    g.fillStyle = '#8c5a48';
    g.fillRect(x0, y0 - H * 0.035, w0, H * 0.035);
    g.fillStyle = '#d0a85c';
    g.fillRect(x0, y0 - H * 0.035, w0, H * 0.006);
    g.fillStyle = 'rgba(40,30,20,0.3)';
    g.fillRect(x0, y0, w0, H * 0.008);
  };
  const LAY = [
    [[-0.25, -0.06, 0.92, 0, 1, 0], [0.27, -0.07, 0.94, 0, -1, 2], [-0.04, -0.075, 0.9, 0, side, 1], [0.05, -0.03, 1.04, 1, -side, 2], [-0.2, 0.07, 1.04, 2, 1, 1], [0.25, 0.085, 1.0, 2, -1, 0]],
    [[-0.31, -0.05, 0.98, 0, 1, 2], [-0.17, -0.04, 0.92, 0, -1, 0], [0.13, -0.075, 0.9, 0, -1, 1], [0.27, -0.02, 1.06, 1, -1, 2], [0.0, 0.085, 1.0, 2, 1, 1], [0.31, 0.095, 0.96, 2, -1, 0]],
    [[-0.28, -0.02, 1.06, 1, 1, 1], [-0.1, -0.07, 0.92, 0, 1, 0], [0.07, -0.065, 0.94, 0, -1, 2], [0.29, -0.06, 0.96, 0, -1, 1], [-0.2, 0.09, 1.0, 2, 1, 2], [0.17, 0.085, 1.02, 2, 1, 0]],
    [[-0.31, -0.07, 0.9, 0, 1, 1], [-0.03, -0.03, 1.06, 1, 1, 2], [0.17, -0.03, 1.02, 1, -1, 0], [0.32, -0.075, 0.9, 0, -1, 2], [-0.16, 0.085, 1.0, 2, 1, 0], [0.09, 0.1, 0.98, 2, -1, 1]],
  ][sc];
  if (sc) for (const q of LAY) if (q[3] === 1) couch(mid + W * (q[0] - 0.11), W * 0.22, by + H * (q[1] + 0.03));
  if (sc === 0) {
  g.fillStyle = '#8c5a48';
  g.fillRect(mid - W * 0.16, by - H * 0.035, W * 0.34, H * 0.035);
  g.fillStyle = '#d0a85c';
  g.fillRect(mid - W * 0.16, by - H * 0.035, W * 0.34, H * 0.006);
  g.fillStyle = 'rgba(40,30,20,0.3)';
  g.fillRect(mid - W * 0.16, by, W * 0.34, H * 0.008);
  }
  const hands = LAY.map((q, i) => tapFigure(g, R, mid + W * q[0], by + H * q[1], fs * q[2], C(i), q[3], q[4], q[5]));
  // 后头站着的那个撑一把伞
  if (sc % 2 === 0) {
  const [ux, uy] = hands[sc ? 3 : 0];
  g.strokeStyle = '#7c6240';
  g.lineWidth = W * 0.008;
  g.beginPath();
  g.moveTo(ux, uy + H * 0.02);
  g.lineTo(ux + W * 0.05, uy - H * 0.2);
  g.stroke();
  const px = ux + W * 0.05;
  const py = uy - H * 0.2;
  const ug = g.createLinearGradient(px - W * 0.2, 0, px + W * 0.2, 0);
  ug.addColorStop(0, pal.tent[1]);
  ug.addColorStop(0.5, pal.tent[0]);
  ug.addColorStop(1, pal.tentDark);
  g.fillStyle = ug;
  g.beginPath();
  g.moveTo(px - W * 0.2, py + H * 0.03);
  g.quadraticCurveTo(px - W * 0.04, py - H * 0.06, px, py - H * 0.05);
  g.quadraticCurveTo(px + W * 0.12, py - H * 0.04, px + W * 0.2, py + H * 0.035);
  g.quadraticCurveTo(px, py + H * 0.008, px - W * 0.2, py + H * 0.03);
  g.fill();
  g.strokeStyle = pal.tentDark;
  g.lineWidth = W * 0.004;
  for (let k = 0; k <= 8; k++) {
    g.beginPath();
    g.moveTo(px, py - H * 0.05);
    g.lineTo(px - W * 0.2 + (k / 8) * W * 0.4, py + H * 0.032 - Math.sin((k / 8) * Math.PI) * H * 0.018);
    g.stroke();
  }
  }
  // 前景：一只大瓷瓶、矮几上的果盘、一只香炉冒着烟
  const jar = (x, y, r) => {
    const jg = g.createLinearGradient(x - r, 0, x + r, 0);
    jg.addColorStop(0, '#f8f5ec');
    jg.addColorStop(0.6, '#dfe2e2');
    jg.addColorStop(1, '#98a4b0');
    g.fillStyle = 'rgba(40,44,26,0.3)';
    ell(g, x + r * 0.4, y, r * 1.3, r * 0.22);
    g.fillStyle = jg;
    g.beginPath();
    g.moveTo(x - r * 0.45, y);
    g.bezierCurveTo(x - r * 1.3, y - r * 0.9, x - r * 1.1, y - r * 2.2, x - r * 0.4, y - r * 2.5);
    g.lineTo(x - r * 0.5, y - r * 2.9);
    g.lineTo(x + r * 0.5, y - r * 2.9);
    g.lineTo(x + r * 0.4, y - r * 2.5);
    g.bezierCurveTo(x + r * 1.1, y - r * 2.2, x + r * 1.3, y - r * 0.9, x + r * 0.45, y);
    g.closePath();
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = '#4c6ca8';
    g.lineWidth = r * 0.08;
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.arc(x + (R() - 0.5) * r * 1.6, y - r * (0.5 + R() * 1.7), r * (0.2 + R() * 0.2), R() * 6, R() * 6 + 4);
      g.stroke();
    }
    g.fillStyle = '#4c6ca8';
    g.fillRect(x - r * 1.3, y - r * 2.55, r * 2.6, r * 0.08);
    g.fillRect(x - r * 1.3, y - r * 0.25, r * 2.6, r * 0.08);
    g.restore();
    g.fillStyle = 'rgba(255,255,255,0.7)';
    ell(g, x - r * 0.45, y - r * 1.7, r * 0.12, r * 0.5, 0.15);
  };
  jar(W * (side < 0 ? 0.84 : 0.16), H * 0.9, W * 0.038);
  jar(W * (side < 0 ? 0.74 : 0.26), H * 0.915, W * 0.024);
  const kx = W * (side < 0 ? 0.2 : 0.8);
  const ky = H * 0.905;
  g.fillStyle = '#6c4634';
  g.fillRect(kx - W * 0.09, ky, W * 0.18, H * 0.007);
  g.fillRect(kx - W * 0.08, ky, W * 0.012, H * 0.03);
  g.fillRect(kx + W * 0.068, ky, W * 0.012, H * 0.03);
  g.fillStyle = '#c8b078';
  g.beginPath();
  g.ellipse(kx, ky - H * 0.004, W * 0.06, H * 0.012, 0, 0, Math.PI);
  g.fill();
  for (let k = 0; k < 7; k++) {
    const fx = kx + (k - 3) * W * 0.014;
    const fy = ky - H * (0.01 + (k % 2) * 0.008 + (3 - Math.abs(k - 3)) * 0.003);
    g.fillStyle = ['#d88860', '#e4c070', '#c87060', '#9cb060'][k % 4];
    ell(g, fx, fy, W * 0.014, W * 0.014);
    g.fillStyle = 'rgba(255,255,240,0.5)';
    ell(g, fx - W * 0.004, fy - W * 0.005, W * 0.004, W * 0.003);
  }
  // 地上的花草
  for (let i = 0; i < 90; i++) {
    const fx = m + R() * (W - 2 * m);
    const fy = H - m - R() ** 2 * H * 0.09;
    g.fillStyle = pal.leaf[i % 3];
    ell(g, fx, fy + H * 0.006, W * 0.016, H * 0.003, R() * 3);
    ell(g, fx + W * 0.008, fy + H * 0.004, W * 0.013, H * 0.003, R() * 3);
    if (i % 2) flower(g, fx, fy, W * (0.008 + R() * 0.007), pal.flower[i % pal.flower.length], '#e8d28a');
  }
  g.restore();
}

/**
 * 一幅半身像（竖幅）：四分之三侧面，光从脸朝的那一边来，靠耳朵的半边脸从太阳穴到下颌一片软影；
 * 先铺明暗再勾五官（西法），眼睛有上眼睑线和一点高光，鼻底、唇下各一块暗；颈是圆的，领口压一圈影；肩是溜的；
 * 袍上团花、领边、纽襻，袖口露一只手。四幅的脸型、年纪、朝向、冠饰都不一样。画的是谁没有记载，是我配的
 */
function portraitTall(g, W, H, v) {
  const P = [
    { robe: '#8a3c44', dark: '#3a141c', lite: '#b8686c', trim: '#d0b878', t: -1, man: false, wf: 0.96, cf: 1.0, skin: '#ecd2b8', age: 0, bg: ['#9a9474', '#565440'] },
    { robe: '#34507a', dark: '#14223a', lite: '#6484b0', trim: '#c0b8a0', t: 1, man: true, wf: 1.06, cf: 1.08, skin: '#e4c6a8', age: 2, bg: ['#968a70', '#524a3c'] },
    { robe: '#b0903c', dark: '#5a4414', lite: '#d8b868', trim: '#44648c', t: -1, man: false, wf: 1.04, cf: 0.94, skin: '#e8cdb2', age: 1, bg: ['#8a9484', '#485048'] },
    { robe: '#3f6a5a', dark: '#18342c', lite: '#74a090', trim: '#d0a898', t: 1, man: true, wf: 0.98, cf: 1.0, skin: '#e0c0a0', age: 0, bg: ['#9a8c78', '#544a40'] },
  ][v];
  const R = rng(190 + v);
  // 地子：光来的那边亮一点，匀匀地暗到另一边，不要斑
  const bg = g.createRadialGradient(W * (0.5 + P.t * 0.3), H * 0.3, 0, W * 0.5, H * 0.5, H * 0.8);
  bg.addColorStop(0, P.bg[0]);
  bg.addColorStop(1, P.bg[1]);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const f = W * 0.235; // 半张脸高
  const cx = W * (0.5 - P.t * 0.02);
  const cy = H * 0.34;
  const sy = cy + f * 1.32; // 肩线
  g.save();
  g.translate(cx, 0);
  g.scale(P.t, 1); // 以下都按"脸朝右、光从右来"画
  // 身子：溜肩，近的一边肩宽、远的一边窄
  const body = () => {
    g.beginPath();
    // 肩线：从领根先平着出去，到肩头转折落下来，底下是上臂
    g.moveTo(-W * 0.5, H);
    g.lineTo(-W * 0.47, sy + H * 0.2);
    g.bezierCurveTo(-W * 0.47, sy + H * 0.09, -W * 0.42, sy + H * 0.04, -W * 0.3, sy + H * 0.022);
    g.lineTo(-W * 0.1, sy - f * 0.14);
    g.lineTo(W * 0.1, sy - f * 0.14);
    g.lineTo(W * 0.24, sy + H * 0.02);
    g.bezierCurveTo(W * 0.34, sy + H * 0.036, W * 0.38, sy + H * 0.09, W * 0.385, sy + H * 0.2);
    g.lineTo(W * 0.41, H);
    g.closePath();
  };
  body();
  const rg = g.createLinearGradient(-W * 0.5, 0, W * 0.5, 0);
  rg.addColorStop(0, P.dark);
  rg.addColorStop(0.45, P.robe);
  rg.addColorStop(0.85, P.lite);
  rg.addColorStop(1, P.robe);
  g.fillStyle = rg;
  g.fill();
  g.save();
  body();
  g.clip();
  // 团花：暗花，随着身子的明暗走
  for (let j = 0; j < 4; j++) for (let i = -2; i <= 2; i++) {
    const x = i * W * 0.24 + (j % 2) * W * 0.12;
    const y = sy + H * (0.1 + j * 0.13);
    g.strokeStyle = P.trim;
    g.globalAlpha = 0.3;
    g.lineWidth = W * 0.006;
    g.beginPath();
    g.arc(x, y, W * 0.06, 0, Math.PI * 2);
    g.stroke();
    for (let k = 0; k < 8; k++) {
      g.fillStyle = P.trim;
      ell(g, x + Math.cos(k * 0.785) * W * 0.032, y + Math.sin(k * 0.785) * W * 0.032, W * 0.016, W * 0.008, k * 0.785);
    }
    g.globalAlpha = 1;
  }
  // 暗面把团花一起压下去（团花不是平贴的）
  const dkG = g.createLinearGradient(-W * 0.5, 0, W * 0.05, 0);
  dkG.addColorStop(0, 'rgba(14,8,8,0.72)');
  dkG.addColorStop(1, 'rgba(14,8,8,0)');
  g.fillStyle = dkG;
  g.fillRect(-W * 0.6, sy - f * 0.2, W * 0.7, H);
  // 衣褶：从肩往下几道长褶，一道暗、旁边压一道亮棱；上臂和身子之间一道腋下的暗线
  g.filter = `blur(${W * 0.014}px)`;
  for (const [ax, ay, bx, by, w, dk] of [[-0.31, 0.1, -0.36, 0.6, 0.05, 1], [0.25, 0.1, 0.28, 0.6, 0.04, 1], [-0.2, 0.07, -0.22, 0.6, 0.06, 1], [-0.05, 0.12, -0.1, 0.6, 0.05, 1], [0.12, 0.1, 0.16, 0.6, 0.04, 1], [-0.13, 0.08, -0.16, 0.6, 0.035, 0], [0.03, 0.1, 0.02, 0.6, 0.035, 0], [0.19, 0.08, 0.22, 0.6, 0.03, 0], [-0.4, 0.06, -0.43, 0.3, 0.03, 0]]) {
    g.strokeStyle = dk ? P.dark : P.lite;
    g.globalAlpha = dk ? 0.9 : 0.75;
    g.lineWidth = W * w;
    g.beginPath();
    g.moveTo(W * ax, sy + H * ay);
    g.lineTo(W * bx, sy + H * by);
    g.stroke();
  }
  g.filter = 'none';
  g.globalAlpha = 1;
  // 大襟的镶边和三颗纽襻
  g.strokeStyle = P.trim;
  g.lineWidth = W * 0.04;
  g.beginPath();
  g.moveTo(0, sy + f * 0.12);
  g.bezierCurveTo(W * 0.04, sy + H * 0.08, -W * 0.2, sy + H * 0.12, -W * 0.36, sy + H * 0.26);
  g.stroke();
  g.strokeStyle = 'rgba(30,20,16,0.5)';
  g.lineWidth = W * 0.006;
  g.beginPath();
  g.moveTo(0, sy + f * 0.12 + W * 0.024);
  g.bezierCurveTo(W * 0.04, sy + H * 0.08 + W * 0.024, -W * 0.2, sy + H * 0.12 + W * 0.024, -W * 0.36, sy + H * 0.26 + W * 0.024);
  g.stroke();
  for (const [bx, by] of [[0.0, 0.03], [-0.1, 0.1], [-0.27, 0.19]]) {
    g.fillStyle = '#e8d490';
    ell(g, W * bx, sy + H * by, W * 0.016, W * 0.016);
    g.fillStyle = 'rgba(255,255,240,0.8)';
    ell(g, W * bx + W * 0.005, sy + H * by - W * 0.005, W * 0.005, W * 0.005);
    g.strokeStyle = '#3a2a20';
    g.lineWidth = W * 0.006;
    g.beginPath();
    g.moveTo(W * bx - W * 0.05, sy + H * by + W * 0.01);
    g.lineTo(W * bx - W * 0.016, sy + H * by);
    g.stroke();
  }
  // 袖口和一只手（搭在身前，捏着一方帕子 / 一柄折扇）
  const hx = W * 0.12;
  const hy = H * 0.9;
  // 袖：从肩头连下来的一只筒，弯过肘到身前，袖口包住手腕
  const slv = g.createLinearGradient(0, hy - H * 0.2, 0, hy + H * 0.06);
  slv.addColorStop(0, P.robe);
  slv.addColorStop(0.5, P.lite);
  slv.addColorStop(1, P.dark);
  g.fillStyle = slv;
  g.beginPath();
  g.moveTo(-W * 0.47, sy + H * 0.16);
  g.bezierCurveTo(-W * 0.5, hy - H * 0.06, -W * 0.36, hy - H * 0.075, -W * 0.18, hy - H * 0.055);
  g.lineTo(-W * 0.2, hy + H * 0.035);
  g.bezierCurveTo(-W * 0.4, hy + H * 0.06, -W * 0.52, hy + H * 0.05, -W * 0.5, H);
  g.lineTo(-W * 0.6, H);
  g.lineTo(-W * 0.6, sy + H * 0.16);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(16,10,8,0.7)';
  g.lineWidth = W * 0.012;
  g.beginPath();
  g.moveTo(-W * 0.3, sy + H * 0.14);
  g.bezierCurveTo(-W * 0.33, hy - H * 0.14, -W * 0.3, hy - H * 0.085, -W * 0.18, hy - H * 0.06);
  g.stroke();
  g.fillStyle = P.trim;
  g.beginPath();
  g.moveTo(-W * 0.2, hy - H * 0.05);
  g.quadraticCurveTo(-W * 0.02, hy - H * 0.075, W * 0.04, hy - H * 0.03);
  g.lineTo(W * 0.02, hy + H * 0.045);
  g.quadraticCurveTo(-W * 0.06, hy + H * 0.02, -W * 0.22, hy + H * 0.03);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(30,20,16,0.35)';
  g.fillRect(-W * 0.24, hy + H * 0.02, W * 0.3, H * 0.02);
  const hg = g.createLinearGradient(0, hy - H * 0.04, 0, hy + H * 0.05);
  hg.addColorStop(0, P.skin);
  hg.addColorStop(1, '#b08868');
  g.fillStyle = hg;
  ell(g, hx - W * 0.02, hy, W * 0.085, H * 0.026, 0.12);
  for (let k = 0; k < 4; k++) {
    g.fillStyle = hg;
    ell(g, hx + W * 0.075, hy - H * 0.014 + k * H * 0.011, W * 0.055, H * 0.0065, 0.1 + k * 0.05);
    g.strokeStyle = 'rgba(120,80,60,0.5)';
    g.lineWidth = W * 0.003;
    g.beginPath();
    g.moveTo(hx + W * 0.03, hy - H * 0.008 + k * H * 0.011);
    g.lineTo(hx + W * 0.125, hy - H * 0.004 + k * H * 0.0125);
    g.stroke();
  }
  if (P.man) {
    g.fillStyle = '#5a4630';
    g.beginPath();
    g.moveTo(hx + W * 0.02, hy + H * 0.012);
    g.lineTo(hx + W * 0.3, hy - H * 0.075);
    g.lineTo(hx + W * 0.32, hy - H * 0.06);
    g.lineTo(hx + W * 0.04, hy + H * 0.028);
    g.fill();
  } else {
    g.fillStyle = '#ece6d8';
    g.beginPath();
    g.moveTo(hx + W * 0.04, hy + H * 0.02);
    g.quadraticCurveTo(hx + W * 0.16, hy + H * 0.05, hx + W * 0.1, hy + H * 0.12);
    g.lineTo(hx - W * 0.04, hy + H * 0.12);
    g.quadraticCurveTo(hx + W * 0.02, hy + H * 0.06, hx, hy + H * 0.02);
    g.fill();
  }
  g.restore();
  // 颈：圆柱，远的一边亮、近的一边暗；下巴底下一片影；领口一圈立领
  const ng = g.createLinearGradient(-f * 0.45, 0, f * 0.5, 0);
  ng.addColorStop(0, '#8c6248');
  ng.addColorStop(0.55, P.skin);
  ng.addColorStop(1, '#c09878');
  g.fillStyle = ng;
  g.fillRect(-f * 0.3, cy + f * 0.6, f * 0.64, sy - f * 0.12 - (cy + f * 0.6));
  const cs = g.createLinearGradient(0, cy + f * 0.8, 0, cy + f * 1.35);
  cs.addColorStop(0, 'rgba(70,40,28,0.7)');
  cs.addColorStop(1, 'rgba(70,40,28,0)');
  g.fillStyle = cs;
  g.fillRect(-f * 0.3, cy + f * 0.8, f * 0.64, sy - f * 0.12 - (cy + f * 0.8));
  g.fillStyle = P.trim;
  g.beginPath();
  g.moveTo(-f * 0.5, sy - f * 0.3);
  g.quadraticCurveTo(0, sy + f * 0.02, f * 0.52, sy - f * 0.34);
  g.lineTo(f * 0.56, sy - f * 0.02);
  g.quadraticCurveTo(0, sy + f * 0.36, -f * 0.56, sy + f * 0.02);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(30,20,16,0.3)';
  g.beginPath();
  g.moveTo(-f * 0.5, sy - f * 0.3);
  g.quadraticCurveTo(-f * 0.2, sy - f * 0.1, 0, sy - f * 0.08);
  g.lineTo(0, sy + f * 0.2);
  g.quadraticCurveTo(-f * 0.3, sy + f * 0.16, -f * 0.56, sy + f * 0.02);
  g.fill();
  // 头
  g.translate(0, cy);
  g.scale(P.wf, P.cf);
  // 后脑的头发
  g.fillStyle = '#1c1614';
  ell(g, -f * 0.22, -f * 0.2, f * 0.82, f * 0.95);
  const face = () => {
    g.beginPath();
    g.moveTo(-f * 0.05, -f);
    g.bezierCurveTo(f * 0.6, -f * 0.96, f * 0.78, -f * 0.45, f * 0.73, -f * 0.08);
    g.bezierCurveTo(f * 0.7, f * 0.08, f * 0.78, f * 0.28, f * 0.69, f * 0.46);
    g.bezierCurveTo(f * 0.6, f * 0.78, f * 0.42, f * 1.0, f * 0.2, f * 1.02);
    g.bezierCurveTo(-f * 0.2, f * 1.04, -f * 0.58, f * 0.76, -f * 0.7, f * 0.3);
    g.bezierCurveTo(-f * 0.8, -f * 0.1, -f * 0.7, -f * 0.9, -f * 0.05, -f);
    g.closePath();
  };
  // 耳（在脸后头）
  g.fillStyle = '#c89c80';
  ell(g, -f * 0.72, f * 0.08, f * 0.12, f * 0.24, 0.1);
  g.fillStyle = 'rgba(90,50,36,0.5)';
  ell(g, -f * 0.7, f * 0.08, f * 0.05, f * 0.14, 0.1);
  if (!P.man) {
    g.fillStyle = '#e8e4d8';
    ell(g, -f * 0.72, f * 0.42, f * 0.05, f * 0.07);
    g.fillStyle = '#78a890';
    ell(g, -f * 0.72, f * 0.56, f * 0.04, f * 0.06);
  }
  face();
  g.fillStyle = P.skin;
  g.fill();
  g.save();
  face();
  g.clip();
  g.filter = `blur(${f * 0.09}px)`;
  // 从太阳穴到下颌的一片软影
  g.fillStyle = 'rgba(96,54,38,0.78)';
  g.beginPath();
  g.moveTo(-f * 0.9, -f * 1.1);
  g.lineTo(-f * 0.3, -f * 1.1);
  g.bezierCurveTo(-f * 0.42, -f * 0.4, -f * 0.36, f * 0.2, -f * 0.1, f * 0.7);
  g.bezierCurveTo(-f * 0.05, f * 0.95, f * 0.2, f * 1.0, f * 0.3, f * 1.2);
  g.lineTo(-f * 0.9, f * 1.2);
  g.fill();
  // 远的一边颧骨外头收一点暗（转过去的面）
  g.fillStyle = 'rgba(130,84,62,0.35)';
  ell(g, f * 0.86, f * 0.1, f * 0.16, f * 0.8);
  // 额头、颧骨、下巴的亮
  g.fillStyle = 'rgba(255,246,230,0.5)';
  ell(g, f * 0.25, -f * 0.58, f * 0.3, f * 0.16);
  ell(g, f * 0.46, f * 0.2, f * 0.14, f * 0.1);
  ell(g, f * 0.24, f * 0.84, f * 0.1, f * 0.06);
  // 腮红
  g.fillStyle = `rgba(214,116,104,${P.man ? 0.16 : 0.3})`;
  ell(g, -f * 0.12, f * 0.32, f * 0.2, f * 0.14);
  ell(g, f * 0.52, f * 0.3, f * 0.1, f * 0.12);
  // 眼窝、鼻侧、鼻底、唇下的暗
  g.fillStyle = 'rgba(110,68,50,0.4)';
  ell(g, -f * 0.16, -f * 0.16, f * 0.2, f * 0.09);
  ell(g, f * 0.52, -f * 0.16, f * 0.12, f * 0.08);
  g.beginPath();
  g.moveTo(f * 0.22, -f * 0.18);
  g.lineTo(f * 0.3, -f * 0.2);
  g.lineTo(f * 0.3, f * 0.3);
  g.lineTo(f * 0.14, f * 0.3);
  g.fill();
  ell(g, f * 0.3, f * 0.38, f * 0.14, f * 0.045);
  ell(g, f * 0.27, f * 0.74, f * 0.12, f * 0.04);
  g.filter = `blur(${f * 0.02}px)`;
  // 鼻梁的亮棱、鼻头的一点高光
  g.strokeStyle = 'rgba(255,248,236,0.7)';
  g.lineWidth = f * 0.05;
  g.beginPath();
  g.moveTo(f * 0.36, -f * 0.12);
  g.quadraticCurveTo(f * 0.4, f * 0.1, f * 0.42, f * 0.22);
  g.stroke();
  g.fillStyle = 'rgba(255,252,244,0.85)';
  ell(g, f * 0.42, f * 0.24, f * 0.035, f * 0.03);
  g.filter = 'none';
  // 鼻翼和鼻孔
  g.strokeStyle = 'rgba(100,58,42,0.75)';
  g.lineWidth = f * 0.022;
  g.beginPath();
  g.moveTo(f * 0.2, f * 0.26);
  g.quadraticCurveTo(f * 0.2, f * 0.36, f * 0.3, f * 0.34);
  g.quadraticCurveTo(f * 0.4, f * 0.38, f * 0.5, f * 0.32);
  g.quadraticCurveTo(f * 0.54, f * 0.26, f * 0.5, f * 0.2);
  g.stroke();
  g.fillStyle = 'rgba(70,36,26,0.7)';
  ell(g, f * 0.3, f * 0.335, f * 0.035, f * 0.018, 0.2);
  // 眼：眼白、虹膜、瞳仁、高光，上眼睑一道重线，下眼睑一道淡线
  for (const [ex, w] of [[-f * 0.16, f * 0.19], [f * 0.52, f * 0.125]]) {
    const ey = -f * 0.12;
    g.fillStyle = '#efe8dc';
    g.beginPath();
    g.moveTo(ex - w, ey + f * 0.01);
    g.quadraticCurveTo(ex, ey - f * 0.1, ex + w, ey);
    g.quadraticCurveTo(ex, ey + f * 0.075, ex - w, ey + f * 0.01);
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = '#4a2e1c';
    ell(g, ex + w * 0.15, ey - f * 0.012, f * 0.068, f * 0.068);
    g.fillStyle = '#120c0a';
    ell(g, ex + w * 0.15, ey - f * 0.012, f * 0.032, f * 0.032);
    g.fillStyle = 'rgba(60,36,26,0.4)';
    g.fillRect(ex - w, ey - f * 0.1, w * 2, f * 0.06);
    g.restore();
    g.fillStyle = '#fffdf6';
    ell(g, ex + w * 0.15 + f * 0.022, ey - f * 0.034, f * 0.014, f * 0.014);
    g.strokeStyle = '#2a1a14';
    g.lineWidth = f * 0.026;
    g.beginPath();
    g.moveTo(ex - w * 1.05, ey + f * 0.012);
    g.quadraticCurveTo(ex, ey - f * 0.105, ex + w * 1.02, ey - f * 0.004);
    g.stroke();
    g.strokeStyle = 'rgba(120,76,58,0.6)';
    g.lineWidth = f * 0.012;
    g.beginPath();
    g.moveTo(ex - w * 0.8, ey - f * 0.085);
    g.quadraticCurveTo(ex, ey - f * 0.165, ex + w * 0.9, ey - f * 0.07);
    g.stroke();
    g.beginPath();
    g.moveTo(ex - w * 0.8, ey + f * 0.045);
    g.quadraticCurveTo(ex, ey + f * 0.09, ex + w * 0.9, ey + f * 0.02);
    g.stroke();
    // 眉
    g.strokeStyle = P.man ? '#2a1e18' : '#3a2a22';
    g.lineWidth = f * (P.man ? 0.05 : 0.032);
    g.beginPath();
    g.moveTo(ex - w * 1.15, ey - f * 0.2);
    g.quadraticCurveTo(ex, ey - f * (P.man ? 0.3 : 0.33), ex + w * 1.15, ey - f * 0.22);
    g.stroke();
    if (P.age) {
      g.strokeStyle = 'rgba(110,70,52,0.4)';
      g.lineWidth = f * 0.014;
      g.beginPath();
      g.moveTo(ex - w * 0.7, ey + f * 0.1);
      g.quadraticCurveTo(ex, ey + f * 0.16, ex + w * 0.8, ey + f * 0.08);
      g.stroke();
    }
  }
  if (P.age > 1) {
    g.strokeStyle = 'rgba(110,70,52,0.45)';
    g.lineWidth = f * 0.016;
    g.beginPath();
    g.moveTo(f * 0.16, f * 0.34);
    g.quadraticCurveTo(f * 0.04, f * 0.5, f * 0.06, f * 0.66);
    g.moveTo(f * 0.52, f * 0.36);
    g.quadraticCurveTo(f * 0.58, f * 0.5, f * 0.52, f * 0.64);
    g.stroke();
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      g.moveTo(-f * 0.2, -f * (0.62 + k * 0.1));
      g.quadraticCurveTo(f * 0.2, -f * (0.66 + k * 0.1), f * 0.56, -f * (0.6 + k * 0.1));
      g.stroke();
    }
  }
  // 口：上唇深、下唇浅带一点高光，口缝一道暗线
  g.fillStyle = P.man ? '#a05848' : '#b84a40';
  g.beginPath();
  g.moveTo(f * 0.06, f * 0.57);
  g.quadraticCurveTo(f * 0.2, f * 0.5, f * 0.28, f * 0.53);
  g.quadraticCurveTo(f * 0.36, f * 0.5, f * 0.46, f * 0.57);
  g.quadraticCurveTo(f * 0.28, f * 0.6, f * 0.06, f * 0.57);
  g.fill();
  g.fillStyle = P.man ? '#b87060' : '#d0685c';
  g.beginPath();
  g.moveTo(f * 0.08, f * 0.58);
  g.quadraticCurveTo(f * 0.28, f * 0.7, f * 0.45, f * 0.58);
  g.quadraticCurveTo(f * 0.28, f * 0.6, f * 0.08, f * 0.58);
  g.fill();
  g.fillStyle = 'rgba(255,240,230,0.55)';
  ell(g, f * 0.3, f * 0.615, f * 0.05, f * 0.014);
  g.strokeStyle = '#4c2018';
  g.lineWidth = f * 0.014;
  g.beginPath();
  g.moveTo(f * 0.05, f * 0.572);
  g.quadraticCurveTo(f * 0.28, f * 0.6, f * 0.47, f * 0.572);
  g.stroke();
  if (P.man && P.age > 1) {
    // 八字须
    g.strokeStyle = 'rgba(40,30,26,0.75)';
    g.lineWidth = f * 0.03;
    g.beginPath();
    g.moveTo(f * 0.28, f * 0.46);
    g.quadraticCurveTo(f * 0.1, f * 0.48, 0, f * 0.64);
    g.moveTo(f * 0.3, f * 0.46);
    g.quadraticCurveTo(f * 0.46, f * 0.48, f * 0.52, f * 0.64);
    g.stroke();
  }
  g.restore();
  // 冠饰
  if (P.man) {
    // 暖帽：一圈翻上去的黑绒帽檐，红缨帽顶，顶上一颗顶珠
    g.fillStyle = '#a8322c';
    g.beginPath();
    g.moveTo(-f * 0.8, -f * 0.74);
    g.quadraticCurveTo(-f * 0.1, -f * 1.7, f * 0.72, -f * 0.8);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(80,16,14,0.6)';
    g.lineWidth = f * 0.012;
    for (let k = 0; k < 22; k++) {
      g.beginPath();
      g.moveTo(-f * 0.06, -f * 1.26);
      g.lineTo(-f * 0.8 + (k / 21) * f * 1.52, -f * 0.76);
      g.stroke();
    }
    const bg2 = g.createLinearGradient(-f, 0, f, 0);
    bg2.addColorStop(0, '#0e0c0c');
    bg2.addColorStop(0.7, '#2e2a2a');
    bg2.addColorStop(1, '#161414');
    g.fillStyle = bg2;
    g.beginPath();
    g.moveTo(-f * 0.98, -f * 0.5);
    g.quadraticCurveTo(-f * 0.1, -f * 0.84, f * 0.86, -f * 0.6);
    g.lineTo(f * 0.8, -f * 0.94);
    g.quadraticCurveTo(-f * 0.1, -f * 1.2, -f * 0.92, -f * 0.86);
    g.closePath();
    g.fill();
    g.fillStyle = '#d8c070';
    ell(g, -f * 0.06, -f * 1.3, f * 0.07, f * 0.08);
    g.fillStyle = '#f4ecc0';
    ell(g, -f * 0.04, -f * 1.33, f * 0.02, f * 0.025);
  } else {
    // 头发：中分往后梳，贴着额头一道发际；头顶一座钿子，缀花和珠
    g.fillStyle = '#1c1614';
    g.beginPath();
    g.moveTo(-f * 0.76, f * 0.0);
    g.bezierCurveTo(-f * 0.9, -f * 0.8, -f * 0.4, -f * 1.14, f * 0.1, -f * 1.08);
    g.bezierCurveTo(f * 0.5, -f * 1.04, f * 0.74, -f * 0.7, f * 0.74, -f * 0.36);
    g.bezierCurveTo(f * 0.6, -f * 0.66, f * 0.44, -f * 0.76, f * 0.28, -f * 0.8);
    g.bezierCurveTo(-f * 0.1, -f * 0.72, -f * 0.5, -f * 0.5, -f * 0.6, -f * 0.1);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(120,110,120,0.45)';
    g.lineWidth = f * 0.02;
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      g.moveTo(f * 0.26, -f * (0.84 + k * 0.045));
      g.quadraticCurveTo(-f * 0.3, -f * (0.82 + k * 0.05), -f * (0.62 + k * 0.03), -f * 0.3);
      g.stroke();
    }
    g.fillStyle = '#16100e';
    g.beginPath();
    g.moveTo(-f * 0.7, -f * 0.9);
    g.quadraticCurveTo(-f * 0.1, -f * 1.62, f * 0.6, -f * 0.96);
    g.quadraticCurveTo(-f * 0.05, -f * 1.2, -f * 0.7, -f * 0.9);
    g.fill();
    const fc = [['#d05860', '#f0b0b0'], ['#e8d080', '#f8f0c0'], ['#6890c0', '#c0d8f0']];
    for (let k = 0; k < 7; k++) {
      const a = Math.PI * (0.16 + (k / 6) * 0.66);
      const x = -f * 0.05 - Math.cos(a) * f * 0.6;
      const y = -f * 0.82 - Math.sin(a) * f * 0.5;
      flower(g, x, y, f * (k === 3 ? 0.12 : 0.085), fc[(k + v) % 3][0], fc[(k + v) % 3][1], 6);
      g.fillStyle = '#f4f0e6';
      ell(g, x + f * 0.1, y + f * 0.08, f * 0.022, f * 0.022);
    }
  }
  g.restore();
  // 颗粒：绢地上的细纹，很淡
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${R() > 0.5 ? '255,250,235' : '20,14,10'},0.035)`;
    g.fillRect(R() * W, R() * H, W * 0.012, 1);
  }
}
/** 四幅挂毯单占一张大图（一排四幅，每幅 768 × 1280）：人物要有脸有衣褶，图集里的一小格不够画 */
export function makeTapestries(W = 768, H = 1280) {
  const [cv, g] = [document.createElement('canvas'), null];
  cv.width = W * 4;
  cv.height = H * 2; // 上一排四幅挂毯，下一排四幅半身像
  const ctx = cv.getContext('2d');
  const t = document.createElement('canvas');
  t.width = W;
  t.height = H;
  const tg = t.getContext('2d');
  const BP = [
    { edge: '#3c2c3c', sky: ['#9cbcdc', '#f3e6cf'], hill: '#b9c9d2', hill2: '#9cb4a8', ground: ['#c6cea4', '#a9b47c', '#6f7c48'], leaf: ['#3f6440', '#6c9058', '#a8bc7c'], tent: ['#d08c90', '#f0e4cc'], tentDark: '#9c5c64', robe: ['#e0a0a4', '#86a6c8', '#e8d090', '#c0a4cc', '#ece8dc', '#9cc0a8'], dark: ['#a05860', '#44628c', '#a48440', '#7a5c8c', '#a09884', '#587c64'], flower: ['#e58a94', '#f4f0e6', '#9ab6dc'] },
    { edge: '#2c3850', sky: ['#a8c8e4', '#f6ead4'], hill: '#c2cfd0', hill2: '#a4b8a8', ground: ['#cccc9c', '#b2ae78', '#767444'], leaf: ['#44684a', '#70945c', '#b0c080'], tent: ['#7c9cc4', '#eee6d2'], tentDark: '#4c6c90', robe: ['#e8cc84', '#d8949a', '#8cae9e', '#ece8de', '#b49cc4', '#88a8cc'], dark: ['#a08440', '#9c5860', '#4c7060', '#a09884', '#70588c', '#48648c'], flower: ['#f0c070', '#f4f0e6', '#e0909c'] },
    { edge: '#3c3424', sky: ['#98bcdc', '#f0e2c8'], hill: '#b2c4cc', hill2: '#98b0a4', ground: ['#c0cc9c', '#a2b078', '#687848'], leaf: ['#3c6240', '#689058', '#a4b87c'], tent: ['#d8b468', '#f0e6cc'], tentDark: '#a08440', robe: ['#88a8cc', '#e0a0a4', '#ece8dc', '#e0c880', '#9cbca4', '#c4a0c8'], dark: ['#48688c', '#a05c64', '#a09884', '#a08440', '#587c64', '#7c5c88'], flower: ['#e890a0', '#f0e8a0', '#a4bce0'] },
    { edge: '#402c2c', sky: ['#a4c4de', '#f4e8d2'], hill: '#bccacc', hill2: '#a0b4a8', ground: ['#c8ca9a', '#aeb07a', '#707844'], leaf: ['#426644', '#6c905a', '#acbc7e'], tent: ['#b494b8', '#efe6d4'], tentDark: '#7c5c84', robe: ['#ece8dc', '#dc989e', '#84a4c4', '#e4cc84', '#cca0ae', '#98bca0'], dark: ['#a09884', '#9c5862', '#44648c', '#a48844', '#8c5c68', '#547860'], flower: ['#d898c0', '#f4f0e6', '#f0c878'] },
  ];
  BP.forEach((pal, i) => {
    tg.clearRect(0, 0, W, H);
    boucherTall(tg, W, H, 11 + i * 13, pal, i);
    // 织物：竖向的细棱（挂毯的纬线是横着织、挂起来成竖棱），很淡；再撒一层细颗粒
    tg.fillStyle = 'rgba(40,30,20,0.05)';
    for (let x = 0; x < W; x += 3) tg.fillRect(x, 0, 1, H);
    const im = tg.getImageData(0, 0, W, H);
    const d = im.data;
    const R = rng(400 + i);
    for (let k = 0; k < d.length; k += 4) {
      const nz = (R() - 0.5) * 14;
      d[k] = Math.max(0, Math.min(255, d[k] * 0.95 + 9 + nz));
      d[k + 1] = Math.max(0, Math.min(255, d[k + 1] * 0.95 + 8 + nz));
      d[k + 2] = Math.max(0, Math.min(255, d[k + 2] * 0.95 + 6 + nz));
    }
    tg.putImageData(im, 0, 0);
    ctx.drawImage(t, i * W, 0);
  });
  for (let i = 0; i < 4; i++) {
    tg.clearRect(0, 0, W, H);
    portraitTall(tg, W, H, i);
    tg.globalCompositeOperation = 'screen';
    tg.fillStyle = 'rgba(120,110,90,0.35)';
    tg.fillRect(0, 0, W, H);
    tg.globalCompositeOperation = 'source-over';
    ctx.drawImage(t, i * W, H);
  }
  return finish(cv);
}
/** 通景画的一间墙：画出来的两根柱子、一道券、一带栏杆，栏杆外头是园子 —— 天、远山、树、一座亭子。画的什么档案没说（仿倦勤斋通景画的路数），是我配的 */
function tongjingWall(g, S, v = 0) {
  const R = rng(41 + v * 17);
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
  // 树分三层：最远一层发蓝发淡（隔着空气），中间一层，近处一层最深
  for (let i = 0; i < 11; i++) mass(g, R, S * (0.05 + i * 0.09 + (R() - 0.5) * 0.05), hz - S * 0.012, S * (0.1 + R() * 0.07), S * (0.1 + R() * 0.05), ['#86a09c', '#a0b8ac', '#c2d0c0'], 90);
  if (v === 2) {
    // 远山上一座塔
    g.fillStyle = '#b8c0bc';
    for (let k = 0; k < 6; k++) g.fillRect(S * 0.3 - S * (0.014 - k * 0.0016), hz - S * (0.16 + k * 0.024), S * (0.028 - k * 0.0032), S * 0.02);
    g.fillStyle = '#8c9698';
    for (let k = 0; k < 6; k++) g.fillRect(S * 0.3 - S * (0.02 - k * 0.002), hz - S * (0.142 + k * 0.024), S * (0.04 - k * 0.004), S * 0.005);
  }
  for (let i = 0; i < 9; i++) mass(g, R, S * (0.1 + i * 0.1 + (R() - 0.5) * 0.06), hz + S * 0.02, S * (0.14 + R() * 0.1), S * (0.16 + R() * 0.08), ['#5c7c5c', '#86a070', '#b4c088'], 160);
  for (let i = 0; i < 3; i++) mass(g, R, S * [0.2, 0.84, 0.36][i], hz + S * 0.07, S * (0.3 + R() * 0.08), S * 0.26, ['#3e6040', '#648850', '#a0b468'], 300);
  // 亭子：攒尖顶、四根柱（四间里位置各不同；第二间换成一座桥）
  const px = S * [0.56, 0.4, 0.68, 0.3][v];
  if (v !== 1) {
  g.fillStyle = '#d4ccba';
  for (const dx of [-0.045, -0.015, 0.015, 0.045]) g.fillRect(px + S * dx - S * 0.004, hz - S * 0.1, S * 0.008, S * 0.1);
  g.fillStyle = '#8a9498';
  g.beginPath();
  g.moveTo(px - S * 0.08, hz - S * 0.095);
  g.quadraticCurveTo(px - S * 0.03, hz - S * 0.12, px, hz - S * 0.19);
  g.quadraticCurveTo(px + S * 0.03, hz - S * 0.12, px + S * 0.08, hz - S * 0.095);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(60,66,70,0.4)';
  g.beginPath();
  g.moveTo(px, hz - S * 0.19);
  g.quadraticCurveTo(px + S * 0.03, hz - S * 0.12, px + S * 0.08, hz - S * 0.095);
  g.lineTo(px, hz - S * 0.095);
  g.fill();
  }
  g.filter = 'none';
  // 地：草地（远处淡、近处深），一条弯着透视过来的甬路；第二、四间有一湾水
  const gd = g.createLinearGradient(0, hz, 0, S);
  gd.addColorStop(0, '#a4b088');
  gd.addColorStop(1, '#6f8458');
  g.fillStyle = gd;
  g.fillRect(0, hz, S, S - hz);
  if (v % 2) {
    const wg = g.createLinearGradient(0, hz, 0, hz + S * 0.14);
    wg.addColorStop(0, '#c4d4d8');
    wg.addColorStop(1, '#8cacb8');
    g.fillStyle = wg;
    g.beginPath();
    g.moveTo(0, hz + S * 0.012);
    g.bezierCurveTo(S * 0.3, hz + S * 0.0, S * 0.6, hz + S * 0.03, S, hz + S * 0.016);
    g.lineTo(S, hz + S * 0.09);
    g.bezierCurveTo(S * 0.7, hz + S * 0.13, S * 0.3, hz + S * 0.08, 0, hz + S * 0.12);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = S * 0.002;
    for (let k = 0; k < 14; k++) {
      const x = R() * S;
      const y = hz + S * (0.03 + R() * 0.06);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + S * (0.03 + R() * 0.05), y);
      g.stroke();
    }
  }
  if (v === 1) {
    // 一座三孔的石桥，孔下有影
    const bx = S * 0.5;
    const byy = hz + S * 0.05;
    g.fillStyle = '#d8d2c2';
    g.beginPath();
    g.moveTo(bx - S * 0.2, byy + S * 0.01);
    g.quadraticCurveTo(bx, byy - S * 0.07, bx + S * 0.2, byy + S * 0.01);
    g.lineTo(bx + S * 0.2, byy + S * 0.035);
    g.lineTo(bx - S * 0.2, byy + S * 0.035);
    g.fill();
    g.fillStyle = '#5c7480';
    for (const dx of [-0.09, 0, 0.09]) {
      g.beginPath();
      g.ellipse(bx + S * dx, byy + S * 0.036, S * (dx ? 0.026 : 0.034), S * (dx ? 0.03 : 0.045), 0, Math.PI, 0);
      g.fill();
    }
    g.strokeStyle = '#a8a090';
    g.lineWidth = S * 0.004;
    g.beginPath();
    g.moveTo(bx - S * 0.2, byy);
    g.quadraticCurveTo(bx, byy - S * 0.085, bx + S * 0.2, byy);
    g.stroke();
  }
  const pg = g.createLinearGradient(0, hz, 0, S);
  pg.addColorStop(0, '#dcd6c4');
  pg.addColorStop(1, '#c4b998');
  g.fillStyle = pg;
  const bend = [0.16, -0.2, 0.22, -0.14][v] * S;
  const p0 = v === 1 ? S * 0.5 : px;
  const y0 = hz + (v % 2 ? S * 0.1 : 0);
  g.beginPath();
  g.moveTo(p0 - S * 0.012, y0);
  g.bezierCurveTo(p0 + bend, y0 + S * 0.08, S * 0.5 - bend * 1.4, S * 0.86, S * 0.36, S);
  g.lineTo(S * 0.7, S);
  g.bezierCurveTo(S * 0.62 - bend * 1.4, S * 0.86, p0 + bend + S * 0.05, y0 + S * 0.08, p0 + S * 0.012, y0);
  g.closePath();
  g.fill();
  // 近处草地上几团树影
  for (let k = 0; k < 5; k++) {
    g.fillStyle = 'rgba(50,70,44,0.22)';
    ell(g, S * (0.1 + R() * 0.8), hz + S * (0.1 + R() * 0.12), S * (0.07 + R() * 0.06), S * 0.014);
  }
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
  g.fillStyle = '#d8d0c0';
  g.fillRect(0, S * 0.945, S, S * 0.055);
  g.fillStyle = '#e6dfd0';
  g.fillRect(0, by, S, S * 0.028);
  g.fillStyle = '#c9c1b0';
  g.fillRect(0, by + S * 0.028, S, S * 0.008);
  // 扶手底下压一道影；栏杆的影子斜着落在台面上
  const rs = g.createLinearGradient(0, by + S * 0.036, 0, by + S * 0.07);
  rs.addColorStop(0, 'rgba(60,54,40,0.4)');
  rs.addColorStop(1, 'rgba(60,54,40,0)');
  g.fillStyle = rs;
  g.fillRect(0, by + S * 0.036, S, S * 0.034);
  g.fillStyle = 'rgba(70,64,50,0.28)';
  for (let i = 0; i < 9; i++) {
    const bx = S * (0.13 + i * 0.0925);
    g.beginPath();
    g.moveTo(bx - S * 0.012, S * 0.945);
    g.lineTo(bx + S * 0.012, S * 0.945);
    g.lineTo(bx + S * 0.06, S);
    g.lineTo(bx + S * 0.02, S);
    g.fill();
  }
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
  // 西洋瓷花尊的一圈皮（塞夫尔的路数）：宝石蓝的色地上满布金色的小圈点（"鹧鸪眼"地），前后各留一块白地开光，开光外一圈金彩卷草，里头画一束花
  const R = rng(47);
  const gd = g.createLinearGradient(0, 0, 0, S);
  gd.addColorStop(0, '#24506c');
  gd.addColorStop(0.5, '#1f4a66');
  gd.addColorStop(1, '#1a3d56');
  g.fillStyle = gd;
  g.fillRect(0, 0, S, S);
  const gold = '#dcbc68';
  const goldD = '#a8843a';
  // 金圈点地
  for (let j = 0; j < 30; j++) {
    for (let i = 0; i < 30; i++) {
      const x = ((i + (j % 2) * 0.5) / 30) * S;
      const y = S * (0.1 + (j / 30) * 0.8);
      g.strokeStyle = 'rgba(220,188,104,0.75)';
      g.lineWidth = S * 0.0022;
      g.beginPath();
      g.arc(x, y, S * 0.007, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = 'rgba(240,220,150,0.9)';
      ell(g, x, y, S * 0.002, S * 0.002);
    }
  }
  // 上下各一道金边，金边里一圈小连珠
  for (const y of [0.03, 0.085, 0.9, 0.955]) {
    g.fillStyle = gold;
    g.fillRect(0, S * y, S, S * 0.012);
    g.fillStyle = goldD;
    g.fillRect(0, S * (y + 0.012), S, S * 0.003);
  }
  for (const y of [0.062, 0.935]) for (let i = 0; i < 48; i++) {
    g.fillStyle = gold;
    ell(g, ((i + 0.5) / 48) * S, S * y, S * 0.006, S * 0.006);
  }
  for (const cx of [0.25, 0.75]) {
    const X = S * cx;
    const Y = S * 0.5;
    const rx = S * 0.17;
    const ry = S * 0.27;
    // 开光的金边：一圈卷草（一串首尾相接的 C 形卷，外头再吐小叶）
    g.fillStyle = gold;
    ell(g, X, Y, rx + S * 0.022, ry + S * 0.022);
    g.fillStyle = goldD;
    ell(g, X, Y, rx + S * 0.008, ry + S * 0.008);
    g.fillStyle = '#f4f1e6';
    ell(g, X, Y, rx, ry);
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      const px = X + Math.cos(a) * (rx + S * 0.03);
      const py = Y + Math.sin(a) * (ry + S * 0.03);
      g.strokeStyle = gold;
      g.lineWidth = S * 0.005;
      g.beginPath();
      g.arc(px, py, S * 0.013, a + (k % 2 ? 0.6 : Math.PI - 0.6), a + (k % 2 ? 0.6 : Math.PI - 0.6) + Math.PI * 1.35, k % 2 === 0);
      g.stroke();
      g.fillStyle = gold;
      ell(g, X + Math.cos(a + 0.11) * (rx + S * 0.05), Y + Math.sin(a + 0.11) * (ry + S * 0.05), S * 0.011, S * 0.004, a + 0.8);
    }
    // 上下各一朵金的贝壳头
    for (const sy of [-1, 1]) for (let k = -3; k <= 3; k++) {
      g.fillStyle = gold;
      ell(g, X + k * S * 0.009, Y + sy * (ry + S * 0.055) - sy * Math.abs(k) * S * 0.004, S * 0.005, S * 0.02, k * 0.22 * sy);
    }
    // 花束：先铺叶子，再叠花；花分大小，每朵有深浅两层和花心
    g.save();
    g.beginPath();
    g.ellipse(X, Y, rx, ry, 0, 0, Math.PI * 2);
    g.clip();
    const sh = g.createRadialGradient(X - rx * 0.3, Y - ry * 0.3, 0, X, Y, ry);
    sh.addColorStop(0, 'rgba(255,255,255,0)');
    sh.addColorStop(1, 'rgba(150,140,110,0.22)');
    g.fillStyle = sh;
    g.fillRect(X - rx, Y - ry, rx * 2, ry * 2);
    for (let i = 0; i < 46; i++) {
      const a = R() * Math.PI * 2;
      const d = Math.sqrt(R());
      g.fillStyle = ['#44683c', '#5c8248', '#7c9c5a', '#31502e'][i % 4];
      ell(g, X + Math.cos(a) * rx * 0.72 * d, Y + S * 0.02 + Math.sin(a) * ry * 0.66 * d, S * (0.02 + R() * 0.012), S * 0.008, a + R());
    }
    g.strokeStyle = '#4a6a3c';
    g.lineWidth = S * 0.004;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(X + (i - 2) * S * 0.008, Y + ry * 0.86);
      g.quadraticCurveTo(X + (i - 2) * S * 0.03, Y + ry * 0.4, X + (i - 2) * S * 0.045, Y + ry * 0.05);
      g.stroke();
    }
    const bloom = (x, y, r, c1, c2) => {
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2;
        g.fillStyle = c2;
        ell(g, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.34, a);
      }
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.4;
        g.fillStyle = c1;
        ell(g, x + Math.cos(a) * r * 0.28, y + Math.sin(a) * r * 0.28, r * 0.34, r * 0.24, a);
      }
      g.fillStyle = 'rgba(255,255,255,0.5)';
      ell(g, x - r * 0.25, y - r * 0.3, r * 0.3, r * 0.2, 0.6);
      g.fillStyle = '#e8c860';
      ell(g, x, y, r * 0.14, r * 0.14);
    };
    const cols = [['#e89aa8', '#c0546c'], ['#f2d8dc', '#d48ea0'], ['#d4b4e4', '#8e6cb0'], ['#f4e3a0', '#d4a84a'], ['#f0a488', '#c4603c'], ['#a8c0e8', '#5c7cb8']];
    bloom(X, Y - ry * 0.12, S * 0.05, ...cols[0]);
    bloom(X - rx * 0.42, Y + ry * 0.08, S * 0.04, ...cols[1]);
    bloom(X + rx * 0.4, Y + ry * 0.02, S * 0.042, ...cols[3]);
    bloom(X - rx * 0.2, Y - ry * 0.45, S * 0.032, ...cols[2]);
    bloom(X + rx * 0.3, Y - ry * 0.42, S * 0.03, ...cols[4]);
    bloom(X + rx * 0.05, Y + ry * 0.3, S * 0.034, ...cols[5]);
    for (let i = 0; i < 10; i++) bloom(X + (R() - 0.5) * rx * 1.4, Y + (R() - 0.5) * ry * 1.3, S * 0.013, ...cols[i % 6]);
    g.restore();
  }
}

/**
 * 壁挂的西洋毯（萨伏纳里厂的路数，画在 1.6 : 1 的横幅上，贴图是方的、挂上去再拉宽）：深蓝地，正中一圈花环围着一块浅色的团心，
 * 四角各一大卷茛苕叶，叶间缠花；外头一圈连环纹的边。花样档案没有记，是我配的
 */
function savonnerie(g, S) {
  g.fillStyle = '#4a3420';
  g.fillRect(0, 0, S, S);
  const GOLD = '#d4ac5c';
  const GOLDL = '#f0d894';
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    g.save();
    g.translate(S / 2, S / 2);
    g.scale((sx * S) / 320, (sy * S) / 200); // 逻辑坐标：四分之一是 160 × 100，中心在原点
    g.beginPath();
    g.rect(0, 0, 160, 100);
    g.clip();
    const R = rng(61);
    g.fillStyle = '#243250';
    g.fillRect(0, 0, 138, 80);
    const fg = g.createRadialGradient(0, 0, 10, 0, 0, 150);
    fg.addColorStop(0, 'rgba(70,96,140,0.5)');
    fg.addColorStop(1, 'rgba(10,14,30,0.4)');
    g.fillStyle = fg;
    g.fillRect(0, 0, 138, 80);
    // 边：两道金线夹一串连环
    g.strokeStyle = GOLD;
    g.lineWidth = 1.6;
    for (const [ex, ey] of [[138, 80], [154, 95]]) {
      g.beginPath();
      g.moveTo(0, ey);
      g.lineTo(ex, ey);
      g.lineTo(ex, 0);
      g.stroke();
    }
    g.lineWidth = 1.1;
    for (let x = 0; x <= 140; x += 7.3) {
      g.strokeStyle = GOLD;
      g.beginPath();
      g.arc(x, 87.5, 4.6, 0, 6.3);
      g.stroke();
      g.fillStyle = '#b8483c';
      ell(g, x, 87.5, 1.5, 1.5);
    }
    for (let y = 0; y <= 80; y += 7.3) {
      g.strokeStyle = GOLD;
      g.beginPath();
      g.arc(146, y, 4.6, 0, 6.3);
      g.stroke();
      g.fillStyle = '#b8483c';
      ell(g, 146, y, 1.5, 1.5);
    }
    flower(g, 146, 87.5, 5, '#e8d8b0', '#b8483c', 8);
    // 角上的茛苕大卷：三道套着的回卷，卷上长叶
    const scroll = (cx, cy, r, a0, turn, w) => {
      g.lineCap = 'round';
      for (const [col, lw] of [['#7c5a24', w * 1.5], [GOLD, w], [GOLDL, w * 0.35]]) {
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.beginPath();
        for (let k = 0; k <= 40; k++) {
          const t = k / 40;
          const a = a0 + turn * t * Math.PI * 2.2;
          const rr = r * (1 - t * 0.8);
          const x = cx + Math.cos(a) * rr;
          const y = cy + Math.sin(a) * rr;
          k ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      }
      for (let k = 0; k < 9; k++) {
        const a = a0 + turn * (k / 9) * Math.PI * 1.5;
        const x = cx + Math.cos(a) * r * (1.12 - k * 0.05);
        const y = cy + Math.sin(a) * r * (1.12 - k * 0.05);
        g.fillStyle = k % 2 ? GOLD : '#a8843c';
        ell(g, x, y, r * 0.3, r * 0.1, a + turn * 0.9);
        g.fillStyle = GOLDL;
        ell(g, x, y, r * 0.16, r * 0.03, a + turn * 0.9);
      }
    };
    scroll(106, 54, 22, 0.4, 1, 3.2);
    scroll(70, 62, 14, 2.6, -1, 2.4);
    scroll(122, 24, 13, -1.2, -1, 2.4);
    scroll(44, 68, 9, 0.2, 1, 1.8);
    scroll(128, 6, 7, 1.8, 1, 1.8);
    for (const [x, y, r, c1, c2] of [[106, 54, 6.5, '#e8a0a8', '#b84c5c'], [70, 62, 4.6, '#f0e4c0', '#d0a050'], [122, 24, 4.4, '#a8c0e8', '#5878b0'], [92, 40, 3, '#e8a0a8', '#b84c5c'], [132, 46, 2.6, '#f0e4c0', '#d0a050']]) {
      for (let k = 0; k < 8; k++) {
        g.fillStyle = c2;
        ell(g, x + Math.cos(k * 0.785) * r * 0.6, y + Math.sin(k * 0.785) * r * 0.6, r * 0.5, r * 0.32, k * 0.785);
      }
      for (let k = 0; k < 5; k++) {
        g.fillStyle = c1;
        ell(g, x + Math.cos(k * 1.257) * r * 0.28, y + Math.sin(k * 1.257) * r * 0.28, r * 0.34, r * 0.24, k * 1.257);
      }
      g.fillStyle = '#f4e8b0';
      ell(g, x, y, r * 0.16, r * 0.16);
    }
    // 正中：一圈花环（花、叶交替，缠一条粉带子），里头一块浅色团心，心里一朵大团花
    g.fillStyle = '#e6dcc0';
    ell(g, 0, 0, 50, 32);
    g.strokeStyle = GOLD;
    g.lineWidth = 1.6;
    g.beginPath();
    g.ellipse(0, 0, 50, 32, 0, 0, 6.3);
    g.stroke();
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * Math.PI * 0.5;
      const x = Math.cos(a) * 58;
      const y = Math.sin(a) * 38;
      for (let m = 0; m < 4; m++) {
        g.fillStyle = ['#4c7850', '#7ca064', '#34583c'][m % 3];
        ell(g, x + (R() - 0.5) * 7, y + (R() - 0.5) * 7, 4.2, 1.5, R() * 3);
      }
      const pal = [['#e8a0a8', '#b84c5c'], ['#f4ecd8', '#c8b080'], ['#a8c0e8', '#5878b0'], ['#f0d080', '#c08838']][k % 4];
      for (let p = 0; p < 7; p++) {
        g.fillStyle = pal[1];
        ell(g, x + Math.cos(p * 0.9) * 2.4, y + Math.sin(p * 0.9) * 2.4, 2.1, 1.3, p * 0.9);
      }
      g.fillStyle = pal[0];
      ell(g, x - 0.5, y - 0.5, 1.9, 1.9);
      g.fillStyle = '#f8f0c0';
      ell(g, x, y, 0.7, 0.7);
    }
    for (let k = 0; k < 10; k++) {
      const a = (k / 20) * Math.PI;
      g.fillStyle = k % 2 ? '#c8687c' : '#8c4860';
      ell(g, Math.cos(a) * 22, Math.sin(a) * 14, 10, 4.2, a);
      g.fillStyle = k % 2 ? '#e8b0b8' : '#c8687c';
      ell(g, Math.cos(a) * 12, Math.sin(a) * 7.6, 6, 2.6, a);
    }
    for (let k = 0; k < 6; k++) {
      const a = ((k + 0.5) / 12) * Math.PI;
      g.fillStyle = '#5c8058';
      ell(g, Math.cos(a) * 36, Math.sin(a) * 23, 7, 2, a);
    }
    g.fillStyle = '#f0d890';
    ell(g, 0, 0, 5, 3.4);
    // 花环到四角之间牵的花索
    g.strokeStyle = '#c8687c';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(56, 14);
    g.quadraticCurveTo(84, 6, 112, 18);
    g.moveTo(22, 36);
    g.quadraticCurveTo(30, 58, 58, 66);
    g.stroke();
    for (let k = 0; k < 7; k++) {
      flower(g, 60 + k * 8, 12 + Math.sin(k * 0.52) * -4 + 4, 2.2, ['#f4ecd8', '#e8a0a8', '#a8c0e8'][k % 3], '#f0d080', 5);
      flower(g, 24 + k * 5, 40 + k * 4.2 - k * k * 0.1, 2.0, ['#e8a0a8', '#f4ecd8', '#f0d080'][k % 3], '#b84c5c', 5);
    }
    g.restore();
  }
}
/** 天球仪的球面（经度铺满一圈，上边是北极）：深蓝地，金色的经纬网、黄道，大小不一的金星，几组星座连线 */
function starGlobe(g, S) {
  const R = rng(91);
  const gd = g.createLinearGradient(0, 0, 0, S);
  gd.addColorStop(0, '#16284c');
  gd.addColorStop(0.5, '#1d3764');
  gd.addColorStop(1, '#14233f');
  g.fillStyle = gd;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(214,180,96,0.5)';
  g.lineWidth = S * 0.0025;
  for (let i = 0; i < 12; i++) {
    g.beginPath();
    g.moveTo((i / 12) * S, 0);
    g.lineTo((i / 12) * S, S);
    g.stroke();
  }
  for (const y of [0.167, 0.333, 0.5, 0.667, 0.833]) {
    g.lineWidth = S * (y === 0.5 ? 0.005 : 0.0025);
    g.beginPath();
    g.moveTo(0, S * y);
    g.lineTo(S, S * y);
    g.stroke();
  }
  // 黄道：一条正弦线，上头刻度
  g.strokeStyle = 'rgba(232,200,110,0.9)';
  g.lineWidth = S * 0.006;
  g.beginPath();
  for (let x = 0; x <= S; x += 2) {
    const y = S * (0.5 + 0.13 * Math.sin((x / S) * Math.PI * 2));
    x ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();
  const stars = [];
  for (let i = 0; i < 260; i++) {
    const x = R() * S;
    const y = S * (0.06 + R() * 0.88);
    const r = S * (0.0025 + R() ** 3 * 0.009);
    stars.push([x, y, r]);
    g.fillStyle = r > S * 0.006 ? '#f6e4a4' : '#d8b868';
    // 纬度高处经线挤在一起：星也顺着横向拉宽，贴到球上才是圆的
    const st = 1 / Math.max(0.3, Math.sin((y / S) * Math.PI));
    ell(g, x, y, r * st, r);
  }
  g.strokeStyle = 'rgba(226,196,116,0.75)';
  g.lineWidth = S * 0.003;
  const big = stars.filter((s) => s[2] > S * 0.0045);
  for (let i = 0; i + 3 < big.length; i += 4) {
    const grp = big.slice(i, i + 4).sort((a, b) => a[0] - b[0]);
    if (grp[3][0] - grp[0][0] > S * 0.3) continue;
    g.beginPath();
    grp.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.stroke();
  }
}

/** 地球仪的球面：旧纸色的海，赭黄、淡绿、淡红几色的陆地（只是示意的大陆块，不是照图摹的），经纬网、赤道和回归线 */
function earthGlobe(g, S) {
  const R = rng(93);
  g.fillStyle = '#b9c2ae';
  g.fillRect(0, 0, S, S);
  const land = (cx, cy, rx, ry, col, n = 9) => {
    for (const ox of [-S, 0, S]) {
      g.fillStyle = col;
      g.beginPath();
      const RR = rng(Math.round(cx * 7 + cy * 13));
      for (let k = 0; k <= 48; k++) {
        const a = (k / 48) * Math.PI * 2;
        let r = 1;
        for (let m = 2; m < n; m++) r += (0.5 / m) * Math.sin(a * m + RR() * 6.28);
        const x = cx * S + ox + Math.cos(a) * rx * S * r;
        const y = cy * S + Math.sin(a) * ry * S * r;
        k ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(90,70,40,0.6)';
      g.lineWidth = S * 0.003;
      g.stroke();
    }
  };
  land(0.2, 0.34, 0.1, 0.11, '#c9b27a');
  land(0.27, 0.66, 0.05, 0.12, '#b8c08a');
  land(0.55, 0.3, 0.07, 0.07, '#d0a884');
  land(0.57, 0.56, 0.06, 0.12, '#c9b27a');
  land(0.76, 0.32, 0.14, 0.1, '#b8c08a');
  land(0.87, 0.7, 0.05, 0.04, '#d0a884');
  land(0.5, 0.95, 0.5, 0.03, '#d8d4c4', 5);
  g.strokeStyle = 'rgba(70,60,44,0.4)';
  g.lineWidth = S * 0.002;
  for (let i = 0; i < 24; i++) {
    g.beginPath();
    g.moveTo((i / 24) * S, 0);
    g.lineTo((i / 24) * S, S);
    g.stroke();
  }
  for (let j = 1; j < 12; j++) {
    g.lineWidth = S * (j === 6 ? 0.005 : 0.002);
    g.beginPath();
    g.moveTo(0, (j / 12) * S);
    g.lineTo(S, (j / 12) * S);
    g.stroke();
  }
  g.setLineDash([S * 0.01, S * 0.008]);
  for (const y of [0.37, 0.63]) {
    g.beginPath();
    g.moveTo(0, S * y);
    g.lineTo(S, S * y);
    g.stroke();
  }
  g.setLineDash([]);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(80,64,40,${0.04 + R() * 0.06})`;
    g.fillRect(R() * S, R() * S, 2, 2);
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
function reliefPanel(g0, S, kind) {
  // 先雕在一张单独的画布上（最后要整张调一遍明暗），再贴进图集的那一格
  const cv0 = document.createElement('canvas');
  cv0.width = cv0.height = S;
  const g = cv0.getContext('2d');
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
  // 满工：券洞里、券肩上、栏杆和地面之间的空地都填上缠枝西番莲 —— 一根波浪藤，藤上翻卷叶、开花头（广作的做法，不留素地）
  const vine = (c, x0, x1, y, amp, n, ph = 0) => {
    c.lineWidth = S * 0.007;
    c.beginPath();
    for (let x = x0; x <= x1; x += S * 0.004) {
      const yy = y + Math.sin(((x - x0) / (x1 - x0)) * Math.PI * n + ph) * amp;
      x === x0 ? c.moveTo(x, yy) : c.lineTo(x, yy);
    }
    c.stroke();
    for (let k = 0; k < n; k++) {
      const x = x0 + ((k + 0.5) / n) * (x1 - x0);
      const up = Math.sin(((k + 0.5) / n) * Math.PI * n + ph) > 0 ? 1 : -1;
      const yy = y - up * amp * 0.25;
      // 卷叶：一道回卷的弧，头上一个小圆
      c.lineWidth = S * 0.006;
      c.beginPath();
      c.arc(x, yy, amp * 0.62, up > 0 ? Math.PI * 0.1 : Math.PI * 1.1, up > 0 ? Math.PI * 1.45 : Math.PI * 2.45);
      c.stroke();
      if (k % 2) {
        for (let p = 0; p < 7; p++) ell(c, x + Math.cos(p * 0.9) * amp * 0.3, yy + Math.sin(p * 0.9) * amp * 0.3, amp * 0.24, amp * 0.13, p * 0.9);
      } else {
        ell(c, x - amp * 0.2, yy, amp * 0.36, amp * 0.14, 0.7 * up);
        ell(c, x + amp * 0.24, yy + up * amp * 0.1, amp * 0.3, amp * 0.12, -0.6 * up);
      }
    }
  };
  raised(g, S, (c) => {
    for (let i = 0; i < 3; i++) {
      const cx = S * (0.2 + i * 0.3);
      for (let r = 0; r < 4; r++) vine(c, cx - S * 0.095, cx + S * 0.095, S * (0.34 + r * 0.085), S * 0.026, 3, r * 1.6 + i);
    }
    vine(c, S * 0.07, S * 0.93, S * 0.19, S * 0.014, 22);
    vine(c, S * 0.07, S * 0.93, S * 0.825, S * 0.022, 16, 1);
  }, ['#404040', '#707070', '#a8a8a8'], 0.5);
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
    // 最高的一层：侧面的眉弓、鼻、唇、下巴和一只耳朵；男的脑后一束扎着蝴蝶结的发辫、翻领、一排扣子；女的头顶几组发卷、领口一圈花边、裙面几道宽窄不等的凸褶
    const X = S * fx;
    const s = S * fs;
    const hy = gy - s * 1.085;
    raised(g, S, (c) => {
      c.beginPath();
      c.moveTo(X + ff * s * 0.03, hy - s * 0.06);
      c.quadraticCurveTo(X + ff * s * 0.085, hy - s * 0.05, X + ff * s * 0.08, hy - s * 0.02);
      c.lineTo(X + ff * s * 0.115, hy + s * 0.012);
      c.lineTo(X + ff * s * 0.085, hy + s * 0.022);
      c.lineTo(X + ff * s * 0.095, hy + s * 0.04);
      c.lineTo(X + ff * s * 0.08, hy + s * 0.05);
      c.quadraticCurveTo(X + ff * s * 0.09, hy + s * 0.085, X + ff * s * 0.04, hy + s * 0.09);
      c.lineTo(X + ff * s * 0.01, hy + s * 0.04);
      c.closePath();
      c.fill();
      ell(c, X - ff * s * 0.012, hy + s * 0.005, s * 0.016, s * 0.026);
      if (fn === lady) {
        for (let k = 0; k < 6; k++) ell(c, X - ff * s * 0.03 + Math.cos(2.2 + k * 0.5) * s * 0.07, hy - s * 0.09 - Math.abs(Math.sin(k * 0.6)) * s * 0.035, s * 0.03, s * 0.026);
        for (let k = 0; k < 3; k++) ell(c, X - ff * s * (0.07 + k * 0.012), hy + s * (0.03 + k * 0.04), s * 0.022, s * 0.022);
        for (let k = -3; k <= 3; k++) ell(c, X + k * s * 0.036, gy - s * (0.945 - Math.abs(k) * 0.004), s * 0.018, s * 0.012);
        for (const [k, w] of [[-3.2, 0.03], [-1.9, 0.016], [-0.8, 0.034], [0.5, 0.018], [1.6, 0.03], [3.0, 0.02]]) {
          c.beginPath();
          c.moveTo(X + k * s * 0.014, gy - s * 0.6);
          c.quadraticCurveTo(X + k * s * 0.09, gy - s * 0.38, X + k * s * 0.118 - s * w, gy - s * 0.05);
          c.lineTo(X + k * s * 0.118 + s * w, gy - s * 0.05);
          c.quadraticCurveTo(X + k * s * 0.09 + s * w * 0.4, gy - s * 0.38, X + k * s * 0.014 + s * 0.004, gy - s * 0.6);
          c.fill();
        }
      } else {
        for (let k = 0; k < 4; k++) ell(c, X - ff * s * (0.075 + k * 0.01), hy + s * (0.02 + k * 0.045), s * (0.03 - k * 0.004), s * 0.026);
        ell(c, X - ff * s * 0.12, hy + s * 0.09, s * 0.035, s * 0.014, 0.6 * ff);
        ell(c, X - ff * s * 0.075, hy + s * 0.105, s * 0.035, s * 0.014, -0.6 * ff);
        for (const d of [-1, 1]) {
          c.beginPath();
          c.moveTo(X + ff * s * 0.02 + d * s * 0.012, gy - s * 0.95);
          c.lineTo(X + ff * s * 0.02 + d * s * 0.07, gy - s * 0.9);
          c.lineTo(X + ff * s * 0.02 + d * s * 0.045, gy - s * 0.62);
          c.lineTo(X + ff * s * 0.02 + d * s * 0.012, gy - s * 0.6);
          c.fill();
        }
        for (let k = 0; k < 7; k++) ell(c, X + ff * s * 0.02, gy - s * (0.88 - k * 0.055), s * 0.01, s * 0.01);
      }
    }, ['#707070', '#c0c0c0', '#ffffff'], 0.7);
  }
  // 一圈雕花边：两道线夹一串卷草
  raised(g, S, (c) => {
    c.lineWidth = S * 0.01;
    c.strokeRect(S * 0.012, S * 0.012, S * 0.976, S * 0.976);
    c.strokeRect(S * 0.066, S * 0.066, S * 0.868, S * 0.868);
    // 四条边各一根连续的卷草藤（横的直接画，竖的转 90 度画），四角各一朵花头
    vine(c, S * 0.08, S * 0.92, S * 0.039, S * 0.011, 26);
    vine(c, S * 0.08, S * 0.92, S * 0.961, S * 0.011, 26, 1);
    c.save();
    c.translate(S, 0);
    c.rotate(Math.PI / 2);
    vine(c, S * 0.08, S * 0.92, S * 0.039, S * 0.011, 26);
    vine(c, S * 0.08, S * 0.92, S * 0.961, S * 0.011, 26, 1);
    c.restore();
    for (const [hx, hy] of [[0.039, 0.039], [0.961, 0.039], [0.039, 0.961], [0.961, 0.961]]) for (let p = 0; p < 8; p++) ell(c, S * hx + Math.cos(p * 0.785) * S * 0.012, S * hy + Math.sin(p * 0.785) * S * 0.012, S * 0.009, S * 0.005, p * 0.785);
  }, HIGH, 0.6);
  // 打磨过的高处一层窄的亮光：把最亮的地方再提一档，暗处压一档（硬木雕出来该有的油亮）
  const im = g.getImageData(0, 0, S, S);
  const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i] / 255;
    const o = Math.max(0, Math.min(1, v < 0.3 ? v * 1.05 : v * 1.32 - 0.081 + Math.max(0, v - 0.62) * 0.9)) * 255;
    d[i] = d[i + 1] = d[i + 2] = o;
  }
  g.putImageData(im, 0, 0);
  g0.drawImage(cv0, 0, 0);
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
  [ART_TILES.tjWall, ART_TILES.tjWallB, ART_TILES.tjWallC, ART_TILES.tjWallD].forEach((t, k) => at(t, () => tongjingWall(g, T, k)));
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
  at(ART_TILES.oil, () => oilLandscape(g, T));  at(ART_TILES.star, () => starGlobe(g, T));
  at(ART_TILES.earth, () => earthGlobe(g, T));
  at(ART_TILES.savon, () => savonnerie(g, T));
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
  age(g, ...cell(ART_TILES.savon), T, { blur: 0, fade: 0.06, grain: 8, weave: 0.05, tone: [96, 84, 70], seed: 15 });
  for (const i of [ART_TILES.screen, ART_TILES.screenB]) age(g, ...cell(i), T, { blur: 0, fade: 0.08, grain: 5, weave: 0.03, tone: [150, 128, 84], seed: 21 + i });
  for (const t of [ART_TILES.tjWall, ART_TILES.tjWallB, ART_TILES.tjWallC, ART_TILES.tjWallD]) painterly(g, ...cell(t), T, 71 + t, { amp: 0.05, blur: 0 });
  painterly(g, ...cell(ART_TILES.tjCeil), T, 72, { amp: 0.04, blur: 0 });
  painterly(g, ...cell(ART_TILES.oil), T, 73, { amp: 0.12, blur: 1.8 });
  painterly(g, ...cell(ART_TILES.figSilk), T, 74, { amp: 0.07, blur: 1.2 });
  painterly(g, ...cell(ART_TILES.euroVase), T, 75, { amp: 0.03, blur: 0 });
  for (const t of [ART_TILES.tjWall, ART_TILES.tjWallB, ART_TILES.tjWallC, ART_TILES.tjWallD]) age(g, ...cell(t), T, { blur: 0, fade: 0.08, grain: 4, weave: 0, seed: 27 + t });
  age(g, ...cell(ART_TILES.tjCeil), T, { blur: 0, fade: 0.04, grain: 4, weave: 0, seed: 29 });
  age(g, ...cell(ART_TILES.figSilk), T, { blur: 0.8, fade: 0.1, grain: 5, weave: 0.03, seed: 31 });
  age(g, ...cell(ART_TILES.oil), T, { blur: 1.2, fade: 0.0, grain: 5, weave: 0, seed: 33 });
  age(g, ...cell(ART_TILES.brocade), T, { blur: 0.6, fade: 0.0, grain: 6, weave: 0.05, seed: 35 });
  age(g, ...cell(ART_TILES.sky), T, { blur: 0, fade: 0.2, grain: 6, weave: 0, seed: 23 });
  age(g, ...cell(ART_TILES.vase), T, { blur: 0.3, fade: 0.06, grain: 2, weave: 0, tone: [200, 200, 196], seed: 25 });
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
