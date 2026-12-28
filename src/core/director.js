import * as THREE from 'three';
import { L } from '../world/layout.js';

const smooth = (t) => t * t * (3 - 2 * t);

// 复原全程的运镜：从残垣前的低机位，缓缓后退升起，落在盛世全景
const KEYS = [
  { p: 0.0, pos: [-17, 2.4, 25], tgt: [1.5, 5.2, -3] },
  { p: 0.35, pos: [-23, 4.6, 34], tgt: [0.8, 5.6, -5] },
  { p: 0.7, pos: [-27, 7.2, 45], tgt: [0.2, 6.8, -7] },
  { p: 1.0, pos: [-25, 7.6, 52], tgt: [0, 7.2, -7] },
];

// 海晏堂有自己的一条：从大石蚌前的低机位后退升起，落在西立面的全景。
// 人在哪个院子按下"复原"，镜头就走哪个院子的这一条 —— 否则站在海晏堂前却被拉回大水法，看不到它长出来
const KEYS_WEST = [
  // 水池按遗址量出来有近二十米深，池尖在 x≈-184；镜头一路都退在池外，终点接近正西，和铜版画《海晏堂西面》的取景一致。
  { p: 0.0, pos: [-195, 2.8, 38.5], tgt: [-166, 3.2, 24.5] },
  { p: 0.35, pos: [-201, 5.2, 37.5], tgt: [-164, 4.2, 24.5] },
  { p: 0.7, pos: [-210, 9.2, 33.5], tgt: [-159.5, 5.0, 24.5] },
  { p: 1.0, pos: [-214, 11, 30.5], tgt: [-158, 5.0, 24.5] },
];
// 方外观：从门前桥南的低机位后退升起。镜头一直在水沟以南、通往五竹亭的那条直路东侧
const KEYS_MID = [
  { p: 0.0, pos: [-238.5, 2.4, 29.5], tgt: [-246.7, 3.4, 8.5] },
  { p: 0.35, pos: [-237.5, 3.6, 33.5], tgt: [-246.7, 4.2, 8.5] },
  { p: 0.7, pos: [-236, 5.6, 39.5], tgt: [-246.7, 5.2, 7.5] },
  { p: 1.0, pos: [-235, 6.6, 43.5], tgt: [-246.7, 5.6, 7.5] },
];
// 谐奇趣：从楼前月台上、水池边的低机位后退升起，退到湖面上空 —— 终点接近铜版画《谐奇趣南面》的取景
const KEYS_FAR = [
  { p: 0.0, pos: [-351.5, 2.4, 93], tgt: [-364, 5.5, 63.5] },
  { p: 0.35, pos: [-350.5, 4.6, 100.5], tgt: [-364, 6.2, 64.5] },
  { p: 0.7, pos: [-350, 9, 112.5], tgt: [-364, 7, 66.5] },
  { p: 1.0, pos: [-351, 12.5, 122.5], tgt: [-364, 7, 68.5] },
];
// 线法山：从山门里、山脚矮墙前的低机位后退升起 —— 终点接近铜版画《线法山正面》的取景
const KEYS_XF = [
  { p: 0.0, pos: [99, 2.2, 16.6], tgt: [144, 5.5, 14.5] },
  { p: 0.35, pos: [100, 4, 19.1], tgt: [144, 6.5, 14.1] },
  { p: 0.7, pos: [101.5, 6.2, 23.1], tgt: [144, 7.5, 13.6] },
  { p: 1.0, pos: [99.5, 7.6, 26.1], tgt: [144, 7.5, 13.1] },
];
// 中轴景区（一公里多以外，另一套坐标段）。正大光明：从殿前月台下的低机位后退升起，落在出入贤良门内的全景
const KEYS_ZD = [
  { p: 0.0, pos: [-1388, 1.9, 1181], tgt: [-1377, 4, 1150] },
  { p: 0.35, pos: [-1390, 2.6, 1183], tgt: [-1377, 4.5, 1150] },
  { p: 0.7, pos: [-1393, 4, 1185], tgt: [-1377, 5, 1150] },
  { p: 1.0, pos: [-1395, 5.2, 1187], tgt: [-1377, 5.4, 1150] },
];
// 九州清晏：从前湖南岸隔水北望，慢慢升到湖面上空 —— 接近《四十景图》"九州清晏"一页的取景
const KEYS_JZ = [
  { p: 0.0, pos: [-1392, 2.4, 1108], tgt: [-1377, 3, 1020] },
  { p: 0.35, pos: [-1394, 6, 1112], tgt: [-1377, 4, 1016] },
  { p: 0.7, pos: [-1397, 13, 1118], tgt: [-1377, 5, 1008] },
  { p: 1.0, pos: [-1399, 20, 1124], tgt: [-1377, 5, 1000] },
];
// 长春仙馆：从岛南岸隔着南面的河北望，升到河面上空 —— 和《四十景图》"长春仙馆"一页一样，从东南高处看过去
const KEYS_CC = [
  { p: 0.0, pos: [-1514, 2.3, 1198], tgt: [-1542, 4, 1140] },
  { p: 0.35, pos: [-1512, 5.5, 1203], tgt: [-1542, 4.5, 1139] },
  { p: 0.7, pos: [-1509, 12, 1212], tgt: [-1543, 4.5, 1137] },
  { p: 1.0, pos: [-1506, 19, 1220], tgt: [-1543, 4.5, 1135] },
];
// 勤政亲贤：从宫门前的低机位后退升起，落在南面高处的全景 —— 《四十景图》"勤政亲贤"一页是从西南高处看的
// 起点在南墙外、勤政殿小院的垂花门前（今天这里是那组平房的南边）
const KEYS_QZ = [
  { p: 0.0, pos: [-1262, 2.2, 1197], tgt: [-1270, 4.5, 1150] },
  { p: 0.35, pos: [-1268, 6, 1204], tgt: [-1262, 4.5, 1144] },
  { p: 0.7, pos: [-1278, 14, 1213], tgt: [-1246, 4.5, 1132] },
  { p: 1.0, pos: [-1286, 23, 1220], tgt: [-1232, 4.5, 1122] },
];
// 后湖：从九洲清晏殿北面的码头上，隔湖北望慈云普护、上下天光，慢慢升到岛的上空，一圈八座岛都收进来
const KEYS_HH = [
  { p: 0.0, pos: [-1380, 2.4, 928], tgt: [-1392, 4, 760] },
  { p: 0.35, pos: [-1381, 8, 940], tgt: [-1395, 4, 772] },
  { p: 0.7, pos: [-1383, 26, 958], tgt: [-1400, 3, 790] },
  { p: 1.0, pos: [-1385, 46, 978], tgt: [-1405, 2, 805] },
];
// 福海景区（中轴以东七百米上下）。蓬岛瑶台：从湖面上东南方贴水看三座岛，慢慢退远升高 —— 《四十景图》"蓬岛瑶台"一页是从高处俯看的
const KEYS_PD = [
  { p: 0.0, pos: [-676, 2.6, 512], tgt: [-718, 4.5, 448] },
  { p: 0.35, pos: [-672, 6, 522], tgt: [-719, 4.5, 447] },
  { p: 0.7, pos: [-666, 16, 538], tgt: [-720, 4, 446] },
  { p: 1.0, pos: [-660, 30, 556], tgt: [-721, 3, 444] },
];
// 方壶胜境：从湖湾南面的水上北望伸进水里的台基和后面的殿阁，升到湖湾上空
const KEYS_FH = [
  { p: 0.0, pos: [-520, 2.6, 135], tgt: [-528, 6, 50] },
  { p: 0.35, pos: [-519, 6, 145], tgt: [-528, 7, 46] },
  { p: 0.7, pos: [-517, 15, 158], tgt: [-528, 7, 40] },
  { p: 1.0, pos: [-515, 26, 170], tgt: [-528, 7, 34] },
];
// 长春园景区（西洋楼以南）。含经堂：从宫门前广场的低处北望宫门，往南退、升高，收进整组院落 —— 宫门前四座毡帐的基址夹在两边
const KEYS_HJ = [
  { p: 0.0, pos: [73.1, 2.4, 533.9], tgt: [66.9, 5, 454.1] },
  { p: 0.35, pos: [75.0, 6, 545.8], tgt: [66.5, 5, 449.1] },
  { p: 0.7, pos: [80.1, 20, 571.5], tgt: [65.7, 4, 439.2] },
  { p: 1.0, pos: [86.7, 42, 605.0], tgt: [65.2, 2, 432.2] },
];
// 海岳开襟：从东面的湖上贴水看圆岛，慢慢退远升高
const KEYS_HY = [
  { p: 0.0, pos: [-138, 2.6, 392], tgt: [-207, 8, 361] },
  { p: 0.35, pos: [-133, 6, 398], tgt: [-207, 8, 360] },
  { p: 0.7, pos: [-125, 18, 410], tgt: [-208, 6, 360] },
  { p: 1.0, pos: [-117, 34, 424], tgt: [-208, 4, 359] },
];
// ---- 圆明园西部景区 ----
// 万方安和：从湖东南的水面上贴水看卍字殿，慢慢退远升高
const KEYS_WF = [
  { p: 0.0, pos: [-1677, 2.2, 792], tgt: [-1696, 2.5, 728] },
  { p: 0.35, pos: [-1675, 6, 802], tgt: [-1696, 2.5, 728] },
  { p: 0.7, pos: [-1671, 16, 820], tgt: [-1696.5, 3, 728] },
  { p: 1.0, pos: [-1668, 26, 838], tgt: [-1697, 3, 728] },
];
// 鸿慈永祜：从月河桥南的草地上北望，退到东南的半空
const KEYS_AY = [
  { p: 0.0, pos: [-1953, 2.2, 398], tgt: [-1966, 6, 280] },
  { p: 0.35, pos: [-1949, 7, 403], tgt: [-1966, 6, 282] },
  { p: 0.7, pos: [-1935, 25, 415], tgt: [-1966, 5.5, 288] },
  { p: 1.0, pos: [-1918, 44, 428], tgt: [-1966, 5, 292] },
];
// 日天琳宇：从岛南头的台基前看过去，退到河对岸的半空
const KEYS_RT = [
  { p: 0.0, pos: [-1813, 2.2, 447], tgt: [-1801, 4.5, 402] },
  { p: 0.35, pos: [-1817, 6, 455], tgt: [-1801, 4.5, 402] },
  { p: 0.7, pos: [-1827, 18, 473], tgt: [-1800.5, 4, 402] },
  { p: 1.0, pos: [-1838, 30, 492], tgt: [-1800, 4, 402] },
];
// 月地云居：从月牙池北岸看过去，退到池南的半空
const KEYS_YD = [
  { p: 0.0, pos: [-1864, 2.2, 672], tgt: [-1870, 5, 606] },
  { p: 0.35, pos: [-1862, 6, 680], tgt: [-1870, 5, 606] },
  { p: 0.7, pos: [-1856, 17, 698], tgt: [-1870, 4.5, 606] },
  { p: 1.0, pos: [-1850, 28, 716], tgt: [-1870, 4, 606] },
];
// 山高水长：站在空场上东望，慢慢退远
const KEYS_SG = [
  { p: 0.0, pos: [-1790, 2.2, 1003], tgt: [-1737, 5, 988] },
  { p: 0.35, pos: [-1798, 5, 1005], tgt: [-1737, 5, 988] },
  { p: 0.7, pos: [-1817, 13, 1011], tgt: [-1737, 5, 988] },
  { p: 1.0, pos: [-1835, 22, 1016], tgt: [-1737, 5, 988] },
];
// 武陵春色：从全璧堂南面看进山坳，退到万方安和北岸的半空
const KEYS_WL = [
  { p: 0.0, pos: [-1689, 2.4, 672], tgt: [-1700, 3, 600] },
  { p: 0.35, pos: [-1686, 7, 678], tgt: [-1700, 3, 600] },
  { p: 0.7, pos: [-1675, 20, 695], tgt: [-1700, 3, 598] },
  { p: 1.0, pos: [-1664, 34, 712], tgt: [-1700, 3, 596] },
];
// 汇芳书院：从宫门南面看过去，退到东南的半空
const KEYS_HF = [
  { p: 0.0, pos: [-1772, 2.2, 298], tgt: [-1784, 3.5, 244] },
  { p: 0.35, pos: [-1768, 7, 302], tgt: [-1782, 3.5, 245] },
  { p: 0.7, pos: [-1753, 22, 314], tgt: [-1773, 3, 246] },
  { p: 1.0, pos: [-1738, 36, 326], tgt: [-1768, 3, 246] },
];
// ---- 圆明园北部景区 ----
// 濂溪乐处：从岛南岸看正殿，退到湖东南的半空
const KEYS_LX = [
  { p: 0.0, pos: [-1614, 2.4, 334], tgt: [-1620, 4, 306] },
  { p: 0.35, pos: [-1610, 7, 345], tgt: [-1620, 4, 306] },
  { p: 0.7, pos: [-1592, 20, 376], tgt: [-1618, 3.5, 306] },
  { p: 1.0, pos: [-1575, 32, 402], tgt: [-1616, 3, 306] },
];
// 文源阁：从池南看阁，退到东南的半空
const KEYS_WY = [
  { p: 0.0, pos: [-1394, 2.2, 291], tgt: [-1401, 5, 254] },
  { p: 0.35, pos: [-1393, 6, 293], tgt: [-1401, 5, 254] },
  { p: 0.7, pos: [-1386, 20, 320], tgt: [-1401, 5, 256] },
  { p: 1.0, pos: [-1380, 30, 340], tgt: [-1401, 5, 258] },
];
// 澹泊宁静：从田字房南面看过去，退到池子上空
const KEYS_DB = [
  { p: 0.0, pos: [-1398, 2.2, 516], tgt: [-1402, 3, 489] },
  { p: 0.35, pos: [-1396, 7, 524], tgt: [-1402, 3, 489] },
  { p: 0.7, pos: [-1385, 20, 545], tgt: [-1402, 3, 489] },
  { p: 1.0, pos: [-1372, 34, 562], tgt: [-1402, 3, 489] },
];
// 水木明瑟：从西南看殿和长廊，升到溪东南的半空（房子的正面朝着这边，不对着白山墙）
const KEYS_SM = [
  { p: 0.0, pos: [-1420, 2.2, 412], tgt: [-1398, 3, 394] },
  { p: 0.35, pos: [-1422, 6, 418], tgt: [-1398, 3, 394] },
  { p: 0.7, pos: [-1396, 17, 440], tgt: [-1401, 3, 394] },
  { p: 1.0, pos: [-1372, 20, 440], tgt: [-1402, 3, 394] },
];
// 映水兰香：从西南看过去，升到东南的半空
const KEYS_YS = [
  { p: 0.0, pos: [-1508, 2.2, 520], tgt: [-1496, 3, 494] },
  { p: 0.35, pos: [-1512, 7, 528], tgt: [-1496, 3, 494] },
  { p: 0.7, pos: [-1492, 18, 546], tgt: [-1499, 3, 494] },
  { p: 1.0, pos: [-1474, 24, 552], tgt: [-1501, 3, 494] },
];
// 多稼如云：从院门南面看过去，退到河南岸的半空
const KEYS_DJ = [
  { p: 0.0, pos: [-1584, 2.2, 190], tgt: [-1588, 3, 160] },
  { p: 0.35, pos: [-1582, 7, 198], tgt: [-1588, 3, 160] },
  { p: 0.7, pos: [-1572, 18, 216], tgt: [-1588, 3, 160] },
  { p: 1.0, pos: [-1562, 26, 232], tgt: [-1588, 3, 160] },
];
// ---- 舍卫城一带 ----
// 舍卫城：从城门口往北看三面城墙，退到东南的半空
const KEYS_SWC = [
  { p: 0.0, pos: [-1175.5, 2.4, 404], tgt: [-1186, 3, 320] },
  { p: 0.35, pos: [-1172, 9, 418], tgt: [-1184, 4, 340] },
  { p: 0.7, pos: [-1158, 30, 436], tgt: [-1186, 5, 330] },
  { p: 1.0, pos: [-1140, 56, 452], tgt: [-1188, 4, 316] },
];
// 同乐园：从院子西北角看清音阁，退到西北的半空
const KEYS_TLY = [
  { p: 0.0, pos: [-1139, 2.4, 489], tgt: [-1121, 3, 512] },
  { p: 0.35, pos: [-1141, 9, 487], tgt: [-1121, 6, 512] },
  { p: 0.7, pos: [-1150, 26, 470], tgt: [-1121, 9, 506] },
  { p: 1.0, pos: [-1168, 42, 452], tgt: [-1121, 7, 504] },
];
// 买卖街：从街南头往北看，退到河上的半空
const KEYS_MMJ = [
  { p: 0.0, pos: [-1158, 2.0, 556], tgt: [-1170, 2.5, 460] },
  { p: 0.35, pos: [-1157.5, 7, 560], tgt: [-1170, 4, 460] },
  { p: 0.7, pos: [-1154, 22, 582], tgt: [-1170, 4, 465] },
  { p: 1.0, pos: [-1150, 34, 600], tgt: [-1168, 4, 470] },
];
// 坐石临流：从溪边看兰亭，退到东南的半空
const KEYS_ZSL = [
  { p: 0.0, pos: [-1228, 2.0, 458], tgt: [-1237, 2.5, 441] },
  { p: 0.35, pos: [-1226, 6, 464], tgt: [-1237, 3.5, 441] },
  { p: 0.7, pos: [-1223, 15, 478], tgt: [-1239, 3, 441] },
  { p: 1.0, pos: [-1222, 20, 486], tgt: [-1240, 3, 440] },
];
// 西峰秀色：从轩南的河岸看轩，退到河西南的半空，越过小匡庐的叠石看朝西敞开的轩
const KEYS_XFX = [
  { p: 0.0, pos: [-1262, 2.2, 182], tgt: [-1262, 3, 158] },
  { p: 0.35, pos: [-1272, 7, 192], tgt: [-1262, 4, 158] },
  { p: 0.7, pos: [-1304, 20, 204], tgt: [-1262, 4, 157] },
  { p: 1.0, pos: [-1322, 30, 212], tgt: [-1262, 4, 156] },
];
// 廓然大公：从南岸殿前隔池看北岸的叠石，退到东南的半空
const KEYS_KRD = [
  { p: 0.0, pos: [-1038, 2.2, 208], tgt: [-1056, 3, 150] },
  { p: 0.35, pos: [-1036, 6, 210], tgt: [-1056, 4, 150] },
  { p: 0.7, pos: [-1026, 20, 250], tgt: [-1056, 3, 175] },
  { p: 1.0, pos: [-1018, 30, 264], tgt: [-1058, 3, 170] },
];
// 曲院风荷：从南半池的水面上看九孔桥，退到东南的半空
const KEYS_QY = [
  { p: 0.0, pos: [-1090, 2.2, 866], tgt: [-1093, 3, 815] },
  { p: 0.35, pos: [-1086, 7, 880], tgt: [-1093, 3, 815] },
  { p: 0.7, pos: [-1056, 26, 900], tgt: [-1093, 2, 806] },
  { p: 1.0, pos: [-1040, 42, 908], tgt: [-1094, 2, 790] },
];
// 鱼跃鸢飞：从殿南的轴线上看方楼，退到东南的半空
const KEYS_YY = [
  { p: 0.0, pos: [-1224, 2.2, 35.5], tgt: [-1222, 6, 12] },
  { p: 0.35, pos: [-1216, 9, 46], tgt: [-1222, 6, 12] },
  { p: 0.7, pos: [-1194, 24, 72], tgt: [-1222, 6, 12] },
  { p: 1.0, pos: [-1180, 36, 82], tgt: [-1222, 6, 10] },
];
// 北远山村：从河面上看北岸的一排房子，升到西南的半空
const KEYS_BY = [
  { p: 0.0, pos: [-1100, 2.2, 93], tgt: [-1126, 3, 86] },
  { p: 0.35, pos: [-1096, 7, 104], tgt: [-1124, 3, 86] },
  { p: 0.7, pos: [-1124, 21, 132], tgt: [-1116, 3, 80] },
  { p: 1.0, pos: [-1150, 30, 150], tgt: [-1112, 3, 74] },
];
// ---- 绮春园 ----
// 每一处：从注视点前面贴地看起，退到机位（自动运镜沿这一条走）
const rise4 = (pos, tgt, f = 0.4) => {
  const at = (k, y) => [tgt[0] + (pos[0] - tgt[0]) * k, y, tgt[2] + (pos[2] - tgt[2]) * k];
  return [
    { p: 0.0, pos: at(f, 2.4), tgt: [tgt[0], tgt[1] + 1, tgt[2]] },
    { p: 0.35, pos: at(f + 0.12, 8), tgt },
    { p: 0.7, pos: at(0.82, pos[1] * 0.6), tgt },
    { p: 1.0, pos, tgt },
  ];
};
const KEYS_QC_QCGM = rise4([26, 30, 1484], [-27, 4, 1371], 0.65); // 从门前广场看起：再近就在重建的宫门里了
const KEYS_QC_FCT = rise4([18, 46, 1262], [-68, 4, 1202]);
const KEYS_QC_ZJS = rise4([-212, 46, 1534], [-282, 4, 1436]);
const KEYS_QC_JBT = rise4([-118, 22, 1384], [-166, 3, 1338]);
const KEYS_QC_CQ = rise4([-150, 16, 1286], [-186, 2, 1242]);
const KEYS_QC_HQG = rise4([-112, 30, 1044], [-170, 3, 992]);
const KEYS_QC_FLZ = rise4([22, 32, 1030], [-30, 3, 962]);
const KEYS_QC_ZSYL = rise4([-216, 30, 1068], [-262, 3, 1006]);
const KEYS_QC_CZZ = rise4([-336, 34, 1072], [-380, 3, 1008]);
const KEYS_QC_SYSS = rise4([-424, 34, 1290], [-468, 3, 1196]);
const KEYS_QC_QXZ = rise4([-492, 36, 1158], [-562, 3, 1130]); // 东面公园一侧：今天西、南两面都是宿舍楼
const KEYS_QC_HHL = rise4([-628, 36, 1338], [-663, 5, 1254], 0.7); // 从池子上看起：楼前今天是学校的办公楼
const KEYS_QC_CXT = rise4([-398, 30, 1546], [-440, 3, 1490]);
const KEYS_DT = rise4([-985, 30, 1228], [-985, 3, 1085]); // 福园门外起，顺着四所当中的南北街往北
const KEYS_ZB = rise4([-2075, 34, 190], [-2075, 6, 80]); // 宫门外起
const KEYS_ZY = rise4([-1960, 30, 1240], [-1958, 4, 1100]); // 藻园门外起，顺着甬路往北
const KEYS_DG = rise4([-1377, 30, 1405], [-1377, 5, 1300], 0.45); // 扇面湖南岸起
KEYS_DG[3] = { p: 1, pos: [-1462, 40, 1424], tgt: [-1390, 3, 1322] }; // 最后升到西南，看得见两边的值房
const PATHS = { east: KEYS, west: KEYS_WEST, mid: KEYS_MID, far: KEYS_FAR, xf: KEYS_XF, jz1: KEYS_ZD, jz2: KEYS_JZ, jzcc: KEYS_CC, jzqz: KEYS_QZ, jzdt: KEYS_DT, jzdg: KEYS_DG, jzhh: KEYS_HH, fupd: KEYS_PD, fufh: KEYS_FH, fu: KEYS_PD, cyhj: KEYS_HJ, cyhy: KEYS_HY, cy: KEYS_HJ, cygm: KEYS_HJ, cyfh: KEYS_HY, xb: KEYS_WF, xbwf: KEYS_WF, xbay: KEYS_AY, xbrt: KEYS_RT, xbyd: KEYS_YD, xbsg: KEYS_SG, xbwl: KEYS_WL, xbhf: KEYS_HF, xbzb: KEYS_ZB, xbzy: KEYS_ZY, xn: KEYS_LX, xnlx: KEYS_LX, xnwy: KEYS_WY, xndb: KEYS_DB, xnsm: KEYS_SM, xnys: KEYS_YS, xndj: KEYS_DJ, sw: KEYS_SWC, swsc: KEYS_SWC, swtl: KEYS_TLY, swmm: KEYS_MMJ, swzs: KEYS_ZSL, swxf: KEYS_XFX, swkr: KEYS_KRD, swqy: KEYS_QY, swyy: KEYS_YY, swby: KEYS_BY, qc: KEYS_QC_QCGM, qcgm: KEYS_QC_QCGM, qcfc: KEYS_QC_FCT, qczj: KEYS_QC_ZJS, qcjb: KEYS_QC_JBT, qctx: KEYS_QC_CQ, qchq: KEYS_QC_HQG, qcfl: KEYS_QC_FLZ, qczs: KEYS_QC_ZSYL, qccz: KEYS_QC_CZZ, qcsy: KEYS_QC_SYSS, qcqx: KEYS_QC_QXZ, qchh: KEYS_QC_HHL, qccx: KEYS_QC_CXT };
export const AUTO_VIEWS = { hero: KEYS, hyt: KEYS_WEST, fwg: KEYS_MID, xqq: KEYS_FAR, xfs: KEYS_XF, zd: KEYS_ZD, jz: KEYS_JZ, cc: KEYS_CC, qz: KEYS_QZ, hh: KEYS_HH, pdyt: KEYS_PD, fhsj: KEYS_FH, hjt: KEYS_HJ, hykj: KEYS_HY, wfah: KEYS_WF, ayg: KEYS_AY, rtly: KEYS_RT, ydyj: KEYS_YD, sgsc: KEYS_SG, wlcs: KEYS_WL, hfsy: KEYS_HF, dtsc: KEYS_DT, dgm: KEYS_DG, zbsf: KEYS_ZB, zyuan: KEYS_ZY, lxlc: KEYS_LX, wyg: KEYS_WY, dbnj: KEYS_DB, smms: KEYS_SM, yslx: KEYS_YS, djry: KEYS_DJ, swc: KEYS_SWC, tly: KEYS_TLY, mmj: KEYS_MMJ, zslt: KEYS_ZSL, xfxs: KEYS_XFX, krdg: KEYS_KRD, qyfh: KEYS_QY, yyyf: KEYS_YY, bysc: KEYS_BY, qcgm: KEYS_QC_QCGM, fct: KEYS_QC_FCT, zjs: KEYS_QC_ZJS, jbt: KEYS_QC_JBT, cq: KEYS_QC_CQ, hqg: KEYS_QC_HQG, flz: KEYS_QC_FLZ, zsyl: KEYS_QC_ZSYL, czz: KEYS_QC_CZZ, syss: KEYS_QC_SYSS, qxz: KEYS_QC_QXZ, hhl: KEYS_QC_HHL, cxt: KEYS_QC_CXT };

