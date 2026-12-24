import { flatBridge } from '../jz/compound.js';
import { pailou } from '../fu/fanghu.js';
import { W, SW_THEN } from './layout.js';
import { yard, ringWall, quad } from '../xb/kit.js';
import { SC } from './shewei.js';

/**
 * 同乐园和买卖街：园里最大的戏园子，和它西面一条仿市井的铺面街。
 * 【文】《日下旧闻考》卷八十二：「麯院風荷之北為同樂園，前後樓各五楹，南向，其前為清音閣，北向，東為永日堂，中有南北長街，
 *   街西為抱樸草堂，街北度雙橋為舍衛城，前樹坊楔三」。《养吉斋丛录》：「演劇臺深、廣約十丈，凡三層」。
 * 【样式雷】（转引：圆明园管理处网站黄赛丰《圆明园戏场探微》、mhymy.com 上的样式雷图说明，尺寸按一尺 0.32 米折算）
 *   清音阁：三层，每面三间，明间 5.50 米、次间 4.51 米（约 14.5 米见方），台明高 0.96 米，下层柱高 4.42 米，地面到脊 23.94 米，卷棚歇山。
 *   扮戏楼：五间两层（1744 年图上是悬山；后来的样式雷图标"下檐硬山、上檐歇山"，这里上檐做歇山），面宽 22.2 米、进深 6.4 米，贴在戏台南面。再南一座九间的南楼，面宽 32 米。
 *   看戏楼（同乐园殿）：工字形，前后两座五间两层的楼（每间 3.2 米，进深 5.12 米，前后廊各 1.28 米，台明 0.35 米）中间用三间穿堂连起来。
 *   东西转角配楼各十四间，两层，围着戏台前的院子。永日堂在东面另成一院。瓦的颜色没有查到。
 *   "十丈"和样式雷的 14.5 米对不上，这里照样式雷。
 * 【街】贾珺《圆明园买卖街钩沉》（转引）：一条笔直的南北街，被一条河上的"双桥"（两座带踏跺的木板桥）截成南街、北街；
 *   北头到舍卫城前分出东、西两条短街。街长各家说法不一（130 多米、120 米、210 米）。乾隆五十九年修缮清单："舍卫城东西街、南街铺面十九座五十七间"。
 * 【遗址】同乐园的位置上今天是一组现代院落（影像上量的，见 shore.js），看不出基址，没有查到发掘；买卖街一线今天是一条南北向的路。
 * 【图】《四十景图·坐石临流》（从南往北看）：一条斜贯画面的南北长街，两边是连排的铺面房，有两层五间的，也有单层的，北头对着舍卫城的南门；
 *   街东一圈两层的红柱围楼围成院子，里面一座高出来的楼。
 *   街面：当中一条灰色的石板路，两边各一条碎石带，再往外到铺面门口是土地；同乐园南楼前的院子也画成土色，散着几块石头，看不到砖缝（画小，把握不大）。
 * 【推定】街的走向：取舍卫城中轴往南的延长线（和今天那条路大致重合）；"双桥"那条河放在同乐园北墙外、东接今天还在的那条河
 *   （今天这一段已经填平）；街长因此约 180 米。铺面房哪几座两层、各几间是照画配的。同乐园各楼之间的相对位置照上面的尺寸排，
 *   整组放在现代院落的范围里；十四间配楼分成南北向十间、转角四间是我的排法；永日堂一院四座的大小、抱朴草堂的小院是推定的。
 *   三座牌坊摆在舍卫城前丁字街口的东、西、南三面（文字里叫北、东、西坊，怎么摆没有交代）。
 */
const { O, at } = SC;
const AX = 42; // 同乐园的中轴离街心多远
const SW = 7.2; // 铺面房的中线离街心多远
// 铺面房：开间 3.20 米、进深 4.80 米（贾珺照样式雷图推的），三间或五间
const S3 = { bays: [3.2, 3.2, 3.2], deep: [3.6, 1.2], colH: 3.1, roof: 'yingshan', porch: 's', doors: [1] };
const S5 = { bays: [3.2, 3.2, 3.2, 3.2, 3.2], deep: [3.6, 1.2], colH: 3.2, roof: 'yingshan', porch: 's', doors: [2] };
const RV = 140; // "双桥"那条河
W.boxes.swmm = { x0: -1196, x1: -1148, z0: 388, z1: 580 };
W.boxes.swtl = { x0: -1148, x1: -1068, z0: 440, z1: 580 };
SW_THEN.push(quad(at, -16, 94, 16, 268), quad(at, 12, 146, 92, 250), quad(at, -50, 198, -12, 240), quad(at, -46, 82, 46, 104));

