import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { baoding, buildCompound, polyPavilion, twoStorey } from '../jz/compound.js';
import { latticeAt, latticePanel, pavilionRoof } from '../../geo/croof.js';
import { qilinGeometry } from '../../geo/beast.js';
import { dougongGeo } from '../../geo/roof.js';
import { withMats } from '../xb/kit.js';
import { colUnit, hall, LV, paintedBeam, roofOn, yardWall } from '../jz/hall.js';
import { merge } from '../../geo/kit.js';

/**
 * 方壶胜境：福海东北角一片湖湾的北岸，一组琉璃瓦顶的楼阁，前部三座重檐亭坐在高台上伸进水里（"山"字形）。
 * 【文】《日下旧闻考》卷八十二：方壶胜境楼宇"上下各五楹"，楼上额"宜春殿"；南面立坊座二座；北为哕鸾殿，再北为琼华楼；
 *   哕鸾殿东为蕊珠宫，宫南有船坞，宫后有龙王庙；西北为三潭印月。三座雅集（转引《方壶胜境地盘全图》）：东西配楼各三间，
 *   东北、西北配楼各三间，东西穿堂楼各五间，琼华楼五间（画上后台有两对三间的楼，哕鸾殿两旁一对、琼华楼两旁一对，
 *   文字只提到一对，东北、西北配楼说的是哪一对不知道，两对都照画做了）。北京旅游网：中轴线依次是迎薰亭、宜春殿、哕鸾殿、琼华楼；
 *   三亭的匾是迎薰、集瑞、凝祥（中间一座是迎薰亭）。这里是贮藏佛像的地方（《地盘全图》图注：大小佛两千二百多尊）。
 * 【画】《四十景图》"方壶胜境"：水里三座亭各坐一座白石高台，中台最大，南面三道台阶下到水里；后面一道白石台，台上两层的
 *   红楼呈凹字形，正中一座重檐殿，两头折向水边；再后一层台上是最高的一组。琉璃瓦都是屋面一色、剪边和脊另一色：
 *   宜春殿黄心绿边，两头的配楼全黄，哕鸾殿紫褐心黄边，它两旁的配楼紫褐心绿边，最北一座（当作琼华楼）黄心蓝边，
 *   它两旁的一对绿心紫边；东边红墙里的一组（当作蕊珠宫）：正殿绿心黄边、左右配殿黄心绿边、南面一座黄瓦小门，墙头也是黄瓦；
 *   中亭全黄、方形、每面三间、四面敞着；两侧亭黄心蓝边、十字形平面、一圈门窗，上檐十字脊。画绢旧了，"紫褐"原来是紫还是黑拿不准，这里做紫。
 * 【遗址】三座亭基和北面的临池石岸今天还在（1998 年福海清淤时整理补砌），卫星影像上量得（±1 米）：
 *   中台 x -543…-511、z 66…80，北面一段窄台（-536…-517，60…67）接引桥上岸，南边三个小台（三道台阶）；
 *   东西两台中心约 (-492, 50)、(-568.5, 60.5)，各约 16 米见方，都缺着四角、边沿散着白石。北岸今天是树林，"古建基址今多有残存"。
 * 【画】东西两台一模一样：轮廓跟着十字形的亭子一级级折进去。残台缺角、大小都对得上，就照画做成多折角的十字，折几级、每级多宽是推定。
 * 【画】又：两座坊座立在中台石桥的南北两头，各是两根红柱、一间、石柱脚、挂蓝匾，不撑戗木；中台四角石座上各一只铜兽（兽的样子看不清，借用安佑宫石麒麟的形）。
 * 【推定】陆上各座的位置、开间、高矮；牌坊的柱距和高矮；穿堂楼的瓦色（画上看不清）；蕊珠宫正殿两旁的耳房没有做；十字亭各部分的尺寸；集瑞、凝祥谁东谁西（没找到，不标）。
 */
const X = -529; // 中轴
const T1 = { x0: -584, x1: -478, z0: 1, z1: 38.5, y: 1.8 }; // 前台（临池）
const T2 = { x0: -574, x1: -489, z0: -46, z1: 1, y: 3.0 }; // 后台
export const FH = { X, T1, T2 };
// 水里三座台：台面高（中台另有北面的窄台和引桥）；东西两台的中心
const PLAT = { top: 1.6 };
const SIDE = [[-568.5, 60.5], [-492, 50]];
// 琉璃瓦：屋面一色、剪边和脊另一色，起正脊、两头大吻（画上每座楼都有）
const glaze = (roofMat, ridgeMat) => ({ roofMat, ridgeMat, allMat: true, zheng: true });
const RED = { whitewash: 'redwall' }; // 山墙：画上整座楼都是红的，不是白粉墙
const YG = glaze('tileYellowGJ', 'glazeGreen'); // 黄心绿边
const YB = glaze('tileYellowBJ', 'glazeBlue'); // 黄心蓝边
const YY = glaze('tileYellow', 'glazeYellow');
const PY = glaze('tilePurpleYJ', 'glazeYellow'); // 紫心黄边
const PG = glaze('tilePurpleGJ', 'glazeGreen'); // 紫心绿边
const GP = glaze('tileGreenPJ', 'glazePurple'); // 绿心紫边
const GY = glaze('tileGreenJ', 'glazeYellow'); // 绿心黄边