// 飞行时要从上面越过去的东西：[x0, x1, z0, z1, 要保证的高度, 院子]（已含几米余量）。
// 机位之间是直线飞的，只在中途抬高一些；从大水法飞去海晏堂，直线正好穿过海晏堂的二层和两院之间那排十几米高的树。
// 第六项 true 的是中轴那些树和房子挤在一起的院子：机位在院子里、贴着院子，或者一起飞就压上院子的，进出时直上直下（见 Director.flyTo）。
const HY = L.hyt;
const OBSTACLES = [
  // 中轴景区
  [-1399, -1355, 1138, 1162, 16, true], // 正大光明殿
  [-1413, -1341, 1226, 1238, 11, true], // 出入贤良门和两座朝房
  [-1443, -1311, 1110, 1130, 21, true], // 寿山和山上的松（北边让开两米：九州清晏的机位站在山脚的湖岸上）
  [-1466, -1428, 1128, 1262, 18, true], // 正大光明院子西半的树（今天是自生的林子）
  [-1326, -1288, 1128, 1262, 18, true], // 正大光明院子东半的树
  [-1494, -1440, 1095, 1200, 25, true], // 长春仙馆东岸到正大光明西墙之间的土山和树
  [-1482, -1432, 1055, 1112, 25, true], // 前湖西岸的土山和树（两个时代都有，树十四米上下）
  [-1130, -1050, 940, 1016, 26, true], // 洞天深处北面的土山和树
  [-1495, -1259, 936, 1040, 17, true], // 九州清晏岛上的院落（今天岛上自生的树有十五六米）
  [-1592, -1498, 1104, 1162, 17, true], // 长春仙馆岛上的院落（亭桥、院里的树约 10 米）
  [-1292, -1130, 1038, 1188, 18, true], // 勤政亲贤（富春楼、静鉴阁两层约 13 米，院里的树 10 米上下）
  [-1240, -1120, 1008, 1036, 22, true], // 勤政亲贤北面的土山和山上的树
  [-1537, -1217, 1282, 1412, 22, true], // 大宫门一区（今天是林子，十几米高，站在土山上）
  [-1570, -1480, 1185, 1290, 18, true], // 长春仙馆南岸到大宫门西段之间的树：从大宫门往长春仙馆飞时抬高
  [-1108, -935, 1016, 1160, 18, true], // 洞天深处（四所、书院；今天散着十几米高的树）
  [-1340, -1290, 1060, 1128, 19, true], // 正大光明东墙外到勤政亲贤西路土山之间的树：从洞天深处往西飞时抬高
  [-1292, -1130, 1188, 1216, 18, true], // 勤政亲贤南墙外的树
  // 后湖一圈的岛：两层楼十三米上下，慈云普护的三层钟楼十六七米，岛上的树十二米上下
  [-1515, -1340, 640, 762, 24, true], // 上下天光、慈云普护
  [-1322, -1222, 640, 722, 19, true], // 碧桐书院
  [-1300, -1208, 745, 880, 20, true], // 天然图画
  [-1240, -1208, 898, 1000, 19, true], // 镂月开云
  [-1645, -1522, 676, 1040, 19, true], // 杏花春馆、坦坦荡荡、茹古涵今
  // 福海景区
  [-800, -630, 385, 485, 18, true], // 蓬岛瑶台三岛（院里的楼十二三米，今天满岛的树十四米上下）
  [-600, -458, -50, 41, 23, true], // 方壶胜境岸上两层台上的楼阁（台高三米，楼脊约十六米；今天台上的林子）
  [-580, -480, 41, 86, 16, true], // 方壶胜境水里三座重檐亭
  [-605, -465, 150, 200, 18, true], // 方壶胜境湖湾南口两岸的树（今天十几米高）：湖湾里的机位进出时直上直下
  // 长春园景区
  [-15, 152, 318, 548, 19, true], // 含经堂：三路院落（淳化轩脊高十五米上下）、东墙外的买卖街
  [-14, 158, 548, 560, 12, true], // 含经堂门前广场的南口牌坊
  [-254, -160, 315, 407, 27, true], // 海岳开襟：圆台上三层楼（脊高二十五米上下）
  [-332, -230, 106, 152, 27, true], // 法慧寺、琉璃塔（塔高约二十三米半）
  [-216, -176, 96, 172, 15, true], // 宝相寺两座阁
  [150, 256, 660, 830, 16, true], // 宫门、澹怀堂、朝房
  // 长春园的湖岸、岛上都是土山和林子：中途从树顶上过
  [-330, 520, 150, 826, 26, true],
  [-302, -186, 148, 196, 18, true], // 西湖北岸（琉璃塔机位在林子边上，进出时直上直下）
  [-22, 152, 560, 660, 20, true], // 含经堂南面到南湖（毡帐的机位在这里面：进出直上直下）
  // 圆明园西部景区
  [-2032, -1902, 242, 362, 25, true], // 安佑宫：宫墙里（大殿脊高二十米上下）
  [-2000, -1905, 362, 462, 17, true], // 安佑宫门前：牌楼、琉璃坊门、华表、土山上的松树
  [-1852, -1744, 374, 446, 20, true], // 日天琳宇：几座两层的佛楼、旗杆
  [-1906, -1782, 548, 668, 19, true], // 月地云居：方殿、后楼
  [-1722, -1668, 700, 754, 12, true], // 万方安和卍字殿
  [-1752, -1684, 952, 1046, 16, true], // 山高水长楼和楼后的值房
  [-1728, -1652, 540, 684, 14, true], // 武陵春色几组小院、土山
  [-1820, -1716, 206, 300, 16, true], // 汇芳书院
  [-2140, -2000, 26, 126, 26, true], // 紫碧山房（山高十三米，山顶亭子再六米；霁华楼两层）
  [-2020, -1890, 1030, 1210, 17, true], // 藻园（船坞、粹藻楼两层）
  [-1310, -966, 66, 720, 26, true], // 舍卫城一带：同下
  [-960, 140, 786, 1566, 26, true], // 绮春园：公园这一半是成片的林子，学校里也有大树：同下
  [-1700, -1255, 110, 635, 26, true], // 北部整片也是林子：同下
  [-2155, -1618, -8, 1232, 26, true], // 西部整片都是林子（树十五六米高，站在四到六米的土山上），贴地的机位都在林子里：进出直上直下，中途从树顶上过
  [-332, -312, 600, 680, 16, true], // 得全阁一组（三座两层楼）
  [338, 412, 160, 276, 16, true], // 狮子林（延景楼、清閟阁两层，假山上的占峰亭）
  [HY.x - 10, HY.x + 7.5, HY.z - 27, HY.z + 27, 22], // 海晏堂正楼（屋脊约 18 米）
  [HY.x + 24, HY.x + 80, HY.z - 13, HY.z + 13, 17], // 蓄水楼（两头水车房的屋脊约 14.5 米）
  [L.court.x1 - 9, L.plaza.x0 + 3, -50, 82, 18], // 两院之间的树（最高的 13 米多）
  [-30, 30, -46, -8, 30], // 远瀛观
  [-17, 17, -8, 3.5, 15], // 大水法石龛
  [L.fwg.x - 10, L.fwg.x + 10, L.fwg.z - 12, L.fwg.z + 2, 17], // 方外观（屋脊约 13 米）
  [L.zhu.x - 31, L.zhu.x + 31, L.zhu.z - 9, L.zhu.z + 7, 13], // 五竹亭
  [L.yql.x - 9, L.yql.x + 9, L.yql.z - 24, L.yql.z + 24, 15], // 养雀笼和两翼的鸟笼
  // 方外观这一院里成片的树（盛时、今天都有，十三四米高）：空着的只有东西向的甬路和三处建筑跟前
  [-324, -290, -29.5, 19, 18],
  [-324, -282, 30, 78.5, 18],
  [-288, -206, -29.5, -2.5, 18],
  [-326, -232, 66.5, 78.5, 18],
  [-276, -234, 33, 63, 19], // 五竹亭遗址北面今天自生的一片树（十四米上下）：从方外观、五竹亭往谐奇趣、黄花阵飞时抬高
  // 最西头一院
  [L.xqq.x - 14, L.xqq.x + 14, L.xqq.z - 9, L.xqq.z + 13, 25], // 谐奇趣主楼（屋脊约 20 米）
  [L.xqq.x - 28, L.xqq.x + 28, L.xqq.z + 1, L.xqq.z + 21, 15], // 两翼游廊和八角楼
  [L.maze.x - 33, L.maze.x + 33, L.maze.z - 58, L.maze.z + 48, 15], // 黄花阵（阵里今天有十几米高的树）和花园门
  [L.west2.x0, L.west2.x1, -5.5, 18.5, 18], // 花园门以南、甬路以北的树
  [L.west2.x0, -378, 18.5, L.west2.z1, 18], // 谐奇趣以西的树
  [-349, L.west2.x1, 30.5, L.west2.z1, 18], // 谐奇趣以东的树
  // 东段
  [28, L.site.x1, L.site.z0, L.site.z1, 18], // 大水法这一院东边的树（盛时沿墙两行，今天是自生的）
  [L.site.x1, L.xf.gateX + 1.5, L.east.z0, L.east.z1, 18], // 东墙外、线法山门前：盛时是修剪树阵和山门，今天是十几米高的林子
  [L.xf.hillX - 36, L.xf.hillX + 36, L.east.z0, L.east.z1, 30], // 线法山（山高 8 米，亭顶约 22 米；今天山上的树梢约 22 米）
  [L.xf.egateX - 5, L.xf.egateX + 26, L.east.z0, L.east.z1, 18], // 东门和门外的叠石、树
  [L.xf.lakeX0 - 12, L.east.x1, L.east.z0 - 4, L.xf.z - L.xf.lakeHW - 2, 18], // 方河北岸的树
  [L.xf.lakeX0 - 12, L.east.x1, L.xf.z + L.xf.lakeHW + 2, L.east.z1 + 4, 18], // 方河南岸的树
  [L.xf.lakeX1 + 6, L.east.x1, L.east.z0, L.east.z1, 14], // 线法画的布景墙和两座小楼
];

