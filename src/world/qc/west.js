import { hall, platform } from '../jz/hall.js';
import { yard, ringWall } from '../xb/kit.js';
import { Q, QX, QC_THEN, QC_PINES } from './layout.js';
import { BAO3 } from './mid.js';

/**
 * 西半的几处：四宜书屋、澄心堂和湛清轩、清夏斋（连着延寿寺）、含晖楼和招凉榭。
 * 【文】（王开玺《圆明园三百年祭》、"梦回圆明园"网站上样式雷图的图注、《清代绮春园沿革辨析》，都是转引）
 *   四宜书屋：生冬室西南，嘉庆十年（1805 年）建。"宫门至北墙南北长 75.04 米，宫门前井至六方亭 48 米，东西宽 62.72 米"；
 *     南向一路：六方亭"夕霏榭"、正门三间、垂花门、前殿五间（东西配殿各三间，游廊围合）、后殿五间，东西各有跨院；"大小房 20 座 58 间"。
 *   澄心堂：正觉寺以西，原名竹园，嘉庆十九年（1814 年）建；岛"东西宽约 125 米，南北长约 150 米"。主殿五间前后两卷、南出抱厦三间；
 *     东西套殿各六间，折而向北再伸出三间（东曰绮旭轩，西曰垂虹榭）。湛清轩：澄心堂东北的小岛上，三间敞厅。
 *   清夏斋：原是成亲王永瑆的赐园西爽村。长方形的院子，西墙开三间门殿"悦心园"；院南部金鱼池，西南角单檐方亭"寄情咸畅"（流杯亭）；
 *     池北正殿七间歇山、前有月台；东有重檐方亭（十字亭）"天临海镜"；北为后殿七间两卷，三间穿堂连成工字殿；后殿东"镜虹馆"三间。
 *     东面一墙之隔是延寿寺（又叫竹林院）：南门三间、前殿三间、后殿五间。同治十三年（1874 年）拟重修成清夏堂，上了梁就停工了。
 *   含晖楼：园西南偏，原是含晖园（南园）的主楼。七间两层，南向，前有月台；东西两侧对称各有两座五间的配殿；后院东西配殿，
 *     正北五间敞厅"含英论道"（一作延英论道）；道光帝在楼前看皇子、侍卫骑射。招凉榭：含晖楼西南池中，五间敞厅，赏荷。
 * 【遗址】圆明园管理处的文章说含晖楼在今天北京一〇一中学教师办公楼的位置、清夏堂在学生宿舍 2 号楼的位置 —— 模型照开放地图上这两座楼的位置放；
 *   学校在含晖楼西南的池子南岸修了一座叫"招凉榭"的亭子（开放地图），招凉榭放在那里；
 *   四宜书屋 2009 年勘探时"西邻一〇一中学学生宿舍区""之东、之南已恢复水面"，照这两句放在公园西缘；澄心堂的岛"现为圆明园管理处占用"，
 *   湛清轩放在正觉寺北湖西面的那座岛上（2009 年勘探：正觉寺北湖"西邻湛清轩的东岸"），澄心堂照"湛清轩在澄心堂东北"放在这座岛的西南。
 * 【推定】这几处的位置前后可能差出几十米；每一处里各座房子怎么摆、开间尺寸、院墙都是推定的；十字亭做成了方亭；清夏斋的金鱼池画成十五米宽的圆角池子；
 *   含晖楼的配殿排在楼的两侧（楼前就是今天那个池子，盛时这里的岸线没有查到）；含晖楼四周的围墙、南面的城关、楼前的箭道没有做。
 *   西半盛时的河湖岸线没有查到，用的是今天的地形；畅和堂、绿满轩、惠济祠、河神庙、喜雨山房、烟雨楼、云漪馆都没有做。
 */
const SY = { x: -468, z: 1200 };
const CX = { x: -440, z: 1490, tilt: 0.1 };
const ZQ = { x: -415, z: 1367 };
const HH = { x: -663, z: 1270 };
const ZL = { x: -678, z: 1356 };

Q.boxes.qcsy = { x0: -515, x1: -420, z0: 1150, z1: 1280 };
Q.boxes.qccx = { x0: -490, x1: -360, z0: 1322, z1: 1530 };
Q.boxes.qcqx = { x0: -618, x1: -488, z0: 1100, z1: 1188 };
Q.boxes.qchh = { x0: -722, x1: -608, z0: 1210, z1: 1376 };
QC_THEN.push([SY.x - 34, SY.z - 48, SY.x + 34, SY.z + 72], [CX.x - 34, CX.z - 22, CX.x + 34, CX.z + 16], [ZQ.x - 9, ZQ.z - 7, ZQ.x + 9, ZQ.z + 7],
  [QX.x - 40, QX.z - 28, QX.x + 80, QX.z + 46], [HH.x - 46, HH.z - 56, HH.x + 46, HH.z + 18], [ZL.x - 12, ZL.z - 7, ZL.x + 12, ZL.z + 7]);
