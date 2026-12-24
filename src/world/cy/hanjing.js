import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { hall, yardWall, corridor, roofOn } from '../jz/hall.js';
import { twoStorey, polyPavilion } from '../jz/compound.js';
import { taihuStone } from '../jz/jiuzhou.js';
import { lathe } from '../../geo/kit.js';
import { C, grid } from './layout.js';
import { CY_BOTH, CY_THEN, CY_PINES } from './yards.js';

/**
 * 含经堂：长春园中心大岛上的一大组院落，长春园里最大的一组建筑。
 * 【文】《日下旧闻考》卷八十三："雲容水態西北循山逕入，建琉璃坊楔三，其北宫門五楹南嚮，內為含經堂七楹，後為淳化軒，又後為蘊真齋；
 *   含經堂東為霞翥樓、為淵映齋，堂西為梵香樓、為涵光室"。淳化轩是乾隆三十五年（1770 年）在含经堂后的旧廊上添建的（蕴真斋往北挪），
 *   两廊嵌乾隆重刻的《淳化阁帖》石刻（前廊东西各十二间，一说每间六块）；轩前院里立着搴芝石、绘月石（1914、1919 年移到中山公园）。
 *   嘉庆十九年（1814 年）东路添建戏台"乐奏钧天"、扮戏房，重建看戏的神心妙达。
 * 【发掘】北京市文物研究所 2001–2003 年发掘（《圆明园长春园含经堂遗址发掘报告》，2006）：遗址六万多平方米，建筑基址三万多平方米、三十多个单元。
 *   报告的次序：南面广场（牌楼、宫墙、甬路、砖雕铺地、毡帐基础），宫门，含经堂院（影壁门、正殿、东西配殿、霞翥楼、梵香楼、回廊、垂花门）；
 *   中路往北淳化轩（台前太湖石假山）、蕴真斋、北院门、得胜概；东路渊映斋、扮戏房和戏台、神心妙达，墙外买卖街；
 *   西路涵光室、三友轩（假山）、静莲斋、理心楼、待月楼，墙外澄波夕照；岛的四周云容水态、明漪潇照、静缘亭（八角亭）。
 *   买卖街（转引自贾珺）：基址南北长 135.65 米、宽约 6.3 米，九个单元四十间铺面，每间约 3.2 × 4.8 米。
 * 【遗址】卫星影像（0.11 米一像素）上整组的外廓、轴线都看得清：宫门在轴线上，门北三路院落，东西宽约 90 米、南北约 150 米，
 *   东墙外一条南北长约 135 米的窄长基址（即买卖街）；门南是一片前院，两道弧形墙围出广场，广场里四个直径约十米的圆形毡帐基址。
 *   轴线比正南北偏约 4.5°（和西洋楼一样）。
 * 【推定】三路院落里每座房子的确切位置和大小（报告里的尺寸没能读到，只读到了目录）；房子的间数除宫门、含经堂、淳化轩外都是推定的；
 *   三座琉璃牌坊的位置（广场南口一座、东西两头各一座）和样子；毡帐是不是常年支着。
 */
const O = { x: 70, z: 494 }; // 含经堂宫门（轴线上）
const at = (u, v) => grid(O.x, O.z, u, v);
export const HJ = { O, at };
const FACE = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };

// 毡帐基址：卫星影像上量的（±1 米）
const YURTS = [[-17, 23], [16, 22], [-11, 45], [19, 42]];

// 今天展示出来的整片基址：不长树
CY_BOTH.push([at(-47, -153), at(55, -153), at(55, 60), at(-47, 60)]);
// 盛时：岛上院外几处房子底下
CY_THEN.push([at(-66, -110), at(-50, -110), at(-50, -90), at(-66, -90)], [at(66, -72), at(84, -72), at(84, -48), at(66, -48)], [at(-30, -176), at(30, -176), at(30, -156), at(-30, -156)]);
// 盛时院里的松
for (const [u, v] of [[-8, -30], [8, -30], [-9, -68], [9, -68], [-32, -112], [32, -150 + 8], [-30, -36], [30, -36]]) CY_PINES.push(at(u, v));

