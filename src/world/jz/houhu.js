import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { J } from './layout.js';
import { buildCompound, houseRect, twoStorey, zigzagBridge, polyPavilion, flatBridge } from './compound.js';
import { hall } from './hall.js';
import { TYPES, taihuStone } from './jiuzhou.js';
import { makeBamboo, makePeonies } from './reeds.js';

/**
 * 后湖一圈的八座岛（九州清晏以外）。
 * 共同的依据：岛和河汊的位置照卫星影像量（树冠下的边界 ±10 米；开放街道地图上八座岛的地名点都落在这一圈上）；
 * 每座岛有哪些房子、几间、谁在谁的哪一边照《日下旧闻考》卷八十、八十一（引文见各岛）；样子照《圆明园四十景图》各页；
 * 每座房子的确切位置、大小是推定的（除坦坦荡荡的金鱼池，这一带没有找到单体的实测尺寸）。
 */
export const ISLANDS = [];
// 每座岛：id、name、box（院子的范围 [x0, z0, x1, z1]）、houses（[类型, x, z, 朝向, 棂心, 另给的参数, 名字]，同 compound.js）、
// walls、lang、rocks、trees（按位置种的院中树 [x, z, 'pine'|'broadleaf']）、extra(b, pieces)、
// openToday（今天清理出来、不长树的遗址范围）、paths（院中甬路 [x, z0, z1]）、avoid（不补种院中树的框）
// 八座岛按方位合成三个包围球（北、东、西）：同一种房子在一片里只画一批；各岛各一个的话，批次多出一倍多
const REG = { sxtg: 'hhN', cypu: 'hhN', btsy: 'hhN', trth: 'hhE', lyky: 'hhE', xhcg: 'hhW', ttdd: 'hhW', rghj: 'hhW' };
const isle = (o) => ISLANDS.push({ walls: [], lang: [], rocks: [], trees: [], paths: [], avoid: [], reg: REG[o.id], ...o });

// ---------------- 上下天光（湖北，偏西）----------------
// 文：「慈雲普護之西臨湖，有樓上下各三楹，為上下天光，左右各有六方亭，後為平安院」；诗序「垂虹駕湖，蜿蜒百尺，修欄夾翼，中為廣亭」。
//     端木泓文：楼下五间、进深三间，楼上三间卷棚歇山敞宇；岛的中后部土山环抱，山谷里的小屋统称平安院
// 画：临湖的两层楼，楼前平台伸进湖里；一道红栏曲桥贴岸往西，中段一座广亭；两头各一座六角亭
isle({
  id: 'sxtg', name: '上下天光', seed: 1411, box: [-1515, 645, -1440, 748],
  houses: [
    ['A', -1480, 712, 's', 1, { roof: 'xuanshan' }, '平安院'],
    ['B', -1497, 700, 'e', 0, { roof: 'xuanshan' }, '平安院'],
    ['B', -1463, 700, 'w', 0, { roof: 'xuanshan' }, '平安院'],
  ],
  rocks: [[-1452, 735, 2.6, 5], [-1506, 722, 2.4, 4]],
  trees: [[-1490, 726, 'broadleaf'], [-1468, 727, 'broadleaf']],
  extra(b, pieces) {
    const o = { group: 'sxtgl', region: 'hhN', plain: true };
    // 上下天光楼：楼下五间，楼上三间敞宇；前面伸进湖里的平台架在桩上
    twoStorey(b, pieces, -1470, 744, { group: 'sxtg', region: 'hhN', bays: [3.0, 3.4, 3.6, 3.4, 3.0], deep: [1.3, 4.6, 1.3], upBays: [3.4, 3.8, 3.4], upOpen: true, lattice: 2, stairs: [] });
    b.box(22, 0.3, 9, { x: -1470, y: -0.1, z: 753.5, mat: 'paving', ...o });
    for (let i = 0; i < 5; i++) for (const zz of [750, 757.5]) b.box(0.3, 2.3, 0.3, { x: -1479 + i * 4.5, y: -2.3, z: zz, mat: 'wood', ...o });
    // 往西：蜿蜒的平桥，中段一座广亭（方亭），西头一座六角亭
    zigzagBridge(b, [[-1481, 757], [-1486, 764], [-1493.5, 763]], { group: 'sxtgl', region: 'hhN' });
    b.at({ x: -1497, z: 763, region: 'hhN' }, (c) => {
      c.box(7, 0.25, 7, { y: 0.15, mat: 'paving', plain: true, group: 'sxtgl' });
      for (const s of [-1, 1]) for (const t of [-1, 1]) c.box(0.3, 2.4, 0.3, { x: s * 3, y: -2.25, z: t * 3, mat: 'wood', plain: true, group: 'sxtgl' });
      c.at({ y: 0.4 }, (t) => hall(t, pieces, { ...TYPES.P, bays: [4.2], deep: [4.2], group: 'sxtg', plinth: 0.1, out: 0.3, rows: 5, tile: 0.46, paint: 'su', stairs: [] }));
    });
    zigzagBridge(b, [[-1500.5, 763], [-1504, 768.5]], { group: 'sxtgl', region: 'hhN' });
    polyPavilion(b, pieces, -1506, 772, { sides: 6, r: 2.0, colH: 2.9, group: 'sxtg', region: 'hhN', plinth: 0.9, y: -0.6 });
    // 往东：一段平桥，东头一座六角亭
    zigzagBridge(b, [[-1459, 757], [-1453, 764], [-1448, 763]], { group: 'sxtgl', region: 'hhN' });
    polyPavilion(b, pieces, -1444, 765, { sides: 6, r: 2.0, colH: 2.9, group: 'sxtg', region: 'hhN', plinth: 0.9, y: -0.6 });
  },
});

