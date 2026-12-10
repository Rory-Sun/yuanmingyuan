import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { buildCompound, polyPavilion, twoStorey } from '../jz/compound.js';
import { chineseRoof } from '../../geo/croof.js';

/**
 * 方壶胜境：福海东北角一片湖湾的北岸，一组琉璃瓦顶的楼阁，前部三座重檐亭坐在高台上伸进水里（"山"字形）。
 * 【文】《日下旧闻考》卷八十二：方壶胜境楼宇"上下各五楹"，楼上额"宜春殿"；南面立坊座二座；北为哕鸾殿，再北为琼华楼；
 *   哕鸾殿东为蕊珠宫，宫南有船坞，宫后有龙王庙；西北为三潭印月。三座雅集（转引《方壶胜境地盘全图》）：东西配楼各三间，
 *   东北、西北配楼各三间，东西穿堂楼各五间，琼华楼五间。北京旅游网：中轴线依次是迎薰亭、宜春殿、哕鸾殿、琼华楼；
 *   三亭的匾是迎薰、集瑞、凝祥（中间一座是迎薰亭）。这里是贮藏佛像的地方（《地盘全图》图注：大小佛两千二百多尊）。
 * 【画】《四十景图》"方壶胜境"：水里三座亭各坐一座白石高台，中台最大，南面三道台阶下到水里；后面一道白石台，台上两层的
 *   红楼呈凹字形，正中一座重檐殿，两头折向水边；再后一层台上是最高的一组。琉璃瓦五色：中亭黄顶，两侧亭蓝顶黄边，后面多是绿顶、蓝顶。
 * 【遗址】三座亭基和北面的临池石岸今天还在（1998 年福海清淤时整理补砌），卫星影像上量得（±1 米）：
 *   中台 x -543…-511、z 66…80，北面一段窄台（-536…-517，60…67）接引桥上岸，南边三个小台（三道台阶）；
 *   西台 x -576…-561、z 52…69（方）；东台圆形，中心约 (-492, 50)，直径约 16 米。北岸今天是树林，"古建基址今多有残存"。
 * 【推定】陆上各座的位置、开间、高矮；牌坊的位置；哪座用哪种颜色的琉璃（照画面的大意）；集瑞、凝祥谁东谁西（没找到，不标）。
 */
const X = -529; // 中轴
const T1 = { x0: -584, x1: -478, z0: 1, z1: 38.5, y: 1.8 }; // 前台（临池）
const T2 = { x0: -574, x1: -489, z0: -46, z1: 1, y: 3.0 }; // 后台
export const FH = { X, T1, T2 };
// 水里三座台：[x0, z0, x1, z1]（中台另有北面的窄台和引桥）
const PLAT = { top: 1.6 };
const GLAZE = { roofMat: 'tileGreenJ', ridgeMat: 'glazeYellow', allMat: true }; // 绿琉璃黄剪边（画上楼阁多是绿顶黄边）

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
const PL_ROOFS = new Map(); // 牌楼的小屋顶（按宽度缓存）
/**
 * 一座四柱三间的牌楼（坊座）：汉白玉柱、额枋、当中一块匾，三座小琉璃顶（明间的高一截）。局部原点在明间正中、柱脚下，正面朝 +z。
 * lou = 9：九楼 —— 明楼、两座次楼之外，四根柱子顶上各一座夹楼，两头各挑出一座边楼，一级级跌下去
 */
