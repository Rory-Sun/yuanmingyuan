import { Builder } from './pieces.js';
import { yardWall } from './jz/hall.js';

/**
 * 圆明园的北墙（"北大墙"）：西起紫碧山房的西北角，东到福海北面。西部、北部、舍卫城一带、福海四个景区各搭自己地面上的那一段。
 * 【后人的说法】（mhymy 对样式雷图的图说）「本园北侧外墙原为大城砖砌筑，称为北大墙，民国时期夷为平地，1995 年在原址复建为虎皮石墙」。
 * 【遗址】墙线：开放地图上公园的北界是一条直线，从 (-2128, 21) 到 (-1183, -79)，往东一直顺到 (-335, -163)；
 *   Esri 影像（2026 年 12 月量）上墙和墙北面的影子在 x -1700 处 z≈-26、大北门处 z≈-72，都落在这条线上下五米以内 ——
 *   墙就照这条线，往园里让 3 米。高 3.4 米、厚 0.7 米（和先前大北门两侧那段一样，没有查到尺寸）。
 * 【推定】盛时整道墙都是青砖；今天整道都做成复建的虎皮石墙（图说只说"在原址复建"，没说复建了多长）。
 *   东头只做到福海景区地面的东边（x≈-425）；东北角和东墙没有做。
 */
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
        yardWall(q, pieces, xa, northZ(xa), xb, northZ(xb), { h: 3.4, mat: 'brick', group, t: 0.7, fate: 'rise' });
        yardWall(q, pieces, xa, northZ(xa), xb, northZ(xb), { h: 3.4, mat: 'rubbleWall', group: `${group}-now`, t: 0.7, fate: 'rubble' });
      });
    }
  }
  return b;
}

/** 景区搭建列表里用的一项：只搭这一段北墙 */
export const northWallPart = (name, x0, x1, opts) => ({ name, build: (pieces) => northWall(pieces, x0, x1, opts) });
