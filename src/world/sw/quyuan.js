import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { hall } from '../jz/hall.js';
import { polyPavilion, flatBridge, zigzagBridge, twoStorey } from '../jz/compound.js';
import { pailou } from '../fu/fanghu.js';
import { lotusField, riseSummer, sinkAutumn } from '../fu/lotus.js';
import { RNG } from '../../lib/rng.js';
import { W, SW_THEN, SW_NOW, SW_BOTH, SW_PINES } from './layout.js';
import { yard } from '../xb/kit.js';

/**
 * 曲院风荷（《四十景图》第三十六景）：同乐园正南、后湖和福海之间的一条南北向长荷池，一座九孔石桥东西横跨，池北隔一道溪的小岛上是殿宇。
 * 【文】《日下旧闻考》卷八十二：「坐石臨流東南、當碧桐書院正東為麴院風荷，五楹，南嚮。其西佛樓為洛迦勝境」；
 *   「麴院風荷之南跨池東西橋九空，坊楔二，西為金鼇，東為玉蝀。金鼇西南河外室為四圍佳麗，玉蝀東有亭為飲練長虹，
 *   又東南度橋折而北設城闗為寧和鎮，其東南為東樓門」；「麴院風荷之北為同樂園」。乾隆九年诗序："兹處紅衣印波，長虹摇影，風景相似"。
 * 【后人的说法】（都没有给尺寸）主殿五间；洛伽胜境是主殿西侧一座二层小楼，供观音；池北过一座桥亭"棕亭桥"进院；
 *   饮练长虹是"上圆下方的重檐亭"（北京晚报 2017-07-18）；池西北的长堤是"苏堤春晓"，堤上原有三间卷棚敞轩（圆明园官微 2021）；
 *   "水池窄长，中架九孔石桥，横贯东西两岸，成日字形……环池置堤，堤外复绕以曲水"（mhymy 样式雷图页的图说）。
 * 【遗址】荷池今天还在（Google 夏季影像上量的，±3 米）：南北约 250 米（z 693…945）、东西约 78 米；z 800…828 一道横在池当中的土埂就是九孔桥的位置
 *   （"九孔石桥遗址还躺着一些石块"，2017 年的报道），把池子隔成南北两半；埂的南北两侧各有一道今天的曲折木栈道。池西堤外一条细水、池东一条河、
 *   池北一道溪，影像上都看得见。池的大小另有"南北四百余米、东西近一百五十米"一说（北京晚报），和影像对不上，这里照影像。
 * 【推定】桥长是照池宽定的（约 78 米）；九个券的大小、桥面的坡、桥宽 6.4 米、栏杆，都没有记载，是我定的。两座牌坊做成三间四柱三楼、
 *   黄瓦（样子没有记载，借的是福海一带牌坊的做法）。岛上各座房子的位置、开间，主殿和佛楼之间的游廊，后院和东厢，是照"庭院、前后交错、曲廊相接"配的。
 *   饮练长虹做成下层方、上层十二边的重檐亭。四围佳丽三间朝东、宁和镇城关的大小和样子、棕亭桥上的亭子（棕皮顶）都是示意。东楼门 2026 年 12 月补，位置照方位推定、样子示意。
 */
