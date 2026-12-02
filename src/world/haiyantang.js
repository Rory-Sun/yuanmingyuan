import * as THREE from 'three';
import { Builder } from './pieces.js';
import { L } from './layout.js';
import { extrudeOutline, flatShape, merge, sweep, xf } from '../geo/kit.js';
import { mirrorX, pierCap, shellFan, urn } from '../geo/classical.js';
import { carvedCartouche, carvedFrieze, carvedPilaster } from '../geo/carved.js';
import { bracketGeo, paintedBand, tiledRoof } from '../geo/roof.js';
import { archGlassGeo, archSurroundGeo, balustrade, muntinGeo, yawOf } from './parts.js';
import { zodiacBody, zodiacHead, zodiacPose, ZODIAC, ZODIAC_MOUTH } from '../geo/statues.js';

/**
 * 海晏堂（乾隆二十四年，1759）—— 西洋楼里最大的一座建筑，坐东朝西。
 *
 * 复原依据：铜版画《海晏堂西面》与通行的复原（含按原样重建的实物）：
 *   正楼上下两层、面阔十一间：正中三间凸出，两翼各三间退后、上层是敞廊，两端各有一座凸出的端亭，上覆琉璃瓦顶；
 *   正门在二层，门外是月台，左右各一道弧形的大台阶环抱着水池降到地面；
 *   月台正面的石壁上嵌一只大蚌壳，水从蚌壳里涌出，顺着叠落的石槽流进楼前的水池；
 *   水池两侧的石台上，"八"字排开坐着十二生肖（两排直线，外端靠前） —— 兽首铜铸、人身石雕 —— 按时辰轮流喷水，正午齐喷；
 *   楼后是"工"字形的蓄水楼，砖石高台上砌着包锡的水池"锡海"，西洋楼各处喷泉的水都从这里来。
 * 现状依据：遗址上的大蚌壳石雕与水池、一层的部分石墙石柱、蓄水楼的三合土高台。
 *
 * 写法：整组建筑在自己的坐标系里搭 —— x 沿正面（南北），+z 朝正面（西），y 向上 —— 再整体转过去。
 * 尺寸按铜版画的比例、参照远瀛观的尺度推定，不是测绘数据。
 */
/**
 * 冲蚀过的夯土台：一张高度场。四边是塌下来的斜坡，顶上坑洼不平，坡上有雨水冲出的沟。
 * 整个形体收在 wx × wz × h 的方盒子以内 —— 盛时它被条石和台面严严实实包在里面，遗址上露出来的就是它。
 */
function moundGeo(wx, wz, h, { slope = 2, seed = 1 } = {}) {
  const nx = Math.max(8, Math.round(wx / 0.8));
  const nz = Math.max(8, Math.round(wz / 0.8));
  const g = new THREE.PlaneGeometry(wx, wz, nx, nz);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const n2 = (x, z) => Math.sin(x * 0.61 + seed) * Math.sin(z * 0.53 + seed * 1.7) * 0.5 + Math.sin(x * 1.37 - z * 1.11 + seed * 2.3) * 0.3 + Math.sin(x * 3.1 + z * 2.7 + seed * 0.4) * 0.2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    // 离边缘多远：边上是 0，往里 slope 米之后到顶；斜坡的宽窄沿边起伏
    const e = Math.min(wx / 2 - Math.abs(x), wz / 2 - Math.abs(z));
    const sl = slope * (0.75 + 0.35 * n2(x * 0.7 + 9, z * 0.7 - 4));
    const t = Math.min(1, Math.max(0, e / sl));
    const side = t * t * (3 - 2 * t);
    const gully = Math.max(0, n2(x * 2.2 - 3, z * 2.2 + 5)) * (1 - side) * side * 1.6; // 坡上的冲沟
    const top = 0.84 + 0.16 * n2(x, z); // 顶面的起伏
    p.setY(i, Math.max(0, h * side * top * (1 - gully * 0.5)));
  }
  g.computeVertexNormals();
  return g;
}

