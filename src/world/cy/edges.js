import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { yardWall } from '../jz/hall.js';
import { twoStorey, polyPavilion, flatBridge } from '../jz/compound.js';
import { FACE, taihuStone } from '../jz/jiuzhou.js';
import { ribbonGeometry } from '../jz/ribbon.js';
import { C } from './layout.js';
import { CY_THEN } from './yards.js';
import { yard } from '../xb/kit.js';
import { L } from '../layout.js';
import { eastWall, eastX, sluiceToday, xylOuterWall, PARK_WALL, SLUICE_POND } from '../northwall.js';

/**
 * 长春园的几处小景和边角（2026 年 12 月补）。
 * 【文】《日下旧闻考》卷八十三（维基文库原文）：
 *   「思永齋西稍南河外為得全閣，南為寳雲樓，北為逺風樓」；
 *   狮子林「為虹橋，為假山，為納景堂，為清閟閣，為藤架，為磴道，為占峯亭，為清淑齋，為小香幢，為探真書屋，為延景樓，為雲林石室，為横碧軒，為水門」
 *   （虹桥、假山、纳景堂、清閟阁、占峰亭、清淑斋早先已做，这里补其余八处）；
 *   蒨园「朗潤齋西有石立於園門内為青蓮朶，齋東南山池間為標勝亭，又東南為别有天，西北為韻天琴，南角門外别院為委宛藏」（补后四处）；
 *   「鑑園之後有船塢」；东宫门「南北朝房各三楹，其外為䕶河，有石橋」。
 * 【推定】以上各处具体的位置、大小、样子（文字只有先后方位）；护河的宽窄和走向；船坞的大小；
 *   长春园东墙、南墙的位置和走法（南墙在宫门一线，西段让开蒨园往南折）—— 园墙文献里没有尺寸，影像上也看不出。
 *   西墙就是圆明园的东墙，照影像上一条斜的旧路线（northwall.js）。三面墙都做青砖、高 3.4 米，照圆明园北墙（唯一查到用料的一段）。
 *   护河、船坞的水今天没有（长春园东面今天是公园以外），"今天"那一面盖回平地；园墙只在盛时有。
 */
const MOAT = [[520, 100], [520, 560], [520, 826]];
const SLIP = [497, 645, 517, 659]; // 鉴园船坞底下的水
C.waters.push({ w: 10, line: MOAT }, [...SLIP, 1]);
// 五空出水闸：福海的水从园墙底下流进来的一段和闸东面那片水（照影像，今天还在，见 northwall.js）
C.waters.push({ w: 12, line: [[-466, 181], [-440, 177], [-414, 178], [-394, 177]] }, { poly: SLUICE_POND });
// 明春门往东到流香渚的山路（「流香渚之西循山逕行即逹圓明園之明春門」；怎么弯是推定的）
const TRAIL = [[eastX(330) + 3, 330], [-382, 333], [-364, 345], [-346, 350], [-331, 361]];
for (let i = 0; i < TRAIL.length - 1; i++) {
  const [ax, az] = TRAIL[i];
  const [bx, bz] = TRAIL[i + 1];
  CY_THEN.push([ax - 1, Math.min(az, bz) - 4, bx + 1, Math.max(az, bz) + 4]);
}
CY_THEN.push([-336, 598, -306, 684], [338, 160, 412, 276], [-226, 744, -214, 758], [-214, 798, -186, 818], [495, 642, 512, 662], [509, 100, 545, 830]);