// ---------------- 慈云普护（湖北，正中）----------------
// 文：「碧桐書院之西為慈雲普護，前殿南臨後湖，三楹，為歡喜佛場；其北樓宇三楹，有慈雲普護額，上奉觀音大士，下祀關聖帝君；東偏為龍王殿」；
//     御制词序「有樓三層，刻漏鐘表在焉……其傍為道士廬……渡橋即為上下天光」
// 画：临湖一排房子、一座藤萝架；后面一座三层的楼阁（钟楼，红柱，宝顶）；西边一座桥
isle({
  id: 'cypu', name: '慈云普护', seed: 1421, box: [-1428, 645, -1338, 748],
  houses: [
    ['D', -1385, 737, 's', 2, {}, '欢喜佛场'],
    ['B', -1356, 722, 's', 0, {}, '龙王殿'],
    ['B', -1412, 732, 'e', 0, { roof: 'xuanshan' }, '道士庐'],
  ],
  walls: [[-1424, 723, -1424, 688], [-1424, 688, -1346, 688], [-1346, 688, -1346, 712]],
  rocks: [[-1366, 742, 2, 4]],
  trees: [[-1372, 700, 'pine'], [-1398, 724, 'broadleaf']],
  extra(b, pieces) {
    // 北面的楼宇三楹：上层供观音，下层祀关帝
    twoStorey(b, pieces, -1385, 712, { group: 'cypu', region: 'hhN', bays: [3.2, 3.6, 3.2], deep: [1.2, 4.8, 1.2], lattice: 2 });
    // 三层的钟楼（"刻漏钟表在焉"）；画上是红柱的多角楼阁。六角是百科一说，层高推定
    polyPavilion(b, pieces, -1410, 703, { sides: 6, r: 2.6, colH: 3.6, group: 'cypu', region: 'hhN', plinth: 0.9, stories: 3, walls: true });
    // 湖边的船形亭（画上临湖一座船样的小榭，2026 年 12 月补；大小、样子示意）：石船身一半探进湖里，上面一座敞亭
    b.at({ x: -1360, z: 750, region: 'hhN' }, (c) => {
      const k = { mat: 'stone', group: 'cypu', plain: true };
      c.box(9, 1.5, 3.8, { y: -1.3, ...k });
      c.box(2.7, 1.5, 2.7, { x: 4.5, y: -1.3, ry: Math.PI / 4, ...k }); // 船头收尖
      c.box(1.2, 1.5, 3.2, { x: -4.9, y: -1.3, ...k });
    });
    polyPavilion(b, pieces, -1361, 750, { sides: 4, r: 2.0, colH: 2.7, group: 'cypu', region: 'hhN', plinth: 0.05, y: 0.2 });
  },
});

