import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { modernShed } from '../jz/today.js';
import { X, grid } from './layout.js';
import { XB_THEN, XB_NOW } from './yards.js';
import { yard, ringWall, quad } from './kit.js';

/**
 * 山高水长（《四十景图》第十五景，雍正时叫"引见楼"，乾隆三年改今名）：一座朝西的两层长楼，楼前几顷平地 ——
 * 正月里在这里设武帐宴请外藩、放烟火（正月十三到十九），平时侍卫在这里较射，也是八旗操演的地方。
 * 【文】《日下旧闻考》卷八十一：「萬方安和西南為山高水長樓，西向九楹，後擁連岡，前帶河流，中央地勢平衍，凡數頃」；
 *   乾隆九年诗序「構重樓數楹……為外藩朝正錫宴、陳魚龍角觝之所，平時宿衞士於此較射」。
 *   昭梿《啸亭续录》另说「楼凡五楹，不加丹垩」（五间、不上油彩）—— 间数这里照宫里的册子做九间；"不加丹垩"是唯一讲到油饰的话。
 *   楼西北有一道挡枪子的土墙（"五尺墙"，乾隆十二年前后筑）；楼前有一条斜着的马道（样式雷图）；
 *   乾隆十七年的《训守冠服骑射碑》立在楼左（碑阴刻乾隆四十三年上谕），今在国家图书馆分馆。场地南北 460 米、东西 280 米（公园方面的数字）。
 * 【遗址】卫星影像（2026 年 12 月量）：这一带今天是草坪和几块成片的松柏；西面的河在这里放宽成一个长池（x -1935…-1890，z 920…1200）；
 *   草坪东边压着两座现代房子（约在 -1757, 965 和 -1745, 1022）。楼的台基在地面上看不出来；没有找到楼的任何尺寸。
 * 【图】《四十景图》（从东南偏南看）：两层的楼，灰瓦卷棚歇山，长轴南北向，敞的一面朝西边的空场，楼前地上一片灰砖的月台；
 *   楼南头一道墙往西南去，沿墙四座小房；楼后（东）一个院子，几座矮房；颜色素淡，没有红墙。
 * 【推定】楼放在空场东沿（原点 -1735, 985）；开间、柱高、楼后值房院落、土墙的位置和长短、现代房子的大小 —— 都是示意。
 *   楼照昭梿的话做成不上油彩的素木色（颜色是我定的）；左首一间前立一块横碣（《日下旧闻考》按语："左楹横碣上恭刊乾隆十七年上谕"），大小是示意。楼前一条斜着的马道（土道）走向和长短是示意。
 */
export const SG = { x: -1735, z: 985 };
const at = (u, v) => grid(SG.x, SG.z, u, v);
X.boxes.xbsg = { x0: -1942, x1: -1652, z0: 905, z1: 1100 };
XB_THEN.push([-1885, 915, -1745, 1085], quad(at, -8, -26, 48, 28), quad(at, -48, 24, 4, 58));
XB_NOW.push([-1880, 940, -1765, 1065]);

// "不加丹垩"：楼的柱子、枋子、栏杆、门窗都不上油彩
const BARE = { wood: 'woodBare', lattice: 'latticeBare', caihua: 'woodBare', caihuaSu: 'woodBare' };
const MODERN = [[-1768, 959, -1746, 971, 3.4], [-1757, 1017, -1733, 1027, 3.4]];
// 今天的平房脚下不长树（否则树从屋顶穿出来）
for (const m of MODERN) XB_NOW.push([m[0] - 2.5, m[1] - 2.5, m[2] + 2.5, m[3] + 2.5]);

