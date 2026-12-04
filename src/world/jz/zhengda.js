import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { J } from './layout.js';
import { hall, platform, yardWall } from './hall.js';

/**
 * 正大光明一组：出入贤良门 → 月牙河 → 院子 → 正大光明殿（带月台）→ 殿后的寿山。
 *
 * 依据分三类，热点卡片和 README 里照这个说：
 *   文献：殿七间、四围廊、檐柱高一丈六尺（5.12 米）、灰瓦卷棚歇山；月台十二丈二尺 × 四丈二尺 × 高四尺；东西配殿各五楹；出入贤良门五间
 *   图像（《圆明园四十景图》"正大光明"）：红柱、白台基、灰瓦；配殿是硬山、白山墙；门两侧各一座矮些的五间房；虎皮石墙；门前一道弯河、红栏杆、石平桥
 *   推定：各殿的开间尺寸、进深、院子的长宽、河的走向和宽度、台阶的位置 —— 遗址今天是草地，地面上量不到
 */
const X = J.x;
export const ZD = {
  hall: { x: X, z: 1150 },
  gate: { x: X, z: 1232 },
  moat: [[X - 96, 1247], [X - 40, 1247], [X - 28, 1257], [X + 28, 1257], [X + 40, 1247], [X + 96, 1247]],
  moatW: 7,
  bridges: [-15, 0, 15], // 三座桥，都跨在河的中段
  wallX: 84,
};
J.waters.push({ line: ZD.moat, w: ZD.moatW });

/** 一块竖着的笋石 */
function sunStone(seed) {
  const g = new THREE.IcosahedronGeometry(0.5, 2);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 9 + seed) * Math.sin(v.y * 7 + seed * 1.3) * Math.sin(v.z * 8 + seed * 0.7);
    const t = v.y + 0.5; // 0..1 自下而上
    const taper = 0.55 + 0.6 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1));
    v.x *= taper * (1 + n * 0.5);
    v.z *= taper * 0.7 * (1 - n * 0.4);
    v.y = t;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

/** 木栏杆：望柱 + 上下两道横木，沿一条线 */
function railing(b, pieces, x0, z0, x1, z1, opt) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 0.6) return;
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  const n = Math.max(1, Math.round(len / 2.2));
  b.at({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry }, (c) => {
    for (let i = 0; i <= n; i++) c.box(0.14, 1.15, 0.14, { x: -len / 2 + (i / n) * len, mat: 'wood', plain: true, ...opt });
    c.box(len, 0.09, 0.09, { y: 0.92, mat: 'wood', plain: true, ...opt });
    c.box(len, 0.07, 0.07, { y: 0.45, mat: 'wood', plain: true, ...opt });
  });
}

