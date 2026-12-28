import * as THREE from 'three';
import { flatBridge } from '../jz/compound.js';
import { X, grid } from './layout.js';
import { XB_THEN, XB_NOW } from './yards.js';
import { yard, quad } from './kit.js';

/**
 * 日天琳宇（《四十景图》第十九景，雍正时就叫"佛楼"，乾隆九年改今名）和东边的瑞应宫：一座四面环河的岛上的一组佛楼，
 * 仿雍和宫后佛楼；中前楼上供关帝，西前楼上供玉皇，瑞应宫诸殿祀龙神。
 * 【文】《日下旧闻考》卷八十一：「其制有中前樓、中後樓，上下各七楹；有西前樓、西後樓，上下各七楹。前後樓間穿堂各三楹。
 *   中前樓南有天橋，與樓相屬。天橋東南重簷八方者為燈亭。西前樓南為東轉角樓，又西稍南為西轉角樓。
 *   中前樓之東垣内八方亭為楞嚴壇。又東別院為瑞應宫，前為仁應殿，中為和感殿，後為晏安殿。」
 *   瑞应宫后面的雷神殿是乾隆五十三年（1788 年）添的，1783 年还没有。
 * 【遗址】卫星影像（2026 年 12 月量，本组格子原点 -1805, 405，偏 4.5°）：岛 x -1885…-1750、z 350…455，四面的河都在；
 *   岛上露着一片台基的外廓 —— 北排两块（u -29…+4 和 +4…+32，v -22…-8），南排一片折线形的（u -40…+30，v -2…+16），
 *   东边一组（u +34…+56，v -23…+2；u +33…+46，v +4…+26，里面一座八角形的基座，中心 u+42、v+17，半径约 6 米；u +47…+57，v +3…+24）。
 *   西面一座桥在 (-1887, 423)。没有找到这一处的考古报告。
 * 【图】《四十景图》：西边前后两排两层的楼，红柱红栏、灰瓦；前楼有一道露天的梯道上二层，楼前地上一座重檐小亭；
 *   当中院子里两根很高的旗杆；东边红墙围着的一院，南面一座小门，三座灰瓦的殿一座接一座。
 * 【推定】文献和台基对起来：北排两块正好各放一座七间的后楼，南排放两座前楼，八角基座是楞严坛，东边一组是瑞应宫 —— 这是我的对法，
 *   没有发掘资料印证。各楼的开间、柱高，穿堂做成一段廊，天桥做成一道上二层的梯道，灯亭、旗杆、瑞应宫三殿和院墙的位置大小，都是照画配的。
 *   东转角楼照"西前樓南為東轉角樓"放在西前楼正南（那里量不出单独的台基，位置是照文字定的）。
 */
export const RT = X.rt;
const at = (u, v) => grid(RT.x, RT.z, u, v);
X.boxes.xbrt = { x0: -1893, x1: -1745, z0: 342, z1: 464 };
XB_THEN.push(quad(at, -44, -27, 60, 40));
XB_NOW.push(quad(at, -44, -27, 60, 30));

const LOU = (n, w) => ({ bays: Array.from({ length: n }, (_, i) => w + (i === (n - 1) / 2 ? 0.4 : 0)), deep: [1.3, 7.2, 1.3], colH: 3.5 });
const DIAN = { bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.2, roof: 'xieshan', porch: 'sn', doors: [1], backDoors: [1], over: 1.1 };