const two = { two: true, top: 'xuanshan' };
const KX = { bays: [3.2, 3.2, 3.2, 3.2, 3.2], deep: [1.28, 5.12, 1.28], colH: 3.4 };
const STAGE = { bays: [4.51, 5.5, 4.51], deep: [4.51, 5.5, 4.51], colH: 4.42 };
const GAL = (n) => ({ bays: Array(n).fill(3.2), deep: [1.28, 3.84], colH: 3.3 });

// 街两边的铺面房：北街（丁字街口到双桥）、南街（双桥到通同乐园的横街，再到河边）。桥头的几座是两层五间
const SHOPS = [];
let k = 0;
for (const [v0, v1, head] of [[102, RV - 6, -1], [RV + 6, 190, 1], [202, 259, 0]]) {
  const rows = [];
  let v = v0;
  while (true) {
    const t = k % 3 === 1 ? 'A' : 'B';
    const len = t === 'A' ? 17.6 : 11.2;
    if (v + len > v1) break;
    rows.push([t, v + len / 2, k]);
    v += len + 0.5;
    k++;
  }
  rows.forEach(([t, v, kk], i) => {
    const bridge = (head === 1 && i === 0) || (head === -1 && i === rows.length - 1);
    const T = bridge || t === 'A' ? S5 : S3;
    const more = bridge || kk % 4 === 2 ? two : { roof: 'xuanshan' };
    SHOPS.push([T, -SW, v, 'e', kk % 2, more], [T, SW, v, 'w', (kk + 1) % 2, more]);
  });
}
// 舍卫城前东、西两条短街南侧的铺面
for (const u of [19, 31.5]) SHOPS.push(['B', -u, 98.5, 'n', 0, { roof: 'xuanshan' }], ['B', u, 98.5, 'n', 1, { roof: 'xuanshan' }]);

