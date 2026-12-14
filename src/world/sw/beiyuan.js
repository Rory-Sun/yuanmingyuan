import { Builder } from '../pieces.js';
import { hall, yardWall } from '../jz/hall.js';
import { polyPavilion, flatBridge } from '../jz/compound.js';
import { W, grid, LOST, SW_THEN, SW_NOW, SW_PINES } from './layout.js';
import { yard, quad, ringWall } from '../xb/kit.js';

/**
 * 园子最北头、北墙里面的两景：鱼跃鸢飞（《四十景图》第二十五景）和它东面的北远山村（第二十六景）。
 *
 * 鱼跃鸢飞
 * 【文】《日下旧闻考》卷八十二：「多稼如雲東北為魚躍鳶飛，四面為門，各五楹，東廂為暢觀軒，西南為鋪翠環流樓，南有室為傳妙，
 *   又南出山口為多子亭」；按语：「鋪翠環流之北額曰溪山、曰曲徑泉聲」。乾隆九年诗序：「榱桷翼翼，户牖四達，曲水周遭，儼如縈帶，
 *   兩岸村舍鱗次，晨烟暮靄，蓊鬱平林，眼前物色，活潑潑地」。
 * 【后人的说法】（mhymy 对国图样式雷"样 045-1"的图说；那张图不注建筑尺寸）「一座四方两层大殿，下层 5 间带周围廊，上层各向内收进 1 间，
 *   攒尖顶」；殿前「开挖一道双曲回环小溪」；跨溪往南过药栏门，再南正对三间的宫门"传妙"，再南出山口是多子亭；「殿东接转折游廊 10 间，
 *   至三开间东厢畅观轩」；殿西沿水池（《四十景图》上画着西洋瓶式曲栏）到朝南三间的"溪山"殿（又名曲径泉声），「溪山殿与传妙宫门间以
 *   跨溪游廊相接」，溪山殿南是三间倒座的铺翠环流和三间西顺山房；殿北不远就是大北门（北楼门）。乾隆九年成图以后布局没有变。
 *   「本园北侧外墙原为大城砖砌筑，称为北大墙，民国时期夷为平地，1995 年在原址复建为虎皮石墙」；遗址上住过八户人家，2000 年迁走。
 *   2026 年 5 月北门改造后作为公园的入口开放（新京报）。
 * 【遗址】Google 夏季影像（没有日期，看样子在北门改造之前）上这一片是树林，一条园路从北墙的口子（x ≈ −1200，z ≈ −52）进来往南，
 *   过河去西峰秀色；地面上看不出基址。
 * 【推定】整组的位置：只知道"在大北门里面、多稼如云东北、北远山村西面"，这里放在那条园路上、离北墙 65 米。方楼每面 15 米、廊深 3 米，
 *   各座的位置和大小，小溪和小池的形状，殿南的两座小土山（"山口"），都是照文字配的。铺翠环流照《日下旧闻考》叫"楼"，做成两层（图说里是"倒座房"）。
 *   北墙只做了这两景北面的一段：位置只在门口附近量过，当它是正东西向的；盛时青砖，今天虎皮石。大北门照"北楼门"这个名字做成砖台上一座小楼，
 *   样子没有查到，是示意。畅观轩南面的值房没有做。
 *
 * 北远山村
 * 【文】《日下旧闻考》卷八十二：「魚躍鳶飛之東，禾疇彌望，河南北岸仿農居村市者為北逺山村，北岸石垣西偏為蘭野，後為繪雨精舍，
 *   其西南為水村圖，又西有樓前後相屬，前為皆春閣，後為稻涼樓，又西為涉趣樓，右為湛虛書屋」；「北逺山村東北度石橋折而西為湛虛翠軒，
 *   又西為耕雲堂，又西為若帆之閣，湛虛翠軒東數十武有闗帝廟」。乾隆九年诗序：「循苑牆度北闗，村落鱗次，竹籬茅舎，巷陌交通，平疇逺風」。
 * 【后人的说法】（郭黛姮《重拾瑰宝圆明园》读《四十景图》，读书笔记转引）兰野铺石板瓦，前廊跨在溪上，后面小院里的正房是绘雨精舍，
 *   院里一座小西屋；水村图三间带前廊，从岸边退后几尺；皆春阁两层，前面有码头，左右各一座茅草顶的小房子；最西是观音庵：
 *   八边形攒尖的小殿、左右悬山的配殿、随墙的小歇山门，红柱、暗红的墙，村里其余的房子原木本色、粉墙黛瓦；南岸对着布置几组房子；村外有桑田。
 *   占地南北 80 米、东西 160 米（mhymy，没有注出处）。沿河的一排楼是乾隆二十五年（1760 年）改建的，就是这里取的 1783 年前后的样子；
 *   嘉庆二十一年以后改建的课农轩不在其内。耕云堂在靠北墙的小土山上；若帆之阁两层，乾隆二十九年建。
 *   遗址上曾是民居，2000 年全部迁走。
 * 【遗址】那条河今天还在（开放地图上有，影像上被树遮着）；河北 x −1160…−1090、z −20…40 是一片草地，其余是树林；看不出基址，没有找到发掘的报道。
 * 【推定】整组沿着今天那条河的北岸排开（东西约 150 米），各座的先后照文字，间距、开间、进深都是我定的；各楼的间数没有查到，都做成三间。
 *   稻田分多少块、桑树种在哪里是示意。东北那一组的位置只有"东北""折而西""靠北墙"几句话，沿北墙里面自东往西排；
 *   去那一组要过的石桥和若帆之阁临的溪没有做（不知道那道水在哪里）；若帆之阁的外廊、和安止楼之间的连廊没有做。
 */
