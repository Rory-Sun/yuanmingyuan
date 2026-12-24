import * as THREE from 'three';
import { extrudeOutline } from '../../geo/kit.js';
import { Builder } from '../pieces.js';
import { hall, balustrade, LV, paintedBeam } from '../jz/hall.js';
import { polyPavilion } from '../jz/compound.js';
import { chineseRoof } from '../../geo/croof.js';
import { C } from './layout.js';
import { CY_THEN, CY_PINES } from './yards.js';

/**
 * 海岳开襟：西湖里的一座圆岛，岛上圆台，台上三层楼。
 * 【文】《日下旧闻考》卷八十三："齋北河池潨滙中有圓式崇基，其上樓宇三層為海嶽開襟，四旁枋楔各一"（下层南檐匾"青瑶屿"，顶层匾"乘六龙"）。
 *   乾隆二十四年（1759 年）有题咏。公园的介绍：四面各有码头，驳岸用条石砌、上面一圈汉白玉栏杆，岛上二十四株白皮松；
 *   楼底层每面五间、带重檐的廊，上两层每面三间；南北有配殿，还有四座方亭、三十六间弧形游廊、四座牌楼。
 *   嘉庆、道光两朝有所减撤；1860 年没有烧掉（同治年间查勘时还在），约 1882 年谢满禄拍的照片上只剩一层；1900 年被拆抢，
 *   1920 年代又被挖宝；1993 年清理瓦砾、补砌驳岸。
 * 【遗址】卫星影像上是西湖里一座近乎正圆的岛，直径九十来米（夏季影像上树冠的边缘），四面是一湖荷。
 * 【推定】圆台的高矮、直径；游廊、方亭、配殿、牌楼的位置（照"四面对称"布的）；楼的开间尺寸、屋顶的样子和琉璃的颜色（绿瓦黄剪边）；
 *   二十四株松的位置。
 */
const X = C.hyk.x;
const Z = C.hyk.z;
const RI = C.hyk.r - 1; // 驳岸外沿
const RT = 25; // 上层圆台
const TH = 1.9; // 圆台高

CY_THEN.push([X - RI, Z - RI, X + RI, Z + RI]);
// 二十四株白皮松：下层台上一圈，让开四面的牌楼和码头
for (let i = 0; i < 24; i++) {
  const q = Math.floor(i / 6);
  const k = i % 6;
  const a = (q * Math.PI) / 2 + ((k + 1) / 7) * (Math.PI / 2);
  const r = k % 2 ? 35 : 31;
  CY_PINES.push([X + Math.cos(a) * r, Z + Math.sin(a) * r]);
}

/** 一座木牌楼：四柱三间三楼，绿琉璃顶。局部原点在正中地面，正面朝 +z */
function woodArch(c, pieces, o) {
  const ro = { ...o, group: o.group + '-roof' };
  const p = { ...o, plain: true };
  for (const x of [-4.6, -1.7, 1.7, 4.6]) {
    c.box(0.42, 6.6, 0.42, { x, mat: 'redwall', ...p });
    c.box(0.9, 0.9, 0.9, { x, mat: 'marble', ...p });
    for (const s of [-1, 1]) c.box(0.3, 1.6, 0.9, { x, z: s * 0.6, y: 0, mat: 'marble', ...p }); // 夹杆石
  }
  c.box(9.6, 0.5, 0.36, { y: 5.4, mat: 'dougong', tint: LV, ...p });
  c.add(pieces.geo('cy-woodarch-beam', () => paintedBeam(3.4, 0.9, 0.3)), { y: 6.0, mat: 'caihuaSu', ...o });
  for (const [x, y, w] of [[0, 7.2, 4.6], [-3.15, 6.6, 3.4], [3.15, 6.6, 3.4]]) {
    const key = `cy-woodarch-roof-${w}`;
    let R = null;
    const RR = () => (R ||= chineseRoof({ w, d: 1.6, rise: 0.8, type: 'xieshan', shou: 0.8, tile: 0.3, rows: 3, seed: 23 }));
    c.add(pieces.geo(key + '-t', () => RR().tiles), { x, y, mat: 'tileGreenJ', ...ro });
    c.add(pieces.geo(key + '-r', () => RR().ridges), { x, y, mat: 'glazeYellow', ...ro });
    c.add(pieces.geo(key + '-s', () => RR().soffit), { x, y, mat: 'soffit', ...ro, noShadow: true });
    c.box(w - 0.6, 0.9, 0.5, { x, y: y - 0.45, mat: 'dougong', tint: LV, ...p }); // 顶到瓦底下：矮了会从檐底的缝里看穿屋顶
  }
}

