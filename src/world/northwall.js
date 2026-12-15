import { Builder } from './pieces.js';
import { yardWall } from './jz/hall.js';

/**
 * 圆明园的北墙（"北大墙"）：西起紫碧山房的西北角，东到福海北面。西部、北部、舍卫城一带、福海四个景区各搭自己地面上的那一段。
 * 【后人的说法】（mhymy 对样式雷图的图说）「本园北侧外墙原为大城砖砌筑，称为北大墙，民国时期夷为平地，1995 年在原址复建为虎皮石墙」。
 * 【遗址】墙线：开放地图上公园的北界是一条直线，从 (-2128, 21) 到 (-1183, -79)，往东一直顺到 (-335, -163)；
 *   Esri 影像（2026 年 12 月量）上墙和墙北面的影子在 x -1700 处 z≈-26、大北门处 z≈-72，都落在这条线上下五米以内 ——
 *   墙就照这条线，往园里让 3 米。高 3.4 米、厚 0.7 米（和先前大北门两侧那段一样，没有查到尺寸）。
 * 【推定】盛时整道墙都是青砖；今天整道都做成复建的虎皮石墙（图说只说"在原址复建"，没说复建了多长）。
 *
 * 东墙（圆明园和长春园之间那道墙）和东北角（2026 年 12 月补）：
 * 【文】没有找到。两园之间这道墙在哪、什么样、明春门开在哪，文献、网上都没查到（明春门仍然没做）。
 * 【遗址】今天福海东面有一条南北向的直路：北头贴着北墙从 (-442, -160) 起（路宽十几米，墙放在路的西沿），
 *   往南经过黄花阵、谐奇趣西面（x≈-418, z 45；x≈-406, z 160），福海东岸以东是一溜双线的小路（x≈-383, z 410），
 *   一直到绮春园北面那条东西路（x≈-350, z 806）。几处读数都落在一条直线上下五米以内：往南每走一米往东偏 0.087 米，
 *   和长春园格网偏的角度（约 4.5°～5°）一样 —— 照长春园的格网走的，当是两园分界的旧线。墙就照这条线。
 *   这条线从西洋楼最西头一院（谐奇趣、黄花阵）西墙外三到十几米擦过。
 * 【推定】盛时青砖、高 3.4 米、厚 0.7 米，照北墙；今天没有（影像上只是一条路，没见到墙）。
 *   福海景区搭东北角到福海南头（z≈780）；长春园景区里同一道墙就是它的西墙（z 104…822）；
 *   西洋楼景区里搭从谐奇趣、黄花阵那一院望得见的两段：东墙东北角到 z 260，北墙 x -1040 到东北角（enclosure.js）。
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

/** 搭 z0…z1 这一段东墙：二十来米一段，每段落在两头、当中地面最低处；盛时有，今天没有 */
export function eastWall(pieces, z0, z1, { group, region, seed = 9950, phase = [0.2, 0.55] }) {
  pieces.phase(group, ...phase);
  const b = new Builder(pieces, { mat: 'brick', group, region, seed });
  const n = Math.max(1, Math.round((z1 - z0) / 22));
  for (let i = 0; i < n; i++) {
    const za = z0 + ((z1 - z0) * i) / n;
    const zb = z0 + ((z1 - z0) * (i + 1)) / n;
    const y = Math.min(pieces.groundY(eastX(za), za), pieces.groundY(eastX(zb), zb), pieces.groundY(eastX((za + zb) / 2), (za + zb) / 2)) - 0.1;
    b.at({ y }, (q) => yardWall(q, pieces, eastX(za), za, eastX(zb), zb, { ...PARK_WALL, group, fate: 'rise' }));
  }
  return b;
}
export const eastWallPart = (name, z0, z1, opts) => ({ name, build: (pieces) => eastWall(pieces, z0, z1, opts) });
