import { Builder } from './pieces.js';
import * as THREE from 'three';
import { yardWall, hall } from './jz/hall.js';
import { WALLS, WATER_GATE } from './extent.js';

/**
 * 圆明园的北墙（"北大墙"）：西起紫碧山房的西北角，东到福海北面。西部、北部、舍卫城一带、福海四个景区各搭自己地面上的那一段。
 * 【后人的说法】（mhymy 对样式雷图的图说）「本园北侧外墙原为大城砖砌筑，称为北大墙，民国时期夷为平地，1995 年在原址复建为虎皮石墙」。
 * 【遗址】墙线：开放地图上公园的北界是一条直线，从 (-2128, 21) 到 (-1183, -79)，往东一直顺到 (-335, -163)；
 *   Esri 影像（2026 年 12 月量）上墙和墙北面的影子在 x -1700 处 z≈-26、大北门处 z≈-72，都落在这条线上下五米以内 ——
 *   墙就照这条线，往园里让 3 米。高 3.4 米、厚 0.7 米（和先前大北门两侧那段一样，没有查到尺寸）。
 * 【推定】盛时整道墙都是青砖；今天整道都做成复建的虎皮石墙（图说只说"在原址复建"，没说复建了多长）。
 *
 * 东墙（圆明园和长春园之间那道墙）和东北角（2026 年 12 月补）：
 * 【文】《日下旧闻考》卷八十（引《圆明园册》）：園内為門十八，「東曰東樓門，曰鐡門，曰明春門，曰隨墻門，曰蘂珠宫門」；
 *   「五空出水閘在明春門北，一空出水閘在蘂珠宫北，水出苑牆經長春園，出七空閘東入清河」。
 *   卷八十三（引《长春园册》按语）：海岳开襟之西河池外有亭为流香渚，「流香渚之西循山逕行即逹圓明園之明春門」。
 *   —— 门的名字、从南往北的次序、明春门和五空闸的相对位置都有文字；样子和尺寸没有。
 * 【遗址】Esri 影像（2026 年 12 月量）：
 *   五空闸：墙线上 z≈178 处，今天有一座跨水的构筑物（x -412…-404，z 173…184），西面是方壶胜境湖湾流出来的河，东面是一片水（x -398…-311，z 149…186）；
 *   墙线：今天福海东面一条南北向的直路。路中线读数 (-434, -160)、(-418, 45)、(-406, 160)、(-383, 410)、(-350, 806) 落在一条直线上下三四米以内，
 *   往南每走一米往东偏 0.087 米，和长春园格网的偏角（约 4.5°～5°）差不多。把它当作两园分界的旧线是推断；墙放在路的西沿（中线往西 8 米）。
 * 【推定】盛时青砖、高 3.4 米、厚 0.7 米，照北墙；今天没有（影像上只是一条路，没见到墙）。
 *   明春门放在五空闸南、流香渚正西偏北（z 330，前后可能差几十米），照福园门、藻园门那样做成三间的门殿；
 *   隨墻門在明春门和蕊珠宫门之间（z 225），蕊珠宫门正对蕊珠宫（z -12），都做成墙上开的小门；五空闸的券洞大小按河宽配。
 *   没有做：鐡門（只知道在东楼门和明春门之间）、蕊珠宫北的一空闸（影像上看不出水从哪里走）。
 * 北墙过了东北角再往东：公园今天的北界一直到 (-335, -163) 才折向南，影像上那道墙影也接着往东 —— 北墙照样搭到 x -331，再折回来接上西洋楼
 *   最西一院的东北角，长春园的西北角这才合得上（盛时是不是这样没有文字，推定）。
 * 各景区搭哪一段：福海搭东北角到南头（z≈780）；长春园的西墙就是它（z 0…822）；西洋楼搭从谐奇趣、黄花阵望得见的（enclosure.js）。
 */
/** 三园园墙盛时统一的做法：青砖、高 3.4 米、厚 0.7 米（照北墙；别处园墙的用料、高矮都没有查到，跟着北墙做，转角才接得上） */
export const PARK_WALL = { h: 3.4, mat: 'brick', t: 0.7 };

const A = [-2128, 21];
const B = [-1183, -79];
const K = (B[1] - A[1]) / (B[0] - A[0]);
/** 北墙中线在 x 处的 z */
export const northZ = (x) => A[1] + (x - A[0]) * K + 3;
/** 墙的走向角（Builder 的 ry） */
export const NORTH_RY = -Math.atan(K);
/** 离墙几米以内（种树要让开） */
export const nearNorthWall = (x, z, r = 4) => Math.abs(z - northZ(x)) < r;

/**
 * 搭 x0…x1 这一段北墙，gaps = [[x, 半宽], …] 处断开（门口）。
 * 分成二十来米一段，每段落在两头地面较低的那一头上，长墙跟着地势走。
 */