export const shangao = {
  name: 'shangao',
  pave({ R }) {
    R.blur(1.5);
    R.poly(quad(at, -9, -24, 7, 24)); // 楼前月台一带
    R.poly(quad(at, 8, -24, 44, 24)); // 楼后值房
    R.blur(0);
  },
  build(pieces) {
    yard(pieces, {
      name: 'xbsg', seed: 7501, origin: [SG.x, SG.z], region: 'xbSg', phase: [0.24, 0.62],
      houses: [
        [{ bays: [3.6, 3.8, 3.8, 4.0, 4.2, 4.0, 3.8, 3.8, 3.6], deep: [1.5, 6.6, 1.5], colH: 3.8 }, 0, 0, 'w', 1, { two: true, mats: BARE }],
        // 楼后一个院子：南北配房各三间，东面一排值房
        ['B', 22, -15, 's', 0], ['B', 22, 15, 'n', 0], ['A', 38, 0, 'w', 0],
        // 楼南头往西南一线四座小房（画上）
        ['B', -4, 30, 'n', 0], ['B', -16, 37, 'n', 0], ['B', -28, 44, 'n', 0], ['B', -40, 51, 'n', 0],
      ],
      walls: [...ringWall(9, -23, 44, 23, [['w', 0, 3], ['e', 14, 3]]), [2, 34.5, -46, 56.5]],
      extra(c) {
        // "左楹横碣"：乾隆十七年《训守冠服骑射碑》，一块横着的石碣，立在楼的左首一间（楼朝西，左首是南头）。大小是示意
        c.at({ x: -7.4, z: 15.4, ry: Math.PI / 2 }, (q) => {
          q.box(2.9, 0.45, 0.8, { mat: 'stone', plain: true });
          q.box(2.4, 1.15, 0.3, { y: 0.45, mat: 'marble', plain: true });
          q.box(2.6, 0.22, 0.42, { y: 1.6, mat: 'stone', plain: true });
        });
      },
    });
    // 楼西北的土墙：五尺高（位置、长短是示意）
    const be = new Builder(pieces, { mat: 'earth', group: 'xbsg', fate: 'rise', region: 'xbSg', seed: 7503 });
    be.at({ x: SG.x - 58, z: SG.z - 62, ry: X.tilt + 0.5 }, (c) => c.box(26, 1.6, 1.4, { mat: 'earth', plain: true }));
    // 楼前的马道：一条斜着的土道，骑射用（样式雷《山高水长楼前马道图》只见于转引，没有看到图：走向、长短、宽窄是示意）
    const MADAO_EDGE = new THREE.Color(0.52, 0.72, 0.42);
    const MADAO_MID = new THREE.Color(0.8, 0.86, 0.7);
    const M0 = [-1754, 951];
    const M1 = [-1862, 1049];
    const ML = Math.hypot(M1[0] - M0[0], M1[1] - M0[1]);
    const mn = Math.round(ML / 2);
    for (let i = 0; i < mn; i++) {
      const t = (i + 0.5) / mn;
      const x = M0[0] + (M1[0] - M0[0]) * t;
      const z = M0[1] + (M1[1] - M0[1]) * t;
      // 两头收窄，两边再垫一道颜色介于土和草之间的宽边：一条等宽、硬边、齐头的棕色长条像掉在草地上的一块板
      const tk = Math.min(1, Math.min(i + 0.5, mn - i - 0.5) / 9);
      const taper = 0.15 + 0.85 * tk * tk * (3 - 2 * tk);
      be.at({ x, y: pieces.groundY(x, z), z, ry: -Math.atan2(M1[1] - M0[1], M1[0] - M0[0]) }, (c) => {
        c.box(ML / mn + 0.4, 0.09, 7.6 * taper, { y: -0.05, mat: 'earth', tint: MADAO_EDGE, plain: true, noShadow: true });
        c.box(ML / mn + 0.4, 0.09, 4.6 * taper, { y: -0.03, mat: 'earth', tint: MADAO_MID, plain: true, noShadow: true });
      });
    }
    pieces.phase('xbsg-now', 0.02, 0.18);
    const bn = new Builder(pieces, { mat: 'stone', group: 'xbsg-now', fate: 'rubble', region: 'xbSg', seed: 7502 });
    for (const m of MODERN) modernShed(bn, m, 'xbsg-now');
  },
};