// ---------------- 碧桐书院（湖东北）----------------
// 文：「由五福堂渡河而北，山阜旋繞，內為碧桐書院，前宇三楹，正殿五楹，後照殿五楹，其西巖石上為雲岑亭」；诗序「前接平橋，環以帶水，庭左右修梧數本」
isle({
  id: 'btsy', name: '碧桐书院', seed: 1431, box: [-1320, 645, -1225, 722],
  houses: [
    ['G', -1276, 713, 's', 3, {}, '前宇'],
    ['F', -1276, 695, 's', 1, {}, '碧桐书院'],
    ['A', -1276, 673, 's', 2, {}, '后照殿'],
  ],
  walls: [[-1296, 713, -1281.6, 713], [-1270.4, 713, -1256, 713], [-1296, 713, -1296, 661], [-1256, 713, -1256, 661], [-1296, 661, -1256, 661]],
  lang: [[-1286, 690, -1286, 678], [-1266, 690, -1266, 678]],
  rocks: [[-1243, 700, 2.4, 4]],
  trees: [[-1288, 704, 'broadleaf'], [-1264, 704, 'broadleaf'], [-1288, 685, 'broadleaf'], [-1264, 685, 'broadleaf']], // 庭左右的梧桐
  paths: [[-1276, 662, 712]],
  extra(b, pieces) {
    // 云岑亭：院西岩石上的一座方亭
    polyPavilion(b, pieces, -1309, 676, { sides: 4, r: 1.9, colH: 2.8, group: 'btsy', region: 'hhN', plinth: 0.5, y: pieces.groundY(-1309, 676) - 0.2 });
    // 岩石西面挂下来的一道小瀑布，落进石下的小池（画上有；2026 年 12 月补，大小、位置示意。小池今天没有，attach 里盖平）
    const stones = [0, 1, 2].map((k) => pieces.geo(`jz-taihu-${k}`, () => taihuStone(5 + k * 13)));
    b.at({ x: -1317.5, z: 676, region: 'hhN' }, (c) => {
      const top = pieces.groundY(-1314, 676);
      for (let i = 0; i < 6; i++) c.add(stones[i % 3], { x: 1.2 + (i % 2) * 0.6, y: -0.4 + i * 0.7, z: -2.2 + (i % 3) * 2.2, sx: 1.8, sy: 1.5, sz: 1.8, ry: i * 1.3, mat: 'taihu', group: 'btsy' });
      c.box(0.12, top + 0.6, 1.4, { x: 0.6, y: -0.5, mat: 'glass', group: 'btsy', plain: true, noShadow: true }); // 水帘
    });
  },
});

