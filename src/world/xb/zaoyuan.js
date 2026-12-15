import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { yardWall } from '../jz/hall.js';
import { twoStorey, flatBridge } from '../jz/compound.js';
import { FACE } from '../jz/jiuzhou.js';
import { X } from './layout.js';
import { XB_THEN, XB_NOW } from './yards.js';
import { yard, quad } from './kit.js';

/**
 * 藻园：圆明园西南角的一座园中园（不在四十景里），乾隆二十三年（1758 年）建东半、三十年（1765 年）建西半（一说，没有核对）。
 * 【文】《日下旧闻考》卷八十一：「長春仙館由西南門迤西為藻園」「曠然堂五楹，堂後為貯清書屋，曠然堂東池上為夕佳書屋，稍北為鏡瀾榭，
 *   東南樓為凝眺，為懷新館，西北為湛碧軒，西南為湛清華」。藻园门是南墙上偏西的一座园门。
 * 【研究文章（转载，没有核对原文）】一座十三间的两层船坞是这一组的中心，前面的粹藻楼把它挡住；镜澜榭独立在东面的湖里；
 *   这里是从园外进船的水口 —— 乾隆七年（1742 年）的档案记着皇帝由藻园门进园、在这里上船。
 *   1994 年居民迁出后勘查：房子围着船坞，占一片约 105 × 95 米的曲尺形地；整片南北约 190 米、东西约 125 米（低等级来源）。
 * 【遗址】卫星影像（2026 年 12 月量）：西南角园墙一线（西 x≈-2018，南 z≈1208）里是一片草地和小路，
 *   东边一条南北向的长湖（x -1924…-1860），南头一直伸到南墙；墙根里 (-1990…-1920, 1170…1210) 有一片打着方格的探方。
 *   地面上看不出房基。据公园方面的旧网页（摘要），只留下一块刻着"翠照""绮交"的石门额。
 * 【推定】把东边的长湖当作"旷然堂东池"和进船的水路：镜澜榭放在湖里，船坞沿湖西岸南北向、朝东开向水面，粹藻楼在船坞西面挡着；
 *   各座的位置、开间、楼的层数、园墙和门的位置 —— 都是照文字方位推定的，没有平面图核对。
 */
const ZY = { x: -1950, z: 1120 };
const at = (u, v) => [ZY.x + u, ZY.z + v];
X.boxes.xbzy = { x0: -2025, x1: -1855, z0: 1015, z1: 1225 };
// 船坞底下引进来的一湾水（接长湖）
X.waters.push([-1917, 1112, -1900, 1158, 2]);
XB_THEN.push(quad(at, -66, -94, 36, 90));
XB_NOW.push([-1992, 1168, -1918, 1206]);