export function pailou(c, pieces, { mid = 3.4, side = 2.4, h = 5.6, group, fate = 'rise', roofMat = 'tileYellow', ridgeMat = 'glazeGreen', lou = 3 }) {
  const o = { group, fate };
  const ro = { group: group + '-roof', fate };
  const xs = [-mid / 2 - side, -mid / 2, mid / 2, mid / 2 + side];
  for (const x of xs) {
    c.box(0.56, h, 0.56, { x, mat: 'marble', ...o, plain: true });
    c.box(1.1, 0.5, 1.4, { x, mat: 'marble', ...o, plain: true }); // 夹杆石
  }
  // 额枋：明间高、次间低
  c.box(mid, 0.55, 0.42, { y: h - 0.4, mat: 'caihua', ...o, plain: true, noShadow: true });
  c.box(mid, 0.9, 0.2, { y: h - 1.5, mat: 'redwall', ...o, plain: true, noShadow: true }); // 匾
  for (const s of [-1, 1]) c.box(side, 0.5, 0.4, { x: s * (mid / 2 + side / 2), y: h - 1.1, mat: 'caihua', ...o, plain: true, noShadow: true });
  const R = (w) => {
    const k = w.toFixed(1);
    if (!PL_ROOFS.has(k)) PL_ROOFS.set(k, chineseRoof({ w, d: 1.9, rise: 0.95, type: 'xieshan', tile: 0.34, rows: 4, seed: 9 }));
    return PL_ROOFS.get(k);
  };
  const roof = (x, y, w) => {
    const k = w.toFixed(1);
    c.add(pieces.geo(`fh-pl-t-${k}`, () => R(w).tiles), { x, y, mat: roofMat, ...ro });
    c.add(pieces.geo(`fh-pl-g-${k}`, () => R(w).ridges), { x, y, mat: ridgeMat, ...ro });
    c.add(pieces.geo(`fh-pl-s-${k}`, () => R(w).soffit), { x, y, mat: 'soffit', ...ro, noShadow: true });
  };
  if (lou < 7) {
    roof(0, h + 0.2, mid + 1.0);
    for (const s of [-1, 1]) roof(s * (mid / 2 + side / 2), h - 0.55, side + 0.8);
    return;
  }
  roof(0, h + 0.45, mid - 0.5);
  for (const s of [-1, 1]) {
    roof(s * (mid / 2 + side / 2), h - 0.45, side - 0.7);
    roof((s * mid) / 2, h - 0.1, 2.0); // 夹楼（明楼、次楼之间）
    roof(s * (mid / 2 + side), h - 1.0, 2.0); // 夹楼（次楼、边楼之间）
    roof(s * (mid / 2 + side + 1.5), h - 1.5, 2.0); // 边楼
    // 夹楼、边楼底下的垫板
    c.box(1.5, 0.5, 0.36, { x: (s * mid) / 2, y: h - 0.6, mat: 'caihua', ...o, plain: true, noShadow: true });
    c.box(2.6, 0.5, 0.36, { x: s * (mid / 2 + side + 0.7), y: h - 2.0, mat: 'caihua', ...o, plain: true, noShadow: true });
  }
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
    // 西台（方）、东台（圆，做成十六边）
    ruinBlock(-576, 52, -561, 69, PLAT.top + 0.4);
    block(-572, 38, -565, 52.2, PLAT.top);
    railRect(bb, -576, 52, -561, 69, PLAT.top + 0.4, orl, [['n', -568.5, 7.6]]);
    const round = pieces.geo('fh-round-16', () => {
      const g = new THREE.CylinderGeometry(1, 1, 1, 16);
      g.translate(0, 0.5, 0);
      return g;
    });
    bb.at({ x: -492, z: 50 }, (c) => {
      const n = 16;
      c.add(round, { y: deep, sx: 8, sy: PLAT.top + 0.4 - deep, sz: 8, mat: 'marbleAshlar', ...ob });
      for (let i = 0; i < n; i++) {
        const a2 = ((i + 0.5) / n) * Math.PI * 2;
        const r = 7.95;
        marbleRail(c, Math.cos(a2 - Math.PI / n) * r, Math.sin(a2 - Math.PI / n) * r, Math.cos(a2 + Math.PI / n) * r, Math.sin(a2 + Math.PI / n) * r, PLAT.top + 0.4, orl);
      }
    });
    block(-496, 38, -488, 43, PLAT.top);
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
    bn.box(T1.x1 - T1.x0 - 1.2, 0.45, T1.z1 - T1.z0 - 1.2, { x: (T1.x0 + T1.x1) / 2, y: T1.y - 0.2, z: (T1.z0 + T1.z1) / 2, mat: 'earth', ...on });
    bn.box(T2.x1 - T2.x0 - 1.2, 0.45, T2.z1 - T2.z0 - 1.2, { x: (T2.x0 + T2.x1) / 2, y: T2.y - 0.2, z: (T2.z0 + T2.z1) / 2, mat: 'earth', ...on });
    // 水里三座台面上今天也是一层土和草
    bn.box(30, 0.3, 12, { x: -527, y: PLAT.top - 0.15, z: 73, mat: 'earth', ...on, region: 'fuFhW' });
    bn.box(13, 0.3, 15, { x: -568.5, y: PLAT.top + 0.25, z: 60.5, mat: 'earth', ...on, region: 'fuFhW' });
    bn.box(11, 0.3, 11, { x: -492, y: PLAT.top + 0.25, z: 50, ry: 0.4, mat: 'earth', ...on, region: 'fuFhW' });
    const rr = bn.rng;
    for (const [cx, cz, top, n] of [[-527, 72, PLAT.top, 9], [-568.5, 60.5, PLAT.top + 0.4, 5], [-492, 50, PLAT.top + 0.4, 5]]) {
      for (let i = 0; i < n; i++) {
        bn.box(rr.range(0.6, 1.4), rr.range(0.3, 0.6), rr.range(0.4, 0.9), { x: cx + rr.range(-6, 6), y: top - 0.05, z: cz + rr.range(-4, 4), ry: rr.range(0, 3.14), mat: 'marbleAshlar', ...on, region: 'fuFhW' });
      }
    }

    // ---- 水里三座重檐亭 ----
    const bw = new Builder(pieces, { mat: 'stone', group: 'fhp', fate: 'rise', region: 'fuFhW', seed: 4302 });
    pieces.phase('fhp', 0.32, 0.66);
    pieces.phase('fhp-roof', 0.56, 0.88);
    // 迎薰亭（中）：黄琉璃
    polyPavilion(bw, pieces, -527, 72.5, { sides: 4, r: 5.6, colH: 4.8, group: 'fhp', region: 'fuFhW', plinth: 0.5, y: PLAT.top, stories: 2, upper: 0.42, roofMat: 'tileYellow', plinthMat: 'marble', walls: 'lattice' });
    // 两侧：蓝琉璃（西方亭、东八角亭 —— 照遗址台基的方、圆）
    polyPavilion(bw, pieces, -568.5, 61, { sides: 4, r: 4.2, colH: 4.2, group: 'fhp', region: 'fuFhW', plinth: 0.5, y: PLAT.top + 0.4, stories: 2, upper: 0.5, roofMat: 'tileBlueJ', plinthMat: 'marble', walls: 'lattice' });
    polyPavilion(bw, pieces, -492, 50, { sides: 8, r: 4.0, colH: 4.2, group: 'fhp', region: 'fuFhW', plinth: 0.5, y: PLAT.top + 0.4, stories: 2, upper: 0.5, roofMat: 'tileBlueJ', plinthMat: 'marble', walls: 'lattice' });

    // ---- 陆上：前台、后台的楼阁 ----
    const houses = [
      // 东西配楼（三间，两层另搭）、牌坊、蕊珠宫、龙王庙、船坞、三潭印月
      [{ bays: [3.2, 3.6, 3.2], deep: [1.3, 5.0, 1.3], colH: 3.8, roof: 'xieshan', porch: 'sn', doors: [1], backDoors: [1] }, -474, -12, 's', 2, { ...GLAZE, roofMat: 'tileBlueJ', plinth: 0.9 }, '蕊珠宫'],
      ['B', -474, -32, 's', 0, { roof: 'xuanshan', plinth: 0.6 }, '龙王庙'],
      [{ bays: [3.6, 3.8, 3.6], deep: [4.2, 4.2], colH: 3.4, roof: 'xuanshan', open: true, sideWalls: false, doors: [0, 1, 2], backDoors: [] }, -470, 44, 'w', 0, { plinth: 0.2, stairs: [] }, '船坞'],
      ['D', -593, -8, 'e', 1, { plinth: 0.8 }, '三潭印月'],
    ];
    const { b } = buildCompound(pieces, { name: 'fh', seed: 4303, houses, region: 'fuFhE', phase: [0.28, 0.66] });
    const o = { group: 'fh', region: 'fuFh' };
    // 方壶胜境楼：上下各五楹，楼上宜春殿（中轴，坐北朝南）
    b.at({ y: T1.y, region: 'fuFh' }, (c) => {
      twoStorey(c, pieces, X, 22, { ...o, bays: [3.6, 3.8, 4.4, 3.8, 3.6], deep: [1.5, 6.4, 1.5], colH: 4.0, lattice: 2, ...GLAZE, plinth: 0.6, stairs: [{ side: 's', at: 0, w: 5 }] });
      // 东西穿堂楼：各五间，两层
      for (const s of [-1, 1]) twoStorey(c, pieces, X + s * 18.4, 23, { ...o, bays: [3.0, 3.2, 3.4, 3.2, 3.0], deep: [1.3, 5.2, 1.3], colH: 3.6, lattice: 1, ...GLAZE, plinth: 0.45, stairs: [{ side: 's', at: 0, w: 3 }] });
      // 东西配楼：各三间，两层，两头折向水边（面朝里）
      for (const [s, x] of [[-1, -563], [1, -495]]) twoStorey(c, pieces, x, 30, { ...o, ry: s < 0 ? Math.PI / 2 : -Math.PI / 2, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.8, 1.2], colH: 3.6, lattice: 1, ...GLAZE, plinth: 0.45, stairs: [{ side: 's', at: 0, w: 3 }] });
      // 楼前两座坊座（牌坊）：四柱三间，汉白玉柱、琉璃顶（位置推定：楼前、中轴两侧）
      for (const s of [-1, 1]) c.at({ x: X + s * 13.5, z: 34.5 }, (q) => pailou(q, pieces, { group: 'fh' }));
    });
    b.at({ y: T2.y, region: 'fuFh' }, (c) => {
      // 哕鸾殿：楼宇（两层五间），在中轴上
      twoStorey(c, pieces, X, -9, { ...o, bays: [3.6, 3.9, 4.6, 3.9, 3.6], deep: [1.6, 6.8, 1.6], colH: 4.2, lattice: 2, ...GLAZE, roofMat: 'tileBlueJ', plinth: 0.8, stairs: [{ side: 's', at: 0, w: 5 }] });
      // 东北、西北配楼：各三间，两层
      for (const s of [-1, 1]) twoStorey(c, pieces, X + s * 25, -11, { ...o, ry: s < 0 ? Math.PI / 2 : -Math.PI / 2, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.6, 1.2], colH: 3.5, lattice: 1, ...GLAZE, plinth: 0.45, stairs: [{ side: 's', at: 0, w: 3 }] });
      // 琼华楼：五间，两层，最北
      twoStorey(c, pieces, X, -35, { ...o, bays: [3.4, 3.6, 4.0, 3.6, 3.4], deep: [1.4, 6.0, 1.4], colH: 4.0, lattice: 1, ...GLAZE, plinth: 0.6, stairs: [{ side: 's', at: 0, w: 4 }] });
    });
  },
};
