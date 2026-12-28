import { Builder } from '../pieces.js';
import { corridor, balustrade } from '../jz/hall.js';
import { polyPavilion } from '../jz/compound.js';
import { crag, rockSet, rockPile } from '../jz/jiuzhou.js';
import { RNG } from '../../lib/rng.js';
import { lotusField, riseSummer } from '../fu/lotus.js';
import { W, grid, SW_THEN, SW_BOTH } from './layout.js';
import { yard, ringWall, quad } from '../xb/kit.js';

/**
 * 廓然大公（《四十景图》第三十七景，又叫双鹤斋）：一池水，南岸是房子，北岸是一带叠石假山。乾隆二十年前后照无锡寄畅园的意思改过。
 * 【文】《日下旧闻考》卷八十二：「福海西北隅、平湖秋月之西為廓然大公，正宇七楹，前為雙鶴齋，西北為規月橋，東北為綺吟堂，又北為採芝徑，
 *   又北徑巖洞而西為峭蒨居，北垣門外有樓為天真可佳，峭蒨居西為披雲徑，又西亭為啟秀，又西稍南為韻石淙，西北平臺臨池為芰荷深處，
 *   垣外為影山樓，雙鶴齋西為環秀山房，西北為臨湖樓」；乾隆九年诗序：「平岡回合，山禽渚鳥遠近相呼，後鑿曲池，有蒲菡萏，長夏高啟北窗，水香拂拂」；
 *   二十年《八景诗》序：双鹤斋「前接陌柳，後臨平湖……廓然大公扁即在後室」，规月桥「循雙鶴齋而西，跨湖為橋，圓如半璧，映水則為滿月，繚以長廊」，
 *   启秀亭「山巔笠亭，孤標秀出」，影山楼「面東為樓」。仿寄畅园一条是后人的说法。
 * 【后人的考证】（郭黛姮《重拾瑰宝圆明园》读书笔记；郭奥林、张凤梧《圆明园新识之廓然大公》，圆明园研究院）正殿七间前后廊、悬山，
 *   北面出三间歇山抱厦伸到池里；双鹤斋五间朝南，两卷勾连搭；规月桥是池西南最窄处的一座廊桥，半圆的石券高得能过御舟；启秀亭六角。
 *   北半部乾隆十九年（1754 年）起重修，次年挂匾；这一组躲过了 1860 年的火，同治、光绪年间还修过，1900 年全毁；遗址 2013 年整修过。
 * 【遗址】池子还在（开放地图上的轮廓，和影像核对过）：主体东西约 85 米、南北约 60 米，西南伸出一条窄湾。池北、池东的叠石今天还在
 *   （影像上是一带灰白的石头，北岸东西约 80 米）；南岸伸进水里的一块阶梯形平台是今天的木栈台。开放地图上"廓然大公"标在南岸、"绮吟堂"标在东北岸。
 * 【图】《四十景图》画的是乾隆九年的样子，早于改建：一组房子，后面一池水，山上一座亭子。改建以后的样子没有图，只有上面的文字。
 * 【推定】南岸各座的位置和大小：廓然大公七间朝北对着池子，双鹤斋在它南面成一个小院，环秀山房、临湖楼照文字的方位摆；
 *   规月桥做成西南窄湾上的一座单孔石券桥、上面一道廊子（券的跨度、桥的高矮是我定的）；北岸两座土石山的高矮、启秀亭、峭蒨居、天真可佳楼、
 *   影山楼、芰荷深处平台的位置都是照文字的先后顺序沿着北岸从东往西排的。叠石的形状是示意（今天那些石头的真实走向没有逐块量）。
 *   池里的荷只在盛时出现（今天池里有没有荷我没有核实）。
 */
const K = { x: -1046, z: 232 };
const at = (u, v) => grid(K.x, K.z, u, v);
W.boxes.swkr = { x0: -1133, x1: -962, z0: 62, z1: 330 };
SW_THEN.push(quad(at, -28, -20, 24, 30), quad(at, 36, -52, 52, -34), [-1056, 103, -1034, 146], [-1120, 177, -1108, 192]);
SW_BOTH.push([-1090, 122, -1006, 150], [-1018, 150, -1004, 174]);
// 池北的两座土石山
const HA = { x: -1066, z: 133, rx: 20, rz: 11, h: 7 };
const HB = { x: -1024, z: 134, rx: 17, rz: 11, h: 5 };
W.hills.push(HA, HB);

const LOU3 = { bays: [3.0, 3.4, 3.0], deep: [1.2, 4.2, 1.2], colH: 3.2 };

