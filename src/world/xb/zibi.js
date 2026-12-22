import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { hall, yardWall } from '../jz/hall.js';
import { twoStorey, polyPavilion, flatBridge } from '../jz/compound.js';
import { TYPES, FACE, taihuStone } from '../jz/jiuzhou.js';
import { ribbonGeometry } from '../jz/ribbon.js';
import { X } from './layout.js';
import { XB_THEN, XB_NOW, XB_PINES } from './yards.js';
import { yard } from './kit.js';
import { northZ, northWall, PARK_WALL } from '../northwall.js';

/**
 * 紫碧山房：圆明园西北角、全园最高的一座土山和山上散开的一组房子（不在四十景里）。雍正年间有，乾隆二十五年（1760 年）前后大修，
 *   仿苏州赵宦光的寒山别墅（研究文章；另一说 1757 年）。
 * 【文】《日下旧闻考》卷八十一：「鴻慈永祜後垣西北為紫碧山房」；殿前为横云堂，东面山洞里是石帆室，东南丰乐轩，北面霁华楼，再东景晖楼；
 *   横云堂西面池上是澄素楼，西北引溪亭；殿后有穿堂。
 * 【发掘】2016–17 年发掘两千平方米（研究文章转述）：西、北两面是园墙，南面一道内墙；主体约一万三千七百平方米；
 *   宫门在最前头，房子散在山上；山西面一片湖，澄素楼立在湖当中；发掘出值房、宫门、紫碧山房殿、含余清的基址，
 *   园里第一座半圆形的码头（文献里记着的方码头在它旁边）、石桥、路、挡土墙、排水沟，灰土地基最厚两米。
 *   山是全园最高处：海拔 58 米，比地面高约 15 米（《圆明园研究》第 77 期，转引）。池水往南、再往东流成北长河。
 *   另有一篇博客列了十三座房子：宫门、丰乐轩、含余清、紫碧山房、横云堂、澄素楼、乐在人和、景晖楼、石帆室、纳翠轩、坐霄汉、霁华楼、引溪亭（没有核对）。
 * 【遗址】卫星影像（2026 年 12 月量）：西北角园墙里（x -2140…-2000，z 26…126，约一万四千平方米，和发掘的一万三千七百对得上）
 *   露着几块房基：(-2121…-2103, 65…83) 一块见方的、(-2091…-2069, 71…90) 一块、南头两条 (-2119…-2103, 113…119)、(-2087…-2062, 108…117)；
 *   东头 (-2055…-2023, 49…80) 一片乱石（叠石的残迹）；北面一道墙线，西头 z≈26，往东斜下去（东头 z≈10，见 northwall.js），墙外就是今天的北五环。
 * 【推定】哪块房基是哪座房子：见方的一块当澄素楼（湖当中），东边一块当横云堂，南头两条当值房和宫门 —— 是照文字方位配的，没有发掘图核对；
 *   山的位置（东半、乱石那一片）、大小、高矮（取 13 米），湖的范围，其余各座的位置、开间、楼的层数，两座码头的样子 —— 都是推定的。
 */
const ZB = { x: -2075, z: 76 };
X.boxes.xbzb = { x0: -2150, x1: -1995, z0: 12, z1: 136 };
// 山：东半，叠石的残迹那一片
X.hills.push({ x: -2036, z: 70, rx: 36, rz: 42, h: 13 });
// 湖（今天是干的）和往南通北长河的出水口
const LAKE = [-2136, 46, -2094, 103];
const ISLE = [-2122, 65, -2104, 83];
const OUTFLOW = [[-2100, 101], [-2100, 140], [-2092, 166], [-2084, 176]];
X.waters.push([...LAKE, 4], { w: 5, line: OUTFLOW });
X.lands.push([...ISLE, 2]);
XB_THEN.push([-2138, 28, -2000, 124]);
// 盛时山上的松（画上、文字里没有株数；示意）
for (const [x, z] of [[-2044, 58], [-2028, 60], [-2026, 80], [-2042, 86], [-2052, 70], [-2018, 70], [-2034, 92], [-2056, 88], [-2030, 46], [-2016, 86], [-2048, 60], [-2022, 96]]) XB_PINES.push([x, z]);
XB_NOW.push([-2140, 30, -2058, 124]);

// 今天露着的房基（世界坐标）
const FOUND = [[-2121, 65, -2103, 83], [-2091, 71, -2069, 90], [-2119, 113, -2103, 119], [-2087, 108, -2062, 117]];