const Y = { x: -1222, z: 12 }; // 鱼跃鸢飞方楼的中心
const B0 = { x: -1112, z: 88 }; // 北远山村：河北岸上的原点（u 沿河往东，v 往南）
const at = (u, v) => grid(B0.x, B0.z, u, v);
const WALL_Z = -53;
const GATE_X = -1202;
const WALL = [-1312, -1012];
const GENG = at(10, -120); // 耕云堂
W.boxes.swyy = { x0: -1312, x1: -1175, z0: -76, z1: 62 };
W.boxes.swby = { x0: -1175, x1: -1010, z0: -76, z1: 100 };
// 小池和小溪是照文字配的，今天那里是树林：和护城河一样算"今天已经填平"的水（LOST：今天盖一层土，复原时沉下去）
const BROOKS = [
  { w: 3, line: [[-1280, 37], [-1273, 33], [-1266, 34], [-1259, 29], [-1254, 26]] }, // 从西南小院里穿过来的溪
  { w: 3.6, line: [[-1245, 26], [-1238, 31], [-1230, 27], [-1222, 31], [-1213, 27], [-1204, 31], [-1194, 36], [-1186, 50], [-1183, 70], [-1185, 104]], trim: [0, 8] }, // 殿南两折的小溪，往东南汇进北墙里那条河
];
W.waters.push({ poly: [[-1256, 3], [-1247, 0], [-1240, 5], [-1239, 16], [-1242, 25], [-1250, 28], [-1257, 24], [-1259, 12]] }, ...BROOKS); // 方楼西面的小池
LOST.push(...BROOKS, { w: 23, line: [[-1249, 0], [-1249, 28]] }); // 最后一条是盖住小池的那一块
// 殿南的两座小土山，当中是"山口"；耕云堂底下的小土山
W.hills.push({ x: -1247, z: 68, rx: 15, rz: 9, h: 4 }, { x: -1203, z: 68, rx: 12, rz: 9, h: 3.5 }, { x: GENG[0], z: GENG[1], rx: 17, rz: 12, h: 2.6 });
for (const [x, z] of [[-1251, 67], [-1243, 70], [-1205, 67], [-1199, 70]]) SW_PINES.push([x, z]);
SW_THEN.push([-1300, -26, -1178, 60], [-1232, 58, -1212, 96], [WALL[0], WALL_Z - 6, WALL[1], WALL_Z + 6], [GATE_X - 10, WALL_Z, GATE_X + 10, -24]);
SW_THEN.push(quad(at, -90, -32, 76, 4), quad(at, -52, -66, 68, -30), quad(at, -30, -132, 76, -106), quad(at, -44, 16, 34, 34));
SW_NOW.push([-1160, -20, -1090, 40], [-1232, -46, -1212, 100], [WALL[0], WALL_Z - 5, WALL[1], WALL_Z + 5]);
// 桑树：村西、稻田西头的一片（示意）
for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) SW_PINES.push([...at(-96 + i * 9 + (j % 2) * 4, -62 + j * 9), 'broadleaf']);