// 固定机位。hero 和 hyt 是两个院子各自的"随复原进度走"的机位，取各自那条运镜上当前进度的位置
export const VIEWS = [
  { id: 'hero', name: '经典视角' },
  { id: 'throne', name: '御座观水', pos: [0, 3.1, 50.6], tgt: [0, 7.6, -6] },
  { id: 'niche', name: '石龛近景', pos: [7.5, 3.4, 13], tgt: [0, 6.4, -1] },
  { id: 'hall', name: '远瀛观', pos: [-10, 7.4, -4.2], tgt: [0, 10.6, -19] },
  { id: 'hyt', name: '海晏堂' },
  { id: 'zodiac', name: '十二生肖', pos: [-199, 14, 24.5], tgt: [-172, 1.2, 24.5] }, // 站在池尖外、高一些：看得出两排石台呈"八"字张开，十二道水都落向池心的喷水塔
  { id: 'fwg', name: '方外观' },
  { id: 'zhu', name: '五竹亭', pos: [-239, 8.5, 29], tgt: [-246.7, 3.2, 56.5] }, // 铜版画《竹亭北面》就是从北往南看的
  { id: 'yql', name: '养雀笼', pos: [-297, 4.4, 27], tgt: [-327, 4.8, 24.5] },
  { id: 'xqq', name: '谐奇趣' },
  { id: 'maze', name: '黄花阵', pos: [-369.5, 32, 3], tgt: [-369.5, 0, -51] }, // 铜版画《花园正面》也是从南面高处往北看的
  { id: 'xfs', name: '线法山' },
  { id: 'xfh', name: '线法画', pos: [262, 7.5, 14.5], tgt: [400, 3.5, 14.5] }, // 铜版画《湖东线法画》也是从河面上往东看的
  { id: 'aerial', name: '鸟瞰全景', pos: [19, 480, 532], tgt: [19, 0, 16] },
  // ---- 中轴景区 ----
  { id: 'zd', name: '正大光明', zone: 'jz' },
  { id: 'jz', name: '九州清晏', zone: 'jz' },
  { id: 'qz', name: '勤政亲贤', zone: 'jz' },
  { id: 'dgm', name: '大宫门', zone: 'jz', pos: [-1462, 40, 1424], tgt: [-1390, 3, 1322] }, // 扇面湖西南的半空东北望：门、朝房和两边的值房都在画里
  { id: 'dtsc', name: '洞天深处', zone: 'jz', pos: [-955, 42, 1232], tgt: [-1022, 3, 1088] }, // 福园门外东南的半空西北望
  { id: 'cc', name: '长春仙馆', zone: 'jz' },
  { id: 'hh', name: '后湖九岛', zone: 'jz' },
  { id: 'jzair', name: '鸟瞰中轴', zone: 'jz', pos: [-1390, 260, 1440], tgt: [-1390, 0, 1070] },
  // ---- 福海景区 ----
  { id: 'pdyt', name: '蓬岛瑶台', zone: 'fu' },
  { id: 'fhsj', name: '方壶胜境', zone: 'fu' },
  { id: 'fuhai', name: '福海', zone: 'fu', pos: [-690, 12, 735], tgt: [-712, 3, 506] }, // 南岸上北望全湖（注视点在岛南的湖面上：标题是"福海"）
  { id: 'fuair', name: '鸟瞰福海', zone: 'fu', pos: [-700, 330, 980], tgt: [-705, 0, 400] },
  // ---- 长春园景区 ----
  { id: 'hjt', name: '含经堂', zone: 'cy' },
  { id: 'hykj', name: '海岳开襟', zone: 'cy' },
  { id: 'gmdh', name: '宫门 · 澹怀堂', zone: 'cy', pos: [210, 15, 830], tgt: [199, 6, 700] }, // 门外广场上北望：宫门（今天是原址重建的）、门里的澹怀堂
  { id: 'lltz', name: '法慧寺琉璃塔', zone: 'cy', pos: [-283, 9, 168], tgt: [-313, 12.5, 129] }, // 塔院东南、西湖北岸上仰看
  { id: 'cyair', name: '鸟瞰长春园', zone: 'cy', pos: [70, 430, 1080], tgt: [70, 0, 440] },
  // ---- 圆明园西部景区 ----
  { id: 'wfah', name: '万方安和', zone: 'xb', pos: [-1668, 26, 838], tgt: [-1697, 3, 728] }, // 湖东南岸上北望卍字殿
  { id: 'ayg', name: '鸿慈永祜', zone: 'xb', pos: [-1918, 44, 428], tgt: [-1966, 5, 292] }, // 月河东南的半空北望安佑宫
  { id: 'rtly', name: '日天琳宇', zone: 'xb', pos: [-1838, 30, 492], tgt: [-1800, 4, 402] }, // 岛南岸外的半空北望佛楼
  { id: 'ydyj', name: '月地云居', zone: 'xb', pos: [-1850, 28, 716], tgt: [-1870, 4, 606] }, // 月牙池南岸北望
  { id: 'sgsc', name: '山高水长', zone: 'xb', pos: [-1835, 22, 1016], tgt: [-1737, 5, 988] }, // 空场上东望长楼
  { id: 'wlcs', name: '武陵春色', zone: 'xb', pos: [-1664, 34, 712], tgt: [-1700, 3, 596] }, // 万方安和北岸上北望山坳
  { id: 'hfsy', name: '汇芳书院', zone: 'xb', pos: [-1738, 36, 326], tgt: [-1768, 3, 246] }, // 书院东南的半空西北望
  { id: 'zbsf', name: '紫碧山房', zone: 'xb', pos: [-2004, 46, 178], tgt: [-2070, 5, 74] }, // 宫门东南的半空西北望
  { id: 'zyuan', name: '藻园', zone: 'xb', pos: [-1858, 40, 1232], tgt: [-1945, 4, 1112] }, // 南墙外东南的半空西北望
  { id: 'xbair', name: '鸟瞰西部', zone: 'xb', pos: [-1862, 470, 1330], tgt: [-1862, 0, 600] },
  // ---- 圆明园北部景区 ----
  { id: 'lxlc', name: '濂溪乐处', zone: 'xn', pos: [-1575, 32, 402], tgt: [-1616, 3, 306] }, // 湖东南的半空西北望岛上
  { id: 'wyg', name: '文源阁', zone: 'xn', pos: [-1380, 30, 340], tgt: [-1401, 5, 258] }, // 宫门东南的半空北望
  { id: 'dbnj', name: '澹泊宁静', zone: 'xn', pos: [-1372, 34, 562], tgt: [-1402, 3, 489] }, // 池子上空北望田字房
  { id: 'smms', name: '水木明瑟', zone: 'xn', pos: [-1372, 20, 440], tgt: [-1402, 3, 394] }, // 溪东南的半空西北望
  { id: 'yslx', name: '映水兰香', zone: 'xn', pos: [-1474, 24, 552], tgt: [-1501, 3, 494] }, // 东南的半空西北望
  { id: 'djry', name: '多稼如云', zone: 'xn', pos: [-1562, 26, 232], tgt: [-1588, 3, 160] }, // 河南岸的半空北望
  { id: 'xnair', name: '鸟瞰北部', zone: 'xn', pos: [-1477, 400, 1010], tgt: [-1477, 0, 372] },
  // ---- 舍卫城一带 ----
  { id: 'swc', name: '舍卫城', zone: 'sw', pos: [-1140, 56, 452], tgt: [-1188, 4, 316] }, // 东南的半空西北望
  { id: 'tly', name: '同乐园', zone: 'sw', pos: [-1168, 42, 452], tgt: [-1121, 7, 504] }, // 西北的半空东南望戏台
  { id: 'mmj', name: '买卖街', zone: 'sw', pos: [-1150, 34, 600], tgt: [-1168, 4, 470] }, // 河上的半空北望一条街
  { id: 'zslt', name: '坐石临流', zone: 'sw', pos: [-1222, 20, 486], tgt: [-1240, 3, 440] }, // 东南的半空看兰亭
  { id: 'xfxs', name: '西峰秀色', zone: 'sw', pos: [-1322, 30, 212], tgt: [-1262, 4, 156] }, // 西南的半空东北望
  { id: 'krdg', name: '廓然大公', zone: 'sw', pos: [-1018, 30, 264], tgt: [-1058, 3, 170] }, // 池东南的半空西北望叠石
  { id: 'yyyf', name: '鱼跃鸢飞', zone: 'sw', pos: [-1180, 36, 82], tgt: [-1222, 6, 10] }, // 东南的半空西北望方楼
  { id: 'bysc', name: '北远山村', zone: 'sw', pos: [-1150, 30, 150], tgt: [-1112, 3, 74] }, // 河南岸的半空东北望
  { id: 'qyfh', name: '曲院风荷', zone: 'sw', pos: [-1040, 42, 908], tgt: [-1094, 2, 790] }, // 池东南的半空西北望九孔桥
  { id: 'swair', name: '鸟瞰舍卫城', zone: 'sw', pos: [-1138, 400, 980], tgt: [-1138, 0, 337] },
  // ---- 绮春园 ----
  { id: 'qcgm', name: '宫门', zone: 'qc', pos: [26, 30, 1484], tgt: [-27, 4, 1371] }, // 门外广场东南的半空，顺着轴线北望
  { id: 'fct', name: '敷春堂', zone: 'qc', pos: [18, 46, 1262], tgt: [-68, 4, 1202] }, // 东南的半空西北望大院
  { id: 'zjs', name: '正觉寺', zone: 'qc', pos: [-212, 46, 1534], tgt: [-282, 4, 1436] }, // 山门外东南的半空西北望
  { id: 'jbt', name: '鉴碧亭', zone: 'qc', pos: [-118, 22, 1384], tgt: [-166, 3, 1338] }, // 湖上东南的半空
  { id: 'cq', name: '残桥', zone: 'qc', pos: [-150, 16, 1286], tgt: [-186, 2, 1242] }, // 湖上东南的半空看残桥和天心水面
  { id: 'hqg', name: '涵秋馆', zone: 'qc', pos: [-112, 30, 1044], tgt: [-170, 3, 992] }, // 东湖上空西北望
  { id: 'flz', name: '凤麟洲', zone: 'qc', pos: [22, 32, 1030], tgt: [-30, 3, 962] }, // 东南的半空西北望两座岛
  { id: 'zsyl', name: '展诗应律', zone: 'qc', pos: [-216, 30, 1068], tgt: [-262, 3, 1006] }, // 东南的半空西北望戏台
  { id: 'czz', name: '春泽斋', zone: 'qc', pos: [-336, 34, 1072], tgt: [-380, 3, 1008] }, // 东南的半空西北望三座院子
  { id: 'syss', name: '四宜书屋', zone: 'qc', pos: [-424, 34, 1290], tgt: [-468, 3, 1196] }, // 东南湖上的半空北望
  { id: 'qxz', name: '清夏斋', zone: 'qc', pos: [-492, 36, 1158], tgt: [-562, 3, 1130] }, // 东面的半空西望
  { id: 'hhl', name: '含晖楼', zone: 'qc', pos: [-628, 36, 1338], tgt: [-663, 5, 1254] }, // 南面池上的半空北望
  { id: 'cxt', name: '澄心堂', zone: 'qc', pos: [-398, 30, 1546], tgt: [-440, 3, 1490] }, // 东南的半空西北望
  { id: 'qcair', name: '鸟瞰绮春园', zone: 'qc', pos: [-390, 520, 1920], tgt: [-390, 0, 1160] },
];

