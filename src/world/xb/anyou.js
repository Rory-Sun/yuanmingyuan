import { Builder } from '../pieces.js';
import * as THREE from 'three';
import { hall, platform, yardWall, roofOn } from '../jz/hall.js';
import { polyPavilion, flatBridge } from '../jz/compound.js';
import { archFace, archHole } from '../cy/hanjing.js';
import { pailou } from '../fu/fanghu.js';
import { lathe, merge } from '../../geo/kit.js';
import { qilinGeometry } from '../../geo/beast.js';
import { huabiaoBase, huabiaoShaft, huabiaoTop } from '../../geo/huabiao.js';
import { X, grid } from './layout.js';
import { XB_THEN, XB_NOW, XB_PINES } from './yards.js';
import { ringWall } from './kit.js';

/**
 * 鸿慈永祜（安佑宫，《四十景图》第十七景）：圆明园西北角的皇家祖祠，仿景山寿皇殿之制，供奉康熙（中龛）、雍正（东龛）的御容，
 * 皇帝朔望来瞻礼。乾隆五年（1740 年）动工、八年建成（《日下旧闻考》按语作乾隆七年）。全园等级最高的一组：红墙、黄琉璃瓦。
 * 【文】《日下旧闻考》卷八十一：「宫門五楹，南向，為安佑門。門前白玉石橋三座，左右井亭各一，朝房各五楹。門内重檐正殿九楹，為安佑宫……
 *   左右配殿各五楹，碑亭各一，燎亭各一」「東南為致孚殿，三楹，西向」；《安佑宫碑文》「周之以郛……環之以池」；乾隆诗序「周垣喬松偃蓋」。
 *   圆明园研究院据样式雷《安佑宫准底》《安佑宫地盘画样》《供器尺寸及殿底样》的三篇文章（2021 年）：
 *   从南到北 —— 山口里一座三间六柱的琉璃坊门，四角各一根石华表（共四根，《日下旧闻考》"各一"有误）；山间夹道；
 *   月河上三座白石桥（两旁各一座木桥），东侧致孚殿；东、南、西三座三间四柱九楼的琉璃牌楼围在南砖城门前，门前一对石麒麟；
 *   墙内又一道月河和石桥；安佑门五间单檐歇山，两旁琉璃随墙门、井亭，朝房各五间；
 *   安佑宫面阔九间、进深五间，重檐歇山黄琉璃瓦，白石须弥座；台前两侧各一座重檐八方碑亭，其南配殿各五间，再南燎炉各一。
 *   尺寸（1 尺 = 0.32 米）：外墙东西 35 丈 × 南北 32.5 丈（112 × 104 米），内墙 27.5 × 18.75 丈（88 × 60 米）；
 *   外月河桥 → 南砖城门 → 安佑门月台 → 安佑宫月台 → 大殿后墙，每段 10 丈（32 米）；全长约 200 米（南华表外皮到北墙）。
 *   大殿明间 1 丈 8 尺 5 寸（5.92 米），其余各间 1 丈 5 尺（4.8 米），通面阔 44.32 米；进深：廊 8 尺、1 丈 3 尺、2 丈、1 丈 3 尺、廊 8 尺，共 19.84 米。
 *   华表通高约 8 米、八角须弥座高 1.24 米（今天两根在北京大学，两根在国家图书馆文津街馆，都不成对）；石麒麟高 1.74 米、座高 0.98 米（在北京大学）。
 * 【图】《四十景图》（1744 年，从南往北看，MIT Visualizing Cultures 的 ymy1017_Hongci.jpg）：与上面的次序一致；大殿、安佑门、配殿都起正脊、两头大吻；
 *   大殿山墙是红的、下碱灰，窗下的槛墙是绿的；两层檐之间只有一条彩画斗栱，不开窗；门前的牌楼是红柱，前后撑着戗木、挂蓝匾。
 *   外墙南面是三座各自独立的门：红墙身、白石座、黄瓦歇山顶起正脊，门与门之间是矮一截的红墙，墙上一朵圆团花；再往两边各一座小旁门；
 *   墙比门还高一点；两边的小旁门是方门洞、白石门框。最南的琉璃坊门是三座小坊用矮墙连着，挂蓝匾 —— 正好是样式雷说的"三间六柱"，
 *   柱子是红的、前后撑戗木，坐在一层矮白石台上。牌楼的三间都挂匾，柱脚下一条白石地栿。
 *   朝房露出来的是黄瓦、红山墙；安佑门后面、两道宫墙之间的夹道里成排的柏树，墙外、坊门内外是松；大殿月台上摆着四只鼎。
 *   （月台上另有一对小兽或鹤鹿，看不清，没有做。）
 *   大殿是重檐歇山 —— 后来一张样式雷图样注的是"庑殿重檐"，
 *   1783 年时是哪一种定不下来，这里照画做歇山。
 * 【遗址】卫星影像（2026 年 12 月量）：西、北两面是沿园墙的河，东面一条河从 (-1855, 361) 弯到 (-1901, 497)，南面的河在 z≈552；
 *   这一圈里面是一大片草地（x -2060…-1890，z 180…545），地面上看不出台基和月河的痕迹；没有找到这一处的考古报告。
 * 【推定】整组在这片地上的位置：中轴取在草地正中（原点 -1960, 360，偏角同万方安和的 4.5°），南砖城门放在 v = -6 ——
 *   各进之间的距离是样式雷的，绝对位置不是量出来的。各殿的柱高、台基高，配殿、朝房、致孚殿的开间，碑亭、井亭、牌楼、麒麟、各座门的大小，宫墙的高（画上墙和门差不多高），
 *   月河的宽窄和弯法，夹道两旁土山的大小。三座牌楼做成九楼（明楼、次楼、夹楼、边楼一级级跌下去），各楼的大小是示意。月河今天没有水，模型里"今天"用一层枯草把它盖上。
 */