// 素木、白墙、灰瓦的村舍
const BARE = { mats: { wood: 'woodBare', lattice: 'latticeBare', caihuaSu: 'woodBare', caihua: 'woodBare', soffit: 'woodBare', gold: 'woodBare' } };
const THATCH = { ...BARE, roofMat: 'meadow', ridgeMat: 'meadow' };
const H3 = { bays: [3.2, 3.5, 3.2], deep: [4.4, 1.3], colH: 3.0, roof: 'yingshan', porch: 's', doors: [1] };
const H2 = { bays: [3.2, 3.2], deep: [4.0, 1.3], colH: 2.8, roof: 'xuanshan', porch: 's', doors: [0] };
const H1 = { bays: [3.4], deep: [3.6], colH: 2.6, roof: 'xuanshan', doors: [0] };
const LOU = { bays: [3.0, 3.4, 3.0], deep: [1.2, 4.2, 1.2], colH: 3.1 };

/** 一片稻田（做法同北部景区的 xn/paddy.js，换成这一带的格网）。落在水里、坡上的那几块不做 */
function paddies(pieces, ground, [u0, v0, u1, v1], nu, nv, seed) {
  const b = new Builder(pieces, { mat: 'paddy', group: 'swby', fate: 'rise', region: 'swBy', seed });
  const du = (u1 - u0) / nu;
  const dv = (v1 - v0) / nv;
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const [x, z] = at(u0 + (i + 0.5) * du, v0 + (j + 0.5) * dv);
      const corners = [[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]].map(([a, c]) => at(u0 + (i + 0.5 + a) * du, v0 + (j + 0.5 + c) * dv));
      if (corners.some(([cx, cz]) => ground.landAt(cx, cz) < 0.98)) continue;
      const ys = [...corners.map(([cx, cz]) => ground.groundY(cx, cz)), ground.groundY(x, z)];
      if (Math.max(...ys) - Math.min(...ys) > 0.45) continue;
      b.at({ x, y: Math.min(...ys), z, ry: W.tilt }, (c) => {
        c.box(du - 0.1, 0.5, dv - 0.1, { y: -0.3, mat: 'earth', plain: true, noShadow: true });
        c.box(du - 1.3, 0.5, dv - 1.3, { y: -0.24, mat: 'paddy', plain: true, noShadow: true });
      });
    }
  }
}

/** 沿一条折线立一道石栏杆（望柱、栏板） */
function rail(b, pts, o) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 2));
    const ry = -Math.atan2(z1 - z0, x1 - x0);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      b.box(0.2, 1.0, 0.2, { x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, ry, ...o });
      b.box(len / n - 0.2, 0.58, 0.12, { x: x0 + (x1 - x0) * (t + 0.5 / n), y: 0.12, z: z0 + (z1 - z0) * (t + 0.5 / n), ry, ...o });
    }
  }
  const [xe, ze] = pts[pts.length - 1];
  b.box(0.2, 1.0, 0.2, { x: xe, z: ze, ...o });
}