/**
 * 镜头调度。三种状态：
 *   自动（auto）：镜头位置由复原进度决定，拖动时间轴也会带着镜头走；
 *   飞行（tween）：点击机位后平滑飞过去；
 *   自由：用户一旦拖动画面，就把镜头完全交还给用户。
 */
export class Director {
  constructor(camera, controls) {
    this.camera = camera;
    this.controls = controls;
    this.auto = true;
    this.tween = null;
    this.keys = KEYS; // 自动运镜走哪一条
    this.blend = 1; // 从"用户当前机位"过渡到"自动机位"的进度
    this.from = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
    this.pos = new THREE.Vector3();
    this.tgt = new THREE.Vector3();
    controls.addEventListener('start', () => {
      this.auto = false;
      this.tween = null;
    });
  }

  poseAt(p, pos, tgt) {
    const K = this.keys;
    let i = 0;
    while (i < K.length - 2 && p > K[i + 1].p) i++;
    const a = K[i];
    const b = K[i + 1];
    const t = smooth(Math.min(1, Math.max(0, (p - a.p) / (b.p - a.p))));
    pos.set(a.pos[0] + (b.pos[0] - a.pos[0]) * t, a.pos[1] + (b.pos[1] - a.pos[1]) * t, a.pos[2] + (b.pos[2] - a.pos[2]) * t);
    tgt.set(a.tgt[0] + (b.tgt[0] - a.tgt[0]) * t, a.tgt[1] + (b.tgt[1] - a.tgt[1]) * t, a.tgt[2] + (b.tgt[2] - a.tgt[2]) * t);
  }

