import * as THREE from 'three';
import { Builder } from './pieces.js';
import { L } from './layout.js';
import { extrudeOutline, flatShape, lathe, merge, sweep, xf } from '../geo/kit.js';
import { mirrorX, pierCap, shellFan, urn } from '../geo/classical.js';
import { carvedCartouche, carvedFrieze, carvedPilaster } from '../geo/carved.js';
import { mergeR, panel as panelR, plain as plainR } from '../geo/reliefgeo.js';
import { bracketGeo, paintedBand, tiledRoof } from '../geo/roof.js';
import { archGlassGeo, archSurroundGeo, balustrade, muntinGeo, yawOf } from './parts.js';
import { zodiacBody, zodiacHead, zodiacPose, ZODIAC, ZODIAC_MOUTH, ZODIAC_PROP } from '../geo/statues.js';

/**
 * 海晏堂（乾隆二十四年，1759）—— 西洋楼里最大的一座建筑，坐东朝西。
 *
 * 复原依据：铜版画《海晏堂西面》与通行的复原（含按原样重建的实物）：
 *   正楼上下两层、面阔十一间：正中三间凸出，两翼各三间退后、上层是敞廊，两端各有一座凸出的端亭，上覆琉璃瓦顶；
 *   正门在二层，门外是月台，左右各一道大台阶贴着石台的背面"八"字张开、降到地面；
 *   月台正中往前凸出一块，正面的石壁上嵌一只大蚌壳，蚌壳底下是一堆叠石，水从蚌壳里涌出、淌过叠石落进池里；
 *   水池两侧的石台上，"八"字排开坐着十二生肖（两排直线，外端靠前） —— 兽首铜铸、人身石雕，盘腿坐在各自的小石座上 ——
 *   按时辰轮流喷水，正午齐喷，水都射向池心的那只高脚大水盆（文字里叫"圆形喷水塔"）；
 *   楼后是"工"字形的蓄水楼，砖石高台上砌着包锡的水池"锡海"，西洋楼各处喷泉的水都从这里来。
 * 现状依据：遗址上的大蚌壳石雕、水池和两排石台，一层的部分石墙石柱，蓄水楼的三合土高台。
 *
 * 楼前这一片的平面是量出来的，不是从画上估的：2026 年 12 月在卫星影像上（每像素约 0.11 米）量了遗址现存的
 * 蚌壳石壁、两排石台、水池的轮廓和池心的圆石座，误差约 ±0.5 米、±4°：
 *   石台与正面夹角约 47°，长约 10.4 米，里端离中轴约 2.3 米；水池是个"菱形"（刘阳《圆明园的故事》的说法），
 *   从蚌壳到池尖约 19.8 米，最宽处约 21.4 米、在蚌壳前约 12.3 米；圆石座在中轴上、蚌壳前约 13.4 米。
 * 铜版画只用来定"有什么、长什么样"，不用来定纵深 —— 画上的透视自相矛盾，照它估的池深差了三倍。
 * 量不到、仍是我推定的：月台的进深、石台以上所有东西的高度、两道大台阶的走法（遗址上没有留下能认出来的台阶）。
 *
 * 写法：整组建筑在自己的坐标系里搭 —— x 沿正面（南北），+z 朝正面（西），y 向上 —— 再整体转过去。
 * 楼本身的尺寸按铜版画的比例、参照远瀛观的尺度推定，不是测绘数据。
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
    avoid: (x, z) => Math.abs(z - H.z) < 11.5 && x > H.x - 37.5 && x < H.x - 14, // 水池里不堆碎石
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
  const jets = { shell: null, basin: null, zodiac: [], pool: [], spouts: [] };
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
    const PZ1 = CZ + 7.0; // 月台正中那一块的前缘：蚌壳石壁
    const PZB = PZ1 - 3.0; // 月台两侧的前缘比正中靠后三米：两道大台阶从正中那一块的两边斜着下去
    const PHW = 8.6; // 月台半宽

    // ---- 楼前的平面：按遗址量的 ----
    // 依据是 2026-12 在 Google 航拍图（约 0.11 米/像素）上量的遗址现状，以大石蚌为原点、沿中轴向西为纵深：
    //   两排石台各长约 10.4 米，与楼的正面约成 47°，里端离中轴约 2.3 米、在石蚌前约 1 米；
    //   水池是个"菱形"：石蚌到西端的尖约 19.8 米，最宽处约 21.4 米（在石蚌前约 12.3 米），池心偏西有一个圆形基座（石蚌前约 13.4 米）。
    // 量的误差约 ±0.5 米、±4°；遗址的池沿和石台有没有被后人挪动过，没有考证。
    // 以前这里用的是 22° 和一个只有 6.6 米深的池子 —— 那是从铜版画和仿制品照片上估的，铜版画的纵深并不可靠。
    const SHELL_Z = PZ1 + 0.75; // 石蚌的正面
    const PSI = (47 * Math.PI) / 180; // 每一排与正面的夹角：外端靠前
    const ROW0 = [2.33, SHELL_Z + 1.05]; // 一排的起点（靠蚌壳的一端），在像的中线上
    const ROWLEN = 10.4;
    const ZEND = 0.75; // 第一尊离石台里端多远
    const ZGAP = 1.42; // 相邻两尊的间距：石座一座挨一座（画上如此）；六尊占去 8.6 米，外端余下 1.8 米是端头的雕饰
    const ZTAIL = ZEND + 5 * ZGAP + ZGAP / 2; // 最后一尊的石座到哪为止
    const BENCH_TOP = 1.41; // 石台的台面（高出水面约 1.1 米）
    const ZSEAT = 0.2; // 每尊像底下的小石座
    const BENCH_F = 0.78; // 石台的前沿在像的中线前面多少
    // 一排上离起点 u 米、朝水池方向 v 米处的点
    const rowAt = (s, u, v = 0) => ({
      x: s * (ROW0[0] + Math.cos(PSI) * u - Math.sin(PSI) * v),
      z: ROW0[1] + Math.sin(PSI) * u + Math.cos(PSI) * v,
      tx: s * Math.cos(PSI), tz: Math.sin(PSI), nx: -s * Math.sin(PSI), nz: Math.cos(PSI),
    });
    // 把一圈轮廓 [x, z] 拉成 h 高的一块（底面在 y = 0）
    const prism = (pts, h) => {
      const g = extrudeOutline(pts.map(([x, z]) => [x, -z]), h);
      g.rotateX(-Math.PI / 2);
      g.translate(0, h / 2, 0);
      return g;
    };

    // 月台：石壁围着的夯土高台（石壁今天还在，台面的石板没了）
    const core = new THREE.Mesh(moundGeo(PZB - PZ0 - 1.2, PHW * 2 - 1.2, F1 - 0.5, { slope: 1.6, seed: 3.1 }), materials.earth);
    const cc = toWorld(0, (PZ0 + PZB) / 2);
    core.position.set(cc[0], 0, cc[1]);
    core.castShadow = core.receiveShadow = true;
    scene.add(core);
    b.at({ ...front, y: 0, z: PZB - 0.4 }, (bb) => bb.wall(PHW * 2, F1, 0.8, { course: 0.65, block: 1.5, mat: 'stone', ruin: { h: 2.6, vary: 1.0, debris: 0.3 } }));
    for (const s of [-1, 1]) {
      b.at({ ...front, x: s * (PHW - 0.4), z: (PZ0 + PZB) / 2 - 0.4, ry: Math.PI / 2 }, (bb) => bb.wall(PZB - PZ0 - 0.8, F1, 0.8, { course: 0.65, block: 1.5, mat: 'stone', ruin: { h: 1.9, vary: 1.0, debris: 0.3 } }));
    }
    for (let i = 0; i < 7; i++) {
      for (let j = 0; j < 2; j++) b.box((PHW * 2) / 7 - 0.02, 0.22, (PZB - PZ0) / 2 - 0.02, { ...front, x: -PHW + ((i + 0.5) * PHW * 2) / 7, y: F1 - 0.22, z: PZ0 + ((j + 0.5) * (PZB - PZ0)) / 2, mat: 'paving', fate: [0.05, 0.1] });
    }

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
    // 蚌壳底下是一堆叠石（铜版画《海晏堂西面》：蚌壳立在石壁前，脚下一座小石头垒成的山，一直堆到水里）。
    // 以前这里做的是四级叠落的石槽 —— 那是我自己想出来的，画上没有。
    {
      const gRock = G('hound-rock', () => {
        throw new Error('几何体 hound-rock 应当已由东院的水法建好');
      });
      const rnd = (i) => {
        const v = Math.sin(i * 127.1 + 31.7) * 43758.5453;
        return v - Math.floor(v);
      };
      const tint = new THREE.Color(0.4, 0.4, 0.37);
      // 石山的外形：贴着石壁的半个椭圆，正中最高（到蚌壳的底）；两边被两排石台的里端夹住，往前堆进水里
      const HALF = 2.5;
      const DEPTH = 3.0;
      const Z0 = PZ1 + 0.7;
      const F0 = rowAt(1, 0, BENCH_F);
      const inBench = (x, z) => Math.abs(x) > F0.x + Math.max(0, z - F0.z) / Math.tan(PSI) + 0.25; // 石台的正面以外
      const top = (x, z) => (inBench(x, z) ? 0 : 1.95 * Math.max(0, 1 - (x / HALF) ** 2 - ((z - Z0) / DEPTH) ** 2) ** 0.7);
      let n = 0;
      for (let lv = 0; lv < 5; lv++) {
        const y0 = lv * 0.42;
        const step = 0.74 - lv * 0.03;
        for (let x = -HALF; x <= HALF; x += step) {
          for (let z = Z0 + 0.2; z <= Z0 + DEPTH; z += step) {
            n++;
            const px = x + (rnd(n) - 0.5) * 0.4;
            const pz = z + (rnd(n + 20) - 0.5) * 0.4;
            if (top(px, pz) < y0 + 0.12) continue;
            const sz = 0.3 + rnd(n + 50) * 0.11;
            b.add(gRock, { ...front, x: px, y: y0 + (rnd(n + 9) - 0.5) * 0.12, z: pz, ry: rnd(n + 30) * 6.28, sx: sz, sy: sz * 1.5, sz: sz * 0.9, mat: 'stone', tint, fate: lv === 0 ? [0.45, 0.25] : [0, 0.45] });
          }
        }
      }
    }
    jets.shell = [0, 3.85, PZ1 + 1.55]; // 蚌壳正中的出水口
    jets.shellTo = [0, 1.25, PZ1 + 2.9]; // 水落在叠石上，再顺着石头淌进池里

    // 两翼：两道大台阶从月台正中那一块的两边下来，"八"字张开，紧贴在两排生肖的身后（铜版画上石台背后就是台阶的挡墙），
    // 台阶靠水池一侧的挡墙顶上是一级级跌落的流水石槽。文献说台阶是弧形的，这里让挡墙带一点很缓的弧（半径 32 米，
    // 贴着石台的那一段中间只比直线鼓出去 0.4 米）；十二生肖的石台是直的 —— 遗址上那两道石台是直线。
    // 以前的做法是半径不到 15 米的一道大弧、石台只有 22° —— 石台转到 47° 以后，那样的弧就贴不住它了。
    const WBACK = 1.1; // 挡墙的轴线在像的中线后面多少（石台的后沿贴着墙）
    const RA = 32; // 挡墙的圆弧半径
    const HALFA = Math.asin(ROWLEN / 2 / RA); // 石台那一段弧对的半个圆心角
    const L0 = 1.0; // 石台里端以内还有多长（埋在蚌壳石壁里）
    const L1 = 2.0; // 石台外端以外还有多长（台阶落地的地方）
    const ALPHA0 = PSI - HALFA - L0 / RA; // 起点处的切线与正面的夹角
    const dLen = L0 + 2 * HALFA * RA + L1; // 弧长
    const W0 = rowAt(1, 0, -WBACK);
    const CEN = [W0.x - RA * Math.sin(PSI - HALFA), W0.z + RA * Math.cos(PSI - HALFA)]; // 圆心（在水池一侧）
    // 弧上离起点 t 米（沿挡墙的轴线量）、偏向水池一侧 d 米处的点，和那里的切线（s = ±1：南翼 / 北翼）
    const arcAt = (s, t, d = 0) => {
      const a = ALPHA0 + t / RA;
      return { x: s * (CEN[0] + (RA - d) * Math.sin(a)), z: CEN[1] - (RA - d) * Math.cos(a), tx: s * Math.cos(a), tz: Math.sin(a), nx: -s * Math.sin(a), nz: Math.cos(a) };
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
    const T0 = L0; // 台阶从石台的里端才开始往下走：之前的一段是月台正中那一块两边的平台
    // 月台正中那一块，连同两边台阶起步处的平台：一整块实心的石台，台面铺石板
    {
      const o1 = arcAt(1, T0, -(0.35 + SW)); // 第一级台阶的外端
      const i1 = arcAt(1, T0, -0.35); // 第一级台阶的里端（挡墙的外皮）
      const i0 = arcAt(1, -0.3, -0.35);
      const half = [[o1.x + 0.3, PZB], [o1.x, o1.z], [i1.x, i1.z], [i0.x, i0.z], [2.3, PZ1 - 0.2]];
      const land = [...half.map(([x, z]) => [-x, z]), ...half.slice().reverse()];
      b.add(G('hyt-landing', () => prism(land, F1 - 0.25)), { ...front, mat: 'stone', plain: true, fate: [0, 0.25] });
      b.add(G('hyt-landing-top', () => prism(land, 0.25)), { ...front, y: F1 - 0.25, mat: 'paving', fate: [0, 0.1] });
      // 月台两侧前缘剩下的一小段栏杆（台阶外侧的栏板以外）
      for (const s of [-1, 1]) balustrade(b, [[s * (o1.x + 0.9), PZB - 0.35], [s * (PHW - 0.3), PZB - 0.35]], { y: F1, bay: 1.6, group: 'hyt-top', fate: [0, 0.03] });
    }
    const stairY = (t) => F1 * Math.min(1, Math.max(0, 1 - (t - T0) / (dLen - T0)));
    const wallH = (k) => stairY(k * segLen) + 0.75; // 挡墙随台阶逐级降低
    const capTop = (k) => wallH(k) + 0.22;
    const gBodies = [0, 1, 2].map((k) => G(`zodiac-body-${k}`, () => zodiacBody(k)));
    const gHeads = ZODIAC.map((z, i) => G(`zodiac-head-${i}`, () => zodiacHead(i)));

    // 每一级跌落处的涡卷石：逗号形 —— 下端卷成一个圆头落在下一级的墙顶上，尾巴往上游甩上去、搭着上一级的边。
    // 两面都刻：沿边一道起线，卷涡两圈多、越卷越细，涡心一粒花心，尾巴上三片翻卷的叶尖。
    // （铜版画上每一级都有这样一只涡卷；卷涡上具体刻的什么看不清，起线和叶尖是按西洋楼别处的石雕补的）
    const voluteGeo = () => {
      const C = [0.42, 0.3];
      const R = 0.3;
      const pts = [];
      for (let i = 0; i <= 30; i++) {
        const a = ((100 - (i / 30) * 290) * Math.PI) / 180; // 从左上顺时针绕到左侧
        pts.push([C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R]);
      }
      pts.push([0.07, 0.45], [0.02, 0.58], [-0.02, 0.7], [0.12, 0.69], [0.26, 0.655]); // 尾巴：内缘上去，到尖，外缘回来
      const parts = [extrudeOutline(pts, 0.18, { bevel: 0.02 })];
      for (const side of [-1, 1]) {
        const zf = side * 0.088;
        // 沿边的起线
        const rim = pts.map(([x, y]) => new THREE.Vector3(C[0] + (x - C[0]) * 0.9, C[1] + 0.02 + (y - C[1] - 0.02) * 0.9, zf));
        parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 36, 0.012, 3, true));
        // 卷涡
        const sp = [];
        for (let i = 0; i <= 40; i++) {
          const u = i / 40;
          const a = Math.PI * 0.6 - u * Math.PI * 4.5;
          const r = 0.21 * (1 - u * 0.86);
          sp.push(new THREE.Vector3(C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r, zf));
        }
        parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 52, 0.018, 3, false));
        // 涡心
        parts.push(xf(new THREE.SphereGeometry(0.04, 7, 5), { x: C[0], y: C[1], z: zf, sz: 0.7 }));
        // 尾巴上的叶尖
        for (const [x, y, rz, k] of [[0.1, 0.5, 0.5, 1], [0.07, 0.6, 0.25, 0.85], [0.06, 0.675, 0.05, 0.6]]) {
          const leaf = new THREE.SphereGeometry(0.06, 5, 4);
          leaf.scale(0.55 * k, 1.25 * k, 0.3);
          leaf.rotateZ(rz);
          leaf.translate(x, y, zf);
          parts.push(leaf);
        }
      }
      return merge(parts);
    };
    const gVolute = { 1: G('hyt-wall-volute', voluteGeo), [-1]: G('hyt-wall-volute-m', () => mirrorX(voluteGeo())) };
    // 水槽里的小石瓶：铜版画上挡墙每一级都立着小瓶；西文的记载说栏板上有五十股小喷泉，水一级一级跌下来。
    // 把两条合起来读 —— 水是从这些小瓶里冒出来的 —— 是我的推断。
    // 西文的记载还说：水沿栏板一级一级跌下去，最后落进底下的三只石盆。所以台阶两侧的栏板都该有水，不只靠水池的一侧：
    // 每翼二十五只小瓶，里侧（靠水池的挡墙）十三只、外侧栏板十二只；外侧栏板脚下各一只石盆，第三只是池心的大水盆
    // （"三只"怎么分配没有记载，这是我的读法；外侧石盆的样子也是我定的）。
    const VASE = 0.4;
    const gVase = G('hyt-spout-vase', () => urn(VASE, 0.125));
    const spoutIn = (k) => (k < 3 ? [-0.25, 0.25] : [0]); // 沿墙的位置（占这一级长度的几分之几）
    const spoutOut = (k) => (k < 2 ? [-0.25, 0.25] : [0]);
    const ZO = 0.35 + SW + 0.25; // 外侧栏板的轴线离挡墙的轴线多远
    const segO = (segLen * (RA + ZO)) / RA; // 外侧栏板每一级的长
    const FOOT_Y = 0.94; // 外侧石盆里的水面
    const gFoot = G('hyt-foot-basin', () =>
      lathe([[0, 0], [0.56, 0], [0.56, 0.12], [0.42, 0.2], [0.32, 0.34], [0.5, 0.5], [0.95, 0.68], [1.2, 0.86], [1.25, 0.94], [1.25, 1.02], [1.15, 1.02], [1.1, 0.92], [0, 0.86]], 24));
    const gFootWater = G('hyt-foot-water', () => flatShape(Array.from({ length: 20 }, (_, i) => [Math.cos((i / 20) * Math.PI * 2) * 1.1, Math.sin((i / 20) * Math.PI * 2) * 1.1]), 0));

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
          for (const dx of spoutIn(k)) bb.add(gVase, { x: dx * segLen, y: hgt + 0.25, group: 'hyt-top', fate: 'pop' });
          // 台阶外侧的栏板：实心的，随台阶分段降低。高的栏板今天不会孤零零立着。顶上也是一道水槽（比里侧的窄）
          const hp = stairY(k * segLen) + 0.8;
          bb.box(segO + 0.08, hp, 0.5, { z: -ZO, mat: 'stone', fate: stairY(k * segLen) < 1.3 ? [0.35, 0.3] : [0, 0.35] });
          bb.box(segO + 0.12, 0.17, 0.7, { y: hp, z: -ZO, fate: [0, 0.3] });
          bb.box(segO - 0.02, 0.035, 0.4, { y: hp + 0.17, z: -ZO, mat: 'paving', tint: new THREE.Color(0.3, 0.4, 0.42), plain: true, group: 'hyt-top', fate: 'pop', noShadow: true });
          for (const e of [-1, 1]) bb.box(segO + 0.06, 0.1, 0.11, { y: hp + 0.17, z: -ZO + e * 0.255, plain: true, group: 'hyt-top', fate: 'pop' });
          for (const dx of spoutOut(k)) bb.add(gVase, { x: dx * segO, y: hp + 0.2, z: -ZO, group: 'hyt-top', fate: 'pop' });
        });
        // 这一级比下一级高出一截的地方：一对涡卷石夹着跌水，落在下一级的墙顶上
        if (k < NSEG - 1 && capTop(k) - capTop(k + 1) > 0.3) {
          wingAt(s, (k + 1) * segLen, (bb) => {
            for (const e of [-1, 1]) {
              bb.add(gVolute[s], { x: s * 0.03, y: capTop(k + 1), z: e * 0.335, group: 'hyt-top', fate: [0, 0.3] });
              bb.add(gVolute[s], { x: s * 0.03, y: capTop(k + 1), z: -ZO + e * 0.255, s: 0.85, group: 'hyt-top', fate: [0, 0.3] });
            }
          });
        }
      }
      // 外侧栏板脚下的石盆：栏板上的水最后落进它里面
      wingAt(s, dLen + 1.05, (bb) => {
        bb.add(gFoot, { z: -ZO, mat: 'marble', group: 'hyt-top', fate: 'pop' });
        bb.add(gFootWater, { y: FOOT_Y, z: -ZO, mat: 'tankWater', group: 'hyt-top', fate: 'pop', noShadow: true });
      });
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
    // 依铜版画《海晏堂西面》：每排六尊，盘腿坐在各自的小石座上（两层叠涩的矮方座），石座一座挨一座排在一道长石台上，
    // 石台与坐像差不多高，正面一尊一块方板、板心一个团窠；身子朝着水池、略向池心侧转，头扭向池前沿正中的水盆。
    // 排的走向和长度是在遗址的航拍图上量的（见上面"楼前的平面"）；石台的高矮、石座的样子是按画上与坐像的比例估的。
    // 画上石座一座挨一座；可遗址上的石台有十米多长，按真人大小的坐像（"与真人相仿"）排不满。
    // 这里照画：六尊紧挨着从里端排起，占 8.6 米；外端余下的 1.8 米做成端头的雕饰（画上外端正是一大团卷草、卧着一条鱼龙）。
    // "余下的一段就是那团雕饰"是我的推断 —— 航拍图上数不出石座，没法核对。
    // 水池：两侧就是石台的正面（画上池水直接贴着石台）；石台外端以外，池岸再往外、往前走三四米到最宽处，
    // 然后一道往外鼓的弧线收到正西的尖上 —— 文字里说的"菱形"。前半截的弧线是照遗址上现在的池岸描的。
    const POOL_W = 10.7; // 最宽处的半宽
    const POOL_WZ = SHELL_Z + 12.3; // 最宽处在哪
    const POOL_TIP = SHELL_Z + 19.8; // 西端的尖
    const kerbZ = (x) => POOL_TIP - (POOL_TIP - POOL_WZ) * (Math.abs(x) / POOL_W) ** 1.7;
    const frontAt = (t) => [t * POOL_W, kerbZ(t * POOL_W)]; // t = -1 … 1：从北头到南头
    // 池心偏西的高脚大水盆（文字里的"圆形喷水塔"）：十二生肖喷的水都落进它里面（画上午时的马正喷着，水线一直落到盆里）。
    // 位置是遗址池子里现存的那个圆形基座；盆口约 3 米、高出水面约 1.7 米，是按画上它与蚌壳、石台的比例估的；
    // 石质还是铜质没有记载，这里按石做。
    const BASIN = [0, SHELL_Z + 13.4];
    const BASIN_Y = 2.05; // 盆口的高
    // 石台：前沿是直的，后沿贴着挡墙
    const benchOutline = (() => {
      const pts = [rowAt(1, 0, BENCH_F), rowAt(1, ROWLEN, BENCH_F)].map((q) => [q.x, q.z]);
      // 挡墙上与某一点（沿排的方向）对齐的那一处
      const along = (p) => {
        let tb = 0;
        for (let t = -0.5, best = 1e9; t < dLen; t += 0.02) {
          const q = arcAt(1, t, 0.3);
          const e = Math.abs((q.x - p[0]) * Math.cos(PSI) + (q.z - p[1]) * Math.sin(PSI));
          if (e < best) {
            best = e;
            tb = t;
          }
        }
        return tb;
      };
      const tOut = along(pts[1]);
      const tIn = along(pts[0]);
      for (let i = 0; i <= 12; i++) {
        const q = arcAt(1, tOut + (tIn - tOut) * (i / 12), 0.3);
        pts.push([q.x, q.z]);
      }
      return pts;
    })();
    // 手里拿的东西（石雕，和人身是一体的）。画上看得清的三件：兔执一把打开的折扇，羊斜执一根短棍，猴扛一根长杖。
    // 都是给"拱手"那种身子配的：两手在 (0, 0.5, 0.32)。东西歪向 +x 一侧；带 -m 的是左右镜像的一份（让开扭头的那一侧）
    const rod = (from, to, r, knob) => {
      const a = new THREE.Vector3(...from);
      const d = new THREE.Vector3(...to).sub(a);
      const g = new THREE.CylinderGeometry(r, r, d.length(), 7);
      g.translate(0, d.length() / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
      g.translate(a.x, a.y, a.z);
      const parts = [g];
      if (knob) for (const p of [from, to]) parts.push(xf(new THREE.SphereGeometry(knob, 7, 5), { x: p[0], y: p[1], z: p[2] }));
      return merge(parts);
    };
    const propGeo = {
      fan: () => {
        // 折扇：打开一百一十度，扇面一折一折的（相邻的扇骨一前一后），握在胸前
        const N = 18;
        const R = 0.23;
        const pos = [];
        const rim = (i, back) => {
          const a = ((35 + (i / N) * 110) * Math.PI) / 180;
          return [Math.cos(a) * R, Math.sin(a) * R, (i % 2 ? 0.014 : 0) - (back ? 0.012 : 0)];
        };
        for (let i = 0; i < N; i++) {
          pos.push(0, 0, 0.004, ...rim(i, false), ...rim(i + 1, false)); // 正面
          pos.push(0, 0, -0.008, ...rim(i + 1, true), ...rim(i, true)); // 背面
          pos.push(...rim(i, true), ...rim(i + 1, true), ...rim(i + 1, false), ...rim(i, true), ...rim(i + 1, false), ...rim(i, false)); // 外沿
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.computeVertexNormals();
        g.rotateZ(-0.6); // 扇面歪向一侧
        g.rotateX(-0.32); // 上沿略微后仰，贴着胸口
        g.translate(-0.02, 0.5, 0.372);
        return g;
      },
      stick: () => rod([-0.07, 0.4, 0.37], [0.2, 0.86, 0.25], 0.014, 0.024),
      staff: () => rod([-0.13, 0.22, 0.42], [0.36, 1.5, 0.15], 0.017, 0.028),
    };
    const gProp = (name, flip) => G(`zodiac-prop-${name}${flip ? '-m' : ''}`, () => (flip ? mirrorX(propGeo[name]()) : propGeo[name]()));
    const gPanel = G('hyt-bench-panel', () => carvedCartouche(0.62));
    const gPanelW = G('hyt-bench-panel-w', () => carvedCartouche(0.9)); // 石台正面的板：比墩子上的大，摆的时候再横向拉长一些
    // 鱼龙：身子是一串由粗到细的鼓节（远看像鳞甲），头在 +x 一端垂下去，尾在 -x 一端翻上去分成两叶
    const fishGeo = () => {
      const spine = new THREE.CatmullRomCurve3(
        [[0.62, 0.17], [0.4, 0.24], [0.1, 0.2], [-0.2, 0.22], [-0.42, 0.4], [-0.5, 0.68], [-0.4, 0.92], [-0.22, 1.0]].map(([x, y]) => new THREE.Vector3(x, y, 0)),
      );
      const parts = [];
      const N = 26;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const p = spine.getPoint(t);
        const tg = spine.getTangent(t);
        const r = 0.24 * (1 - t) ** 0.7 + 0.05;
        const seg = new THREE.SphereGeometry(1, 10, 7);
        seg.scale(r * 1.7, r, r * 0.95); // 顺着脊线拉长、互相咬住：身子是圆滑的一条，只留一点起伏
        seg.rotateZ(Math.atan2(tg.y, tg.x));
        seg.translate(p.x, p.y, 0);
        parts.push(seg);
        // 背鳍：一排小尖
        if (i > 2 && i < N - 4 && i % 3 === 0) {
          const fin = new THREE.ConeGeometry(r * 0.42, r * 0.8, 4);
          fin.scale(1, 1, 0.3);
          fin.translate(0, r + r * 0.3, 0);
          fin.rotateZ(Math.atan2(tg.y, tg.x) + Math.PI); // 脊线是从头走到尾的，背在它的右手边
          fin.translate(p.x, p.y, 0);
          parts.push(fin);
        }
      }
      // 头：鼓额、上翘的吻、张着的嘴、一对鼓眼、两片腮鳍
      parts.push(xf(new THREE.SphereGeometry(0.3, 12, 8), { x: 0.64, y: 0.24, sx: 1.05, sy: 0.95 }));
      const snout = new THREE.ConeGeometry(0.15, 0.34, 7);
      snout.rotateZ(-Math.PI / 2 + 0.5);
      snout.translate(0.9, 0.3, 0);
      const jaw = new THREE.ConeGeometry(0.12, 0.28, 7);
      jaw.rotateZ(-Math.PI / 2 - 0.35);
      jaw.translate(0.88, 0.1, 0);
      parts.push(snout, jaw);
      for (const e of [-1, 1]) {
        parts.push(xf(new THREE.SphereGeometry(0.055, 7, 5), { x: 0.72, y: 0.34, z: e * 0.17 }));
        const gill = new THREE.SphereGeometry(1, 6, 5);
        gill.scale(0.2, 0.13, 0.03);
        gill.rotateY(e * 0.7);
        gill.rotateZ(0.5);
        gill.translate(0.46, 0.2, e * 0.24);
        parts.push(gill);
      }
      // 尾：两叶张开
      for (const a of [0.9, -0.35]) {
        const lobe = new THREE.SphereGeometry(1, 6, 5);
        lobe.scale(0.3, 0.12, 0.05);
        lobe.translate(0.26, 0, 0);
        lobe.rotateZ(a);
        lobe.translate(-0.24, 1.0, 0);
        parts.push(lobe);
      }
      return merge(parts);
    };
    const gFish = { 1: G('hyt-fish', fishGeo), [-1]: G('hyt-fish-m', () => mirrorX(fishGeo())) };
    for (const s of [-1, 1]) {
      const outline = benchOutline.map(([x, z]) => [s * x, z]);
      b.add(G(`hyt-bench-${s}`, () => prism(outline, 1.25)), { ...front, mat: 'stone', fate: 'survive', lean: 0.004 });
      b.add(G(`hyt-bench-cap-${s}`, () => prism(outline, 0.16)), { ...front, y: 1.25, fate: [0, 0.3] });
      // 石台外端的墩子：比石台矮一截、往前凸出来，池沿的两头就收在它身上。
      // 画上这里是一大团卷草托着花，还卧着一条鱼龙；这里只做了墩子、正面一块团窠板、顶上一只涡卷
      frameAt(s, rowAt(s, ROWLEN + 0.55, BENCH_F + 0.3), (bb) => {
        bb.box(1.1, 1.0, 1.1, { mat: 'stone', fate: [0.4, 0.3] });
        bb.box(1.22, 0.12, 1.22, { y: 1.0, fate: [0, 0.3] });
        bb.add(gPanel, { y: 0.16, z: 0.552, mat: 'marbleRelief', fate: [0, 0.3] });
        bb.add(gVolute[s], { x: -s * 0.25, y: 1.12, z: 0.1, s: 0.9, group: 'hyt-top', fate: [0, 0.3] });
      });
      // 石台外端台面上的雕饰：一块满刻卷草的矮石座，上面卧一条鱼龙 —— 头朝外、垂向池沿，尾巴翻卷上去。
      // 画上这里有这么一团东西，可细部看不清；鱼龙的姿态是照西洋楼别处的鱼形石雕和巴洛克喷泉上常见的"海豚"做的，是我的推断
      {
        const eLen = ROWLEN - ZTAIL - 0.08;
        frameAt(s, rowAt(s, (ROWLEN + ZTAIL) / 2, 0.08), (bb) => {
          const top = { group: 'hyt-top', fate: 'pop' };
          bb.box(eLen, 0.34, 1.2, { ...top, y: BENCH_TOP, mat: 'marble' });
          bb.box(eLen + 0.08, 0.07, 1.28, { ...top, y: BENCH_TOP + 0.34, mat: 'marble' });
          bb.add(G(`hyt-bench-end-frieze`, () => carvedFrieze(eLen - 0.16, 0.26)), { ...top, x: -(eLen - 0.16) / 2, y: BENCH_TOP + 0.04, z: 0.604, mat: 'marbleRelief' });
          bb.add(gFish[s], { ...top, y: BENCH_TOP + 0.41, z: 0.02, mat: 'marbleFine' });
        });
        // 这一段石台的正面：一块横长的团窠板，和六尊像底下的接上
        frameAt(s, rowAt(s, (ROWLEN + ZTAIL) / 2, BENCH_F + 0.004), (bb) => bb.add(gPanelW, { y: 0.21, sx: 1.6, mat: 'marbleRelief', fate: [0, 0.3] }));
      }
      for (let k = 0; k < 6; k++) {
        const idx = s > 0 ? k * 2 : k * 2 + 1; // 南岸（本地 +x）：子寅辰午申戌；北岸：丑卯巳未酉亥 —— 从靠近蚌壳的一端排起（与画上一致）
        const u = ZEND + k * ZGAP;
        const m0 = rowAt(s, u);
        // 石台正面：每尊像底下一块横长的板，板与板之间一道隔条
        frameAt(s, rowAt(s, u, BENCH_F + 0.004), (bb) => {
          bb.add(gPanelW, { y: 0.21, sx: 1.22, mat: 'marbleRelief', fate: [0, 0.3] });
          bb.box(0.12, 0.98, 0.06, { x: ZGAP / 2, y: 0.24, z: 0.02, fate: [0, 0.3] });
          if (k === 0) bb.box(0.12, 0.98, 0.06, { x: -ZGAP / 2, y: 0.24, z: 0.02, fate: [0, 0.3] });
        });
        // 朝水盆的方向（相对于"正对水池"转过多少）
        const ex = s > 0 ? [m0.tx, m0.tz] : [-m0.tx, -m0.tz]; // 这一尊的局部 +x（局部 +z 是朝水池的法线）
        const dB = [BASIN[0] - m0.x, BASIN[1] - m0.z];
        const phi = Math.atan2(dB[0] * ex[0] + dB[1] * ex[1], dB[0] * m0.nx + dB[1] * m0.nz);
        const yBody = BENCH_TOP + ZSEAT;
        frameAt(s, m0, (bb) => {
          const top = { mat: 'marble', group: 'hyt-top', fate: 'pop' };
          bb.box(ZGAP - 0.02, 0.07, 1.24, { ...top, y: BENCH_TOP, z: 0.08 });
          bb.box(ZGAP - 0.18, 0.07, 1.08, { ...top, y: BENCH_TOP + 0.07, z: 0.08 });
          bb.box(ZGAP - 0.06, 0.06, 1.2, { ...top, y: BENCH_TOP + 0.14, z: 0.08 });
          // 人身（石）：朝水池，略向水盆侧转；兽首（铜）：整个扭向水盆
          bb.add(gBodies[zodiacPose(idx)], { y: yBody, ry: phi * 0.4, mat: 'marbleFine', group: 'hyt-top', fate: 'pop' });
          // 龙（4）和蛇（5）身上是鳞不是毛：用不带毛发细纹的红铜
          bb.add(gHeads[idx], { y: yBody, ry: phi, mat: idx === 4 || idx === 5 ? 'bronzeRed' : 'bronzeFur', group: 'hyt-bronze', fate: 'pop' });
          const prop = ZODIAC_PROP[idx];
          if (prop) bb.add(gProp(prop, phi > 0), { y: yBody, ry: phi * 0.4, mat: 'marbleFine', group: 'hyt-top', fate: 'pop' });
        });
        // 水从口中射向水盆：十二道的落点在盆里错开一圈
        const [mf, mh] = ZODIAC_MOUTH[idx];
        const fx = Math.sin(phi) * mf;
        const fz = Math.cos(phi) * mf;
        const ta = (idx / 12) * Math.PI * 2;
        jets.zodiac.push({
          slot: idx,
          at: [m0.x + ex[0] * fx + m0.nx * fz, yBody + mh, m0.z + ex[1] * fx + m0.nz * fz],
          to: [BASIN[0] + Math.cos(ta) * 0.5, BASIN_Y - 0.08, BASIN[1] + Math.sin(ta) * 0.5],
        });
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
        for (const dx of spoutIn(k)) jets.spouts.push(P(k, dx * segLen, 0, capTop(k) + 0.03 + VASE)); // 小石瓶的瓶口
        // 外侧栏板上的那一道（窄一些）
        const PO = (dx, dz, yy) => P(k, dx, dz - ZO, yy);
        const o0 = -segO / 2 + (k === 0 ? 0.35 : 0.07);
        const o1 = segO / 2 - (k === NSEG - 1 ? 0.05 : 0);
        sheets.push([PO(o0, -0.19, y), PO(o0, 0.19, y), PO(o1, 0.19, y), PO(o1, -0.19, y)]);
        for (const dx of spoutOut(k)) jets.spouts.push(PO(dx * segO, 0, capTop(k) + 0.03 + VASE));
        const q = arcAt(s, (k + 1) * segLen);
        if (k === NSEG - 1) {
          falls.push({ at: PO(segO / 2 + 0.06, 0, y + 0.02), land: FOOT_Y, v: [q.tx * 0.7, q.tz * 0.7] }); // 最后落进石盆
          continue;
        }
        if (capTop(k) - capTop(k + 1) < 0.3) continue;
        const yb = capTop(k + 1) + 0.035;
        sheets.push([P(k, segLen / 2 + 0.05, -0.25, y), P(k, segLen / 2 + 0.05, 0.25, y), P(k, segLen / 2 + 0.1, 0.25, yb), P(k, segLen / 2 + 0.1, -0.25, yb)]); // 跌下去的一级
        falls.push({ at: P(k, segLen / 2 + 0.02, 0, y + 0.02), land: yb, v: [q.tx * 0.7, q.tz * 0.7] });
        sheets.push([PO(segO / 2 + 0.05, -0.19, y), PO(segO / 2 + 0.05, 0.19, y), PO(segO / 2 + 0.1, 0.19, yb), PO(segO / 2 + 0.1, -0.19, yb)]);
        falls.push({ at: PO(segO / 2 + 0.02, 0, y + 0.02), land: yb, v: [q.tx * 0.7, q.tz * 0.7] });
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
        // 水池前沿外：一左一右各一盆塔形的，正中留给看水的人
        {
          const e = frontAt(0.62);
          potted(s * e[0], e[1] + 2.4, 'cone');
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

    // 水池：两侧是石台的正面，后面到叠石脚下；石台外端以外是一道矮石沿，绕过最宽处的圆角，收到正西的尖上。
    // 轮廓照遗址上现存的池子（航拍图上量的）。这个池子我改过两回都不对：先是一个十二米多深的半椭圆（前半截其实接近，
    // 可两排石台太"横"），后来照铜版画改成只有六米多深 —— 画的纵深不可靠，那一回是改错了。
    const pool = [];
    const P0 = [1.5, PZ1 + 1.2];
    const sideLine = [rowAt(1, -0.1, BENCH_F + 0.02), rowAt(1, ROWLEN + 0.05, BENCH_F + 0.02)]; // 南岸：石台的正面就是池壁
    // 南半边的池岸：石台外端 → 最宽处（圆角）→ 前沿的弧
    const TC = 0.84; // 前沿的弧从这里才开始（再往外是圆角）
    const halfKerb = (() => {
      const e1 = [sideLine[1].x, sideLine[1].z];
      const k = [POOL_W, POOL_WZ];
      const a = [k[0] + (e1[0] - k[0]) * 0.5, k[1] + (e1[1] - k[1]) * 0.5]; // 圆角从石台外端到最宽处的半路上起
      const c = frontAt(TC);
      const pts = [e1];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        pts.push([(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * k[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * k[1] + t * t * c[1]]);
      }
      return pts;
    })();
    const NF = 40;
    const kerbPath = [...halfKerb];
    for (let i = 1; i < NF; i++) kerbPath.push(frontAt(TC * (1 - (i / NF) * 2)));
    for (const p of halfKerb.slice().reverse()) kerbPath.push([-p[0], p[1]]);
    pool.push([-P0[0], P0[1]], [P0[0], P0[1]], [sideLine[0].x, sideLine[0].z], ...kerbPath, [-sideLine[0].x, sideLine[0].z]);
    // 池沿：从南岸石台外端的墩子起，绕过前面，到北岸的墩子
    const RIM = [[0.6, 0], [0.6, 0.12], [0.52, 0.18], [0.52, 0.5], [0.6, 0.56], [0.6, 0.66], [-0.03, 0.66], [-0.03, 0.56], [0.03, 0.5], [0.03, 0]];
    // 池子今天还在：航拍图上那圈轮廓就是量它量出来的。所以池沿不是"复原时才长出来"的，遗址态里就有 ——
    // 一段一段的石条，多数在原位，少数倒在旁边或者不见了（哪几段缺是随机的，不是照现场逐块对的）。
    // 池沿朝外（朝看的人）的一面满刻卷草：画上整道池沿都是卷草。浮雕和石条并成一个构件，石条倒了它跟着倒。
    // 遗址上的石条露天一百多年：比别的幸存构件脏，各自往土里陷下去一点。
    const KSEG = 5;
    const FR_W = 2.4; // 卷草图案一个循环的长
    const kerbS = [0];
    for (let i = 1; i < kerbPath.length; i++) kerbS.push(kerbS[i - 1] + Math.hypot(kerbPath[i][0] - kerbPath[i - 1][0], kerbPath[i][1] - kerbPath[i - 1][1]));
    const kerbTotal = kerbS[kerbS.length - 1];
    const frac = (v) => v - Math.floor(v);
    for (let i = 0, k = 0; i < kerbPath.length - 1; i += KSEG, k++) {
      const part = kerbPath.slice(i, i + KSEG + 1);
      if (part.length < 2) break;
      const i0 = i;
      const geo = G(`hyt-pool-rim-${k}`, () => {
        const parts = [plainR(sweep(RIM, part, { flip: false, caps: true }))];
        for (let j = 0; j < part.length - 1; j++) {
          const p = part[j];
          const q = part[j + 1];
          const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
          if (len < 0.12) continue;
          const d = [(p[0] - q[0]) / len, (p[1] - q[1]) / len]; // 面皮的 +x：从 q 走回 p，这样 +z 正好朝池外
          const g = panelR(len - 0.01, 0.34, len / 2, 0.27, 0, 'frieze', { uRepeat: len / FR_W });
          const uv = g.attributes.uv.array;
          const u0 = (kerbTotal - kerbS[i0 + j + 1]) / FR_W; // 图案沿整道池沿连续
          for (let m = 0; m < uv.length; m += 2) uv[m] += u0;
          g.rotateY(Math.atan2(-d[1], d[0]));
          g.translate(q[0] + d[1] * 0.026, 0, q[1] - d[0] * 0.026); // 石条的外皮在路径以里 0.03 米，面皮浮在它外面 4 毫米
          parts.push(g);
        }
        return mergeR(parts);
      });
      b.add(geo, { ...front, mat: 'marbleRelief', fate: [0.74, 0.18], sink: 0.03 + 0.12 * frac(Math.sin(k * 12.9898) * 43758.5453), dirt: 0.7 + 0.3 * frac(Math.sin(k * 78.233) * 12543.21) });
    }
    b.add(G('hyt-pool-floor', () => flatShape(pool, 0.04)), { ...front, mat: 'paving', fate: 'rise', order: 0, noShadow: true, tint: new THREE.Color(0.42, 0.5, 0.5) });
    waters.push({ outline: pool.map(([x, z]) => toWorld(x, z)), level: WATER, floor: 0.05 });
    // 池沿正中、水盆脚下的一对涡卷。画上整道池沿都是卷草，两边各卧一条鱼龙 —— 那些没有做，池沿是素的
    for (const s of [-1, 1]) {
      const p = frontAt(s * 0.12);
      b.add(gVolute[1], { ...front, x: p[0], y: 0.64, z: p[1] + 0.3, ry: s > 0 ? Math.PI : 0, s: 0.8, group: 'hyt-top', fate: [0, 0.3] });
    }
    // 水盆：圈足、细腰上一道鼓节、大敞口的盆身，盆腹一圈莲瓣
    {
      const gBasin = G('hyt-basin', () => {
        const p = [
          [0, 0], [0.7, 0], [0.7, 0.14], [0.58, 0.2], [0.4, 0.3], [0.26, 0.46], [0.24, 0.6], [0.36, 0.7], [0.4, 0.78], [0.3, 0.86], [0.26, 0.94],
          [0.5, 1.08], [0.95, 1.24], [1.3, 1.46], [1.44, 1.68], [1.46, 1.8], [1.5, 1.84], [1.5, 2.0], [1.44, BASIN_Y], [1.36, BASIN_Y], [1.32, 1.96], [1.2, 1.8], [0, 1.74],
        ];
        const parts = [lathe(p, 32)];
        for (let i = 0; i < 24; i++) {
          const leaf = new THREE.SphereGeometry(1, 6, 5);
          leaf.scale(0.11, 0.3, 0.1);
          leaf.rotateZ(-0.84); // 顺着盆腹的斜面
          leaf.translate(1.15, 1.42, 0);
          leaf.rotateY((i / 24) * Math.PI * 2);
          parts.push(leaf);
        }
        return merge(parts);
      });
      // 盆底下的圆石座：遗址的池心至今留着一个圆座（航拍图上看得见），盆的位置就是照它定的。复原后它没在水面以下
      b.add(G('hyt-basin-base', () => xf(new THREE.CylinderGeometry(1.0, 1.08, 0.3, 28), { y: 0.15 })), { ...front, x: BASIN[0], z: BASIN[1], mat: 'stone', plain: true, fate: 'survive' });
      b.add(gBasin, { ...front, x: BASIN[0], z: BASIN[1], mat: 'marble', group: 'hyt-top', fate: 'pop' });
      const disc = Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * Math.PI * 2) * 1.33, Math.sin((i / 24) * Math.PI * 2) * 1.33]);
      b.add(G('hyt-basin-water', () => flatShape(disc, 0)), { ...front, x: BASIN[0], y: BASIN_Y - 0.08, z: BASIN[1], mat: 'tankWater', group: 'hyt-top', fate: 'pop', noShadow: true });
      // 盆满了，水从盆口漫出来，一圈落进池里
      for (let i = 0; i < 12; i++) {
        const a = ((i + 0.5) / 12) * Math.PI * 2;
        falls.push({ at: [BASIN[0] + Math.cos(a) * 1.52, BASIN_Y - 0.06, BASIN[1] + Math.sin(a) * 1.52], land: WATER, v: [Math.cos(a) * 0.3, Math.sin(a) * 0.3] });
      }
      jets.basin = [BASIN[0], BASIN_Y - 0.08, BASIN[1]];
    }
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
    shellTo: w3(jets.shellTo),
    basin: w3(jets.basin),
    zodiac: jets.zodiac.map((j) => ({ slot: j.slot, at: w3(j.at), to: w3(j.to) })),
    spouts: jets.spouts.map(w3),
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