export const beiyuan = {
  name: 'beiyuan',
  pave({ R }) {
    R.blur(1);
    R.rect(Y.x - 11, Y.z - 11, Y.x + 11, Y.z + 11);
    R.rect(Y.x - 1.6, Y.z + 11, Y.x + 1.6, Y.z + 76); // 殿南的甬路：过溪、药栏门、传妙、山口，到多子亭
    R.rect(GATE_X - 1.6, WALL_Z, GATE_X + 1.6, -22);
    R.line(GATE_X, -22, Y.x + 9, Y.z - 12, 3);
    R.line(Y.x - 11, Y.z - 4, -1262, Y.z - 6, 2.4); // 沿池北岸往溪山去的路
    R.blur(0);
  },
  build(pieces, ground) {
    // ================= 鱼跃鸢飞 =================
    pieces.phase('swyy', 0.28, 0.64);
    pieces.phase('swyy-roof', 0.56, 0.84);
    pieces.phase('swyy-now', 0.02, 0.18);
    const b = new Builder(pieces, { mat: 'stone', group: 'swyy', fate: 'rise', region: 'swYy', seed: 9701 });
    // 方楼：下层每面五间、周围廊，上层每面三间，四面开门，攒尖顶
    const R0 = 10.6;
    polyPavilion(b, pieces, Y.x, Y.z, { sides: 4, r: R0, colH: 3.7, plinth: 0.7, stories: 2, walls: 'lattice', wallBays: [5, 3], gallery: 3.0, doors: 'all', group: 'swyy', region: 'swYy' });
    const half = (R0 + 0.55) * Math.SQRT1_2;
    for (let k = 0; k < 4; k++) {
      b.at({ x: Y.x, z: Y.z, ry: (k * Math.PI) / 2 }, (c) => {
        for (let i = 0; i < 3; i++) c.box(4.2, 0.7 - (i + 1) * 0.175, 0.34, { z: half + 0.17 + i * 0.34, plain: true });
      });
    }
    yard(pieces, {
      name: 'swyy', seed: 9702, origin: [Y.x, Y.z], region: 'swYy', tilt: 0, phase: [0.28, 0.64],
      houses: [
        [{ bays: [3.0, 3.6, 3.0], deep: [2.2, 2.2], colH: 3.3, roof: 'xuanshan', doors: [1], backDoors: [1], open: true }, 0, 39, 's', 0], // 传妙：三间的门殿
        ['B', 31, -20.5, 'w', 1], // 畅观轩：东厢
        ['B', -50, -6, 's', 1], // 溪山（曲径泉声）：朝南
        [LOU, -50, 36, 'n', 1, { two: true }], // 铺翠环流：倒座，两层
        ['B', -66, 14, 'e', 0], // 西顺山房
      ],
      lang: [
        [11.2, 0, 26, 0], [26, 0, 26, -14.6], // 殿东转折的游廊，通畅观轩
        [-44.2, -4, -41, -4], [-41, -4, -41, 39], [-41, 39, -7.6, 39], // 溪山到传妙的跨溪游廊
      ],
      pavs: [[0, 72, { sides: 6, r: 2.3, colH: 3.0, plinth: 0.5 }]], // 多子亭：山口外
    });
    // 小溪上的桥、药栏门（一道矮木篱，当中一座小门）
    flatBridge(b, Y.x, 31, { ry: Math.PI / 2, len: 7, w: 2.6, kind: 'wood', group: 'swyy', region: 'swYy' });
    b.at({ x: Y.x, z: 39.5 }, (c) => {
      const o = { mat: 'woodBare', plain: true, noShadow: true };
      for (const s of [-1, 1]) {
        c.box(0.2, 2.5, 0.2, { x: s * 1.3, ...o });
        for (let i = 0; i < 9; i++) c.box(0.1, 1.15, 0.1, { x: s * (2.2 + i * 1.3), ...o });
        for (const yy of [0.35, 0.95]) c.box(11.6, 0.08, 0.06, { x: s * 7.2, y: yy, ...o });
      }
      c.box(3.1, 0.16, 0.26, { y: 2.5, ...o });
      c.box(3.4, 0.1, 0.5, { y: 2.66, ...o });
    });
    // 小池北岸、东岸的瓶式曲栏，一直到溪山殿前
    rail(b, [[-1237.5, 21], [-1237.2, 9], [-1240, 2.5], [-1246.5, -1.8], [-1255, 0.2], [-1260.2, 6]], { mat: 'marble', plain: true, noShadow: true });

    // 北墙的一段：盛时大城砖，今天是 1995 年复建的虎皮石墙；大北门（北楼门）
    pieces.phase('swyyl', 0.2, 0.55);
    const bw = new Builder(pieces, { mat: 'brick', group: 'swyyl', fate: 'rise', region: 'swYy', seed: 9703 });
    for (const [fate, mat, group, gap] of [['rise', 'brick', 'swyyl', 4.6], ['rubble', 'rubbleWall', 'swyy-now', 7]]) {
      yardWall(bw, pieces, WALL[0], WALL_Z, GATE_X - gap, WALL_Z, { h: 3.4, mat, group, t: 0.7, fate });
      yardWall(bw, pieces, GATE_X + gap, WALL_Z, WALL[1], WALL_Z, { h: 3.4, mat, group, t: 0.7, fate });
    }
    b.at({ x: GATE_X, z: WALL_Z }, (c) => {
      const brick = { mat: 'brick', group: 'swyy', plain: true };
      for (const s of [-1, 1]) c.box(3.0, 4.6, 5.6, { x: s * 3.1, ...brick });
      c.box(3.2, 1.3, 5.6, { y: 3.3, ...brick });
      c.box(9.6, 0.5, 6.0, { y: 4.6, mat: 'stone', group: 'swyy', plain: true });
      for (const s of [-1, 1]) c.box(9.2, 0.9, 0.4, { y: 5.1, z: s * 2.7, ...brick, noShadow: true });
      c.at({ y: 5.1 }, (q) => hall(q, pieces, { group: 'swyy', bays: [2.0, 2.6, 2.0], deep: [2.8], colH: 2.5, plinth: 0.15, out: 0.3, roof: 'xieshan', rows: 4, tile: 0.4, paint: 'su', lattice: 1, doors: [1], backDoors: [1], stairs: [] }));
    });

    // ================= 北远山村 =================
    yard(pieces, {
      name: 'swby', seed: 9711, origin: [B0.x, B0.z], region: 'swBy', tilt: W.tilt, phase: [0.3, 0.66],
      houses: [
        [H2, 56, -5.5, 's', 0, { ...BARE, roofMat: 'rubbleWall', ridgeMat: 'rubbleWall' }], // 兰野：两间，石板顶
        [H3, 56, -21, 's', 0, BARE], // 绘雨精舍：兰野后面小院的正房
        [H1, 47, -14, 'e', 0, BARE], // 院里的小西屋
        [H3, 33, -8, 's', 0, BARE], // 水村图：从岸边退后几尺
        [LOU, 10, -8.5, 's', 0, { two: true, ...BARE }], // 皆春阁
        [H1, 1.2, -6.5, 's', 0, THATCH], [H1, 18.8, -6.5, 's', 0, THATCH], // 阁左右两座茅草顶的小房子
        [LOU, 10, -23, 's', 0, { two: true, ...BARE }], // 稻凉楼
        [LOU, -16, -9, 's', 0, { two: true, ...BARE }], // 涉趣楼
        [H3, -38, -9, 's', 0, BARE], // 湛虚书屋
        // 南岸对着的几座
        [H2, 22, 25, 'n', 0, BARE],
        [H3, -4, 27, 'n', 0, BARE],
        [H2, -32, 26, 'n', 0, THATCH],
        // 东北沿北墙的一组（耕云堂另搭在土山上）：湛虚翠轩、若帆之阁（两层）
        [H3, 34, -118, 's', 0],
        [LOU, -14, -118, 's', 0, { two: true }],
      ],
      walls: [[49, -11.5, 49, -9.5], [49, -9.5, 62.5, -9.5], [62.5, -9.5, 62.5, -26.5], [44.5, -26.5, 62.5, -26.5], [44.5, -26.5, 44.5, -18]], // 绘雨精舍的小院
      wall: { h: 1.9 },
      extra(c) {
        const wd = { mat: 'woodBare', plain: true, group: 'swby' };
        // 兰野的前廊跨在水上：一块木平台、几根桩
        c.box(8.4, 0.16, 4.2, { x: 56, y: 0.3, z: 1.2, ...wd });
        for (const dx of [-3.6, 0, 3.6]) for (const dz of [0, 2.9]) c.box(0.22, 2.2, 0.22, { x: 56 + dx, y: -1.9, z: dz, ...wd, noShadow: true });
        // 石垣：村东头的一道虎皮石矮墙
        c.box(0.7, 1.5, 24, { x: 70, z: -13, mat: 'rubbleWall', plain: true, group: 'swby' });
        c.box(7, 1.5, 0.7, { x: 66.5, z: -1, mat: 'rubbleWall', plain: true, group: 'swby' });
        // 皆春阁前的码头：几步石阶下到水边
        for (let i = 0; i < 4; i++) c.box(5, 0.22, 0.6, { x: 10, y: 0.1 - i * 0.2, z: -1.6 + i * 0.6, mat: 'stone', plain: true, group: 'swby', noShadow: true });
        // 村里的竹篱
        for (const [u0, u1, v] of [[24, 44, -2.6], [-48, -26, -3.2]]) {
          for (let u = u0; u <= u1; u += 1.2) c.box(0.08, 1.0, 0.08, { x: u, z: v, ...wd, noShadow: true });
          c.box(u1 - u0, 0.06, 0.05, { x: (u0 + u1) / 2, y: 0.75, z: v, ...wd, noShadow: true });
        }
      },
    });
    // 观音庵：八角攒尖的殿、两座悬山的配殿、随墙的小歇山门，暗红的围墙
    yard(pieces, {
      name: 'swby', seed: 9712, origin: [B0.x, B0.z], region: 'swBy', tilt: W.tilt, phase: [0.3, 0.66],
      houses: [
        [{ bays: [2.8, 2.8], deep: [3.6], colH: 2.8, roof: 'xuanshan', doors: [0] }, -75.5, -13, 'e', 0],
        [{ bays: [2.8, 2.8], deep: [3.6], colH: 2.8, roof: 'xuanshan', doors: [0] }, -56.5, -13, 'w', 0],
        [{ bays: [3.0], deep: [2.6], colH: 2.9, roof: 'xieshan', doors: [0], backDoors: [0], over: 1.0 }, -66, -4, 's', 0, { plinth: 0.3 }],
      ],
      pavs: [[-66, -19, { sides: 8, r: 3.3, colH: 3.3, plinth: 0.6, walls: true }]],
      walls: ringWall(-81, -27, -51, -4, [['s', -66, 4.4]]),
      wall: { mat: 'redwall', h: 2.6 },
    });
    // 关帝庙：湛虚翠轩东面"数十武"
    yard(pieces, {
      name: 'swby', seed: 9713, origin: [B0.x, B0.z], region: 'swBy', tilt: W.tilt, phase: [0.3, 0.66],
      houses: [[H3, 62, -116, 's', 0]],
      walls: ringWall(53, -124, 71, -104, [['s', 62, 3]]),
      wall: { mat: 'redwall', h: 2.4 },
    });
    // 耕云堂：靠北墙的小土山上，三间
    const bg = new Builder(pieces, { mat: 'stone', group: 'swby', fate: 'rise', region: 'swBy', seed: 9716 });
    const gy = Math.min(...[[-6, -4], [6, -4], [-6, 4], [6, 4], [0, 0]].map(([dx, dz]) => pieces.groundY(GENG[0] + dx, GENG[1] + dz)));
    bg.at({ x: GENG[0], y: gy - 0.1, z: GENG[1], ry: W.tilt }, (q) => {
      q.box(13.6, 1.4, 9.6, { y: -1.0, mat: 'rubbleWall', plain: true });
      q.at({ y: 0.4 }, (h) => hall(h, pieces, { group: 'swby', plinth: 0.4, out: 0.8, rows: 5, tile: 0.46, paint: 'su', lattice: 1, stairs: [{ side: 's', at: 0, w: 3.2 }], ...H3 }));
    });
    // 村北的稻田（"禾疇彌望"）
    paddies(pieces, ground, [-50, -64, 66, -34], 9, 2, 9714);
    // 河上的木桥：村里通南岸
    const [bx, bz] = at(-25, 7);
    flatBridge(bg, bx, bz, { ry: Math.PI / 2 + W.tilt, len: 17, w: 2.6, kind: 'wood', group: 'swby', region: 'swBy' });
  },
};
