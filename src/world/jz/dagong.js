import * as THREE from 'three';
import { yardWall } from './hall.js';
import { ribbonGeometry } from './ribbon.js';
import { J } from './layout.js';
import { yard } from '../xb/kit.js';

/**
 * 大宫门、外朝房、东西门罩、扇面湖：圆明园的正门一区，出入贤良门（二宫门）以南（2026 年 12 月补）。
 * 【文/报道】大宫门五楹，雍正三年（1725 年）建成，是三园宫门里规格最高、规模最大的一座；1860 年被焚，同治年间重修半途停工。
 *   2016–2019 年分四期发掘，出土大宫门、东西门罩、金水桥、河道、外朝房、水房、道路和广场的遗址（中国日报 2019 年 1 月、环球网的报道）。
 *   由南往北的次序：扇面湖 —— 大宫门（门外东西朝房）—— 金水河和桥 —— 出入贤良门 —— 正大光明殿。
 * 【遗址】卫星影像（2026 年 12 月）：出入贤良门的保护棚往南到 z≈1405 一条马路之间是一片林子，看不出基址；林子里有两小块深色的水。
 * 【推定】没有查到发掘的平面图和尺寸：大宫门离出入贤良门多远（取约 75 米）、各座的开间和大小、外朝房在门外两侧、
 *   东西门罩的位置、园南墙在这一段的走法、扇面湖的大小和弧度 —— 都是推定的。今天这里是林子，"今天"那一面湖盖回平地。
 */
const X = J.x;
const ARC = Array.from({ length: 9 }, (_, i) => {
  const a = ((55 + i * (70 / 8)) * Math.PI) / 180;
  return [X + Math.cos(a) * 88, 1300 + Math.sin(a) * 88];
});
J.waters.push({ w: 20, line: ARC });
J.dg = { x0: X - 160, x1: X + 160, z0: 1290, z1: 1412 };

export const dagong = {
  name: 'dagong',
  pave({ R, S }) {
    R.blur(1.2);
    R.rect(X - 6, 1311, X + 6, 1356); // 门外的御路
    R.rect(X - 14, 1299, X + 14, 1313); // 大宫门的散水
    R.blur(0);
    S.blur(3);
    S.rect(X - 62, 1290, X + 62, 1360); // 门内外的场子：素土（同正大光明，推定）
  },
  build(pieces) {
    const b = yard(pieces, {
      name: 'jzdg', seed: 8201, origin: [X, 1306], region: 'jzdg', phase: [0.32, 0.7], tilt: 0,
      houses: [
        [{ bays: [3.6, 3.8, 4.2, 3.8, 3.6], deep: [1.5, 6.0, 1.5], colH: 4.4, roof: 'xieshan', porch: 'sn', doors: [1, 2, 3], backDoors: [1, 2, 3], open: true, over: 1.3, plinth: 1.0 }, 0, 0, 's', 3], // 大宫门五楹
        ['A', -38, 30, 'e', 0], ['A', 38, 30, 'w', 0], // 外朝房
        [{ bays: [3.4], deep: [2.2, 2.2], colH: 3.4, roof: 'xuanshan', doors: [0], backDoors: [0], open: true }, -64, 0, 's', 3], // 西门罩
        [{ bays: [3.4], deep: [2.2, 2.2], colH: 3.4, roof: 'xuanshan', doors: [0], backDoors: [0], open: true }, 64, 0, 's', 3], // 东门罩
      ],
    });
    const w = { group: 'jzdgl', h: 4.6, mat: 'redwall', t: 0.9 };
    for (const [x0, x1] of [[X - 160, X - 66], [X - 62, X - 10], [X + 10, X + 62], [X + 66, X + 160]]) yardWall(b, pieces, x0, 1306, x1, 1306, w);
  },
  // 扇面湖今天没有：盖一层和四周一样的地面，复原时沉下去
  attach(group, ground) {
    const m = new THREE.Mesh(ribbonGeometry([ARC], () => 13), ground.fillMaterial());
    m.position.y = 0.03;
    m.receiveShadow = true;
    group.add(m);
    this.fill = m;
  },
  setProgress(p) {
    if (!this.fill) return;
    const k = Math.min(1, Math.max(0, (p - 0.12) / 0.16));
    this.fill.position.y = 0.03 - k * k * (3 - 2 * k) * 2.6;
    this.fill.visible = k < 1;
  },
};