export function northWall(pieces, x0, x1, { group, region, gaps = [], seed = 9900, phase = [0.2, 0.55] }) {
  pieces.phase(group, ...phase);
  const b = new Builder(pieces, { mat: 'brick', group, region, seed });
  const cuts = [[x0, x1]];
  for (const [gx, hw] of gaps) {
    for (let i = cuts.length - 1; i >= 0; i--) {
      const [a, c] = cuts[i];
      if (gx - hw > a && gx + hw < c) cuts.splice(i, 1, [a, gx - hw], [gx + hw, c]);
    }
  }
  for (const [a, c] of cuts) {
    const n = Math.max(1, Math.round((c - a) / 22));
    for (let i = 0; i < n; i++) {
      const xa = a + ((c - a) * i) / n;
      const xb = a + ((c - a) * (i + 1)) / n;
      const y = Math.min(pieces.groundY(xa, northZ(xa)), pieces.groundY(xb, northZ(xb)), pieces.groundY((xa + xb) / 2, northZ((xa + xb) / 2))) - 0.1;
      b.at({ y }, (q) => {
        yardWall(q, pieces, xa, northZ(xa), xb, northZ(xb), { ...PARK_WALL, group, fate: 'rise' });
        yardWall(q, pieces, xa, northZ(xa), xb, northZ(xb), { h: 3.4, mat: 'rubbleWall', group: `${group}-now`, t: 0.7, fate: 'rubble' });
      });
    }
  }
  return b;
}

/** 景区搭建列表里用的一项：只搭这一段北墙 */
export const northWallPart = (name, x0, x1, opts) => ({ name, build: (pieces) => northWall(pieces, x0, x1, opts) });

// ---------------------------------------------------------------- 东墙
const E0 = [-442, -160];
const EK = 0.087;
/** 东墙中线在 z 处的 x */
export const eastX = (z) => E0[0] + (z - E0[1]) * EK;
/** 东北角：北墙线和东墙线的交点 */
const NE_Z = (A[1] + 3 + (E0[0] - E0[1] * EK - A[0]) * K) / (1 - EK * K);
export const NE_CORNER = [eastX(NE_Z), NE_Z];
/** 离东墙几米以内（种树要让开） */
export const nearEastWall = (x, z, r = 4) => z > NE_CORNER[1] - r && Math.abs(x - eastX(z)) < r;

/** 东墙上的门：[z, 半宽, 样子]。'hall' = 三间门殿（明春门），'door' = 墙上开的小门（隨墻門、蕊珠宫门） */
export const EAST_GATES = [[-12, 2.3, 'door'], [225, 2.3, 'door'], [330, 5.1, 'hall']];
/** 五空出水闸：中心 z、半长 */
export const SLUICE = { z: 178, half: 8 };
/** 闸东面（长春园一侧）的那片水；西头伸到闸底下，和福海出来的河接上 */
export const SLUICE_POND = [[-398, 171], [-394, 159], [-381, 153], [-352, 150], [-326, 150], [-318, 151], [-315.5, 153], [-315, 157], [-315, 167], [-316, 171], [-320, 173], [-335, 176], [-352, 180], [-370, 184], [-386, 186], [-397, 185]];
/** 五孔闸的闸身：五个券洞，顶面在 1.5 米，上面接着砌墙 */
function sluiceGeometry() {
  const H = SLUICE.half;
  const sh = new THREE.Shape();
  sh.moveTo(-H, -2.2);
  sh.lineTo(-H, 1.5);
  sh.lineTo(H, 1.5);
  sh.lineTo(H, -2.2);
  for (let k = 2; k >= -2; k--) {
    const c = k * 2.7;
    sh.lineTo(c + 0.95, -2.2);
    sh.lineTo(c + 0.95, 0);
    sh.absarc(c, 0, 0.95, 0, Math.PI, false);
    sh.lineTo(c - 0.95, -2.2);
  }
  sh.lineTo(-H, -2.2);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 2.4, bevelEnabled: false, curveSegments: 12 });
  g.translate(0, 0, -1.2);
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}
const EAST_RY = -Math.atan2(1, EK); // 局部 +x 顺着墙往南

