import * as THREE from 'three';

/**
 * 苏式彩画：一个开间一幅。两头是箍头，当中一个"包袱"（从上沿垂下来的一个大兜子，边上一圈圈退晕的"烟云"），
 * 包袱里画山水或花鸟，包袱两边的找头里是卡子和团花。
 * 贴图横向两半各是一幅（相邻两间一青一绿交替），每半幅按 8 : 1 的真实比例画，所以先把画布横向压一半再画。
 * 皇家园林里起居的院落多用苏式彩画（颐和园长廊就是），这里给九州清晏东西两路的院落用；具体每座殿画什么，没有查到。
 */
export function makeSuhua(aniso = 4) {
  const W = 1024;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const BLUE = '#1f3c88';
  const GREEN = '#196b4c';
  const INK = '#12131a';
  const WHITE = '#ebe6d6';
  const GOLD = '#c9952e';
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  const half = (k, main, alt, scene) => {
    g.save();
    g.beginPath();
    g.rect(k * 512, 0, 512, H);
    g.clip();
    g.translate(k * 512, 0);
    g.scale(0.5, 1); // 以下按 1024 × 128（真实比例 8 : 1）画
    g.fillStyle = main;
    g.fillRect(0, 0, 1024, H);
    // ---- 箍头：两头各一道，深色压边、中间一溜白色连珠 ----
    for (const s of [0, 1]) {
      const x0 = s ? 1024 - 60 : 0;
      g.fillStyle = alt;
      g.fillRect(x0, 0, 60, H);
      g.fillStyle = INK;
      g.fillRect(s ? x0 : x0 + 56, 0, 4, H);
      g.fillRect(s ? x0 + 18 : x0 + 38, 0, 3, H);
      g.fillStyle = WHITE;
      for (let y = 8; y < H; y += 13) {
        g.beginPath();
        g.arc(x0 + (s ? 40 : 20), y, 4, 0, Math.PI * 2);
        g.fill();
      }
    }
    // ---- 找头：卡子（白色勾线的回纹）和一朵团花 ----
    for (const s of [0, 1]) {
      const cx = s ? 1024 - 160 : 160;
      g.strokeStyle = WHITE;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(cx - 70, H / 2 - 30);
      g.quadraticCurveTo(cx - 40, H / 2, cx - 70, H / 2 + 30);
      g.moveTo(cx + 70, H / 2 - 30);
      g.quadraticCurveTo(cx + 40, H / 2, cx + 70, H / 2 + 30);
      g.stroke();
      g.strokeStyle = alt;
      g.lineWidth = 2;
      g.stroke();
      // 团花
      for (let k2 = 0; k2 < 6; k2++) {
        const t = (k2 / 6) * Math.PI * 2;
        g.fillStyle = k2 % 2 ? '#c8463a' : '#e08a3c';
        g.beginPath();
        g.ellipse(cx + Math.cos(t) * 14, H / 2 + Math.sin(t) * 14, 11, 8, t, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = GOLD;
      g.beginPath();
      g.arc(cx, H / 2, 7, 0, Math.PI * 2);
      g.fill();
    }
    // ---- 包袱：从上沿垂下来的一个兜，外圈一道道退晕 ----
    const cx = 512;
    const RX = 300;
    const RY = 112;
    const layers = [
      [INK, 0],
      ['#2b4f9e', 9],
      ['#6f8fcf', 17],
      ['#b9c9e6', 24],
      ['#c0392b', 31], // 托子：一道红
      ['#e6873a', 36],
      ['#f3ead2', 41], // 包袱心：白底
    ];
    for (const [c, inset] of layers) {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(cx, -6, RX - inset * 1.6, RY - inset, 0, 0, Math.PI);
      g.closePath();
      g.fill();
    }
    // 包袱心里的画：远山、近坡、一枝花或一丛竹 —— 两幅各不相同
    g.save();
    g.beginPath();
    g.ellipse(cx, -6, RX - 41 * 1.6, RY - 41, 0, 0, Math.PI);
    g.clip();
    if (scene === 0) {
      // 山水：两层远山，一抹水，近处一棵树
      g.fillStyle = '#9fb7a9';
      g.beginPath();
      g.moveTo(330, 70);
      for (let x = 330; x <= 700; x += 10) g.lineTo(x, 46 + Math.sin(x * 0.03) * 12 + Math.sin(x * 0.011) * 10);
      g.lineTo(700, 70);
      g.fill();
      g.fillStyle = '#5f8a72';
      g.beginPath();
      g.moveTo(330, 70);
      for (let x = 330; x <= 700; x += 10) g.lineTo(x, 58 + Math.sin(x * 0.05 + 2) * 6);
      g.lineTo(700, 70);
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(590, 66);
      g.lineTo(596, 34);
      g.stroke();
      g.fillStyle = '#2f5b3a';
      for (let i = 0; i < 9; i++) {
        g.beginPath();
        g.arc(596 + (rnd() - 0.5) * 26, 30 + (rnd() - 0.5) * 14, 6, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      // 花鸟：一枝折枝花
      g.strokeStyle = '#4a3020';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(380, 20);
      g.bezierCurveTo(450, 60, 540, 30, 640, 56);
      g.stroke();
      for (let i = 0; i < 9; i++) {
        const x = 400 + i * 28;
        const y = 34 + Math.sin(i * 1.3) * 12;
        g.fillStyle = i % 3 ? '#d9677a' : '#f0a7b0';
        g.beginPath();
        g.arc(x, y, 6 + rnd() * 3, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#4f7a3c';
        g.beginPath();
        g.ellipse(x + 9, y + 8, 8, 3.5, 0.6, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
    g.restore();
  };
  half(0, BLUE, GREEN, 0);
  half(1, GREEN, BLUE, 1);
  // 上下两道墨边
  g.fillStyle = INK;
  g.fillRect(0, 0, W, 4);
  g.fillRect(0, H - 4, W, 4);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = aniso;
  return tex;
}
