import * as THREE from 'three';
import { Builder } from './pieces.js';
import { L, poolOutline } from './layout.js';
import { merge } from '../geo/kit.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * 水法广场的法式园林：绿篱、涡卷花坛、修剪成塔形与球形的盆栽柏树。
 * 复原依据：铜版画里广场两侧对称的花坛与整形树木（西洋楼的造园是"勒诺特"式的几何园林）。
 * 这些今天全都无存，复原时从地里"长"出来。
 */
export function buildGarden(pieces) {
  const P = L.plaza;
  const C = L.guan;
  pieces.phase('garden', 0.6, 0.86);
  pieces.phase('planter', 0.5, 0.7);
  const b = new Builder(pieces, { mat: 'hedge', group: 'garden', fate: 'rise', seed: 71 });
  const G = (key, f) => pieces.geo(key, f);

  // 修剪过的树也不是车出来的：表面按位置鼓出、凹进几厘米，轮廓才是一丛枝叶而不是一个塑料件
  const leafy = (geo, amp = 0.045) => {
    const g = mergeVertices(geo.deleteAttribute('uv').deleteAttribute('normal'), 1e-4);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const n = Math.sin(x * 9.1 + y * 4.3 + 1.7) * Math.sin(y * 8.7 + z * 5.1 + 0.4) * Math.sin(z * 9.7 + x * 3.9 + 2.9) + 0.5 * Math.sin(x * 21.3 + z * 17.9) * Math.sin(y * 19.1 + 0.8);
      const r = Math.hypot(x, z) || 1;
      const k = 1 + (n * amp) / Math.max(0.18, r);
      p.setXYZ(i, x * k, y + n * amp * 0.4, z * k);
    }
    g.computeVertexNormals();
    return g;
  };
  const gCone = G('topiary-cone', () => {
    // 一条完整的轮廓：底下收一点，离盆沿一掌高处最鼓，再一路收到尖
    const prof = [[0, 0.14], [0.4, 0.14], [0.56, 0.22], [0.63, 0.4], [0.6, 0.62]];
    for (let i = 1; i <= 7; i++) prof.push([0.6 * Math.pow(1 - i / 7, 0.92), 0.62 + (1.86 * i) / 7]);
    return leafy(new THREE.LatheGeometry(prof.map((q) => new THREE.Vector2(q[0], q[1])), 18));
  });
  // 绿篱的一段（长轴沿 x，一米长）：截面是上角抹圆的矩形，侧面和顶面微微起伏，不是刨出来的方木。
  // 起伏沿长度方向以一段为周期，两端的法线也取成一样，所以一段接一段看不出接缝；端头另有封口。
  const gHedge = G('hedge-seg', () => {
    const prof = [[-0.5, -0.5], [-0.5, -0.1], [-0.5, 0.28], [-0.46, 0.43], [-0.36, 0.5], [-0.12, 0.5], [0.12, 0.5], [0.36, 0.5], [0.46, 0.43], [0.5, 0.28], [0.5, -0.1], [0.5, -0.5]]; // [z, y]
    const NX = 5;
    const NP = prof.length;
    const T2 = Math.PI * 2;
    const ring = (x) =>
      prof.map(([z, y], j) => {
        const d = 0.026 * Math.sin(T2 * x + j * 1.7) + 0.016 * Math.sin(T2 * 2 * x + j * 2.9 + 1.0);
        const grow = y + 0.5; // 底边贴地不动
        const top = y > 0.45;
        return [x, y + (top ? d * grow : 0), z + (top ? 0 : Math.sign(z) * d * grow) + 0.018 * Math.sin(T2 * x + 0.6) * grow];
      });
    const pos = [];
    const idx = [];
    for (let i = 0; i <= NX; i++) for (const p of ring(i / NX - 0.5)) pos.push(...p);
    for (let i = 0; i < NX; i++) {
      for (let j = 0; j < NP - 1; j++) {
        const a = i * NP + j;
        idx.push(a, a + 1, a + NP + 1, a, a + NP + 1, a + NP);
      }
    }
    const tube = new THREE.BufferGeometry();
    tube.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    tube.setIndex(idx);
    tube.computeVertexNormals();
    const nor = Array.from(tube.attributes.normal.array);
    for (let j = 0; j < NP; j++) {
      // 两端的法线取平均：下一段的起点和这一段的终点于是完全一样
      const a = j * 3;
      const b = (NX * NP + j) * 3;
      const n = new THREE.Vector3(nor[a] + nor[b], nor[a + 1] + nor[b + 1], nor[a + 2] + nor[b + 2]).normalize();
      for (const o of [a, b]) {
        nor[o] = n.x;
        nor[o + 1] = n.y;
        nor[o + 2] = n.z;
      }
    }
    // 两个端头的封口：各自一套顶点，法线朝外，不影响侧面的明暗
    for (const sx of [-1, 1]) {
      const r = ring(sx * 0.5);
      const c = pos.length / 3;
      pos.push(sx * 0.5, 0, 0);
      nor.push(sx, 0, 0);
      for (const p of r) {
        pos.push(...p);
        nor.push(sx, 0, 0);
      }
      for (let j = 0; j < NP; j++) {
        const p = c + 1 + j;
        const q = c + 1 + ((j + 1) % NP);
        if (sx > 0) idx.push(c, p, q);
        else idx.push(c, q, p);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  });
  const gBalls = G('topiary-balls', () => {
    const parts = [];
    [[0.5, 0.62], [0.37, 1.32], [0.26, 1.86]].forEach(([r, y]) => {
      const s = new THREE.SphereGeometry(r, 14, 10);
      s.translate(0, y, 0);
      parts.push(s);
    });
    return leafy(merge(parts), 0.035);
  });
  const gPlanter = G('planter', () => {
    const box = new THREE.BoxGeometry(0.95, 0.72, 0.95);
    box.translate(0, 0.36, 0);
    const lip = new THREE.BoxGeometry(1.08, 0.12, 1.08);
    lip.translate(0, 0.74, 0);
    const foot = new THREE.BoxGeometry(1.06, 0.1, 1.06);
    foot.translate(0, 0.05, 0);
    return merge([box, lip, foot]);
  });
  const potted = (x, z, kind) => {
    b.add(gPlanter, { x, z, mat: 'marble', group: 'planter', fate: 'pop' });
    b.add(kind === 'ball' ? gBalls : gCone, { x, y: 0.72, z });
  };

  // ---------- 南侧两块花坛：四周绿篱 + 坛内涡卷 ----------
  const x0 = 4.4;
  const x1 = P.x1 - 6.2;
  const z0 = 38.8;
  const z1 = P.z1 - 7.8;
  const forecourt = (x, z) => Math.hypot(x - C.x, z - (C.z - 3.5)) < 12.4;
  for (const s of [-1, 1]) {
    const seg = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.round(len / 1.0);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        if (forecourt(x, z)) continue;
        const along = Math.abs(bx - ax) > Math.abs(bz - az);
        b.add(gHedge, { x: s * x, y: 0.36, z, ry: along ? 0 : Math.PI / 2, sx: len / n + 0.02, sy: 0.72, sz: 0.8 });
      }
    };
    seg(x0, z0, x1, z0);
    seg(x1, z0, x1, z1);
    seg(x1, z1, x0, z1);
    seg(x0, z1, x0, z0);
    // 坛内的涡卷绿篱
    const cx = (x0 + x1) / 2 + 1.5;
    const cz = (z0 + z1) / 2;
    const gScroll = G(`parterre-${s}`, () => {
      const parts = [];
      for (const m of [1, -1]) {
        const pts = [];
        for (let i = 0; i <= 40; i++) {
          const t = i / 40;
          const a = t * Math.PI * 3.2;
          const r = 5.2 * (1 - t * 0.82);
          pts.push(new THREE.Vector3(m * (3.2 + Math.cos(a) * r * 1.25), 0.3, Math.sin(a) * r * m));
        }
        const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.36, 6, false);
        parts.push(tube);
      }
      const ball = new THREE.SphereGeometry(1.0, 12, 9);
      ball.scale(1, 0.8, 1);
      ball.translate(0, 0.6, 0);
      parts.push(ball);
      return merge(parts);
    });
    b.add(gScroll, { x: s * cx, z: cz });
    // 花坛四角与中点的盆栽
    for (const [px, pz] of [[x0, z0], [x1, z0], [x1, z1], [(x0 + x1) / 2, z0], [x1, (z0 + z1) / 2]]) {
      if (!forecourt(px, pz)) potted(s * (px + (px === x0 ? -1.1 : px === x1 ? 1.1 : 0)), pz + (pz === z0 ? -1.1 : pz === z1 ? 1.1 : 0), 'cone');
    }
  }

  // ---------- 中轴御路两侧：成对的球形盆栽 ----------
  for (const s of [-1, 1]) {
    for (const z of [22, 29.5, 43]) potted(s * 3.7, z, 'ball');
  }
  // ---------- 池畔：一圈塔形盆栽 ----------
  const edge = poolOutline(12, 2.4, 0);
  for (const p of edge) {
    if (p[1] > L.pool.cz - 1 && Math.abs(p[0]) > 2.5) potted(p[0], p[1], 'cone');
  }
  // ---------- 喷水塔环路外缘 ----------
  for (const t of L.towers) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.79;
      const x = t.x + Math.cos(a) * (L.towerPoolR + 4.6);
      const z = t.z + Math.sin(a) * (L.towerPoolR + 4.6);
      if (z > 4.5 && Math.abs(x) < P.x1 - 2 && Math.abs(x) > 5) potted(x, z, i % 2 ? 'ball' : 'cone');
    }
  }
}