/** 券洞（挖在墙的轮廓里）：中心 cx、宽 aw、高 ah，上头是半圆 */
export function archHole(cx, aw, ah) {
  const p = new THREE.Path();
  p.moveTo(cx - aw / 2, 0.01);
  p.lineTo(cx + aw / 2, 0.01);
  p.lineTo(cx + aw / 2, ah - aw / 2);
  p.absarc(cx, ah - aw / 2, aw / 2, 0, Math.PI, false);
  p.lineTo(cx - aw / 2, 0.01);
  return p;
}

/** 券洞外面一圈白石券脸，原点在洞底正中 */
export function archFace(pieces, aw, ah) {
  return pieces.geo(`cy-paifang-face-${aw}-${ah}`, () => {
    const [r0, r1, y1] = [aw / 2, aw / 2 + (aw > 2.8 ? 0.36 : 0.28), ah - aw / 2];
    const sh = new THREE.Shape();
    sh.moveTo(r0, 0);
    sh.lineTo(r1, 0);
    sh.lineTo(r1, y1);
    sh.absarc(0, y1, r1, 0, Math.PI, false);
    sh.lineTo(-r1, 0);
    sh.lineTo(-r0, 0);
    sh.lineTo(-r0, y1);
    sh.absarc(0, y1, r0, Math.PI, 0, true);
    sh.lineTo(r0, 0);
    return new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -0.06).deleteAttribute('uv');
  });
}

/** 一座琉璃牌坊：白石须弥座上的砖砌牌坊，三个券洞，墙面贴绿、黄琉璃，顶上一排琉璃瓦小顶。局部原点在牌坊正中地面，正面朝 +z */
export function glazedArch(c, pieces, o) {
  const w = 15;
  const h = 8.2;
  const d = 2.2;
  const hs = h - 0.7; // 两侧的墙头低一级，三座小顶各坐各的
  const m = 2.53; // 当中高起来的那一段的半宽
  const body = pieces.geo('cy-paifang-body', () => {
    const sh = new THREE.Shape();
    sh.moveTo(-w / 2, 0);
    sh.lineTo(w / 2, 0);
    sh.lineTo(w / 2, hs);
    sh.lineTo(m, hs);
    sh.lineTo(m, h);
    sh.lineTo(-m, h);
    sh.lineTo(-m, hs);
    sh.lineTo(-w / 2, hs);
    sh.lineTo(-w / 2, 0);
    sh.holes.push(archHole(0, 3.4, 5.4), archHole(-4.6, 2.4, 4.1), archHole(4.6, 2.4, 4.1));
    const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 10 });
    g.translate(0, 0, -d / 2);
    g.deleteAttribute('uv');
    g.computeVertexNormals();
    return g;
  });
  c.box(w + 0.8, 0.7, d + 0.8, { mat: 'marble', ...o, plain: true });
  c.at({ y: 0.7 }, (q) => {
    q.add(body, { mat: 'redwall', ...o });
    for (const s of [-1, 1]) {
      const z = s * (d / 2 + 0.03);
      // 上半一道琉璃：绿地，黄琉璃的枋、额、垂柱
      for (const [x, pw, top] of [[0, m * 2, h], [-(w / 2 + m) / 2, w / 2 - m, hs], [(w / 2 + m) / 2, w / 2 - m, hs]]) {
        q.box(pw, top - 5.9, 0.07, { x, y: 5.9, z, mat: 'glazeBrick', ...o, plain: true, noShadow: true });
        q.box(pw, 0.3, 0.1, { x, y: top - 0.98, z, mat: 'paintYellow', ...o, plain: true, noShadow: true });
      }
      q.box(w, 0.42, 0.1, { y: 5.9, z, mat: 'paintYellow', ...o, plain: true, noShadow: true });
      for (const x of [-7.25, -2.3, 2.3, 7.25]) q.box(0.46, (Math.abs(x) > 3 ? hs : h) - 5.9, 0.1, { x, y: 5.9, z, mat: 'paintYellow', ...o, plain: true, noShadow: true });
      // 三个券洞的白石券脸
      for (const [x, aw, ah] of [[0, 3.4, 5.4], [-4.6, 2.4, 4.1], [4.6, 2.4, 4.1]]) {
        q.add(archFace(pieces, aw, ah), { x, z, mat: 'marble', ...o, noShadow: true });
      }
    }
    // 顶上三个琉璃瓦小顶（当中一个高）：黄瓦
    const roofs = [[0, h + 0.05, 6.2], [-5.0, h - 0.65, 4.4], [5.0, h - 0.65, 4.4]];
    for (const [x, y, rw] of roofs) {
      roofOn(q, pieces, { w: rw, d: d + 0.4, rise: 1.1, shou: 1.0, tile: 0.3, rows: 4 }, { x, y, ...o });
      q.box(rw - 0.4, 0.7, d + 0.1, { x, y: y - 0.7, mat: 'paintYellow', ...o, plain: true });
    }
  });
}

