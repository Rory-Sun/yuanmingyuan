import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pavilionRoof } from '../../geo/croof.js';
import { extrudeOutline, merge } from '../../geo/kit.js';
import { Builder } from '../pieces.js';
import { buildCompound, houseRect, polyPavilion, flatBridge, twoStorey } from '../jz/compound.js';
import { hall } from '../jz/hall.js';
import { taihuStone } from '../jz/jiuzhou.js';
import { CY_THEN, CY_BOTH, CY_PINES } from './yards.js';

/**
 * 长春园湖边各处。
 * 【文】方位全照《日下旧闻考》卷八十三：
 *   蒨园在澹怀堂迤西、河边水石之间，门西向，内为朗润斋三楹，东为湛景楼、再东菱香沜，门内朗润斋西立青莲朵（太湖石）；
 *   蒨园后河北岸为思永斋七楹，斋北临池一楼（山色湖光共一楼），东为小有天园；斋北池中即海岳开襟，池西有亭为流香渚；
 *   海岳开襟东北为谐奇趣（西洋楼），其东为法慧寺，山门西向，内为四面延楼、后为光明性海，西有别院立琉璃方塔；
 *   法慧寺东为宝相寺，山门南向，内为澄光阁、昙霏阁、后为现大圆镜（在高台上）；
 *   由宝相寺过城关往东再往南为翠交轩（下有石室熙春洞），北为爱山楼，再北为泽兰堂；爱山楼东北为平畴交远风，其东丛芳榭，后为琴清斋；
 *   丛芳榭之东为狮子林（虹桥、假山、纳景堂、清閟阁、占峰亭……水门）；狮子林之南为玉玲珑馆（正殿正谊明道五楹，北林光澹碧、东鹤安斋、西南蹈和堂），
 *   其南昭旷亭，东南映清斋，斋东鉴园（敞宇五楹西向，后有船坞）；鉴园北山径折而东为东宫门（楼宇上下各七楹，东向，俗称大东门）；
 *   鉴园西南为如园（门三楹西向，内敦素堂，东北冠霞阁，再东明漪楼）。
 * 【遗址】开放街道地图上"思永斋""茜园""玉玲珑馆""映清斋""鉴园""如园""泽兰堂"的地名点（±20 米）；玉玲珑馆是一座圆岛（卫星影像）；
 *   如园 2012 年起发掘（芝兰室、云萝山馆、听泉榭），影像上是一片发掘场地。
 * 【照片】法慧寺琉璃塔：谢满禄约 1882 年拍的照片（塔身下方、中间八角、顶上一圈圈小檐，很瘦高）；一说七层、高七丈三尺五寸（约 23.5 米），
 *   绿、蓝、黄、紫几色琉璃。
 * 【推定】法慧寺、宝相寺、泽兰堂一组、丛芳榭、狮子林、东宫门的位置（只有文字的先后方位，北岸今天是密林，影像上看不出基址）；
 *   每一处房子的位置、开间、朝向和院墙，房型借用中轴那边的几种；琉璃塔各层的尺寸。
 */