/** 搭 z0…z1 这一段东墙（连这一段上的门和闸）：二十来米一段，每段落在两头、当中地面最低处；盛时有，今天没有 */
export function eastWall(pieces, z0, z1, { group, region, seed = 9950, phase = [0.2, 0.55], water = true }) {
  pieces.phase(group, ...phase);
  pieces.phase(`${group}-roof`, phase[0] + 0.2, phase[1] + 0.2);
  const b = new Builder(pieces, { mat: 'brick', group, fate: 'rise', region, seed });
  const inside = (z, h) => z - h > z0 && z + h < z1;
  const gates = EAST_GATES.filter(([z, h]) => inside(z, h));
  const sluice = water && inside(SLUICE.z, SLUICE.half); // 没有做那条河的景区（西洋楼）这一段就是整墙
  const gaps = [...gates.map(([z, h]) => [z - h, z + h]), ...(sluice ? [[SLUICE.z - SLUICE.half, SLUICE.z + SLUICE.half]] : [])].sort((p, q) => p[0] - q[0]);
  let a = z0;
  for (const [g0, g1] of [...gaps, [z1, z1]]) {
    const n = Math.max(1, Math.round((g0 - a) / 22));
    for (let i = 0; i < n; i++) {
      const za = a + ((g0 - a) * i) / n;
      const zb = a + ((g0 - a) * (i + 1)) / n;
      const y = Math.min(...[za, (za + zb) / 2, zb].map((z) => pieces.groundY(eastX(z), z))) - 0.1;
      b.at({ y }, (q) => yardWall(q, pieces, eastX(za), za, eastX(zb), zb, { ...PARK_WALL, group, fate: 'rise' }));
    }
    a = g1;
  }
  const o = { group, fate: 'rise', plain: true };
  for (const [z, h, kind] of gates) {
    const at = { x: eastX(z), y: pieces.groundY(eastX(z), z), z };
    if (kind === 'hall') {
      // 门殿的正面朝长春园（东），前后敞通
      b.at({ ...at, ry: EAST_RY + Math.PI }, (c) => hall(c, pieces, {
        group, bays: [3.2, 3.6, 3.2], deep: [2.3, 2.3], colH: 3.6, roof: 'xieshan', doors: [1], backDoors: [1], open: true,
        plinth: 0.35, out: 0.8, rows: 5, tile: 0.46, paint: 'su', lattice: 3, stairs: [{ side: 's', at: 0, w: 3.2 }, { side: 'n', at: 0, w: 3.2 }],
      }));
      continue;
    }
    // 小门：两个砖垛、一道石过梁、两扇红门、墙帽高出两边一截
    b.at({ ...at, ry: EAST_RY }, (c) => {
      for (const s of [-1, 1]) {
        c.box(0.9, 4.0, 1.0, { x: s * (h - 0.45), y: -0.1, mat: 'brick', ...o });
        c.box(h - 0.95, 2.9, 0.09, { x: s * (h - 0.9) * 0.5, y: 0.1, mat: 'wood', ...o });
      }
      c.box((h - 0.9) * 2, 0.9, 0.9, { y: 3.0, mat: 'brick', ...o });
      c.box((h - 0.9) * 2, 0.22, 1.06, { y: 2.98, mat: 'stone', ...o });
      c.box((h - 0.9) * 2, 0.2, 1.3, { y: -0.08, mat: 'stone', ...o });
      c.at({ y: 3.9 }, (q) => yardWall(q, pieces, -h - 0.15, 0, h + 0.15, 0, { h: 0.3, mat: 'brick', t: 1.1, group, fate: 'rise' }));
    });
  }
  if (sluice) {
    b.at({ x: eastX(SLUICE.z), z: SLUICE.z, ry: EAST_RY }, (c) => {
      c.add(pieces.geo('ymy-sluice5', sluiceGeometry), { mat: 'stone', group, fate: 'rise' });
      c.box(SLUICE.half * 2 + 0.3, 0.22, 2.7, { y: 1.5, mat: 'stone', ...o });
      c.at({ y: 1.7 }, (q) => yardWall(q, pieces, -SLUICE.half - 0.1, 0, SLUICE.half + 0.1, 0, { ...PARK_WALL, h: PARK_WALL.h - 1.8, group, fate: 'rise' }));
    });
  }
  return b;
}
/** 今天五空闸的位置上：一座跨水的平台和架子（影像上一块浅色的构筑物，是不是水闸、什么样看不清，示意），路从上面过 */
export function sluiceToday(pieces, { group, region }) {
  pieces.phase(group, 0.02, 0.2);
  const b = new Builder(pieces, { mat: 'paving', group, fate: 'rubble', region, seed: 9960 });
  const o = { group, fate: 'rubble', plain: true };
  b.at({ x: -406.5, z: SLUICE.z, ry: EAST_RY }, (c) => {
    c.box(19, 0.45, 14, { y: -0.25, mat: 'paving', ...o });
    for (const x of [-4.5, 0, 4.5]) for (const z of [3.6, 6]) c.box(0.4, 3.2, 0.4, { x, y: 0.2, z, mat: 'stone', ...o });
    c.box(10.2, 0.3, 3.2, { y: 3.4, z: 4.8, mat: 'stone', ...o });
  });
}
/** 从园墙外望得见的西洋楼最西一院的红墙（院里的房子在西洋楼景区里，这里没有搭）；segs = [[x0, z0, x1, z1], …] */
export function xylOuterWall(pieces, segs, { group, region, seed = 9980, phase = [0.3, 0.62] }) {
  pieces.phase(group, ...phase);
  const b = new Builder(pieces, { mat: 'redwall', group, fate: 'rise', region, seed });
  for (const [ax, az, bx, bz] of segs) {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 22));
    for (let i = 0; i < n; i++) {
      const at = (t) => [ax + (bx - ax) * t, az + (bz - az) * t];
      const p = at(i / n);
      const q = at((i + 1) / n);
      b.at({ y: Math.min(pieces.groundY(...p), pieces.groundY(...q)) - 0.05 }, (c) => yardWall(c, pieces, ...p, ...q, { h: 3.1, mat: 'redwall', t: 0.6, group }));
    }
  }
}
export const eastWallPart = (name, z0, z1, opts) => ({
  name,
  build(pieces) {
    eastWall(pieces, z0, z1, opts);
    sluiceToday(pieces, { group: `${opts.group}-now`, region: opts.region });
  },
});

