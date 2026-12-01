import * as THREE from 'three';
import { Builder } from './pieces.js';
import { L, poolOutline } from './layout.js';
import { flatShape, merge, sweep } from '../geo/kit.js';
import { deerStatue, houndStatue, HOUND_MOUTH } from '../geo/statues.js';
import { yawOf } from './parts.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// 池沿剖面：以池岸线为内缘，[向外, 向上]，自外侧底部绕过顶面回到内侧水下
const RIM = [[0.62, 0], [0.62, 0.12], [0.54, 0.18], [0.54, 0.5], [0.62, 0.56], [0.62, 0.66], [-0.03, 0.66], [-0.03, 0.56], [0.03, 0.5], [0.03, 0]];

// 池中的湖石：深色
const ROCK_TINT = new THREE.Color(0.3, 0.3, 0.28);
// 池底常年浸水，是偏青的深色
const FLOOR_TINT = new THREE.Color(0.42, 0.5, 0.5);

const circle = (cx, cz, r, n = 56) => {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return pts;
};

/**
 * 水法：菊花式喷水池、"猎狗逐鹿"铜像、两座十三级喷水塔及其水池。
 * 复原依据：铜版画《大水法正面》——池心铜梅花鹿，鹿角喷水八道；两侧十只铜犬口吐水柱直射鹿身；
 *           左右前方各一座方形十三级喷水塔，塔顶喷水，四周八十八根铜管齐喷。
 * 返回喷泉系统需要的喷口与水面信息。
 */
