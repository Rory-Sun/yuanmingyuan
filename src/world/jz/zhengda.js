import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { J } from './layout.js';
import { hall, platform, rearAnnex, yardWall } from './hall.js';
import { zhengdaRoom } from './zdroom.js';
import { RNG } from '../../lib/rng.js';
import { cliffGeometry, rockGeometry, spireGeometry } from '../../geo/rock.js';

/**
 * 正大光明一组：出入贤良门 → 月牙河 → 院子 → 正大光明殿（带月台）→ 殿后的寿山。
 *
 * 依据分三类，热点卡片和 README 里照这个说：
 *   文献：殿七间、四围廊、檐柱高一丈六尺（5.12 米）、灰瓦卷棚歇山；月台十二丈二尺 × 四丈二尺 × 高四尺；东西配殿各五楹；出入贤良门五间
 *   图像（《圆明园四十景图》"正大光明"）：红柱、白台基、灰瓦；配殿是硬山、白山墙；门两侧各一座矮些的五间房；虎皮石墙；门前一道弯河、红栏杆、石平桥
 *   推定：各殿的开间尺寸、进深、院子的长宽、河的走向和宽度、台阶的位置 —— 遗址今天是草地，地面上量不到
 *   1793 年马戛尔尼使团的 Barrow 画过一张带比例尺的平面（Staunton 书的图册第 21 图）：殿内净空三十三米半 × 十二米八，和这里推定的正好对上；
 *   图上后墙当中凸出去三间，宝座就在那儿 —— 照着接出去（顶子怎么接是推定）；正面七间全是隔扇（Staunton：可全开可全关），东西两山是实墙。室内见 zdroom.js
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
  // 今天月牙河早已填平：一条和四周同样的地面盖在河道上，复原开始后沉到水下
  attach(group, ground) {
    const pos = [];
    const hw = ZD.moatW / 2 + 1.2;
    const M = ZD.moat;
    for (let i = 0; i < M.length - 1; i++) {
      const [x0, z0] = M[i];
      const [x1, z1] = M[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      const ux = (x1 - x0) / len;
      const uz = (z1 - z0) / len;
      const ax = x0 - ux * hw;
      const az = z0 - uz * hw;
      const bx = x1 + ux * hw;
      const bz = z1 + uz * hw;
      const nx = -uz * hw;
      const nz = ux * hw;
      const q = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
      for (const k of [0, 1, 2, 0, 2, 3]) pos.push(q[k][0], 0, q[k][1]); // 从上往下看逆时针：法线朝上
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    this.fill = new THREE.Mesh(geo, ground.fillMaterial());
    this.fill.receiveShadow = true;
    this.fill.position.y = 0.04;
    group.add(this.fill);
  },
  setProgress(p) {
    if (!this.fill) return;
    const k = Math.min(1, Math.max(0, (p - 0.12) / 0.16));
    this.fill.position.y = 0.04 - k * k * (3 - 2 * k) * 2.6;
    this.fill.visible = k < 1;
  },

  pave({ R, S, B }) {
    const { hall: H, gate: Gt } = ZD;
    // ---- 盛时：院子里的砖墁地 ----
    R.blur(1.5);
    // 《四十景图》"正大光明"：院子是一片素土，只有当中一条很宽的砖石御路从殿前穿过门、过桥往南；门前到河边、河对岸也是素土
    R.rect(X - 23, H.z - 10.5, X + 23, H.z + 25); // 殿和月台四周的散水
    R.rect(X - 6, H.z + 20, X + 6, Gt.z + 21); // 御路，穿过门到桥头
    R.rect(X - 6, Gt.z + 29, X + 6, 1302); // 过桥往南，接大宫门
    R.rect(X - 44, 1194.4, X + 44, 1197.6); // 通向两座配殿
    R.rect(X - 35, Gt.z - 6.5, X + 35, Gt.z + 6.5); // 门和两座朝房的散水
    for (const s of [-1, 1]) {
      R.rect(X + s * 45 - 6, 1185, X + s * 45 + 6, 1207);
      R.rect(X + s * 15 - 2.5, Gt.z + 6, X + s * 15 + 2.5, Gt.z + 21); // 两边的桥
    }
    R.blur(0);
    S.blur(3);
    S.rect(X - ZD.wallX, H.z - 14, X + ZD.wallX, Gt.z);
    S.rect(X - 66, Gt.z, X + 66, Gt.z + 58);
    // ---- 今天：公园的路 ----
    B.blur(2);
    B.line(X - 190, 1186, X + 190, 1186, 5); // 遗址南面东西向的园路
    B.line(X, 1186, X, 1132, 3); // 从园路走到寿山脚下
    B.line(X - 60, 1132, X + 60, 1132, 2.4);
    B.rect(X - 37, Gt.z - 10, X + 37, Gt.z + 10); // 保护棚底下：发掘过的土面
    B.line(X, Gt.z + 10, X, 1290, 4); // 棚子往南出去的路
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
    pieces.phase('zdin', 0.5, 0.86);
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
        doors: [0, 1, 2, 3, 4, 5, 6],
        openMid: 3,
        annex: { w0: 7.425, w1: 6.2 },
        dougong: true,
        lattice: 4, // 正殿用菱花（等级最高的一种；推定）
        over: 1.5,
        tile: 0.42,
        rows: 10,
        stairs: [{ side: 'e', at: 0, w: 3 }, { side: 'w', at: 0, w: 3 }],
      });
      rearAnnex(c, pieces, { xs: [-7.425, -2.625, 2.625, 7.425], z0: -r.D / 2, zWall: -r.D / 2 + 1.6, w1: 6.2, d: 3.2, ring: 1.6, colH: 5.12, plinth: 1.5, out: 1.3, over: 1.5, tile: 0.42, rows: 8, group: 'zd' });
      zhengdaRoom(c, pieces);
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
          lattice: 1,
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
        lattice: 3,
        dougong: true,
        over: 1.35,
        stairs: [{ side: 's', at: 0, w: 12.6 }, { side: 'n', at: 0, w: 12.6 }],
      });
      // 打开的门扇：红漆板门，朝里开
      for (const dx of [-4.15, 0, 4.15]) {
        for (const s of [-1, 1]) c.box(0.09, 3.5, 1.7, { x: dx + s * 1.75, y: 0.8, z: -1.9 - 0.85, mat: 'wood', plain: true, group: 'zdside', fate: 'rise' });
      }
    });
    // 御路当中一溜长条石板（画上是灰砖路正中一条浅色的石路）
    for (const [z0, z1] of [[H.z + 25.5, Gt.z - 6.5], [Gt.z + 6.5, Gt.z + 20.5], [Gt.z + 30, 1301]]) {
      const n = Math.round((z1 - z0) / 1.5);
      const dz = (z1 - z0) / n;
      for (let i = 0; i < n; i++) b.box(3.2, 0.12, dz - 0.03, { x: X, y: -0.085, z: z0 + (i + 0.5) * dz, mat: 'stone', plain: true, group: 'zdwall', noShadow: true });
    }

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

    // ---- 今天：门址经过考古发掘，上面盖着一座钢架保护棚（卫星图上看得到一座浅色的大棚；棚的样子、大小只是示意）----
    // 棚下是揭露出来的门殿和两座朝房的基址：一圈条石、几排柱础，四周一道铁栏杆
    const sh = { fate: 'rubble', group: 'zdfill' };
    b.at({ x: X, z: Gt.z }, (c) => {
      const w = 74;
      const d = 22;
      const eave = 4.6;
      const slope = 0.2;
      const n = 10;
      const half = d / 2 + 0.7;
      const rise = Math.tan(slope) * half;
      for (let i = 0; i <= n; i++) {
        const x = -w / 2 + (i / n) * w;
        for (const s of [-1, 1]) c.box(0.3, eave, 0.3, { x, z: s * d / 2, mat: 'tileGrey', plain: true, ...sh });
        // 桁架：下弦一道横梁，上弦两道斜梁，当中一根竖杆
        c.box(0.22, 0.24, d, { x, y: eave - 0.24, mat: 'tileGrey', plain: true, ...sh, noShadow: true });
        for (const s of [-1, 1]) c.box(0.2, 0.22, half / Math.cos(slope), { x, y: eave + rise / 2 - 0.05, z: (s * half) / 2, rx: s * slope, mat: 'tileGrey', plain: true, ...sh, noShadow: true });
        c.box(0.16, rise, 0.16, { x, y: eave, mat: 'tileGrey', plain: true, ...sh, noShadow: true });
      }
      // 屋面：两坡浅灰色的彩钢板
      for (const s of [-1, 1]) c.box(w + 1.2, 0.14, half / Math.cos(slope) + 0.3, { y: eave + rise / 2 + 0.12, z: (s * half) / 2, rx: s * slope, mat: 'plaster', plain: true, ...sh });
      // 檐口一道封檐板
      for (const s of [-1, 1]) c.box(w + 1.2, 0.45, 0.12, { y: eave - 0.2, z: s * (half + 0.15), mat: 'whitewash', plain: true, ...sh, noShadow: true });
      // 揭露出来的基址
      const kerb = (cx, cw, cd) => {
        c.box(cw, 0.3, 0.45, { x: cx, z: cd / 2, mat: 'stone', ...sh });
        c.box(cw, 0.3, 0.45, { x: cx, z: -cd / 2, mat: 'stone', ...sh });
        c.box(0.45, 0.3, cd, { x: cx - cw / 2, mat: 'stone', ...sh });
        c.box(0.45, 0.3, cd, { x: cx + cw / 2, mat: 'stone', ...sh });
        c.box(cw - 0.4, 0.12, cd - 0.4, { x: cx, mat: 'earth', plain: true, ...sh, noShadow: true });
      };
      kerb(0, 21, 9);
      for (const s of [-1, 1]) kerb(s * 24.2, 18.2, 7.6);
      for (const x of [-9.3, -5.6, -1.95, 1.95, 5.6, 9.3]) for (const z of [-3.7, 0, 3.7]) c.box(0.8, 0.22, 0.8, { x, z, mat: 'stone', ...sh });
      // 铁栏杆
      const rail = (x0, z0, x1, z1) => {
        const len = Math.hypot(x1 - x0, z1 - z0);
        c.at({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) }, (r) => {
          const m = Math.round(len / 2.5);
          for (let i = 0; i <= m; i++) r.box(0.06, 1.05, 0.06, { x: -len / 2 + (i / m) * len, mat: 'tileGrey', plain: true, ...sh, noShadow: true });
          r.box(len, 0.05, 0.05, { y: 1.0, mat: 'tileGrey', plain: true, ...sh, noShadow: true });
          r.box(len, 0.04, 0.04, { y: 0.5, mat: 'tileGrey', plain: true, ...sh, noShadow: true });
        });
      };
      rail(-35, -9.5, 35, -9.5);
      rail(-35, 9.5, 35, 9.5);
      rail(-35, -9.5, -35, 9.5);
      rail(35, -9.5, 35, 9.5);
    });

    // ---- 寿山：殿后一道壁立的叠石，崖前、山头立着笋石 ----
    // 【文】乾隆《正大光明》诗序："屋後峭石壁立，玉筍嶙峋"；【图】《四十景图》上殿后是一座石头山，山头立着几根尖石、长着松
    // 【推定】石壁多长多高、每块石头的位置和样子；今天山还在，上面还剩几块石头没查到，坡上、崖脚的留了三成，另有几块倒伏半埋的
    const S = J.shou;
    const cliffs = [0, 1, 2, 3, 4, 5].map((k) => pieces.geo(`jz-cliff-${k}`, () => cliffGeometry(3 + k * 7)));
    const spires = [0, 1, 2].map((k) => pieces.geo(`jz-spire-${k}`, () => spireGeometry(4 + k * 9)));
    const lows = [1, 0.8, 1.15, 0.95].map((st, k) => pieces.geo(`jz-low-${k}`, () => rockGeometry(44 + k * 13, st, 0.14)));
    const r = new RNG(7177);
    const o = { mat: 'taihu', group: 'zdrock', fate: 'rise' };
    pieces.phase('zdrock', 0.28, 0.66);
    const put = (geo, x, zz, { sink = 0.3, ...q }) => b.add(geo, { x, y: pieces.groundY(x, zz) - sink, z: zz, ...o, ...q });
    const left = () => (r.chance(0.3) ? 'survive' : 'rise');
    // 石壁的高低：当中偏西一处主峰，东头一处次峰，两头收下去
    const peak = (u) => 0.42 + 0.62 * Math.exp(-(((u + 0.24) / 0.24) ** 2)) + 0.46 * Math.exp(-(((u - 0.46) / 0.2) ** 2)) - 0.7 * Math.max(0, Math.abs(u) - 0.75);
    for (let row = 0; row < 3; row++) {
      for (let x = -46 + row * 1.3; x < 46; x += r.range(2.3, 3.5)) {
        const p = peak(x / 46);
        if (row > 0 && p < 0.4 && r.chance(0.6)) continue;
        // 三排不平行：高处往前拱、低处往后让，不然从天上看是一条等宽的带子
        const zz = S.z + 8.6 - row * (1.9 + 0.8 * p) + r.range(-0.7, 0.7) + 1.4 * Math.sin(x * 0.21) + 1.6 * (p - 0.6);
        const h = (row === 0 ? 3.2 : row === 1 ? 4.4 : 3.6) * p * r.range(0.62, 1.32) + 0.9;
        const drop = pieces.groundY(S.x + x, zz) - pieces.groundY(S.x + x, zz + 1.3); // 坡上的石头往下埋到坡脚那一边，前沿不悬空
        put(cliffs[r.int(0, 5)], S.x + x, zz, { sx: r.range(2.5, 3.9), sy: h + drop, sz: r.range(2.4, 3.6), ry: r.range(-0.45, 0.45), sink: 0.5 + Math.max(0, drop) });
      }
    }
    // 崖脚滚落的石头
    for (let i = 0; i < 28; i++) {
      const s = r.range(0.6, 1.6);
      put(lows[r.int(0, 3)], S.x + r.range(-50, 50), S.z + 11.2 + r.range(-0.6, 1.5), { sx: s * r.range(0.9, 1.4), sy: s * r.range(0.5, 0.8), sz: s, ry: r.range(0, 6.28), sink: 0.25 * s, fate: left() });
    }
    // 倒下来、一半陷在土里的大石：盛时混在崖脚的乱石里，今天剩下的主要就是它们
    for (const [dx, dz, s, ry] of [[-34, 8.6, 2.6, 0.4], [-21, 10.2, 3.2, 2.7], [-17.5, 9.4, 2, 1.2], [4, 9.8, 2.4, 0.2], [23, 10, 3, 2.9], [27.5, 8.4, 2.2, 0.9], [39, 7.6, 2.5, 2.2]]) {
      put(lows[Math.abs(Math.round(dx)) % 4], S.x + dx, S.z + dz, { sx: s * 1.35, sy: s * 0.55, sz: s * 0.8, ry, sink: 0.2 * s, fate: 'survive' });
    }
    // 朝湖的一面：石头成组地从土里露出来，从山头一路跌到水边
    for (const [cx, n] of [[-44, 5], [-31, 9], [-19, 6], [-5, 11], [8, 5], [21, 10], [34, 6], [47, 5]]) {
      const top = r.range(-1.5, 1.5);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const s = r.range(1.3, 2.6) * (1.1 - 0.45 * t);
        const x = S.x + cx + r.range(-3, 3) * (0.6 + t);
        const zz = S.z + top - t * 10.5 + r.range(-0.8, 0.8);
        const cliff = r.chance(0.55);
        put(cliff ? cliffs[r.int(0, 5)] : lows[r.int(0, 3)], x, zz, { sx: s * r.range(1, 1.5), sy: s * (cliff ? r.range(0.8, 1.35) : r.range(0.6, 0.9)), sz: s * r.range(0.9, 1.3), ry: Math.PI + r.range(-0.7, 0.7), sink: 0.3 * s, fate: left() });
      }
    }
    // 笋石：三五根一组，高的在当中；崖前两组、山头四组
    for (const [cx, dz, n, hh] of [[-22, 11.6, 4, 4.6], [27, 11.4, 3, 3.8], [-33, 1.5, 4, 4.2], [-10, -0.5, 5, 5.4], [12, 0.8, 3, 3.6], [36, 0.5, 4, 4.4]]) {
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + cx;
        const d = i === 0 ? 0 : r.range(0.7, 1.5);
        const h = hh * (i === 0 ? 1 : r.range(0.45, 0.8));
        const w = r.range(1.5, 2.2) * (0.6 + h * 0.12);
        put(spires[(i + n) % 3], S.x + cx + Math.cos(a) * d, S.z + dz + Math.sin(a) * d * 0.7, { sx: w, sy: h, sz: w, ry: r.range(0, 6.28), sink: 0.4 });
      }
    }
  },
};
