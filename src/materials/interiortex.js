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
export const ART_GRID = 4;
export const ART_TILES = { tapA: 0, tapB: 1, tapC: 2, tapD: 3, carpetRed: 4, carpetBlue: 5, carpetGreen: 6, screen: 7, window: 8, vase: 9, rose: 10, niche: 11, sky: 12 };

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

/** 屏风上的一扇青绿山水：泥金地子，远近几重圆头的山（石青、石绿，山脚晕开），山腰横几道云，近处水岸和松 */
function screenPanel(g, S) {
  const R = rng(77);
  const bg = g.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, '#d8c48a');
  bg.addColorStop(1, '#c9b074');
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);
  // 一座山：几个圆头叠成的山形，上青下绿，往山脚淡到地子的颜色
  const mount = (x, base, h, w, top, mid) => {
    const gr = g.createLinearGradient(0, base - h, 0, base);
    gr.addColorStop(0, top);
    gr.addColorStop(0.55, mid);
    gr.addColorStop(1, 'rgba(206,184,124,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x - w, base);
    const n = 5;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const px = x - w + 2 * w * t;
      const py = base - h * Math.sin(t * Math.PI) ** 0.7 * (0.72 + 0.28 * R());
      g.quadraticCurveTo(px - (w / n) * 0.9, py - h * 0.12, px, py);
    }
    g.lineTo(x + w, base);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(40,60,60,0.35)';
    g.lineWidth = S / 400;
    g.stroke();
    // 皴：山体上几道顺势的短线
    g.strokeStyle = 'rgba(20,50,60,0.22)';
    for (let i = 0; i < 9; i++) {
      const px = x + (R() - 0.5) * w * 1.2;
      const py = base - h * (0.25 + R() * 0.5);
      g.beginPath();
      g.moveTo(px, py);
      g.quadraticCurveTo(px + w * 0.05, py + h * 0.1, px + w * 0.02, py + h * 0.22);
      g.stroke();
    }
  };
  const far = [['#5b8fa8', '#7fb0a4'], ['#4f86a0', '#74a894']];
  for (let i = 0; i < 4; i++) mount(S * (0.1 + i * 0.28 + R() * 0.08), S * 0.52, S * (0.2 + R() * 0.12), S * (0.14 + R() * 0.06), ...far[i % 2]);
  g.fillStyle = 'rgba(238,230,204,0.8)';
  for (let i = 0; i < 6; i++) ell(g, R() * S, S * (0.4 + R() * 0.1), S * (0.14 + R() * 0.1), S * 0.012);
  const near = [['#2a6d8c', '#3f9478'], ['#2f7a6a', '#58a070'], ['#245f86', '#3a8a74']];
  for (let i = 0; i < 5; i++) mount(S * (0.02 + i * 0.24 + R() * 0.1), S * (0.78 + R() * 0.06), S * (0.3 + R() * 0.2), S * (0.13 + R() * 0.08), ...near[i % 3]);
  g.fillStyle = 'rgba(240,233,210,0.85)';
  for (let i = 0; i < 7; i++) ell(g, R() * S, S * (0.6 + R() * 0.14), S * (0.12 + R() * 0.12), S * 0.014);
  // 近处的水岸、几株松
  g.fillStyle = 'rgba(190,170,116,0.9)';
  g.fillRect(0, S * 0.9, S, S * 0.1);
  g.strokeStyle = 'rgba(90,110,120,0.5)';
  g.lineWidth = S / 500;
  for (let i = 0; i < 8; i++) {
    const y = S * (0.92 + R() * 0.07);
    const x = R() * S;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + S * (0.06 + R() * 0.1), y);
    g.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const x = S * (0.16 + i * 0.3 + R() * 0.08);
    const y = S * 0.92;
    g.strokeStyle = '#4a3320';
    g.lineWidth = S / 130;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + S * 0.02, y - S * 0.07, x - S * 0.005, y - S * 0.15);
    g.stroke();
    g.fillStyle = '#1f4a38';
    for (let k = 0; k < 5; k++) ell(g, x + (R() - 0.5) * S * 0.08, y - S * (0.08 + k * 0.02), S * (0.03 + R() * 0.02), S * 0.009);
  }
}
/** 窗外：一片亮的天，底下一带模糊的树 */
function windowView(g, S) {
  const R = rng(5);
  const sky = g.createLinearGradient(0, 0, 0, S);
  sky.addColorStop(0, '#bcd6ee');
  sky.addColorStop(0.55, '#f2f4ee');
  sky.addColorStop(0.78, '#fbf6e4');
  sky.addColorStop(1, '#e6ecd2');
  g.fillStyle = sky;
  g.fillRect(0, 0, S, S);
  g.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 9; i++) ell(g, R() * S, S * (0.12 + R() * 0.4), S * (0.08 + R() * 0.1), S * (0.02 + R() * 0.02));
  for (let pass = 0; pass < 2; pass++) {
    g.fillStyle = pass ? 'rgba(150,178,136,0.5)' : 'rgba(172,196,160,0.5)';
    for (let i = 0; i < 40; i++) ell(g, R() * S, S * (0.86 + pass * 0.06 + R() * 0.08), S * (0.04 + R() * 0.05), S * (0.03 + R() * 0.04));
  }
}

