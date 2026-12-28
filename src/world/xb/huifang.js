import * as THREE from 'three';
import { crag, rockSet } from '../jz/jiuzhou.js';
import { yardWall } from '../jz/hall.js';
import { flatBridge } from '../jz/compound.js';
import { X, grid } from './layout.js';
import { XB_THEN, XB_NOW } from './yards.js';
import { yard, ringWall, quad } from './kit.js';

/**
 * 汇芳书院（《四十景图》第十八景）：园子西北部的一组书院，乾隆七年（1742 年）建成；乾隆在抒藻轩读书、看戏。
 * 【文】《日下旧闻考》卷八十一：「鴻慈永祜東垣外徑連岡三重，度橋而東，則彚芳書院也。内宇為抒藻軒，後為涵逺齋。齋前西垣内為翠照樓，
 *   東垣内為倬雲樓，又東為眉月軒。倬雲樓南稍東為隨安室，又東敞宇三楹為問津。逾溪橋數武有石坊，為斷橋殘雪」；
 *   乾隆九年诗序「東偏學月牙形搆小齋數椽，旁列虚亭。竒石負土爭出」。
 *   转述园志的文章（没有核对）：宫门五间卷棚悬山，每间 3.52 米；抒藻轩五间带三间后抱厦；涵远斋五间；
 *   眉月轩是一座月牙形的平台房九间，外侧临水，屋顶是露台；倬云楼是倒"丁"字形的楼；随安室三间。
 * 【遗址】卫星影像（2026 年 12 月量）：园北墙在北面，这一段 z≈-25…10（斜的，见 northwall.js）；z≈140 一线今天是一条路和一条河，没有墙；
 *   再往南是一片空地，东面、南面有河；地面上看不出台基。
 *   据公园方面说，断桥残雪一带还留着汇芳书院的太湖石。
 * 【图】《四十景图》（从西南看）：背后紧贴着一道虎皮石墙（先前当成了园墙；园墙其实还在北面二百米，这道是园里的墙）；一组灰瓦的殿和廊，当中一座两层的楼，一道很长的南北向直廊；
 *   东边月牙形的眉月轩是平顶，顶上一圈红栏杆，鼓的一面朝东边的水；北头一座方亭，东南角水边一座小亭。
 * 【推定】原点（-1790, 235）取在空地当中；各进的间距，翠照楼、倬云楼的开间，眉月轩的弯度和位置，问津和亭子的位置 —— 都是照画配的。
 *   院里和东南水边的几堆太湖石、断桥残雪的石桥和石坊：有这些东西是照文字，位置、样子是示意。
 *   背后那道虎皮石墙的长短、离书院多远也是推定。园北墙见 northwall.js。
 *   抒藻轩的后抱厦、倬云楼的"丁"字形没有做。
 */
export const HF = { x: -1790, z: 235 };
const at = (u, v) => grid(HF.x, HF.z, u, v);
X.boxes.xbhf = { x0: -1865, x1: -1700, z0: 140, z1: 336 };
XB_THEN.push(quad(at, -36, -35, 70, 62),[-1724, 286, -1709, 300]);
XB_NOW.push([-1850, 165, -1735, 300]);

// 眉月轩：一段圆弧，鼓的一面朝东
const ARC = Array.from({ length: 10 }, (_, i) => {
  const a = -0.36 * Math.PI + (i / 9) * 0.72 * Math.PI;
  return [43 + 20 * Math.cos(a), 26 + 20 * Math.sin(a)];
});