// ---------------- 天然图画（湖东）----------------
// 文：「池西北方樓為天然圖畫，樓北為朗吟閣，又北為竹薖樓，東為五福堂五楹，堂後迤北殿五楹為竹深荷淨，其東南為靜知春事佳」；
//     诗序「庭前修篁萬竿與雙桐相暎……西為高樓，折而南翼以重榭」；王琳等文：主楼南向方楼、卷棚歇山；岛南的水池和小岛道光年间填平
// 画：池子在前，池中小岛上几株松；池西北临湖的高台上起楼；当中五间正殿、白粉墙；东半边一大片竹林
export const TRTH = { pond: [-1292, 838, -1254, 872] };
isle({
  id: 'trth', name: '天然图画', seed: 1441, box: [-1300, 745, -1208, 880],
  houses: [
    ['F', -1258, 820, 's', 1, {}, '五福堂'],
    ['A', -1252, 794, 's', 2, {}, '竹深荷净'],
    ['D', -1226, 850, 's', 1, {}, '静知春事佳'],
  ],
  walls: [[-1272, 808, -1244, 808], [-1272, 808, -1272, 832], [-1244, 808, -1244, 832]],
  rocks: [[-1273, 854, 2.6, 7]], // 池中的小岛：一堆湖石，上面一株松
  trees: [[-1265, 832, 'broadleaf'], [-1251, 832, 'broadleaf'], [-1273, 854, 'pine']], // 双桐；池中岛上的松
  avoid: [[-1246, 828, -1212, 876], [-1244, 760, -1212, 800]], // 竹林
  extra(b, pieces) {
    const o = { group: 'trthl', region: 'hhE' };
    // 天然图画：池西北的方楼（两层，南向，卷棚歇山）
    twoStorey(b, pieces, -1285, 826, { group: 'trth', region: 'hhE', bays: [3.0, 3.4, 3.0], deep: [1.2, 5.0, 1.2], lattice: 2, top: 'xieshan' });
    // 朗吟阁：楼北临湖的高台上（条石台，三米来高），两层，面朝后湖
    b.box(18, 3.0, 15, { x: -1287, y: -0.2, z: 800, mat: 'stoneAshlar', ...o });
    for (let i = 0; i < 9; i++) b.box(3.2, 3.0 * (1 - (i + 1) / 10), 0.32, { x: -1287, y: -0.2, z: 807.5 + 0.32 * (i + 0.5), mat: 'stone', plain: true, ...o });
    b.at({ x: -1287, y: 2.8, z: 799, region: 'hhE' }, (c) => twoStorey(c, pieces, 0, 0, { group: 'trth', region: 'hhE', ry: -Math.PI / 2, bays: [2.9, 3.4, 2.9], deep: [1.2, 4.6, 1.2], lattice: 1, stairs: [] }));
    // 竹薖楼：再往北，两层五间
    twoStorey(b, pieces, -1283, 772, { group: 'trth', region: 'hhE', bays: [3.0, 3.3, 3.5, 3.3, 3.0], deep: [1.3, 5.0, 1.3], lattice: 1 });
    // 池子四周一圈条石岸
    const [x0, z0, x1, z1] = TRTH.pond;
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) {
      const len = Math.hypot(bx - ax, bz - az);
      b.at({ x: (ax + bx) / 2, z: (az + bz) / 2, ry: -Math.atan2(bz - az, bx - ax), region: 'hhE' }, (c) => c.box(len + 0.8, 1.6, 0.8, { y: -1.5, mat: 'stoneAshlar', ...o }));
    }
  },
});

// ---------------- 镂月开云（湖东南，两道河之间的窄岛）----------------
// 文：「鏤月開雲在富春樓之後，即紀恩堂，北為御蘭芬」；诗序「殿以香楠為材，覆二色瓦，煥若金碧，前植牡丹數百本，後列古松」
// 画：正殿是蓝琉璃瓦顶（"二色瓦"：这里做成蓝瓦黄脊），坐在高台上，殿前一层层的牡丹台；殿后白墙里一进院子；西北山上一座八角亭
isle({
  id: 'lyky', name: '镂月开云', seed: 1451, box: [-1240, 898, -1208, 1000],
  houses: [
    ['F', -1224, 960, 's', 2, { roofMat: 'tileBlue', ridgeMat: 'glazeYellow', plinth: 1.2, colH: 3.9 }, '纪恩堂'],
    ['A', -1224, 932, 's', 1, {}, '御兰芬'],
    ['B', -1224, 913, 's', 0, {}, '养素书屋'],
  ],
  walls: [[-1238, 948, -1233.2, 948], [-1214.8, 948, -1210, 948], [-1238, 948, -1238, 905], [-1210, 948, -1210, 905], [-1238, 905, -1210, 905]],
  trees: [[-1233, 946, 'pine'], [-1215, 946, 'pine'], [-1233, 922, 'pine']], // 殿后的古松
  paths: [[-1224, 915, 946]],
  avoid: [[-1238, 964, -1210, 996]], // 殿前的牡丹台
  extra(b, pieces) {
    // 殿前三层牡丹台：条石砌的矮台，一层比一层低（台上的牡丹没有做）
    for (let i = 0; i < 3; i++) {
      const z = 972 + i * 7;
      b.box(26 - i * 2, 1.05 - i * 0.3, 5.5, { x: -1224, y: 0, z, mat: 'stoneAshlar', group: 'lykyl', region: 'hhE' });
      b.box(25.4 - i * 2, 0.05, 5, { x: -1224, y: 1.05 - i * 0.3, z, mat: 'earth', plain: true, group: 'lykyl', region: 'hhE', noShadow: true });
    }
    polyPavilion(b, pieces, -1236, 906, { sides: 8, r: 2.0, colH: 2.9, group: 'lyky', region: 'hhE', plinth: 0.6, stories: 2 });
  },
});

