import { Builder } from '../pieces.js';
import { F } from './layout.js';
import { buildCompound, houseRect, zigzagBridge, polyPavilion, twoStorey } from '../jz/compound.js';
import { hall } from '../jz/hall.js';
import { taihuStone } from '../jz/jiuzhou.js';

/**
 * 蓬岛瑶台：福海当中的三座岛。
 * 【文】《日下旧闻考》卷八十二：「福海中作大小三岛……門三楹，南向，正殿七楹。殿前東為暢襟樓，西為神洲三島；
 *   東偏為隨安室，西偏為日日平安報好音。東南度橋為東島，有亭為瀛海仙山；西北度橋為北島，正宇三楹」；南门额"镜中阁"。
 *   乾隆诗序："仿李思训画意，为仙山楼阁之状"；与岸不通桥，"往来祇藉舟相通"。
 *   北京旅游网（2024）："北面是两卷七间正殿，前出五间抱厦"，大岛"四周叠石成岸"，东小岛叠石和六角亭。
 * 【画】《四十景图》"蓬岛瑶台"：中岛一整座院子，南面临水一长排房子，正门偏西一道石阶下到水边；正殿在后。
 *   都是卷棚顶（没有正脊），琉璃瓦镶边：南面一排绿心黄边、当中的门黄心绿边，正殿绿心黄边、宽宽的黄脊，它前面的抱厦紫心绿边，东楼全绿；
 *   东头一座两层的楼；西边一座带红栏杆的露台，一道红栏曲桥通北岛；北岛上一座三间、一道白墙；东岛满是垂柳，山石上一座六角亭。
 * 【遗址】三座岛的轮廓、两道曲桥照卫星影像（见 layout.js）。今天中岛上是一片空的台地；东岛的六角亭、北岛的院子、两道曲桥是
 *   1985 年前后修的（百科一说），北岛那组是仿古建筑（2005 年管理处的说法）—— 这里让它们两个时代都在（"survive"）。
 * 【推定】每座房子的确切位置、开间、进深；南面一排房子每边五间；畅襟楼两层三间；画上被树和前面的房子挡住的几座用灰瓦。
 */
const X = -716; // 中岛院子的中线
export const PD = {
  // 中岛院子的范围（种树、铺地都看它）
  yard: [-742, 424, -690, 474],
  houses: [
    // [类型, x, z, 朝向, 棂心, 另给的参数, 名字]
    [{ bays: [3.0, 3.6, 3.0], deep: [2.4, 2.4], colH: 3.4, roof: 'xieshan', doors: [1], backDoors: [1], open: true }, X, 468.5, 's', 3, { roofMat: 'tileYellowGJ', ridgeMat: 'glazeGreen' }, '镜中阁'],
    // 门两边临水的一排：各五间，窗朝水
    ...[-1, 1].map((s) => [{ bays: [3.5, 3.5, 3.5, 3.5, 3.5], deep: [3.6], colH: 3.0, roof: 'xuanshan', doors: [], backDoors: [2] }, X + s * 15.4, 468.4, 's', 1, { roofMat: 'tileGreenJ', ridgeMat: 'glazeYellow', stairs: [{ side: 'n', at: 0, w: 2.4 }] }]),
    [{ bays: [3.2, 3.4, 3.6, 3.8, 3.6, 3.4, 3.2], deep: [1.4, 5.8, 1.4], colH: 4.0, roof: 'xieshan', porch: 'sn', doors: [2, 3, 4], backDoors: [3], over: 1.3 }, X, 429.5, 's', 2, { plinth: 0.9, roofMat: 'tileGreenJ', ridgeMat: 'glazeYellow', rows: 7 }, '蓬岛瑶台'],
    ['D', -733.5, 452, 'e', 1, {}, '神洲三岛'],
    ['B', -737, 437, 'e', 0, { roof: 'xuanshan' }, '日日平安报好音'],
    ['B', -695, 437, 'w', 0, { roof: 'xuanshan' }, '随安室'],
  ],
  walls: [],
  lang: [[-740, 466, -740, 459]],
};