// 荷池（盛时是一整片；今天当中隔着一道土埂）
const POND = [[-1128, 696], [-1110, 692], [-1085, 692], [-1068, 697], [-1060, 708], [-1056, 725], [-1054, 760], [-1054, 800], [-1053, 830], [-1052, 870], [-1053, 910], [-1058, 932], [-1070, 944], [-1090, 948], [-1108, 944], [-1119, 932], [-1123, 905], [-1123, 860], [-1126, 830], [-1131, 800], [-1133, 760], [-1134, 720], [-1132, 705]];
W.waters.push(
  { poly: POND },
  { w: 10, line: [[-1188, 582], [-1174, 610], [-1168, 652], [-1160, 700], [-1153, 750], [-1150, 800], [-1147, 860], [-1143, 920], [-1126, 962], [-1090, 974], [-1058, 972]] }, // 池西：北段是条河，南段是堤外的一道细水
  { w: 9, line: [[-1168, 652], [-1140, 656], [-1112, 650], [-1085, 648], [-1060, 642], [-1044, 640]] }, // 池北的溪（隔开殿宇所在的小岛）
  { w: 14, line: [[-1056, 583], [-1048, 612], [-1044, 640], [-1038, 680], [-1032, 720], [-1028, 760], [-1025, 795], [-1027, 830], [-1034, 870], [-1040, 910], [-1045, 950], [-1058, 972]] }, // 池东的河
  { w: 10, line: [[-1025, 795], [-1004, 802], [-980, 806], [-950, 800]] }, // 往东通福海
);
const O = [-1094, 618]; // 岛上院子的原点
const BZ = 815; // 九孔桥的中线
const BX0 = -1093; // 桥心
W.boxes.swqy = { x0: -1200, x1: -985, z0: 588, z1: 1000 };
SW_THEN.push([-1130, 594, -1060, 642], [-1150, 728, -1134, 756], [-1176, 832, -1154, 856], [-1062, 800, -1000, 846]);
SW_BOTH.push([-1136, 800, -1050, 830]);
// 池西北角堤上今天留一小块不长树：从桥前的低机位飞去西峰秀色，正从这个角上低低掠过（飞行测试撞过树）
SW_NOW.push([-1150, 688, -1124, 736]);
// 苏堤上的树（两个时代都有；盛时是桃柳）
// 堤的北段（z < 750）不种：从这里飞去西峰秀色的航线正从那上面低低掠过
for (let z = 756; z < 800; z += 9) SW_PINES.push([-1140 + ((z / 9) % 2 ? 2.5 : -2.5), z, 'broadleaf']);
for (let z = 842; z < 930; z += 11) SW_PINES.push([-1135 + ((z - 842) % 22 ? 2 : -2), z, 'broadleaf']);

const LOU3 = { bays: [3.0, 3.4, 3.0], deep: [1.2, 4.2, 1.2], colH: 3.2 };

