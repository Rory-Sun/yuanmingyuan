import { pailou } from '../fu/fanghu.js';
import { flatBridge } from '../jz/compound.js';
import { X, grid } from './layout.js';
import { XB_THEN, XB_NOW } from './yards.js';
import { yard, ringWall, quad } from './kit.js';

/**
 * 月地云居（《四十景图》第十六景，山门额"清净地"）：一座佛寺，里面设楞严坛、大悲坛。
 * 【文】《日下旧闻考》卷八十一：「山髙水長之北度橋，由山口入，梵刹一區，為月地雲居。殿五楹，前殿方式，四面各五楹，後樓上下各七楹。
 *   月地雲居之東為法源樓，又東為静室。西度橋折而北為劉猛將軍廟」；乾隆九年词序「琳宫一區，背山臨流，松色翠密，與紅橋相映」。
 *   中轴上的次序：山门 → 方形前殿（妙证无声）→ 正殿五间 → 后楼七间两层（莲花法藏）。
 * 【遗址】卫星影像（2026 年 12 月量）：月牙形的水池还在（x -1907…-1780，z 659…716）；池北是一片开阔的草地
 *   （x -1945…-1805，z 545…652），地面上看不出台基。一说门前牌楼四根柱子的夹杆石还在（没有核实）。
 * 【图】《四十景图》：四面红墙，灰瓦绿剪边；三个门洞的山门，门里左右钟鼓楼，重檐攒尖的方殿，五间正殿，殿后院里左右各一座重檐小亭，
 *   七间两层的后楼；东边一个跨院；西面满是松树，左前方溪上一座红桥。
 * 【推定】寺院放在月牙池北岸的草地上、面池（"背山临流"）—— 是照地形定的，不是量出来的；中轴原点（-1870, 605）。
 *   各进的间距、开间、方殿和钟鼓楼的大小、法源楼和静室的位置，都是照画上的比例配的。屋面照画做灰瓦、绿琉璃剪边和屋脊；方殿四面各装五间隔扇。
 *   刘猛将军庙在河西，没有做。
 */
export const YD = { x: -1870, z: 605 };
const at = (u, v) => grid(YD.x, YD.z, u, v);
X.boxes.xbyd = { x0: -2040, x1: -1772, z0: 548, z1: 724 };
// 刘猛将军庙（祀驱蝗的神）：只知道"由寺西过桥往北"、三间。放在西面那条河的西岸，位置、院墙、木桥都是示意
const LM = { x: -2012, z: 566 };
XB_THEN.push([LM.x - 13, LM.z - 12, LM.x + 13, LM.z + 16], [-1992, 592, -1966, 604]);
XB_THEN.push(quad(at, -36, -54, 80, 46), quad(at, -16, 44, 16, 64));
XB_NOW.push([-1945, 548, -1808, 652]);
// 背后的土山
X.hills.push({ x: at(4, -76)[0], z: at(4, -76)[1], rx: 50, rz: 13, h: 5 });

const TOWER = { bays: [2.4, 2.8, 2.4], deep: [1.0, 3.6, 1.0], colH: 3.0 };

export const yuedi = {
  name: 'yuedi',
  pave({ R }) {
    R.blur(1.2);
    R.poly(quad(at, -30, -50, 30, 42));
    R.poly(quad(at, -2, 42, 2, 54));
    R.blur(0);
  },
  build(pieces) {
    const bl = yard(pieces, {
      name: 'xbyd', seed: 7402, origin: [LM.x, LM.z], region: 'xbYdW', phase: [0.25, 0.63], paint: 'xuan',
      houses: [['B', 0, -2, 's', 1]],
      walls: ringWall(-8, -9, 8, 9, [['s', 0, 2.6]]),
      wall: { mat: 'redwall', h: 2.6 },
    });
    flatBridge(bl, -1980, 598, { ry: 0, len: 19, w: 2.6, kind: 'wood', group: 'xbyd', region: 'xbYdW' });
    yard(pieces, {
      name: 'xbyd', seed: 7401, origin: [YD.x, YD.z], region: 'xbYd', phase: [0.25, 0.63], paint: 'xuan',
      houses: [
        ['G', 0, 42, 's', 3], // 山门"清净地"
        [TOWER, -18, 31, 's', 1, { two: true }], [TOWER, 18, 31, 's', 1, { two: true }], // 钟楼、鼓楼
        ['F', 0, -14, 's', 2], // 正殿五间"月地云居"
        [{ bays: [3.6, 3.8, 3.8, 4.2, 3.8, 3.8, 3.6], deep: [1.3, 6.4, 1.3], colH: 3.5 }, 0, -39, 's', 2, { two: true }], // 后楼"莲花法藏"
        // 东边：法源楼、静室
        [{ bays: [3.4, 3.6, 3.8, 3.6, 3.4], deep: [1.3, 5.4, 1.3], colH: 3.4 }, 47, -20, 's', 1, { two: true }],
        ['B', 68, -16, 's', 0],
      ],
      pavs: [
        [0, 11, { sides: 4, r: 9.2, colH: 4.4, plinth: 0.9, stories: 2, upper: 0.42, walls: 'lattice', wallBays: 5 }], // 方形前殿：重檐攒尖
        [-19, -26, { sides: 4, r: 2.4, colH: 2.9, plinth: 0.5, stories: 2, upper: 0.45 }], [19, -26, { sides: 4, r: 2.4, colH: 2.9, plinth: 0.5, stories: 2, upper: 0.45 }],
      ],
      walls: [...ringWall(-30, -50, 30, 42, [['s', 0, 11], ['e', -22, 3]]), ...ringWall(34, -34, 60, -6, [['w', -22, 3]])],
      wall: { mat: 'redwall', h: 3.2 },
      tiles: { roofMat: 'tileGreyGJ', ridgeMat: 'glazeGreen', zheng: true }, // 灰瓦、绿琉璃剪边和屋脊，起正脊、两头有吻（照画）
      extra(c) {
        // 山门前的四柱牌楼（一说夹杆石还在）
        c.at({ z: 53 }, (q) => pailou(q, pieces, { mid: 4.2, side: 3.2, h: 6.2, group: 'xbyd', roofMat: 'tileGreyRoof', ridgeMat: 'tileGrey' }));
      },
    });
  },
};
