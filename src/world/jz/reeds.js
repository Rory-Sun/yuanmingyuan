import * as THREE from 'three';
import { RNG } from '../../lib/rng.js';

/** 芦苇的贴图：一丛细长的叶子，顶上几支穗子（秋天的颜色：枯黄夹着一点绿） */
function reedTexture() {
  const W = 128;
  const H = 256;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const rng = new RNG(77);
  for (let i = 0; i < 46; i++) {
    const x0 = W * 0.5 + rng.gauss() * W * 0.16;
    const h = H * rng.range(0.55, 0.98);
    const bend = rng.range(-1, 1) * W * 0.18;
    const k = rng.next();
    const c = k < 0.75 ? [176 + rng.range(-20, 20), 150 + rng.range(-18, 18), 92 + rng.range(-15, 10)] : [118, 128, 66];
    g.strokeStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
    g.lineWidth = rng.range(1.2, 2.6);
    g.beginPath();
    g.moveTo(x0, H);
    g.quadraticCurveTo(x0 + bend * 0.3, H - h * 0.5, x0 + bend, H - h);
    g.stroke();
    // 穗子：顶上一束往一边垂的细毛
    if (rng.chance(0.22)) {
      const tx = x0 + bend;
      const ty = H - h;
      g.strokeStyle = `rgb(${168 + rng.range(-12, 12) | 0},${146 + rng.range(-12, 12) | 0},${118 | 0})`;
      g.lineWidth = 1.1;
      for (let j = 0; j < 9; j++) {
        g.beginPath();
        g.moveTo(tx, ty + j * 2.2);
        g.lineTo(tx + 5 + j * 0.6, ty + j * 2.2 + 7);
        g.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * 河道里的芦苇：沿几条折线（宽 w）撒一丛一丛的十字面片。今天才有，复原时随淤地一起沉下去。
 * landAt：只长在水里（河床上），不上岸
 */
export function makeReeds(rivers, landAt) {
  const rng = new RNG(4401);
  const pts = [];
  for (const { line, w } of rivers) {
    for (let i = 0; i < line.length - 1; i++) {
      const [x0, z0] = line[i];
      const [x1, z1] = line[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      const ux = (x1 - x0) / len;
      const uz = (z1 - z0) / len;
      const n = Math.round((len * w) / 1.6);
      for (let k = 0; k < n; k++) {
        const t = rng.next() * len;
        const s = (rng.next() - 0.5) * (w + 2);
        const x = x0 + ux * t - uz * s;
        const z = z0 + uz * t + ux * s;
        if (landAt(x, z) > 0.6) continue;
        pts.push([x, z, rng.range(1.4, 2.6), rng.range(0, Math.PI), rng.next()]);
      }
    }
  }
  return crossCards(reedTexture(), pts.map(([x, z, h, a, k]) => [x, 0, z, h, a, k]), 1.6);
}

/**
 * 一批十字交叉的面片（两片，每片正反各一面），每丛 [x, y, z, 高, 转角, 色差]。
 * 只画正面：双面材质会把背面的法线翻成朝下，背光的一面就全黑了；法线一律朝上，迎光背光一样亮
 */
export function crossCards(map, pts, width) {
  const quad = (a) => {
    const g = new THREE.PlaneGeometry(width, 1, 1, 1).translate(0, 0.5, 0);
    g.rotateY(a);
    return g;
  };
  const geo = new THREE.BufferGeometry();
  {
    const parts = [quad(0), quad(Math.PI), quad(Math.PI / 2), quad(-Math.PI / 2)];
    const pos = [];
    const uv = [];
    const idx = [];
    parts.forEach((a, k) => {
      pos.push(...a.attributes.position.array);
      uv.push(...a.attributes.uv.array);
      idx.push(...[...a.index.array].map((i) => i + k * 4));
    });
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(16).fill([0, 1, 0]).flat(), 3));
    geo.setIndex(idx);
  }
  const mat = new THREE.MeshLambertMaterial({ map, alphaTest: 0.4 });
  const mesh = new THREE.InstancedMesh(geo, mat, pts.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  pts.forEach(([x, y, z, h, a, k], i) => {
    q.setFromAxisAngle(up, a);
    m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(h * 0.9, h, h * 0.9));
    mesh.setMatrixAt(i, m4);
    col.setRGB(0.85 + k * 0.25, 0.85 + k * 0.2, 0.8 + k * 0.15);
    mesh.setColorAt(i, col);
  });
  mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

/** 竹子的贴图：几竿带节的青竹，上半截一簇簇往下垂的竹叶 */
function bambooTexture() {
  const W = 128;
  const H = 512;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const rng = new RNG(91);
  for (let i = 0; i < 7; i++) {
    const x0 = W * 0.5 + rng.gauss() * W * 0.13;
    const lean = rng.range(-1, 1) * 10;
    const top = H * rng.range(0.02, 0.18);
    const c = [78 + rng.range(-10, 14), 104 + rng.range(-12, 12), 62 + rng.range(-8, 8)];
    g.strokeStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
    g.lineWidth = rng.range(3.2, 4.6);
    g.beginPath();
    g.moveTo(x0, H);
    g.lineTo(x0 + lean, top);
    g.stroke();
    // 竹节
    g.strokeStyle = 'rgba(40,60,30,0.9)';
    g.lineWidth = 1.2;
    for (let y = H - 30; y > top; y -= rng.range(26, 38)) {
      const t = (H - y) / (H - top);
      const x = x0 + lean * t;
      g.beginPath();
      g.moveTo(x - 3, y);
      g.lineTo(x + 3, y);
      g.stroke();
    }
  }
  // 叶子：上面三分之二，一簇簇细长的叶片，往下斜
  for (let i = 0; i < 420; i++) {
    const y = H * rng.range(0.02, 0.66);
    const x = W * 0.5 + rng.gauss() * W * 0.24;
    const ang = rng.range(0.35, 1.3) * (rng.chance(0.5) ? 1 : -1);
    const len = rng.range(12, 22);
    const k = rng.next();
    g.strokeStyle = `rgb(${(62 + k * 36) | 0},${(90 + k * 36) | 0},${(52 + k * 18) | 0})`;
    g.lineWidth = rng.range(2, 3.4);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.sin(ang) * len, y + Math.cos(Math.abs(ang)) * len * 0.6);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 一片竹林：在矩形 [x0, z0, x1, z1] 里撒 n 丛（avoid(x, z) 为真的地方不种），每丛四到六米高 */
export function makeBamboo([x0, z0, x1, z1], n, groundY, avoid) {
  const rng = new RNG(5203);
  const pts = [];
  for (let i = 0; i < n * 4 && pts.length < n; i++) {
    const x = rng.range(x0, x1);
    const z = rng.range(z0, z1);
    if (avoid(x, z)) continue;
    pts.push([x, groundY(x, z) - 0.1, z, rng.range(4, 6.2), rng.range(0, Math.PI), rng.next()]);
  }
  return crossCards(bambooTexture(), pts, 1.5);
}

/** 牡丹的贴图：一丛深绿的叶子，里面开着几朵粉、红、白的花 */
function peonyTexture() {
  const W = 128;
  const H = 96;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const rng = new RNG(312);
  for (let i = 0; i < 140; i++) {
    const x = W * 0.5 + rng.gauss() * W * 0.2;
    const y = H - rng.range(4, H * 0.8);
    const k = rng.next();
    g.fillStyle = `rgb(${(48 + k * 30) | 0},${(82 + k * 40) | 0},${(40 + k * 16) | 0})`;
    g.beginPath();
    g.ellipse(x, y, rng.range(5, 9), rng.range(3, 5), rng.range(0, 3), 0, Math.PI * 2);
    g.fill();
  }
  const cols = ['#e58fb0', '#d9446a', '#f3e6ea', '#c9306a', '#f0a8c0'];
  for (let i = 0; i < 7; i++) {
    const x = W * 0.5 + rng.gauss() * W * 0.18;
    const y = H - rng.range(H * 0.35, H * 0.85);
    const r = rng.range(6, 9);
    g.fillStyle = cols[i % cols.length];
    for (let j = 0; j < 6; j++) {
      const a = (j / 6) * Math.PI * 2;
      g.beginPath();
      g.arc(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.35, r * 0.55, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#e8c35a';
    g.beginPath();
    g.arc(x, y, r * 0.22, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 一片牡丹：pts = [[x, y, z], ...]，每丛一米上下 */
export function makePeonies(pts) {
  const rng = new RNG(5307);
  return crossCards(peonyTexture(), pts.map(([x, y, z]) => [x, y, z, rng.range(0.75, 1.1), rng.range(0, Math.PI), rng.next()]), 1.4);
}