// ---------------- 杏花春馆（湖西北）----------------
// 文：「上下天光之西，折而南，度橋為杏花春館，西北為春雨軒，軒西為杏花村，村南為磵壑餘清，春雨軒後東為鏡水齋，西北室為抑齋，又西為翠微堂」；
//     诗序「矮屋疎籬，東西參錯，環植文杏」；景内一座重檐四方亭挂"杏花春馆"匾，菜畦旁一口井；贺艳文：岛四面环山、中间为谷
isle({
  id: 'xhcg', name: '杏花春馆', seed: 1461, box: [-1632, 712, -1540, 812],
  houses: [
    ['F', -1600, 748, 's', 1, { roof: 'xuanshan' }, '春雨轩'],
    ['B', -1621, 752, 's', 0, { roof: 'xuanshan' }, '杏花村'],
    ['B', -1624, 768, 'e', 0, { roof: 'xuanshan' }, '杏花村'],
    ['D', -1619, 792, 's', 0, {}, '涧壑余清'],
    ['A', -1580, 727, 's', 1, { roof: 'xuanshan' }, '镜水斋'],
    ['B', -1611, 727, 's', 0, { roof: 'xuanshan' }, '抑斋'],
  ],
  walls: [[-1610, 740, -1592, 740]],
  rocks: [[-1560, 760, 2.2, 4]],
  trees: [[-1570, 760, 'broadleaf'], [-1590, 790, 'broadleaf'], [-1560, 785, 'broadleaf'], [-1600, 770, 'broadleaf'], [-1575, 800, 'broadleaf']], // 文杏
  extra(b, pieces) {
    // 杏花春馆：重檐四方亭
    polyPavilion(b, pieces, -1578, 773, { sides: 4, r: 2.4, colH: 3.2, group: 'xhcg', region: 'hhW', plinth: 0.6, stories: 2 });
    // 菜畦旁的井：一圈石井栏
    b.at({ x: -1566, z: 790, region: 'hhW' }, (c) => {
      for (let i = 0; i < 4; i++) c.box(1.6, 0.6, 0.28, { ry: (i * Math.PI) / 2, x: Math.sin((i * Math.PI) / 2) * 0.66, z: Math.cos((i * Math.PI) / 2) * 0.66, mat: 'stone', group: 'xhcgl' });
    });
    // 翠微堂：再往西
    b.at({ x: -1630, z: 735, ry: Math.PI / 2, region: 'hhW' }, (c) => hall(c, pieces, { ...TYPES.B, group: 'xhcg', plinth: 0.45, out: 0.8, rows: 5, tile: 0.46, paint: 'su', roof: 'xuanshan', stairs: [{ side: 's', at: 0, w: 3.2 }] }));
  },
});

