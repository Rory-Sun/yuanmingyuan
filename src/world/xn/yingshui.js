import { Builder } from '../pieces.js';
import { taihuStone } from '../jz/jiuzhou.js';
import { N, grid, XN_THEN, XN_PINES } from './layout.js';
import { yard, quad } from '../xb/kit.js';
import { paddies } from './paddy.js';

/**
 * 映水兰香（《四十景图》第二十一景）：澹泊宁静西面松林底下的几座小屋，前面是稻田。雍正年间建（当时叫多稼轩一带）。
 * 【文】《日下旧闻考》卷八十一：「澹泊寧静度河橋而西為映水蘭香，西向五楹。東南為釣魚磯，北為印月池，池北為知耕織，又北稍東為濯鱗沼。
 *   映水蘭香西南為貴織山堂，祀蠶神」；乾隆诗序：「在澹泊寧静少西，屋旁松竹交隂……前有水田數棱」。
 * 【遗址】今天是树林，卫星影像上看不出基址。
 * 【图】《四十景图》：高大的松树底下一组松散的灰瓦白墙小屋；右（东）边是一块块稻田；远处有石峰和小红亭；左（西）边是高高的土山。
 * 【推定】整组的位置（澹泊宁静西面隔一条河）、各座的大小都是照文字和画配的；印月池、濯鳞沼两个小池没有做。
 */
const Y = { x: -1496, z: 494 };
const at = (u, v) => grid(Y.x, Y.z, u, v);
N.boxes.xnys = { x0: -1548, x1: -1456, z0: 440, z1: 592 };
XN_THEN.push(quad(at, -30, -40, 14, 36));
N.hills.push({ x: -1524, z: 486, rx: 10, rz: 26, h: 5 });
// 屋旁的松（"屋旁松竹交隂"）
for (const [u, v] of [[-12, -10], [-10, 12], [10, -14], [12, 10], [-4, -22], [2, 20], [-20, 2], [-16, -30], [10, -38]]) XN_PINES.push(at(u, v));

export const yingshui = {
  name: 'yingshui',
  build(pieces, ground) {
    yard(pieces, {
      name: 'xnys', seed: 8501, origin: [Y.x, Y.z], region: 'xnYs', tilt: N.tilt, phase: [0.28, 0.64],
      houses: [
        ['A', 0, 0, 'w', 1], // 映水兰香：西向五间
        ['B', 2, -30, 's', 0], // 知耕织（印月池北）
        ['B', -18, 26, 'e', 0], // 贵织山堂（西南，祀蚕神）
      ],
    });
    // 东面的稻田（"前有水田數棱"；画上稻田在东边）
    paddies(pieces, ground, [Y.x, Y.z], [16, -26, 38, 22], { nu: 2, nv: 4, group: 'xnys', region: 'xnYs', seed: 8502 });
    // 钓鱼矶：东南水边的几块石头
    const stones = [0, 1, 2].map((k) => pieces.geo(`jz-taihu-${k}`, () => taihuStone(5 + k * 13)));
    const b = new Builder(pieces, { mat: 'taihu', group: 'xnys', fate: 'rise', region: 'xnYs', seed: 8503 });
    const [rx, rz] = [-1481, 527];
    b.at({ x: rx, y: ground.groundY(rx, rz), z: rz }, (c) => {
      const rr = c.rng;
      for (let i = 0; i < 7; i++) c.add(stones[rr.int(0, 2)], { x: rr.range(-4, 4), y: -0.4, z: rr.range(-2, 2), sx: rr.range(1.2, 2.2), sy: rr.range(0.7, 1.3), sz: rr.range(1.2, 2.2), ry: rr.range(0, 6.28), mat: 'taihu' });
    });
  },
};