export const SCENES = [
  {
    id: 'syz', name: '思永斋', region: 'cySW',
    houses: [
      ['K', -176, 600, 's', 1, {}, '思永斋'],
      ['B', -198, 586, 'e', 0, { roof: 'xuanshan' }],
      ['B', -154, 586, 'w', 0, { roof: 'xuanshan' }],
      ['G', -176, 626, 's', 3, {}],
    ],
    walls: [[-208, 576, -208, 628], [-144, 576, -144, 628], [-208, 628, -181, 628], [-171, 628, -144, 628], [-208, 576, -188, 576], [-164, 576, -144, 576]],
    lang: [],
    rocks: [[-132, 566, 4, 8], [-196, 640, 3, 5]],
    yards: [[-207, 577, -145, 627]],
    pines: [[-196, 610], [-156, 610]],
    extra(b, pieces, o) {
      // 山色湖光共一楼：斋北临池（面朝北面湖里的海岳开襟）
      twoStorey(b, pieces, -180, 514, { ...o, ry: Math.PI, bays: [3.0, 3.2, 3.4, 3.2, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.4, lattice: 2, plinth: 0.6 });
      // 小有天园：东面一个小院，假山上一座方亭
      polyPavilion(b, pieces, -132, 566, { sides: 4, r: 2.4, colH: 3.0, group: o.group, region: o.region, plinth: 2.0 });
    },
  },
  {
    id: 'qy', name: '茜园', region: 'cySW',
    houses: [
      ['G', -230, 763, 'w', 3, {}, '茜园门'],
      ['D', -205, 763, 'n', 1, {}, '朗润斋'],
      ['F', -148, 746, 'n', 2, {}, '菱香沜'],
    ],
    walls: [[-236, 745, -236, 758], [-236, 768, -236, 792], [-236, 792, -203, 792], [-197, 792, -136, 792], [-136, 760, -136, 792]], // 南墙当中留角门（门外别院委宛藏，见 edges.js）
    lang: [[-196.5, 763, -186, 763]],
    rocks: [[-188, 744, 4, 9], [-160, 778, 4, 8], [-222, 784, 3, 5]],
    yards: [[-235, 746, -137, 791]],
    pines: [[-214, 780], [-170, 782]],
    extra(b, pieces, o) {
      // 湛景楼（朗润斋东）
      twoStorey(b, pieces, -176, 764, { ...o, ry: Math.PI, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.2, 1.2], colH: 3.3, lattice: 1, plinth: 0.5 });
      // 青莲朵：门内朗润斋西一块太湖石（约 1.45 × 2.28 × 1.23 米），立在石座上 —— 民国年间移到中山公园
      b.at({ x: -218, z: 768, region: o.region }, (c) => {
        c.box(2.2, 0.5, 1.8, { mat: 'marble', group: o.group, plain: true });
        c.add(pieces.geo('jz-taihu-1', () => taihuStone(18)), { y: 0.5, sx: 0.85, sy: 1.3, sz: 0.72, ry: 0.4, mat: 'taihu', group: o.group });
      });
      // 标胜亭：东南山池间一座六角亭
      polyPavilion(b, pieces, -160, 778, { sides: 6, r: 2.2, colH: 3.0, group: o.group, region: o.region, plinth: 1.6 });
    },
  },
  {
    id: 'fhs', name: '法慧寺', region: 'cyNW', paint: 'xuan',
    houses: [
      ['G', -296, 129, 'w', 3, { roof: 'xieshan' }, '山门'],
      ['F', -244, 129, 'w', 2, {}, '光明性海'],
    ],
    walls: [[-298, 110, -298, 125], [-298, 133, -298, 148], [-298, 110, -232, 110], [-298, 148, -232, 148], [-232, 110, -232, 148],
      // 西边的塔院
      [-328, 112, -298, 112], [-328, 146, -298, 146], [-328, 112, -328, 146]],
    lang: [],
    rocks: [],
    yards: [[-327, 111, -233, 147]],
    pines: [[-289, 122], [-289, 136]], // 山门里、配楼前的空地上（原先的位置正落在南北两座配楼里，树从楼里穿出来）
    extra(b, pieces, o) {
      // 四面延楼：当中一座两层楼，南北两座两层配楼，围成一个院子
      twoStorey(b, pieces, -268, 129, { ...o, ry: -Math.PI / 2, bays: [3.0, 3.2, 3.4, 3.2, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.5, lattice: 2, plinth: 0.7 });
      for (const s of [-1, 1]) twoStorey(b, pieces, -280, 129 + s * 12.5, { ...o, ry: s > 0 ? Math.PI : 0, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.2, 1.2], colH: 3.3, lattice: 1, plinth: 0.5 });
      // 琉璃塔
      b.at({ x: -313, z: 129, region: 'cyNW' }, (c) => glazedPagoda(c, pieces, { group: o.group }));
    },
  },
  {
    id: 'bxs', name: '宝相寺', region: 'cyNW', paint: 'xuan',
    houses: [
      ['G', -196, 166, 's', 3, { roof: 'xieshan' }, '山门'],
      ['D', -196, 107, 's', 1, { plinth: 2.2, out: 1.4, stairs: [{ side: 's', at: 0, w: 3.2 }] }, '现大圆镜'],
    ],
    walls: [[-214, 100, -214, 168], [-178, 100, -178, 168], [-214, 100, -178, 100], [-214, 168, -201, 168], [-191, 168, -178, 168]],
    lang: [],
    rocks: [],
    yards: [[-213, 101, -179, 167]],
    pines: [[-206, 157], [-186, 157]],
    extra(b, pieces, o) {
      twoStorey(b, pieces, -196, 147, { ...o, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.2, 1.2], colH: 3.4, lattice: 2, plinth: 0.6 }); // 澄光阁
      twoStorey(b, pieces, -196, 127, { ...o, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.2, 1.2], colH: 3.4, lattice: 2, plinth: 0.6 }); // 昙霏阁
      // 城关：宝相寺往东去泽兰堂路上的一座城门（城台上一座小楼）
      b.at({ x: -112, z: 116, region: o.region }, (c) => {
        const g = pieces.geo('cy-chengguan', () => {
          const sh = new THREE.Shape();
          sh.moveTo(-7, 0);
          sh.lineTo(7, 0);
          sh.lineTo(6.6, 6);
          sh.lineTo(-6.6, 6);
          sh.lineTo(-7, 0);
          const p = new THREE.Path();
          p.moveTo(-1.8, 0.01);
          p.lineTo(1.8, 0.01);
          p.lineTo(1.8, 2.6);
          p.absarc(0, 2.6, 1.8, 0, Math.PI, false);
          p.lineTo(-1.8, 0.01);
          sh.holes.push(p);
          const ge = new THREE.ExtrudeGeometry(sh, { depth: 8, bevelEnabled: false, curveSegments: 10 });
          ge.translate(0, 0, -4);
          ge.rotateY(Math.PI / 2);
          ge.deleteAttribute('uv');
          ge.computeVertexNormals();
          return ge;
        });
        c.add(g, { mat: 'rubbleWall', group: o.group });
        c.at({ y: 6 }, (q) => hall(q, pieces, { group: o.group, bays: [3.0, 3.4, 3.0], deep: [1.2, 3.6, 1.2], colH: 3.0, roof: 'xieshan', porch: 'sn', plinth: 0.2, out: 0.3, rows: 5, tile: 0.46, paint: 'su', lattice: 1, doors: [1], backDoors: [1], stairs: [] }));
      });
    },
  },
  {
    id: 'zlt', name: '泽兰堂', region: 'cyN',
    houses: [
      ['A', -30, 100, 's', 0, {}, '泽兰堂'],
      ['D', -30, 128, 's', 1, {}, '翠交轩'],
      ['D', 18, 108, 's', 2, {}, '平畴交远风'],
      ['F', 92, 112, 's', 1, {}, '丛芳榭'],
    ],
    walls: [[-50, 93, -50, 122], [-10, 93, -10, 122], [-50, 93, -10, 93]],
    lang: [[-21.5, 128, -10, 128]],
    rocks: [[-30, 136, 4, 9], [60, 124, 3, 5]],
    yards: [[-49, 94, -11, 121]],
    pines: [[-42, 108], [-18, 108]],
    extra(b, pieces, o) {
      twoStorey(b, pieces, -30, 114, { ...o, bays: [3.0, 3.2, 3.4, 3.2, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.4, lattice: 1, plinth: 0.5 }); // 爱山楼
    },
  },
  {
    id: 'szl', name: '狮子林', region: 'cyNE',
    houses: [
      ['F', 376, 214, 'w', 2, {}, '纳景堂'],
      ['D', 372, 188, 'w', 1, {}, '清淑斋'],
    ],
    walls: [],
    lang: [[372, 196, 372, 206]],
    // 一大片太湖石假山（仿苏州狮子林）
    rocks: [[362, 236, 9, 26], [384, 236, 5, 10], [360, 198, 5, 12], [388, 196, 3, 6]],
    yards: [[356, 178, 394, 258]],
    pines: [[386, 252], [358, 214]],
    extra(b, pieces, o) {
      twoStorey(b, pieces, 382, 250, { ...o, ry: -Math.PI / 2, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.2, 1.2], colH: 3.3, lattice: 2, plinth: 0.5 }); // 清閟阁
      polyPavilion(b, pieces, 362, 236, { sides: 6, r: 2.0, colH: 2.8, group: o.group, region: o.region, plinth: 0.3, y: 4.2 }); // 占峰亭（假山顶上）
      // 虹桥：东面河上一座石拱桥
      b.at({ x: 403, z: 200, region: o.region }, (c) => archBridge(c, pieces, { group: o.group, L: 16, w: 3.4, top: 2.4 }));
    },
  },
  {
    id: 'yll', name: '玉玲珑馆', region: 'cyE',
    houses: [
      ['F', 260, 484, 's', 1, {}, '正谊明道'],
      ['D', 260, 460, 's', 2, {}, '林光澹碧'],
      ['B', 286, 488, 'w', 0, {}, '鹤安斋'],
      ['A', 234, 508, 'e', 0, { roof: 'xuanshan' }, '蹈和堂'],
    ],
    walls: [[240, 470, 240, 500], [280, 470, 280, 476], [240, 470, 250, 470], [270, 470, 280, 470]],
    lang: [[270.6, 484, 280, 484]],
    rocks: [[300, 462, 3, 6], [228, 476, 3, 5]],
    yards: [[241, 471, 279, 499]],
    pines: [[248, 496], [272, 496]],
    extra(b, pieces, o) {
      // 昭旷亭：南面隔水
      polyPavilion(b, pieces, 262, 566, { sides: 4, r: 2.6, colH: 3.2, group: o.group, region: o.region, plinth: 0.6 });
      // 岛上下来的两道平桥（南、西）
      flatBridge(b, 260, 549, { ry: Math.PI / 2, len: 22, kind: 'stone', group: o.group, region: o.region });
      flatBridge(b, 193, 486, { ry: 0, len: 24, kind: 'stone', group: o.group, region: o.region });
    },
  },
  {
    id: 'yqz', name: '映清斋', region: 'cyE',
    houses: [
      ['F', 340, 568, 's', 1, {}, '映清斋'],
      ['B', 320, 552, 'e', 0, { roof: 'xuanshan' }],
      ['B', 360, 552, 'w', 0, { roof: 'xuanshan' }],
    ],
    walls: [[310, 540, 370, 540], [310, 540, 310, 576], [370, 540, 370, 576]],
    lang: [],
    rocks: [[340, 590, 3, 5]],
    yards: [[311, 541, 369, 575]],
    pines: [[328, 560], [352, 560]],
  },
  {
    id: 'jy', name: '鉴园', region: 'cySE',
    houses: [
      ['F', 485, 628, 'w', 2, { open: true, sideWalls: false, doors: [0, 1, 2, 3, 4], backDoors: [0, 1, 2, 3, 4] }, '鉴园'],
      ['B', 490, 606, 's', 0, {}, '漱琼斋'],
      ['B', 506, 630, 'w', 0, {}, '师善堂'],
    ],
    walls: [],
    lang: [[490, 610.6, 490, 620.5]],
    rocks: [[476, 648, 3, 5]],
    yards: [[478, 598, 512, 640]],
    pines: [],
  },
  {
    id: 'ry', name: '如园', region: 'cySE',
    houses: [
      ['G', 396, 712, 'w', 3, {}, '如园门'],
      ['F', 422, 714, 's', 1, {}, '敦素堂'],
    ],
    walls: [[398, 696, 398, 707], [398, 717, 398, 734], [398, 734, 476, 734], [476, 696, 476, 734]],
    lang: [[433.8, 712, 444, 712]],
    rocks: [[452, 718, 4, 9], [410, 728, 3, 5]],
    yards: [[399, 697, 475, 733]],
    pines: [[412, 724], [462, 724]],
    extra(b, pieces, o) {
      twoStorey(b, pieces, 444, 699, { ...o, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.2, 1.2], colH: 3.3, lattice: 1, plinth: 0.5 }); // 冠霞阁
      twoStorey(b, pieces, 466, 701, { ...o, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.2, 1.2], colH: 3.2, lattice: 2, plinth: 0.5 }); // 明漪楼
    },
  },
  {
    id: 'dgm', name: '东宫门', region: 'cySE',
    houses: [
      ['B', 498, 536, 'e', 0, {}],
      ['B', 498, 584, 'e', 0, {}],
    ],
    walls: [[492, 520, 492, 550], [492, 570, 492, 600]],
    lang: [],
    rocks: [],
    yards: [[486, 522, 512, 598]],
    pines: [],
    extra(b, pieces, o) {
      // 东宫门（大东门）：楼宇上下各七楹，东向
      twoStorey(b, pieces, 500, 560, { ...o, ry: Math.PI / 2, bays: [3.0, 3.2, 3.4, 3.8, 3.4, 3.2, 3.0], deep: [2.4, 2.4], colH: 4.0, lattice: 3, plinth: 0.9, stairs: [{ side: 's', at: 0, w: 5 }] });
    },
  },
];