/** 青花瓶身的花纹：横着绕瓶一圈，上下各一道边 */
function vaseSkin(g, S) {
  g.fillStyle = '#f3f1e8';
  g.fillRect(0, 0, S, S);
  const blue = '#27468f';
  g.fillStyle = blue;
  for (const y of [0.04, 0.2, 0.78, 0.93]) g.fillRect(0, S * y, S, S * 0.012);
  for (let i = 0; i < 16; i++) {
    const x = ((i + 0.5) / 16) * S;
    g.fillStyle = blue;
    ell(g, x, S * 0.12, S * 0.022, S * 0.05);
    ell(g, x, S * 0.86, S * 0.02, S * 0.04);
  }
  g.strokeStyle = blue;
  g.lineWidth = S / 120;
  for (let i = 0; i < 6; i++) {
    const x = ((i + 0.5) / 6) * S;
    const y = S * (i % 2 ? 0.42 : 0.58);
    g.beginPath();
    g.arc(x, y, S * 0.07, 0.3, 5.2);
    g.stroke();
    flower(g, x, y, S * 0.045, blue, '#f3f1e8', 6);
    g.fillStyle = '#4d6bb0';
    ell(g, x + S * 0.07, y + S * 0.06, S * 0.03, S * 0.012, 0.7);
    ell(g, x - S * 0.07, y - S * 0.06, S * 0.03, S * 0.012, 0.7);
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

/** 天花板心里画的天：淡蓝的天、几朵云（西洋殿堂的天顶画，极简） */
function skyPanel(g, S) {
  const R = rng(19);
  const gr = g.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S * 0.7);
  gr.addColorStop(0, '#e9eef0');
  gr.addColorStop(1, '#a9c3db');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(255,${244 + Math.floor(R() * 10)},${226 + Math.floor(R() * 20)},${0.35 + R() * 0.3})`;
    ell(g, R() * S, R() * S, S * (0.05 + R() * 0.09), S * (0.02 + R() * 0.03), R() * 0.6);
  }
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
  at(ART_TILES.tapA, () => tapestry(g, T, 11, P.a));
  at(ART_TILES.tapB, () => tapestry(g, T, 24, P.b));
  at(ART_TILES.tapC, () => tapestry(g, T, 37, P.c));
  at(ART_TILES.tapD, () => tapestry(g, T, 52, P.d));
  at(ART_TILES.carpetRed, () => carpet(g, T, { border: '#2a2f55', field: '#8e2f2a', line: '#d8bd7a', motif: '#e3d3a4', leaf: '#3f6a52', corner: '#33507c', medal: '#33507c' }));
  at(ART_TILES.carpetBlue, () => carpet(g, T, { border: '#6e2c28', field: '#2f4674', line: '#d8c48a', motif: '#e9dcb4', leaf: '#8fae8a', corner: '#8e3a32', medal: '#8e3a32' }));
  at(ART_TILES.carpetGreen, () => carpet(g, T, { border: '#7a2f2a', field: '#2f5c4c', line: '#dcc890', motif: '#efe2bc', leaf: '#c08a4a', corner: '#243f5c', medal: '#243f5c' }));
  at(ART_TILES.screen, () => screenPanel(g, T));
  at(ART_TILES.window, () => windowView(g, T));
  at(ART_TILES.vase, () => vaseSkin(g, T));
  at(ART_TILES.rose, () => ceilingRose(g, T));
  at(ART_TILES.niche, () => niche(g, T));
  at(ART_TILES.sky, () => skyPanel(g, T));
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
  g.fillStyle = 'rgba(60,50,40,0.05)';
  for (let x = 0; x < S; x += 2) g.fillRect(x, 0, 1, S);
  return finish(cv, { repeat: true });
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