export const kuoran = {
  name: 'kuoran',
  pave({ R, S }) {
    S.blur(3); // 《四十景图》上院子画成素土（见 ../ground.js 的 gYard），只有甬路是砖
    R.blur(0.5);
    S.poly(quad(at, -25, 2, 20, 27));
    S.poly(quad(at, -14, -18, 14, 2));
    R.blur(0);
  },
  build(pieces) {
    yard(pieces, {
      name: 'swkr', seed: 9501, origin: [K.x, K.z], region: 'swKr', tilt: W.tilt, phase: [0.26, 0.62],
      houses: [
        ['K', 0, -10, 'n', 1, { roof: 'xuanshan' }], // 廓然大公：七间，悬山，朝北临池
        [{ bays: [3.3, 3.7, 3.3], deep: [4.4], colH: 3.4, roof: 'xieshan', open: true, sideWalls: false, doors: [0, 1, 2], backDoors: [0, 1, 2], over: 1.1 }, 0, -17.6, 'n', 0, { plinth: 0.44, stairs: [] }], // 北面的三间抱厦
        // 双鹤斋：五间朝南，两卷勾连搭
        [{ bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [4.4, 1.3], colH: 3.5, roof: 'xuanshan', porch: 's', doors: [2] }, 2, 15.6, 's', 1, { plinth: 0.46 }],
        [{ bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [4.4], colH: 3.5, roof: 'xuanshan', doors: [], backDoors: [2] }, 2, 10.6, 's', 1, { plinth: 0.45, stairs: [] }],
        ['B', -18, 16, 's', 0], // 环秀山房
        [LOU3, -21, -9, 'n', 1, { two: true }], // 临湖楼
        ['B', 44, -43, 'w', 0], // 绮吟堂
        ['B', 12, -92, 's', 0], // 峭蒨居：两座山之间
        [LOU3, 16, -123, 'n', 1, { two: true }], // 天真可佳楼：北垣外
        [LOU3, -62, -56, 'e', 1, { two: true }], // 影山楼：朝东
      ],
      walls: [...ringWall(-25, 2, 20, 27, [['s', 2, 3.2], ['n', 2, 3]]), [1, -113, 9, -113], [15, -113, 62, -113]],
      extra(c) {
        // 规月桥：西南窄湾上的单孔石券桥（"圆如半璧，映水则为满月"），上面一道廊子
        c.at({ x: -40.5, z: -10 }, (q) => {
          const o = { group: 'swkrl', plain: true };
          const R0 = 3.0; // 券的半径
          const CY = -0.35; // 券心的高（水面上一点）
          const TOP = 3.4; // 桥面
          const BW = 3.8; // 桥宽
          const HALF = 9; // 桥身半长
          for (const s of [-1, 1]) q.box(HALF - R0, TOP + 2 - 0.3, BW, { x: s * (R0 + (HALF - R0) / 2), y: -2, mat: 'stone', ...o });
          // 券顶以上的填充：一竖条一竖条，底边贴着券
          const N = 12;
          for (let i = 0; i < N; i++) {
            const x0 = -R0 + (2 * R0 * i) / N;
            const xm = Math.min(Math.abs(x0), Math.abs(x0 + (2 * R0) / N));
            const yb = CY + Math.sqrt(R0 * R0 - xm * xm) - 0.05;
            q.box((2 * R0) / N + 0.02, TOP - 0.3 - yb, BW, { x: x0 + R0 / N, y: yb, mat: 'stone', ...o });
          }
          // 券脸石
          for (let i = 0; i < 15; i++) {
            const a = ((i + 0.5) / 15) * Math.PI;
            q.box(0.68, 0.5, BW + 0.16, { x: Math.cos(a) * (R0 + 0.2), y: CY + Math.sin(a) * (R0 + 0.2) - 0.25, rz: a - Math.PI / 2, mat: 'marble', ...o, noShadow: true });
          }
          q.box(2 * HALF + 0.4, 0.3, BW + 0.3, { y: TOP - 0.3, mat: 'marble', ...o });
          // 两头的踏跺
          for (const s of [-1, 1]) for (let i = 0; i < 10; i++) q.box(0.5, TOP - 0.34 * i, BW - 0.4, { x: s * (HALF + 0.25 + i * 0.5), y: 0, mat: 'stone', ...o, noShadow: i > 0 });
          q.at({ y: TOP }, (t) => corridor(t, pieces, -HALF, 0, HALF, 0, { group: 'swkrl', colH: 2.6, w: 2.6 }));
        });
        // 芰荷深处：池西北角伸进水里的平台
        c.box(9, 1.3, 6, { x: -38, y: -1.0, z: -71, mat: 'stone', group: 'swkr', plain: true });
        c.at({ x: -38, y: 0.3, z: -71 }, (q) => balustrade(q, 9, 6, { group: 'swkr' }));
      },
    });

    const stones = rockSet(pieces);
    // 石头让开房子（房心周围几米不堆）
    const AVOID = [[12, -92, 8], [44, -43, 8], [16, -123, 8], [-62, -56, 8], [0, -14, 15], [-21, -9, 8]].map(([u, v, r]) => [...at(u, v), r]);
    const put = (b, x, z, sc, up = 0) => {
      if (AVOID.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r + sc * 0.9)) return;
      rockPile(b, stones, x, z, sc, pieces.groundY(x, z) + up);
    };
    // ---- 今天还在的叠石：池北一带、池东一带 ----
    const bs = new Builder(pieces, { mat: 'taihu', group: 'swkr-base', fate: 'survive', region: 'swKr', seed: 9502 });
    // 沿池北一带七座主峰，高低错开，当中夹着小堆
    const big = (b, x, z, w, h) => {
      if (AVOID.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r + w * 0.55)) return;
      crag(b, stones, x, z, w, h, pieces.groundY, { ry: b.rng.range(-0.4, 0.4) });
    };
    for (const [x, z, w, h] of [[-1083, 145, 5.4, 3.2], [-1072, 142.5, 8, 5.6], [-1060, 144.5, 6, 3.4], [-1048.5, 142, 7, 4.6], [-1036, 144.5, 5.6, 3], [-1024, 142, 8, 5.2], [-1012.5, 145, 5.6, 3.6]]) big(bs, x, z, w, h);
    for (let i = 0; i < 40; i++) put(bs, bs.rng.range(-1086, -1008), bs.rng.range(136, 149.5), bs.rng.range(1.1, 2.1));
    for (let i = 0; i < 19; i++) put(bs, bs.rng.range(-1016, -1006), bs.rng.range(150, 172), bs.rng.range(1.2, 2.4));
    // ---- 盛时：山上堆得更高更密（披云径、韵石淙一带），峭蒨居东面的岩洞口 ----
    const br = new Builder(pieces, { mat: 'taihu', group: 'swkr', fate: 'rise', region: 'swKr', seed: 9503 });
    for (const H of [HA, HB]) {
      for (const [u, v, w, h] of [[-0.45, 0.5, 6.4, 4.2], [0.42, 0.55, 5.6, 3.4], [0.6, -0.25, 5, 3], [-0.62, -0.2, 4.6, 2.6]]) big(br, H.x + u * H.rx, H.z + v * H.rz, w, h);
      for (let i = 0; i < 18; i++) {
        const a = br.rng.range(0, 6.28);
        const d = Math.sqrt(br.rng.next()) * 0.85;
        const x = H.x + Math.cos(a) * d * H.rx;
        const z = H.z + Math.sin(a) * d * H.rz;
        if (H === HA && Math.hypot(x - H.x, z - H.z) < 3.4) continue; // 山顶留给亭子
        put(br, x, z, br.rng.range(1.2, 2.3), 0.1);
      }
    }
    for (let i = 0; i < 14; i++) put(br, br.rng.range(-1096, -1080), br.rng.range(146, 158), br.rng.range(1.2, 2.2)); // 韵石淙
    // 启秀亭：山巅的笠亭
    polyPavilion(br, pieces, HA.x, HA.z, { sides: 6, r: 1.9, colH: 2.8, y: pieces.groundY(HA.x, HA.z) - 0.3, group: 'swkr', region: 'swKr' });

    // ---- 今天：南岸伸进水里的木栈台、岸上两座现代小房在 shore.js ----
    const bn = new Builder(pieces, { mat: 'woodBare', group: 'swkr-now', fate: 'rubble', region: 'swKr', seed: 9504 });
    bn.box(27, 0.3, 11, { x: -1060.5, y: -0.05, z: 206.5, plain: true });
    bn.box(15, 0.3, 8, { x: -1060.5, y: -0.05, z: 197.5, plain: true });
  },
  // 池里的荷（"有蒲菡萏"）：只在盛时
  attach(group, ground) {
    const rng = new RNG(9505);
    const pts = [];
    const wet = (x, z) => ground.landAt(x, z) < 0.02;
    for (let i = 0; i < 5000; i++) {
      const x = rng.range(-1104, -1018);
      const z = rng.range(150, 210);
      // 当中留一片水面；南岸廓然大公殿前、规月桥下不铺
      if (Math.hypot((x + 1060) / 26, (z - 182) / 15) < 1 + 0.35 * Math.sin(x * 0.21) * Math.sin(z * 0.27 + 1.3)) continue;
      if (Math.sin(x * 0.11 + 0.7) + Math.sin(z * 0.16 + 2.1) < -0.9) continue; // 一片一片的，不连成圈
      if (z > 196 && x > -1076 && x < -1034) continue;
      if (!(wet(x, z) && wet(x + 2.5, z) && wet(x - 2.5, z) && wet(x, z + 2.5) && wet(x, z - 2.5))) continue;
      pts.push([x, z]);
    }
    this.mesh = lotusField(pts, W.waterY, rng, true);
    this.mesh.visible = false;
    group.add(this.mesh);
  },
  setProgress(p) {
    if (this.mesh) riseSummer(this.mesh, p);
  },
};