QC_PINES.push([SY.x - 38, SY.z + 34, 'broadleaf'], [SY.x + 36, SY.z + 44, 'broadleaf'], [CX.x - 38, CX.z + 4, 'broadleaf'], [CX.x + 36, CX.z - 14, 'broadleaf'],
  [QX.x - 44, QX.z + 20, 'broadleaf'], [QX.x + 20, QX.z + 48, 'broadleaf'], [HH.x - 50, HH.z - 30], [HH.x + 50, HH.z - 30], [HH.x - 50, HH.z + 6, 'broadleaf'], [HH.x + 50, HH.z + 6, 'broadleaf']);

const B7 = [3.2, 3.3, 3.4, 3.7, 3.4, 3.3, 3.2];
const B6 = [3.2, 3.3, 3.4, 3.4, 3.3, 3.2];
const B5 = [3.2, 3.4, 3.6, 3.4, 3.2];
const OPEN5 = { open: true, sideWalls: false, doors: [0, 1, 2, 3, 4], backDoors: [0, 1, 2, 3, 4] };
const OPEN3 = { open: true, sideWalls: false, doors: [0, 1, 2], backDoors: [0, 1, 2] };

export const west = {
  name: 'west',
  pave({ R, S }) {
    S.blur(3); // 《四十景图》上院子画成素土（见 ../ground.js 的 gYard），只有甬路是砖
    R.blur(1.0);
    S.rect(SY.x - 31, SY.z - 45, SY.x + 31, SY.z + 30);
    R.rect(SY.x - 2, SY.z + 30, SY.x + 2, SY.z + 64);
    S.rect(CX.x - 32, CX.z - 20, CX.x + 32, CX.z + 12);
    S.rect(QX.x - 36, QX.z - 24, QX.x + 36, QX.z + 20);
    S.rect(QX.x + 48, QX.z - 20, QX.x + 76, QX.z + 32);
    S.rect(HH.x - 42, HH.z - 52, HH.x + 42, HH.z + 14);
    R.blur(0);
  },
  build(pieces) {
    // ---- 四宜书屋：东西 62.7 米，宫门到北墙 75 米 ----
    yard(pieces, {
      name: 'qcsy', seed: 8501, origin: [SY.x, SY.z], region: 'qcSy', tilt: 0, phase: [0.3, 0.66],
      houses: [
        ['G', 0, 30, 's', 0],
        ['P', 0, 19, 's', 0], // 垂花门（做成一座小门亭）
        ['A', 0, 4, 's', 1], ['B', -16, 12, 'e', 0], ['B', 16, 12, 'w', 0],
        ['A', 0, -18, 's', 2],
        ['C', 0, -39, 's', 0], // 后罩房
        ['B', -27, -16, 'e', 0], ['B', 27, -16, 'w', 0], // 东西跨院
      ],
      pavs: [[0, 66, { sides: 6, r: 2.6, colH: 3.1 }]], // 夕霏榭：宫门外往南、湖边
      lang: [[-11.5, 19, -3, 19], [3, 19, 11.5, 19], [-11.5, -2, -11.5, -12], [11.5, -2, 11.5, -12]],
      walls: [...ringWall(-31.4, -45, 31.4, 30, [['s', 0, 10.4]]), [-21, -45, -21, 30], [21, -45, 21, 30]],
    });
    // ---- 澄心堂 ----
    yard(pieces, {
      name: 'qccx', seed: 8502, origin: [CX.x, CX.z], region: 'qcCx', tilt: CX.tilt, phase: [0.32, 0.68],
      houses: [
        // 主殿五间前后两卷，南出抱厦三间
        [{ bays: B5, deep: [1.4, 4.6], colH: 3.7, roof: 'yingshan', porch: 's', doors: [1, 2, 3] }, 0, 0, 's', 1, { stairs: [] }],
        [{ bays: B5, deep: [4.6, 1.4], colH: 3.7, roof: 'yingshan', porch: 'n', doors: [], backDoors: [2] }, 0, -6, 's', 1, { stairs: [{ side: 'n', at: 0, w: 3.2 }] }],
        [BAO3, 0, 5.1, 's', 0],
        // 东西套殿各六间，折而向北再伸出三间（绮旭轩、垂虹榭）
        [{ bays: B6, deep: [5.0, 1.4], colH: 3.4, roof: 'yingshan', porch: 's', doors: [2, 3] }, -19.6, -2, 's', 0],
        [{ bays: B6, deep: [5.0, 1.4], colH: 3.4, roof: 'yingshan', porch: 's', doors: [2, 3] }, 19.6, -2, 's', 0],
        ['B', -26, -12.4, 'e', 0], ['B', 26, -12.4, 'w', 0],
      ],
    });
    // ---- 湛清轩：三间敞厅 ----
    yard(pieces, {
      name: 'qczq', seed: 8505, origin: [ZQ.x, ZQ.z], region: 'qcCx', tilt: 0, phase: [0.34, 0.7],
      houses: [['D', 0, 0, 's', 0, { ...OPEN3 }]],
    });
    // ---- 清夏斋，东面是延寿寺 ----
    yard(pieces, {
      name: 'qcqx', seed: 8503, origin: [QX.x, QX.z], region: 'qcQx', tilt: QX.tilt, phase: [0.3, 0.66],
      houses: [
        ['G', -36, 2, 'w', 0], // 西门"悦心园"
        ['K', 0, 8, 's', 1, { plinth: 0.8 }], // 正殿
        // 后殿七间两卷，三间穿堂和正殿连成工字
        [{ bays: B7, deep: [5.0], colH: 3.7, roof: 'xuanshan', doors: [2, 3, 4], backDoors: [] }, 0, -11.5, 's', 1, { stairs: [] }],
        [{ bays: B7, deep: [5.0], colH: 3.7, roof: 'xuanshan', doors: [], backDoors: [3] }, 0, -16.5, 's', 1, { stairs: [{ side: 'n', at: 0, w: 3.2 }] }],
        [{ bays: [4.0, 4.2, 4.0], deep: [3.6], colH: 3.4, roof: 'xuanshan', doors: [], backDoors: [] }, 0, -2.6, 'e', 0, { stairs: [], plinth: 0.45 }],
        ['B', 26, -13, 's', 0], // 镜虹馆
        // 延寿寺
        ['G', 62, 28, 's', 0], ['D', 62, 10, 's', 2], ['A', 62, -10, 's', 2],
      ],
      pavs: [
        [-25, 34, { sides: 4, r: 4.9, colH: 3.6, plinth: 0.5 }], // 流杯亭"寄情咸畅"
        [26, 8, { sides: 4, r: 3.4, colH: 3.4, plinth: 0.6, stories: 2, upper: 0.4 }], // 十字亭"天临海镜"（做成方亭）
      ],
      walls: [...ringWall(-36, -24, 38, 44, [['w', 2, 11]]), ...ringWall(48, -20, 76, 28, [['s', 62, 10.4]])],
      extra(c) {
        c.at({ x: 0, z: 16.2 }, (q) => platform(q, pieces, { w: 16, d: 6.4, h: 0.7, stairs: [{ side: 's', at: 0, w: 4 }], group: 'qcqx' }));
        // 金鱼池的石岸
        for (const s of [-1, 1]) c.box(33, 0.5, 0.5, { x: 0, y: -0.15, z: 30 + s * 7.9, mat: 'stone', plain: true, group: 'qcqx' });
      },
    });
    // ---- 含晖楼；西南池边是招凉榭 ----
    yard(pieces, {
      name: 'qchh', seed: 8504, origin: [HH.x, HH.z], region: 'qcHh', tilt: 0, phase: [0.32, 0.68],
      houses: [
        ['K', 0, 0, 's', 1, { two: true, plinth: 0.9 }],
        ['A', -32, 2, 'e', 0], ['A', -32, -20, 'e', 0], ['A', 32, 2, 'w', 0], ['A', 32, -20, 'w', 0],
        ['B', -15, -30, 'e', 0], ['B', 15, -30, 'w', 0],
        ['F', 0, -46, 's', 0, { ...OPEN5 }], // 含英论道
        ['F', ZL.x - HH.x, ZL.z - HH.z, 's', 0, { ...OPEN5 }], // 招凉榭
      ],
      extra(c) {
        c.at({ x: 0, z: 9.4 }, (q) => platform(q, pieces, { w: 22, d: 7.6, h: 0.8, stairs: [{ side: 's', at: 0, w: 5 }], group: 'qchh' }));
      },
    });
    void hall;
  },
};