// ---------------- 坦坦荡荡（湖西）----------------
// 文：「杏花春館之西，度碧瀾橋為坦坦蕩蕩，三楹，前宇為素心堂，後宇為光風霽月堂，東北為知魚亭，又東北為萃景齋，西北為雙佳齋」；
//     诗序「鑿池為魚樂國，池周舍下，錦鱗數千頭」。
// 考古（北京市文物研究所 2002–2004 年发掘，报告 2023 年出版）：金鱼池总长东西 68.75 米、南北 44.8 米；北边两池各 31.76 × 16.94 米，
//     南池 69.24 × 25.7 米，深 3.02 米；三池之间是五间的光风霁月敞厅；东北角曲尺形游廊和方亭的桩；池北紧邻驳岸和碧澜桥。
// 位置：整个池子的外框照卫星影像上的外圈石边定（东西 -1597…-1528，北边 865、南边 909），三个池子在框里怎么摆照报告推定：
//     北边两池之间留五米多宽的一道，北面的石砌甬道正对着它，光风霁月敞厅南北向架在这一道上
export const TAN = {
  nw: [-1597, 864, -1565.2, 880.9],
  ne: [-1560, 864, -1528.2, 880.9],
  s: [-1597.5, 883.1, -1528.3, 908.8],
  causeway: [-1565, 852, -1560, 864],
};
isle({
  id: 'ttdd', name: '坦坦荡荡', seed: 1471, box: [-1606, 856, -1522, 948],
  houses: [
    ['D', -1562.5, 918, 'n', 2, {}, '坦坦荡荡'],
    ['C', -1562.5, 934, 's', 1, {}, '素心堂'],
    ['P', -1532, 859.5, 's', 0, {}, '知鱼亭'],
    ['B', -1530, 926, 'w', 0, {}, '萃景斋'],
    ['B', -1597, 926, 'e', 0, {}, '双佳斋'],
  ],
  lang: [[-1601, 862, -1601, 910], [-1525, 864, -1525, 910], [-1545, 860.5, -1535.5, 860.5]],
  rocks: [[-1585, 940, 2.4, 5], [-1540, 942, 2, 4], [-1603, 858, 1.8, 3]],
  avoid: [[-1602, 860, -1523, 912]], // 池子和池边
  openToday: [[-1604, 850, -1524, 914]], // 今天发掘、整理出来的那一片不长树
  extra(b, pieces) {
    // 光风霁月：五间敞厅，南北向架在北边两池之间
    b.at({ x: -1562.6, z: 872.5, ry: Math.PI / 2, region: 'hhW' }, (c) => hall(c, pieces, {
      group: 'ttdd', bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [4.0], colH: 3.4, plinth: 0.5, out: 0.3, roof: 'xieshan',
      doors: [0, 1, 2, 3, 4], backDoors: [0, 1, 2, 3, 4], open: true, sideWalls: false, over: 1.1, rows: 6, tile: 0.46, paint: 'su', stairs: [],
    }));
  },
});

// ---------------- 茹古涵今（湖西南）----------------
// 文：「坦坦蕩蕩之南為茹古涵今，五楹，南向，其後方殿為韶景軒，四面各五楹，韶景軒前東為茂育齋，西為竹香齋，又北為靜通齋」；
//     诗序「繚以曲垣，綴以周廊，邃館明窗，牙籤萬軸」（藏书读书的地方）；赵晓燕等文：韶景轩是"四方大亭"，乾隆四年建成
isle({
  id: 'rghj', name: '茹古涵今', seed: 1481, box: [-1606, 964, -1520, 1040],
  houses: [
    ['F', -1562, 1027, 's', 1, {}, '茹古涵今'],
    ['B', -1539, 1007, 'w', 1, {}, '茂育斋'],
    ['B', -1585, 1007, 'e', 1, {}, '竹香斋'],
    ['A', -1562, 973, 's', 0, {}, '静通斋'],
  ],
  walls: [[-1598, 1036, -1571.2, 1036], [-1552.8, 1036, -1526, 1036], [-1598, 1036, -1598, 966], [-1526, 1036, -1526, 966], [-1598, 966, -1526, 966]],
  lang: [[-1594.5, 1020, -1594.5, 978], [-1529.5, 1020, -1529.5, 978]],
  avoid: [[-1575, 985, -1549, 1013]],
  openToday: [[-1590, 964, -1525, 1040]], // 今天这一片是空地（卫星影像上一片黄土）
  extra(b, pieces) {
    // 韶景轩：方殿，四面各五楹（四方大亭）
    b.at({ x: -1562, z: 999, region: 'hhW' }, (c) => hall(c, pieces, {
      group: 'rghj', bays: [1.4, 3.4, 3.7, 3.4, 1.4], deep: [1.4, 3.4, 3.7, 3.4, 1.4], colH: 4.0, plinth: 0.8, out: 1.0, roof: 'xieshan', ring: true,
      doors: [0, 1, 2], backDoors: [1], over: 1.4, rows: 8, tile: 0.46, paint: 'su', lattice: 2,
      stairs: [{ side: 's', at: 0, w: 4 }, { side: 'n', at: 0, w: 3 }],
    }));
  },
});