export const ritian = {
  name: 'ritian',
  pave({ R, S }) {
    S.blur(3); // 《四十景图》上院子画成素土（见 ../ground.js 的 gYard），只有甬路是砖
    R.blur(1.2);
    S.poly(quad(at, -42, -25, 58, 32));
    R.poly(quad(at, 50, -10, 53, 27)); // 瑞应宫的甬路
    R.blur(0);
  },
  build(pieces) {
    const pole = pieces.geo('rt-pole', () => new THREE.CylinderGeometry(0.7, 1, 1, 10).translate(0, 0.5, 0).deleteAttribute('uv'));
    const ball = pieces.geo('rt-ball', () => new THREE.SphereGeometry(1, 10, 8).deleteAttribute('uv'));
    const b = yard(pieces, {
      name: 'xbrt', seed: 7301, origin: [RT.x, RT.z], region: 'xbRt', phase: [0.26, 0.64], paint: 'xuan',
      houses: [
        // 佛楼：西后楼、中后楼、西前楼、中前楼，上下各七间
        [LOU(7, 3.9), -12.5, -15, 's', 2, { two: true }],
        [LOU(7, 3.7), 18, -15, 's', 2, { two: true }],
        [LOU(7, 3.9), -12.5, 7, 's', 2, { two: true }],
        [LOU(7, 3.7), 18, 7, 's', 2, { two: true }],
        // 西转角楼
        [{ bays: [2.8, 3.2, 2.8], deep: [1.1, 4.6, 1.1], colH: 3.3 }, -35, 9, 's', 1, { two: true }],
        // 东转角楼："西前樓南為東轉角樓"（在西前楼的正南；西转角楼在它"又西稍南"）
        [{ bays: [2.8, 3.2, 2.8], deep: [1.1, 4.6, 1.1], colH: 3.3 }, -12.5, 25, 's', 1, { two: true }],
        // 瑞应宫：晏安殿（后）、和感殿（中）、仁应殿（前），南面一座小门
        [DIAN, 50, -17, 's', 2], [DIAN, 50, -3, 's', 2], [DIAN, 51.5, 13, 's', 2],
        [{ bays: [3.4], deep: [2.4], colH: 3.0, roof: 'xuanshan', doors: [0], backDoors: [0], open: true, plinth: 0.3, zheng: true }, 51.5, 27, 's', 0], // 画上只有这座门起正脊，三座殿都是卷棚
      ],
      // 穿堂：前后楼之间
      lang: [[-12.5, -9.6, -12.5, 1.6], [18, -9.6, 18, 1.6]],
      pavs: [
        [42, 17, { sides: 8, r: 5.0, colH: 3.6, plinth: 0.8, walls: true }], // 楞严坛
        [31, 25, { sides: 8, r: 2.2, colH: 2.8, plinth: 0.5, stories: 2, upper: 0.45 }], // 灯亭
      ],
      // 瑞应宫的红墙：北半宽、南半窄（让开楞严坛）
      walls: [[36, -25, 57.5, -25], [57.5, -25, 57.5, 27], [36, -25, 36, 4], [36, 4, 47.6, 4], [47.6, 4, 47.6, 27], [47.6, 27, 49.4, 27], [53.6, 27, 57.5, 27]],
      wall: { mat: 'redwall', h: 3.2 },
      found: [[-29, -22, 4, -8], [4, -22, 32, -8], [34, -23, 56, 2], [-40, -2, 30, 16], [33, 4, 46, 26], [47, 3, 57, 24]],
      extra(c) {
        const o = { group: 'xbrt', plain: true };
        // 天桥：中前楼南面一道上二层的梯道，红栏
        c.at({ x: 18, z: 17.6, ry: Math.PI / 2 }, (q) => {
          const run = 8.4;
          const rise = 3.9;
          const ang = Math.atan2(rise, run);
          const len = Math.hypot(run, rise);
          q.box(len, 0.22, 2.4, { y: 0.45 + rise / 2, rz: -ang, mat: 'paving', ...o });
          for (const s of [-1, 1]) q.box(len, 0.08, 0.08, { y: 0.45 + rise / 2 + 1.0, z: s * 1.2, rz: -ang, mat: 'wood', ...o, noShadow: true });
          for (const t of [0.15, 0.5, 0.85]) for (const s of [-1, 1]) q.box(0.22, 0.45 + rise * (1 - t), 0.22, { x: (t - 0.5) * run, z: s * 1.0, mat: 'wood', ...o });
        });
        // 两根旗杆（瑞应宫的夹杆石据说还在）
        for (const u of [44.5, 58]) {
          // 圆杆、上细下粗，顶上一颗圆球，脚下两块夹杆石：和广育宫门前照画做的那对一样
          c.box(1.3, 0.3, 1.1, { x: u, z: 33, mat: 'stone', ...o });
          for (const e of [-1, 1]) c.box(0.3, 1.5, 0.62, { x: u + e * 0.3, z: 33, mat: 'stone', ...o });
          c.add(pole, { x: u, z: 33, sx: 0.14, sy: 15, sz: 0.14, mat: 'wood', ...o });
          c.add(ball, { x: u, y: 15.1, z: 33, s: 0.21, mat: 'wood', ...o });
        }
      },
    });
    // 西面的桥：今天还有一座（位置照影像，样子是示意）
    flatBridge(b, -1887, 423, { ry: 0, len: 27, w: 3.6, kind: 'stone', group: 'xbrt-base', region: 'xbRt', fate: 'survive' });
  },
};