export const huifang = {
  name: 'huifang',
  pave({ R, S }) {
    S.blur(3); // 《四十景图》上院子画成素土（见 ../ground.js 的 gYard），只有甬路是砖
    R.blur(1.2);
    S.poly(quad(at, -24, -24, 24, 44));
    R.poly(quad(at, -1.4, 0, 1.4, 42));
    R.blur(0);
  },
  build(pieces) {
    const b = yard(pieces, {
      name: 'xbhf', seed: 7701, origin: [HF.x, HF.z], region: 'xbHf', phase: [0.25, 0.63],
      houses: [
        [{ bays: [3.52, 3.52, 3.52, 3.52, 3.52], deep: [1.28, 4.64], colH: 3.2, roof: 'xuanshan', porch: 'n', doors: [2], backDoors: [2], open: true }, 0, 44, 's', 3], // 宫门五间
        ['F', 0, 24, 's', 1], // 抒藻轩
        ['F', 0, -2, 's', 1], // 涵远斋
        [{ bays: [3.2, 3.6, 3.2], deep: [1.2, 4.8, 1.2], colH: 3.3 }, -19, 11, 'e', 1, { two: true }], // 翠照楼
        [{ bays: [3.4, 3.8, 3.4], deep: [1.3, 5.4, 1.3], colH: 3.4 }, 35, 2, 's', 1, { two: true }], // 倬云楼
        ['D', 40, 24, 's', 0], // 随安室
        [{ bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.2, roof: 'xieshan', porch: 'sn', doors: [0, 1, 2], backDoors: [0, 1, 2], open: true, sideWalls: false, over: 1.1 }, 58, 54, 's', 0], // 问津：敞宇三楹
        ['P', 55, 3, 's', 0], // 眉月轩北头的方亭
      ],
      walls: ringWall(-24, -24, 24, 44, [['s', 0, 19], ['e', 10, 68]]),
      // 当中一道南北向的长廊（兼作东墙）
      lang: [[24, -24, 24, 44], [24, 12, 30, 12]],
      pavs: [[64, 44, { sides: 4, r: 1.9, colH: 2.7, plinth: 0.4, stories: 2, upper: 0.45 }]], // 东南角水边的小亭
      extra(c) {
        // 叠石（太湖石）：院里抒藻轩前后各一堆，东南水边、去断桥的路口一堆（今天那一带还留着书院的太湖石）。位置、多少是示意
        const stones = rockSet(pieces);
        for (const [u, v, w, h] of [[-11, 13, 2.8, 2.3], [11, 12, 2.5, 1.9], [50, 42, 5, 3.4]]) crag(c, stones, u, v, w, h, () => -0.2, { mat: 'taihu', group: 'xbhf' });
        // 眉月轩：月牙形的平台房九间，平顶，顶上一圈红栏杆
        const o = { group: 'xbhf', plain: true };
        const SLAB = [0.66, 0.73, 0.6, 0.7].map((v) => new THREE.Color(v, v * 1.01, v * 1.02));
        for (let i = 0; i < ARC.length - 1; i++) {
          const [u0, v0] = ARC[i];
          const [u1, v1] = ARC[i + 1];
          const len = Math.hypot(u1 - u0, v1 - v0);
          c.at({ x: (u0 + u1) / 2, z: (v0 + v1) / 2, ry: -Math.atan2(v1 - v0, u1 - u0) }, (q) => {
            q.box(len + 0.5, 0.45, 5.4, { mat: 'stone', ...o });
            q.box(len + 0.3, 3.0, 0.3, { y: 0.45, z: 1.9, mat: 'whitewash', ...o }); // 朝里（西）一面是墙
            for (const x of [-len / 2, len / 2]) for (const z of [-2.2, 2.2]) q.box(0.24, 3.0, 0.24, { x, y: 0.45, z, mat: 'wood', ...o });
            q.box(len - 0.3, 1.0, 0.08, { y: 0.45, z: -2.2, mat: 'wood', ...o, noShadow: true }); // 临水一面的槛栏
            q.box(len + 0.6, 0.34, 5.6, { y: 3.45, mat: 'stone', ...o }); // 平顶：四边压一圈石沿，当中墁方砖
            q.box(len + 0.7, 0.16, 5.7, { y: 3.3, mat: 'brick', ...o, noShadow: true }); // 檐口底下一道砖线
            // 屋面墁灰方砖：半米一块，缝留得宽些，从楼上看得出一格格的
            const nz = 9;
            const dz = 4.9 / nz;
            q.box(len + 0.4, 0.04, 4.9, { y: 3.77, mat: 'brick', tint: new THREE.Color(0.55, 0.55, 0.55), ...o, noShadow: true });
            for (let j = 0; j < nz; j++) {
              const z = -2.45 + (j + 0.5) * dz;
              const l = len * (1 - z / 20) + 0.02; // 弧里短、弧外长
              const nx = Math.round(l / 0.56);
              for (let m = 0; m < nx; m++) q.box(l / nx - 0.05, 0.06, dz - 0.05, { x: ((m + 0.5) / nx - 0.5) * l, y: 3.775, z, mat: 'floorBrick', tint: SLAB[(i * 5 + j * 3 + m * 7) % 4], ...o, noShadow: true });
            }
            for (const z of [-2.7, 2.7]) {
              q.box(len + 0.5, 0.07, 0.07, { y: 4.75, z, mat: 'wood', ...o, noShadow: true });
              q.box(len + 0.5, 0.07, 0.07, { y: 4.35, z, mat: 'wood', ...o, noShadow: true });
              for (const x of [-len / 2, 0, len / 2]) q.box(0.1, 0.95, 0.1, { x, y: 3.85, z, mat: 'wood', ...o, noShadow: true });
            }
          });
        }
      },
    });
    // 断桥残雪：书院东南过溪的一座石桥，桥东头一座石坊（乾隆题"断桥残雪"，背面刻诗）。
    // 桥跨在哪一段溪上没有记载，这里放在问津东面溪水往西南拐的一段；桥和坊的样子、大小是示意
    const DQ = { x: -1726, z: 286, dx: 0.77, dz: 0.63 };
    flatBridge(b, DQ.x, DQ.z, { ry: -Math.atan2(DQ.dz, DQ.dx), len: 17, w: 3, kind: 'stone', group: 'xbhf', region: 'xbHf' });
    b.at({ x: DQ.x + DQ.dx * 11.5, z: DQ.z + DQ.dz * 11.5, ry: Math.atan2(DQ.dx, DQ.dz), region: 'xbHf' }, (q) => {
      const o = { group: 'xbhf', plain: true };
      for (const e of [-1, 1]) {
        q.box(0.46, 4.3, 0.46, { x: e * 1.9, mat: 'marble', ...o });
        q.box(0.9, 0.7, 1.5, { x: e * 1.9, mat: 'stone', ...o }); // 抱鼓石
        q.box(0.62, 0.3, 0.62, { x: e * 1.9, y: 4.3, mat: 'stone', ...o });
      }
      q.box(4.6, 0.42, 0.4, { y: 3.5, mat: 'marble', ...o });
      q.box(2.2, 0.8, 0.26, { y: 2.66, mat: 'marble', ...o }); // 匾
      q.box(4.2, 0.26, 0.36, { y: 2.38, mat: 'marble', ...o });
      q.box(5.2, 0.16, 0.7, { y: 3.92, mat: 'stone', ...o }); // 坊顶的石檐
    });
    // 背后一道虎皮石墙（画上紧贴在书院后头）：是园里的墙，不是园墙 —— 园北墙还在北面二百多米。
    // 只是盛期有；长短照书院一组的宽，离后院墙几米 —— 都是推定
    yardWall(b, pieces, ...at(-34, -32), ...at(68, -32), { group: 'xbhf', h: 3.2, mat: 'rubbleWall', t: 0.6 });
  },
};