/** 一座石拱桥（单孔，桥面拱起），局部原点在桥正中水面，沿 x 走向 */
function archBridge(c, pieces, { group, L = 16, w = 3.4, top = 2.4 }) {
  const g = pieces.geo(`cy-arch-${L}-${w}-${top}`, () => {
    const sh = new THREE.Shape();
    const r = Math.min(3.2, L / 4);
    sh.moveTo(-L / 2, -2.2);
    sh.lineTo(-L / 2, 0.05);
    sh.lineTo(-r, top);
    sh.lineTo(r, top);
    sh.lineTo(L / 2, 0.05);
    sh.lineTo(L / 2, -2.2);
    sh.lineTo(r, -2.2);
    sh.absarc(0, -2.2, r, 0, Math.PI, false);
    sh.lineTo(-L / 2, -2.2);
    const ge = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 14 });
    ge.translate(0, 0, -w / 2);
    ge.deleteAttribute('uv');
    ge.computeVertexNormals();
    return ge;
  });
  c.add(g, { mat: 'marble', group });
}

/**
 * 法慧寺多宝琉璃塔：白石须弥座上，下面两层方的、中间两层八角、顶上三层圆的，一层一圈琉璃瓦檐，顶上鎏金宝顶。
 * 塔身各层用绿、黄、蓝、紫几色琉璃（各层用哪色是推定的）。高约 23.5 米。局部原点在塔座正中地面
 */