/** 残台顶上薄薄的一层土和草：out(cos, sin) 是台边在那个方向上有多远；边沿进进出出，越往边越薄，当中鼓起二三十厘米 */
function soilPatch(out, seed) {
  const [N, K] = [48, 6];
  const wob = (a, f, p) => Math.sin(a * f + p + seed);
  const at = (i, k) => {
    const a = (i / N) * Math.PI * 2;
    const [c, s] = [Math.cos(a) || 1e-6, Math.sin(a) || 1e-6];
    const t = k / K;
    const r = out(c, s) * t * (0.83 + 0.07 * wob(a, 5, 0) + 0.05 * wob(a, 11, 2) + 0.03 * wob(a, 23, 1));
    return [c * r, k === K ? -0.03 : 0.06 + 0.2 * (1 - t * t) + 0.05 * Math.sin(c * r * 1.7 + seed) * Math.cos(s * r * 2.1), s * r];
  };
  const pos = [];
  const idx = [];
  for (let k = 0; k <= K; k++) for (let i = 0; i < N; i++) pos.push(...at(i, k));
  for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) {
    const [a, b] = [k * N + i, k * N + ((i + 1) % N)];
    idx.push(a, b, b + N, a, b + N, a + N);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 一段汉白玉栏杆：沿 (ax,az)-(bx,bz)，脚下在 y */
function marbleRail(b, ax, az, bx, bz, y, o) {
  const len = Math.hypot(bx - ax, bz - az);
  if (len < 0.5) return;
  const n = Math.max(1, Math.round(len / 1.8));
  b.at({ x: (ax + bx) / 2, z: (az + bz) / 2, ry: -Math.atan2(bz - az, bx - ax) }, (c) => {
    for (let i = 0; i <= n; i++) c.box(0.24, 1.12, 0.24, { x: -len / 2 + (i / n) * len, y, mat: 'marble', ...o });
    c.box(len, 0.62, 0.12, { y: y + 0.12, mat: 'marble', ...o }); // 栏板
    c.box(len, 0.1, 0.16, { y: y + 0.86, mat: 'marble', ...o, noShadow: true }); // 寻杖
  });
}
/** 矩形一圈栏杆；gaps：[[边 's'|'n'|'e'|'w', 开口中心, 开口宽], ...] */
function railRect(b, x0, z0, x1, z1, y, o, gaps = []) {
  const sides = { s: [x0, z1, x1, z1], n: [x0, z0, x1, z0], w: [x0, z0, x0, z1], e: [x1, z0, x1, z1] };
  for (const [k, [ax, az, bx, bz]] of Object.entries(sides)) {
    const along = k === 's' || k === 'n';
    const cuts = gaps.filter((g) => g[0] === k).map((g) => [g[1] - g[2] / 2, g[1] + g[2] / 2]).sort((p, q) => p[0] - q[0]);
    let a = along ? ax : az;
    const end = along ? bx : bz;
    for (const [c0, c1] of [...cuts, [end, end]]) {
      if (c0 > a) {
        if (along) marbleRail(b, a, az, c0, az, y, o);
        else marbleRail(b, ax, a, ax, c0, y, o);
      }
      a = Math.max(a, c1);
    }
  }
}
/**
 * 一座四柱三间的牌楼（坊座）：柱子、额枋、花板、当中一块蓝地金框的匾，三座小琉璃顶（明间的高一截）。局部原点在明间正中、柱脚下，正面朝 +z。
 * wood = true：红木柱，前后各撑一根斜的戗木（《四十景图》上安佑宫门前、方壶胜境楼前的都是红柱）；缺省汉白玉柱。匾上不写字：没有查到写的什么。
 * lou = 1：两柱一间、一座顶，缺省不撑戗木（方壶胜境的画上是这样）；strut = true 撑上（安佑宫最南的坊门）。
 * lou = 9：九楼 —— 明楼、两座次楼之外，四根柱子顶上各一座夹楼，两头各挑出一座边楼，一级级跌下去
 */
export function pailou(c, pieces, { mid = 3.4, side = 2.4, h = 5.6, group, fate = 'rise', roofMat = 'tileYellow', ridgeMat = 'glazeGreen', lou = 3, wood = false, strut = lou > 1 }) {
  const o = { group, fate };
  const xs = lou === 1 ? [-mid / 2, mid / 2] : [-mid / 2 - side, -mid / 2, mid / 2, mid / 2 + side];
  for (const x of xs) {
    if (wood) {
      c.add(pieces.geo('fh-pl-post', () => new THREE.CylinderGeometry(0.24, 0.24, 1, 14, 1).translate(0, 0.5, 0).deleteAttribute('uv')), { x, sy: h + 0.16, mat: 'wood', ...o });
      // 戗木：从柱子七成高处斜撑到地上
      const [hh, run] = [h * 0.72, h * 0.34];
      const L = Math.hypot(hh, run);
      if (strut) for (const s of [-1, 1]) c.box(0.16, L, 0.16, { x, y: (hh - L) / 2, z: s * (run / 2 + 0.12), rx: -s * Math.atan2(run, hh), mat: 'wood', ...o, plain: true });
    } else c.box(0.56, h, 0.56, { x, mat: 'marble', ...o, plain: true });
    if (wood) {
      // 夹杆石：两块石头夹着柱脚，腰上一道箍
      for (const s of [-1, 1]) c.box(0.62, 0.95, 0.29, { x, z: s * 0.155, mat: 'marble', ...o });
      c.box(0.66, 0.09, 0.66, { x, y: 0.62, mat: 'tileGrey', ...o, plain: true, noShadow: true });
    } else c.box(1.1, 0.5, 1.4, { x, mat: 'marble', ...o, plain: true });
  }
  // 额枋：明间高、次间低
  const beam = (w, bh, d, alt, at) => c.add(pieces.geo(`fh-pl-beam-${w.toFixed(1)}-${bh}-${d}-${alt}`, () => paintedBeam(w, bh, d, alt)), { ...at, mat: 'caihua', ...o, noShadow: true });
  beam(mid, 0.55, 0.42, false, { y: h - 0.4 });
  // 大小额枋之间：红地的花板分三格，金线框边；当中挂匾
  beam(mid, 0.4, 0.36, true, { y: h - 1.62 });
  c.box(mid, 0.82, 0.12, { y: h - 1.22, mat: 'wood', ...o, plain: true, noShadow: true });
  const pw = mid * 0.4;
  c.box(pw, 0.72, 0.34, { y: h - 1.19, mat: 'paintBlue', ...o, plain: true, noShadow: true });
  c.add(pieces.geo(`fh-pl-gold-${mid.toFixed(1)}`, () => {
    const parts = [];
    const frame = (x, y, w2, h2, z, t) => {
      for (const [bw, bh, dx, dy] of [[w2, t, 0, h2 / 2 - t / 2], [w2, t, 0, -h2 / 2 + t / 2], [t, h2, w2 / 2 - t / 2, 0], [t, h2, -w2 / 2 + t / 2, 0]]) parts.push(new THREE.BoxGeometry(bw, bh, 0.03).translate(x + dx, y + dy, z));
    };
    const side2 = (mid - pw) / 2 - 0.36;
    for (const s of [-1, 1]) {
      frame(0, 0.03 + 0.36, pw + 0.06, 0.78, s * 0.18, 0.07); // 匾框
      for (const e of [-1, 1]) {
        const x = e * (pw / 2 + 0.05 + side2 / 2);
        frame(x, 0.41, side2, 0.66, s * 0.065, 0.035);
        // 花板当中一朵四瓣的团花
        for (const [dx, dy] of [[0, 0.09], [0, -0.09], [0.09, 0], [-0.09, 0]]) parts.push(new THREE.SphereGeometry(0.075, 8, 5).scale(1, 1, 0.35).translate(x + dx, 0.41 + dy, s * 0.065));
      }
    }
    return merge(parts);
  }), { y: h - 1.22, mat: 'gold', ...o, noShadow: true });
  if (lou > 1) for (const s of [-1, 1]) {
    const x = s * (mid / 2 + side / 2);
    beam(side, 0.5, 0.4, true, { x, y: h - 1.1 });
    if (lou < 9) continue;
    // 安佑宫门前的三座：画上次间也挂蓝匾，匾下再一道枋子
    c.box(side, 0.66, 0.12, { x, y: h - 1.76, mat: 'wood', ...o, plain: true, noShadow: true });
    c.box(side * 0.36 + 0.12, 0.6, 0.26, { x, y: h - 1.73, mat: 'gold', ...o, plain: true, noShadow: true });
    c.box(side * 0.36, 0.48, 0.3, { x, y: h - 1.67, mat: 'paintBlue', ...o, plain: true, noShadow: true });
    beam(side, 0.36, 0.34, false, { x, y: h - 2.12 });
  }
  if (lou === 9) c.box(mid + side * 2 + 1.5, 0.14, 1.5, { mat: 'marble', ...o, plain: true }); // 一溜柱子底下的白石地栿
  const roof = (x, y, w) => {
    roofOn(c, pieces, { w: Number(w.toFixed(1)), d: 1.9, rise: 0.95, shou: 0.8, tile: 0.3, rows: 4 }, { x, y, mat: roofMat, ridgeMat, ...o });
    c.box(w - 1.0, 0.38, 0.5, { x, y: y - 0.1, mat: 'dougong', tint: LV, ...o, plain: true, noShadow: true });
    if (w > 2.4) c.box(w - 1.9, 0.7, 0.4, { x, y: y - 0.1, mat: 'dougong', tint: LV, ...o, plain: true, noShadow: true }); // 枋上到瓦底：斗栱这一层是实的，不然从低处斜看会看穿屋顶
    // 露在檐下的一层：红的垫栱板，前后各一排小斗栱
    c.box(w - 1.0, 0.5, 0.26, { x, y: y - 0.5, mat: 'wood', ...o, plain: true, noShadow: true });
    const n = Math.floor((w - 1.2) / 0.54) + 1;
    for (let i = 0; i < n; i++) for (const s of [0, 1]) {
      c.add(pieces.geo(`jz-dougong-${i % 2}`, () => dougongGeo(i % 2 === 1)), { x: x + (i - (n - 1) / 2) * 0.54, y: y - 0.49, z: s ? -0.13 : 0.13, ry: s * Math.PI, s: 0.74, mat: 'dougongC', ...o, noShadow: true });
    }
  };
  if (lou < 7) {
    roof(0, h + 0.64, mid + (lou === 1 ? 1.6 : 1.0));
    if (lou > 1) for (const s of [-1, 1]) roof(s * (mid / 2 + side / 2), h - 0.11, side + 0.8);
    return;
  }
  roof(0, h + 0.64, mid - 0.5);
  for (const s of [-1, 1]) {
    roof(s * (mid / 2 + side / 2), h - 0.11, side - 0.7);
    roof((s * mid) / 2, h + 0.24, 2.0); // 夹楼（明楼、次楼之间）
    roof(s * (mid / 2 + side), h - 0.68, 2.0); // 夹楼（次楼、边楼之间）
    roof(s * (mid / 2 + side + 1.5), h - 1.05, 2.0); // 边楼
    // 夹楼、边楼底下的垫板
    beam(1.5, 0.5, 0.36, true, { x: (s * mid) / 2, y: h - 0.72 });
    beam(2.6, 0.5, 0.36, false, { x: s * (mid / 2 + side + 0.7), y: h - 2.0 });
  }
}

/**
 * 水里两侧的亭子：十字形平面（方身四面各出一座抱厦），重檐。下檐四座抱厦的歇山顶山花朝外；上檐是十字脊 ——
 * 两座一样大的歇山顶转九十度叠在一起 —— 脊心立一只鎏金宝顶。样子照《四十景图》，尺寸按台基的大小推定。
 */
function crossPavilion(b, pieces, x, z, y) {
  const [A, W, T] = [2.9, 1.9, 4.6]; // 方身半宽、抱厦半宽、抱厦伸到离中心多远
  const [H, OV] = [4.0, 0.95]; // 檐柱高、出檐
  const o = { group: 'fhp', region: 'fuFhW' };
  const ro = { ...o, mat: 'tileYellowBJ', ridgeMat: 'glazeBlue' };
  const gCol = colUnit(pieces);
  const fang = (alt) => pieces.geo(`jz-pav-fang-${alt}`, () => paintedBeam(1, 0.4, 0.2, alt === 1));
  b.at({ x, y, z, ...o }, (c) => {
    // 一整块十字形的实心：台基、柱头以上到檐底
    const cross = (g, h, at, mat) => {
      c.box((T + g) * 2, h, (W + g) * 2, { y: at, mat, ...o });
      c.box((W + g) * 2, h, (T + g) * 2, { y: at, mat, ...o });
      c.box((A + g) * 2, h, (A + g) * 2, { y: at, mat, ...o });
    };
    cross(0.5, 0.5, 0, 'marble');
    cross(0, 0.62, 0.5 + H - 0.4, 'wood');
    for (let k = 0; k < 4; k++) c.at({ y: 0.5, ry: (k * Math.PI) / 2 }, (q) => {
      // 一面抱厦：正面、两侧，再接方身的两个转角；转四次拼成一圈
      const pts = [[-A, W], [-A, A], [-W, A], [-W, T], [W, T], [W, A], [A, A], [A, W]];
      for (let i = 1; i < pts.length - 1; i++) q.add(gCol, { x: pts[i][0], z: pts[i][1], sx: 0.15, sy: H, sz: 0.15, mat: 'wood', ...o });
      for (let i = 2; i < pts.length - 1; i++) {
        const [p, r] = [pts[i - 1], pts[i]];
        const len = Math.hypot(r[0] - p[0], r[1] - p[1]);
        const front = i === 4;
        q.at({ x: (p[0] + r[0]) / 2, z: (p[1] + r[1]) / 2, ry: Math.atan2(p[1] - r[1], r[0] - p[0]) }, (e) => {
          e.add(fang(i % 2), { y: H - 0.42, z: 0.06, sx: len + 0.12, mat: 'caihuaSu', ...o, noShadow: true });
          const bays = front ? 3 : 1;
          for (let n = 0; n < bays; n++) {
            const w = len / bays - (front ? 0.08 : 0.3);
            if (w < 0.4) continue;
            const u = -len / 2 + ((n + 0.5) * len) / bays;
            const door = front && n === 1;
            const y1 = door ? 0.1 : 0.92;
            const ph = H - 0.46 - y1;
            const leaves = Math.max(1, Math.round(w / 0.62));
            const kind = door ? 0 : 1;
            if (!door) {
              e.box(w, 0.85, 0.26, { x: u, mat: 'brick', plain: true, ...o });
              e.box(w + 0.06, 0.07, 0.34, { x: u, y: 0.85, mat: 'stone', plain: true, ...o, noShadow: true });
            } else e.box(w, 0.1, 0.16, { x: u, mat: 'wood', plain: true, ...o });
            e.add(pieces.geo('jz-lat', latticePanel), { x: u, y: y1, z: 0.02, ...latticeAt(w, ph, leaves, kind, 1), mat: 'lattice', ...o, noShadow: true });
            e.box(w, ph, 0.04, { x: u, y: y1, z: -0.06, mat: 'glass', plain: true, ...o, noShadow: true });
          }
        });
      }
    });
    // 下檐：方身一圈坡檐，两座十字交叉的歇山顶，各把两头山花伸到抱厦外面
    const y0 = 0.5 + H - 0.1;
    const D = 1.95; // 上层的半宽
    let S = null;
    const G = (k) => pieces.geo(`fh-cross-low-${k[0]}`, () => (S ||= pavilionRoof({ sides: 4, r: (A + OV) * Math.SQRT2, topR: D * Math.SQRT2, rise: 1.25, tile: 0.4, rows: 3 }))[k]);
    const og = { y: y0, group: 'fhp-roof', region: o.region };
    c.add(G('tiles'), { ...og, mat: ro.mat });
    c.add(G('ridges'), { ...og, mat: ro.ridgeMat });
    c.add(G('soffit'), { ...og, mat: 'soffit', noShadow: true });
    for (const ry of [0, Math.PI / 2]) roofOn(c, pieces, { w: (T + OV) * 2, d: (W + OV) * 2, rise: 1.55, shou: 1.35, tile: 0.4, rows: 4 }, { ...ro, y: y0, ry, cross: true });
    // 上层：一段红木的方身，檐下一圈彩画；十字脊
    const yU = y0 + 2.75;
    c.box(D * 2, yU - y0 - 0.5, D * 2, { y: y0 + 0.9, mat: 'wood', plain: true, ...o });
    for (let k = 0; k < 4; k++) c.at({ ry: (k * Math.PI) / 2 }, (q) => q.add(fang(k % 2), { y: yU - 0.3, z: D + 0.04, sx: D * 2 + 0.1, mat: 'caihuaSu', ...o, noShadow: true }));
    for (const ry of [0, Math.PI / 2]) roofOn(c, pieces, { w: (D + OV) * 2, d: (D + OV) * 2, rise: 1.9, shou: 1.25, tile: 0.4, rows: 4 }, { ...ro, y: yU, ry, cross: true });
    c.add(baoding(pieces), { y: yU + 1.95, mat: 'gold', group: 'fhp-roof', region: o.region });
  });
}

/** 一段石台阶：从 y1 降到 y0，朝 dir（'s' 往 +z 下行）；x, z 是台阶顶边的中点 */
function steps(b, x, z, w, y0, y1, dir, o) {
  const n = Math.max(2, Math.round((y1 - y0) / 0.16));
  const ry = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[dir];
  b.at({ x, z, ry }, (c) => {
    for (let i = 0; i < n; i++) c.box(w, (y1 - y0) * (1 - i / n), 0.34, { y: y0, z: 0.34 * (i + 0.5), mat: 'marble', ...o });
  });
}

export const fanghu = {
  name: 'fanghu',
  pave({ R }) {
    R.blur(1.2);
    R.rect(T1.x0 + 1, T1.z0 + 1, T1.x1 - 1, T1.z1 - 1);
    R.rect(T2.x0 + 1, T2.z0 + 1, T2.x1 - 1, T2.z1 - 1);
    R.rect(-487, -26, -461, 2); // 蕊珠宫院
    R.blur(0);
  },
  build(pieces) {
    // ---- 台基：水里三座台、引桥、临池石岸、前后两层台 —— 今天还在（"survive"），栏杆今天不在 ----
    pieces.phase('fh-base', 0.18, 0.46);
    pieces.phase('fh-rail', 0.4, 0.66);
    const bb = new Builder(pieces, { mat: 'marble', group: 'fh-base', fate: 'survive', region: 'fuFhW', seed: 4301 });
    const ob = { group: 'fh-base', fate: 'survive', plain: true };
    const orl = { group: 'fh-rail', fate: 'rise', plain: true };
    const deep = -2.4;
    const block = (x0, z0, x1, z1, top, mat = 'marbleAshlar', o = ob) => bb.box(x1 - x0, top - deep, z1 - z0, { x: (x0 + x1) / 2, y: deep, z: (z0 + z1) / 2, mat, ...o });
    // 水里的台：台身到离台面一米处是整的；最上面一米的四边是条石砌的，今天残缺（残线以上的石块散落在台面上，复原时飞回原位）
    const ruinBlock = (x0, z0, x1, z1, top, skip = '') => {
      const yb = top - 1.0;
      block(x0, z0, x1, z1, yb);
      bb.box(x1 - x0 - 1.6, 1.0 - 0.05, z1 - z0 - 1.6, { x: (x0 + x1) / 2, y: yb, z: (z0 + z1) / 2, mat: 'marbleAshlar', ...ob });
      const ruin = { h: 0.62, vary: 0.4, debris: 0.35 };
      const W = x1 - x0;
      const D = z1 - z0;
      const wo = { mat: 'marbleAshlar', group: 'fh-base', plain: true, course: 0.5, block: 1.3, ruin };
      if (!skip.includes('s')) bb.wall(W, 1.0, 0.8, { x: (x0 + x1) / 2, y: yb, z: z1 - 0.4, ...wo });
      if (!skip.includes('n')) bb.wall(W, 1.0, 0.8, { x: (x0 + x1) / 2, y: yb, z: z0 + 0.4, ...wo });
      for (const [xx, s] of [[x0 + 0.4, 'w'], [x1 - 0.4, 'e']]) {
        if (skip.includes(s)) continue;
        bb.at({ x: xx, z: (z0 + z1) / 2, ry: Math.PI / 2 }, (c) => c.wall(D - 1.6, 1.0, 0.8, { y: yb, ...wo }));
      }
    };
    // 中台（迎薰亭）
    ruinBlock(-543, 66, -511, 80, PLAT.top);
    ruinBlock(-536, 59.5, -517, 66.2, PLAT.top, 's');
    block(-532, 38, -522, 59.8, PLAT.top - 0.1); // 引桥（石堤）上岸
    // 南面三道台阶下到水里：今天只剩贴着水面的一截台阶根（卫星影像上是三个小台）
    for (const sx of [-534, -525.5, -517]) {
      steps(bb, sx, 80, 4, -0.7, PLAT.top, 's', { ...orl, group: 'fh-base' });
      bb.box(4, 0.55, 3.2, { x: sx, y: -0.75, z: 81.6, mat: 'marbleAshlar', ...ob });
    }
    railRect(bb, -543, 66, -511, 80, PLAT.top, orl, [['s', -534, 4.4], ['s', -525.5, 4.4], ['s', -517, 4.4], ['n', -526.5, 19.2]]);
    railRect(bb, -536, 59.5, -517, 66, PLAT.top, orl, [['s', -526.5, 19.2], ['n', -527, 10.2]]);
    marbleRail(bb, -532, 38.5, -532, 59.5, PLAT.top - 0.1, orl);
    marbleRail(bb, -522, 38.5, -522, 59.5, PLAT.top - 0.1, orl);
    // 东西两台：多折角的十字形，跟着亭子的平面走（画上两座一样）。三块矩形叠出来的轮廓，半边长 [长臂, 中间一级, 窄处]
    const plat = (key, [L, M, N]) => pieces.geo(key, () => {
      const q = [[N, L], [N, M], [M, M], [M, N], [L, N]];
      const pts = [0, 1, 2, 3].flatMap((k) => q.map(([x, y]) => new THREE.Vector2(x, y).rotateAround(new THREE.Vector2(), (-k * Math.PI) / 2)));
      return new THREE.ExtrudeGeometry(new THREE.Shape(pts.reverse()), { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2).deleteAttribute('uv');
    });
    const [PL1, PM, PN] = [7.8, 5.8, 3.6];
    for (const [cx, cz] of SIDE) bb.at({ x: cx, z: cz }, (c) => {
      const top = PLAT.top + 0.4;
      const yb = top - 1.0;
      c.add(plat('fh-plat', [PL1, PM, PN]), { y: deep, sy: yb - deep, mat: 'marbleAshlar', ...ob });
      c.add(plat('fh-plat-core', [PL1 - 0.8, PM - 0.8, PN - 0.8]), { y: yb, sy: 0.95, mat: 'marbleAshlar', ...ob });
      for (let k = 0; k < 4; k++) c.at({ ry: (k * Math.PI) / 2 }, (q) => {
        // 一面五段边：[起点, 终点, 终点是凸角还是凹角]；最上面一米是条石，今天残缺
        for (const [x0, z0, x1, z1, out] of [[-PN, PL1, PN, PL1, 1], [PN, PL1, PN, PM, 0], [PN, PM, PM, PM, 1], [PM, PM, PM, PN, 0], [PM, PN, PL1, PN, 1]]) {
          const l = Math.hypot(x1 - x0, z1 - z0);
          const [dx, dz] = [(x1 - x0) / l, (z1 - z0) / l];
          const len = l + (out ? -0.8 : 0.8);
          q.at({ x: x0 + (dx * len) / 2 + dz * 0.4, z: z0 + (dz * len) / 2 - dx * 0.4, ry: -Math.atan2(dz, dx) }, (e) => e.wall(len, 1.0, 0.8, { y: yb, mat: 'marbleAshlar', group: 'fh-base', plain: true, course: 0.5, block: 1.3, ruin: { h: 0.5, vary: 0.8, debris: 0.5 } }));
          if (k !== 2 || l < 7) marbleRail(q, x0 + dz * 0.15, z0 - dx * 0.15, x1 + dz * 0.15, z1 - dx * 0.15, top, orl); // 北面正中通岸上，不设栏杆
        }
      });
    });
    block(-572, 38, -565, 52.9, PLAT.top);
    block(-496, 38, -488, 42.4, PLAT.top);
    // 临池石岸 + 前台（白石台帮）、后台
    block(T1.x0, T1.z0, T1.x1, T1.z1, T1.y, 'marbleAshlar');
    bb.box(T2.x1 - T2.x0, T2.y, T2.z1 - T2.z0, { x: (T2.x0 + T2.x1) / 2, y: 0, z: (T2.z0 + T2.z1) / 2, mat: 'marbleAshlar', ...ob, region: 'fuFh' });
    railRect(bb, T1.x0, T1.z0, T1.x1, T1.z1, T1.y, { ...orl, region: 'fuFh' }, [['s', -527, 10.4], ['s', -568.5, 7.6], ['s', -492, 8.4], ['n', X, 60]]);
    railRect(bb, T2.x0, T2.z0, T2.x1, T2.z1, T2.y, { ...orl, region: 'fuFh' }, [['s', X, 8]]);
    steps(bb, X, T2.z1, 6, T1.y, T2.y, 's', { ...ob, region: 'fuFh' });

    // ---- 今天：两层台上是一层土、长着林子（"古建基址今多有残存"）；水里的台面上散着几块落石。复原一开始就撤掉 ----
    pieces.phase('fh-now', 0.02, 0.2);
    const bn = new Builder(pieces, { mat: 'earth', group: 'fh-now', fate: 'rubble', region: 'fuFh', seed: 4304 });
    const on = { group: 'fh-now', fate: 'rubble', plain: true };
    bn.box(T1.x1 - T1.x0 - 1.2, 0.45, T1.z1 - T1.z0 - 1.2, { x: (T1.x0 + T1.x1) / 2, y: T1.y - 0.2, z: (T1.z0 + T1.z1) / 2, mat: 'meadow', ...on });
    bn.box(T2.x1 - T2.x0 - 1.2, 0.45, T2.z1 - T2.z0 - 1.2, { x: (T2.x0 + T2.x1) / 2, y: T2.y - 0.2, z: (T2.z0 + T2.z1) / 2, mat: 'meadow', ...on });
    // 水里三座台面上今天也是一层土和草
    bn.add(pieces.geo('fh-soil-mid', () => soilPatch((c, s) => Math.min(14.6 / Math.abs(c), 5.7 / Math.abs(s)), 7)), { x: -527, y: PLAT.top, z: 73, mat: 'meadow', ...on, region: 'fuFhW' });
    const cross = (c, s) => Math.max(...[[7, 2.8], [5, 5], [2.8, 7]].map(([w, d]) => Math.min(w / Math.abs(c), d / Math.abs(s)))); // 从中心往外到十字轮廓的距离
    SIDE.forEach(([x, z], i) => bn.add(pieces.geo('fh-soil-side', () => soilPatch(cross, 3)), { x, y: PLAT.top + 0.36, z, ry: (i * Math.PI) / 2, mat: 'meadow', ...on, region: 'fuFhW' }));
    const rr = bn.rng;
    for (const [cx, cz, top, n] of [[-527, 72, PLAT.top, 9], [-568.5, 60.5, PLAT.top + 0.4, 5], [-492, 50, PLAT.top + 0.4, 5]]) {
      for (let i = 0; i < n; i++) {
        bn.box(rr.range(0.6, 1.4), rr.range(0.3, 0.6), rr.range(0.4, 0.9), { x: cx + rr.range(-6, 6), y: top - 0.05, z: cz + rr.range(-4, 4), ry: rr.range(0, 3.14), mat: 'marbleAshlar', ...on, loose: true, region: 'fuFhW' });
      }
    }

    // ---- 水里三座重檐亭 ----
    const bw = new Builder(pieces, { mat: 'stone', group: 'fhp', fate: 'rise', region: 'fuFhW', seed: 4302 });
    pieces.phase('fhp', 0.32, 0.66);
    pieces.phase('fhp-roof', 0.56, 0.88);
    // 迎薰亭（中）：黄琉璃，方的，每面三间，四面敞着
    polyPavilion(bw, pieces, -527, 72.5, { sides: 4, r: 5.6, colH: 4.8, group: 'fhp', region: 'fuFhW', plinth: 0.5, y: PLAT.top, stories: 2, upper: 0.3, roofMat: 'tileYellow', plinthMat: 'marble', walls: 'open', wallBays: 3, paint: 'xuan' });
    for (const [z, dir] of [[76.85, 's'], [68.15, 'n']]) steps(bw, -527, z, 3.4, PLAT.top, PLAT.top + 0.5, dir, { group: 'fhp', plain: true });
    // 正面两块蓝匾：两层檐之间一块、额枋底下一块（画上有；写的什么没查到，空着）
    for (const [y, z, w, h] of [[6.92, 75.22, 1.5, 0.72], [4.16, 76.42, 2.0, 0.66]]) {
      bw.box(w + 0.14, h + 0.14, 0.1, { x: -527, y: PLAT.top + y - 0.07, z, mat: 'gold', plain: true, noShadow: true });
      bw.box(w, h, 0.14, { x: -527, y: PLAT.top + y, z, mat: 'paintBlue', plain: true, noShadow: true });
    }
    // 台角的白石座上各蹲一只铜兽
    for (const ex of [-1, 1]) for (const z of [67.8, 78.6]) {
      const at = { x: -527 + ex * 14.2, z };
      for (const [s, h, y] of [[1.1, 0.16, 0], [0.9, 0.62, 0.16], [1.1, 0.14, 0.78]]) bw.box(s, h, s, { ...at, y: PLAT.top + y, mat: 'marble' });
      bw.add(pieces.geo('xb-qilin', qilinGeometry), { ...at, y: PLAT.top + 0.92, s: 0.6, mat: 'bronze' });
    }
    // 两侧：黄心蓝边，十字形平面，一圈门窗
    for (const [x, z] of SIDE) crossPavilion(bw, pieces, x, z, PLAT.top + 0.4);

    // ---- 陆上：前台、后台的楼阁 ----
    const houses = [
      // 龙王庙、船坞、三潭印月（楼阁、牌坊、蕊珠宫另搭）
      ['B', -474, -32, 's', 0, { roof: 'xuanshan', plinth: 0.6 }, '龙王庙'],
      [{ bays: [3.6, 3.8, 3.6], deep: [4.2, 4.2], colH: 3.4, roof: 'xuanshan', open: true, sideWalls: false, doors: [0, 1, 2], backDoors: [] }, -470, 44, 'w', 0, { plinth: 0.2, stairs: [] }, '船坞'],
      ['D', -593, -8, 'e', 1, { plinth: 0.8 }, '三潭印月'],
    ];
    const { b } = buildCompound(pieces, { name: 'fh', seed: 4303, houses, region: 'fuFhE', phase: [0.28, 0.66] });
    const o = { group: 'fh', region: 'fuFh' };
    // 蕊珠宫：红墙一院，正殿、东西配殿、南面小门
    b.at({ region: 'fuFhE' }, (c) => withMats(c, RED, () => {
      const p = { group: 'fh', out: 0.8, rows: 5, tile: 0.46, paint: 'xuan', roof: 'xieshan', doors: [1] };
      const [x, z0, z1, w] = [-474, -20.5, 0, 13.4]; // 中线、院子北墙、南墙、半宽
      c.at({ x, z: -15.5 }, (q) => hall(q, pieces, { ...p, bays: [3.2, 3.6, 3.2], deep: [1.3, 5.0, 1.3], colH: 3.8, porch: 'sn', backDoors: [1], lattice: 2, ...GY, plinth: 0.9, stairs: [{ side: 's', at: 0, w: 3.2 }] }));
      for (const s of [-1, 1]) c.at({ x: x + s * 9.4, z: -5.2, ry: (-s * Math.PI) / 2 }, (q) => hall(q, pieces, { ...p, bays: [2.6, 3.0, 2.6], deep: [1.2, 3.8], colH: 3.2, porch: 's', ...YG, plinth: 0.45, stairs: [{ side: 's', at: 0, w: 2.4 }] }));
      c.at({ x, z: z1 }, (q) => hall(q, pieces, { ...p, bays: [3.2], deep: [2.4], colH: 3.0, doors: [0], backDoors: [0], over: 0.9, ...YY, plinth: 0.3, stairs: [{ side: 's', at: 0, w: 2.4 }] }));
      for (const [xa, za, xb, zb] of [[-w, z0, w, z0], [w, z0, w, z1], [-w, z1, -w, z0], [-w, z1, -1.8, z1], [1.8, z1, w, z1]]) yardWall(c, pieces, x + xa, za, x + xb, zb, { group: 'fhl', h: 2.6, mat: 'redwall', capMat: 'tileYellow' });
    }));
    // 方壶胜境楼：上下各五楹，楼上宜春殿（中轴，坐北朝南）
    b.at({ y: T1.y, region: 'fuFh' }, (c) => withMats(c, RED, () => {
      twoStorey(c, pieces, X, 22, { ...o, bays: [3.6, 3.8, 4.4, 3.8, 3.6], deep: [1.5, 6.4, 1.5], colH: 4.0, lattice: 2, ...YG, plinth: 0.6, stairs: [{ side: 's', at: 0, w: 5 }] });
      // 东西穿堂楼：各五间，两层
      for (const s of [-1, 1]) twoStorey(c, pieces, X + s * 18.4, 23, { ...o, bays: [3.0, 3.2, 3.4, 3.2, 3.0], deep: [1.3, 5.2, 1.3], colH: 3.6, lattice: 1, ...YG, plinth: 0.45, stairs: [{ side: 's', at: 0, w: 3 }] });
      // 东西配楼：各三间，两层，两头折向水边（面朝里）
      for (const [s, x] of [[-1, -563], [1, -495]]) twoStorey(c, pieces, x, 30, { ...o, ry: s < 0 ? Math.PI / 2 : -Math.PI / 2, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.8, 1.2], colH: 3.6, lattice: 1, ...YY, plinth: 0.45, stairs: [{ side: 's', at: 0, w: 3 }] });
    }));
    // "南面立坊座二座"：照画，立在正中那座石桥的两头，一座在前台沿上，一座在迎薰亭背后；两根红柱、一间、石柱脚、蓝匾。
    // 柱距取桥宽的七成（画上柱子正好夹着桥面），高矮照画的比例，都是推定
    const PL = { mid: 6.8, h: 5.4, lou: 1, wood: true };
    b.at({ x: -527, y: T1.y, z: 36.6, region: 'fuFh' }, (q) => pailou(q, pieces, { group: 'fh', ...PL }));
    bw.at({ x: -527, y: PLAT.top, z: 61.2 }, (q) => pailou(q, pieces, { group: 'fhp', ...PL }));
    b.at({ y: T2.y, region: 'fuFh' }, (c) => withMats(c, RED, () => {
      // 哕鸾殿：楼宇（两层五间），在中轴上
      twoStorey(c, pieces, X, -9, { ...o, bays: [3.6, 3.9, 4.6, 3.9, 3.6], deep: [1.6, 6.8, 1.6], colH: 4.2, lattice: 2, ...PY, plinth: 0.8, stairs: [{ side: 's', at: 0, w: 5 }] });
      // 哕鸾殿两旁、琼华楼两旁各一对配楼：各三间，两层；后一对和琼华楼并排朝南，檐挨着檐（照画）
      const side = { ...o, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.6, 1.2], colH: 3.5, lattice: 1, plinth: 0.45, stairs: [{ side: 's', at: 0, w: 3 }] };
      for (const s of [-1, 1]) twoStorey(c, pieces, X + s * 25, -11, { ...side, ry: s < 0 ? Math.PI / 2 : -Math.PI / 2, ...PG });
      for (const s of [-1, 1]) twoStorey(c, pieces, X + s * 16.8, -35, { ...side, ...GP });
      // 琼华楼：五间，两层，最北
      twoStorey(c, pieces, X, -35, { ...o, bays: [3.4, 3.6, 4.0, 3.6, 3.4], deep: [1.4, 6.0, 1.4], colH: 4.0, lattice: 1, ...YB, plinth: 0.6, stairs: [{ side: 's', at: 0, w: 4 }] });
    }));
  },
};