/** 毡帐：白毡圆帐，壁一人多高，上面是缓坡的伞顶，顶上一圈天窗；一道蓝色的围带 */
function yurt(c, pieces, o) {
  const g = pieces.geo('cy-yurt', () => lathe([[0, 0.02], [4.6, 0.02], [4.6, 2.3], [4.75, 2.42], [4.4, 2.6], [3.0, 3.45], [1.4, 4.35], [0.55, 4.75], [0.5, 4.9], [0, 4.9]], 28));
  const band = pieces.geo('cy-yurt-band', () => lathe([[4.64, 1.75], [4.64, 2.15]], 28));
  c.add(g, { mat: 'felt', ...o });
  c.add(band, { mat: 'paintBlue', ...o, noShadow: true });
  c.box(1.2, 1.9, 0.3, { z: 4.55, mat: 'redwall', ...o, plain: true });
}

export const hanjing = {
  name: 'hanjing',
  pave({ R, G, B }) {
    // 盛时：院子砖墁地（整组外廓），门前广场也是铺地（发掘出砖雕铺地）
    R.blur(1.2);
    R.poly([at(-44, -150), at(44, -150), at(44, 2), at(-44, 2)]);
    // 门前广场：两道弧形墙里面那一片（墙外两角是草地），东西两头接到牌坊的甬路
    {
      const arc = (s) => Array.from({ length: 13 }, (_, i) => {
        const a = Math.asin(-44 / 47) + ((Math.asin(-10 / 47) - Math.asin(-44 / 47)) * i) / 12;
        return at(s * 47 * Math.cos(a), 46 + 47 * Math.sin(a));
      });
      R.poly([...arc(-1), at(-46, 58), at(46, 58), ...arc(1).reverse()]);
    }
    R.poly([at(-2.5, -150), at(2.5, -150), at(2.5, 58), at(-2.5, 58)]); // 中轴甬路
    R.poly([at(-52, 30), at(52, 30), at(52, 34), at(-52, 34)]); // 广场东西甬路
    R.poly([at(45, -148), at(48, -148), at(48, -10), at(45, -10)]); // 买卖街前的街
    R.poly([at(-2.5, -176), at(2.5, -176), at(2.5, -150), at(-2.5, -150)]); // 出北院门到得胜概
    R.blur(0);
    // 今天：整片展示的基址（碎石、砖面）；门前广场是草地，只有两条甬路
    B.blur(1.5);
    B.poly([at(-45, -152), at(54, -152), at(54, 2), at(-45, 2)]);
    B.poly([at(-2, 2), at(2, 2), at(2, 58), at(-2, 58)]);
    B.poly([at(-50, 30.5), at(50, 30.5), at(50, 33.5), at(-50, 33.5)]);
    B.blur(0);
  },
  build(pieces) {
    pieces.phase('cyhj', 0.22, 0.6);
    pieces.phase('cyhj-roof', 0.46, 0.82);
    pieces.phase('cyhjl', 0.3, 0.66);
    pieces.phase('cyhjl-roof', 0.52, 0.86);
    pieces.phase('cyhj-now', 0.02, 0.2);
    // 两个包围球：院落一个、门前广场一个（分得再细，每种构件在每个球里各一批，批数反而多）
    const regionOf = (u, v) => (v > 2 ? 'cyHjS' : 'cyHj');
    const b = new Builder(pieces, { mat: 'stone', group: 'cyhj', fate: 'rise', region: 'cyHj', seed: 6301 });
    const o = { group: 'cyhj' };
    const lo = { group: 'cyhjl' };
    const now = { group: 'cyhj-now', fate: 'rubble' };
    const keep = { group: 'cyhj-now', fate: 'survive' };
    // 每座房子：盛时的房子 + 今天展示的一块低矮基址（比台基小一圈，盛时藏在台基里）
    const H = (u, v, f, P, { ruin = true } = {}) => {
      b.at({ x: O.x, z: O.z, ry: C.tilt, region: regionOf(u, v) }, (c) => c.at({ x: u, z: v, ry: FACE[f] }, (q) => {
        const r = hall(q, pieces, { group: 'cyhj', plinth: 0.6, out: 0.8, rows: 5, tile: 0.46, paint: 'su', lattice: 1, stairs: [{ side: 's', at: 0, w: 3.2 }], ...P });
        const out = P.out ?? 0.8;
        if (ruin) q.box(r.W + out * 2 - 0.5, 0.32, r.D + out * 2 - 0.5, { mat: 'siteFill', ...keep, plain: true });
      }));
    };
    const T2 = (u, v, f, P) => {
      b.at({ x: O.x, z: O.z, ry: C.tilt, region: regionOf(u, v) }, (c) => {
        twoStorey(c, pieces, u, v, { group: 'cyhj', ry: FACE[f], lattice: 1, ...P });
        const W = P.bays.reduce((a, x) => a + x, 0);
        const D = P.deep.reduce((a, x) => a + x, 0);
        c.at({ x: u, z: v, ry: FACE[f] }, (q) => q.box(W + 1.0, 0.32, D + 1.0, { mat: 'siteFill', ...keep, plain: true }));
      });
    };
    const wall = (u0, v0, u1, v1, wo = {}) => {
      b.at({ x: O.x, z: O.z, ry: C.tilt, region: regionOf((u0 + u1) / 2, (v0 + v1) / 2) }, (c) => {
        yardWall(c, pieces, u0, v0, u1, v1, { group: 'cyhjl', h: 2.8, ...wo });
        // 今天：墙基一道（比盛时的墙下碱窄一点）
        const len = Math.hypot(u1 - u0, v1 - v0);
        c.at({ x: (u0 + u1) / 2, z: (v0 + v1) / 2, ry: -Math.atan2(v1 - v0, u1 - u0) }, (q) => q.box(len, 0.3, 0.4, { mat: 'stone', ...keep, plain: true }));
      });
    };
    const lang = (u0, v0, u1, v1) => b.at({ x: O.x, z: O.z, ry: C.tilt, region: regionOf((u0 + u1) / 2, (v0 + v1) / 2) }, (c) => corridor(c, pieces, u0, v0, u1, v1, lo));

    // ======== 中路 ========
    // 宫门：五楹，南向（门殿，前后敞着）
    H(0, 0, 's', { bays: [3.2, 3.4, 3.8, 3.4, 3.2], deep: [2.8, 2.8], colH: 4.2, roof: 'xieshan', plinth: 0.9, out: 1.0, open: true, doors: [1, 2, 3], backDoors: [1, 2, 3], stairs: [{ side: 's', at: 0, w: 5 }, { side: 'n', at: 0, w: 5 }], lattice: 3 });
    // 含经堂院：东西配殿各五间，含经堂七间前后廊
    H(-13, -25, 'e', { bays: [3.1, 3.3, 3.5, 3.3, 3.1], deep: [5.0, 1.4], colH: 3.6, roof: 'yingshan', porch: 's', doors: [2], lattice: 2 });
    H(13, -25, 'w', { bays: [3.1, 3.3, 3.5, 3.3, 3.1], deep: [5.0, 1.4], colH: 3.6, roof: 'yingshan', porch: 's', doors: [2], lattice: 2 });
    H(0, -52, 's', { bays: [3.3, 3.4, 3.5, 3.9, 3.5, 3.4, 3.3], deep: [1.5, 6.2, 1.5], colH: 4.3, roof: 'xieshan', porch: 'sn', plinth: 1.0, out: 1.0, rows: 6, doors: [2, 3, 4], backDoors: [3], over: 1.25, lattice: 1, stairs: [{ side: 's', at: 0, w: 4.5 }, { side: 'n', at: 0, w: 3.2 }] });
    // 淳化轩：七间、进深三间，周围廊，体量比含经堂大（一说超过正大光明殿）
    H(0, -108, 's', { bays: [3.6, 3.8, 4.0, 4.4, 4.0, 3.8, 3.6], deep: [1.9, 4.6, 5.0, 4.6, 1.9], colH: 4.8, roof: 'xieshan', ring: true, plinth: 1.2, out: 1.2, rows: 7, tile: 0.44, doors: [2, 3, 4], backDoors: [3], over: 1.35, lattice: 2, stairs: [{ side: 's', at: 0, w: 5 }, { side: 'n', at: 0, w: 3.2 }] });
    // 淳化轩前两廊：东西各十二间，廊后是墙，墙上嵌《淳化阁帖》石刻
    for (const s of [-1, 1]) {
      lang(s * 16.5, -60, s * 16.5, -97);
      wall(s * 18.2, -59, s * 18.2, -98, { h: 3.2 });
      b.at({ x: O.x, z: O.z, ry: C.tilt, region: 'cyHj' }, (c) => {
        for (let k = 0; k < 12; k++) {
          const v = -59.8 - (k + 0.5) * (37.2 / 12);
          for (let j = 0; j < 6; j++) c.box(0.08, 0.62, 0.42, { x: s * 17.94, y: 1.05 + (j % 2) * 0.72, z: v + (Math.floor(j / 2) - 1) * 0.86, mat: 'stone', ...o, plain: true, noShadow: true });
        }
      });
    }
    // 轩前院里一座太湖石假山，两块立石（搴芝石、绘月石）
    const stones = [0, 1, 2].map((k) => pieces.geo(`jz-taihu-${k}`, () => taihuStone(5 + k * 13)));
    b.at({ x: O.x, z: O.z, ry: C.tilt, region: 'cyHj' }, (c) => {
      const rr = b.rng;
      for (let i = 0; i < 11; i++) {
        const a = rr.range(0, Math.PI * 2);
        const d = Math.sqrt(rr.next()) * 4.2;
        const k = 1 - d / 4.2;
        const sc = 0.8 + k * 1.6;
        c.add(stones[i % 3], { x: Math.cos(a) * d, y: -0.1, z: -80 + Math.sin(a) * d * 0.7, sx: sc * rr.range(0.9, 1.3), sy: sc * rr.range(1, 1.6), sz: sc, ry: rr.range(0, 6.28), mat: 'taihu', ...lo });
      }
      for (const s of [-1, 1]) c.add(stones[(s + 1) / 2], { x: s * 8.5, y: 0.35, z: -76, sx: 1.4, sy: 3.4, sz: 1.2, ry: s * 0.6, mat: 'taihu', ...lo });
      for (const s of [-1, 1]) c.box(1.8, 0.4, 1.6, { x: s * 8.5, z: -76, mat: 'marble', ...lo, plain: true });
    });
    // 蕴真斋：五间
    H(0, -134, 's', { bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [1.3, 5.4, 1.3], colH: 3.8, roof: 'xieshan', porch: 'sn', doors: [1, 2, 3], backDoors: [2], over: 1.2 });
    // 北院门（三间）、出门临湖一座敞厅得胜概（面朝北湖）
    H(0, -150, 's', { bays: [3.0, 3.6, 3.0], deep: [2.2, 2.2], colH: 3.4, roof: 'xuanshan', open: true, doors: [1], backDoors: [1], stairs: [{ side: 's', at: 0, w: 3 }, { side: 'n', at: 0, w: 3 }] });
    H(0, -166, 'n', { bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [1.3, 5.4, 1.3], colH: 3.6, roof: 'xieshan', porch: 'sn', open: true, sideWalls: false, doors: [0, 1, 2, 3, 4], backDoors: [0, 1, 2, 3, 4], stairs: [{ side: 's', at: 0, w: 4 }, { side: 'n', at: 0, w: 4 }] }, { ruin: false });

    // ======== 西路 ========
    T2(-32, -22, 's', { bays: [3.0, 3.4, 3.0], deep: [1.2, 4.2, 1.2], colH: 3.3 }); // 待月楼
    T2(-32, -52, 's', { bays: [3.0, 3.2, 3.4, 3.2, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.4, lattice: 2 }); // 梵香楼
    H(-32, -78, 's', { bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.2, roof: 'xieshan', porch: 'sn', doors: [1], backDoors: [1], over: 1.1 }); // 涵光室
    H(-32, -104, 's', { bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.2, roof: 'xieshan', porch: 'sn', doors: [1], backDoors: [1], over: 1.1, lattice: 3 }); // 三友轩
    H(-32, -124, 's', { bays: [3.1, 3.3, 3.5, 3.3, 3.1], deep: [5.0, 1.4], colH: 3.4, roof: 'yingshan', porch: 's', doors: [2] }); // 静莲斋
    T2(-32, -142, 's', { bays: [3.0, 3.4, 3.0], deep: [1.2, 4.2, 1.2], colH: 3.3 }); // 理心楼
    b.at({ x: O.x, z: O.z, ry: C.tilt, region: 'cyHj' }, (c) => {
      // 三友轩前的假山
      const rr = b.rng;
      for (let i = 0; i < 8; i++) c.add(stones[i % 3], { x: -32 + rr.range(-4, 4), y: -0.1, z: -93 + rr.range(-2, 2), sx: rr.range(1, 1.8), sy: rr.range(1, 2.2), sz: rr.range(0.9, 1.4), ry: rr.range(0, 6.28), mat: 'taihu', ...lo });
    });

    // ======== 东路 ========
    T2(32, -52, 's', { bays: [3.0, 3.2, 3.4, 3.2, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.4, lattice: 2 }); // 霞翥楼
    H(32, -22, 's', { bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.2, roof: 'xieshan', porch: 'sn', doors: [1], backDoors: [1], over: 1.1 });
    H(32, -78, 's', { bays: [3.1, 3.3, 3.5, 3.3, 3.1], deep: [5.0, 1.4], colH: 3.4, roof: 'yingshan', porch: 's', doors: [2], lattice: 2 }); // 渊映斋
    H(32, -95, 's', { bays: [3.0, 3.4, 3.0], deep: [4.6], colH: 3.2, roof: 'yingshan', doors: [1] }); // 扮戏房
    // 戏台"乐奏钧天"：高台上一座方台，三面敞着，面朝北边看戏的神心妙达
    H(32, -106, 'n', { bays: [3.0, 3.8, 3.0], deep: [3.5, 3.5], colH: 3.8, roof: 'xieshan', plinth: 1.5, out: 0.6, open: true, sideWalls: false, doors: [0, 1, 2], backDoors: [], stairs: [], over: 1.2, dougong: true });
    H(32, -132, 's', { bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [1.3, 5.4, 1.3], colH: 3.6, roof: 'xieshan', porch: 'sn', doors: [1, 2, 3], backDoors: [2], over: 1.2 }); // 神心妙达

    // ======== 买卖街：东墙外一条南北一百三十多米的街，九个单元四十间铺面，铺面朝西 ========
    {
      const units = [5, 4, 5, 4, 5, 4, 5, 4, 4];
      let v = -147;
      for (const n of units) {
        const len = n * 3.2;
        H(50.5, v + len / 2, 'w', { bays: Array(n).fill(3.2), deep: [4.8], colH: 3.0, roof: 'yingshan', plinth: 0.35, out: 0.5, doors: [...Array(n).keys()], lattice: 0, rows: 4, stairs: [] });
        v += len + 0.95;
      }
    }

    // ======== 院墙 ========
    wall(-44, -150, -44, 2); // 西墙
    wall(44, -150, 44, 2); // 东墙
    wall(-44, -150, -2, -150); // 北墙（当中北院门）
    wall(2, -150, 44, -150);
    wall(-44, 2, -9.6, 2); // 南墙（当中宫门）
    wall(9.6, 2, 44, 2);
    // 中路和东西两路之间（每进留一道门）
    for (const s of [-1, 1]) {
      wall(s * 20, 2, s * 20, -12);
      wall(s * 20, -17, s * 20, -66);
      wall(s * 20, -71, s * 20, -118);
      wall(s * 20, -123, s * 20, -150);
      // 正殿两山接到两路的墙
      wall(s * 13.5, -52, s * 20, -52);
      wall(s * 15.3, -108, s * 20, -108);
      // 两路里分成几个小院
      wall(s * 20, -38, s * 44, -38);
      wall(s * 20, -66, s * 44, -66);
      wall(s * 20, -89, s * 44, -89);
      wall(s * 20, -116, s * 44, -116);
    }
    // 含经堂院两侧的回廊：宫门两旁接到配殿
    lang(-5.5, -1.8, -16, -1.8);
    lang(5.5, -1.8, 16, -1.8);

    // ======== 广场：两道弧形墙、四座毡帐、三座琉璃牌坊 ========
    {
      const R = 47;
      const cv = 46;
      for (const s of [-1, 1]) {
        const n = 9;
        const a0 = Math.asin((2 - cv) / R);
        const a1 = Math.asin((36 - cv) / R);
        for (let i = 0; i < n; i++) {
          const p = a0 + ((a1 - a0) * i) / n;
          const q = a0 + ((a1 - a0) * (i + 1)) / n;
          wall(s * R * Math.cos(p), cv + R * Math.sin(p), s * R * Math.cos(q), cv + R * Math.sin(q), { h: 3.0, mat: 'redwall' });
        }
      }
      b.at({ x: O.x, z: O.z, ry: C.tilt, region: 'cyHjS' }, (c) => {
        const base = pieces.geo('cy-yurt-base', () => new THREE.CylinderGeometry(5.1, 5.3, 0.3, 28).translate(0, 0.15, 0));
        const dome = pieces.geo('cy-yurt-dome', () => lathe([[0, 0.02], [4.6, 0.02], [4.1, 0.95], [3.0, 1.7], [1.6, 2.15], [0, 2.3]], 24));
        for (const [u, v] of YURTS) {
          c.add(base, { x: u, z: v, mat: 'stone', ...keep });
          // 盛时：毡帐，门朝着中路
          c.at({ x: u, y: 0.3, z: v, ry: Math.atan2(-u, 0) === 0 ? 0 : u > 0 ? -Math.PI / 2 : Math.PI / 2 }, (q) => yurt(q, pieces, { group: 'cyhjl' }));
          // 今天：卫星影像上四个白色圆顶
          c.add(dome, { x: u, y: 0.3, z: v, mat: 'whitewash', ...now, tint: new THREE.Color(0.62, 0.62, 0.6) });
        }
        // 琉璃牌坊：广场南口一座（朝南），东西甬路两头各一座
        c.at({ z: 56 }, (q) => glazedArch(q, pieces, { group: 'cyhjl' }));
        c.at({ x: -51, z: 32, ry: -Math.PI / 2 }, (q) => glazedArch(q, pieces, { group: 'cyhjl' }));
        c.at({ x: 51, z: 32, ry: Math.PI / 2 }, (q) => glazedArch(q, pieces, { group: 'cyhjl' }));
        // 今天：含经堂院里、几处院子里的牡丹畦（影像上一块块深绿）
        for (const [u, v, w, d] of [[-11, -24, 11, 22], [11, -24, 11, 22], [-8, -70, 8, 12], [8, -70, 8, 12], [-32, -10, 14, 12], [32, -10, 14, 12], [-32, -100, 14, 10], [32, -118, 14, 8]]) {
          c.box(w, 0.3, d, { x: u, z: v, mat: 'hedge', ...now, plain: true, tint: new THREE.Color(3.0, 1.1, 0.8) }); // 深秋：牡丹叶子已经枯黄
        }
      });
    }

    // ======== 岛上院外 ========
    // 澄波夕照：西墙外临湖的敞厅（面朝西，看落日）
    H(-58, -100, 'w', { bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [1.3, 5.4, 1.3], colH: 3.6, roof: 'xieshan', porch: 'sn', open: true, sideWalls: false, doors: [0, 1, 2, 3, 4], backDoors: [0, 1, 2, 3, 4], stairs: [{ side: 's', at: 0, w: 4 }, { side: 'n', at: 0, w: 4 }] }, { ruin: false });
    // 明漪潇照：东岸临水（面朝东）
    H(75, -60, 'e', { bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.4, roof: 'xieshan', porch: 'sn', doors: [1], backDoors: [1], over: 1.15 }, { ruin: false });
    // 静缘亭：西南角水边的八角亭
    {
      const [x, z] = at(-60, 22);
      polyPavilion(b, pieces, x, z, { sides: 8, r: 2.6, colH: 3.2, group: 'cyhj', region: 'cyHj', plinth: 0.6 });
    }
  },
};
