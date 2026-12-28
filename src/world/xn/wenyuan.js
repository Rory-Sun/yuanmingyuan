import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { crag, rockSet, taihuStone } from '../jz/jiuzhou.js';
import { polyPavilion } from '../jz/compound.js';
import { N, grid, XN_THEN, XN_NOW } from './layout.js';
import { yard, ringWall, quad } from '../xb/kit.js';

/**
 * 文源阁：藏《四库全书》的"北四阁"之一，仿宁波天一阁。乾隆三十九年（1774 年）就雍正年间的四达亭改建，次年建成；
 *   文源阁这一部《四库全书》乾隆四十八年（1783 年）冬抄成，次年春入藏。1860 年连书一起烧毁。
 * 【文】《日下旧闻考》卷八十一：「水木明瑟之北稍西為文源閣，上下各六楹，閣西為栁浪聞鶯」；按语：「文源閣乾隆三十九年建……
 *   閣前石為玲峯，刋御製文源閣詩；閣東亭内石碣刋御製文源閣記」。
 * 【尺寸】《圆明园研究》63 期（天津大学杨菁等，2022 年）引光绪朝《圆明园慎修思永及文源阁丈尺册》：明间一丈六尺、次间四间各一丈二尺五寸、
 *   西梢间（楼梯间）五尺 —— 通面阔七丈一尺（22.7 米）；中进深二丈四尺、前后廊各一丈一尺（通进深 14.7 米；另有报道说通进深三丈八尺五寸，两说不一）。
 *   碑亭台基一丈四尺见方。黑琉璃瓦绿剪边（2024 年发掘出土了黑琉璃瓦和绿琉璃瓦当），水磨丝缝的灰砖墙，深绿色的柱子。
 *   院子南北 82.6 米、东西 51 米，虎皮石墙（2024 年发掘的报道）。玲峰"高逾六米"只见于今人的文章，没有清代的尺寸。
 * 【遗址】冬季卫星影像（Esri，2026 年 12 月量）：一圈围起来的基址，东西约 56 米；里面几道东西向的墙基线。阁的中心取在北面那两道线当中（±3 米）。
 *   2024 年 8–11 月发掘：宫门、碑亭、月台、趣亭、北院门的基址，玲峰的石座（在池子正中），一大一小两个池子都找到了；
 *   布局和乾隆四十四年、光绪二十四年的样式雷图"基本相符"。玲峰的残块今天堆在原地（民国年间被炸成几段 —— 各家都这么说，但都没有给出处；
 *   "1924 年"只见于一篇报纸文章）。《文源阁记》碑今在国家图书馆古籍馆（文津街）。
 *   院里的地：2024 年发掘见到"不规则石块嵌进土里"的石板路（部分夹卵石、小筒瓦），宫门前的御路是方砖（新京报 2024-12-06、北京日报 2024-12-06）；
 *   路从宫门进来分成"人"字，南边通假山、月台、趣亭，北边通碑亭、书楼、后门（凤凰网转报道）—— 所以院子是土地，不是砖墁的。
 * 【推定】石板路的确切走向和宽窄、石块大小。
 * 【推定】池南的叠石连成一座，趣亭和月台都坐在石头上 —— 照通常说的"文渊、文津、文源诸阁同一套规制"和承德文津阁前的假山配的，
 *   发掘只说找到了亭、台的基址，没有说叠石原来多高。
 * 【推定】屋顶：硬山还是歇山，各家说法不一（《圆明园研究》那篇倾向硬山；也有人说歇山），这里做硬山。阁的柱高、层高；
 *   大池的大小和形状（"近似方形"，没有发表尺寸 —— 这里是 22 × 20 米）；池南叠石、趣亭、月台的位置大小；碑亭做成黄瓦攒尖的方亭
 *   （一说盔顶）；阁后的小叠石；东北角的小池没有做。南面那条溪是我照文字加的（见 layout.js）。
 */