export const AY = { x: -1960, z: 360 };
const at = (u, v) => grid(AY.x, AY.z, u, v);
X.boxes.xbay = { x0: -2080, x1: -1885, z0: 165, z1: 548 };

const YELLOW = { roofMat: 'tileYellow', ridgeMat: 'glazeYellow', zheng: true, wall: 'redwall', sill: 'glazeBrick' };
const G = -6; // 南砖城门（外墙南面）
const WO = 56; // 外墙半宽：35 丈 / 2
const WI = 44; // 内墙半宽：27.5 丈 / 2
const V_N = G - 104; // 外墙北面
const V_IN = G - 98; // 内墙北面
const V_MEN = G - 38; // 安佑门（内墙南面）
const V_HALL = G - 85; // 大殿正中
const V_FANG = G + 90; // 最南的琉璃坊门
const MOAT_OUT = [[-44, G + 27], [-17, G + 27], [-17, G + 33], [17, G + 33], [17, G + 27], [44, G + 27]]; // 外月河："凸"字形，当中往南鼓
const MOAT_IN = [[-31, G - 16], [31, G - 16]];

// 两道月河是"水"（地形两个时代共用一份）；今天填平了，下面用一层枯草盖上
X.waters.push({ w: 6, line: MOAT_OUT.map(([u, v]) => at(u, v)) }, { w: 5, line: MOAT_IN.map(([u, v]) => at(u, v)) });
// 宫墙里、门前一线盛时不长树；今天这一片是草地
XB_THEN.push([at(-WO - 3, V_N - 3), at(WO + 3, V_N - 3), at(WO + 3, G), at(-WO - 3, G)]);
XB_THEN.push([at(-48, G), at(48, G), at(48, G + 52), at(-48, G + 52)], [at(-6, G + 50), at(6, G + 50), at(6, V_FANG - 12), at(-6, V_FANG - 12)]);
XB_THEN.push([at(-15, V_FANG - 12), at(15, V_FANG - 12), at(15, V_FANG + 12), at(-15, V_FANG + 12)]);
XB_NOW.push([at(-95, -175), at(70, -175), at(62, 80), at(-40, 80)]);
// 墙外、夹道两旁的松柏（"周垣喬松偃蓋"；画上是密密的一片）
{
  let k = 0;
  const pine = (u, v) => XB_PINES.push([...at(u + ((k * 37) % 5) - 2, v + ((k++ * 53) % 5) - 2), k % 4 === 0 ? 'cypress' : 'pine']);
  for (let v = V_N; v <= G; v += 8) for (const s of [-1, 1]) for (const d of [7, 15, 23]) pine(s * (WO + d), v);
  for (let u = -WO; u <= WO; u += 8) for (const d of [7, 15]) pine(u, V_N - d);
  for (let v = G + 54; v <= V_FANG + 22; v += 7) for (const s of [-1, 1]) for (const d of [18, 26, 34]) pine(s * d, v);
  for (let v = G + 4; v <= G + 50; v += 8) for (const s of [-1, 1]) pine(s * 54, v);
  // 宫墙里头（画上看得见）：安佑门后面甬路两旁各两排柏，两道墙之间的夹道一排
  const cy = (u, v, h) => XB_PINES.push([...at(u, v), 'cypress', h]);
  for (const s of [-1, 1]) {
    for (const [i, v] of [G - 50, G - 57].entries()) for (let u = 9; u <= 21; u += 4) cy(s * (u + i * 1.4), v, 4.7 + ((u * 7 + i * 3 + (s > 0 ? 2 : 0)) % 5) * 0.46);
    for (let v = V_N + 7; v < G - 34; v += 6.5) cy(s * 50.5, v, 5.0 + (Math.abs(Math.round(v) * 13 + (s > 0 ? 3 : 0)) % 7) * 0.32);
  }
}
// 夹道两旁、围着琉璃坊门的土山（样式雷图上坊门在"山口"里）
for (const s of [-1, 1]) {
  const [x, z] = at(s * 27, G + 76);
  X.hills.push({ x, z, rx: 13, rz: 24, h: 3.6 });
}

