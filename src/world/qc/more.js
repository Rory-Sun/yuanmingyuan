import * as THREE from 'three';
import { twoStorey, flatBridge } from '../jz/compound.js';
import { FACE } from '../jz/jiuzhou.js';
import { Q, QC_THEN, PG, grid } from './layout.js';
import { yard, ringWall } from '../xb/kit.js';

/**
 * 绮春园补的几处（2026 年 12 月）：喜雨山房和烟雨楼、绿满轩和畅和堂、惠济祠和河神庙、心镜轩、卧云轩。
 * 【文/研究文章，转述，没有核对原文】
 *   畅和堂、绿满轩：含晖楼南面的南、北两座岛上（畅和堂在南，嘉庆十八年即 1813 年建成）；
 *   惠济祠、河神庙：园西南角并排两座庙，惠济祠在东、河神庙在西，仿淮安清口的惠济祠，嘉庆二十二年（1817 年）建成 —— 晚于 1814，
 *     时间轴拉到盛时那一头时也照样立着（同园里别的嘉庆晚期建筑一样，不按年份逐座隐去）；
 *   喜雨山房：西路东北角，和知乐轩、烟雨楼一组，正殿五间；烟雨楼在喜雨山房北面岛的南岸，嘉庆十五年（1810 年）添，两层五间，仿嘉兴烟雨楼；
 *   心镜轩：园东南部（2007 年勘查过）；卧云轩：在春泽斋、生冬室一带，确切位置没有查到。云漪馆没有查到任何东西，没有做。
 * 【推定】以上每一处的具体位置、大小、朝向；两片湖和湖里的岛（文字只说"岛"，湖的形状、大小没有依据）；桥。
 *   这两片湖今天都在学校的地上，"今天"那一面盖回平地。
 */
// 喜雨山房北面的湖和烟雨楼的岛；含晖楼南面的湖和南北两岛
const LAKES = [[-612, 834, -528, 880, 8], [-732, 1394, -612, 1492, 10]];
const ISLES = [[-590, 843, -554, 869, 4], [-702, 1404, -648, 1436, 5], [-702, 1450, -648, 1480, 5]];
Q.waters.push(...LAKES);
Q.lands.push(...ISLES);
QC_THEN.push([-596, 884, -520, 918], [-710, 1400, -640, 1486], [-930, 1498, -846, 1544], [66, 1420, 106, 1462], [-494, 1016, -466, 1044]);

export const more = {
  name: 'more',
  pave({ R }) {
    R.blur(1.2);
    R.rect(-588, 892, -556, 912); // 喜雨山房前
    R.rect(-918, 1504, -892, 1540); // 河神庙院
    R.rect(-881, 1504, -855, 1540); // 惠济祠院
    R.blur(0);
  },
  build(pieces) {
    const ph = [0.3, 0.68];
    // ---- 喜雨山房、知乐轩；北面岛上烟雨楼（两层五间）----
    const b = yard(pieces, {
      name: 'qcmo', seed: 9401, origin: [-572, 900], region: 'qcxy', phase: ph, tilt: Q.tilt,
      houses: [['F', 0, 0, 's', 1], ['B', 30, 4, 'w', 0]], // 喜雨山房五间、知乐轩
    });
    const o = { group: 'qcmo', region: 'qcxy' };
    twoStorey(b, pieces, -572, 861, { ...o, ry: 0, bays: [3.0, 3.2, 3.4, 3.2, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.4, lattice: 2, plinth: 0.7 }); // 烟雨楼
    flatBridge(b, -572, 875, { ry: -Math.PI / 2, len: 13, w: 2.6, kind: 'stone', ...o });

    // ---- 含晖楼南面：北岛绿满轩、南岛畅和堂 ----
    yard(pieces, {
      name: 'qcmo', seed: 9402, origin: [-675, 1420], region: 'qcch', phase: ph, tilt: 0,
      houses: [['D', 0, 0, 's', 2], ['F', 0, 46, 's', 1]], // 绿满轩、畅和堂
    });
    const oc = { group: 'qcmo', region: 'qcch' };
    flatBridge(b, -675, 1399, { ry: -Math.PI / 2, len: 12, w: 2.6, kind: 'stone', ...oc });
    flatBridge(b, -675, 1443, { ry: -Math.PI / 2, len: 18, w: 2.6, kind: 'stone', ...oc });
    flatBridge(b, -675, 1486, { ry: -Math.PI / 2, len: 12, w: 2.6, kind: 'stone', ...oc });

    // ---- 西南角：河神庙（西）、惠济祠（东），各一座小院：山门、正殿 ----
    for (const [x, seed] of [[-905, 9403], [-868, 9404]]) {
      yard(pieces, {
        name: 'qcmo', seed, origin: [x, 1521], region: 'qchj', phase: ph, tilt: 0,
        houses: [['B', 0, 15, 's', 0, { roof: 'xieshan' }], ['A', 0, -5, 's', 3, { roof: 'xieshan', roofMat: 'tileYellow', ridgeMat: 'glazeGreen' }]],
        walls: ringWall(-14, -19, 14, 19, [['s', 0, 5]]),
        wall: { mat: 'redwall' },
      });
    }

    // ---- 心镜轩（东南）、卧云轩（春泽斋西）----
    yard(pieces, {
      name: 'qcmo', seed: 9405, origin: [86, 1441], region: 'qcxj', phase: ph, tilt: Q.tilt,
      houses: [['D', 0, -2, 's', 1], ['B', -12, 10, 'e', 0]],
      walls: ringWall(-18, -16, 18, 18, [['s', 0, 4]]),
    });
    yard(pieces, {
      name: 'qcmo', seed: 9406, origin: [-480, 1030], region: 'qccz', phase: ph, tilt: Q.tilt,
      houses: [['D', 0, 0, 'e', 1]],
    });
  },
  // 两片湖今天都在学校的地上：盖一层和四周一样的地面，复原时沉下去
  attach(group, ground) {
    this.fills = LAKES.map(([x0, z0, x1, z1]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 3, z1 - z0 + 3).rotateX(-Math.PI / 2), ground.fillMaterial());
      m.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2);
      m.receiveShadow = true;
      group.add(m);
      return m;
    });
    // 宫门里的月牙河今天是两道门之间的砖地：整个院子盖一层和四周一样的地面（同一张遮罩，接不出边），复原时沉下去
    const yard = new THREE.Mesh(new THREE.PlaneGeometry(58, 27).rotateX(-Math.PI / 2), ground.fillMaterial());
    const [yx, yz] = grid(PG.x, PG.z, -2, -19.5, PG.tilt);
    yard.position.set(yx, 0.03, yz);
    yard.rotation.y = PG.tilt;
    yard.receiveShadow = true;
    group.add(yard);
    this.fills.push(yard);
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