export const zhengda = {
  pave({ R, G, B }) {
    const { hall: H, gate: Gt } = ZD;
    // ---- 盛时：院子里的砖墁地 ----
    R.blur(1.5);
    R.rect(X - 26, H.z - 13, X + 26, H.z + 26); // 殿的四周和月台
    R.rect(X - 4.5, H.z + 20, X + 4.5, Gt.z); // 中间的御路，穿过门、过桥
    R.rect(X - 44, 1193.5, X + 44, 1198.5); // 通向两座配殿
    R.rect(X - 36, Gt.z - 8, X + 36, Gt.z + 9); // 门内外
    R.rect(X - 27, Gt.z + 8, X + 27, Gt.z + 21); // 门前到河边
    R.rect(X - 27, Gt.z + 29, X + 27, Gt.z + 50); // 河对岸
    R.rect(X - 52, 1186, X - 38, 1206);
    R.rect(X + 38, 1186, X + 52, 1206);
    R.blur(0);
    // 院子里其余的地方是修剪过的草地
    G.blur(6);
    G.rect(X - ZD.wallX + 2, 1130, X + ZD.wallX - 2, Gt.z - 4);
    G.blur(0);
    // ---- 今天：公园的路 ----
    B.blur(2);
    B.line(X - 190, 1186, X + 190, 1186, 5); // 遗址南面东西向的园路
    B.line(X, 1186, X, 1132, 3); // 从园路走到寿山脚下
    B.line(X - 60, 1132, X + 60, 1132, 2.4);
    B.blur(0);
  },

  build(pieces) {
    const { hall: H, gate: Gt } = ZD;
    pieces.phase('zd', 0.08, 0.52);
    pieces.phase('zd-roof', 0.4, 0.72);
    pieces.phase('zdside', 0.2, 0.6);
    pieces.phase('zdside-roof', 0.5, 0.8);
    pieces.phase('zdwall', 0.3, 0.7);
    pieces.phase('zdfill', 0.02, 0.2);
    const b = new Builder(pieces, { mat: 'stone', group: 'zd', fate: 'rise', region: 'zd', seed: 811 });

    // ---- 正大光明殿 ----
    b.at({ x: H.x, z: H.z }, (c) => {
      const r = hall(c, pieces, {
        group: 'zd',
        bays: [1.6, 4.4, 4.8, 4.8, 5.25, 4.8, 4.8, 4.4, 1.6],
        deep: [1.6, 4.27, 4.27, 4.27, 1.6],
        colH: 5.12,
        plinth: 1.5,
        out: 1.3,
        roof: 'xieshan',
        ring: true,
        doors: [1, 2, 3, 4, 5],
        backDoors: [3],
        dougong: true,
        over: 1.5,
        tile: 0.42,
        rows: 10,
        stairs: [{ side: 'n', at: 0, w: 5 }, { side: 'e', at: 0, w: 3 }, { side: 'w', at: 0, w: 3 }],
      });
      // 月台：殿前一座宽大的平台，比殿的台基矮一步
      const mw = 39;
      const md = 13.4;
      c.at({ z: r.D / 2 + 1.3 + md / 2 - 0.02 }, (m) => {
        platform(m, pieces, {
          w: mw, d: md, h: 1.3, group: 'zd',
          stairs: [{ side: 's', at: 0, w: 6.4 }, { side: 's', at: -13, w: 3.2 }, { side: 's', at: 13, w: 3.2 }, { side: 'e', at: 0, w: 3.2 }, { side: 'w', at: 0, w: 3.2 }],
        });
      });
    });

    // ---- 东西配殿：各五间，硬山，前出廊，脸朝院子 ----
    for (const s of [-1, 1]) {
      b.at({ x: X + s * 46, z: 1196, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 }, (c) => {
        hall(c, pieces, {
          group: 'zdside',
          bays: [3.5, 3.7, 4.0, 3.7, 3.5],
          deep: [5.4, 1.5],
          colH: 3.7,
          plinth: 0.6,
          roof: 'yingshan',
          porch: 's',
          doors: [2],
          stairs: [{ side: 's', at: 0, w: 4 }],
        });
      });
    }

    // ---- 出入贤良门：五间门殿，当中三间开门 ----
    b.at({ x: Gt.x, z: Gt.z }, (c) => {
      hall(c, pieces, {
        group: 'zdside',
        bays: [3.6, 3.9, 4.4, 3.9, 3.6],
        deep: [1.8, 3.8, 1.8],
        colH: 4.3,
        plinth: 0.8,
        roof: 'xieshan',
        porch: 'sn',
        doors: [1, 2, 3],
        backDoors: [1, 2, 3],
        open: true,
        dougong: true,
        over: 1.35,
        stairs: [{ side: 's', at: 0, w: 12.6 }, { side: 'n', at: 0, w: 12.6 }],
      });
      // 打开的门扇：红漆板门，朝里开
      for (const dx of [-4.15, 0, 4.15]) {
        for (const s of [-1, 1]) c.box(0.09, 3.5, 1.7, { x: dx + s * 1.75, y: 0.8, z: -1.9 - 0.85, mat: 'wood', plain: true, group: 'zdside', fate: 'rise' });
      }
    });
    // 门两侧各一座五间的朝房，比门矮
    for (const s of [-1, 1]) {
      b.at({ x: X + s * 24.2, z: Gt.z }, (c) => {
        hall(c, pieces, {
          group: 'zdside',
          bays: [3.3, 3.3, 3.4, 3.3, 3.3],
          deep: [4.6, 1.4],
          colH: 3.3,
          plinth: 0.45,
          roof: 'yingshan',
          porch: 's',
          doors: [2],
          stairs: [{ side: 's', at: 0, w: 3.4 }],
        });
      });
    }

    // ---- 虎皮石墙：门的两翼向外，再折向北，把院子围起来 ----
    const wo = { mat: 'rubbleWall', group: 'zdwall', h: 3.0 };
    const WX = ZD.wallX;
    for (const s of [-1, 1]) {
      const a = X + s * 32.8;
      const gx = X + s * 58; // 墙上的小红门
      yardWall(b, pieces, a, Gt.z, gx - s * 1.3, Gt.z, wo);
      yardWall(b, pieces, gx + s * 1.3, Gt.z, X + s * WX, Gt.z, wo);
      yardWall(b, pieces, X + s * WX, Gt.z, X + s * WX, 1128, wo);
      b.at({ x: gx, z: Gt.z }, (c) => {
        c.box(2.6, 2.7, 0.2, { mat: 'wood', plain: true, group: 'zdwall' });
        c.box(3.4, 0.5, 0.7, { y: 2.7, mat: 'rubbleWall', plain: true, group: 'zdwall' });
        c.box(3.8, 0.22, 1.1, { y: 3.2, mat: 'tileGrey', plain: true, group: 'zdwall' });
      });
    }

    // ---- 月牙河：两岸的红栏杆、三座石平桥 ----
    const ro = { group: 'zdwall', fate: 'rise', noShadow: false };
    const off = ZD.moatW / 2 + 0.2;
    const M = ZD.moat;
    const bw = [5, 6.4, 5]; // 三座桥的宽
    for (const side of [-1, 1]) {
      // 河的两岸各一道：把折线朝法线方向平移（斜的那两段单独算）
      const P = M.map(([x, z], i) => {
        const a = M[Math.max(0, i - 1)];
        const c2 = M[Math.min(M.length - 1, i + 1)];
        const dx = c2[0] - a[0];
        const dz = c2[1] - a[1];
        const l = Math.hypot(dx, dz);
        return [x + (-dz / l) * off * side * 1.08, z + (dx / l) * off * side * 1.08];
      });
      for (let i = 0; i < P.length - 1; i++) {
        if (i !== 2) {
          railing(b, pieces, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], ro);
          continue;
        }
        // 中段：在桥头断开
        let x0 = P[i][0];
        const z = P[i][1];
        ZD.bridges.forEach((bx, k) => {
          railing(b, pieces, x0, z, X + bx - bw[k] / 2 - 0.1, z, ro);
          x0 = X + bx + bw[k] / 2 + 0.1;
        });
        railing(b, pieces, x0, z, P[i + 1][0], z, ro);
      }
    }
    const mz = M[2][1];
    ZD.bridges.forEach((bx, k) => {
      b.at({ x: X + bx, z: mz, group: 'zdwall' }, (c) => {
        const L = ZD.moatW + 2.4;
        c.box(bw[k], 0.42, L, { y: -0.14, mat: 'stone', plain: true });
        for (const pz of [-1.6, 1.6]) c.box(bw[k] - 0.6, 1.2, 0.7, { y: -1.3, z: pz, mat: 'stone', plain: true }); // 桥墩
        for (const s of [-1, 1]) {
          // 石栏板与望柱
          c.box(0.2, 0.62, L - 0.3, { x: s * (bw[k] / 2 - 0.16), y: 0.28, mat: 'marble', plain: true });
          for (let i = 0; i <= 4; i++) c.box(0.24, 1.0, 0.24, { x: s * (bw[k] / 2 - 0.16), y: 0.28, z: -L / 2 + 0.2 + (i / 4) * (L - 0.4), mat: 'marble' });
        }
      });
    });

    // ---- 今天：河早就填平了 —— 一条发掘后回填的土带，复原时沉下去露出河来 ----
    for (let i = 0; i < M.length - 1; i++) {
      const [x0, z0] = M[i];
      const [x1, z1] = M[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0) + ZD.moatW * 0.8;
      b.at({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) }, (c) => {
        c.box(len, 0.5, ZD.moatW + 3.4, { y: -0.46, mat: 'earth', plain: true, fate: 'rubble', group: 'zdfill', noShadow: true });
      });
    }

    // ---- 今天：门址上盖着考古发掘的保护棚（卫星图上看得到；大小和位置只是示意）----
    for (const [dx, z, w, d] of [[0, 1231, 46, 22]]) {
      b.at({ x: X + dx, z, fate: 'rubble', group: 'zdfill' }, (c) => {
        c.box(w, 0.25, d, { y: 4.2, mat: 'plaster', plain: true });
        c.box(w - 0.4, 0.04, d - 0.4, { y: 4.16, mat: 'whitewash', plain: true, noShadow: true }); // 棚顶的底面是浅色的板
        c.box(w + 0.6, 0.5, 0.3, { y: 3.8, z: d / 2, mat: 'tileGrey', plain: true });
        c.box(w + 0.6, 0.5, 0.3, { y: 3.8, z: -d / 2, mat: 'tileGrey', plain: true });
        for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) c.box(0.22, 4.2, 0.22, { x: -w / 2 + 0.4 + (i / 6) * (w - 0.8), z: s * (d / 2 - 0.3), mat: 'tileGrey', plain: true });
      });
    }

    // ---- 寿山上的笋石（《四十景图》上殿后山头立着几根）----
    const S = J.shou;
    const stones = [0, 1, 2].map((k) => pieces.geo(`jz-sunshi-${k}`, () => sunStone(3 + k * 11)));
    const spots = [[-0.52, 0.1, 5.2], [-0.3, -0.25, 3.4], [-0.12, 0.2, 6.4], [0.05, -0.1, 4.2], [0.22, 0.25, 5.6], [0.4, -0.2, 3.8], [0.58, 0.1, 4.6], [-0.7, -0.1, 2.8], [0.72, -0.15, 3.0]];
    spots.forEach(([u, v, h], i) => {
      const x = S.x + u * S.rx;
      const z = S.z + v * S.rz;
      b.add(stones[i % 3], { x, y: pieces.groundY(x, z) - 0.3, z, sx: 0.9 + (i % 3) * 0.25, sy: h, sz: 1, ry: i * 1.7, mat: 'stone', group: 'zdwall', fate: 'rise' });
    });
  },
};