/** 一块不规则的石板：五到七边，边长不一，上沿磨圆了一点；直径约 1，厚 1，顶面在 y = 0 */
function flagstone(seed) {
  const n = 5 + (seed % 3);
  const h = (k) => { const s = Math.sin(seed * 12.99 + k * 78.23) * 43758.5; return s - Math.floor(s); };
  const pts = Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.6 * (h(i) - 0.5)) / n) * Math.PI * 2;
    const r = 0.42 + 0.14 * h(i + 20);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const pos = [];
  const tri = (...p) => p.forEach((q) => pos.push(...q));
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    const pi = [p[0] * 0.93, 0, p[1] * 0.93];
    const qi = [q[0] * 0.93, 0, q[1] * 0.93];
    const po = [p[0], -0.25, p[1]];
    const qo = [q[0], -0.25, q[1]];
    tri([0, 0.03, 0], qi, pi);
    tri(pi, qi, qo);
    tri(pi, qo, po);
    tri(po, qo, [q[0], -1, q[1]]);
    tri(po, [q[0], -1, q[1]], [p[0], -1, p[1]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
const W = N.wy;
const at = (u, v) => grid(W.x, W.z, u, v);
N.boxes.xnwy = { x0: -1446, x1: -1350, z0: 214, z1: 334 };
// 院子（格子坐标）：东西 51 米、南北 82.6 米；北墙照影像在阁北 24 米
const COURT = [-25.5, -24, 25.5, 58.6];
XN_THEN.push(quad(at, -29, -28, 29, 64));
XN_NOW.push(quad(at, -28, -27, 28, 62));
// 阁前的大池
const POND = [-11, 14, 11, 34];
N.waters.push({ poly: quad(at, POND[0] - 0.55, POND[1] - 0.55, POND[2] + 0.55, POND[3] + 0.55) }); // 水面伸到石岸底下，四角才填得满

const CHI = 0.32;
// 阁：六间（由西往东：楼梯间五尺、次间两间、明间、次间两间），前后廊
const GE = { bays: [5, 12.5, 12.5, 16, 12.5, 12.5].map((c) => c * CHI), deep: [11, 24, 11].map((c) => c * CHI), colH: 4.0 };
// 今天露着的几道墙基（影像上量的）：比照丈尺册做的书楼长出一截，对应哪一道墙不清楚，所以只在今天，复原时沉下去
const LINES = [[-19, -8, 19, -7], [-19, 5, 19, 6], [-13, 12.5, 13, 13.5], [17, 2, 19, 12]];
const FOUND = [
  // 2024 年发掘露出来的几座基址：碑亭、宫门、趣亭、月台（位置照模型里的摆法）
  [16.5, -1.5, 21.5, 3.5], [-6, 56, 6, 61], [-17, 42, -13, 46], [12.2, 41.2, 17.8, 46.8]];

export const wenyuan = {
  name: 'wenyuan',
  pave({ R, S }) {
    S.blur(3);
    S.poly(quad(at, COURT[0] + 0.5, COURT[1] + 0.5, COURT[2] - 0.5, COURT[3] - 0.5)); // 院子是素土，石板路是一块块真的石头（见 build）
    R.blur(0.8);
    R.poly(quad(at, -2.2, 60.5, 2.2, 71)); // 宫门前的御路：方砖
    R.blur(0);
  },
  build(pieces) {
    yard(pieces, {
      name: 'xnwy', seed: 8601, origin: [W.x, W.z], region: 'xnWy', tilt: N.tilt, phase: [0.22, 0.6],
      tiles: { roofMat: 'tileBlackGJ', ridgeMat: 'glazeGreen' },
      houses: [
        // 文源阁
        [GE, 0.8, 0, 's', 1, { two: true, top: 'yingshan', plinth: 0.9, mats: { wood: 'paintGreen', whitewash: 'brick', redwall: 'brick', lattice: 'latticeBare' } }],
        // 池南的宫门：三间
        [{ bays: [3.4, 3.8, 3.4], deep: [2.4, 2.4], colH: 3.5, roof: 'yingshan', doors: [1], backDoors: [1], open: true }, 0, 58.6, 's', 0],
      ],
      walls: ringWall(...COURT, [['s', 0, 11.6], ['n', 0, 1.8]]),
      wall: { h: 2.8, mat: 'rubbleWall' },
      found: FOUND,
      extra(c) {
        const g = { group: 'xnwy', plain: true };
        const stones = [0, 1, 2].map((k) => pieces.geo(`jz-taihu-${k}`, () => taihuStone(5 + k * 13)));
        const rr = c.rng;
        // 阁前的月台：一对铜鼎、一对铜鹿（这里只做了鼎）
        c.box(26, 0.5, 5, { x: 0.8, z: 9.6, mat: 'stone', ...g });
        for (const s of [-1, 1]) {
          c.box(0.9, 0.5, 0.9, { x: 0.8 + s * 7, y: 0.5, z: 9.8, mat: 'marble', ...g });
          c.box(0.7, 0.9, 0.7, { x: 0.8 + s * 7, y: 1.0, z: 9.8, mat: 'bronze', ...g });
        }
        // 阁东的碑亭：台基一丈四尺见方，黄瓦；里面是御制《文源阁记》碑
        polyPavilion(c, pieces, 19, 1, { sides: 4, r: 2.6, colH: 3.6, group: 'xnwy', plinth: 0.6, roofMat: 'tileYellow' });
        c.box(1.4, 0.6, 0.8, { x: 19, y: 0.6, z: 1, mat: 'marble', ...g });
        c.box(1.1, 2.9, 0.4, { x: 19, y: 1.2, z: 1, mat: 'marble', ...g });
        // 大池的石岸
        const [u0, v0, u1, v1] = POND;
        const cu = (u0 + u1) / 2;
        const cv = (v0 + v1) / 2;
        for (const [x, z, w, d] of [[cu, v0 - 0.3, u1 - u0 + 1.2, 0.6], [cu, v1 + 0.3, u1 - u0 + 1.2, 0.6], [u0 - 0.3, cv, 0.6, v1 - v0], [u1 + 0.3, cv, 0.6, v1 - v0]]) {
          c.box(w, 2.5, d, { x, y: -2.2, z, mat: 'stone', ...g });
        }
        // 玲峰：池子正中，立在条石砌的座上，高六米多
        c.box(4.2, 2.4, 3.4, { x: cu, y: -2.2, z: cv, mat: 'stone', group: 'xnwy-base', fate: 'survive', plain: true });
        c.add(stones[1], { x: cu, y: 0.1, z: cv, sx: 3.4, sy: 6.4, sz: 2.6, ry: 0.4, mat: 'taihu', group: 'xnwy' });
        c.add(stones[2], { x: cu + 1.1, y: 0.1, z: cv + 0.3, sx: 2.0, sy: 3.6, sz: 1.8, ry: 2.1, mat: 'taihu', group: 'xnwy' });
        c.add(stones[0], { x: cu - 1.2, y: 0.1, z: cv - 0.3, sx: 1.8, sy: 2.8, sz: 1.6, ry: 4.0, mat: 'taihu', group: 'xnwy' });
        // 池南一道东西向的叠石：西头趣亭（方亭），东头月台
        // 主峰在趣亭东边，往东起伏着低下去，过了月台又起一峰
        const set = rockSet(pieces);
        for (const [u, w, h] of [[-23.2, 3.4, 3.2], [-9.2, 6.6, 6.6], [-3.8, 6.2, 5.0], [1.8, 6.2, 4.3], [7.4, 6.2, 5.6], [23.6, 3.2, 3.4]]) crag(c, set, u, 44 + rr.range(-0.6, 0.6), w, h, () => -0.1, { ry: rr.range(-0.3, 0.3), foot: 4, mat: 'taihu', group: 'xnwy' });
        // 贴着亭、台的台基再围一圈，台基不露出来（亭北、月台北面留着上去的石级）
        for (const [u, v, w, h] of [
          [-15.6, 46.4, 3.8, 3.1], [-13.2, 46.2, 3.4, 3.5], [-12.5, 44.2, 3.4, 3.7], [-17.3, 45.2, 2.8, 2.9], [-12.8, 42.2, 3.0, 3.2], [-17.4, 43, 2.6, 2.8],
          [12.8, 47.2, 3.8, 3.2], [15.2, 47.4, 3.6, 2.9], [17.4, 47.2, 3.4, 3.3], [11.6, 45.2, 3.6, 3.6], [11.7, 43, 3.2, 3.1], [18.5, 45.2, 2.8, 3.1], [18.4, 43, 2.6, 2.8],
        ]) crag(c, set, u, v, w, h, () => -0.1, { foot: 1, wings: 1, mat: 'taihu', group: 'xnwy' });
        polyPavilion(c, pieces, -15, 44, { sides: 4, r: 1.9, colH: 2.8, group: 'xnwy', plinth: 2.2, roofMat: 'tileBlackGJ' });
        c.box(5.6, 2.2, 5.6, { x: 15, z: 44, ...g, mat: 'stoneAshlar' });
        c.box(6, 0.2, 6, { x: 15, y: 2.2, z: 44, mat: 'stone', ...g });
        for (const [dx, dz, w, d] of [[-2.8, 0, 0.14, 5.6], [2.8, 0, 0.14, 5.6], [0, 2.8, 5.6, 0.14]]) {
          c.box(w, 0.5, d, { x: 15 + dx, y: 2.44, z: 44 + dz, mat: 'marble', ...g });
          c.box(w + 0.05, 0.13, d + 0.05, { x: 15 + dx, y: 3.1, z: 44 + dz, mat: 'marble', ...g });
        }
        for (const dx of [-2.8, -1.4, 0, 1.4, 2.8]) for (const dz of [-2.8, -1.4, 0, 1.4, 2.8]) if (Math.abs(dx) === 2.8 || dz === 2.8) c.box(0.2, 1.05, 0.2, { x: 15 + dx, y: 2.4, z: 44 + dz, mat: 'marble', ...g });
        for (let i = 0; i < 7; i++) c.box(1.8, 0.33 * (i + 1), 0.34, { x: 15, z: 44 - 2.98 - (6 - i) * 0.34, mat: 'stone', ...g });
        // 石板路：不规则的石块嵌在土里，进宫门分成"人"字，绕着池子往北到碑亭、书楼、北院门
        const flags = [0, 1, 2, 3, 4, 5].map((k) => pieces.geo(`xn-flag-${k}`, () => flagstone(k + 3)));
        for (const line of [
          [[0, 55.6], [0, 52.4], [-7, 50.4], [-15, 49.8], [-19.4, 47], [-19.8, 41], [-14.6, 34], [-14.4, 15], [-12.2, 12.6]],
          [[0, 52.4], [7, 50.4], [15, 50.2], [20.4, 47.6], [20.6, 41], [14.6, 34], [14.4, 15], [15, 9.5], [16.2, 3]],
          [[16.2, 3], [16, -9], [12.5, -19], [3, -21.5], [0, -23.4]],
        ]) {
          for (let i = 0; i < line.length - 1; i++) {
            const [ax, az] = line[i];
            const dx = line[i + 1][0] - ax;
            const dz = line[i + 1][1] - az;
            const len = Math.hypot(dx, dz);
            for (let d = 0.3; d < len; d += 0.6) {
              for (const s of [-0.56, 0, 0.56]) {
                if (rr.next() < 0.1) continue; // 缺了的几块
                const q = s + rr.range(-0.09, 0.09);
                const e = d + (s === 0 ? 0.3 : 0) + rr.range(-0.08, 0.08);
                c.add(flags[rr.int(0, 5)], { x: ax + (dx * e - dz * q) / len, y: 0.012 + rr.range(0, 0.014), z: az + (dz * e + dx * q) / len, sx: rr.range(0.5, 0.82), sy: 0.09, sz: rr.range(0.5, 0.82), ry: rr.range(0, 6.28), mat: 'taihu', ...g, noShadow: true });
              }
            }
          }
        }
        // 阁后的小叠石（挡着北院门）
        for (const [u, w, h] of [[-7.4, 4, 2], [-1.6, 5, 3.3], [4.8, 4.4, 2.4]]) crag(c, set, u, -15, w, h, () => -0.1, { ry: rr.range(-0.3, 0.3), foot: 4, mat: 'taihu', group: 'xnwy' });
      },
    });

    // ---- 今天：池子早已干了（盖一层土，复原时沉下去），玲峰的残块堆在石座旁；基址外一圈铁栏（做成一道矮墙）----
    pieces.phase('xnwy-now', 0.02, 0.2);
    const bn = new Builder(pieces, { mat: 'earth', group: 'xnwy-now', fate: 'rubble', region: 'xnWy', seed: 8602 });
    bn.at({ x: W.x, z: W.z, ry: N.tilt }, (c) => {
      const [u0, v0, u1, v1] = POND;
      for (const [a0, b0, a1, b1] of LINES) c.box(a1 - a0, 0.8, b1 - b0, { x: (a0 + a1) / 2, y: -0.48, z: (b0 + b1) / 2, mat: 'stone', plain: true });
      c.box(u1 - u0 + 2.2, 1.0, v1 - v0 + 2.2, { x: (u0 + u1) / 2, y: -1.2, z: (v0 + v1) / 2, mat: 'earth', plain: true, noShadow: true });
      const stones = [0, 1, 2].map((k) => pieces.geo(`jz-taihu-${k}`, () => taihuStone(5 + k * 13)));
      const rr = c.rng;
      for (let i = 0; i < 8; i++) c.add(stones[rr.int(0, 2)], { x: rr.range(-5, 5), y: -0.4, z: 24 + rr.range(-4, 4), sx: rr.range(0.9, 1.9), sy: rr.range(0.5, 1.0), sz: rr.range(0.9, 1.9), ry: rr.range(0, 6.28), rz: rr.range(-0.5, 0.5), mat: 'taihu' });
      const [a0, b0, a1, b1] = COURT;
      for (const [x, z, w, d] of [[0, b0 - 2, a1 - a0 + 4, 0.2], [0, b1 + 2, a1 - a0 + 4, 0.2], [a0 - 2, (b0 + b1) / 2, 0.2, b1 - b0 + 4], [a1 + 2, (b0 + b1) / 2, 0.2, b1 - b0 + 4]]) c.box(w, 1.6, d, { x, z, mat: 'brick', plain: true, noShadow: true });
    });
  },
};