/** 一段白石栏杆 */
function rail(c, x0, z0, x1, z1, y, o) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(1, Math.round(len / 2.3));
  c.at({ x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) }, (q) => {
    q.box(len, 0.6, 0.14, { y: 0.14, mat: 'marble', ...o, plain: true, noShadow: true });
    for (let i = 0; i <= n; i++) q.box(0.2, 1.08, 0.2, { x: -len / 2 + (i / n) * len, mat: 'marble', ...o, plain: true, noShadow: true });
  });
}

/** 重檐歇山殿：下檐是一圈周围廊，上檐立在里圈柱上 */
function doubleEave(c, pieces, o) {
  const { bays, deep } = o;
  const lo = hall(c, pieces, { ...o, ring: true, rise: 4.3, shou: bays[0] + o.over + 0.9, zheng: false });
  c.at({ y: lo.eaveY + 1.5 }, (q) => hall(q, pieces, { ...o, bays: bays.slice(1, -1), deep: deep.slice(1, -1), ring: false, colH: 1.1, plinth: 0.04, out: 0.12, stairs: [], attic: true }));
}

/** 华表：白石柱通高约 8 米，八角须弥座高 1.24 米，柱身盘龙云纹，横穿一片云板，顶上承露盘蹲一只兽，脸朝南（见 geo/huabiao.js） */
function huabiao(c, pieces, o) {
  const m = { mat: 'marble', ...o };
  c.add(pieces.geo('xb-huabiao-base', huabiaoBase), m);
  c.add(pieces.geo('xb-huabiao-shaft', huabiaoShaft), m);
  c.add(pieces.geo('xb-huabiao-top', huabiaoTop), m);
  c.add(pieces.geo('xb-qilin', qilinGeometry), { y: 7.14, s: 0.48, ...m });
}