// ---------------------------------------------------------------- 北墙过东北角再往东的一段
/** 北墙最东头的 x；从那里折回来，接到西洋楼最西一院的东北角 */
export const NORTH_X1 = -331;
const JOIN = [-328, -115.5];
/** 这段折墙两边几米（种树让开） */
export const nearNorthEnd = (x, z, r = 4) => x > NORTH_X1 - r && x < JOIN[0] + r && z > northZ(NORTH_X1) - r && z < JOIN[1] + r;

// ---------------------------------------------------------------- 一整圈
/**
 * 三园的园墙是连着的一整圈。各景区自己细搭了的几段（own：extent.js 里 WALLS 的名字；n = [x0, x1] 是自己那段北墙）不重复，其余的都由这里补上：
 * 走线见 extent.js，盛时青砖，和北墙一样。今天只有复建的北墙还在。
 */
export const parkWallPart = (zone, own = [], n = null) => ({
  name: 'parkwall',
  build(pieces) {
    const group = `${zone}pw`;
    const region = `${zone}Pw`;
    pieces.phase(group, 0.2, 0.55);
    const b = new Builder(pieces, { mat: 'brick', group, fate: 'rise', region, seed: 9990 });
    for (const [k, pts] of Object.entries(WALLS)) {
      if (k === 'n' || own.includes(k)) continue;
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1];
        const [bx, bz] = pts[i];
        const m = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 22));
        for (let j = 0; j < m; j++) {
          const at = (t) => [ax + (bx - ax) * t, az + (bz - az) * t];
          const [p, c, q] = [at(j / m), at((j + 0.5) / m), at((j + 1) / m)];
          b.at({ y: Math.min(...[p, c, q].map((v) => pieces.groundY(...v))) - 0.15 }, (s) => yardWall(s, pieces, ...p, ...q, { ...PARK_WALL, group }));
        }
      }
    }
    // 绮春园南头的河从墙底下流出去：两头石垛，水里一排木栅（样子推定）
    const [gx0, gx1, gz] = WATER_GATE;
    const o = { group, plain: true };
    for (const x of [gx0, gx1]) b.box(2, 6.4, 2, { x, y: -2.2, z: gz, mat: 'stone', ...o });
    for (let x = gx0 + 1.6; x < gx1 - 1; x += 1.3) b.box(0.22, 4.2, 0.22, { x, y: -2.4, z: gz, mat: 'wood', ...o });
    for (const y of [0.35, 1.4]) b.box(gx1 - gx0 - 2, 0.16, 0.12, { x: (gx0 + gx1) / 2, y, z: gz, mat: 'wood', ...o });
    // 别的景区里的那几段北墙
    const w = { group: `${zone}pn`, region };
    const N0 = WALLS.n[0][0] - 0.4;
    if (!n) northWall(pieces, N0, NORTH_X1, w);
    else {
      if (n[0] > N0 + 1) northWall(pieces, N0, n[0], w);
      if (n[1] < NORTH_X1 - 1) northWall(pieces, n[1], NORTH_X1, w);
    }
  },
});
export function northEnd(pieces, { group, region, seed = 9970, phase = [0.2, 0.55] }) {
  pieces.phase(group, ...phase);
  const b = new Builder(pieces, { mat: 'brick', group, fate: 'rise', region, seed });
  const z0 = northZ(NORTH_X1);
  const y = Math.min(pieces.groundY(NORTH_X1, z0), pieces.groundY(...JOIN)) - 0.1;
  b.at({ y }, (q) => yardWall(q, pieces, NORTH_X1, z0, ...JOIN, { ...PARK_WALL, group, fate: 'rise' }));
  return b;
}