export const tongle = {
  name: 'tongle',
  pave({ R, G, S }) {
    // 街面、舍卫城前的东西短街、城门口、通同乐园的横街：当中石板，两边碎石（R、G 都涂 = 碎石，见 ground.js），再往外是土
    S.blur(2);
    S.poly(quad(at, -5.6, 93, 5.6, 264));
    S.poly(quad(at, -46, 82, 46, 97));
    S.poly(quad(at, 4, 191, 14, 201));
    S.poly(quad(at, 14, 148.5, 88, 246)); // 同乐园的院子
    R.blur(0.5);
    G.blur(0.5);
    R.poly(quad(at, -3.1, 79.8, 3.1, 264));
    for (const s of [-1, 1]) G.poly(quad(at, s > 0 ? 1.9 : -3.1, 79.8, s > 0 ? 3.1 : -1.9, 264));
    R.poly(quad(at, -44, 87, 44, 92.2));
    for (const [v0, v1] of [[87, 88.2], [91, 92.2]]) for (const [u0, u1] of [[-44, -3.1], [3.1, 44]]) G.poly(quad(at, u0, v0, u1, v1));
    R.poly(quad(at, 3, 194.6, 24, 197.4)); // 进同乐园的横路
    // 同乐园里：看戏楼到戏台的中轴、环着院子的一圈、永日堂一院的中路
    R.poly(quad(at, AX - 1.8, 187, AX + 1.8, 206));
    R.poly(quad(at, AX - 1.4, 228, AX + 1.4, 246));
    R.poly(quad(at, 77.6, 164, 80.4, 246));
    R.blur(0);
  },
  build(pieces) {
    yard(pieces, {
      name: 'swmm', seed: 9201, origin: [O.x, O.z], region: 'swMm', tilt: W.tilt, phase: [0.3, 0.68],
      houses: [
        ...SHOPS,
        // 抱朴草堂：街西南，三间倒座（朝北）的草房，素木不油饰
        [{ bays: [3.3, 3.6, 3.3], deep: [4.4, 1.3], colH: 3.0, roof: 'xuanshan', porch: 's', doors: [1] }, -31, 224, 'n', 0, { roofMat: 'meadow', ridgeMat: 'meadow', mats: { wood: 'woodBare', lattice: 'latticeBare', caihuaSu: 'woodBare', caihua: 'woodBare', soffit: 'woodBare', gold: 'woodBare' } }],
      ],
      // 草堂西面的一座方亭
      pavs: [[-43.5, 221, { sides: 4, r: 2.3, colH: 2.8, plinth: 0.3 }]],
      extra(c) {
        // 草堂四周的竹篱（"竹药栏"），东面留一个口
        const fence = (u0, v0, u1, v1) => {
          const len = Math.hypot(u1 - u0, v1 - v0);
          const ry = -Math.atan2(v1 - v0, u1 - u0);
          const o = { mat: 'bamboo', group: 'swmm', plain: true, noShadow: true };
          for (const y of [0.45, 0.95]) c.box(len, 0.05, 0.05, { x: (u0 + u1) / 2, y, z: (v0 + v1) / 2, ry, ...o });
          const m = Math.round(len / 1.2);
          for (let i = 0; i <= m; i++) c.box(0.06, 1.1, 0.06, { x: u0 + ((u1 - u0) * i) / m, y: 0, z: v0 + ((v1 - v0) * i) / m, ...o });
        };
        fence(-48, 210, -16, 210);
        fence(-48, 236, -16, 236);
        fence(-48, 210, -48, 236);
        fence(-16, 210, -16, 219);
        fence(-16, 224, -16, 236);
        // 双桥：并排两座带踏跺的木板桥
        for (const s of [-1, 1]) flatBridge(c, s * 2.4, RV, { ry: Math.PI / 2, len: 12, w: 2.4, kind: 'wood', group: 'swmml' });
        // 丁字街口的三座牌坊
        const pl = { mid: 3.4, side: 2.3, h: 5.0, group: 'swmml', roofMat: 'tileGreyRoof', ridgeMat: 'tileGrey' };
        c.at({ x: 0, z: 96.5 }, (q) => pailou(q, pieces, pl));
        c.at({ x: 13, z: 89.5, ry: Math.PI / 2 }, (q) => pailou(q, pieces, pl));
        c.at({ x: -13, z: 89.5, ry: Math.PI / 2 }, (q) => pailou(q, pieces, pl));
        // 街南头河边的码头
        c.box(12, 0.9, 5, { x: 0, y: -0.6, z: 265, mat: 'stone', group: 'swmm', plain: true });
      },
    });
    yard(pieces, {
      name: 'swtl', seed: 9202, origin: [O.x, O.z], region: 'swTl', tilt: W.tilt, phase: [0.26, 0.64],
      houses: [
        // 看戏楼：工字形，前后两座五间的楼，中间三间穿堂
        [KX, AX, 162.8, 's', 1, { ...two, plinth: 0.35 }],
        [KX, AX, 182, 's', 1, { ...two, plinth: 0.35 }],
        [{ bays: [3.84, 3.84, 3.84], deep: [0.9, 1.4, 0.9], colH: 3.4 }, AX, 172.4, 'e', 0, { ...two, plinth: 0.36, stairs: [] }],
        // 清音阁：三层戏台，朝北；南面贴着扮戏楼，再南是九间的南楼
        [STAGE, AX, 214, 'n', 1, { two: true, n: 3, upOpen: true, downOpen: true, plinth: 0.96, stairs: [], upColH: [3.71, 2.72], wells: 3.4 }],
        [{ bays: [4.2, 4.5, 4.8, 4.5, 4.2], deep: [1.6, 3.2, 1.6], colH: 3.6 }, AX, 224.6, 'n', 0, { two: true, top: 'xieshan', plinth: 0.95, stairs: [] }],
        [{ bays: Array(9).fill(3.556), deep: [1.2, 3.52, 1.2], colH: 3.2 }, AX, 238, 'n', 0, { two: true, top: 'xieshan', plinth: 0.42 }],
        // 东西转角配楼：各十四间（南北向十间，北头转角四间接到看戏楼两端）
        [GAL(10), AX - 23.4, 202, 'e', 0, { ...two, plinth: 0.35, stairs: [] }], [GAL(10), AX + 23.4, 202, 'w', 0, { ...two, plinth: 0.35, stairs: [] }],
        [GAL(4), AX - 15.4, 182.6, 's', 0, { ...two, plinth: 0.34, stairs: [] }], [GAL(4), AX + 15.4, 182.6, 's', 0, { ...two, plinth: 0.34, stairs: [] }],
        // 永日堂一院（东面）：门殿、前殿、后殿五间、观音殿
        ['G', 79, 207, 's', 0, { paint: 'xuan' }], ['B', 79, 193, 's', 0, { paint: 'xuan' }],
        [{ bays: [3, 3, 3, 3, 3], deep: [4.6, 1.3], colH: 3.4, roof: 'yingshan', porch: 's', doors: [2] }, 79, 176, 's', 1, { paint: 'xuan' }],
        ['B', 79, 159, 's', 0, { paint: 'xuan' }],
        ['G', 13.5, 196, 'w', 0], // 朝街开的门
      ],
      walls: [...ringWall(13.5, 148.5, 88, 246, [['w', 196, 8]]), [69.6, 148.5, 69.6, 246]],
    });
  },
};