function glazedPagoda(c, pieces, { group }) {
  const o = { group };
  const ro = { group: group + '-roof' };
  const prism = (n) => pieces.geo(`jz-polybase-${n}`, () => {
    const g = new THREE.CylinderGeometry(1, 1, 1, n);
    g.translate(0, 0.5, 0);
    g.rotateY(Math.PI / n);
    g.deleteAttribute('uv');
    return g;
  });
  // 一层一圈的瓦檐：和亭子的屋面同一套瓦垄，各层大小不同，一层一份。脊并进瓦面里（uv 落在 -1：着色器不在脊上画瓦缝）
  const eave = (i, n, R, topR, rise) => {
    let T = null;
    const make = () => {
      if (T) return T;
      T = pavilionRoof({ sides: n, r: R, topR, rise, tile: n === 4 ? 0.24 : 0.19, rows: topR ? 3 : 6, lip: 0.06, seed: 40 + i });
      if (!T.ridges) return T;
      const m = T.ridges.attributes.position.count;
      T.ridges.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: m * 2 }, (_, k) => (k % 2 ? -1 : 0)), 2));
      T.tiles = mergeGeometries([T.tiles, T.ridges], false);
      return T;
    };
    return [pieces.geo(`cy-pagoda-eave-${i}`, () => make().tiles), pieces.geo(`cy-pagoda-soffit-${i}`, () => make().soffit)];
  };
  const roof = (i, n, R, topR, rise, y0) => {
    const [t, s] = eave(i, n, R, topR, rise);
    c.add(t, { y: y0, mat: 'tileYellow', ...ro });
    c.add(s, { y: y0, mat: 'soffit', ...ro, noShadow: true });
  };
  // 须弥座
  c.box(7.8, 0.5, 7.8, { mat: 'marble', ...o, plain: true });
  c.box(7.0, 0.7, 7.0, { y: 0.5, mat: 'marble', ...o, plain: true });
  c.box(7.6, 0.4, 7.6, { y: 1.2, mat: 'marble', ...o, plain: true });
  let y = 1.6;
  // [边数, 角上半径, 身高, 塔身色, 檐出]
  // 照片上塔很瘦高、檐出得浅：下层塔身宽约五米，各层檐只挑出六七十厘米
  const tiers = [
    [4, 3.55, 4.6, 'paintGreen', 0.8],
    [4, 3.0, 1.3, 'paintYellow', 0.65],
    [8, 2.3, 3.6, 'paintGreen', 0.65],
    [8, 2.05, 0.85, 'paintYellow', 0.6],
    [8, 1.8, 2.8, 'paintBlue', 0.6],
    [16, 1.4, 0.85, 'paintPurple', 0.55],
    [16, 1.1, 0.85, 'paintGreen', 0.5],
  ];
  const niche = pieces.geo('cy-pagoda-niche', () => {
    const arch = (w, h) => [[-w, -h], [w, -h], ...Array.from({ length: 7 }, (_, k) => [Math.cos((k / 6) * Math.PI) * w, h * 0.45 + Math.sin((k / 6) * Math.PI) * w])];
    const ring = extrudeOutline(arch(0.14, 0.2), 0.05, { holes: [arch(0.1, 0.16).reverse()] });
    const body = extrudeOutline([[-0.08, -0.15], [0.08, -0.15], [0.07, -0.08], [0.045, 0.0], [-0.045, 0.0], [-0.07, -0.08]], 0.04);
    const head = new THREE.SphereGeometry(0.036, 6, 4).translate(0, 0.045, 0.005);
    return merge([ring, body, head]);
  });
  tiers.forEach(([n, r, h, mat, ov], i) => {
    c.add(prism(n), { y, sx: r, sy: h, sz: r, mat, ...o });
    // 每面一个佛龛（暗色）带黄框
    if (h > 2) {
      for (let k = 0; k < n; k++) {
        const a = Math.PI / 2 + (k / n) * Math.PI * 2;
        const d = r * Math.cos(Math.PI / n) + 0.02;
        const fw = Math.min(1.5, 2 * r * Math.sin(Math.PI / n) * 0.42);
        c.at({ x: Math.cos(a) * d, z: Math.sin(a) * d, ry: Math.PI / 2 - a }, (q) => {
          q.box(fw + 0.16, h * 0.62 + 0.16, 0.06, { y: y + h * 0.18 - 0.08, mat: 'paintYellow', ...o, plain: true, noShadow: true });
          q.box(fw, h * 0.62, 0.08, { y: y + h * 0.18, mat: 'paintPurple', ...o, plain: true, noShadow: true });
          // 塔身一排排拱券形的黄琉璃小龛，里头坐一尊小佛（有几行几列、龛的样子都是推定的）
          const nx = Math.max(2, Math.round(fw / 0.36));
          const ny = Math.round((h * 0.62) / 0.5);
          for (let u = 0; u < nx; u++) for (let v = 0; v < ny; v++) q.add(niche, { x: ((u + 0.5) / nx - 0.5) * fw, y: y + h * 0.18 + ((v + 0.5) / ny) * h * 0.62, z: 0.04, sx: Math.min(1, fw / nx / 0.36), mat: 'paintYellow', ...o, noShadow: true });
        });
      }
    }
    // 矮的几层：绕塔一圈佛龛（推定的）
    if (h < 2) {
      const fw = 2 * r * Math.sin(Math.PI / n);
      const s = Math.min(1.4, (h - 0.32) / 0.56);
      const m = Math.max(1, Math.floor(fw / (0.4 * s)));
      for (let k = 0; k < n; k++) {
        const a = Math.PI / 2 + (k / n) * Math.PI * 2;
        const d = r * Math.cos(Math.PI / n);
        c.at({ x: Math.cos(a) * d, z: Math.sin(a) * d, ry: Math.PI / 2 - a }, (q) => {
          for (let u = 0; u < m; u++) q.add(niche, { x: ((u + 0.5) / m - 0.5) * fw * 0.94, y: y + (h - 0.32) / 2 - 0.03, s, mat: mat === 'paintYellow' ? 'paintGreen' : 'paintYellow', ...o, noShadow: true });
        });
      }
    }
    // 角上的黄琉璃角柱
    if (n <= 8) for (let k = 0; k < n; k++) {
      const a = Math.PI / 2 - Math.PI / n + (k / n) * Math.PI * 2;
      c.box(0.2, h, 0.2, { x: Math.cos(a) * r * 0.99, y, z: Math.sin(a) * r * 0.99, ry: -a, mat: 'paintYellow', ...o, plain: true, noShadow: true });
    }
    y += h;
    // 檐下一圈额枋
    c.add(prism(n), { y: y - 0.32, sx: r + 0.08, sy: 0.32, sz: r + 0.08, mat: 'paintYellow', ...o, noShadow: true });
    const R = r + ov;
    if (i === tiers.length - 1) {
      // 顶上攒尖，宝顶
      const rh = R * 0.95;
      roof(i, n, R, 0, rh, y);
      y += rh;
      const ball = pieces.geo('cy-ball', () => new THREE.SphereGeometry(0.5, 12, 9));
      const cone = pieces.geo('cy-cone', () => new THREE.ConeGeometry(0.5, 1, 12).translate(0, 0.5, 0));
      c.add(cone, { y: y - 0.2, sx: 0.9, sy: 0.8, sz: 0.9, mat: 'gold', ...ro, noShadow: true });
      c.add(ball, { y: y + 0.85, sx: 1.25, sy: 1.15, sz: 1.25, mat: 'gold', ...ro });
      c.add(cone, { y: y + 1.3, sx: 0.55, sy: 1.6, sz: 0.55, mat: 'gold', ...ro, noShadow: true });
      c.add(ball, { y: y + 3.0, sx: 0.5, sy: 0.6, sz: 0.5, mat: 'gold', ...ro, noShadow: true });
      return;
    }
    const hs = R * 0.43 * Math.cos(Math.PI / n) * 0.55; // 檐的坡高
    roof(i, n, R, tiers[i + 1][1] - 0.03, hs, y - 0.05); // 瓦面一直铺到上一层塔身的墙根
    y += hs - 0.1;
  });
}