  /** 重新接管镜头（按下"复原"时）：从当前机位平滑并入所在院子（region: 'east' | 'west'）的自动运镜 */
  takeOver(region = 'east') {
    this.keys = PATHS[region] || KEYS;
    this.tween = null;
    this.auto = true;
    this.blend = 0;
    this.from.pos.copy(this.camera.position);
    this.from.tgt.copy(this.controls.target);
  }

  /**
   * 飞到 u（0..1，按时间）时：水平走了几成、抬高了几成（乘 tw.lift）。
   * 平常是一道弧线：边走边抬，中途最高。
   * 起点（终点）埋在中轴的院子里、贴着院子的（树和房子挤在一起，斜着进出总要擦到）：先直着升到够高，平飞过去，到了再直着落下来。
   */
  _shape(tw, u) {
    if (!tw.up0 && !tw.down1) {
      const k = smooth(u);
      return [k, Math.sin(Math.PI * k)];
    }
    const a0 = tw.up0 ? 0.24 : 0;
    const a1 = tw.down1 ? 0.24 : 0;
    const kh = smooth(Math.min(1, Math.max(0, (u - a0) / (1 - a0 - a1))));
    const rise = tw.up0 ? smooth(Math.min(1, u / a0)) : Math.sin((Math.PI / 2) * Math.min(1, kh * 2));
    const fall = tw.down1 ? smooth(Math.min(1, (1 - u) / a1)) : Math.sin((Math.PI / 2) * Math.min(1, (1 - kh) * 2));
    return [kh, rise * fall];
  }