/** 坦坦荡荡今天的遗迹：三个池子的石砌池帮（今天还在）、干的池底、北面的石砌甬道 */
function tanRuins(b) {
  const o = { group: 'hh-now', plain: true };
  for (const k of ['nw', 'ne', 's']) {
    const [px0, pz0, px1, pz1] = TAN[k];
    // 池帮：条石砌的，今天还在（两个时代都有）
    const wall = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      b.at({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) }, (c) => c.box(len + 0.9, 2.3, 0.9, { y: -2.0, mat: 'stoneAshlar', fate: 'survive', ...o, plain: false }));
    };
    wall(px0, pz0 - 0.45, px1, pz0 - 0.45);
    wall(px0, pz1 + 0.45, px1, pz1 + 0.45);
    wall(px0 - 0.45, pz0, px0 - 0.45, pz1);
    wall(px1 + 0.45, pz0, px1 + 0.45, pz1);
    // 今天池底是干的：铺一层碎石（面在水面之上一点，把水盖住；复原时撤掉，池里是水）
    b.box(px1 - px0, 0.3, pz1 - pz0, { x: (px0 + px1) / 2, y: -0.62, z: (pz0 + pz1) / 2, mat: 'siteFill', fate: 'rubble', ...o, noShadow: true });
  }
  // 北面一条石砌甬道，通到河上的碧澜桥（今天还在）
  const [cx0, cz0, cx1, cz1] = TAN.causeway;
  b.box(cx1 - cx0, 0.3, cz1 - cz0, { x: (cx0 + cx1) / 2, y: -0.1, z: (cz0 + cz1) / 2, mat: 'paving', fate: 'survive', ...o });
}