/** 一圈石栏杆：沿半径 r 的圆，从角 a0 到 a1（弧度），局部原点在圆心 */
function ringRail(c, r, a0, a1, y, o) {
  const n = Math.max(2, Math.round(((a1 - a0) * r) / 1.9));
  const ro = { ...o, mat: 'marble', plain: true };
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    c.box(0.24, 1.15, 0.24, { x: Math.cos(a) * r, y, z: Math.sin(a) * r, ry: -a, ...ro });
    if (i < n) {
      const m = a + (a1 - a0) / n / 2;
      const len = 2 * r * Math.sin((a1 - a0) / n / 2);
      c.box(0.14, 0.55, len, { x: Math.cos(m) * r, y: y + 0.12, z: Math.sin(m) * r, ry: -m, ...ro });
      c.box(0.18, 0.1, len, { x: Math.cos(m) * r, y: y + 0.82, z: Math.sin(m) * r, ry: -m, ...ro, noShadow: true });
    }
  }
}

export const haiyue = {
  name: 'haiyue',
  pave({ G, R }) {
    // 盛时：上层圆台四周一圈砖墁地，四条甬路通到码头
    G.blur(2);
    G.disc(X, Z, RI - 1.5);
    G.blur(0);
    R.blur(1);
    R.rect(X - 2, Z - RI, X + 2, Z + RI);
    R.rect(X - RI, Z - 2, X + RI, Z + 2);
    R.blur(0);
  },
  build(pieces) {
    pieces.phase('cyhy', 0.24, 0.6);
    pieces.phase('cyhy-roof', 0.48, 0.84);
    pieces.phase('cyhyl', 0.3, 0.66);
    pieces.phase('cyhyl-roof', 0.52, 0.86);
    const b = new Builder(pieces, { mat: 'stone', group: 'cyhy', fate: 'rise', region: 'cyHy', seed: 6401 });
    const o = { group: 'cyhy' };
    const lo = { group: 'cyhyl' };
    // ---- 驳岸：条石砌，今天也在（1993 年补砌）；盛时上面一圈白石栏杆 ----
    const bank = pieces.geo('cy-hy-bank', () => {
      const g = new THREE.CylinderGeometry(RI + 0.3, RI + 0.6, 1.6, 64, 1, true);
      g.translate(0, -0.65, 0);
      g.deleteAttribute('uv');
      return g;
    });
    b.at({ x: X, z: Z }, (c) => {
      c.add(bank, { mat: 'stoneAshlar', group: 'cyhy-now', fate: 'survive' });
      ringRail(c, RI - 0.2, 0, Math.PI * 2, 0.05, lo);
      // 四面码头：伸进水里的条石台阶
      for (let q = 0; q < 4; q++) {
        const a = (q * Math.PI) / 2;
        c.at({ x: Math.cos(a) * (RI + 1.6), z: Math.sin(a) * (RI + 1.6), ry: -a + Math.PI / 2 }, (d) => {
          for (let k = 0; k < 4; k++) d.box(6, 0.3, 0.9, { y: -0.2 - k * 0.22, z: -0.5 + k * 0.9, mat: 'stoneAshlar', ...o, plain: true });
        });
        // 四面的牌楼（码头上来正对着）
        c.at({ x: Math.cos(a) * (RI - 6), z: Math.sin(a) * (RI - 6), ry: -a + Math.PI / 2 }, (d) => woodArch(d, pieces, lo));
      }
      // ---- 上层圆台：白石须弥座、一圈栏杆、四面台阶 ----
      const drum = pieces.geo('cy-hy-drum', () => {
        const g = new THREE.CylinderGeometry(RT, RT + 0.3, TH, 64);
        g.translate(0, TH / 2, 0);
        g.deleteAttribute('uv');
        return g;
      });
      c.add(drum, { mat: 'marbleAshlar', ...o });
      ringRail(c, RT - 0.3, 0.12, Math.PI / 2 - 0.12, TH, lo);
      ringRail(c, RT - 0.3, Math.PI / 2 + 0.12, Math.PI - 0.12, TH, lo);
      ringRail(c, RT - 0.3, Math.PI + 0.12, (3 * Math.PI) / 2 - 0.12, TH, lo);
      ringRail(c, RT - 0.3, (3 * Math.PI) / 2 + 0.12, Math.PI * 2 - 0.12, TH, lo);
      for (let q = 0; q < 4; q++) {
        const a = (q * Math.PI) / 2;
        c.at({ x: Math.cos(a) * RT, z: Math.sin(a) * RT, ry: -a + Math.PI / 2 }, (d) => {
          const n = 12;
          for (let k = 0; k < n; k++) d.box(5, TH * (1 - (k + 1) / (n + 1)), 0.34, { z: 0.17 + k * 0.34, mat: 'marble', ...o, plain: true });
        });
      }
      // ---- 台上：一圈弧形游廊（每个象限两段、当中一座方亭），南北两座配殿 ----
      const RG = RT - 3.2;
      c.at({ y: TH }, (t) => {
        for (let q = 0; q < 4; q++) {
          const mid = (q * Math.PI) / 2 + Math.PI / 4;
          for (const [a0, a1] of [[mid - Math.PI / 4 + 0.19, mid - 0.09], [mid + 0.09, mid + Math.PI / 4 - 0.19]]) {
            const n = 4;
            for (let k = 0; k < n; k++) {
              const p0 = a0 + ((a1 - a0) * k) / n;
              const p1 = a0 + ((a1 - a0) * (k + 1)) / n;
              // 每间一段直廊，首尾相接成弧
              const ax = Math.cos(p0) * RG;
              const az = Math.sin(p0) * RG;
              const bx = Math.cos(p1) * RG;
              const bz = Math.sin(p1) * RG;
              const len = Math.hypot(bx - ax, bz - az);
              t.at({ x: (ax + bx) / 2, z: (az + bz) / 2, ry: -Math.atan2(bz - az, bx - ax) }, (s) => {
                s.box(len + 0.2, 0.3, 2.8, { mat: 'stone', ...lo, plain: true });
                for (const e of [-1, 1]) for (const w of [-1, 1]) s.box(0.22, 2.9, 0.22, { x: (e * len) / 2, y: 0.3, z: w * 1.1, mat: 'wood', ...lo, plain: true });
                for (const w of [-1, 1]) s.box(len, 0.24, 0.12, { y: 2.95, z: w * 1.1, mat: 'dougong', tint: LV, ...lo, plain: true, noShadow: true });
                const key = 'cy-hy-lang';
                let R = null;
                const RR = () => (R ||= chineseRoof({ w: 3, d: 3.6, rise: 0.8, type: 'gable', tile: 0.5, rows: 3, ends: false, eaveSeg: 1, seed: 5 }));
                s.add(pieces.geo(key + '-t', () => RR().tiles), { y: 3.15, sx: (len + 0.25) / 3, mat: 'tileGreenJ', group: 'cyhyl-roof' });
                s.add(pieces.geo(key + '-r', () => RR().ridges), { y: 3.15, sx: (len + 0.25) / 3, mat: 'glazeYellow', group: 'cyhyl-roof' });
                s.add(pieces.geo(key + '-s', () => RR().soffit), { y: 3.15, sx: (len + 0.25) / 3, mat: 'soffit', group: 'cyhyl-roof', noShadow: true });
                // 廊子两头的博缝板：把瓦和檐底之间的口子封上
                const end = pieces.geo(key + '-end', () => {
                  const { H } = RR();
                  const up = [];
                  for (let i = 0; i <= 16; i++) up.push([-1.8 + i * 0.225, H(1 - Math.abs(-1.8 + i * 0.225) / 1.8) + 0.06]);
                  return extrudeOutline([...up, ...up.map(([z, y]) => [z, y - 0.33]).reverse()].reverse(), 0.07).rotateY(Math.PI / 2);
                });
                for (const e of [-1, 1]) if (k === (e < 0 ? 0 : n - 1)) s.add(end, { x: e * (len + 0.25) / 2, y: 3.15, mat: 'wood', group: 'cyhyl-roof', noShadow: true });
              });
            }
          }
          polyPavilion(t, pieces, Math.cos(mid) * RG, Math.sin(mid) * RG, { sides: 4, r: 2.4, colH: 3.2, group: 'cyhyl', plinth: 0.35, roofMat: 'tileGreenJ' });
        }
        // 南北配殿：三间，面朝外
        for (const s of [-1, 1]) {
          t.at({ z: s * 13.6, ry: s > 0 ? 0 : Math.PI }, (q) => hall(q, pieces, {
            group: 'cyhy', bays: [3.0, 3.6, 3.0], deep: [1.2, 4.0, 1.2], colH: 3.3, roof: 'xieshan', porch: 'sn', plinth: 0.45, out: 0.7,
            rows: 5, tile: 0.46, paint: 'su', lattice: 2, doors: [1], backDoors: [1], over: 1.1, roofMat: 'tileGreenJ', ridgeMat: 'glazeYellow',
            stairs: [{ side: 's', at: 0, w: 3 }],
          }));
        }
        // ---- 正中三层楼：底层每面五间、四周一圈廊（腰檐），上两层每面三间 ----
        const L1 = [3.0, 3.3, 3.6, 3.3, 3.0];
        const r1 = hall(t, pieces, {
          group: 'cyhy', bays: L1, deep: L1, colH: 4.4, roof: 'xieshan', ring: true, plinth: 0.8, out: 1.0, rows: 5, tile: 0.46, paint: 'su',
          lattice: 1, doors: [1, 2, 3], backDoors: [1, 2, 3], over: 1.25, rise: 1.6, shou: 2.8, roofMat: 'tileGreenJ', ridgeMat: 'glazeYellow',
          stairs: [{ side: 's', at: 0, w: 4 }, { side: 'n', at: 0, w: 4 }, { side: 'e', at: 0, w: 4 }, { side: 'w', at: 0, w: 4 }],
        });
        t.at({ y: r1.eaveY - 0.05 }, (u) => {
          const L2 = [3.2, 3.8, 3.2];
          const r2 = hall(u, pieces, {
            group: 'cyhy', bays: L2, deep: L2, colH: 3.6, roof: 'xieshan', plinth: 0.75, out: 0.35, rows: 5, tile: 0.46, paint: 'su', lattice: 1,
            doors: [0, 1, 2], backDoors: [0, 1, 2], over: 1.2, rise: 1.4, shou: 2.2, roofMat: 'tileGreenJ', ridgeMat: 'glazeYellow',
          });
          u.at({ y: r2.y0 }, (q) => balustrade(q, r2.W + 0.5, r2.D + 0.5, { group: 'cyhy', h: 0.95 }));
          u.at({ y: r2.eaveY - 0.05 }, (w) => {
            const L3 = [2.8, 3.4, 2.8];
            const r3 = hall(w, pieces, {
              group: 'cyhy', bays: L3, deep: L3, colH: 3.2, roof: 'xieshan', plinth: 0.75, out: 0.35, rows: 6, tile: 0.46, paint: 'su', lattice: 1,
              doors: [0, 1, 2], backDoors: [0, 1, 2], over: 1.2, roofMat: 'tileGreenJ', ridgeMat: 'glazeYellow',
            });
            w.at({ y: r3.y0 }, (q) => balustrade(q, r3.W + 0.5, r3.D + 0.5, { group: 'cyhy', h: 0.95 }));
          });
        });
      });
      // ---- 今天：圆台的残基（一圈低矮的土石台），岛上是树林 ----
      c.add(pieces.geo('cy-hy-mound', () => {
        const g = new THREE.CylinderGeometry(RT - 1.2, RT + 1.5, 0.7, 48);
        g.translate(0, 0.35, 0);
        g.deleteAttribute('uv');
        return g;
      }), { mat: 'siteFill', group: 'cyhy-now', fate: 'survive' });
    });
  },
};