  /** 从 p0 飞到 p1，中途要抬高多少才不会穿过建筑和树 */
  _lift(tw) {
    const { p0, p1 } = tw;
    let lift = tw.up0 || tw.down1 ? 4 : Math.min(8, p0.distanceTo(p1) * 0.08);
    for (const [x0, x1, z0, z1, h, yard] of OBSTACLES) {
      // 起点或终点本来就在它跟前（比如"远瀛观"机位就在石龛上方）：不用绕。中轴的院子照样要越过去 —— 进出靠直上直下
      const at = (p) => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && p.y < h;
      if (!yard && (at(p0) || at(p1))) continue;
      for (let i = 1; i < 60; i++) {
        const [k, b] = this._shape(tw, i / 60);
        if (k <= 0 || k >= 1) continue; // 直上直下的那一段就在机位正上方
        const x = p0.x + (p1.x - p0.x) * k;
        const z = p0.z + (p1.z - p0.z) * k;
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
        if (b > 0.2) lift = Math.max(lift, (h - (p0.y + (p1.y - p0.y) * k)) / b);
      }
    }
    return Math.min(lift, 70);
  }

  /** straight：走直线、不抬高（自由漫游里点一下走过去用，见 roam.js） */
  flyTo(pos, tgt, seconds = 0, straight = false) {
    this.auto = false;
    const p0 = this.camera.position.clone();
    const p1 = new THREE.Vector3(...pos);
    // 机位在院子里、贴着院子边（十二米以内），或者朝对方飞出去头四十米就压上院子的：
    // 斜着进出，要么擦到树和房子，要么得拱起几十米高 —— 改成直上直下
    const M = 12;
    const yardAt = (x, z, y) => OBSTACLES.some(([x0, x1, z0, z1, h, yard]) => yard && x > x0 - M && x < x1 + M && z > z0 - M && z < z1 + M && y < h);
    const boxedIn = (pa, pb) => {
      const d = Math.hypot(pb.x - pa.x, pb.z - pa.z);
      const run = Math.min(40, d);
      const n = Math.max(1, Math.ceil(run / 2));
      for (let i = 0; i <= n; i++) {
        const f = d > 0 ? (run * i) / n / d : 0;
        if (yardAt(pa.x + (pb.x - pa.x) * f, pa.z + (pb.z - pa.z) * f, pa.y)) return true;
      }
      return false;
    };
    const tw = {
      t: 0,
      // 跨院的长途飞行放慢一些，不然像被甩过去
      dur: seconds || Math.min(3.8, Math.max(2.2, 2.2 + (p0.distanceTo(p1) - 60) / 75)),
      p0,
      t0: this.controls.target.clone(),
      p1,
      t1: new THREE.Vector3(...tgt),
      up0: !straight && boxedIn(p0, p1),
      down1: !straight && boxedIn(p1, p0),
      roam: straight,
    };
    // 直上直下多了两段，时间也放长一点
    if (!seconds && (tw.up0 || tw.down1)) tw.dur += 0.8;
    tw.lift = straight ? 0 : this._lift(tw);
    this.tween = tw;
  }

