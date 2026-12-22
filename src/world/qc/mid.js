import { yard, ringWall } from '../xb/kit.js';
import { Q, QC_THEN, QC_PINES } from './layout.js';

/**
 * 中部大岛上的四处：展诗应律、庄严法界、春泽斋、生冬室。
 * 【文】（王开玺《圆明园三百年祭》、圆明园管理处的景点介绍，都是转引）
 *   展诗应律：后湖南岸。正殿五间南向（一说周围廊），殿前回廊院，南为戏台"庆乐升平"，戏台南接五间扮戏房；东西配殿各三间；
 *     戏台西有三间二层的栖云阁；东有益春轩、月风轩（各三间）、含碧斋（五间，后出三间抱厦）。
 *   庄严法界：天心水面以北，东南北三面临水的半岛。山门是重檐四方亭的样子；前殿"法光无量"、后殿"得大自在"各五间硬山；
 *     东跨院南北房各三间；全部黄琉璃瓦。1860 年没有烧掉，毁于 1900 年。
 *   春泽斋：展诗应律西，北临后湖。三座并排的院落，"殿宇 55 间，游廊 105 间，有四方亭、六方亭、十字亭各一座"：
 *     西院临水三间敞厅、春泽斋正殿七间（前抱厦三间、后抱厦五间）；中院水心榭（三间敞殿前出抱厦）、畅惠轩五间；
 *     东院门殿苔香室三间、茂悦精舍五间，东有十字亭；西南三间二层的时登楼，再西三间门殿"含德园"。
 *   生冬室：春泽斋南、庄严法界西。"呈东西狭长形状"，正殿七间，前出抱厦三间、后出抱厦五间，东西转角套殿。
 * 【遗址】四处的位置照开放街道地图上的标点；岛的轮廓照开放地图（1986 年以后按旧貌整修过的山形水系）。今天四处都是清理过的基址和林地。
 * 【推定】每一处里各座房子怎么摆、开间尺寸、院墙；十字亭做成了方亭；春泽斋三个院子各有哪几座，两种转述说法不一，这里照王开玺。
 *   今天露出地面的基址做成几块矮石台，位置跟着我排的房子走，不是量出来的。
 */
const ZS = { x: -264, z: 1010 }; // 院子北墙离湖岸留几米
const ZY = { x: -258, z: 1108 };
const CZ = { x: -372, z: 1004 };
const SD = { x: -382, z: 1060 };

Q.boxes.qczs = { x0: -312, x1: -205, z0: 968, z1: 1140 };
Q.boxes.qccz = { x0: -450, x1: -312, z0: 960, z1: 1092 };
QC_THEN.push([ZS.x - 26, ZS.z - 28, ZS.x + 40, ZS.z + 26], [ZY.x - 16, ZY.z - 22, ZY.x + 30, ZY.z + 28], [CZ.x - 58, CZ.z - 32, CZ.x + 50, CZ.z + 24], [SD.x - 28, SD.z - 10, SD.x + 28, SD.z + 14]);
QC_PINES.push([ZS.x - 30, ZS.z + 30, 'broadleaf'], [ZS.x + 44, ZS.z - 6, 'broadleaf'], [ZY.x - 22, ZY.z + 4], [ZY.x - 22, ZY.z - 14], [CZ.x - 62, CZ.z - 8, 'broadleaf'], [CZ.x + 54, CZ.z + 10, 'broadleaf'], [SD.x - 34, SD.z + 2], [SD.x + 34, SD.z + 2]);

const B7 = [3.2, 3.3, 3.4, 3.7, 3.4, 3.3, 3.2];
const B5 = [3.2, 3.4, 3.6, 3.4, 3.2];
const B3 = [3.4, 3.6, 3.4];
const OPEN3 = { open: true, sideWalls: false, doors: [0, 1, 2], backDoors: [0, 1, 2] };
const OPEN5 = { open: true, sideWalls: false, doors: [0, 1, 2, 3, 4], backDoors: [0, 1, 2, 3, 4] };
// 抱厦：贴在大殿前后的一道敞廊
const OUT = [{ side: 's', at: 0, w: 3.2 }]; // 台阶只在朝外的一面
export const BAO3 = { bays: B3, deep: [3.4], colH: 3.4, roof: 'xuanshan', ...OPEN3, stairs: OUT };
export const BAO5 = { bays: B5, deep: [3.4], colH: 3.4, roof: 'xuanshan', ...OPEN5, stairs: OUT };