/** 月台上的铜鼎：两只方立耳、鼓腹上弦纹和六道扉棱、三条兽面蹄足，坐在白石须弥座上（画上只看得出是鼎，样子按清宫月台上陈设的通例） */
function ding(c, pieces, o) {
  c.add(pieces.geo('xb-ding-base', () => merge([[1.1, 0.12, 0], [0.96, 0.08, 0.12], [0.8, 0.16, 0.2], [0.96, 0.08, 0.36], [1.1, 0.1, 0.44]].map(([w, h, y]) => new THREE.BoxGeometry(w, h, w).translate(0, y + h / 2, 0).deleteAttribute('uv')))), { mat: 'marble', ...o });
  c.add(pieces.geo('xb-ding', () => {
    const parts = [lathe([[0, 0.48], [0.2, 0.49], [0.35, 0.54], [0.45, 0.63], [0.5, 0.74], [0.515, 0.83], [0.54, 0.84], [0.54, 0.87], [0.515, 0.88], [0.51, 1.0], [0.535, 1.01], [0.535, 1.04], [0.505, 1.05], [0.5, 1.12], [0.6, 1.16], [0.6, 1.23], [0.47, 1.23], [0.44, 1.05], [0, 0.95]], 30)];
    const leg = lathe([[0, 0], [0.085, 0], [0.09, 0.05], [0.058, 0.11], [0.05, 0.24], [0.062, 0.38], [0.11, 0.52], [0.115, 0.62], [0, 0.72]], 10);
    const p = leg.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.33 + 0.1 * (1 - Math.min(1, p.getY(i) / 0.5)) ** 2); // 蹄足往外撇
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      parts.push(leg.clone().rotateY(a), new THREE.SphereGeometry(0.1, 8, 6).scale(1.15, 0.8, 0.7).translate(0, 0.6, 0.44).rotateY(a));
    }
    for (let i = 0; i < 6; i++) parts.push(new THREE.BoxGeometry(0.035, 0.26, 0.06).translate(0, 0.94, 0.53).rotateY((i / 6) * Math.PI * 2));
    for (let i = 0; i < 24; i++) if (i % 4) parts.push(new THREE.SphereGeometry(0.036, 6, 4).translate(0, 0.945, 0.505).rotateY((i / 24) * Math.PI * 2));
    for (const s of [-1, 1]) {
      const ear = [[0.07, 0.3, -0.115], [0.07, 0.3, 0.115]].map(([w, h, z]) => new THREE.BoxGeometry(0.075, h, w).translate(0, h / 2, z));
      ear.push(new THREE.BoxGeometry(0.075, 0.08, 0.3).translate(0, 0.33, 0));
      parts.push(...ear.map((g) => g.rotateZ(-s * 0.12).translate(s * 0.53, 1.2, 0)));
    }
    return merge(parts);
  }), { y: 0.54, mat: 'bronze', tint: DARK, ...o });
}
const DARK = new THREE.Color(0.5, 0.48, 0.46); // 露天的铜，压暗一些

/** 一座红墙黄瓦的门：白石座、红墙身、一个券洞（sq = true 是方门洞、白石门框）、两扇开着的红门，墙头一道绿琉璃枋子，歇山小顶起正脊。原点在地面正中，正面朝 +z */
function redGate(c, pieces, { w, h, aw, ah, d = 2.2, sq = false }, o) {
  const B = 0.45;
  c.box(w + 0.6, B, d + 0.6, { mat: 'marble', ...o });
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) c.box(aw + 0.9, B * (1 - (i + 1) / 3), 0.32, { z: s * (d / 2 + 0.3 + 0.32 * (i + 0.5)), mat: 'marble', ...o, plain: true });
  c.at({ y: B }, (q) => {
    q.add(pieces.geo(`xb-gate-${w}-${h}-${aw}-${d}`, () => {
      const sh = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(([x, y]) => new THREE.Vector2(x, y)));
      sh.holes.push(sq ? new THREE.Path([[-aw / 2, 0.01], [aw / 2, 0.01], [aw / 2, ah], [-aw / 2, ah]].map(([x, y]) => new THREE.Vector2(x, y))) : archHole(0, aw, ah));
      return new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -d / 2).deleteAttribute('uv');
    }), { mat: 'redwall', ...o });
    for (const s of [-1, 1]) {
      const z = s * (d / 2 + 0.03);
      if (sq) {
        for (const e of [-1, 1]) q.box(0.24, ah + 0.24, 0.16, { x: e * (aw / 2 + 0.12), z, mat: 'marble', ...o, plain: true });
        q.box(aw, 0.24, 0.16, { y: ah, z, mat: 'marble', ...o, plain: true });
      } else q.add(archFace(pieces, aw, ah), { z, mat: 'marble', ...o, noShadow: true });
      // 墙头的琉璃枋子：一块块绿琉璃，黄边、黄缝
      q.box(w, 0.42, 0.08, { y: h - 0.44, z, mat: 'paintGreen', ...o, plain: true, noShadow: true });
      for (const y of [h - 0.47, h - 0.07]) q.box(w + 0.02, 0.06, 0.12, { y, z, mat: 'paintYellow', ...o, plain: true, noShadow: true });
      const n = Math.round(w / 1.1);
      for (let i = 0; i <= n; i++) q.box(0.06, 0.36, 0.11, { x: (i / n - 0.5) * (w - 0.06), y: h - 0.42, z, mat: 'paintYellow', ...o, plain: true, noShadow: true });
      // 门扇：往里开着，贴在门洞两边；门钉五路七排
      const [dw, dh] = [aw / 2 - 0.1, sq ? ah - 0.05 : ah - aw / 2];
      const door = { x: s * (aw / 2 - 0.05), z: -d / 2 + aw / 4, ...o };
      q.box(dw, dh, 0.08, { ...door, ry: Math.PI / 2, mat: 'wood', plain: true });
      q.add(pieces.geo(`xb-nails-${aw}-${dh.toFixed(2)}`, () => {
        const nail = new THREE.SphereGeometry(0.05, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
        return merge(Array.from({ length: 35 }, (_, i) => nail.clone().translate(((i % 5) / 4 - 0.5) * (dw - 0.22), 0.25 + (Math.floor(i / 5) / 6) * (dh - 0.5), 0.04)));
      }), { ...door, ry: (-s * Math.PI) / 2, mat: 'gold', noShadow: true });
    }
    q.box(w + 0.16, 0.1, d + 0.22, { y: h - 0.02, mat: 'paintYellow', ...o, plain: true });
    q.box(w - 0.1, 0.5, d - 0.1, { y: h, mat: 'paintGreen', ...o, plain: true }); // 墙头到瓦底
    roofOn(q, pieces, { w: w + 1.7, d: d + 1.5, rise: 1.35, shou: 1.15, tile: 0.3, rows: 5 }, { ...o, y: h + 0.12 });
  });
}