export const edges = {
  name: 'edges',
  pave({ R }) {
    R.blur(1);
    for (let i = 0; i < TRAIL.length - 1; i++) R.line(...TRAIL[i], ...TRAIL[i + 1], 2.4);
    R.blur(0);
  },
  build(pieces) {
    const ph = [0.3, 0.68];
    // ---- 得全阁一组：思永斋西面河外，北远风楼、当中得全阁、南宝云楼，都朝东临河 ----
    const b = yard(pieces, { name: 'ced', seed: 9301, origin: [-322, 640], region: 'cySW', phase: ph, tilt: 0 });
    const o = { group: 'ced', region: 'cySW' };
    twoStorey(b, pieces, -322, 612, { ...o, ry: FACE.e, bays: [3.0, 3.2, 3.4, 3.2, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.4, lattice: 1, plinth: 0.6 }); // 远风楼
    twoStorey(b, pieces, -322, 640, { ...o, ry: FACE.e, bays: [3.2, 3.6, 3.2], deep: [1.2, 5.0, 1.2], colH: 3.6, lattice: 2, plinth: 0.8 }); // 得全阁
    twoStorey(b, pieces, -322, 668, { ...o, ry: FACE.e, bays: [3.0, 3.2, 3.4, 3.2, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.4, lattice: 1, plinth: 0.6 }); // 宝云楼
    for (const z of [626, 654]) b.box(0.6, 0.2, 10, { x: -322, y: 0, z, mat: 'stone', group: 'ced', plain: true }); // 楼和阁之间的甬路（示意）

    // ---- 狮子林补的八处：藤架、磴道、小香幢、探真书屋、延景楼、云林石室、横碧轩、水门 ----
    yard(pieces, {
      name: 'ced', seed: 9302, origin: [370, 220], region: 'cyNE', phase: ph, tilt: 0,
      houses: [
        ['B', 18, -45, 'w', 0], // 小香幢
        ['B', -20, -38, 's', 1], // 探真书屋
        ['D', -2, 46, 's', 2], // 横碧轩
      ],
    });
    const on = { group: 'ced', region: 'cyNE' };
    twoStorey(b, pieces, 344, 248, { ...on, ry: FACE.e, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.2, 1.2], colH: 3.3, lattice: 1, plinth: 0.5 }); // 延景楼
    // 藤架：纳景堂和清閟阁之间一道木架
    b.at({ x: 388, z: 232, region: 'cyNE' }, (c) => {
      const k = { mat: 'wood', group: 'ced', plain: true };
      for (const z of [-4, 0, 4]) for (const x of [-1.4, 1.4]) c.box(0.18, 2.6, 0.18, { x, z, ...k });
      for (const x of [-1.4, 1.4]) c.box(0.14, 0.14, 8.6, { x, y: 2.6, ...k });
      for (let i = 0; i < 9; i++) c.box(3.4, 0.08, 0.08, { y: 2.74, z: -4 + i, ...k, noShadow: true });
      for (let i = 0; i < 5; i++) c.box(3.2, 0.3, 1.2, { y: 2.82, z: -3.6 + i * 1.8, mat: 'meadow', group: 'ced', plain: true, noShadow: true }); // 藤叶
    });
    // 磴道：假山东面上占峰亭的一溜石阶
    b.at({ x: 368, z: 236, region: 'cyNE' }, (c) => {
      for (let i = 0; i < 7; i++) c.box(1.3, 0.62 * (i + 1), 1.8, { x: 3.5 - i * 1.05, z: 0, mat: 'stone', group: 'ced', plain: true });
    });
    // 云林石室：假山西面的一个石洞
    const stones = [0, 1, 2].map((i) => pieces.geo(`jz-taihu-${i}`, () => taihuStone(5 + i * 13)));
    b.at({ x: 351, z: 224, ry: -Math.PI / 2, region: 'cyNE' }, (c) => {
      c.box(3, 2.8, 5, { y: -0.3, mat: 'glass', group: 'ced', plain: true, noShadow: true });
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) c.add(stones[(i + j) % 3], { x: s * 2.5, y: -0.3 + j * 1.3, z: -1.8 + i * 1.8, sx: 1.7, sy: 1.5, sz: 1.7, ry: i + j * 2, mat: 'taihu', group: 'ced' });
      for (let i = 0; i < 3; i++) for (const x of [-1.4, 0, 1.4]) c.add(stones[i % 3], { x, y: 2.6, z: -1.8 + i * 1.8, sx: 1.9, sy: 1.4, sz: 1.9, ry: i * 2 + x, mat: 'taihu', group: 'ced' });
    });
    // 水门：东面河上进水的一道石门（两座石墩、一道过梁、上面一溜瓦顶）
    b.at({ x: 403, z: 172, region: 'cyNE' }, (c) => {
      const k = { mat: 'stone', group: 'ced', plain: true };
      for (const x of [-7, 7]) c.box(2.4, 5.4, 3, { x, y: -1.4, ...k });
      c.box(16.4, 1.1, 3, { y: 3.4, ...k });
      c.box(17.4, 0.5, 3.8, { y: 4.5, mat: 'tileGrey', group: 'ced', plain: true });
    });

    // ---- 蒨园补的四处：标胜亭（朗润斋东南山池间）、别有天（又东南）、韵天琴（西北）、委宛藏（南角门外别院）----
    const oq = { group: 'ced', region: 'cySW' };
    polyPavilion(b, pieces, -191, 781, { ...oq, sides: 4, r: 2.2, colH: 3.0, plinth: 1.2 }); // 标胜亭（在叠石上）
    polyPavilion(b, pieces, -220, 751, { ...oq, sides: 6, r: 2.0, colH: 2.9, plinth: 0.5 }); // 韵天琴
    // 别有天：叠石当中的一道石门洞
    b.at({ x: -165, z: 786, region: 'cySW' }, (c) => {
      c.box(2.2, 2.6, 2.4, { y: -0.2, mat: 'glass', group: 'ced', plain: true, noShadow: true });
      for (const s of [-1, 1]) for (let j = 0; j < 2; j++) c.add(stones[j], { x: s * 2.1, y: -0.3 + j * 1.3, sx: 1.6, sy: 1.4, sz: 1.8, ry: s + j, mat: 'taihu', group: 'ced' });
      for (const x of [-1.2, 1.2]) c.add(stones[2], { x, y: 2.4, sx: 1.8, sy: 1.2, sz: 1.8, ry: x, mat: 'taihu', group: 'ced' });
    });
    yard(pieces, {
      name: 'ced', seed: 9303, origin: [-200, 808], region: 'cySW', phase: ph, tilt: 0,
      houses: [['B', 0, 2, 'n', 1]], // 委宛藏
      walls: [[-13, -9, -3, -9], [3, -9, 13, -9], [-13, -9, -13, 9], [13, -9, 13, 9], [-13, 9, 13, 9]],
    });

    // ---- 鉴园后的船坞：朝东开向护河 ----
    // 三间悬山顶，东面（临水一面）敞着，船从护河开进来；底下是水，台基只砌两边
    yard(pieces, {
      name: 'ced', seed: 9304, origin: [504, 652], region: 'cySE', phase: ph, tilt: 0,
      houses: [[{ bays: [4.2, 4.6, 4.2], deep: [9, 1.2], colH: 3.8, roof: 'xuanshan', porch: 's', doors: [0, 1, 2], open: true, sideWalls: true, plinth: 0.2 }, 0, 0, 'e', 0]],
    });

    // ---- 东宫门外的护河和石桥 ----
    flatBridge(b, 520, 560, { ry: 0, len: 20, w: 6, kind: 'stone', group: 'ced', region: 'cySE' });

    // ---- 园墙（青砖，盛时）：东墙（东宫门、船坞水口处断开）、南墙（宫门一线，西段让开蒨园往南折）----
    // 高、厚、用料都照圆明园北墙（"大城砖砌筑"，northwall.js），和西墙（两园分界那道）一样，转角处接得上
    const wall = { group: 'cedl', ...PARK_WALL };
    pieces.phase('cedl', 0.38, 0.74);
    for (const [x0, z0, x1, z1] of [
      [511.5, 104, 511.5, 544], [511.5, 576, 511.5, 643], [511.5, 661, 511.5, 788], // 东墙
      [511.5, 788, 226, 788], [186, 788, 150, 788], [150, 788, 150, 822], [150, 822, eastX(822), 822], // 南墙
    ]) yardWall(b, pieces, x0, z0, x1, z1, wall);
    // 西墙就是圆明园的东墙（两园分界，照影像上那条斜的旧路线，见 northwall.js）
    eastWall(pieces, 0, 822.35, { group: 'cyew', region: 'cyEw', seed: 9305, phase: [0.38, 0.74] });
    sluiceToday(pieces, { group: 'cyew-now', region: 'cyEw' });
    // 西洋楼最西一院的西墙、南墙（到塔院跟前为止）
    xylOuterWall(pieces, [[L.west2.x0, 0, L.west2.x0, L.west2.z1], [L.west2.x0, L.west2.z1, -328, L.west2.z1]], { group: 'cyxy', region: 'cyEw', seed: 9306 });
  },
  // 护河、船坞的水今天没有：盖一层和四周一样的地面，复原时沉下去
  attach(group, ground) {
    const r = new THREE.Mesh(ribbonGeometry([MOAT], () => 7.5), ground.fillMaterial());
    const [x0, z0, x1, z1] = SLIP;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 2, z1 - z0 + 3).rotateX(-Math.PI / 2), ground.fillMaterial());
    s.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    this.fills = [r, s];
    for (const f of this.fills) {
      f.receiveShadow = true;
      f.position.y = 0.03;
      group.add(f);
    }
  },
  setProgress(p) {
    if (!this.fills) return;
    const k = Math.min(1, Math.max(0, (p - 0.12) / 0.16));
    for (const f of this.fills) {
      f.position.y = 0.03 - k * k * (3 - 2 * k) * 2.6;
      f.visible = k < 1;
    }
  },
};