/** 九孔石桥：沿 x 方向长，桥心在原点。返回桥身和桥面高度 */
function nineArch() {
  const Lh = 39;
  const K = 1.08;
  const rs = [1.9, 2.2, 2.5, 2.8, 3.0, 2.8, 2.5, 2.2, 1.9].map((r) => r * K);
  const PIER = 2.4;
  const span = rs.reduce((s, r) => s + 2 * r, 0) + PIER * 8;
  const deckY = (x) => 0.25 + 3.4 * (1 - Math.min(1, Math.abs(x) / Lh) ** 4);
  const sh = new THREE.Shape();
  sh.moveTo(-Lh, -2.6);
  for (let x = -Lh; x <= Lh + 1e-6; x += 1) sh.lineTo(x, deckY(x));
  sh.lineTo(Lh, -2.6);
  sh.closePath();
  const Y0 = -0.35; // 起券的高度（水面上一点）
  let x = -span / 2;
  for (const r of rs) {
    const cx = x + r;
    const h = new THREE.Path();
    h.moveTo(cx - r, -2.2);
    h.lineTo(cx - r, Y0);
    h.absarc(cx, Y0, r, Math.PI, 0, true);
    h.lineTo(cx + r, -2.2);
    h.closePath();
    sh.holes.push(h);
    x += 2 * r + PIER;
  }
  const WD = 6.4;
  const g = new THREE.ExtrudeGeometry(sh, { depth: WD, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -WD / 2);
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return { g, deckY, Lh, WD };
}

export const quyuan = {
  name: 'quyuan',
  pave({ R, S }) {
    S.blur(3); // 《四十景图》上院子画成素土（见 ../ground.js 的 gYard），只有甬路是砖
    R.blur(1);
    S.rect(O[0] - 24, O[1] - 8, O[0] + 20, O[1] + 12);
    R.rect(O[0] - 8, O[1] + 12, O[0] - 3, O[1] + 24); // 往棕亭桥去的甬路
    R.blur(0);
  },
  build(pieces) {
    // ---- 岛上的院子：主殿五间朝南，西侧二层的佛楼洛伽胜境，游廊相接 ----
    yard(pieces, {
      name: 'swqy', seed: 9601, origin: O, region: 'swQy', tilt: 0, phase: [0.28, 0.64],
      houses: [
        [{ bays: [3.3, 3.5, 3.8, 3.5, 3.3], deep: [1.4, 5.2, 1.4], colH: 3.7, roof: 'xieshan', porch: 'sn', doors: [1, 2, 3], backDoors: [2] }, 6, -3, 's', 1, { plinth: 0.6 }], // 曲院风荷
        [LOU3, -21, -3, 's', 1, { two: true }], // 洛伽胜境
        ['B', -6, -20, 's', 0], // 后院的一座（推定）
        ['B', 25, -12, 'w', 0], // 东厢（推定）
      ],
      lang: [[-15.6, -1.5, -3.2, -1.5]],
    });
    const b = new Builder(pieces, { mat: 'stone', group: 'swqy', fate: 'rise', region: 'swQy', seed: 9602 });
    // 棕亭桥：溪上的一座桥亭（棕皮顶，素木）
    flatBridge(b, -1099.5, 649, { ry: Math.PI / 2, len: 14, w: 3.4, kind: 'wood', group: 'swqy', region: 'swQy' });
    polyPavilion(b, pieces, -1099.5, 649, { sides: 4, r: 2.5, colH: 2.9, y: 0.42, plinth: 0.06, group: 'swqy', region: 'swQy', roofMat: 'meadow', colMat: 'woodBare' });

    // ---- 九孔石桥 ----
    const br = nineArch();
    const gBridge = pieces.geo('sw-qy-bridge', () => br.g);
    b.at({ x: BX0, z: BZ }, (c) => {
      c.add(gBridge, { mat: 'stoneAshlar', group: 'swqy' });
      // 栏杆：望柱和栏板顺着桥面的坡走
      const o = { mat: 'marble', group: 'swqy', plain: true, noShadow: true };
      const n = 38;
      for (const s of [-1, 1]) {
        const z = s * (br.WD / 2 - 0.22);
        for (let i = 0; i <= n; i++) {
          const x = -br.Lh + 1 + (i / n) * (2 * br.Lh - 2);
          c.box(0.22, 1.1, 0.22, { x, y: br.deckY(x) - 0.04, z, ...o });
          if (i === n) break;
          const x1 = -br.Lh + 1 + ((i + 1) / n) * (2 * br.Lh - 2);
          const xm = (x + x1) / 2;
          c.box(x1 - x - 0.18, 0.62, 0.13, { x: xm, y: (br.deckY(x) + br.deckY(x1)) / 2 + 0.12, z, rz: Math.atan2(br.deckY(x1) - br.deckY(x), x1 - x), ...o });
        }
      }
    });
    // 金鳌（西）、玉蝀（东）两座牌坊，跨在桥头的路上
    for (const s of [-1, 1]) b.at({ x: BX0 + s * (br.Lh + 6.5), z: BZ, ry: Math.PI / 2 }, (c) => pailou(c, pieces, { mid: 3.6, side: 2.6, h: 5.4, group: 'swqy' }));
    // 饮练长虹：玉蝀东面的重檐亭，下方上圆
    polyPavilion(b, pieces, -1037.5, BZ - 1, { sides: 4, r: 3.0, colH: 3.0, plinth: 0.5, group: 'swqy', region: 'swQy' });
    polyPavilion(b, pieces, -1037.5, BZ - 1, { sides: 12, r: 1.75, colH: 1.25, y: 4.35, plinth: 0, group: 'swqy', region: 'swQy' });
    // 往东南过河的桥，折而北是宁和镇城关
    flatBridge(b, -1027, 833, { ry: 0, len: 18, w: 3, kind: 'wood', group: 'swqy', region: 'swQy' });
    b.at({ x: -1008, z: 818 }, (c) => {
      const brick = { mat: 'brick', group: 'swqy', plain: true };
      for (const s of [-1, 1]) c.box(2.8, 4.4, 5.2, { x: s * 2.9, ...brick });
      c.box(3.0, 1.3, 5.2, { y: 3.1, ...brick });
      c.box(8.9, 0.5, 5.6, { y: 4.4, mat: 'stone', group: 'swqy', plain: true });
      for (const s of [-1, 1]) c.box(8.6, 0.9, 0.4, { y: 4.9, z: s * 2.5, ...brick, noShadow: true });
      c.at({ y: 4.9 }, (q) => hall(q, pieces, { group: 'swqy', bays: [1.8, 2.4, 1.8], deep: [2.6], colH: 2.4, plinth: 0.15, out: 0.3, roof: 'xieshan', rows: 4, tile: 0.4, paint: 'su', lattice: 1, doors: [1], backDoors: [1], stairs: [] }));
    });
    // 东楼门："（宁和镇）其东南为东楼门" —— 砖台门洞上一座两层的门楼（2026 年 12 月补；位置照方位推定，样子借宁和镇的做法放大）
    b.at({ x: -990, z: 846 }, (c) => {
      const brick = { mat: 'brick', group: 'swqy', plain: true };
      for (const s of [-1, 1]) c.box(3.4, 5.2, 6.4, { x: s * 3.5, ...brick });
      c.box(3.6, 1.5, 6.4, { y: 3.7, ...brick });
      c.box(10.8, 0.5, 6.8, { y: 5.2, mat: 'stone', group: 'swqy', plain: true });
      for (const s of [-1, 1]) c.box(10.4, 0.9, 0.4, { y: 5.7, z: s * 3.1, ...brick, noShadow: true });
      c.at({ y: 5.7 }, (q) => twoStorey(q, pieces, 0, 0, { group: 'swqy', ry: 0, bays: [2.4, 3.0, 2.4], deep: [1.0, 3.2, 1.0], colH: 2.8, lattice: 1, plinth: 0.15, stairs: [] }));
    });
    // 四围佳丽：金鳌西南、河外的一室
    yard(pieces, { name: 'swqy', seed: 9603, origin: [-1165, 844], region: 'swQy', tilt: 0, phase: [0.28, 0.64], houses: [['B', 0, 0, 'e', 1]] });
    // 苏堤春晓：池西长堤上的三间卷棚敞轩
    yard(pieces, {
      name: 'swqy', seed: 9604, origin: [-1141.5, 742], region: 'swQy', tilt: 0, phase: [0.28, 0.64],
      houses: [[{ bays: [3.0, 3.4, 3.0], deep: [3.8], colH: 3.2, roof: 'xuanshan', open: true, sideWalls: false, doors: [0, 1, 2], backDoors: [0, 1, 2] }, 0, 0, 'e', 0, { plinth: 0.4 }]],
    });

    // ---- 今天：桥没了，桥的位置是一道横在池里的土埂，上面躺着些石构件；南北各一道曲折的木栈道 ----
    const bt = new Builder(pieces, { mat: 'meadow', group: 'swqy-now', fate: 'rubble', region: 'swQy', seed: 9605 });
    bt.box(82, 0.75, 25, { x: BX0, y: -0.62, z: 814.5, plain: true });
    zigzagBridge(bt, [[-1128, 803], [-1118, 803], [-1118, 797], [-1090, 797], [-1090, 791], [-1078, 791], [-1078, 797], [-1058, 797]], { group: 'swqy-now', region: 'swQy', w: 2.4 });
    zigzagBridge(bt, [[-1121, 841], [-1121, 836], [-1096, 836], [-1096, 831], [-1080, 831], [-1080, 838], [-1056, 838]], { group: 'swqy-now', region: 'swQy', w: 2.4 });
    // 散落的石构件只在今天出现（盛时它们砌在桥上）
    const bs = new Builder(pieces, { mat: 'stone', group: 'swqy-now', fate: 'rubble', region: 'swQy', seed: 9606 });
    const rr = bs.rng;
    for (let i = 0; i < 14; i++) bs.box(rr.range(0.9, 2.2), rr.range(0.3, 0.55), rr.range(0.5, 1.0), { x: BX0 + rr.range(-34, 34), y: 0.1, z: BZ + rr.range(-7, 7), ry: rr.range(0, 3.14), plain: true });
  },
  // 池里的荷：两个时代都有（今天的荷花池还在）。今天是深秋的，盛时是夏天开着花的（"红衣印波"）
  attach(group, ground) {
    const rng = new RNG(9607);
    const pts = [];
    const wet = (x, z) => ground.landAt(x, z) < 0.02;
    for (let i = 0; i < 9000; i++) {
      const x = rng.range(-1134, -1052);
      const z = rng.range(692, 948);
      if (Math.abs(z - BZ) < 16) continue; // 桥下、土埂
      if (z > BZ && Math.hypot((x + 1088) / 22, (z - 885) / 40) < 1 + 0.3 * Math.sin(x * 0.2) * Math.sin(z * 0.13)) continue; // 南半池当中留一片水面
      if (z < BZ && Math.sin(x * 0.13 + 0.4) + Math.sin(z * 0.11 + 1.7) < -1.25) continue;
      if (!(wet(x, z) && wet(x + 2.5, z) && wet(x - 2.5, z) && wet(x, z + 2.5) && wet(x, z - 2.5))) continue;
      pts.push([x, z]);
    }
    this.mesh = lotusField(pts, W.waterY, rng);
    this.summer = lotusField(pts, W.waterY, new RNG(9617), true);
    this.summer.visible = false;
    group.add(this.mesh, this.summer);
  },
  setProgress(p) {
    if (!this.mesh) return;
    sinkAutumn(this.mesh, p);
    riseSummer(this.summer, p);
  },
};