export const scenesCy = {
  name: 'scenes',
  pave({ R }) {
    R.blur(1.2);
    for (const S of SCENES) {
      for (const h of S.houses) {
        const [x0, z0, x1, z1] = houseRect(h, 1.2);
        R.rect(x0, z0, x1, z1);
      }
    }
    R.blur(0);
  },
  build(pieces) {
    for (const S of SCENES) {
      const { b } = buildCompound(pieces, { name: 'cs' + S.id, seed: 5600 + S.id.length * 7 + S.id.charCodeAt(0), houses: S.houses, walls: S.walls, lang: S.lang, rocks: S.rocks, region: S.region, phase: [0.3, 0.68], paint: S.paint });
      S.extra?.(b, pieces, { group: 'cs' + S.id, region: S.region, ...(S.paint ? { paint: S.paint } : {}) });
    }
    // 流香渚：海岳开襟池西岸一座临水的方亭
    const b = new Builder(pieces, { mat: 'stone', group: 'cssyz', fate: 'rise', region: 'cyHy', seed: 5690 });
    polyPavilion(b, pieces, -326, 362, { sides: 4, r: 3.0, colH: 3.2, group: 'cssyz', region: 'cyHy', plinth: 0.6 });
  },
};

// 种树：各处的房子、院子盛时不长树；院里几株松
for (const S of SCENES) {
  for (const h of S.houses) CY_THEN.push(houseRect(h, 2.5, 5));
  for (const y of S.yards || []) CY_THEN.push(y);
  for (const p of S.pines || []) CY_PINES.push(p);
}
// 琉璃塔机位望塔的视线上两个时代都不长树
CY_BOTH.push([[-279, 172], [-287, 164], [-317, 125], [-309, 133]]);
CY_THEN.push([-330, 110, -296, 148], [-336, 354, -316, 370], [-150, 555, -120, 580], [-194, 500, -166, 528], [-186, 752, -166, 776], [-170, 770, -150, 790], [436, 690, 476, 708], [480, 540, 512, 580]);
