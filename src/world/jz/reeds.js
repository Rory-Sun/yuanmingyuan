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
export function makeReeds(rivers, landAt, y) {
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
  const quad = (a) => {
    const g = new THREE.PlaneGeometry(1.6, 1, 1, 1).translate(0, 0.5, 0);
    g.rotateY(a);
    return g;
  };
  // 两片十字交叉，每片正反各一面（只画正面：双面材质会把背面的法线翻成朝下，背光的一面就全黑了）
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
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(16).fill([0, 1, 0]).flat(), 3)); // 法线朝上：迎光背光一样亮
    geo.setIndex(idx);
  }
  const mat = new THREE.MeshLambertMaterial({ map: reedTexture(), alphaTest: 0.4 });
  const mesh = new THREE.InstancedMesh(geo, mat, pts.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  pts.forEach(([x, z, h, a, k], i) => {
    q.setFromAxisAngle(up, a);
    m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(h * 0.9, h, h * 0.9));
    mesh.setMatrixAt(i, m4);
    col.setRGB(0.85 + k * 0.25, 0.85 + k * 0.2, 0.8 + k * 0.15);
    mesh.setColorAt(i, col);
  });
  mesh.instanceColor.needsUpdate = true;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}