export const mid = {
  name: 'mid',
  pave({ R, S }) {
    S.blur(3); // 《四十景图》上院子画成素土（见 ../ground.js 的 gYard），只有甬路是砖
    R.blur(1.0);
    S.rect(ZS.x - 22, ZS.z - 24, ZS.x + 36, ZS.z + 22);
    S.rect(ZY.x - 12, ZY.z - 18, ZY.x + 26, ZY.z + 22);
    S.rect(CZ.x - 54, CZ.z - 20, CZ.x + 46, CZ.z + 18);
    S.rect(SD.x - 24, SD.z - 4, SD.x + 24, SD.z + 12);
    R.blur(0);
  },
  build(pieces) {
    // ---- 展诗应律 ----
    yard(pieces, {
      name: 'qczs', seed: 8401, origin: [ZS.x, ZS.z], region: 'qcZs', tilt: 0, phase: [0.3, 0.66],
      houses: [
        [{ bays: [2.0, 3.4, 3.6, 3.8, 3.6, 3.4, 2.0], deep: [2.0, 5.0, 2.0], colH: 3.9, roof: 'xieshan', ring: true, doors: [1, 2, 3], backDoors: [2], over: 1.25 }, 0, -16, 's', 2, { plinth: 0.7 }],
        // 戏台"庆乐升平"：面朝北对着正殿；南面接扮戏房
        [{ bays: [5.6], deep: [5.6], colH: 4.0, roof: 'xieshan', open: true, sideWalls: false, doors: [0], backDoors: [0], over: 1.2 }, 0, 6, 'n', 0, { plinth: 1.1 }],
        ['A', 0, 14.2, 'n', 0],
        ['B', -16, -3, 'e', 0], ['B', 16, -3, 'w', 0],
        ['D', -19, 12, 'n', 1, { two: true, colH: 3.0 }], // 栖云阁
        ['B', 31, 12, 'w', 0], ['B', 31, -1, 'w', 0], // 益春轩、月风轩
        ['A', 30, -17, 's', 1], [BAO3, 30, -22, 'n', 0, { stairs: [] }], // 含碧斋，后出抱厦
      ],
      walls: ringWall(-24, -26, 38, 22, [['s', -10, 4], ['w', 0, 3]]),
      lang: [[-12.4, -10, -12.4, 2], [12.4, -10, 12.4, 2]],
      found: [[-11, -21.4, 11, -10.6], [-3.6, 2.6, 3.6, 9.4]],
    });
    // ---- 庄严法界：黄琉璃瓦 ----
    yard(pieces, {
      name: 'qczy', seed: 8402, origin: [ZY.x, ZY.z], region: 'qcZs', tilt: 0, phase: [0.32, 0.68],
      tiles: { roofMat: 'tileYellow', ridgeMat: 'glazeYellow' },
      wall: { h: 3.2, mat: 'redwall' },
      houses: [
        ['A', 0, 6, 's', 2], ['A', 0, -13, 's', 2],
        ['B', 21, 10, 'n', 0], ['B', 21, -8, 's', 0],
      ],
      pavs: [[0, 21, { sides: 4, r: 3.6, colH: 3.6, plinth: 0.7, stories: 2, upper: 0.4, walls: true }]],
      walls: [...ringWall(-13, -19, 13, 21, [['s', 0, 5.6], ['e', 0, 3]]), [13, -14, 28, -14], [28, -14, 28, 16], [13, 16, 28, 16]],
      found: [[-9.4, 2, 9.4, 10], [-9.4, -17, 9.4, -9]],
    });
    // ---- 春泽斋：三座并排的院子 ----
    yard(pieces, {
      name: 'qccz', seed: 8403, origin: [CZ.x, CZ.z], region: 'qcCz', tilt: 0, phase: [0.3, 0.66],
      houses: [
        // 西院
        ['D', -30, -25, 'n', 0, { ...OPEN3 }],
        ['K', -30, -2, 's', 1], [BAO3, -30, 3.8, 's', 0], [BAO5, -30, -7.8, 'n', 0],
        // 中院
        ['D', 0, -25, 'n', 0, { ...OPEN3 }], [BAO3, 0, -30.1, 'n', 0, { stairs: [] }],
        ['A', 0, 6, 's', 1],
        // 东院
        ['G', 28, 15, 's', 0], ['A', 28, -6, 's', 1],
        // 西南的时登楼、西面的门殿"含德园"
        ['D', -46, 17, 'e', 1, { two: true, colH: 3.0 }],
        ['G', -53, 0, 'w', 0],
      ],
      pavs: [
        [0, -10, { sides: 4, r: 2.6, colH: 3.0 }],
        [-13, 17, { sides: 6, r: 2.4, colH: 3.0 }],
        [44, -6, { sides: 4, r: 3.0, colH: 3.2, stories: 2, upper: 0.4 }], // 十字亭（做成方亭）
      ],
      walls: [...ringWall(-53, -18, 40, 20, [['w', 0, 7], ['s', 28, 7], ['e', -6, 3]]), [-15, -18, -15, 10], [14, -18, 14, 20]],
      found: [[-42, -6.2, -18, 2.2], [-9.2, 2.4, 9.2, 9.6], [18.8, -9.6, 37.2, -2.4]],
    });
    // ---- 生冬室 ----
    yard(pieces, {
      name: 'qcsd', seed: 8404, origin: [SD.x, SD.z], region: 'qcCz', tilt: 0, phase: [0.34, 0.7],
      houses: [
        ['K', 0, 0, 's', 1], [BAO3, 0, 5.8, 's', 0], [BAO5, 0, -5.8, 'n', 0],
        ['B', -19, 5, 'e', 0], ['B', 19, 5, 'w', 0],
      ],
      found: [[-12.2, -4.2, 12.2, 4.2]],
    });
  },
};