export function buildHaiyantang(pieces, scene, materials) {
  const H = L.hyt;
  const W = H.w; // 正面总宽
  const HD = H.d / 2; // 半进深
  const F1 = 5.2; // 一层层高（石砌的底层）
  const F2 = 6.0; // 二层
  const ENT = 1.5; // 檐部
  const TOP = F1 + F2 + ENT; // 檐口顶
  const CWH = 5.6; // 正中凸出部分的半宽（三间）
  const EW = 6.2; // 端亭的宽
  const CZ = HD + 2.2; // 正中凸出部分的正面
  const EZ = HD + 2.6; // 端亭的正面
  const WATER = L.pool.water; // 与东院的水面同高（共用一张倒影）

  // 世界坐标 ↔ 本地坐标：本地 +z（正面）朝世界的西（-x），本地 +x 朝世界的南（+z）
  const RY = -Math.PI / 2;
  const toWorld = (x, z) => [H.x - z, H.z + x];

  pieces.zone('hyt', {
    cx: H.x - 14, cz: H.z, rx: 30, rz: 30,
    piles: [[H.x - 16, H.z - 12, 5, 1.2], [H.x - 18, H.z + 14, 5, 1.3], [H.x - 4, H.z + 20, 4, 1], [H.x - 6, H.z - 22, 4, 0.9], [H.x - 30, H.z + 4, 4, 0.8]],
    avoid: (x, z) => Math.abs(z - H.z) < 7 && x > H.x - 34 && x < H.x - 14,
  });
  pieces.phase('hyt-base', 0.12, 0.34);
  pieces.phase('hyt-wall', 0.24, 0.56);
  pieces.phase('hyt-order', 0.26, 0.58);
  pieces.phase('hyt-roof', 0.56, 0.78);
  pieces.phase('hyt-top', 0.7, 0.86);
  pieces.phase('hyt-front', 0.3, 0.6);
  pieces.phase('hyt-bronze', 0.66, 0.82);
  pieces.phase('hyt-tank', 0.2, 0.5);
  pieces.phase('hyt-rubble', 0.01, 0.15);
  // 与大水法同年建成：到 1783 年已有二十四年
  for (const g of ['hyt-base', 'hyt-wall', 'hyt-order', 'hyt-top', 'hyt-front', 'hyt-tank']) pieces.patina(g, 0.2);

  const G = (key, f) => pieces.geo(key, f);
  const root = new Builder(pieces, { mat: 'marble', group: 'hyt-order', zone: 'hyt', seed: 1759, lostAs: 'pop', region: 'west' });
  const jets = { shell: null, zodiac: [], pool: [] };
  const waters = [];
  const veils = [];
  const falls = [];
  const sheets = []; // 任意朝向的水帘：四个角点 [x, y, z]（本地坐标），上游的两个在前

  root.at({ x: H.x, z: H.z, ry: RY }, (b) => {
    // =====================================================================  正楼
    // 外墙轮廓（逆时针；每段墙的本地 +z 朝外）
    const x0 = W / 2;
    const xe = W / 2 - EW; // 端亭内缘
    const OUT = [
      [-x0, EZ], [-xe, EZ], [-xe, HD], [-CWH, HD], [-CWH, CZ], [CWH, CZ], [CWH, HD], [xe, HD], [xe, EZ], [x0, EZ],
      [x0, -HD], [-x0, -HD],
    ];
    const along = (i, y, fn) => {
      const a = OUT[i];
      const c = OUT[(i + 1) % OUT.length];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      b.at({ x: a[0], y, z: a[1], ry: yawOf(c[0] - a[0], c[1] - a[1]) }, (bb) => fn(bb, len, i));
    };
    const N = OUT.length;
    // 哪几段是正面（朝西）的大面：端亭、两翼、正中
    const seg = (i) => {
      const a = OUT[i];
      const c = OUT[(i + 1) % N];
      const front = Math.abs(a[1] - c[1]) < 0.01 && a[1] > 0;
      const back = Math.abs(a[1] - c[1]) < 0.01 && a[1] < 0;
      const mx = (a[0] + c[0]) / 2;
      return { front, back, mx, kind: front ? (Math.abs(mx) < 1 ? 'centre' : Math.abs(mx) > xe ? 'end' : 'wing') : back ? 'back' : 'side' };
    };

    // 一层：条石砌的底层，今天只剩高高低低的墙根
    for (let i = 0; i < N; i++) {
      const s = seg(i);
      along(i, 0, (bb, len) => {
        const ruin = { h: s.kind === 'back' ? 0.7 : s.kind === 'end' ? 1.3 : 1.0, vary: 0.95, debris: 0.22 };
        bb.wall(len, F1, 0.9, { x: len / 2, z: -0.45, course: s.kind === 'back' ? 0.87 : 0.65, block: s.kind === 'back' ? 2.2 : 1.5, plain: s.kind === 'back', mat: 'stone', group: 'hyt-base', ruin });
      });
    }
    // 二层：砖墙抹灰
    for (let i = 0; i < N; i++) {
      along(i, F1, (bb, len) => bb.box(len, F2 + ENT - 0.02, 0.5, { x: len / 2, z: -0.25, mat: 'plaster', group: 'hyt-wall', fate: 'rise' }));
    }
    // 腰线、檐部：沿整圈外墙放样
    const BELT = [[0, 0], [0.22, 0], [0.22, 0.14], [0.14, 0.2], [0.14, 0.36], [0.2, 0.42], [0.2, 0.5], [0, 0.5]];
    b.add(G('hyt-belt', () => sweep(BELT, OUT, { closed: true })), { y: F1 - 0.25, mat: 'marble', group: 'hyt-base', fate: 'rise', order: 0.95 });
    const ENT_PROFILE = [
      [0, 0], [0.06, 0], [0.06, 0.16], [0.1, 0.16], [0.1, 0.34], [0.14, 0.4], [0.04, 0.44], [0.04, 0.9],
      [0.1, 0.95], [0.16, 1.02], [0.3, 1.14], [0.42, 1.22], [0.42, 1.33], [0.5, 1.4], [0.5, ENT], [0, ENT],
    ];
    b.add(G('hyt-entab', () => sweep(ENT_PROFILE, OUT, { closed: true })), { y: F1 + F2, mat: 'marble', group: 'hyt-wall', fate: 'rise', order: 0.95 });
    for (let i = 0; i < N; i++) {
      along(i, F1 + F2 + 0.44, (bb, len) =>
        bb.add(G(`hyt-frieze-${len.toFixed(2)}`, () => carvedFrieze(len - 0.12, 0.46)), { x: 0.06, z: 0.045, mat: 'marbleRelief', group: 'hyt-wall', fate: 'rise', order: 0.96 }),
      );
    }

    // 壁柱：一层是粗壮的石墩（今天只有零星几根还立着），二层是刻着垂饰的壁柱
    const gPier1 = G('hyt-pier1', () => {
      const shaft = new THREE.BoxGeometry(0.95, F1 - 0.5, 0.5);
      shaft.translate(0, (F1 - 0.5) / 2, 0.25);
      const base = new THREE.BoxGeometry(1.15, 0.5, 0.62);
      base.translate(0, 0.25, 0.31);
      const cap = new THREE.BoxGeometry(1.12, 0.3, 0.6);
      cap.translate(0, F1 - 0.65, 0.3);
      return merge([shaft, base, cap]);
    });
    const gPil2 = G('hyt-pil2', () => carvedPilaster(0.78, 0.22, F2));
    const pilX = (len, n) => Array.from({ length: n + 1 }, (_, k) => 0.5 + (k * (len - 1)) / n);
    for (let i = 0; i < N; i++) {
      const s = seg(i);
      const n = s.kind === 'centre' ? 3 : s.kind === 'wing' ? 3 : s.kind === 'end' ? 2 : s.kind === 'back' ? 11 : 1;
      along(i, 0, (bb, len) => {
        if (len < 3) return; // 两三米宽的转折面上不立壁柱
        for (const x of pilX(len, n)) {
          bb.add(gPier1, { x, mat: 'stone', group: 'hyt-base', fate: s.kind === 'back' ? [0.08, 0.3] : [0.16, 0.36], lean: 0.02 });
          bb.add(gPil2, { x, y: F1, mat: 'marbleRelief', fate: [0, 0.2] });
        }
      });
    }

    // 门窗：拱券洞口。一层是低矮的券洞，二层是高窗；两翼二层是敞廊（券洞里不镶玻璃，露出深色的廊子）
    const opening = (w, h, door) => ({
      sur: G(`hyt-sur-${w}-${h}`, () => archSurroundGeo(w, h, 0.36, 0.36)),
      glass: G(`hyt-glass-${w}-${h}`, () => archGlassGeo(w, h)),
      mun: G(`hyt-mun-${w}-${h}-${door}`, () => muntinGeo(w, h, 0.48, door)),
    });
    const o1 = opening(2.0, 3.3, false);
    const o2 = opening(2.2, 4.3, false);
    const oDoor = opening(2.9, 5.0, true);
    const put = (bb, o, x, y, { glazed = true, surFate = [0, 0.25], base = false } = {}) => {
      bb.add(o.glass, { x, y, z: 0.06, mat: 'glass', group: base ? 'hyt-base' : 'hyt-wall', fate: 'rise' });
      if (glazed) bb.add(o.mun, { x, y, z: 0.12, mat: 'marble', group: 'hyt-wall', fate: 'rise' });
      bb.add(o.sur, { x, y, z: 0, mat: 'marble', fate: surFate });
    };
    const gCrest = G('hyt-win-crest', () => merge([xf(shellFan(0.62, 0.26, 7), { y: 0.08 }), xf(urn(0.5, 0.17), { y: 0.7 })]));
    for (let i = 0; i < N; i++) {
      const s = seg(i);
      if (s.kind === 'side') {
        along(i, 0, (bb, len) => {
          if (len < 3) return;
          const xs = len > 10 ? [len * 0.25, len * 0.5, len * 0.75] : [len / 2];
          for (const x of xs) {
            put(bb, o1, x, 0.6, { surFate: [0, 0.45], base: true });
            put(bb, o2, x, F1 + 0.9);
          }
        });
        continue;
      }
      const n = s.kind === 'centre' ? 3 : s.kind === 'wing' ? 3 : s.kind === 'end' ? 2 : 11;
      along(i, 0, (bb, len) => {
        for (let k = 0; k < n; k++) {
          const x = 0.5 + ((k + 0.5) * (len - 1)) / n;
          const mid = s.kind === 'centre' && k === 1;
          if (!(s.kind === 'centre')) put(bb, o1, x, 0.6, { surFate: [0, 0.45], base: true });
          if (mid) {
            // 正门：在二层，门外就是月台
            put(bb, oDoor, x, F1 + 0.05, { surFate: 'pop' });
            bb.add(G('hyt-door-crest', () => merge([xf(shellFan(1.0, 0.36, 9), { y: 0.1 }), xf(urn(0.8, 0.26), { y: 1.05 })])), { x, y: F1 + 5.0 + 0.7, z: 0.3, group: 'hyt-top', fate: 'pop' });
          } else {
            put(bb, o2, x, F1 + 0.9, { glazed: s.kind !== 'wing' });
            if (s.kind !== 'back') bb.add(gCrest, { x, y: F1 + 0.9 + 4.3 + 0.45, z: 0.28, group: 'hyt-top', fate: 'pop' });
          }
        }
      });
    }

    // 两翼二层敞廊前的栏杆；一层与二层之间的小平台
    for (const s of [-1, 1]) {
      const xa = s * (CWH + 0.3);
      const xb = s * (xe - 0.3);
      b.box(Math.abs(xb - xa), 0.3, 1.9, { x: (xa + xb) / 2, y: F1 - 0.3, z: HD + 0.95, mat: 'stone', group: 'hyt-base', fate: [0.2, 0.3] });
      balustrade(b, [[Math.min(xa, xb), HD + 1.7], [Math.max(xa, xb), HD + 1.7]], { y: F1, bay: 2.2, lod: true, group: 'hyt-top', fate: [0, 0.03] });
    }

    // =====================================================================  屋顶
    const roofY = TOP;
    // 女儿墙栏杆：两翼与背面的平顶
    b.box(W - 0.6, 0.22, H.d - 0.6, { y: roofY - 0.2, mat: 'stone', group: 'hyt-roof', fate: 'rise' });
    for (const s of [-1, 1]) {
      balustrade(b, [[s > 0 ? CWH + 0.4 : -xe + 0.4, HD - 0.4], [s > 0 ? xe - 0.4 : -CWH - 0.4, HD - 0.4]], { y: roofY, bay: 2.3, lod: true, group: 'hyt-roof', fate: [0, 0.02] });
    }
    balustrade(b, [[-xe + 0.4, -HD + 0.4], [xe - 0.4, -HD + 0.4]], { y: roofY, bay: 2.5, lod: true, group: 'hyt-roof', fate: [0, 0.02] });
    // 两翼后半的坡顶（蓝琉璃）
    const wingRoof = tiledRoof({ w: xe - CWH + 1.2, d: H.d - 3.2, topW: xe - CWH - 4.4, topD: 0, rise: 2.0, tile: 0.5, rows: 4, seed: 21 });
    const gWingT = G('hyt-wing-tiles', () => wingRoof.tiles);
    const gWingH = G('hyt-wing-hips', () => wingRoof.hips);
    const gWingR = G('hyt-wing-ridge', () => wingRoof.ridge);
    const gWingS = G('hyt-wing-soffit', () => wingRoof.soffit);
    for (const s of [-1, 1]) {
      b.at({ x: s * ((CWH + xe) / 2), y: roofY + 0.5, z: -0.9, group: 'hyt-roof' }, (bb) => {
        bb.box(xe - CWH - 0.6, 0.5, H.d - 5, { y: -0.5, mat: 'wood', fate: 'rise' });
        bb.add(gWingS, { mat: 'soffit', fate: 'rise' });
        bb.add(gWingT, { mat: 'tileBlue', fate: 'rise', order: 0.8 });
        bb.add(gWingH, { mat: 'glazeYellow', fate: 'rise', order: 0.9 });
        if (wingRoof.ridge) bb.add(gWingR, { mat: 'glazeYellow', fate: 'rise', order: 1 });
      });
    }
    // 端亭：再起一层矮墙，上覆庑殿顶
    const endRoof = tiledRoof({ w: H.d + 2.6 + 2.4, d: EW + 2.6, topW: H.d + 2.6 - 6.4, topD: 0, rise: 3.0, tile: 0.48, rows: 5, seed: 23 });
    const QT = Math.PI / 2; // 屋脊顺着进深
    const gEndT = G('hyt-end-tiles', () => endRoof.tiles);
    const gEndH = G('hyt-end-hips', () => endRoof.hips);
    const gEndS = G('hyt-end-soffit', () => endRoof.soffit);
    const gBracket = G('dougong', bracketGeo);
    const QING = new THREE.Color(0.07, 0.15, 0.42);
    const LV = new THREE.Color(0.06, 0.3, 0.2);
    const ring = (bb, hx, hz, y, nx, nz) => {
      for (let k = 0; k < nx; k++) {
        const x = -hx + ((k + 0.5) * 2 * hx) / nx;
        for (const sz of [-1, 1]) bb.add(gBracket, { x, y, z: sz * hz, ry: sz > 0 ? 0 : Math.PI, sy: 0.55, mat: 'dougong', tint: k % 2 ? QING : LV, fate: 'pop' });
      }
      for (let k = 0; k < nz; k++) {
        const z = -hz + ((k + 0.5) * 2 * hz) / nz;
        for (const sx of [-1, 1]) bb.add(gBracket, { x: sx * hx, y, z, ry: (sx * Math.PI) / 2, sy: 0.55, mat: 'dougong', tint: k % 2 ? LV : QING, fate: 'pop' });
      }
    };
    const endD = H.d + 2.6;
    for (const s of [-1, 1]) {
      b.at({ x: s * (W / 2 - EW / 2), y: roofY, z: (EZ - HD) / 2, group: 'hyt-roof' }, (bb) => {
        bb.box(EW - 0.5, 1.5, endD - 0.5, { mat: 'wood', fate: 'rise' });
        bb.add(G('hyt-end-band', () => paintedBand(EW - 0.46, endD - 0.46, 0.42, 3.0)), { y: 1.05, mat: 'caihua', fate: 'rise', order: 0.5 });
        ring(bb, (EW - 0.5) / 2, (endD - 0.5) / 2, 1.47, 5, 11);
        bb.add(gEndS, { y: 1.85, ry: QT, mat: 'soffit', fate: 'rise' });
        bb.add(gEndT, { y: 1.85, ry: QT, mat: 'tileBlue', fate: 'rise', order: 0.8 });
        bb.add(gEndH, { y: 1.85, ry: QT, mat: 'glazeYellow', fate: 'rise', order: 0.9 });
        if (endRoof.ridge) bb.add(G('hyt-end-ridge', () => endRoof.ridge), { y: 1.85, ry: QT, mat: 'glazeYellow', fate: 'rise', order: 1 });
      });
    }
    // 正中：矮墙之上一座重檐的方顶，正面是巴洛克式的山花
    const midRoof = tiledRoof({ w: H.d + 2.2 + 2.6, d: CWH * 2 + 3.0, topW: H.d + 2.2 - 8.6, topD: 0, rise: 3.8, tile: 0.46, rows: 6, seed: 25 });
    const midD = H.d + 2.2;
    b.at({ y: roofY, z: (CZ - HD) / 2, group: 'hyt-roof' }, (bb) => {
      bb.box(CWH * 2 - 0.5, 2.0, midD - 0.5, { mat: 'wood', fate: 'rise' });
      bb.add(G('hyt-mid-band', () => paintedBand(CWH * 2 - 0.46, midD - 0.46, 0.44, 3.2)), { y: 1.5, mat: 'caihua', fate: 'rise', order: 0.5 });
      ring(bb, CWH - 0.25, midD / 2 - 0.25, 1.95, 9, 11);
      bb.add(G('hyt-mid-soffit', () => midRoof.soffit), { y: 2.35, ry: QT, mat: 'soffit', fate: 'rise' });
      bb.add(G('hyt-mid-tiles', () => midRoof.tiles), { y: 2.35, ry: QT, mat: 'tileBlue', fate: 'rise', order: 0.8 });
      bb.add(G('hyt-mid-hips', () => midRoof.hips), { y: 2.35, ry: QT, mat: 'glazeYellow', fate: 'rise', order: 0.9 });
      if (midRoof.ridge) bb.add(G('hyt-mid-ridge', () => midRoof.ridge), { y: 2.35, ry: QT, mat: 'glazeYellow', fate: 'rise', order: 1 });
    });
    // 山花：正门上方破檐而出的石雕，中间一枚雕花的徽章
    const gGable = G('hyt-gable', () => {
      const pts = [[-3.4, 0], [3.4, 0], [3.4, 0.7], [2.6, 0.9], [2.2, 1.9], [1.4, 2.5], [0.9, 3.5], [0, 3.9], [-0.9, 3.5], [-1.4, 2.5], [-2.2, 1.9], [-2.6, 0.9], [-3.4, 0.7]];
      return extrudeOutline(pts, 0.5, { bevel: 0.05 });
    });
    b.add(gGable, { y: roofY, z: CZ + 0.05, group: 'hyt-top', fate: 'pop' });
    b.add(G('hyt-gable-cart', () => carvedCartouche(1.9)), { y: roofY + 0.7, z: CZ + 0.32, mat: 'marbleRelief', group: 'hyt-top', fate: 'pop' });
    const gUrn = G('urn-l', () => urn(1.05, 0.34));
    for (const x of [-3.0, 3.0]) b.add(gUrn, { x, y: roofY + 0.9, z: CZ + 0.05, group: 'hyt-top', fate: 'pop' });
    b.add(gUrn, { y: roofY + 3.9, z: CZ + 0.05, group: 'hyt-top', fate: 'pop' });

    // =====================================================================  楼前：月台、弧形的大台阶、蚌壳、十二生肖、水池
    const front = { mat: 'marble', group: 'hyt-front' };
    const PZ0 = CZ; // 月台后缘（贴着正中的墙）
    const PZ1 = CZ + 7.0; // 月台前缘：蚌壳石壁
    const PHW = 8.6; // 月台半宽
    // 月台：石壁围着的夯土高台（石壁今天还在，台面的石板没了）
    const core = new THREE.Mesh(moundGeo(PZ1 - PZ0 - 1.2, PHW * 2 - 1.2, F1 - 0.5, { slope: 1.6, seed: 3.1 }), materials.earth);
    const cc = toWorld(0, (PZ0 + PZ1) / 2);
    core.position.set(cc[0], 0, cc[1]);
    core.castShadow = core.receiveShadow = true;
    scene.add(core);
    b.at({ ...front, y: 0, z: PZ1 - 0.4 }, (bb) => bb.wall(PHW * 2, F1, 0.8, { course: 0.65, block: 1.5, mat: 'stone', ruin: { h: 2.6, vary: 1.0, debris: 0.3 } }));
    for (const s of [-1, 1]) {
      b.at({ ...front, x: s * (PHW - 0.4), z: (PZ0 + PZ1) / 2 - 0.4, ry: Math.PI / 2 }, (bb) => bb.wall(PZ1 - PZ0 - 0.8, F1, 0.8, { course: 0.65, block: 1.5, mat: 'stone', ruin: { h: 1.9, vary: 1.0, debris: 0.3 } }));
    }
    for (let i = 0; i < 7; i++) {
      for (let j = 0; j < 3; j++) b.box((PHW * 2) / 7 - 0.02, 0.22, (PZ1 - PZ0) / 3 - 0.02, { ...front, x: -PHW + ((i + 0.5) * PHW * 2) / 7, y: F1 - 0.22, z: PZ0 + ((j + 0.5) * (PZ1 - PZ0)) / 3, mat: 'paving', fate: [0.05, 0.1] });
    }
    balustrade(b, [[-4.4, PZ1 - 0.35], [4.4, PZ1 - 0.35]], { y: F1, bay: 2.2, group: 'hyt-top', fate: [0, 0.03] });

    // 蚌壳石壁：月台正面正中一座龛，龛里是那只大蚌壳（遗址上最显眼的遗物）
    const gShell = G('hyt-shell', () => {
      // 蚌壳：扇形的壳面带放射的棱，下面托着卷涡
      const fan = shellFan(1.7, 0.7, 13);
      const scroll = extrudeOutline(
        Array.from({ length: 26 }, (_, i) => {
          const a = (i / 25) * Math.PI * 2.6;
          const r = 0.5 * (1 - (i / 25) * 0.75);
          return [Math.cos(a) * r, Math.sin(a) * r];
        }).concat([[0.02, 0]]),
        0.5,
      );
      return merge([xf(fan, { y: 0.55 }), xf(scroll, { x: 1.35, y: 0.38 }), xf(mirrorX(scroll), { x: -1.35, y: 0.38 })]);
    });
    b.box(5.2, F1 + 1.1, 1.0, { ...front, y: 0, z: PZ1 + 0.1, mat: 'stone', fate: 'survive', lean: 0.006 });
    b.add(G('hyt-shell-cap', () => pierCap(5.2, 1.0, 0.6, 0.2)), { ...front, y: F1 + 1.1, z: PZ1 + 0.1, fate: [0.3, 0.4] });
    b.add(gShell, { ...front, y: 2.5, z: PZ1 + 0.75, s: 1.25, fate: 'survive', lean: 0.01 });
    b.add(gUrn, { ...front, y: F1 + 1.7, z: PZ1 + 0.1, group: 'hyt-top', fate: 'pop' });
    // 蚌壳下面叠落的石槽：水一级一级跌进池里
    const steps = 4;
    for (let k = 0; k < steps; k++) {
      const w = 2.2 + k * 0.7;
      const y = 2.3 - (k + 1) * 0.5;
      b.box(w, 0.5, 0.9, { ...front, y, z: PZ1 + 1.05 + k * 0.85, mat: 'stone', fate: k < 2 ? 'survive' : [0.5, 0.3], lean: 0.008 });
      const yBot = k === steps - 1 ? WATER : y;
      veils.push({ w: w - 0.2, yTop: y + 0.5, yBot, z: PZ1 + 1.52 + k * 0.85 });
      const nFall = 2 + k;
      for (let f = 0; f < nFall; f++) falls.push({ at: [((f + 0.5) / nFall - 0.5) * (w - 0.5), y + 0.52, PZ1 + 1.5 + k * 0.85], land: yBot });
    }
    jets.shell = [0, 3.0, PZ1 + 1.0];

    // 两翼：弧形的大台阶环抱着水池，台阶靠水池一侧的挡墙顶上是一级级跌落的流水石槽；
    // 十二生肖不跟着弧线走 —— 文献说的是"呈'八'字形排列"，按原样重建的实物上也是两排直线，
    // 各六尊挨着坐在蚌壳两侧的石台上，外端略靠前。
    const A = [5.4, PZ1 + 0.6];
    const B = [18.6, PZ1 + 8.8];
    const PHI = Math.atan2(B[1] - A[1], B[0] - A[0]); // 弦与正面的夹角 = 圆弧总转角的一半
    const RA = Math.hypot(B[0] - A[0], B[1] - A[1]) / (2 * Math.sin(PHI)); // 圆弧半径（约 14.7 米）
    const dLen = 2 * PHI * RA; // 弧长
    // 弧上离起点 t 米（沿挡墙的轴线量）、偏向水池一侧 d 米处的点，和那里的切线（s = ±1：南翼 / 北翼）
    const arcAt = (s, t, d = 0) => {
      const a = t / RA;
      return { x: s * (A[0] + (RA - d) * Math.sin(a)), z: A[1] + RA - (RA - d) * Math.cos(a), tx: s * Math.cos(a), tz: Math.sin(a), nx: -s * Math.sin(a), nz: Math.cos(a) };
    };
    // 立一个局部坐标系：原点 (x, z)，x 轴沿 (tx, tz)，+z 朝水池
    const frameAt = (s, p, fn) => {
      const yaw = yawOf(p.tx, p.tz);
      b.at({ ...front, x: p.x, z: p.z, ry: s > 0 ? yaw : yaw + Math.PI }, fn);
    };
    const wingAt = (s, t, fn) => frameAt(s, arcAt(s, t), fn);
    const NSEG = 10; // 挡墙分十级（实物上是十来级带涡卷石的墩子）
    const segLen = dLen / NSEG;
    const SW = 4.6; // 台阶的宽
    const T0 = 3.3; // 台阶从这里才开始往下走：之前的一段还在月台的范围里，是平的
    const stairY = (t) => F1 * Math.min(1, Math.max(0, 1 - (t - T0) / (dLen - T0)));
    const wallH = (k) => stairY(k * segLen) + 0.75; // 挡墙随台阶逐级降低
    const capTop = (k) => wallH(k) + 0.22;
    const gBodies = [0, 1, 2, 3, 4].map((k) => G(`zodiac-body-${k}`, () => zodiacBody(k)));
    const ZSEAT = 0.07; // 每尊像脚下一块石座
    const gHeads = ZODIAC.map((z, i) => G(`zodiac-head-${i}`, () => zodiacHead(i)));

    // 每一级跌落处的涡卷石：逗号形 —— 下端卷成一个圆头落在下一级的墙顶上，尾巴往上游甩上去、搭着上一级的边；两面各有一道卷涡的棱和涡心
    const voluteGeo = () => {
      const C = [0.42, 0.3];
      const R = 0.3;
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const a = ((100 - (i / 24) * 290) * Math.PI) / 180; // 从左上顺时针绕到左侧
        pts.push([C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R]);
      }
      pts.push([0.07, 0.45], [0.02, 0.58], [-0.02, 0.7], [0.12, 0.69], [0.26, 0.655]); // 尾巴：内缘上去，到尖，外缘回来
      const parts = [extrudeOutline(pts, 0.18, { bevel: 0.02 })];
      for (const side of [-1, 1]) {
        const sp = [];
        for (let i = 0; i <= 30; i++) {
          const u = i / 30;
          const a = Math.PI * 0.6 - u * Math.PI * 3.6;
          const r = 0.235 * (1 - u * 0.82);
          sp.push(new THREE.Vector3(C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r, side * 0.088));
        }
        parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 30, 0.021, 4, false));
        parts.push(xf(new THREE.SphereGeometry(0.05, 8, 6), { x: C[0], y: C[1], z: side * 0.085, sz: 0.6 }));
      }
      return merge(parts);
    };
    const gVolute = { 1: G('hyt-wall-volute', voluteGeo), [-1]: G('hyt-wall-volute-m', () => mirrorX(voluteGeo())) };

    for (const s of [-1, 1]) {
      for (let k = 0; k < NSEG; k++) {
        const hgt = wallH(k);
        wingAt(s, (k + 0.5) * segLen, (bb) => {
          // 挡墙：条石砌的。今天只剩一道高高低低的墙根，越往外越矮（整块的石板会在遗址上立成一面六米高的孤墙）
          bb.wall(segLen + 0.06, hgt, 0.7, { course: 0.66, block: 1.4, mat: 'stone', ruin: { h: 1.9 - k * 0.13, vary: 0.7, debris: 0.3 } });
          bb.box(segLen + 0.12, 0.22, 0.9, { y: hgt, fate: [0, 0.3] });
          // 墙顶是一道水槽（青石槽底，两边是槽帮）：水沿着它一级一级跌下去
          bb.box(segLen - 0.02, 0.035, 0.54, { y: hgt + 0.22, mat: 'paving', tint: new THREE.Color(0.3, 0.4, 0.42), plain: true, group: 'hyt-top', fate: 'pop', noShadow: true });
          for (const e of [-1, 1]) bb.box(segLen + 0.06, 0.1, 0.13, { y: hgt + 0.22, z: e * 0.335, plain: true, group: 'hyt-top', fate: 'pop' });
          // 台阶外侧的栏板：实心的，随台阶分段降低。高的栏板今天不会孤零零立着
          bb.box((segLen * (RA + 0.6 + SW)) / RA + 0.08, stairY(k * segLen) + 0.8, 0.5, { z: -(0.35 + SW + 0.25), mat: 'stone', fate: stairY(k * segLen) < 1.3 ? [0.35, 0.3] : [0, 0.35] });
        });
        // 这一级比下一级高出一截的地方：一对涡卷石夹着跌水，落在下一级的墙顶上
        if (k < NSEG - 1 && capTop(k) - capTop(k + 1) > 0.3) {
          wingAt(s, (k + 1) * segLen, (bb) => {
            for (const e of [-1, 1]) bb.add(gVolute[s], { x: s * 0.03, y: capTop(k + 1), z: e * 0.335, group: 'hyt-top', fate: [0, 0.3] });
          });
        }
      }
      // 大台阶：在挡墙的外侧，从月台的侧边起步，沿着弧线降到地面
      const nStep = 30;
      const stepLen = (dLen - T0) / nStep;
      wingAt(s, T0 - 0.55, (bb) => bb.box(2.3, 0.3, SW, { y: F1 - 0.28, z: -(0.35 + SW / 2), mat: 'paving', fate: [0, 0.3] })); // 起步处的一块平台石，把月台和第一级接上
      for (let k = 0; k < nStep; k++) {
        const y = F1 - ((k + 1) * F1) / nStep;
        wingAt(s, T0 + (k + 0.5) * stepLen, (bb) => bb.box((stepLen * (RA + 0.35 + SW)) / RA + 0.04, F1 / nStep + 0.02, SW, { y: Math.max(0, y), z: -(0.35 + SW / 2), mat: 'paving', fate: y < 0.4 ? [0.4, 0.3] : [0, 0.35] }));
      }
      // 台阶底下的实心部分分五段垫起来（否则台阶是悬空的）
      for (let k = 0; k < 5; k++) {
        const hgt = F1 - ((k + 1) * F1) / 5 - 0.1;
        const span = (dLen - T0) / 5;
        if (hgt > 0.2) wingAt(s, T0 + (k + 0.5) * span, (bb) => bb.box((span * (RA + 0.35 + SW / 2)) / RA + 0.1, hgt, SW - 0.1, { plain: true, z: -(0.35 + SW / 2), mat: 'stone', fate: hgt < 2.2 ? [0.4, 0.2] : [0, 0.25] }));
      }
      wingAt(s, dLen + 0.6, (bb) => {
        bb.add(gUrn, { y: 1.4, group: 'hyt-top', fate: 'pop' });
        bb.box(1.1, 1.4, 1.1, { mat: 'stone', fate: [0.4, 0.3] });
      });
    }

    // ---------- 十二生肖：蚌壳两侧各一排，直线，"八"字 ----------
    const PSI = (22 * Math.PI) / 180; // 每一排与正面的夹角：外端靠前（从实物照片上像的大小变化估的）
    const ROW0 = [4.4, PZ1 + 2.0]; // 一排的起点（靠蚌壳的一端）
    const ROWLEN = 7.85;
    const ZGAP = 1.35; // 相邻两尊的间距：挨得很近
    // 一排上离起点 u 米、朝水池方向 v 米处的点
    const rowAt = (s, u, v = 0) => ({
      x: s * (ROW0[0] + Math.cos(PSI) * u - Math.sin(PSI) * v),
      z: ROW0[1] + Math.sin(PSI) * u + Math.cos(PSI) * v,
      tx: s * Math.cos(PSI), tz: Math.sin(PSI), nx: -s * Math.sin(PSI), nz: Math.cos(PSI),
    });
    const BENCH_F = 0.78; // 石台的前沿在像的中线前面多少
    // 石台：前沿是直的，后沿贴着弧形的挡墙 —— 像的身后因此是一块越往外越宽的台面
    const benchOutline = (() => {
      const pts = [rowAt(1, 0, BENCH_F), rowAt(1, ROWLEN, BENCH_F)].map((q) => [q.x, q.z]);
      // 外端往回，碰到挡墙为止
      let tOut = 0;
      for (let t = 0, best = 1e9; t < dLen; t += 0.05) {
        const q = arcAt(1, t, 0.3);
        const e = Math.abs((q.x - pts[1][0]) * Math.cos(PSI) + (q.z - pts[1][1]) * Math.sin(PSI));
        if (e < best) {
          best = e;
          tOut = t;
        }
      }
      for (let i = 0; i <= 10; i++) {
        const q = arcAt(1, tOut * (1 - i / 10), 0.3);
        pts.push([q.x, q.z]);
      }
      const back = rowAt(1, 0, BENCH_F - (ROW0[1] + Math.cos(PSI) * BENCH_F - (PZ1 + 0.5)) / Math.cos(PSI)); // 里端往回，到月台的石壁
      pts.push([back.x, back.z]);
      return pts;
    })();
    // 把一圈轮廓 [x, z] 拉成 h 高的一块（底面在 y = 0）
    const prism = (pts, h) => {
      const g = extrudeOutline(pts.map(([x, z]) => [x, -z]), h);
      g.rotateX(-Math.PI / 2);
      g.translate(0, h / 2, 0);
      return g;
    };
    for (const s of [-1, 1]) {
      const outline = benchOutline.map(([x, z]) => [s * x, z]);
      b.add(G(`hyt-bench-${s}`, () => prism(outline, 1.25)), { ...front, mat: 'stone', fate: 'survive', lean: 0.004 });
      b.add(G(`hyt-bench-cap-${s}`, () => prism(outline, 0.16)), { ...front, y: 1.25, fate: [0, 0.3] });
      // 石台正面的一道雕花板
      frameAt(s, rowAt(s, ROWLEN / 2, BENCH_F + 0.012), (bb) => bb.add(G('hyt-bench-frieze', () => carvedFrieze(ROWLEN - 0.5, 0.62)), { x: -(ROWLEN - 0.5) / 2, y: 0.34, mat: 'marbleRelief', fate: [0, 0.3] }));
      for (let k = 0; k < 6; k++) {
        const idx = s > 0 ? k * 2 : k * 2 + 1; // 南岸（本地 +x）：子寅辰午申戌；北岸：丑卯巳未酉亥 —— 从靠近蚌壳的一端排起
        const u = 0.55 + k * ZGAP;
        frameAt(s, rowAt(s, u), (bb) => {
          // 人身（石）与兽首（铜）：面朝水池
          bb.box(0.86, ZSEAT, 1.14, { y: 1.41, z: 0.22, mat: 'marble', group: 'hyt-top', fate: 'pop' });
          bb.add(gBodies[zodiacPose(idx)], { y: 1.41 + ZSEAT, mat: 'marbleFine', group: 'hyt-top', fate: 'pop' });
          // 龙（4）和蛇（5）身上是鳞不是毛：用不带毛发细纹的红铜
          bb.add(gHeads[idx], { y: 1.41 + ZSEAT, mat: idx === 4 || idx === 5 ? 'bronzeRed' : 'bronzeFur', group: 'hyt-bronze', fate: 'pop' });
        });
        // 口的位置和喷水的方向。方向没有文献可依（只记了"口中喷水"）：这里让水顺着脸的朝向直喷进池里
        const [mf, mh] = ZODIAC_MOUTH[idx];
        const m = rowAt(s, u, mf);
        jets.zodiac.push({ slot: idx, at: [m.x, 1.41 + ZSEAT + mh, m.z], dir: [m.nx, m.nz] });
      }
    }

    // "扶梯式的流水石槽"：台阶的挡墙顶就是水槽，水分级下泻，成一道折叠的瀑布（文献所记；按原样重建的实物也是这样）
    for (const s of [-1, 1]) {
      // 第 k 级墙的中点为原点：沿墙 dx 米、朝水池 dz 米
      const P = (k, dx, dz, y) => {
        const q = arcAt(s, (k + 0.5) * segLen);
        return [q.x + q.tx * dx + q.nx * dz, y, q.z + q.tz * dx + q.nz * dz];
      };
      for (let k = 0; k < NSEG; k++) {
        const y = capTop(k) + 0.035 + 0.012;
        const x0 = -segLen / 2 + (k === 0 ? 0.35 : 0.07);
        const x1 = segLen / 2 - (k === NSEG - 1 ? 0.2 : 0);
        sheets.push([P(k, x0, -0.25, y), P(k, x0, 0.25, y), P(k, x1, 0.25, y), P(k, x1, -0.25, y)]); // 槽里淌着的水
        if (k === NSEG - 1 || capTop(k) - capTop(k + 1) < 0.3) continue;
        const yb = capTop(k + 1) + 0.035;
        sheets.push([P(k, segLen / 2 + 0.05, -0.25, y), P(k, segLen / 2 + 0.05, 0.25, y), P(k, segLen / 2 + 0.1, 0.25, yb), P(k, segLen / 2 + 0.1, -0.25, yb)]); // 跌下去的一级
        const q = arcAt(s, (k + 1) * segLen);
        falls.push({ at: P(k, segLen / 2 + 0.02, 0, y + 0.02), land: yb, v: [q.tx * 0.7, q.tz * 0.7] });
      }
    }

    // ---------- 前庭的花木：月台两侧的绿篱花坛、池前和池畔的盆栽（依按原样重建的海晏堂；几何体是东院花园那一套） ----------
    {
      const need = (k) => pieces.geo(k, () => { throw new Error('几何体 ' + k + ' 应当已由 buildGarden 建好'); });
      const gHedge = need('hedge-seg');
      const gCone = need('topiary-cone');
      const gBalls = need('topiary-balls');
      const gPlanter = need('planter');
      const green = { mat: 'hedge', group: 'garden', fate: 'rise' };
      const potted = (x, z, kind) => {
        b.add(gPlanter, { x, z, mat: 'marble', group: 'planter', fate: 'pop' });
        b.add(kind === 'ball' ? gBalls : gCone, { ...green, x, y: 0.72, z });
      };
      const hedgeLine = (ax, az, bx, bz) => {
        const len = Math.hypot(bx - ax, bz - az);
        const n = Math.round(len / 2);
        const ry = Math.abs(bx - ax) > Math.abs(bz - az) ? 0 : Math.PI / 2;
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n;
          b.add(gHedge, { ...green, x: ax + (bx - ax) * t, y: 0.36, z: az + (bz - az) * t, ry, sx: len / n + 0.02, sy: 0.72, sz: 0.8 });
        }
      };
      const [hx0, hx1, hz0, hz1] = [32.5, 44, 12, 38];
      for (const s of [-1, 1]) {
        hedgeLine(s * hx0, hz0, s * hx1, hz0);
        hedgeLine(s * hx1, hz0, s * hx1, hz1);
        hedgeLine(s * hx1, hz1, s * hx0, hz1);
        hedgeLine(s * hx0, hz1, s * hx0, hz0);
        b.add(need('parterre-' + s), { ...green, x: s * (hx0 + hx1) / 2, z: (hz0 + hz1) / 2, ry: Math.PI / 2, s: 0.85 }); // 坛内的涡卷
        for (const [px, pz] of [[hx0 - 1.2, hz0 - 1.2], [hx1 + 1.2, hz0 - 1.2], [hx1 + 1.2, hz1 + 1.2], [hx0 - 1.2, hz1 + 1.2]]) potted(s * px, pz, 'cone');
        potted(s * (hx0 - 1.3), (hz0 + hz1) / 2, 'ball');
        // 水池前缘外：一左一右各一盆塔形的，正中留给看水的人
        {
          const e = rowAt(1, ROWLEN + 0.3, BENCH_F + 0.62); // 池沿的外角
          potted(s * Math.cos(0.2 * Math.PI) * (e.x + 2.0), e.z + Math.sin(0.2 * Math.PI) * (7.5 + 2.0), 'cone');
        }
      }
    }

    // ---------- 楼南、楼北各一个小喷泉池（"楼南楼北也各有小型喷泉池"） ----------
    {
      const R = 4.4;
      const ring = Array.from({ length: 28 }, (_, i) => [Math.cos((i / 28) * Math.PI * 2) * R, Math.sin((i / 28) * Math.PI * 2) * R]);
      const RIM2 = [[0.5, 0], [0.5, 0.1], [0.43, 0.15], [0.43, 0.46], [0.5, 0.52], [0.5, 0.62], [-0.03, 0.62], [-0.03, 0.52], [0.03, 0.46], [0.03, 0]];
      const gRim = G('hyt-sidepool-rim', () => sweep(RIM2, ring, { closed: true }));
      const gFloor = G('hyt-sidepool-floor', () => flatShape(ring, 0.04));
      const gSpout = G('hyt-sidepool-spout', () => merge([xf(urn(1.1, 0.42), {}), xf(new THREE.CylinderGeometry(0.5, 0.62, 0.5, 10), { y: -0.25 })]));
      for (const s of [-1, 1]) {
        const cx = s * 36;
        b.add(gRim, { ...front, x: cx, z: 0, fate: 'rise' });
        b.add(gFloor, { ...front, x: cx, z: 0, mat: 'paving', fate: 'rise', order: 0, noShadow: true, tint: new THREE.Color(0.42, 0.5, 0.5) });
        b.add(gSpout, { ...front, x: cx, y: 0.5, z: 0, fate: 'rise' });
        waters.push({ outline: ring.map(([x, z]) => toWorld(cx + x, z)), level: WATER, floor: 0.05 });
        jets.pool.push({ at: toWorld(cx, 0), y: 1.62, v: 6.4, r: 0.06 });
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.52;
          jets.pool.push({ at: toWorld(cx + Math.cos(a) * 2.9, Math.sin(a) * 2.9), v: 3.6, r: 0.035 });
        }
      }
    }

    // 水池：夹在两排生肖之间，两侧的池壁是直的（"八"字），前缘是半个椭圆
    const pool = [];
    const P0 = [3.0, PZ1 + 1.2];
    const sideLine = [rowAt(1, -0.1, BENCH_F + 0.62), rowAt(1, ROWLEN + 0.3, BENCH_F + 0.62)]; // 南岸的池壁：贴着石台的前沿
    const P1 = [sideLine[1].x, sideLine[1].z];
    const PDEEP = 7.5; // 前缘那半个椭圆的进深
    pool.push([-P0[0], P0[1]], [P0[0], P0[1]]);
    for (const q of sideLine) pool.push([q.x, q.z]);
    for (let i = 1; i < 28; i++) {
      const a = (i / 28) * Math.PI;
      pool.push([Math.cos(a) * P1[0], P1[1] + Math.sin(a) * PDEEP]);
    }
    for (const q of sideLine.slice().reverse()) pool.push([-q.x, q.z]);
    const RIM = [[0.6, 0], [0.6, 0.12], [0.52, 0.18], [0.52, 0.5], [0.6, 0.56], [0.6, 0.66], [-0.03, 0.66], [-0.03, 0.56], [0.03, 0.5], [0.03, 0]];
    b.add(G('hyt-pool-rim', () => sweep(RIM, pool, { closed: true })), { ...front, mat: 'marble', fate: 'rise' });
    b.add(G('hyt-pool-floor', () => flatShape(pool, 0.04)), { ...front, mat: 'paving', fate: 'rise', order: 0, noShadow: true, tint: new THREE.Color(0.42, 0.5, 0.5) });
    waters.push({ outline: pool.map(([x, z]) => toWorld(x, z)), level: WATER, floor: 0.05 });
    // 池心一座小喷泉，池沿前缘几道小水柱
    jets.pool.push({ at: toWorld(0, P1[1] + 1.5), v: 7.5, r: 0.07 });
    for (const a of [0.25, 0.4, 0.6, 0.75]) jets.pool.push({ at: toWorld(Math.cos(a * Math.PI) * (P1[0] - 1.2), P1[1] + Math.sin(a * Math.PI) * (PDEEP - 1.2)), v: 5.5, r: 0.045 });
    // 月台两侧的铜香炉（复原图上楼前左右各一座）
    for (const s of [-1, 1]) {
      b.box(2.4, 1.5, 2.4, { ...front, x: s * 28, z: PZ1 + 16, mat: 'stone', fate: [0.3, 0.3] });
      b.add(G('hyt-censer', () => merge([xf(urn(1.5, 0.62), {}), xf(new THREE.ConeGeometry(0.5, 0.9, 10), { y: 1.9 })])), { ...front, x: s * 28, y: 1.5, z: PZ1 + 16, mat: 'brass', group: 'hyt-top', fate: 'pop' });
    }

    // =====================================================================  蓄水楼（楼后，"工"字的那一竖和后面一横）
    const tank = { mat: 'stone', group: 'hyt-tank', plain: true };
    const TZ0 = -HD; // 贴着正楼后墙
    const TZ1 = -HD - 9; // 连接段
    const TZ2 = TZ1 - 24; // 高台
    const TW = 13; // 高台半宽
    const TH = 8.6; // 高台的高
    // 连接段：两层的过楼
    b.at({ ...tank, z: (TZ0 + TZ1) / 2 }, (bb) => {
      for (const s of [-1, 1]) {
        bb.at({ x: s * 4.5, ry: Math.PI / 2 }, (b2) => b2.wall(TZ0 - TZ1, F1, 0.9, { course: 0.65, block: 1.5, ruin: { h: 0.9, vary: 0.8, debris: 0.2 } }));
        bb.box(0.5, F2 + ENT, TZ0 - TZ1, { x: s * 4.5, y: F1, mat: 'plaster', group: 'hyt-wall', fate: 'rise' });
      }
      bb.box(9.6, 0.3, TZ0 - TZ1 + 0.4, { y: TOP - 0.1, mat: 'stone', group: 'hyt-roof', fate: 'rise' });
    });
    // 高台：三合土夯筑，外包条石。今天石头被拆走，土台还在 —— 遗址上那座光秃秃的大土台就是它
    const mound = new THREE.Mesh(moundGeo(TZ1 - TZ2 - 1.6, TW * 2 - 1.6, TH - 0.4, { slope: 3.4, seed: 7.7 }), materials.earth);
    const mc = toWorld(0, (TZ1 + TZ2) / 2);
    mound.position.set(mc[0], 0, mc[1]);
    mound.castShadow = mound.receiveShadow = true;
    scene.add(mound);
    const wallOpt = { course: 0.96, block: 2.4, ruin: { h: 1.2, vary: 1.0, debris: 0.1 } };
    b.at({ ...tank, z: TZ1 - 0.45 }, (bb) => bb.wall(TW * 2, TH, 0.9, wallOpt));
    b.at({ ...tank, z: TZ2 + 0.45 }, (bb) => bb.wall(TW * 2, TH, 0.9, wallOpt));
    for (const s of [-1, 1]) b.at({ ...tank, x: s * (TW - 0.45), z: (TZ1 + TZ2) / 2, ry: Math.PI / 2 }, (bb) => bb.wall(TZ1 - TZ2 - 1.8, TH, 0.9, wallOpt));
    // 台面与"锡海"：四周一圈栏杆，中间是包锡的蓄水池
    b.box(TW * 2 - 0.2, 0.3, TZ1 - TZ2 - 0.2, { ...tank, y: TH - 0.3, z: (TZ1 + TZ2) / 2, mat: 'paving', fate: 'rise', order: 0.9 });
    balustrade(b, [[-TW + 0.4, TZ1 - 0.4], [TW - 0.4, TZ1 - 0.4], [TW - 0.4, TZ2 + 0.4], [-TW + 0.4, TZ2 + 0.4]], { y: TH, bay: 2.4, closed: true, lod: true, group: 'hyt-top', fate: [0, 0.02] });
    const tz = (TZ1 + TZ2) / 2;
    for (const [w, d, x, z] of [[17, 0.6, 0, tz - 6.3], [17, 0.6, 0, tz + 6.3], [0.6, 12, -8.2, tz], [0.6, 12, 8.2, tz]]) b.box(w, 1.1, d, { ...tank, x, y: TH, z, mat: 'marble', fate: 'rise' });
    b.box(15.8, 0.1, 12, { ...tank, y: TH + 0.75, z: tz, mat: 'tankWater', fate: 'pop', noShadow: true });
    // 高台后端两角的水车房：小方亭，琉璃攒尖顶
    const hutRoof = tiledRoof({ w: 6.4, d: 6.4, rise: 2.4, tile: 0.44, rows: 4, seed: 27 });
    for (const s of [-1, 1]) {
      b.at({ ...tank, x: s * (TW - 3.4), y: TH, z: TZ2 + 3.4, group: 'hyt-roof' }, (bb) => {
        bb.box(4.6, 3.4, 4.6, { mat: 'plaster', fate: 'rise' });
        for (const cx of [-1, 1]) for (const cz of [-1, 1]) bb.box(0.5, 3.4, 0.5, { x: cx * 2.2, z: cz * 2.2, mat: 'marble', fate: 'pop' });
        bb.add(G('hyt-hut-soffit', () => hutRoof.soffit), { y: 3.6, mat: 'soffit', fate: 'rise' });
        bb.add(G('hyt-hut-tiles', () => hutRoof.tiles), { y: 3.6, mat: 'tileBlue', fate: 'rise' });
        bb.add(G('hyt-hut-hips', () => hutRoof.hips), { y: 3.6, mat: 'glazeYellow', fate: 'rise' });
        bb.add(G('hyt-hut-finial', () => hutRoof.ridge), { y: 3.6, mat: 'gold', group: 'hyt-top', fate: 'pop' });
      });
    }
  });

  // 把喷口换算到世界坐标
  const w3 = (p) => {
    const q = toWorld(p[0], p[2]);
    return [q[0], p[1], q[1]];
  };
  const out = {
    waters,
    shell: w3(jets.shell),
    zodiac: jets.zodiac.map((j) => ({ slot: j.slot, at: w3(j.at), dir: [-j.dir[1], j.dir[0]] })), // 本地方向 (dx, dz) → 世界 (-dz, dx)
    pool: jets.pool.map((j) => ({ at: [j.at[0], j.y ?? WATER, j.at[1]], v: j.v, r: j.r })),
    sheets: sheets.map((q) => q.map(([x, y, z]) => [H.x - z, y, H.z + x])),
    veils: veils.map((v) => ({ a: toWorld(-v.w / 2, v.z), b: toWorld(v.w / 2, v.z), yTop: v.yTop, yBot: v.yBot })),
    falls: falls.map((f) => ({ at: w3(f.at), land: f.land, v: f.v ? [-f.v[1], f.v[0]] : null })), // 本地方向 (dx, dz) → 世界 (-dz, dx)
    centre: toWorld(0, HD + 22),
  };

  // 今日遗址上散落的碎石
  pieces.rubble(70, 'hyt', { seed: 17591, max: 1.3, group: 'hyt-rubble', region: 'west' });
  return out;
}
