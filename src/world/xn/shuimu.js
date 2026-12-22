import { Builder } from '../pieces.js';
import { flatBridge } from '../jz/compound.js';
import { modernShed } from '../jz/today.js';
import { N, grid, XN_THEN, XN_NOW } from './layout.js';
import { yard, quad } from '../xb/kit.js';

/**
 * 水木明瑟（《四十景图》第二十二景）：把水引进屋里推动风扇的一座小殿（雍正时叫"耕织轩"一带，风扇房见于雍正五年的记载 —— 后一条只见于转述）。
 * 【文】《日下旧闻考》卷八十一：「映水蘭香東北為水木明瑟」，「水木明瑟之北稍西為文源閣」；乾隆词序：
 *   「用泰西水法引入室中，以轉風扇，泠泠瑟瑟，非絲非竹，天籟遙聞」。
 *   一说（博客转述的志书式文字，出处不明）：殿三间，跨在溪上，溪水由北往南从东次间底下流过，风扇装在这一间；宝座在西次间。
 * 【遗址】这一带今天是树林和一座现代房子（影像上约 24 × 13 米），看不出基址。南面那条东西向的溪还在。
 * 【图】《四十景图》（从南往北看）：南头水边一座立在高石台上的水榭，一道笔直的红柱长廊往北接到一座小殿；廊东一道石砌的水渠，
 *   上面两座红栏板桥；后面一座两层的楼和两三座小房；再往北是稻田。
 * 【推定】整组的位置：照"文源阁在它北稍西""映水兰香在它西南"两句，放在文源阁正南偏东、溪的北岸；水渠是我照画加的一道（开放地图上没有）。
 *   各座的大小、朝向也是照画配的。屋里的风扇看不见，没有做。
 */
const S = { x: -1395, z: 392 };
const at = (u, v) => grid(S.x, S.z, u, v);
N.boxes.xnsm = { x0: -1445, x1: -1340, z0: 335, z1: 432 };
XN_THEN.push(quad(at, -34, -40, 18, 28));
XN_NOW.push([-1394, 394, -1366, 412]);

export const shuimu = {
  name: 'shuimu',
  pave({ R, S }) {
    S.blur(3); // 《四十景图》上院子画成素土（见 ../ground.js 的 gYard），只有甬路是砖
    R.blur(0.5);
    R.poly(quad(at, -8, -7, 8, 7));
    S.poly(quad(at, -26, -34, 12, -18));
    R.blur(0);
  },
  build(pieces) {
    const b = yard(pieces, {
      name: 'xnsm', seed: 8301, origin: [S.x, S.z], region: 'xnSm', tilt: N.tilt, phase: [0.26, 0.62],
      houses: [
        // 水木明瑟：三间，东次间跨在水渠上
        [{ bays: [3.6, 3.6, 3.6], deep: [1.3, 4.6, 1.3], colH: 3.3, roof: 'xieshan', porch: 'sn', doors: [1], backDoors: [1], over: 1.1, plinth: 0.7 }, 0, 0, 's', 1],
        [{ bays: [3.2, 3.6, 3.2], deep: [1.2, 4.6, 1.2], colH: 3.3 }, -14, -27, 's', 1, { two: true }], // 后面的楼
        ['B', 4, -28, 's', 0],
        ['B', -27, -6, 'e', 0],
        ['B', -12, -9, 's', 0], // 长廊北头的小殿
        // 南头水边的水榭：立在高石台上
        [{ bays: [3.4, 3.8, 3.4], deep: [4.2], colH: 3.2, roof: 'xieshan', open: true, sideWalls: false, doors: [0, 1, 2], backDoors: [0, 1, 2], over: 1.1, plinth: 1.5 }, -12, 22, 's', 0],
      ],
      lang: [[-12, -5, -12, 18]],
    });
    // 水渠上的两座红栏板桥
    for (const [x, z] of [[-1389, 375], [-1392, 408]]) flatBridge(b, x, z, { ry: N.tilt, len: 6.5, w: 2, kind: 'wood', group: 'xnsm', region: 'xnSm' });

    // ---- 今天：溪北岸的一座现代房子（影像上量的）----
    pieces.phase('xnsm-now', 0.02, 0.2);
    const bn = new Builder(pieces, { mat: 'plaster', group: 'xnsm-now', fate: 'rubble', region: 'xnSm', seed: 8302 });
    bn.at({ x: -1380, z: 403, ry: N.tilt }, (c) => modernShed(c, [-11.5, -6, 11.5, 6, 3.4], 'xnsm-now'));
  },
};