export const penglai = {
  name: 'penglai',
  pave({ R }) {
    R.blur(1.5);
    const [x0, z0, x1, z1] = PD.yard;
    R.rect(x0 + 2, z0 + 2, x1 - 2, z1 - 2);
    R.rect(-786, 398, -762, 419); // 北岛的小院
    R.blur(0);
  },
  build(pieces) {
    const { b } = buildCompound(pieces, { name: 'pd', seed: 4201, houses: PD.houses, walls: PD.walls, lang: PD.lang, region: 'fuPd', phase: [0.26, 0.64] });
    const g = 'pd';
    // 正殿前出五间抱厦（"两卷七间，前出五间抱厦"）：一座卷棚的敞厅贴在正殿前檐
    b.at({ x: X, z: 435.6, region: 'fuPd' }, (c) =>
      hall(c, pieces, { group: g, bays: [3.2, 3.4, 3.8, 3.4, 3.2], deep: [3.4], colH: 3.6, plinth: 0.9, out: 0.6, roof: 'xuanshan', open: true, sideWalls: false, rows: 5, tile: 0.46, paint: 'su', roofMat: 'tilePurpleGJ', ridgeMat: 'glazeGreen', stairs: [{ side: 's', at: 0, w: 4.2 }] }));
    // 畅襟楼：殿前东，两层（乾隆诗"拾级上书楼"），面西
    twoStorey(b, pieces, -698.5, 451, { group: g, region: 'fuPd', ry: -Math.PI / 2, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], lattice: 1, roofMat: 'tileGreen', ridgeMat: 'glazeGreen', allMat: true, stairs: [{ side: 's', at: 0, w: 3.2 }] });
    // 南面临水的石阶（画上在正门偏西）
    for (let i = 0; i < 6; i++) b.box(5, 0.9 - i * 0.18, 0.4, { x: -727, y: -0.55, z: 476.6 + i * 0.4, mat: 'stone', group: g + 'l', plain: true });

    // ---- 北岛：正宇三楹（盛时）；今天是一组仿古的小院（复原开始后撤掉，换成正宇）----
    const bn = new Builder(pieces, { mat: 'stone', group: 'pdn', fate: 'rise', region: 'fuPd', seed: 4202 });
    pieces.phase('pdn', 0.3, 0.66);
    pieces.phase('pdn-roof', 0.56, 0.86);
    bn.at({ x: -774, z: 406, region: 'fuPd' }, (c) => hall(c, pieces, { group: 'pdn', bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.3, roof: 'xieshan', porch: 'sn', doors: [1], backDoors: [1], plinth: 0.6, out: 0.7, rows: 5, tile: 0.46, paint: 'su', lattice: 1, stairs: [{ side: 's', at: 0, w: 3 }] }));
    pieces.phase('pd-now', 0.02, 0.2);
    const bt = new Builder(pieces, { mat: 'stone', group: 'pd-now', fate: 'rubble', region: 'fuPd', seed: 4203 });
    bt.at({ x: -774, z: 405, region: 'fuPd' }, (c) => hall(c, pieces, { group: 'pd-now', bays: [3.0, 3.3, 3.0], deep: [4.4, 1.2], colH: 3.0, roof: 'yingshan', porch: 's', doors: [1], plinth: 0.4, out: 0.6, rows: 5, tile: 0.46, paint: 'su', stairs: [{ side: 's', at: 0, w: 3 }] }));
    // 北岛的白墙（画上就有；今天的仿古小院也围着墙）：两个时代都在
    const bw = new Builder(pieces, { mat: 'stone', group: 'pdw', fate: 'survive', region: 'fuPd', seed: 4204 });
    pieces.phase('pdw', 0.3, 0.6);
    for (const [ax, az, bx, bz] of [[-786, 397, -786, 420], [-786, 420, -778, 420], [-770, 420, -762, 420], [-762, 420, -762, 397], [-786, 397, -762, 397]]) {
      const len = Math.hypot(bx - ax, bz - az);
      bw.at({ x: (ax + bx) / 2, z: (az + bz) / 2, ry: -Math.atan2(bz - az, bx - ax) }, (c) => {
        c.box(len, 0.6, 0.48, { mat: 'brick', plain: true, group: 'pdw', fate: 'survive' });
        c.box(len, 1.8, 0.42, { y: 0.6, mat: 'whitewash', plain: true, group: 'pdw', fate: 'survive' });
        c.box(len + 0.3, 0.22, 0.7, { y: 2.4, mat: 'tileGrey', plain: true, group: 'pdw', fate: 'survive' });
      });
    }

    // ---- 东岛：瀛海仙山，山石上一座六角亭（今天的是 1985 年前后修复的）----
    const be = new Builder(pieces, { mat: 'stone', group: 'pde', fate: 'survive', region: 'fuPd', seed: 4205 });
    pieces.phase('pde', 0.3, 0.6);
    pieces.phase('pde-roof', 0.5, 0.8);
    polyPavilion(be, pieces, -664, 452, { sides: 6, r: 2.3, colH: 3.0, group: 'pde', region: 'fuPd', plinth: 1.2, fate: 'survive', plinthMat: 'taihu' });

    // ---- 两道曲桥（今天还在：1985 年前后修复）----
    pieces.phase('pdbr', 0.3, 0.6);
    const bb = new Builder(pieces, { mat: 'stone', group: 'pdbr', fate: 'survive', region: 'fuPd', seed: 4206 });
    zigzagBridge(bb, [[-758.5, 427], [-753.5, 431.5], [-746, 434.5]], { group: 'pdbr', region: 'fuPd' });
    zigzagBridge(bb, [[-689.5, 459.5], [-685.5, 462], [-680.5, 460]], { group: 'pdbr', region: 'fuPd' });

    // ---- 三座岛四周叠石为岸（今天的岸是 1985 年前后补砌的）----
    pieces.phase('pdrock', 0.2, 0.5);
    const br = new Builder(pieces, { mat: 'taihu', group: 'pdrock', fate: 'survive', region: 'fuPd', seed: 4207 });
    const stones = [0, 1, 2].map((k) => pieces.geo(`jz-taihu-${k}`, () => taihuStone(5 + k * 13)));
    const rr = br.rng;
    const edge = (pts, step) => {
      for (let i = 0; i < pts.length; i++) {
        const [ax, az] = pts[i];
        const [bx, bz] = pts[(i + 1) % pts.length];
        const len = Math.hypot(bx - ax, bz - az);
        const n = Math.max(1, Math.round(len / step));
        for (let k = 0; k < n; k++) {
          const t = (k + rr.next()) / n;
          const x = ax + (bx - ax) * t;
          const z = az + (bz - az) * t;
          // 叠石岸：大大小小的石头挨着码成一道，一半泡在水里
          const sc = rr.range(0.8, 1.9);
          const put = [rr.range(0, 0.6), rr.range(1.0, 1.6), rr.range(0.6, 1.0), rr.range(0.9, 1.3), rr.range(0, 6.28)];
          if (z > 470 && Math.abs(x + 727) < 3.6) continue; // 正门前下水的石阶
          br.add(stones[k % 3], { x, y: -1.1 - put[0], z, sx: sc * put[1], sy: sc * put[2], sz: sc * put[3], ry: put[4], mat: 'taihu', group: 'pdrock', fate: 'survive' });
        }
      }
    };
    edge(F.isles.mid, 1.25);
    const [nx0, nz0, nx1, nz1] = F.isles.nw;
    edge([[nx0 + 4, nz0], [nx1 - 4, nz0], [nx1, nz0 + 4], [nx1, nz1 - 4], [nx1 - 4, nz1], [nx0 + 4, nz1], [nx0, nz1 - 4], [nx0, nz0 + 4]], 1.4);
    const E = F.isles.east;
    edge(Array.from({ length: 16 }, (_, i) => [E.x + Math.cos((i / 16) * Math.PI * 2) * E.rx, E.z + Math.sin((i / 16) * Math.PI * 2) * E.rz]), 1.4);
    // 东岛六角亭四周的一堆山石
    for (let i = 0; i < 9; i++) {
      const a = rr.range(0, Math.PI * 2);
      const d = rr.range(3.5, 7);
      const x = -664 + Math.cos(a) * d;
      const z = 452 + Math.sin(a) * d;
      const sc = rr.range(0.8, 1.6);
      br.add(stones[i % 3], { x, y: pieces.groundY(x, z) - 0.2, z, sx: sc, sy: sc * rr.range(0.9, 1.6), sz: sc, ry: rr.range(0, 6.28), mat: 'taihu', group: 'pdrock', fate: 'survive' });
    }
  },
};

/** 蓬岛瑶台上不长"四周林子"的地方（院子里另外布树） */
export const pdHouseRects = () => PD.houses.map((h) => houseRect(h, 1));