export const zaoyuan = {
  name: 'zaoyuan',
  pave({ R, B }) {
    R.blur(1.2);
    R.rect(-1978, 1083, -1942, 1102); // 旷然堂前的院子
    R.rect(-1963, 1102, -1957, 1206); // 藻园门进来的甬路
    R.rect(-1957, 1128, -1930, 1134); // 去船坞
    R.blur(0);
    // 今天：墙根里那片探方（打着方格的土）
    B.rect(-1990, 1171, -1920, 1206);
  },
  build(pieces) {
    const b = yard(pieces, {
      name: 'xbzy', seed: 7901, origin: [ZY.x, ZY.z], region: 'xbZy', phase: [0.26, 0.64], tilt: 0,
      houses: [
        ['F', -10, -45, 's', 1], // 旷然堂五楹
        ['A', -10, -68, 's', 2], // 贮清书屋
        ['B', -42, -78, 's', 0], // 湛碧轩（西北）
        ['D', -40, 48, 'e', 1], // 湛清华（西南）
        ['D', 34, -42, 'e', 2], // 夕佳书屋（旷然堂东，临水）
        ['B', 0, 70, 's', 0], // 怀新馆
        [{ bays: [3.2, 3.6, 3.2], deep: [2.3, 2.3], colH: 3.4, roof: 'xuanshan', doors: [1], backDoors: [1], open: true }, -10, 88, 's', 3], // 藻园门
      ],
      walls: [
        [-68, -90, -68, 88], // 西墙
        [-68, 88, -16, 88], [-4, 88, 70, 88], // 南墙（当中留门；东头到进水口为止）
        [-68, -90, 25, -90], // 北面内墙
      ],
      wall: { mat: 'whitewash' },
      lang: [[-10, -38, 26, -38]], // 旷然堂东去夕佳书屋的廊
    });
    const o = { group: 'xbzy', fate: 'rise', region: 'xbZy' };
    // 西墙、南墙是园墙：换成虎皮石的高墙（盖在上面那道白墙外头）
    yardWall(b, pieces, -2019, 1030, -2019, 1209, { group: 'xbzyl', h: 4.2, mat: 'rubbleWall', t: 0.7 });
    yardWall(b, pieces, -2019, 1209, -1967, 1209, { group: 'xbzyl', h: 4.2, mat: 'rubbleWall', t: 0.7 });
    yardWall(b, pieces, -1953, 1209, -1879, 1209, { group: 'xbzyl', h: 4.2, mat: 'rubbleWall', t: 0.7 });
    yardWall(b, pieces, -1857, 1209, -1835, 1209, { group: 'xbzyl', h: 4.2, mat: 'rubbleWall', t: 0.7 });
    // 进水口上的一道石过梁（水门；样子示意）
    b.box(24, 1.4, 1.4, { x: -1868, y: 3.4, z: 1209, mat: 'stone', ...o, plain: true });
    for (const x of [-1879, -1857]) b.box(1.6, 4.8, 1.6, { x, y: -0.6, z: 1209, mat: 'stone', ...o, plain: true });

    // ---- 船坞：十三间两层，沿湖西岸、朝东开向水面；底层前檐敞着，船从湖里直接开进去 ----
    const bays13 = Array(13).fill(3.6);
    twoStorey(b, pieces, -1912, 1135, { ...o, ry: FACE.e, bays: bays13, deep: [1.2, 6.4, 1.2], colH: 3.6, lattice: 0, plinth: 0.3, upBays: bays13 });
    // 粹藻楼：船坞西面，挡着它
    twoStorey(b, pieces, -1942, 1131, { ...o, ry: FACE.e, bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [1.2, 4.8, 1.2], colH: 3.5, lattice: 1, plinth: 0.6 });
    // 凝眺楼：东南
    twoStorey(b, pieces, -1924, 1186, { ...o, ry: FACE.e, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.3, lattice: 2, plinth: 0.6 });
    // 镜澜榭：湖里独一座（三间敞榭，四面临水），一座平桥接西岸
    b.box(13, 1.6, 9, { x: -1902, y: -1.6, z: 1043, mat: 'stone', ...o, plain: true });
    yard(pieces, {
      name: 'xbzy', seed: 7902, origin: [-1902, 1043], region: 'xbZy', phase: [0.26, 0.64], tilt: 0,
      houses: [[{ bays: [3.0, 3.6, 3.0], deep: [1.2, 4.0, 1.2], colH: 3.2, roof: 'xieshan', porch: 'sn', doors: [0, 1, 2], backDoors: [0, 1, 2], open: true, sideWalls: false, over: 1.1 }, 0, 0, 'w', 0]],
    });
    flatBridge(b, -1916, 1043, { ry: 0, len: 12, w: 2.6, kind: 'stone', group: 'xbzy', region: 'xbZy' });

    // ---- 今天：探方边上一圈矮护栏（影像上那片方格四周；样子示意）----
    pieces.phase('xbzy-now', 0.02, 0.2);
    const bn = new Builder(pieces, { mat: 'wood', group: 'xbzy-now', fate: 'rubble', region: 'xbZy', seed: 7903 });
    for (const [x0, z0, x1, z1] of [[-1990, 1171, -1920, 1171], [-1990, 1171, -1990, 1206], [-1920, 1171, -1920, 1206]]) {
      const len = Math.hypot(x1 - x0, z1 - z0);
      bn.at({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) }, (c) => {
        c.box(len, 0.06, 0.06, { y: 0.9, plain: true, noShadow: true });
        for (let i = 0; i <= Math.round(len / 3); i++) c.box(0.08, 1.0, 0.08, { x: -len / 2 + (i * len) / Math.round(len / 3), plain: true, noShadow: true });
      });
    }
  },
  // 船坞底下那一湾水今天没有（影像上长湖西岸是直的）：盖一层和四周一样的地面，复原时沉下去
  attach(group, ground) {
    const g = new THREE.PlaneGeometry(16, 50).rotateX(-Math.PI / 2);
    this.fill = new THREE.Mesh(g, ground.fillMaterial());
    this.fill.position.set(-1911, 0.03, 1135);
    this.fill.receiveShadow = true;
    group.add(this.fill);
  },
  setProgress(p) {
    if (!this.fill) return;
    const k = Math.min(1, Math.max(0, (p - 0.12) / 0.16));
    this.fill.position.y = 0.03 - k * k * (3 - 2 * k) * 2.6;
    this.fill.visible = k < 1;
  },
};