/** 门与门之间的矮墙：红墙黄瓦，当中一朵琉璃团花（画上是绿的一圈）。从 x0 到 x1 */
function flowerWall(c, pieces, x0, x1, h, z, o) {
  yardWall(c, pieces, x0, z, x1, z, { h, mat: 'redwall', t: 0.55, capMat: 'tileYellow', ...o });
  const at = { x: (x0 + x1) / 2, y: 0.7 + (h - 0.7) / 2, ...o, noShadow: true };
  const r = Math.min(0.8, (h - 0.7) * 0.36);
  for (const s of [-1, 1]) {
    c.add(pieces.geo('xb-flower-disc', () => new THREE.CylinderGeometry(1, 1, 0.1, 28).rotateX(Math.PI / 2).deleteAttribute('uv')), { ...at, z: z + s * 0.29, sx: r, sy: r, mat: 'glazeBrick' });
    c.add(pieces.geo('xb-flower-gold', () => {
      // 外圈两道线、当中一朵两层的花，花外一圈卷草
      const parts = [new THREE.TorusGeometry(1, 0.055, 6, 32), new THREE.TorusGeometry(0.86, 0.022, 4, 32), new THREE.SphereGeometry(0.11, 10, 6).scale(1, 1, 0.8)];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        parts.push(new THREE.SphereGeometry(0.13, 8, 6).scale(1.25, 0.72, 0.4).translate(0.2, 0, 0.02).rotateZ(a));
        parts.push(new THREE.SphereGeometry(0.17, 10, 6).scale(1.45, 0.78, 0.22).translate(0.31, 0, 0).rotateZ(a + Math.PI / 6));
        for (const s of [-1, 1]) parts.push(new THREE.TorusGeometry(0.105, 0.03, 5, 12, 4.4).rotateZ(s > 0 ? 0.6 : 0.6 + Math.PI).translate(0.64, s * 0.125, 0).rotateZ(a));
        parts.push(new THREE.SphereGeometry(0.07, 6, 5).scale(1.5, 0.7, 0.5).translate(0.72, 0, 0).rotateZ(a + Math.PI / 6));
      }
      const m = merge(parts);
      m.setAttribute('color', new THREE.BufferAttribute(new Float32Array(m.attributes.position.count * 3).fill(1), 3)); // 琉璃材质要顶点色
      return m;
    }), { ...at, z: z + s * 0.35, sx: r, sy: r, sz: r * 0.7, mat: 'glazeYellow' });
  }
}

/** 石麒麟：座高 0.98 米（上下枋、当中收腰），兽高 1.74 米（样子见 geo/beast.js） */
function qilin(c, pieces, o) {
  const m = { mat: 'marble', ...o };
  for (const [w, h, d, y] of [[1.41, 0.24, 1.95, 0], [1.16, 0.4, 1.7, 0.24], [1.41, 0.2, 1.95, 0.64], [1.24, 0.14, 1.78, 0.84]]) c.box(w, h, d, { y, ...m });
  c.add(pieces.geo('xb-qilin', qilinGeometry), { y: 0.98, ...m });
}