export function buildWaterworks(pieces) {
  const P = L.pool;
  pieces.zone('pool', { cx: P.cx, cz: P.cz + 1, rx: 17, rz: 9, piles: [[-9, 9, 3, 0.6], [10, 12, 3, 0.7]] });
  pieces.phase('pool', 0.3, 0.52);
  pieces.phase('bronze', 0.62, 0.8);
  pieces.phase('tower', 0.36, 0.66);
  for (const g of ['pool', 'tower']) pieces.patina(g, 0.2); // 与大水法同年（1759）

  const b = new Builder(pieces, { mat: 'marble', group: 'pool', zone: 'pool', seed: 311, lostAs: 'pop' });
  const G = (key, f) => pieces.geo(key, f);
  const jets = { rim: [], antlers: null, hounds: [], towers: [], towerPools: [] };
  const waters = [];

  // ---------- 菊花式喷水池 ----------
  const outline = poolOutline(168);
  b.add(G('pool-rim', () => sweep(RIM, outline, { closed: true, smoothPath: true })), { fate: 'rise' });
  b.add(G('pool-floor', () => flatShape(poolOutline(120, 0.02), 0.04)), { mat: 'paving', fate: 'rise', order: 0, noShadow: true, tint: FLOOR_TINT });
  waters.push({ outline: poolOutline(120, -0.04), level: P.water, floor: 0.05 });
  // 遗址上残存的几段池沿石
  for (let i = 0; i < 26; i++) {
    const p = outline[Math.floor((i / 26) * outline.length + 3) % outline.length];
    const q = outline[(Math.floor((i / 26) * outline.length + 3) + 2) % outline.length];
    b.box(1.5, 0.6, 0.5, { x: p[0], z: p[1], ry: yawOf(q[0] - p[0], q[1] - p[1]), fate: [0.3, 0.5], mat: 'stone', lean: 0.03, sink: 0.12 });
  }
  // 沿池岸的一圈小喷嘴
  const ring = poolOutline(46, -1.0);
  for (const p of ring) if (p[1] > P.zMin + 1.2) jets.rim.push([p[0], P.water, p[1]]);

  // ---------- 猎狗逐鹿 ----------
  const deerX = P.cx;
  const deerZ = P.cz + 0.6;
  const rockH = 0.9;
  // 鹿脚下的石山
  const rockGeo = (detail) => () => {
    // 先合并顶点再加起伏：这样法线是连续的，石头是圆浑的一整块，而不是一片片棱面
    const g = mergeVertices(new THREE.IcosahedronGeometry(1.5, detail).deleteAttribute('uv').deleteAttribute('normal'), 1e-4);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      // 大起伏定出几个峰和凹，小起伏给表面添上孔洞般的褶皱
      const big = Math.sin(v.x * 2.3 + 1.3) * Math.sin(v.y * 3.1 + 0.4) * Math.sin(v.z * 2.7 + 2.2);
      const mid = Math.sin(v.x * 6.1 + 0.7) * Math.sin(v.y * 7.3 + 1.9) * Math.sin(v.z * 5.7 + 0.2);
      const fine = Math.sin(v.x * 13.7) * Math.sin(v.y * 11.9 + 0.6) * Math.sin(v.z * 12.3 + 1.1);
      v.multiplyScalar(1 + big * 0.3 + mid * 0.11 + fine * 0.04);
      v.y = Math.max(-0.2, v.y * 0.62);
      // 顶上压平一块，给鹿站
      if (v.y > 0.78) v.y = 0.78 + (v.y - 0.78) * 0.25;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  };
  const gRock = G('deer-rock', rockGeo(4));
  const gRockLo = G('hound-rock', rockGeo(3)); // 铜犬脚下的十块：小一号，网格也省一档
  b.add(gRock, { x: deerX, y: 0.2, z: deerZ, mat: 'stone', fate: 'pop', tint: ROCK_TINT });
  // 铜像是在 Blender 里雕塑的（见 geo/statues.js）：头朝 +x，摆进场景时鹿转向正南
  const deerY = rockH + 0.07;
  const gDeer = G('bronze-deer', deerStatue);
  b.add(gDeer, { x: deerX, y: deerY, z: deerZ, ry: -Math.PI / 2, mat: 'bronze', group: 'bronze', fate: 'pop' });
  // 鹿角喷水八道：左右各四个角尖（主干梢、眉叉、中叉、后叉）各出一道
  const TIPS = [
    // 角尖在雕像自身坐标里的位置 [前, 上, 侧]，出水初速 [前, 上, 侧]
    [[0.89, 3.12, 0.32], [0.3, 6.2, 0.9]],
    [[1.12, 2.54, 0.22], [1.6, 5.2, 0.5]],
    [[1.0, 2.86, 0.43], [1.0, 5.8, 1.4]],
    [[0.62, 3.1, 0.41], [-1.3, 5.6, 1.0]],
  ];
  jets.antlers = [];
  for (const s of [-1, 1]) for (const [p, v] of TIPS) jets.antlers.push({ from: [deerX + s * p[2], deerY + p[1], deerZ + p[0]], vel: [s * v[2], v[1], v[0]] });
  jets.deer = [deerX, deerY + 1.25, deerZ];
  // 十只铜犬轮流用三种姿态：扑、跃、吠
  const gHounds = [0, 1, 2].map((p) => G(`bronze-hound-${p}`, () => houndStatue(p)));
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const a = (s > 0 ? 0 : Math.PI) + s * (-0.62 + k * 0.31) * (s > 0 ? 1 : -1);
      const rr = 6.0 + (k % 2) * 2.3;
      const x = deerX + Math.cos(a) * rr * 1.25;
      const z = deerZ + Math.sin(a) * rr * 0.62;
      const yaw = yawOf(deerX - x, deerZ - z); // 头朝鹿
      // 脚下是一块露出水面的湖石（和鹿脚下的是同一种石头，压扁、顺着身体拉长）
      b.add(gRockLo, { x, y: 0.1, z, ry: yaw + k * 0.5, sx: 1.12, sy: 0.59, sz: 0.66, mat: 'stone', fate: 'pop', tint: ROCK_TINT });
      const pose = (k + (s > 0 ? 0 : 1)) % 3;
      b.add(gHounds[pose], { x, y: 0.545, z, ry: yaw, mat: 'bronze', group: 'bronze', fate: 'pop' });
      const dx = deerX - x;
      const dz = deerZ - z;
      const d = Math.hypot(dx, dz);
      // 水柱打在鹿身朝向这只犬的一侧，从肩到臀错开，不挤在同一点
      const to = [deerX - Math.sign(dx) * 0.22, deerY + 1.12 + (k % 3) * 0.1, deerZ + (k - 2) * 0.24];
      const [mf, mh] = HOUND_MOUTH[pose];
      jets.hounds.push({ from: [x + (dx / d) * mf, 0.545 + mh, z + (dz / d) * mf], to });
    }
  }

  // ---------- 两座十三级喷水塔 ----------
  for (const t of L.towers) {
    const side = t.x < 0 ? 'w' : 'e';
    const ring2 = circle(t.x, t.z, L.towerPoolR);
    b.add(G(`tower-rim-${side}`, () => sweep(RIM, ring2, { closed: true, smoothPath: true })), { group: 'tower', fate: 'rise', order: 0 });
    b.add(G(`tower-floor-${side}`, () => flatShape(circle(t.x, t.z, L.towerPoolR + 0.02, 40), 0.04)), { group: 'tower', mat: 'paving', fate: 'rise', order: 0, noShadow: true, tint: FLOOR_TINT });
    waters.push({ outline: circle(t.x, t.z, L.towerPoolR - 0.04, 40), level: P.water, floor: 0.05 });
    const tiers = [];
    b.at({ x: t.x, z: t.z, group: 'tower' }, (bb) => {
      // 塔座
      bb.box(4.4, 0.5, 4.4, { mat: 'stone', fate: 'survive', lean: 0.008 });
      let y = 0.5;
      for (let k = 0; k < 13; k++) {
        const s = 3.5 - k * 0.225;
        const h = k === 0 ? 0.8 : 0.6;
        // 今天只剩最下面两三层塔基
        const fate = k < 2 ? 'survive' : k < 4 ? 'debris' : [0, 0.25];
        bb.box(s, h - 0.1, s, { y, fate, lean: 0.006, mat: 'marbleAshlar' });
        bb.box(s + 0.16, 0.1, s + 0.16, { y: y + h - 0.1, fate: k < 2 ? 'survive' : [0, 0.2] });
        y += h;
        tiers.push({ y, s: s + 0.16 });
      }
      // 塔顶的铜喷嘴
      const gNozzle = G('tower-nozzle', () => {
        const g = new THREE.CylinderGeometry(0.06, 0.2, 0.5, 10);
        g.translate(0, 0.25, 0);
        return g;
      });
      bb.add(gNozzle, { y, mat: 'brass', fate: 'pop', group: 'bronze' });
      jets.towers.push({ x: t.x, z: t.z, top: y + 0.5, tiers });
    });
    jets.towerPools.push({ x: t.x, z: t.z, r: L.towerPoolR });
  }

  // 干涸水池里的碎石
  pieces.rubble(26, 'pool', { seed: 3111, max: 1.1 });

  return { jets, waters };
}

export { merge };