  /** 正在飞的话直接到位（两个景区之间转场用） */
  finish() {
    const tw = this.tween;
    if (!tw) return;
    this.camera.position.copy(tw.p1);
    this.controls.target.copy(tw.t1);
    this.tween = null;
    if (tw.thenAuto) {
      this.auto = true;
      this.blend = 1;
    }
  }

  goView(id, progress) {
    const v = VIEWS.find((x) => x.id === id);
    if (!v) return;
    if (AUTO_VIEWS[id]) {
      this.keys = AUTO_VIEWS[id];
      this.poseAt(progress, this.pos, this.tgt);
      this.flyTo(this.pos.toArray(), this.tgt.toArray());
      this.tween.thenAuto = true;
    } else this.flyTo(v.pos, v.tgt);
  }

  update(dt, progress) {
    if (this.tween) {
      const tw = this.tween;
      tw.t += dt;
      const [k, b] = this._shape(tw, Math.min(1, tw.t / tw.dur));
      this.camera.position.lerpVectors(tw.p0, tw.p1, k);
      // 飞行途中抬高：短途略抬一点，要越过建筑和树的按需要抬
      this.camera.position.y += b * tw.lift;
      this.controls.target.lerpVectors(tw.t0, tw.t1, k);
      if (tw.t >= tw.dur) {
        this.tween = null;
        if (tw.thenAuto) {
          this.auto = true;
          this.blend = 1;
        }
      }
    } else if (this.auto) {
      this.poseAt(progress, this.pos, this.tgt);
      if (this.blend < 1) {
        this.blend = Math.min(1, this.blend + dt / 2.4);
        const k = smooth(this.blend);
        this.camera.position.lerpVectors(this.from.pos, this.pos, k);
        this.controls.target.lerpVectors(this.from.tgt, this.tgt, k);
      } else {
        this.camera.position.copy(this.pos);
        this.controls.target.copy(this.tgt);
      }
    }
  }
}

/** 某个景区每个机位最后停住时的 [镜头位置, 看的地方]：种树时不让树梢挡在这条线上 */
export function viewSights(zone) {
  return VIEWS.filter((v) => (v.zone || 'xyl') === zone).map((v) => {
    const k = AUTO_VIEWS[v.id]?.at(-1) || v;
    return [k.pos, k.tgt];
  });
}

/** 某个景区的各个机位站过的地方：每个机位一串位置（自动运镜的几个关键帧，或者固定机位的一个点）。种树时让开它们 */
export function viewPoints(zone) {
  const out = [];
  for (const v of VIEWS) {
    if ((v.zone || 'xyl') !== zone) continue;
    const K = AUTO_VIEWS[v.id];
    out.push(K ? K.map((k) => k.pos) : [v.pos]);
  }
  return out;
}
