import * as THREE from 'three';
import { RNG } from '../../lib/rng.js';
import { F } from './layout.js';

/**
 * 今天的荷叶：方壶胜境那片湖湾里满是荷（夏季卫星影像上一片），福海沿岸几处也有。今天这一侧是深秋，只做荷叶，叶色偏黄绿。
 * 一张略向上翻的圆叶（当中一道缺口），一次绘制画完。复原开始后沉下去（清代的画上这一带是开阔的水面）。
 */
const inPoly = (pts, x, z) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i];
    const [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
// 水里的台基跟前不长（台基四周留一两米水面）
const KEEP = [
  [-546, 37, -508, 87],
  [-579, 36, -558, 72],
];
const nearEast = (x, z) => Math.hypot(x + 492, z - 50) < 10.5;
// 福海沿岸的几片（位置示意）
const PATCHES = [
  [-935, 640, -885, 725],
  [-575, 655, -505, 712],
  [-905, 184, -845, 215],
];

function leafGeometry() {
  const n = 14;
  const pos = [0, 0.02, 0];
  for (let i = 0; i <= n; i++) {
    // 当中一道缺口：叶子不是整圆
    const a = 0.18 + (i / n) * (Math.PI * 2 - 0.36);
    pos.push(Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5);
  }
  const idx = [];
  for (let i = 1; i <= n; i++) idx.push(0, i + 1, i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function makeLotus() {
  const rng = new RNG(4401);
  const pts = [];
  const tryPut = (x, z) => {
    if (KEEP.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1) || nearEast(x, z)) return;
    // 三成多的叶子擎出水面（秋天有的歪着、塌着）
    const up = rng.chance(0.38) ? rng.range(0.15, 1.1) : 0;
    pts.push([x, z, rng.range(0.6, 1.5), rng.range(0, Math.PI * 2), up]);
  };
  for (let i = 0; i < 26000; i++) {
    const x = rng.range(-606, -452);
    const z = rng.range(36, 175);
    if (inPoly(F.bay, x, z) && inPoly(F.bay, x + 2, z) && inPoly(F.bay, x - 2, z) && inPoly(F.bay, x, z + 2) && inPoly(F.bay, x, z - 2)) tryPut(x, z);
  }
  for (const [x0, z0, x1, z1] of PATCHES) {
    for (let i = 0; i < 900; i++) {
      const x = rng.range(x0, x1);
      const z = rng.range(z0, z1);
      // 一片片的，边缘稀
      const u = Math.hypot((x - (x0 + x1) / 2) / ((x1 - x0) / 2), (z - (z0 + z1) / 2) / ((z1 - z0) / 2));
      if (u > 1 || rng.next() < u * u) continue;
      if (inPoly(F.lake, x, z) && inPoly(F.lake, x + 3, z) && inPoly(F.lake, x - 3, z) && inPoly(F.lake, x, z + 3) && inPoly(F.lake, x, z - 3)) tryPut(x, z);
    }
  }
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(leafGeometry(), mat, pts.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const col = new THREE.Color();
  pts.forEach(([x, z, s, a, up], i) => {
    const tilt = up ? 0.5 : 0.08;
    e.set(rng.range(-tilt, tilt), a, rng.range(-tilt, tilt));
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, F.waterY + 0.03 + up, z), q, new THREE.Vector3(s, s * (up ? 1.6 : 1), s));
    mesh.setMatrixAt(i, m);
    // 深秋：黄绿到枯褐
    col.setHSL(rng.range(0.08, 0.24), rng.range(0.25, 0.5), rng.range(0.07, 0.17));
    mesh.setColorAt(i, col);
  });
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  // 擎出水面的叶子底下一根叶柄
  const raised = pts.filter((p) => p[4] > 0);
  const sg = new THREE.CylinderGeometry(0.012, 0.018, 1, 4, 1, true).translate(0, 0.5, 0);
  const stalks = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ color: 0x3d4a22, roughness: 0.8 }), raised.length);
  raised.forEach(([x, z, , , up], i) => {
    m.compose(new THREE.Vector3(x, F.waterY - 0.05, z), q.identity(), new THREE.Vector3(1, up + 0.1, 1));
    stalks.setMatrixAt(i, m);
  });
  stalks.computeBoundingSphere();
  const g = new THREE.Group();
  g.add(mesh, stalks);
  return g;
}

export const lotus = {
  name: 'lotus',
  attach(group) {
    this.mesh = makeLotus();
    group.add(this.mesh);
  },
  setProgress(p) {
    if (!this.mesh) return;
    const k = Math.min(1, Math.max(0, (p - 0.04) / 0.18));
    this.mesh.visible = k < 1;
    this.mesh.position.y = -0.6 * k;
  },
};
