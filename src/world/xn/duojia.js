import { flatBridge } from '../jz/compound.js';
import { N, grid, XN_THEN } from './layout.js';
import { yard, ringWall, quad } from '../xb/kit.js';
import { paddies } from './paddy.js';

/**
 * 多稼如云（《四十景图》第二十四景）：濂溪乐处北面、隔着河对着稻田的一处小院。雍正时叫"芰荷香"。
 * 【文】《日下旧闻考》卷八十二：「濓溪樂處迤北對河外稻塍者為多稼如雲，正宇五楹，前宇為芰荷香，正宇東稍南有室為湛緑」；
 *   乾隆诗序：「坡有桃，沼有蓮……隔垣一方，鱗塍參差」。
 * 【遗址】今天是北墙里的一片树林，卫星影像上看不出基址（开放地图上的标点落在东面的苗圃里，不可靠）。
 * 【图】《四十景图》（从南往北看）：前面一大片荷塘，对岸一座白石拱桥、一座小方亭；岸后偏右一组灰瓦的小院（正房五间、前面一座、旁边厢房）。
 * 【推定】整组的位置（河北岸、濂溪乐处正北）、各座的大小、院墙、墙北的稻田、河上的石桥（画上是拱桥，这里做成平桥）都是照文字和画配的。
 */
const DJ = { x: -1588, z: 162 };
const at = (u, v) => grid(DJ.x, DJ.z, u, v);
N.boxes.xndj = { x0: -1665, x1: -1500, z0: 105, z1: 224 };
XN_THEN.push(quad(at, -22, -20, 30, 34));

export const duojia = {
  name: 'duojia',
  pave({ R, S }) {
    S.blur(3); // 《四十景图》上院子画成素土（见 ../ground.js 的 gYard），只有甬路是砖
    R.blur(1.2);
    S.poly(quad(at, -15, -15, 23, 19));
    R.blur(0);
  },
  build(pieces, ground) {
    const b = yard(pieces, {
      name: 'xndj', seed: 8201, origin: [DJ.x, DJ.z], region: 'xnDj', tilt: N.tilt, phase: [0.28, 0.64],
      houses: [
        ['F', 0, -5, 's', 1], // 多稼如云：正宇五间
        ['D', 0, 11, 's', 1], // 芰荷香：前宇
        ['B', 17, 3, 'w', 0], // 湛绿：正宇东稍南
        ['P', -26, 30, 's', 0], // 河岸上的小方亭
      ],
      walls: ringWall(-15, -15, 23, 19, [['s', 0, 3], ['n', 0, 2.4]]),
    });
    // 墙北的稻田（"隔垣一方，鱗塍參差"）
    paddies(pieces, ground, [DJ.x, DJ.z], [-48, -44, 52, -20], { nu: 7, nv: 2, group: 'xndj', region: 'xnDj', seed: 8202 });
    // 河上的石桥（通濂溪乐处北岸）
    flatBridge(b, -1606, 199, { ry: Math.PI / 2 + N.tilt, len: 18, w: 3, kind: 'stone', group: 'xndj', region: 'xnDj' });
  },
};