export const zibi = {
  name: 'zibi',
  pave({ R, S }) {
    S.blur(3); // 《四十景图》上院子画成素土（见 ../ground.js 的 gYard），只有甬路是砖
    R.blur(1.2);
    S.rect(-2092, 90, -2058, 112); // 宫门到横云堂的院子
    R.rect(-2079.3, 66, -2076.7, 114); // 甬路
    R.rect(-2082, 66, -2074, 80); // 穿堂两边
    R.blur(0);
  },
  build(pieces, ground) {
    const gy = (x, z) => ground.groundY(x, z);
    // ---- 宫门、值房、横云堂、穿堂、紫碧山房殿：湖东、山西的平地上 ----
    const b = yard(pieces, {
      name: 'xbzb', seed: 7801, origin: [ZB.x, ZB.z], region: 'xbZb', phase: [0.24, 0.62], tilt: 0, foundLean: 1e-6,
      houses: [
        [{ bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [2.3, 2.3], colH: 3.4, roof: 'xuanshan', doors: [2], backDoors: [2], open: true }, 0, 36.5, 's', 3], // 宫门五间
        ['B', -36, 40, 's', 0], // 值房
        ['F', -5, 4.5, 's', 1], // 横云堂
        ['F', -5, -16, 's', 2], // 紫碧山房（殿）
        ['A', -37, -36, 's', 0], // 乐在人和（位置推定）
      ],
      // 南面内墙（白粉墙），当中留宫门
      walls: [[75, 36.5, 9, 36.5], [-22, 36.5, -9, 36.5], [-65, 36.5, -28, 36.5]], // 出水口（x≈-2100）处断开
      lang: [[-5, -1, -5, -10.5]], // 穿堂
      found: FOUND.map(([x0, z0, x1, z1]) => [x0 - ZB.x, z0 - ZB.z, x1 - ZB.x, z1 - ZB.z]),
    });
    const o = { group: 'xbzb', fate: 'rise', region: 'xbZb' };
    // 园墙：西墙（青砖，用料、高矮照北墙）；北墙是整道"北大墙"的西头（northwall.js，一直搭到这一片地面的东边）；东墙（今天还留着一段墙根）
    yardWall(b, pieces, -2140, northZ(-2140), -2140, 112.5, { group: 'xbzbl', ...PARK_WALL });
    northWall(pieces, -2140.4, -1617, { group: 'xbnw', region: 'xbNw', seed: 7811 });
    yardWall(b, pieces, -2000, northZ(-2000), -2000, 112.5, { group: 'xbzbl', h: 3.2, mat: 'whitewash', t: 0.6 });
    yardWall(b, pieces, -1999.2, 30, -1999.2, 110, { group: 'xbzb-base', h: 0.9, mat: 'rubbleWall', t: 0.9, fate: 'survive' });

    // ---- 澄素楼：湖心岛上一座见方的两层楼；西北水边引溪亭 ----
    twoStorey(b, pieces, -2113, 74, { ...o, ry: 0, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.4, lattice: 1, plinth: 0.6 });
    polyPavilion(b, pieces, -2131, 40, { ...o, sides: 4, r: 2.1, colH: 3.0, plinth: 0.5 });
    // 岛和东岸之间一座平桥
    flatBridge(b, -2099, 74, { ry: 0, len: 14, w: 2.6, kind: 'stone', group: 'xbzb', region: 'xbZb' });
    // 湖南岸的两座码头：方的、半圆的（发掘出来的半圆码头是园里头一座；样子示意）
    const k = { group: 'xbzb', fate: 'rise', plain: true, mat: 'stone' };
    b.box(7, 1.6, 5, { x: -2126, y: -1.5, z: 100.5, ...k });
    const half = pieces.geo('zb-halfwharf', () => new THREE.CylinderGeometry(4.2, 4.2, 1.6, 18, 1, false, Math.PI / 2, Math.PI));
    b.add(half, { x: -2108, y: -0.7, z: 103, ...k });

    // ---- 山上、山脚的几座：北面霁华楼、再东景晖楼（两层），东南丰乐轩、含余清，山顶坐霄汉，东麓纳翠轩 ----
    // 落在山坡上的：先垫一块石台（台顶取占地四角里最高的一处），房子立在台上
    const onSlope = (x, z, hw, hd, fn) => {
      const ys = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([a, c]) => gy(x + a * hw, z + c * hd));
      const top = Math.max(...ys);
      const low = Math.min(...ys);
      b.box(hw * 2 + 1.2, top - low + 1.25, hd * 2 + 1.2, { x, y: low - 1.2, z, mat: 'stone', group: 'xbzb', fate: 'rise', plain: true, region: 'xbZb' });
      b.at({ x, y: top + 0.05, z, region: 'xbZb' }, fn);
    };
    onSlope(-2080, 40, 10, 5.5, (q) => twoStorey(q, pieces, 0, 0, { ...o, ry: 0, bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [1.2, 4.6, 1.2], colH: 3.4, lattice: 2, plinth: 0.5 })); // 霁华楼
    onSlope(-2050, 38, 6.5, 5, (q) => twoStorey(q, pieces, 0, 0, { ...o, ry: 0, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.3, lattice: 1, plinth: 0.5 })); // 景晖楼
    onSlope(-2036, 70, 3, 3, (q) => polyPavilion(q, pieces, 0, 0, { ...o, sides: 6, r: 2.6, colH: 3.1, plinth: 0.5 })); // 坐霄汉（山顶）
    const house = (T, x, z, f, lat, hw, hd) => onSlope(x, z, hw, hd, (q) => q.at({ ry: FACE[f] }, (r) => hall(r, pieces, {
      group: 'xbzb', plinth: 0.45, out: 0.8, rows: 5, tile: 0.46, paint: 'su', lattice: lat, stairs: [{ side: 's', at: 0, w: 3.2 }], ...TYPES[T],
    })));
    house('D', -2024, 106, 'w', 1, 5, 6); // 丰乐轩（东南）
    house('B', -2047, 110, 's', 0, 6, 4); // 含余清（发掘出基址；位置推定）
    house('B', -2012, 44, 'w', 1, 4, 6); // 纳翠轩（东北麓，位置推定）

    // ---- 叠石：山的西麓、南麓一圈太湖石，东面山洞石帆室 —— 今天还剩一片乱石（两个时代都在）----
    const stones = [0, 1, 2].map((i) => pieces.geo(`jz-taihu-${i}`, () => taihuStone(5 + i * 13)));
    const bs = new Builder(pieces, { mat: 'taihu', group: 'xbzb-base', fate: 'survive', region: 'xbZb', seed: 7803 });
    pieces.phase('xbzb-rock', 0.2, 0.55);
    const br = new Builder(pieces, { mat: 'taihu', group: 'xbzb-rock', fate: 'rise', region: 'xbZb', seed: 7804 });
    const rr = bs.rng;
    // 九堆：山西麓、南麓、东南（今天影像上的乱石在山的西半），每堆五到九块，叠着堆
    const HEAPS = [[-2062, 64, 4], [-2060, 100, 3.5], [-2048, 96, 3], [-2030, 104, 3], [-2014, 94, 3], [-2058, 50, 3], [-2040, 44, 3.2], [-2024, 56, 2.6], [-2046, 76, 2.8]];
    HEAPS.forEach(([hx, hz, r], hi) => {
      const B2 = hi % 3 === 2 ? br : bs; // 六堆留到今天（影像上那一片乱石），三堆只在盛时
      const n = 5 + (hi % 4);
      for (let i = 0; i < n; i++) {
        const a = rr.range(0, 6.28);
        const d = rr.range(0, r) * (i === 0 ? 0.2 : 1);
        const x = hx + Math.cos(a) * d;
        const z = hz + Math.sin(a) * d * 0.8;
        const sc = rr.range(1.0, 2.0) * (i === 0 ? 1.5 : 1);
        const lift = i === 0 ? 0 : rr.range(0, 1.4);
        B2.add(stones[(i + hi) % 3], { x, y: gy(x, z) - 0.5 + lift, z, sx: sc * rr.range(0.9, 1.4), sy: sc * rr.range(0.7, 1.2), sz: sc * rr.range(0.9, 1.3), ry: rr.range(0, 6.28), mat: 'taihu' });
      }
    });
    // 石帆室：横云堂东面山脚的石洞（洞口朝西）
    bs.at({ x: -2061, z: 84, ry: Math.PI / 2 }, (c) => {
      const y0 = gy(-2061, 84);
      c.box(3.2, 3.0, 6, { y: y0 - 0.3, mat: 'glass', plain: true, noShadow: true });
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) c.add(stones[(i + j) % 3], { x: s * (2.6 + j * 0.3), y: y0 - 0.4 + j * 1.2, z: -2.4 + i * 1.6, sx: 1.8, sy: 1.6, sz: 1.8, ry: i + j, mat: 'taihu' });
      for (let i = 0; i < 4; i++) for (const x of [-1.6, 0, 1.6]) c.add(stones[i % 3], { x, y: y0 + 2.9, z: -2.4 + i * 1.6, sx: 2, sy: 1.5, sz: 2, ry: i * 2 + x, mat: 'taihu' });
    });
  },
  // 湖和出水口：今天是干的（影像上是一片发掘过的平地），盖一层和四周一样的地面，复原时沉下去
  attach(group, ground) {
    const [x0, z0, x1, z1] = LAKE;
    const g = new THREE.PlaneGeometry(x1 - x0 + 2, z1 - z0 + 2).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, ground.fillMaterial());
    m.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2);
    const r = new THREE.Mesh(ribbonGeometry([OUTFLOW], () => 3.4), ground.fillMaterial());
    r.position.y = 0.03;
    this.fills = [m, r];
    for (const f of this.fills) {
      f.receiveShadow = true;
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