export const anyou = {
  name: 'anyou',
  pave({ R, S }) {
    S.blur(2);
    S.poly([at(-WO, V_N), at(WO, V_N), at(WO, G), at(-WO, G)]); // 两道宫墙之间的夹道：素土，种一排柏
    S.blur(0);
    R.blur(1.2);
    R.poly([at(-WI, V_IN), at(WI, V_IN), at(WI, V_MEN), at(-WI, V_MEN)]); // 内院、门前的院子砖墁地
    R.poly([at(-WO, V_MEN - 1), at(WO, V_MEN - 1), at(WO, G), at(-WO, G)]);
    R.poly([at(-30, G), at(30, G), at(30, G + 26), at(-30, G + 26)]); // 三座牌楼围着的场子
    R.poly([at(-14, G + 36), at(40, G + 36), at(40, G + 54), at(-14, G + 54)]); // 桥南、致孚殿前
    R.poly([at(-2.5, G + 50), at(2.5, G + 50), at(2.5, V_FANG + 14), at(-2.5, V_FANG + 14)]); // 山间夹道
    R.poly([at(-13, V_FANG - 10), at(13, V_FANG - 10), at(13, V_FANG + 10), at(-13, V_FANG + 10)]); // 琉璃坊门、四根华表那一片
    R.blur(0);
  },
  build(pieces) {
    pieces.phase('xbay', 0.2, 0.62);
    pieces.phase('xbay-roof', 0.5, 0.84);
    pieces.phase('xbay-now', 0.02, 0.2);
    const g = { group: 'xbay' };
    const b = new Builder(pieces, { mat: 'stone', group: 'xbay', fate: 'rise', region: 'xbAy', seed: 7201 });
    b.at({ x: AY.x, z: AY.z, ry: X.tilt }, (c) => {
      // ---- 安佑宫大殿：白石须弥座、月台，九间重檐歇山 ----
      const TH = 1.8;
      c.at({ z: V_HALL }, (q) => {
        platform(q, pieces, { w: 53, d: 26, h: TH, group: 'xbay', stairs: [{ side: 'n', at: 0, w: 5 }, { side: 'e', at: 2, w: 4 }, { side: 'w', at: 2, w: 4 }] });
        q.at({ z: 17 }, (m) => platform(m, pieces, { w: 31, d: 8, h: TH, group: 'xbay', stairs: [{ side: 's', at: 0, w: 7 }, { side: 'e', at: 0, w: 3.5 }, { side: 'w', at: 0, w: 3.5 }] }));
        // 栏杆：大台一圈、月台三面（踏跺处断开）
        const R = (pts) => { for (let i = 0; i < pts.length - 1; i++) rail(q, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], TH, g); };
        for (const s of [-1, 1]) {
          R([[s * 2.8, -12.7], [s * 26.2, -12.7], [s * 26.2, -0.3]]);
          R([[s * 26.2, 4.3], [s * 26.2, 12.7], [s * 15.2, 12.7], [s * 15.2, 15]]);
          R([[s * 15.2, 19], [s * 15.2, 20.7], [s * 3.8, 20.7]]);
        }
        for (const u of [-11, -5.6, 5.6, 11]) q.at({ x: u, y: TH, z: 18.4 }, (m) => ding(m, pieces, g));
        q.at({ y: TH }, (m) => doubleEave(m, pieces, {
          ...g, ...YELLOW, bays: [4.8, 4.8, 4.8, 4.8, 5.92, 4.8, 4.8, 4.8, 4.8], deep: [2.56, 4.16, 6.4, 4.16, 2.56], colH: 6.0, plinth: 0.3, out: 1.0, roof: 'xieshan',
          over: 1.5, rows: 7, tile: 0.42, dougong: true, lattice: 2, doors: [1, 2, 3, 4, 5], backDoors: [3], stairs: [{ side: 's', at: 0, w: 6 }, { side: 'n', at: 0, w: 4 }],
        }));
      });
      for (const s of [-1, 1]) {
        // 碑亭：重檐八方亭，坐在须弥座上（东边一座刻满文，西边一座刻汉文）
        polyPavilion(c, pieces, s * 27, V_HALL + 21, { sides: 8, r: 4.2, colH: 3.8, group: 'xbay', plinth: 1.1, stories: 2, upper: 0.42, walls: true, roofMat: 'tileYellow', plinthMat: 'marble', paint: 'xuan' });
        // 东西配殿各五间
        c.at({ x: s * 38, z: V_MEN - 15, ry: s < 0 ? Math.PI / 2 : -Math.PI / 2 }, (q) => hall(q, pieces, {
          ...g, ...YELLOW, bays: [3.5, 3.7, 4.0, 3.7, 3.5], deep: [5.6, 1.6], colH: 4.0, plinth: 0.7, out: 0.9, roof: 'xieshan', porch: 's', over: 1.3, rows: 6, tile: 0.42, dougong: true, lattice: 2,
          doors: [1, 2, 3], stairs: [{ side: 's', at: 0, w: 4 }],
        }));
        // 燎炉：小小的一座琉璃亭
        polyPavilion(c, pieces, s * 25, V_MEN - 9, { sides: 4, r: 1.5, colH: 1.7, group: 'xbay', plinth: 0.6, walls: true, roofMat: 'tileYellow', plinthMat: 'marble', paint: 'xuan' });
        // 井亭、朝房
        polyPavilion(c, pieces, s * 27, G - 27, { sides: 4, r: 2.2, colH: 2.9, group: 'xbay', plinth: 0.45, roofMat: 'tileYellow', paint: 'xuan' });
        c.at({ x: s * 46, z: G - 16, ry: s < 0 ? Math.PI / 2 : -Math.PI / 2 }, (q) => hall(q, pieces, {
          ...g, roofMat: 'tileYellow', ridgeMat: 'glazeYellow', wall: 'redwall', bays: [3.3, 3.5, 3.7, 3.5, 3.3], deep: [5.0, 1.4], colH: 3.4, plinth: 0.45, out: 0.8, roof: 'yingshan', porch: 's', rows: 5, tile: 0.46, doors: [2], stairs: [{ side: 's', at: 0, w: 3.2 }],
        }));
      }
      // ---- 安佑门五间：单檐歇山，白石须弥座 ----
      c.at({ z: V_MEN }, (q) => hall(q, pieces, {
        ...g, ...YELLOW, bays: [4.0, 4.6, 5.2, 4.6, 4.0], deep: [3.6, 3.6], colH: 4.8, plinth: 1.2, out: 1.2, roof: 'xieshan', over: 1.4, rows: 6, tile: 0.42, dougong: true, open: true,
        doors: [1, 2, 3], backDoors: [1, 2, 3], stairs: [{ side: 's', at: 0, w: 12 }, { side: 'n', at: 0, w: 12 }],
      }));
      // ---- 宫墙：红墙黄瓦。外墙南面正中是南砖城门；内墙南面正中是安佑门，两旁各一个随墙门 ----
      const wo = { group: 'xbay', h: 5.6, mat: 'redwall', t: 0.8, capMat: 'tileYellow' };
      // 南面：正中三座门（当中的大），再往两边各一座小的旁门；门嵌在墙里，往外突出一截，墙从门头上接着走
      const gates = [[0, { w: 5.6, h: 4.1, aw: 2.6, ah: 3.5 }], ...[-1, 1].flatMap((s) => [[s * 8.8, { w: 4.6, h: 3.7, aw: 2.1, ah: 3.0 }], [s * 35, { w: 3.4, h: 3.2, aw: 1.6, ah: 2.4, sq: true }]])];
      for (const w of ringWall(-WO, V_N, WO, G, gates.map(([u, k]) => ['s', u, k.w - 0.4]))) yardWall(c, pieces, ...w, wo);
      for (const [u, k] of gates) {
        yardWall(c, pieces, u - k.w / 2 + 0.2, G, u + k.w / 2 - 0.2, G, { ...wo, y: k.h + 0.4 });
        c.at({ x: u, z: G + 0.65 }, (q) => redGate(q, pieces, k, g));
      }
      for (const s of [-1, 1]) {
        flowerWall(c, pieces, ...(s < 0 ? [-6.5, -2.8] : [2.8, 6.5]), 3.1, G + 1.2, g);
        flowerWall(c, pieces, ...(s < 0 ? [-14.6, -11.1] : [11.1, 14.6]), 3.1, G + 1.2, g);
      }
      for (const w of ringWall(-WI, V_IN, WI, V_MEN, [['s', 0, 25.6], ['s', -27, 3], ['s', 27, 3]])) yardWall(c, pieces, ...w, { ...wo, h: 3.8, t: 0.6 });
      for (const s of [-1, 1]) c.at({ x: s * 27, z: V_MEN }, (q) => redGate(q, pieces, { w: 3.4, h: 3.0, aw: 1.6, ah: 2.3, d: 1.5, sq: true }, g));
      // 内月河上三座石桥
      for (const [u, w] of [[0, 4.4], [-9, 3.2], [9, 3.2]]) flatBridge(c, u, G - 16, { ry: Math.PI / 2, len: 9, w, kind: 'stone', group: 'xbay' });

      // ---- 门前：石麒麟、三座牌楼、外月河三桥（两旁各一座木桥）、致孚殿 ----
      c.at({ region: 'xbAyS' }, (s) => {
        for (const e of [-1, 1]) s.at({ x: e * 12.8, z: G + 5 }, (q) => qilin(q, pieces, g));
        const PL = { mid: 5.4, side: 4.4, h: 7.6, group: 'xbay', lou: 9, ridgeMat: 'glazeYellow', wood: true }; // 三间四柱九楼（样式雷图样）
        s.at({ z: G + 16 }, (q) => pailou(q, pieces, PL));
        for (const e of [-1, 1]) s.at({ x: e * 27, z: G + 8, ry: Math.PI / 2 }, (q) => pailou(q, pieces, PL));
        for (const [u, w] of [[0, 4.4], [-9, 3.2], [9, 3.2]]) flatBridge(s, u, G + 33, { ry: Math.PI / 2, len: 10, w, kind: 'stone', group: 'xbay' });
        for (const e of [-1, 1]) flatBridge(s, e * 31, G + 27, { ry: Math.PI / 2, len: 10, w: 2.4, kind: 'wood', group: 'xbay' });
        // 致孚殿：三间，歇山，西向（皇帝更衣的地方）
        s.at({ x: 33, z: G + 46, ry: -Math.PI / 2 }, (q) => hall(q, pieces, {
          ...g, ...YELLOW, bays: [3.4, 3.8, 3.4], deep: [1.3, 4.6, 1.3], colH: 3.6, plinth: 0.6, out: 0.8, roof: 'xieshan', porch: 'sn', over: 1.2, rows: 5, tile: 0.44, lattice: 2,
          doors: [1], backDoors: [], stairs: [{ side: 's', at: 0, w: 3.4 }],
        }));
        // ---- 最南：琉璃坊门（"鸿慈永祜"），四角四根华表 ----
        // 三间六柱：三座各两根柱子的小坊，用带团花的矮墙连起来
        s.box(24.4, 0.3, 5.0, { z: V_FANG, mat: 'marble', ...g, plain: true });
        for (const e of [-1, 1]) s.box(5.4, 0.15, 0.36, { z: V_FANG + e * 2.68, mat: 'marble', ...g, plain: true });
        s.at({ y: 0.3, z: V_FANG }, (q) => {
          for (const [u, mid, h] of [[0, 3.8, 5.2], [-6.9, 3.0, 4.5], [6.9, 3.0, 4.5]]) q.at({ x: u }, (m) => pailou(m, pieces, { mid, h, lou: 1, group: 'xbay', ridgeMat: 'glazeYellow', wood: true, strut: true }));
          for (const e of [-1, 1]) for (const [a, d] of [[2.4, 4.9], [8.9, 11.4]]) flowerWall(q, pieces, Math.min(e * a, e * d), Math.max(e * a, e * d), 2.5, 0, g);
        });
        for (const [u, v] of [[-10.5, -7], [10.5, -7], [-10.5, 7], [10.5, 7]]) s.at({ x: u, z: V_FANG + v }, (q) => huabiao(q, pieces, g));
      });

      // ---- 今天：两道月河都填平成了草地，用一层枯草盖上（复原时沉下去）----
      for (const M of [MOAT_OUT, MOAT_IN]) {
        for (let i = 0; i < M.length - 1; i++) {
          const [u0, v0] = M[i];
          const [u1, v1] = M[i + 1];
          const len = Math.hypot(u1 - u0, v1 - v0);
          c.at({ x: (u0 + u1) / 2, z: (v0 + v1) / 2, ry: -Math.atan2(v1 - v0, u1 - u0) }, (q) => q.box(len + 8.5, 1.2, 9.5, { y: -1.17, mat: 'meadow', group: 'xbay-now', fate: 'rubble', plain: true, noShadow: true }));
        }
      }
    });
  },
};