export const houhu = {
  islands: ISLANDS,
  pave({ R, B }) {
    R.blur(1.5);
    for (const I of ISLANDS) for (const h of I.houses) {
      const [x0, z0, x1, z1] = houseRect(h, 1.2);
      R.rect(x0, z0, x1, z1);
    }
    for (const I of ISLANDS) for (const [x, z0, z1] of I.paths) R.rect(x - 1.6, z0, x + 1.6, z1);
    R.blur(0);
    // 今天：九州景区里一圈环湖的小路（示意）
    B.blur(2);
    B.line(-1520, 760, -1520, 935, 2.4);
    B.line(-1296, 765, -1296, 930, 2.4);
    B.line(-1500, 742, -1320, 742, 2.4);
    B.blur(0);
  },
  // 天然图画岛南的池子：道光年间已经填平，今天是平地 —— 盖一层和四周一样的地面，复原时沉下去
  attach(group, ground) {
    const [x0, z0, x1, z1] = TRTH.pond;
    const g = new THREE.PlaneGeometry(x1 - x0 + 1, z1 - z0 + 1).rotateX(-Math.PI / 2);
    this.fill = new THREE.Mesh(g, ground.fillMaterial());
    this.fill.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2);
    this.fill.receiveShadow = true;
    group.add(this.fill);
    // 碧桐书院岩下的小池（今天没有）
    this.fill2 = new THREE.Mesh(new THREE.PlaneGeometry(10, 15).rotateX(-Math.PI / 2), ground.fillMaterial());
    this.fill2.position.set(-1319.5, 0.03, 676);
    this.fill2.receiveShadow = true;
    group.add(this.fill2);
    // 天然图画庭前的竹林（"修篁萬竿"）
    this.bamboo = makeBamboo([-1246, 828, -1212, 876], 70, ground.groundY, () => false);
    const b2 = makeBamboo([-1244, 760, -1212, 800], 40, ground.groundY, () => false);
    this.bamboo2 = b2;
    group.add(this.bamboo, b2);
    // 镂月开云殿前三层牡丹台上的牡丹（"前植牡丹數百本"）
    const pts = [];
    for (let i = 0; i < 3; i++) {
      const z = 972 + i * 7;
      const top = 1.05 - i * 0.3;
      const w = 25 - i * 2;
      for (let k = 0; k < 46; k++) pts.push([-1224 + (((k * 37) % 100) / 100 - 0.5) * w, top, z + (((k * 53) % 100) / 100 - 0.5) * 4.4]);
    }
    this.peony = makePeonies(pts);
    group.add(this.peony);
  },
  setProgress(p) {
    if (this.fill) {
      const k = Math.min(1, Math.max(0, (p - 0.12) / 0.16));
      this.fill.position.y = 0.03 - k * k * (3 - 2 * k) * 2.6;
      this.fill.visible = k < 1;
      if (this.fill2) {
        this.fill2.position.y = this.fill.position.y;
        this.fill2.visible = k < 1;
      }
    }
    for (const m of [this.bamboo, this.bamboo2, this.peony]) {
      if (!m) continue;
      const k = Math.min(1, Math.max(0, (p - 0.62) / 0.3));
      m.visible = k > 0;
      m.position.y = -6.5 * (1 - k * k * (3 - 2 * k));
    }
  },
  build(pieces) {
    pieces.phase('hh-now', 0.02, 0.2);
    const bn = new Builder(pieces, { mat: 'stone', group: 'hh-now', fate: 'rubble', region: 'hhW', seed: 1401 });
    tanRuins(bn);
    // 岛与岛之间的桥。今天卫星影像上还在的几座（重修过）两个时代都有：上下天光西南角的红桥、坦坦荡荡北面的碧澜桥（石桥）和旁边的红桥、
    // 天然图画东面的桥；其余几座的位置是推定的（文献和画上岛与岛之间都有桥）
    pieces.phase('hh-br', 0.3, 0.7);
    const bb = new Builder(pieces, { mat: 'stone', group: 'hh-br', fate: 'rise', region: 'hhbr', seed: 1402 });
    flatBridge(bb, -1521, 742, { ry: 0, len: 16, group: 'hh-br', fate: 'survive' });
    flatBridge(bb, -1562.5, 851, { ry: Math.PI / 2, len: 16, w: 3.6, kind: 'stone', group: 'hh-br', fate: 'survive' }); // 碧澜桥
    flatBridge(bb, -1540, 852, { ry: Math.PI / 2, len: 16, group: 'hh-br', fate: 'survive' });
    flatBridge(bb, -1203, 776, { ry: 0, len: 16, group: 'hh-br', fate: 'survive' });
    flatBridge(bb, -1276, 733, { ry: Math.PI / 2 + 0.3, len: 15, group: 'hh-br' }); // 碧桐书院前的平桥（"前接平橋"），过河就是五福堂
    flatBridge(bb, -1222, 886, { ry: Math.PI / 2, len: 15, group: 'hh-br' }); // 天然图画—镂月开云
    flatBridge(bb, -1560, 957, { ry: Math.PI / 2, len: 14, kind: 'stone', group: 'hh-br' }); // 坦坦荡荡—茹古涵今
    flatBridge(bb, -1433, 728, { ry: 0, len: 13, kind: 'stone', group: 'hh-br' }); // 慈云普护—上下天光（"渡橋即為上下天光"）
    flatBridge(bb, -1380, 620, { ry: Math.PI / 2, len: 17, kind: 'stone', group: 'hh-br' }); // 慈云普护北面
    for (const I of ISLANDS) {
      const { b } = buildCompound(pieces, { name: I.id, seed: I.seed, houses: I.houses, walls: I.walls, lang: I.lang, rocks: I.rocks, region: I.reg });
      I.extra?.(b, pieces);
    }
  },
};
