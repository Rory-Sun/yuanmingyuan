import * as THREE from 'three';
import { Builder } from './pieces.js';
import { L } from './layout.js';
import { extrudeOutline, flatShape, lathe, merge, sweep, xf } from '../geo/kit.js';
import { mirrorX, pierCap, shellFan, urn } from '../geo/classical.js';
import { basinShell, shellCrest, shellPalmette, shellPedestal, shellRocks, spoutDish } from '../geo/haiyanshell.js';
import { carvedCartouche, carvedFrieze } from '../geo/carved.js';
import { mergeR, panel as panelR, plain as plainR } from '../geo/reliefgeo.js';
import { dragonFish } from '../geo/dragonfish.js';
import { balconyConsole, bandedPilaster, bendAlong, blindField, blindFrame, bracketUrn, crestHead, doorLeaves, doorShield, doorSurround, gablePediment, kerbBoss, kerbScroll, lyrePendant, octPanel, scrollHood, sqSash, sqSurround } from '../geo/hytorder.js';
import { interiorKit } from './interior.js';
import { tiledRoof, withColor } from '../geo/roof.js';
import { balustrade, column, pilasterGeo, yawOf } from './parts.js';
import { rimDragon, zodiacBody, zodiacHead, SEAT_FORWARD, ZODIAC, ZODIAC_MOUTH, ZODIAC_PROP, ZODIAC_SEAT } from '../geo/statues.js';

/**
 * 海晏堂（乾隆二十四年，1759）—— 西洋楼里最大的一座建筑，坐东朝西。
 *
 * 复原依据：铜版画《海晏堂西面》与通行的复原（含按原样重建的实物）：
 *   正楼上下两层、面阔十一间：正中三间凸出，两翼各两间退后，两端各有一座凸出的端亭、各两间，上覆琉璃瓦顶
 *   （2026 年 12 月 25 日对着画数的；以前两翼做成三间一溜的敞廊、窗全是圆拱的，和画对不上，照画改过来了，见 geo/hytorder.js）；
 *   正门在二层，门外是月台，左右各一道大台阶贴着石台的背面"八"字张开、降到地面；
 *   月台正中往前凸出一块，正面的石壁前坐着一只大石蚌，石蚌上方一只出水盆，水泻进石蚌、漫过前唇、淌过脚下的叠石落进池里；
 *   水池两侧的石台上，"八"字排开坐着十二生肖（两排直线，外端靠前） —— 兽首铜铸、人身石雕，盘腿坐在各自的小石座上 ——
 *   按时辰轮流喷水，正午齐喷，水都射向池心的那只高脚大水盆（文字里叫"圆形喷水塔"）；
 *   楼顶：画上瓦顶的檐口直接坐在石檐口上（2026 年 12 月 25 日对着画放大看过，以前照中式殿搭的一圈红墙、彩画、斗栱去掉了），
 *   正中是一道石头女儿墙和涡卷山花，端亭顶上收成一道宽脊；瓦是蓝的、脊是黄的，画是单色的，颜色是推定的；背面也有一道石头女儿墙，照《海晏堂北面》：三块匾、没有大山花；
 *   楼后是"工"字形的蓄水楼，砖石高台上砌着包锡的水池"锡海"，西洋楼各处喷泉的水都从这里来。
 *   蓄水楼不贴着正楼：它在正楼以东隔着一个小院，位置照遗址上那座土台量的（见下面蓄水楼一节的说明）。
 * 现状依据：遗址上的大蚌壳石雕、水池和两排石台，一层的部分石墙石柱，蓄水楼的三合土高台。
 *
 * 楼前这一片的平面是量出来的，不是从画上估的：2026 年 12 月在卫星影像上（每像素约 0.11 米）量了遗址现存的
 * 蚌壳石壁、两排石台、水池的轮廓和池心的圆石座，误差约 ±0.5 米、±4°：
 *   石台与正面夹角约 47°，长约 10.4 米，里端离中轴约 2.3 米；水池是个"菱形"（刘阳《圆明园的故事》的说法），
 *   从蚌壳到池尖约 19.8 米，最宽处约 21.4 米、在蚌壳前约 12.3 米；圆石座在中轴上、蚌壳前约 13.4 米。
 * 铜版画只用来定"有什么、长什么样"，不用来定纵深 —— 画上的透视自相矛盾，照它估的池深差了三倍。
 * 量不到、仍是我推定的：月台的进深、石台以上所有东西的高度、两道大台阶的走法（遗址上没有留下能认出来的台阶）。
 *
 * 写法：整组建筑在自己的坐标系里搭 —— x 沿正面（南北），+z 朝正面（西），y 向上 —— 再整体转过去。
 * 楼本身的尺寸按铜版画的比例、参照远瀛观的尺度推定，不是测绘数据。
 */
/**
 * 冲蚀过的夯土台：一张高度场。四边是塌下来的斜坡，顶上坑洼不平，坡上有雨水冲出的沟。
 * 整个形体收在 wx × wz × h 的方盒子以内 —— 盛时它被条石和台面严严实实包在里面，遗址上露出来的就是它。
 */
function moundGeo(wx, wz, h, { slope = 2, seed = 1 } = {}) {
  const nx = Math.max(8, Math.round(wx / 0.45));
  const nz = Math.max(8, Math.round(wz / 0.45));
  const g = new THREE.PlaneGeometry(wx, wz, nx, nz);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const n2 = (x, z) => Math.sin(x * 0.61 + seed) * Math.sin(z * 0.53 + seed * 1.7) * 0.5 + Math.sin(x * 1.37 - z * 1.11 + seed * 2.3) * 0.3 + Math.sin(x * 3.1 + z * 2.7 + seed * 0.4) * 0.2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    // 离边缘多远：边上是 0，往里 slope 米之后到顶；斜坡的宽窄沿边起伏
    const e = Math.min(wx / 2 - Math.abs(x), wz / 2 - Math.abs(z));
    const sl = slope * (0.75 + 0.35 * n2(x * 0.7 + 9, z * 0.7 - 4));
    const t = Math.min(1, Math.max(0, e / sl));
    const side = t * t * (3 - 2 * t);
    const gully = Math.max(0, n2(x * 2.2 - 3, z * 2.2 + 5)) * (1 - side) * side * 1.6; // 坡上的冲沟
    const top = 0.84 + 0.16 * n2(x, z); // 顶面的起伏
    const clod = n2(x * 3.3 + 2, z * 3.1 - 7) * 0.16 + n2(x * 6.1, z * 5.7 + 3) * 0.07; // 土块、塌窝
    p.setY(i, Math.max(0, h * side * top * (1 - gully * 0.5) + clod * Math.min(1, side * 3)));
    // 和四周的地面一个颜色：坡上是干土，顶上长了草、枯了一半
    const grass = Math.min(1, Math.max(0, (side - 0.72) * 3.6 + n2(x * 1.9, z * 1.7) * 0.5));
    const k = 0.92 + 0.16 * n2(x * 4.3 - 1, z * 4.9 + 2);
    [0.46, 0.49, 0.54].forEach((a, c) => (col[i * 3 + c] = (a + ([0.4, 0.46, 0.34][c] - a) * grass) * k));
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * 三合土夯筑的高台残体：一层层夯上去的，风化以后层与层之间凹进去，立面上是一道道水平的层理；
 * 壁面近乎直立、略有收分，顶上平、长了草。收在 wx × wz × h 的方盒子以内。带顶点色（配 materials.rammed）。
 * wx 要明显比 wz 长（顶面是往中线上收的）。R 四角的圆角；lift 每层最薄多少（最厚是它的两倍）；tone 层与层成色差多少；
 * shade 每层下沿压暗到多少；batter 收分。默认值是海晏堂那座大台子的；薄墙用小一些的 R 和 lift。
 */
export function rammedMound(wx, wz, h, { seed = 1, R = 1.9, lift = 0.3, tone: toneVar = 0.4, shade = 0.8, batter = 0.6, bulge = 1 } = {}) {
  const pos = [];
  const col = [];
  const idx = [];
  const n1 = (a, b) => Math.sin(a * 1.7 + seed + b * 0.37) * 0.5 + Math.sin(a * 4.3 + b * 1.3 + seed * 2.1) * 0.3 + Math.sin(a * 9.1 - b * 0.7 + seed * 0.6) * 0.2;
  const hash = (k) => {
    const v = Math.sin(k * 127.1 + seed * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  // 外轮廓：圆角长方形，按弧长均匀取点（否则四角的点挤在一起，立面上出竖褶）
  const ax = wx / 2 - R;
  const az = wz / 2 - R;
  const segs = [4 * 0 + 2 * az, (Math.PI / 2) * R, 2 * ax, (Math.PI / 2) * R, 2 * az, (Math.PI / 2) * R, 2 * ax, (Math.PI / 2) * R];
  const LEN = segs.reduce((a, b) => a + b, 0);
  const M = Math.round(LEN / 0.42);
  const base = [];
  for (let i = 0; i < M; i++) {
    let d = (i / M) * LEN;
    let q = 0;
    while (d > segs[q]) d -= segs[q++];
    const corner = (cx, cz, a0) => {
      const a = a0 + d / R;
      return [cx + Math.cos(a) * R, cz + Math.sin(a) * R, Math.cos(a), Math.sin(a)];
    };
    // 从 +x 边的下端起，逆时针（x-z 平面上）
    const pt = [
      () => [wx / 2, -az + d, 1, 0],
      () => corner(ax, az, 0),
      () => [ax - d, wz / 2, 0, 1],
      () => corner(-ax, az, Math.PI / 2),
      () => [-wx / 2, az - d, -1, 0],
      () => corner(-ax, -az, Math.PI),
      () => [-ax + d, -wz / 2, 0, -1],
      () => corner(ax, -az, Math.PI * 1.5),
    ][q]();
    base.push({ x: pt[0], z: pt[1], nx: pt[2], nz: pt[3], s: (i / M) * LEN });
  }
  // 每一层的厚度不一样（一版夯土三四十厘米上下）
  const lifts = [0];
  for (let k = 0; lifts[lifts.length - 1] < h - 0.2; k++) lifts.push(Math.min(h, lifts[lifts.length - 1] + lift + hash(k + 7) * lift));
  lifts[lifts.length - 1] = h;
  const N = lifts.length - 1;
  // 层线不是水平的直线：整体有一点起伏
  const wave = (i, k) => (k === 0 ? 0 : 0.07 * n1(base[i].s * 0.33, k * 0.5) + 0.04 * n1(base[i].s * 1.4, k * 2.0));
  const insetAt = (i, k) => {
    const sd = base[i].s;
    const f = k / N;
    const gully = Math.max(0, n1(sd * 0.36, 3.0) - 0.22) * 1.5 * f * f; // 雨水从顶上冲下来的沟，越往上越深
    const slump = Math.max(0, n1(sd * 0.11, 11.0) - 0.3) * 1.2 * f; // 成片剥落的地方
    return Math.min(R - 0.25, 0.08 + batter * f ** 1.6 + (0.1 * n1(sd * 0.5, k * 0.9) + 0.06 * n1(sd * 2.3, k * 3.1) + hash(k) * 0.1) * bulge + gully * (1.6 - 0.6 * bulge) + slump * (2 - bulge));
  };
  const ring = (y, insetOf, c) => {
    const b0 = pos.length / 3;
    for (let i = 0; i < M; i++) {
      const q = base[i];
      const ins = insetOf(i);
      pos.push(q.x - q.nx * ins, y(i), q.z - q.nz * ins);
      const cc = typeof c === 'function' ? c(i) : c;
      col.push(cc[0], cc[1], cc[2]);
    }
    return b0;
  };
  const strip = (a, b) => {
    for (let i = 0; i < M; i++) {
      const j = (i + 1) % M;
      idx.push(a + i, b + i, a + j, a + j, b + i, b + j);
    }
  };
  const topY = (i) => h - 0.2 + 0.2 * n1(base[i].s * 0.4, 7.0);
  for (let k = 0; k < N; k++) {
    const last = k === N - 1;
    const y0 = (i) => lifts[k] + wave(i, k);
    const y1 = last ? topY : (i) => lifts[k + 1] + wave(i, k + 1);
    const tone = 0.94 - toneVar / 2 + toneVar * hash(k + 40); // 每一层土的成色不一样
    const groove = (0.03 + 0.07 * hash(k + 90)) * Math.min(1, lift / 0.3) * bulge; // 层缝有深有浅，有的几乎看不出
    const streak = (i) => 0.9 + 0.12 * n1(base[i].s * 0.9, 5.0); // 顺着墙面往下淌的水痕
    const cTop = (i) => [tone * 1.04 * streak(i), tone * 1.02 * streak(i), tone * 0.97 * streak(i)];
    const cBot = (i) => [tone * shade * streak(i), tone * (shade - 0.02) * streak(i), tone * (shade - 0.06) * streak(i)];
    const a = ring(y0, (i) => insetAt(i, k) + groove, cBot);
    const m = ring((i) => y0(i) + (y1(i) - y0(i)) * 0.3, (i) => insetAt(i, k), cTop);
    const b2 = ring(y1, (i) => insetAt(i, k) + (last ? 0.1 : 0.015), cTop);
    strip(a, m);
    strip(m, b2);
    if (!last) {
      const dust = [0.6, 0.58, 0.53];
      const c = ring(y1, (i) => insetAt(i, k) + 0.015, dust);
      const d = ring(y1, (i) => insetAt(i, k + 1) + (0.03 + 0.07 * hash(k + 91)) * bulge, dust);
      strip(c, d);
    }
  }
  // 顶面：长了草。从边缘一圈往里收，合到中线上
  const grass = (i) => {
    const g = 0.5 + 0.5 * n1(base[i].s * 0.8, 1.0);
    return [0.5 + 0.14 * g, 0.6 + 0.1 * g, 0.33];
  };
  const edge = (i) => {
    const q = base[i];
    const ins = insetAt(i, N - 1) + 0.1;
    return [q.x - q.nx * ins, q.z - q.nz * ins];
  };
  const cap = (a, dy, c) => {
    const b0 = pos.length / 3;
    const cx = wx / 2 - wz / 2;
    for (let i = 0; i < M; i++) {
      const [x, z] = edge(i);
      const tx = Math.max(-cx, Math.min(cx, x));
      pos.push(x + (tx - x) * a, topY(i) + dy + a * 0.12 * n1(x * 0.5, z * 0.7 + a * 3), z * (1 - a));
      const cc = c(i);
      col.push(cc[0], cc[1], cc[2]);
    }
    return b0;
  };
  const e0 = cap(0, 0, () => [0.78, 0.76, 0.66]);
  const e1 = cap(0.14, 0.1, grass);
  const e2 = cap(0.55, 0.16, grass);
  const e3 = cap(0.99, 0.2, grass);
  strip(e0, e1);
  strip(e1, e2);
  strip(e2, e3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const uv = [];
  for (let v = 0; v < pos.length / 3; v++) uv.push(pos[v * 3] * 0.2, pos[v * 3 + 2] * 0.2);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildHaiyantang(pieces, scene, materials) {
  const H = L.hyt;
  const W = H.w; // 正面总宽
  const HD = H.d / 2; // 半进深
  const F1 = 5.2; // 一层层高（石砌的底层）
  const F2 = 6.0; // 二层
  const ENT = 1.5; // 檐部
  const TOP = F1 + F2 + ENT; // 檐口顶
  const CWH = 5.6; // 正中凸出部分的半宽（三间）
  const EW = 8.4; // 端亭的宽（画上端亭比两翼还宽一点，原来的 6.2 米装不下两个窗和两对壁柱）
  const CZ = HD + 2.2; // 正中凸出部分的正面
  const EZ = HD + 2.6; // 端亭的正面
  const WATER = L.pool.water; // 与东院的水面同高（共用一张倒影）

  // 世界坐标 ↔ 本地坐标：本地 +z（正面）朝世界的西（-x），本地 +x 朝世界的南（+z）
  const RY = -Math.PI / 2;
  const toWorld = (x, z) => [H.x - z, H.z + x];

  pieces.zone('hyt', {
    cx: H.x - 14, cz: H.z, rx: 30, rz: 30,
    piles: [[H.x - 16, H.z - 12, 5, 1.2], [H.x - 18, H.z + 14, 5, 1.3], [H.x - 4, H.z + 20, 4, 1], [H.x - 6, H.z - 22, 4, 0.9], [H.x - 30, H.z + 4, 4, 0.8]],
    avoid: (x, z) => Math.abs(z - H.z) < 11.5 && x > H.x - 37.5 && x < H.x - 14, // 水池里不堆碎石
  });
  pieces.phase('hyt-base', 0.12, 0.34);
  pieces.phase('hyt-wall', 0.24, 0.56);
  pieces.phase('hyt-order', 0.26, 0.58);
  pieces.phase('hyt-roof', 0.56, 0.78);
  pieces.phase('hyt-top', 0.7, 0.86);
  pieces.phase('hyt-front', 0.3, 0.6);
  pieces.phase('hyt-bronze', 0.66, 0.82);
  pieces.phase('hyt-tank', 0.2, 0.5);
  pieces.phase('hyt-rubble', 0.01, 0.15);
  // 与大水法同年建成：到 1783 年已有二十四年
  for (const g of ['hyt-base', 'hyt-wall', 'hyt-order', 'hyt-top', 'hyt-front', 'hyt-tank']) pieces.patina(g, 0.2);

  const G = (key, f) => pieces.geo(key, f);
  const root = new Builder(pieces, { mat: 'marble', group: 'hyt-order', zone: 'hyt', seed: 1759, lostAs: 'pop', region: 'west' });
  const jets = { shell: null, basin: null, zodiac: [], pool: [], spouts: [] };
  const waters = [];
  const veils = [];
  const falls = [];
  const sheets = []; // 任意朝向的水帘：四个角点 [x, y, z]（本地坐标），上游的两个在前

  root.at({ x: H.x, z: H.z, ry: RY }, (b) => {
    // =====================================================================  正楼
    // 外墙轮廓（逆时针；每段墙的本地 +z 朝外）
    const x0 = W / 2;
    const xe = W / 2 - EW; // 端亭内缘
    const OUT = [
      [-x0, EZ], [-xe, EZ], [-xe, HD], [-CWH, HD], [-CWH, CZ], [CWH, CZ], [CWH, HD], [xe, HD], [xe, EZ], [x0, EZ],
      [x0, -HD], [-x0, -HD],
    ];
    const along = (i, y, fn) => {
      const a = OUT[i];
      const c = OUT[(i + 1) % OUT.length];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      b.at({ x: a[0], y, z: a[1], ry: yawOf(c[0] - a[0], c[1] - a[1]) }, (bb) => fn(bb, len, i));
    };
    const N = OUT.length;
    // 哪几段是正面（朝西）的大面：端亭、两翼、正中
    const seg = (i) => {
      const a = OUT[i];
      const c = OUT[(i + 1) % N];
      const front = Math.abs(a[1] - c[1]) < 0.01 && a[1] > 0;
      const back = Math.abs(a[1] - c[1]) < 0.01 && a[1] < 0;
      const mx = (a[0] + c[0]) / 2;
      return { front, back, mx, kind: front ? (Math.abs(mx) < 1 ? 'centre' : Math.abs(mx) > xe ? 'end' : 'wing') : back ? 'back' : 'side' };
    };

    // 一层：条石砌的底层，今天只剩高高低低的墙根
    for (let i = 0; i < N; i++) {
      const s = seg(i);
      along(i, 0, (bb, len) => {
        const ruin = { h: s.kind === 'back' ? 0.7 : s.kind === 'end' ? 1.3 : 1.0, vary: 0.95, debris: 0.22 };
        bb.wall(len, F1, 0.9, { x: len / 2, z: -0.45, course: s.kind === 'back' ? 0.87 : 0.65, block: s.kind === 'back' ? 2.2 : 1.5, plain: s.kind === 'back', mat: 'stone', group: 'hyt-base', ruin });
      });
    }
    // 二层：砖墙抹灰
    for (let i = 0; i < N; i++) {
      // 侧面的几段让着正面：阳角处缩进去，不和正面的墙叠在一起；阴角处往里多伸一截 —— 两块墙只在一条线上碰着，会透出一道缝
      const s = seg(i);
      const [e0, e1] = s.kind !== 'side' ? [0, 0] : [i, (i + 1) % N].map((k) => (Math.abs(OUT[k][1] - HD) < 0.01 ? -0.3 : 0.48));
      along(i, F1, (bb, len) => bb.box(len - e0 - e1, F2 + ENT - 0.02, 0.5, { x: (len + e0 - e1) / 2, z: -0.25, mat: 'plaster', plain: true, group: 'hyt-wall', fate: 'rise' }));
    }
    // 腰线、檐部：沿整圈外墙放样
    const BELT = [[0, 0], [0.22, 0], [0.22, 0.14], [0.14, 0.2], [0.14, 0.36], [0.2, 0.42], [0.2, 0.5], [0, 0.5]];
    b.add(G('hyt-belt', () => sweep(BELT, OUT, { closed: true })), { y: F1 - 0.25, mat: 'marble', group: 'hyt-base', fate: 'rise', order: 0.95 });
    const ENT_PROFILE = [
      [0, 0], [0.06, 0], [0.06, 0.16], [0.1, 0.16], [0.1, 0.34], [0.14, 0.4], [0.04, 0.44], [0.04, 0.9],
      [0.1, 0.95], [0.16, 1.02], [0.3, 1.14], [0.42, 1.22], [0.42, 1.33], [0.5, 1.4], [0.5, ENT], [0, ENT],
    ];
    b.add(G('hyt-entab', () => sweep(ENT_PROFILE, OUT, { closed: true })), { y: F1 + F2, mat: 'marble', group: 'hyt-wall', fate: 'rise', order: 0.95 });
    // 檐壁：一排牛腿托着挑檐，牛腿之间凹进去、颜色深（两张铜版画上都是这样）
    const gCorbel = G('hyt-corbel', () => {
      const g = extrudeOutline([[0, 0.5], [0, 0], [0.07, 0], [0.13, 0.05], [0.12, 0.13], [0.09, 0.2], [0.12, 0.28], [0.22, 0.34], [0.3, 0.4], [0.3, 0.5]].reverse(), 0.24, { bevel: 0.02 });
      return g.rotateY(-Math.PI / 2);
    });
    const FRIEZE = new THREE.Color(0.5, 0.48, 0.45);
    for (let i = 0; i < N; i++) {
      along(i, F1 + F2 + 0.44, (bb, len) => {
        const o = { group: 'hyt-wall', fate: 'rise', order: 0.96 };
        bb.box(len - 0.04, 0.46, 0.02, { x: len / 2, z: 0.045, mat: 'marble', plain: true, tint: FRIEZE, noShadow: true, ...o });
        const n = Math.max(1, Math.round((len - 0.5) / 1.25));
        for (let k = 0; k <= n; k++) bb.add(gCorbel, { x: 0.25 + ((len - 0.5) * k) / n, y: 0.01, z: 0.04, mat: 'marble', noShadow: true, ...o });
      });
    }

    // 每段墙的分间：wins 是窗的位置，pairs 是成对壁柱的位置（都沿这段墙量）。正面、背面的窗对齐，都是十一间
    const WIN = [0, 3.3, 7.85, 12.35, 17.25, 20.35]; // 离中轴多远
    const PAIR = 0.36; // 一对壁柱，两根各离当中多远
    const bays = (s, len) => {
      if (s.kind === 'end') return { wins: [2.65, 5.75], pairs: [0.75, len - 0.75], head: 'ped' };
      if (s.kind === 'wing') return { wins: [2.25, 6.75], pairs: [], head: 'hood' };
      if (s.kind === 'centre') return { wins: [2.3, len - 2.3], pairs: [0.75, len - 0.75], head: 'crest' };
      if (s.kind === 'back') {
        const at = (l) => l.flatMap((x) => (x ? [-x, x] : [0])).map((x) => x + len / 2).sort((a, b) => a - b);
        return { wins: at(WIN), pairs: at([1.65, 4.85, 15.35, x0 - 0.75]), hood: at(WIN.slice(2, 4)), head: 'crest' };
      }
      return len > 10 ? { wins: [], pairs: [0.75, 0.75 + (len - 1.5) / 3, len - 0.75 - (len - 1.5) / 3, len - 0.75], gable: true } : null; // 转折处两三米宽的窄面：素墙
    };
    // 壁柱：一层是粗壮的石墩（今天只有零星几根还立着），二层是成对的、带箍的壁柱（【铜版画】）
    const gPier1 = G('hyt-pier1', () => {
      const shaft = new THREE.BoxGeometry(1.2, F1 - 0.5, 0.5);
      shaft.translate(0, (F1 - 0.5) / 2, 0.25);
      const base = new THREE.BoxGeometry(1.36, 0.5, 0.62);
      base.translate(0, 0.25, 0.31);
      const cap = new THREE.BoxGeometry(1.34, 0.3, 0.6);
      cap.translate(0, F1 - 0.65, 0.3);
      return merge([shaft, base, cap]);
    });
    const gPil2 = G('hyt-pil2', () => bandedPilaster(0.5, 0.2, F2));
    // 门窗（【铜版画】全是方头的）
    const W1 = [1.4, 3.0]; // 一层的窗
    const W2 = [1.4, 4.0]; // 二层的窗
    const DOOR = [2.4, 4.25];
    const SILL1 = 0.75;
    const SILL2 = 0.4;
    const gGlass = Object.fromEntries([W1, W2].map(([w, h]) => [h, G(`hyt-glass-${h}`, () => new THREE.BoxGeometry(w, h, 0.05).translate(0, h / 2, 0))]));
    const gSash = Object.fromEntries([W1, W2].map(([w, h]) => [h, G(`hyt-sash-${h}`, () => sqSash(w, h, { rows: h > 3.5 ? 12 : 9, skirt: h > 3.5 ? 0.62 : 0.4 }))]));
    const gSur = Object.fromEntries([W1, W2].map(([w, h]) => [h, [false, true].map((apron) => G(`hyt-sur-${h}-${apron}`, () => sqSurround(w, h, { apron })))]));
    const HEAD = { ped: G('hyt-ped', () => gablePediment(2.3)), hood: G('hyt-hood', () => scrollHood(1.4)), crest: G('hyt-crest', () => crestHead(1.86)) };
    const win = (bb, [w, h], x, y, head, apron, ground) => {
      bb.add(gGlass[h], { x, y, z: 0.05, mat: 'glass', group: ground ? 'hyt-base' : 'hyt-wall', fate: 'rise' });
      bb.add(gSash[h], { x, y, z: 0.12, mat: 'marble', group: 'hyt-wall', fate: 'rise' });
      bb.add(gSur[h][apron ? 1 : 0], { x, y, mat: 'marble', fate: [0, ground ? 0.45 : 0.25], gone: true }); // 整副的窗套不会囫囵个儿躺在遗址上
      if (head) bb.add(HEAD[head], { x, y: y + h + 0.2, mat: head === 'ped' ? 'marble' : 'marbleRelief', group: 'hyt-top', fate: 'pop' });
    };
    for (let i = 0; i < N; i++) {
      const s = seg(i);
      along(i, 0, (bb, len) => {
        const B = bays(s, len);
        if (!B) return;
        for (const x of B.pairs) {
          bb.add(gPier1, { x, mat: 'stone', group: 'hyt-base', fate: s.kind === 'back' ? [0.08, 0.3] : [0.16, 0.36], lean: 0.02 });
          for (const e of [-PAIR, PAIR]) bb.add(gPil2, { x: x + e, y: F1, mat: 'marbleRelief', fate: 'pop' }); // 贴在墙面上的薄件，背面是空的：不能躺在遗址地上
        }
        for (const x of B.wins) {
          const hood = B.hood && B.hood.some((v) => Math.abs(v - x) < 0.01);
          if (s.kind !== 'centre') win(bb, W1, x, SILL1, s.kind === 'back' ? 'crest' : null, false, true); // 正中的一层被月台挡着，不开窗
          win(bb, W2, x, F1 + SILL2, hood ? 'hood' : B.head, s.kind === 'back', false);
        }
        const top = { group: 'hyt-top', fate: 'pop' };
        if (s.kind === 'end') bb.add(G('hyt-lyre', () => lyrePendant(2.7)), { ...top, x: len / 2, y: F1 + 2.95, mat: 'marbleRelief' });
        if (s.kind === 'wing') bb.add(G('hyt-bracket-urn', bracketUrn), { ...top, x: len / 2, y: F1 + 3.5 });
        if (s.kind === 'back') for (const x of [-10.1, 10.1]) bb.add(G('hyt-lyre', () => lyrePendant(2.7)), { ...top, x: x + len / 2, y: F1 + 2.95, mat: 'marbleRelief' });
        if (s.kind === 'centre') {
          // 正门：在二层，门外就是月台。两旁各立一根圆柱，柱顶的檐部跟着凸出来一块，门头一块大盾形花匾顶到女儿墙的山花里
          const x = len / 2;
          const [dw, dh] = DOOR;
          bb.add(G('hyt-door', () => doorLeaves(dw, dh)), { x, y: F1 + 0.03, z: 0.04, mat: 'marbleRelief', tint: new THREE.Color(0.3, 0.17, 0.1), group: 'hyt-wall', fate: 'rise' }); // 门是木头的，颜色是我定的
          bb.add(G('hyt-door-sur', () => doorSurround(dw, dh)), { x, y: F1 + 0.03, mat: 'marbleRelief', fate: 'pop' });
          bb.add(G('hyt-door-shield', () => doorShield(TOP - F1 - dh - 0.2, 0.62)), { ...top, x, y: F1 + dh + 0.4, mat: 'marbleRelief' });
          for (const e of [-1, 1]) {
            const cx = x + e * 1.98;
            column(bb, { x: cx, y: F1, z: 0.52, r: 0.25, pedestal: 0.62, shaft: F2 - 0.62 - 0.4 - 0.7, capH: 0.7, mat: 'marble', group: 'hyt-top', fate: 'pop' });
            bb.box(0.74, ENT - 0.5, 0.86, { ...top, x: cx, y: F1 + F2, z: 0.45, mat: 'marble' });
            bb.add(G('hyt-col-block', () => pierCap(0.74, 0.86, 0.5, 0.3)), { ...top, x: cx, y: F1 + F2 + ENT - 0.5, z: 0.45, mat: 'marble' });
          }
        }
        if (B.gable) {
          // 山墙（两头）：不开窗。【铜版画·北面、南面】楼上一块双层的八角花匾，楼下一块削角的素面盲板。
          // 画上山墙只有一间宽，花匾两旁紧挨着两对壁柱；我这座楼的进深比画上大，多出来的两边只留素墙
          const x = len / 2;
          bb.add(G('hyt-oct', () => octPanel(2.75, 5.1)), { x, y: F1 + F2 / 2 + 0.05, mat: 'marbleRelief', fate: 'pop' });
          bb.add(G('hyt-blind-field', () => blindField(2.3, 3.7)), { x, y: 2.62, z: 0.012, mat: 'marble', tint: new THREE.Color(0.8, 0.79, 0.76), group: 'hyt-base', fate: 'rise' });
          bb.add(G('hyt-blind', () => blindFrame(2.3, 3.7)), { x, y: 2.62, mat: 'marble', group: 'hyt-base', fate: 'pop' });
        }
      });
    }

    // 端亭前面二层的阳台（【铜版画】石台面、翻卷的托石、一圈栏杆，两角的墩子上各一只瓶。挑出多少是我定的）
    {
      const D = 1.35;
      const gCon = G('hyt-balcony-console', () => balconyConsole(1.2, 1.25));
      for (const s of [-1, 1]) {
        const cx = s * (x0 - EW / 2);
        const w = EW - 0.5;
        b.at({ x: cx, z: EZ }, (bb) => {
          bb.box(w, 0.2, D, { y: F1 - 0.24, z: D / 2, mat: 'marble', group: 'hyt-base', fate: 'rise' }); // 托石都塌了，石板不会还架在半空
          bb.box(w + 0.16, 0.12, D + 0.08, { y: F1 - 0.04, z: D / 2 + 0.04, mat: 'marble', group: 'hyt-base', fate: 'rise' });
          for (const x of [-w / 2 + 0.3, 0, w / 2 - 0.3]) bb.add(gCon, { x, y: F1 - 0.24, mat: 'marble', group: 'hyt-top', fate: 'pop' });
          const e = w / 2 - 0.16;
          balustrade(bb, [[-e, 0.1], [-e, D - 0.14], [e, D - 0.14], [e, 0.1]], { y: F1 + 0.08, h: 0.92, bay: 2.0, group: 'hyt-top', fate: [0, 0.03] });
        });
      }
      // 月台背后、两翼墙前的空当：月台的边上补一道栏杆
      for (const s of [-1, 1]) balustrade(b, [[s * (CWH + 0.5), CZ + 0.25], [s * 8.3, CZ + 0.25], [s * 8.3, CZ + 3.65]], { y: F1, bay: 1.7, group: 'hyt-top', fate: [0, 0.03] });
    }

    // =====================================================================  室内（构件见 interior.js）
    // 【文献·二手转引内务府活计档，未见档案原件】（刘阳《圆明园的故事》等）：宝座两张，铺皮花象牙席；乾隆二十四年做藕色洋锦靠背坐褥；
    //   "南楼下"挂紫檀雕西洋人物大挂屏；二十五年楼后三间殿棚顶连墙画西洋通景画；陈设有西洋瓷花尊、钟表、玻璃鹅项灯、射光镜。
    // 照这些做的：两张宝座（坐褥用藕色）、一层南头的紫檀大挂屏、正中三间天花画天、瓷瓶、钟、镜子。
    // 没有记载、我定的：怎么隔间（二层通做一座大厅）、两张宝座的位置（一张在正中后墙、一张在南翼尽头）、其余东西摆在哪儿。
    // 没有做：皮花象牙席、玻璃鹅项灯、射光镜（不知道样子）。
    {
      const I = interiorKit(pieces, 'hyt-wall', 'hytIn');
      const HH = F2 + ENT - 0.4;
      const Z0 = -HD + 0.5;
      const ZW = HD - 0.5;
      const ls = (side, xs, w, h, sill) => xs.map((at) => ({ side, at, w, h, sill }));
      const backX = [...WIN.slice(1).reverse(), ...WIN.map((x) => -x)]; // 从南到北十一个窗；两头的山墙不开窗
      const lit = (side, xs, [w, h], sill) => ls(side, xs, w, h, sill).map((l) => ({ ...l, arch: false }));
      const LOTUS = I.C(0.62, 0.42, 0.52); // 藕色：发灰的淡紫红（档案上写的就是藕色，不改成黄的）
      const YEL = I.C(0.6, 0.5, 0.29); // 旧金黄的缎子
      I.room(b, { x0: -x0 + 0.9, x1: x0 - 0.9, z0: -HD + 0.9, z1: HD - 0.9, y: 0, h: F1 - 0.34, floor: 'stone', dado: 0, wall: I.C(1.0, 1.05, 1.05), drape: null, lights: lit('n', backX, W1, SILL1) });
      // "南楼下"：一层的南头（本地 +x 是南）。大挂屏挂在朝里的那面墙上
      I.woodScreen(b, { x: x0 - 6.5, y: 1.2, z: HD - 0.96, ry: Math.PI, w: 5.4, h: 2.7 }); // "大挂屏"：做大
      // 一层其余的陈设是我配的（档案只说海晏堂有钟表、西洋瓷花尊一类）：中间一路地毯，两头各一座落地钟，墙边几把椅子、几对烛台，窗间小几上摆钟表仪器
      for (const x of [-15, 0, 15]) I.carpet(b, { x, y: 0, z: 0, w: 9, d: 4.6, tint: x ? null : I.C(0.3, 0.36, 0.56) });
      // 朝水法的这面长墙背后是喷水池和大台阶的石台，不开窗：用几根壁柱把它分成几段，陈设一组一组地摆（条案配一对花尊、两边各一把椅子），组和组之间留空
      const SX = x0 - 6.5; // 大挂屏的中心
      const GH1 = F1 - 0.34;
      for (const px of [-(SX - 3.7), -5.2, 5.2, SX - 3.7]) {
        b.box(0.46, GH1 - 0.78, 0.07, { ...I.base, x: px, y: 0.16, z: HD - 0.9 - 0.065 });
        b.box(0.54, 0.1, 0.1, { ...I.base, x: px, y: 0.16, z: HD - 0.9 - 0.08 });
        b.box(0.54, 0.07, 0.1, { ...I.base, x: px, y: GH1 - 0.69, z: HD - 0.9 - 0.08 });
        b.box(0.5, 0.025, 0.105, { ...I.base, x: px, y: GH1 - 0.74, z: HD - 0.9 - 0.08, mat: 'inGold' });
      }
      for (const s of [-1, 1]) I.clock(b, { x: s * (x0 - 1.5), y: 0, z: 0, ry: (-s * Math.PI) / 2 });
      // 正中一组：条案、一对花尊，两边椅子、烛台
      I.table(b, { x: 0, y: 0, z: HD - 1.5, w: 2.6, d: 0.8, marble: true });
      for (const k of [-1, 1]) {
        I.vase(b, { x: k * 1.9, y: 0, z: HD - 1.5, euro: true });
        I.chair(b, { x: k * 3.0, y: 0, z: HD - 1.5, ry: Math.PI });
        I.torchere(b, { x: k * 4.2, y: 0, z: HD - 1.4 });
      }
      // 大挂屏底下：两头各一把椅子、一只烛台
      for (const k of [-1, 1]) {
        I.chair(b, { x: SX + k * 1.6, y: 0, z: HD - 1.5, ry: Math.PI });
        I.torchere(b, { x: SX + k * 2.95, y: 0, z: HD - 1.4 });
      }
      // 另一头对称的位置：条案、一对花尊、两把椅子
      I.table(b, { x: -SX, y: 0, z: HD - 1.5, w: 2.6, d: 0.8, marble: true });
      for (const k of [-1, 1]) {
        I.vase(b, { x: -SX + k * 1.9, y: 0, z: HD - 1.5, euro: true });
        I.chair(b, { x: -SX + k * 3.0, y: 0, z: HD - 1.5, ry: Math.PI });
      }
      backX.forEach((x, k) => { if (k % 2 === 0 && k < 10) I.curio(b, { x: (x + backX[k + 1]) / 2, y: 0, z: -HD + 1.6, kind: (k / 2) % 4 }); });
      for (const x of [-16, -5.5, 5.5, 16]) I.chandelier(b, { x, y: F1 - 0.34, z: 0, s: 1.1, drop: 1.0 });
      for (const s of [-1, 1]) {
        I.table(b, { x: s * 9.5, y: 0, z: HD - 1.5, w: 2.6, d: 0.8, marble: true });
        for (const k of [-1, 1]) {
          I.vase(b, { x: s * 9.5 + k * 1.9, y: 0, z: HD - 1.5, euro: true });
          I.chair(b, { x: s * 9.5 + k * 3.0, y: 0, z: HD - 1.5, ry: Math.PI });
        }
      }
      // 二层正中三间：一直通到正门
      I.room(b, {
        x0: -CWH, x1: CWH, z0: Z0, z1: CZ - 0.5, y: F1, h: HH, slab: 0.1, paper: YEL, open: 'ew', tongjing: true, nook: 0.5,
        lights: [...lit('s', [0], DOOR, 0.03), ...lit('s', [-3.3, 3.3], W2, SILL2), ...lit('n', backX.filter((x) => Math.abs(x) < CWH && Math.abs(x) > 1), W2, SILL2)],
      });
      I.throne(b, { x: 0, y: F1, z: Z0 + 2.3, cushion: LOTUS });
      I.carpet(b, { x: 0, y: F1, z: 3.4, w: 3.6, d: 7.6 });
      I.chandelier(b, { x: 0, y: F1 + HH, z: 2.6, s: 1.9, drop: 1.3, rose: false });
      for (const s of [-1, 1]) {
        const xa = s > 0 ? CWH : -x0 + 0.5;
        const xb = s > 0 ? x0 - 0.5 : -CWH;
        const wingF = WIN.slice(2, 4).map((x) => s * x);
        I.room(b, {
          x0: xa, x1: xb, z0: Z0, z1: ZW, y: F1, h: HH, slab: 0.1, paper: YEL, open: s > 0 ? 'w' : 'e',
          lights: [...lit('n', backX.filter((x) => x * s > CWH), W2, SILL2), ...lit('s', wingF, W2, SILL2)],
        });
        I.panel(b, { x: s * (CWH - 0.5), y: F1, z: s > 0 ? ZW : CZ - 0.5, ry: (-s * Math.PI) / 2, len: CZ - 0.5 - ZW, h: HH, paper: YEL });
        for (const x of [9.5, 15.5]) I.chandelier(b, { x: s * x, y: F1 + HH, z: 0, s: 1.5, drop: 1.5 });
        I.carpet(b, { x: s * 12.5, y: F1, z: 0, w: 8.4, d: 5.6, tint: I.C(0.3, 0.36, 0.56) });
        // 后墙上，窗与窗之间：镜子和钟轮着排
        for (let k = 0; k < 5; k++) {
          const x = s * ((Math.abs(backX[k]) + Math.abs(backX[k + 1])) / 2);
          if (Math.abs(x) < CWH + 0.6) continue;
          if (k % 2) I.clock(b, { x, y: F1, z: Z0 + 0.3 });
          else I.mirror(b, { x, y: F1 + 1.0, z: Z0 + 0.07, w: 1.0, h: 3.2 });
        }
        I.table(b, { x: s * 12, y: F1, z: 0.4, w: 2.6, d: 1.2, marble: true });
        for (const k of [-1, 1]) I.chair(b, { x: s * 12 + k * 1.9, y: F1, z: 0.4, ry: (-k * Math.PI) / 2, tint: LOTUS });
        for (const k of [0, 1, 2]) I.curio(b, { x: s * [10.1, 15, 19.4][k], y: F1, z: ZW - 0.6, ry: Math.PI, kind: k + (s > 0 ? 0 : 1) });
        for (const z of [-4.6, 4.6]) I.vase(b, { x: s * (s > 0 ? 17.2 : 21.4), y: F1, z, euro: true });
        I.vase(b, { x: s * (CWH - 1.2), y: F1, z: CZ - 1.2, euro: true });
        I.torchere(b, { x: s * 3.2, y: F1, z: Z0 + 1.0 });
      }
      // 北翼的尽头：山墙不开窗，正中挂一面大镜子，底下一张条案（我配的）
      I.mirror(b, { x: -x0 + 0.57, y: F1 + 1.1, z: 0, ry: Math.PI / 2, w: 1.7, h: 3.4 });
      I.table(b, { x: -x0 + 1.1, y: F1, z: 0, ry: Math.PI / 2, w: 2.4, d: 0.8, marble: true });
      // 第二张宝座：南翼的尽头，朝北对着长厅
      I.throne(b, { x: x0 - 2.6, y: F1, z: 0, ry: -Math.PI / 2, cushion: LOTUS });
    }
    // =====================================================================  屋顶
    // 照铜版画《海晏堂西面》《海晏堂北面》：瓦顶的檐口直接坐在石檐口上，当中没有墙；两翼前沿没有栏杆；正中前面立一道石头女儿墙，瓦顶从它后面露出一截
    const roofY = TOP;
    const EAVE = roofY + 0.17; // 檐口高：檐底正好搁在石檐口上
    b.box(W - 0.6, 0.22, H.d - 0.6, { y: roofY - 0.2, mat: 'stone', group: 'hyt-roof', fate: 'rise' });
    const roof = (name, spec, at, rows) => {
      let R = null;
      const RR = () => (R ||= tiledRoof({ soffitIn: 1.3, ...spec }));
      const o = { ...at, group: 'hyt-roof', fate: 'rise' };
      for (const [k, mat, order] of rows) b.add(G(`hyt-${name}-${k}`, () => RR()[k]), { ...o, mat, order, ...(k === 'soffit' ? { tint: new THREE.Color(1.3, 1.3, 1.32) } : {}) });
    };
    const LAY = [['soffit', 'stone', 0], ['tiles', 'tileBlue', 0.1], ['hips', 'glazeYellow', 0.5]];
    const ridge = (name, w, d, at) => b.add(G(`hyt-${name}-ridge`, () => withColor(new THREE.BoxGeometry(w, 0.42, d).toNonIndexed())), { ...at, mat: 'glazeYellow', group: 'hyt-roof', fate: 'rise', order: 1 });
    // 两翼：前后两坡（蓝琉璃），瓦垄一直铺到两头，伸进端亭和正中的屋顶底下
    const [wx0, wx1] = [4.0, 20.5];
    for (const s of [-1, 1]) roof('wing', { w: wx1 - wx0, d: H.d + 0.92, topW: wx1 - wx0 - 0.4, rise: 2.5, curl: 0, flare: 0, tile: 0.44, rows: 5, seed: 21 }, { x: (s * (wx0 + wx1)) / 2, y: EAVE - 0.02 }, LAY.slice(0, 2));
    for (const s of [-1, 1]) ridge('wing', 15, 0.34, { x: s * 11.4, y: EAVE + 2.58 });
    // 端亭：四坡，檐口平直、屋角不起翘（【铜版画】三张画都是这样；以前照中式做了起翘，檐角底下露出一块翻上去的檐底），顶上收成一道宽脊，脊的两头各一组贝壳涡卷，四条垂脊的半腰各立一个石墩、墩上一件雕饰（画上看不清是什么，用石瓶代替）
    const endD = H.d + 2.6;
    const [ew, ed, er, erun] = [EW + 1.4, endD + 1.4, 3.3, 3.85]; // 檐口外包宽、深，屋面高，四面收进多少
    const gCrown = G('hyt-crown', () => {
      const curlUp = extrudeOutline([[0, 0], [0.62, 0], [0.86, 0.12], [1.0, 0.34], [0.96, 0.58], [0.8, 0.66], [0.66, 0.58], [0.66, 0.44], [0.78, 0.4], [0.8, 0.5], [0.86, 0.4], [0.78, 0.26], [0.58, 0.2], [0.3, 0.3], [0, 0.34]], 0.24, { bevel: 0.03 });
      return merge([xf(shellFan(0.5, 0.24, 7), { y: 0.36 }), xf(extrudeOutline([[-0.34, 0], [0.34, 0], [0.26, 0.4], [-0.26, 0.4]], 0.3, { bevel: 0.03 }), {}), curlUp, mirrorX(curlUp)]);
    });
    const gUrn = G('urn-l', () => urn(1.05, 0.34));
    const top = { mat: 'marble', group: 'hyt-top', fate: 'pop' };
    const post = G('hyt-roof-post', () => merge([xf(new THREE.BoxGeometry(0.5, 0.9, 0.5), { y: 0.05 }), xf(pierCap(0.5, 0.5, 0.16, 0.07), { y: 0.5 })]));
    for (const s of [-1, 1]) {
      const cx = s * (W / 2 - EW / 2);
      const cz = (EZ - HD) / 2;
      roof('end', { w: ed, d: ew, topW: ed - erun * 2, topD: ew - erun * 2, rise: er, curl: 0, flare: 0, tile: 0.44, rows: 6, seed: 23, beasts: false }, { x: cx, y: EAVE, z: cz, ry: Math.PI / 2 }, LAY);
      // 宽脊：中间鼓起一道圆脊筒，两边往下收，不是一块平板
      b.add(G('hyt-end-ridge', () => {
        const h = (ew - erun * 2 + 0.24) / 2;
        const roll = Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * Math.PI) * 0.24, 0.24 + Math.sin((i / 8) * Math.PI) * 0.2]);
        return withColor(extrudeOutline([[-h, -0.21], [h, -0.21], [h, 0.02], [h - 0.14, 0.1], [0.32, 0.2], ...roll, [-0.32, 0.2], [0.14 - h, 0.1], [-h, 0.02]], ed - erun * 2 + 0.24));
      }), { x: cx, y: EAVE + er + 0.13, z: cz, mat: 'glazeYellow', group: 'hyt-roof', fate: 'rise', order: 1 });
      for (const t of [-1, 1]) {
        b.add(gCrown, { ...top, x: cx, y: EAVE + er + 0.32, z: cz + t * (ed / 2 - erun - 0.1), ry: t > 0 ? 0 : Math.PI });
        for (const q of [-1, 1]) {
          const at = { x: cx + q * (ew / 2 - 1.1), z: cz + t * (ed / 2 - 1.1) };
          b.add(post, { ...top, ...at, y: EAVE + 0.62 });
          b.add(gUrn, { ...top, ...at, y: EAVE + 1.28, s: 0.72 });
        }
      }
    }
    // 正中：前后两坡，正脊顺着面阔，比两翼高，脊的两头各立一只小瓶
    const midZ = [-HD + 0.5, CZ - 0.5];
    const mw = CWH * 2 - 3.6;
    roof('mid', { w: CWH * 2 - 0.5, d: midZ[1] - midZ[0], topW: mw, rise: 4.2, curl: 0, flare: 0, tile: 0.46, rows: 7, seed: 25, beasts: false }, { y: EAVE, z: (midZ[0] + midZ[1]) / 2 }, LAY);
    ridge('mid', mw + 0.3, 0.36, { y: EAVE + 4.3, z: (midZ[0] + midZ[1]) / 2 });
    for (const s of [-1, 1]) {
      b.add(post, { ...top, x: (s * mw) / 2, y: EAVE + 4.2, z: (midZ[0] + midZ[1]) / 2, sy: 0.8 });
      b.add(gUrn, { ...top, x: (s * mw) / 2, y: EAVE + 4.72, z: (midZ[0] + midZ[1]) / 2, s: 0.6 });
    }
    // 正中的石头女儿墙：四个雕花的石墩、墩上各一只瓶；墩与墩之间一块花边匾、两旁两块小匾（画上画成深色，像盲窗），上头一道小弧额；
    // 当中是涡卷山花，嵌一只上小下大的大雕花匾。背面也有一道，当中没有大山花，三块匾、三道小弧额（《海晏堂北面》右边画着）
    for (const back of [false, true]) b.at({ y: roofY, z: back ? -HD : CZ, ry: back ? Math.PI : 0, ...top }, (c) => {
      const HA = 1.2;
      const wall = 0.44;
      c.box(CWH * 2 - 0.3, HA, wall, { z: -0.2 });
      if (back) c.box(CWH * 2 - 0.1, 0.62, 0.66, { z: 0.2, plain: true }); // 墙脚一道石台，把两翼伸进来的檐口挡住
      c.add(G('hyt-attic-cap', () => pierCap(CWH * 2 - 0.3, wall, 0.24, 0.13)), { y: HA, z: -0.2 });
      const gCart = G('hyt-attic-cart', () => carvedCartouche(0.72));
      for (const x of back ? [-5.15, -1.72, 1.72, 5.15] : [-5.15, -2.35, 2.35, 5.15]) {
        c.box(0.92, HA, 0.72, { x, z: -0.12 });
        c.add(G('hyt-attic-post', () => pierCap(0.92, 0.72, 0.26, 0.15)), { x, y: HA, z: -0.12 });
        c.add(gCart, { x, y: 0.2, z: 0.24, mat: 'marbleRelief' });
        c.add(gUrn, { x, y: HA + 0.26, z: -0.12 });
      }
      // 花边匾：外框是一圈石线脚，里头凹进去、颜色深
      const lobe = (w, h) => [[-w, -h * 0.7], [-w * 0.72, -h], [-w * 0.3, -h], [0, -h * 0.72], [w * 0.3, -h], [w * 0.72, -h], [w, -h * 0.7], [w, h * 0.5], [w * 0.74, h * 0.62], [w * 0.56, h], [-w * 0.56, h], [-w * 0.74, h * 0.62], [-w, h * 0.5]];
      const oct = (w, h) => [[-w, -h * 0.7], [-w * 0.55, -h], [w * 0.55, -h], [w, -h * 0.7], [w, h * 0.7], [w * 0.55, h], [-w * 0.55, h], [-w, h * 0.7]];
      const frame = (f, w, h, t) => merge([extrudeOutline(f(w + t, h + t), 0.12, { bevel: 0.02, holes: [f(w, h).reverse()] })]);
      const gBig = G('hyt-attic-frame', () => frame(lobe, 0.46, 0.4, 0.08));
      const gBigIn = G('hyt-attic-panel', () => extrudeOutline(lobe(0.47, 0.41), 0.04));
      const gSm = G('hyt-attic-frame-s', () => frame(oct, 0.12, 0.29, 0.06));
      const gSmIn = G('hyt-attic-panel-s', () => extrudeOutline(oct(0.13, 0.3), 0.04));
      const dark = new THREE.Color(0.34, 0.33, 0.32);
      const brow = G('hyt-attic-brow', () => {
        const arc = (r, k) => Array.from({ length: 13 }, (_, i) => [-Math.cos((i / 12) * Math.PI) * r, Math.sin((i / 12) * Math.PI) * k]);
        return merge([extrudeOutline([...arc(0.78, 0.44), ...arc(0.6, 0.28).reverse()], 0.5, { bevel: 0.03 }), extrudeOutline(arc(0.62, 0.3), 0.4), xf(shellFan(0.24, 0.12, 5), { y: 0.42, z: 0.05 })]);
      });
      for (const x of back ? [-3.43, 0, 3.43] : [-3.75, 3.75]) {
        c.add(gBig, { x, y: 0.62, z: 0.05 });
        c.add(gBigIn, { x, y: 0.62, z: 0.02, tint: dark });
        for (const q of [-1, 1]) {
          c.add(gSm, { x: x + q * 0.72, y: 0.62, z: 0.05 });
          c.add(gSmIn, { x: x + q * 0.72, y: 0.62, z: 0.02, tint: dark });
        }
        c.add(brow, { x, y: HA + 0.22, z: -0.2 });
      }
      if (back) return;
      // 涡卷山花
      const curve = (pts, n) => new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(n).map((v) => [v.x, v.y]);
      const half = [[1.9, 0], ...curve([[1.9, 1.3], [1.82, 1.56], [1.62, 1.68], [1.42, 1.62], [1.33, 1.46]], 9), ...curve([[1.3, 1.46], [1.16, 1.66], [1.02, 2.0], [0.84, 2.42], [0.62, 2.7], [0.36, 2.8]], 12)];
      const whole = (d) => [...half.map(([x, y]) => [x - d, y ? y - d : 0]), ...half.map(([x, y]) => [-(x - d), y ? y - d : 0]).reverse()];
      c.add(G('hyt-gable', () => merge([extrudeOutline(whole(0), 0.46, { bevel: 0.03 }), xf(extrudeOutline([...half, ...half.map(([x, y]) => [-x, y]).reverse(), ...whole(0.16).reverse()], 0.2, { bevel: 0.03 }), { z: 0.3 })])), { z: -0.14 });
      c.add(G('hyt-gable-cart', () => carvedCartouche(1.55)), { y: 0.35, z: 0.1, sy: 1.18, mat: 'marbleRelief' });
      c.add(gCrown, { y: 2.74, z: -0.1, s: 0.8 });
    });

    // =====================================================================  楼前：月台、弧形的大台阶、蚌壳、十二生肖、水池
    const front = { mat: 'marble', group: 'hyt-front' };
    const PZ0 = CZ; // 月台后缘（贴着正中的墙）
    const PZ1 = CZ + 7.0; // 月台正中那一块的前缘：蚌壳石壁
    const PZB = PZ1 - 3.0; // 月台两侧的前缘比正中靠后三米：两道大台阶从正中那一块的两边斜着下去
    const PHW = 8.6; // 月台半宽

    // ---- 楼前的平面：按遗址量的 ----
    // 依据是 2026-12 在 Google 航拍图（约 0.11 米/像素）上量的遗址现状，以大石蚌为原点、沿中轴向西为纵深：
    //   两排石台各长约 10.4 米，与楼的正面约成 47°，里端离中轴约 2.3 米、在石蚌前约 1 米；
    //   水池是个"菱形"：石蚌到西端的尖约 19.8 米，最宽处约 21.4 米（在石蚌前约 12.3 米），池心偏西有一个圆形基座（石蚌前约 13.4 米）。
    // 量的误差约 ±0.5 米、±4°；遗址的池沿和石台有没有被后人挪动过，没有考证。
    // 以前这里用的是 22° 和一个只有 6.6 米深的池子 —— 那是从铜版画和仿制品照片上估的，铜版画的纵深并不可靠。
    const SHELL_Z = PZ1 + 0.75; // 石蚌的正面
    const PSI = (47 * Math.PI) / 180; // 每一排与正面的夹角：外端靠前
    const ROW0 = [2.33, SHELL_Z + 1.05]; // 一排的起点（靠蚌壳的一端），在像的中线上
    const ROWLEN = 10.4;
    const ZEND = 0.75; // 第一尊离石台里端多远
    const ZGAP = 1.42; // 相邻两尊的间距：石座一座挨一座（画上如此）；六尊占去 8.6 米，外端余下 1.8 米是端头的雕饰
    const ZTAIL = ZEND + 5 * ZGAP + ZGAP / 2; // 最后一尊的石座到哪为止
    const BENCH_TOP = 1.41; // 石台的台面（高出水面约 1.1 米）
    const ZSEAT = 0.2; // 每尊像底下的小石座
    const BENCH_F = 0.78; // 石台的前沿在像的中线前面多少
    // 一排上离起点 u 米、朝水池方向 v 米处的点
    const rowAt = (s, u, v = 0) => ({
      x: s * (ROW0[0] + Math.cos(PSI) * u - Math.sin(PSI) * v),
      z: ROW0[1] + Math.sin(PSI) * u + Math.cos(PSI) * v,
      tx: s * Math.cos(PSI), tz: Math.sin(PSI), nx: -s * Math.sin(PSI), nz: Math.cos(PSI),
    });
    // 把一圈轮廓 [x, z] 拉成 h 高的一块（底面在 y = 0）
    const prism = (pts, h) => {
      const g = extrudeOutline(pts.map(([x, z]) => [x, -z]), h);
      g.rotateX(-Math.PI / 2);
      g.translate(0, h / 2, 0);
      return g;
    };

    // 月台：石壁围着的夯土高台（石壁今天还在，台面的石板没了，土也塌矮了，只比残墙冒出一点）
    const core = new THREE.Mesh(moundGeo(PZB - PZ0 - 1.2, PHW * 2 - 1.2, Math.min(3.2, F1 - 0.5), { slope: 3.4, seed: 3.1 }), materials.rammed);
    const cc = toWorld(0, (PZ0 + PZB) / 2);
    core.position.set(cc[0], 0, cc[1]);
    core.castShadow = core.receiveShadow = true;
    scene.add(core);
    b.at({ ...front, y: 0, z: PZB - 0.4 }, (bb) => bb.wall(PHW * 2, F1, 0.8, { course: 0.65, block: 1.5, mat: 'stone', ruin: { h: 2.6, vary: 1.0, debris: 0.3 } }));
    for (const s of [-1, 1]) {
      b.at({ ...front, x: s * (PHW - 0.4), z: (PZ0 + PZB) / 2 - 0.4, ry: Math.PI / 2 }, (bb) => bb.wall(PZB - PZ0 - 0.8, F1, 0.8, { course: 0.65, block: 1.5, mat: 'stone', ruin: { h: 1.9, vary: 1.0, debris: 0.3 } }));
    }
    for (let i = 0; i < 7; i++) {
      for (let j = 0; j < 2; j++) b.box((PHW * 2) / 7 - 0.02, 0.22, (PZB - PZ0) / 2 - 0.02, { ...front, x: -PHW + ((i + 0.5) * PHW * 2) / 7, y: F1 - 0.22, z: PZ0 + ((j + 0.5) * (PZB - PZ0)) / 2, mat: 'paving', fate: [0.05, 0.1] });
    }

    // 石蚌和它后面的石壁（形制的依据见 geo/haiyanshell.js：遗址照片和铜版画对得上）。
    // 今天：石壁只剩下半截（到石座那么高），石蚌坐在上面，两侧各立着两根方石墩；石蚌顶上的一道圆边、出水盆、墙顶的雕饰都没了
    const WF = PZ1 - 0.05; // 石壁的正面
    b.at({ ...front, z: WF }, (bb) => {
      const SY = 2.85; // 石蚌的底
      const gone = { h: 0, vary: 0, debris: 0.3 };
      bb.wall(5.4, SY, 0.9, { z: -0.45, course: 0.41, block: 1.15, mat: 'stone', fate: 'survive', lean: 0.002 });
      bb.wall(5.4, F1 - SY, 0.9, { y: SY, z: -0.45, course: 0.47, block: 1.15, mat: 'stone', ruin: gone });
      bb.add(G('hyt-shell-pedestal', () => shellPedestal(1)), { y: SY - 1, mat: 'stone', fate: 'survive', lean: 0.002 });
      bb.box(3.3, 1.6, 0.6, { y: SY, z: -0.25, mat: 'stone', fate: 'survive', lean: 0.002 });
      bb.add(G('hyt-shell', () => basinShell()), { y: SY, fate: 'survive', lean: 0.002 });
      bb.add(G('hyt-shell-leaf', shellPalmette), { y: SY + 0.51, z: 0.92, fate: 'survive', lean: 0.002 });
      bb.add(G('hyt-shell-top', () => basinShell(true)), { y: SY, fate: 'rise' });
      // 石壁两侧的方墩：里边一根正着，外边一根顺着台阶的挡墙转过去
      for (const s of [-1, 1]) {
        for (const [x, zz, ry] of [[2.42, 0.1, 0], [2.98, 0.42, -s * PSI]]) {
          const o = { x: s * x, z: zz, ry, mat: 'stone' };
          bb.box(0.66, SY, 0.66, { ...o, fate: 'survive', lean: 0.002 });
          bb.box(0.58, 1.75, 0.58, { ...o, y: SY, fate: 'survive', lean: 0.006 });
          bb.box(0.58, F1 - SY - 1.75, 0.58, { ...o, y: SY + 1.75, fate: [0, 0.3] });
        }
      }
      // 墙顶的线脚和雕饰，石蚌上方的出水盆（只有盛时）
      bb.add(G('hyt-shell-cap', () => pierCap(5.4, 1.1, 0.42, 0.16)), { y: F1, z: -0.4, fate: [0, 0.3] });
      bb.add(G('hyt-shell-crest', shellCrest), { y: F1 + 0.42, z: -0.35, group: 'hyt-top', fate: 'pop' });
      bb.add(G('hyt-shell-dish', spoutDish), { y: 4.72, group: 'hyt-top', fate: 'pop' });
      bb.add(gUrn, { y: F1 + 1.6, z: -0.35, s: 0.9, group: 'hyt-top', fate: 'pop' });
      // 脚下的叠石：一面雕出来的石坡，今天还在；坡脚散着几块真石头
      const tint = new THREE.Color(0.8, 0.8, 0.775); // 和石壁是一种石头，缝里积灰，看着深一点
      bb.add(G('hyt-shell-rocks', () => shellRocks(2.4, 3.3)), { z: 0.35, mat: 'stone', tint, fate: 'survive', lean: 1e-6 });
      const gRock = G('hound-rock', () => {
        throw new Error('几何体 hound-rock 应当已由东院的水法建好');
      });
      const rnd = (i) => {
        const v = Math.sin(i * 127.1 + 31.7) * 43758.5453;
        return v - Math.floor(v);
      };
      for (let i = 0; i < 13; i++) {
        const sz = 0.17 + rnd(i) * 0.13;
        bb.add(gRock, { x: -2.76 + i * 0.46 + (rnd(i + 5) - 0.5) * 0.2, y: -0.04, z: 3.7 + (rnd(i + 9) - 0.5) * 0.3 - Math.abs(i - 5.5) * 0.06, ry: rnd(i + 30) * 6.28, sx: sz, sy: sz * (1.7 + 1.1 * rnd(i + 50)), sz: sz * 0.9, mat: 'stone', tint, fate: 'survive' });
      }
    });
    jets.shell = [0, 4.98, WF + 0.74]; // 出水盆的盆口：水泻进石蚌、漫过前唇
    jets.shellTo = [0, 1.75, WF + 1.75]; // 落在叠石上，再顺着石头淌进池里

    // 两翼：两道大台阶从月台正中那一块的两边下来，"八"字张开，紧贴在两排生肖的身后（铜版画上石台背后就是台阶的挡墙），
    // 台阶靠水池一侧的挡墙顶上是一级级跌落的流水石槽。文献说台阶是弧形的，这里让挡墙带一点很缓的弧（半径 32 米，
    // 贴着石台的那一段中间只比直线鼓出去 0.4 米）；十二生肖的石台是直的 —— 遗址上那两道石台是直线。
    // 以前的做法是半径不到 15 米的一道大弧、石台只有 22° —— 石台转到 47° 以后，那样的弧就贴不住它了。
    const WBACK = 1.1; // 挡墙的轴线在像的中线后面多少（石台的后沿贴着墙）
    const RA = 32; // 挡墙的圆弧半径
    const HALFA = Math.asin(ROWLEN / 2 / RA); // 石台那一段弧对的半个圆心角
    const L0 = 1.0; // 石台里端以内还有多长（埋在蚌壳石壁里）
    const L1 = 2.0; // 石台外端以外还有多长（台阶落地的地方）
    const ALPHA0 = PSI - HALFA - L0 / RA; // 起点处的切线与正面的夹角
    const dLen = L0 + 2 * HALFA * RA + L1; // 弧长
    const W0 = rowAt(1, 0, -WBACK);
    const CEN = [W0.x - RA * Math.sin(PSI - HALFA), W0.z + RA * Math.cos(PSI - HALFA)]; // 圆心（在水池一侧）
    // 弧上离起点 t 米（沿挡墙的轴线量）、偏向水池一侧 d 米处的点，和那里的切线（s = ±1：南翼 / 北翼）
    const arcAt = (s, t, d = 0) => {
      const a = ALPHA0 + t / RA;
      return { x: s * (CEN[0] + (RA - d) * Math.sin(a)), z: CEN[1] - (RA - d) * Math.cos(a), tx: s * Math.cos(a), tz: Math.sin(a), nx: -s * Math.sin(a), nz: Math.cos(a) };
    };
    // 立一个局部坐标系：原点 (x, z)，x 轴沿 (tx, tz)，+z 朝水池
    const frameAt = (s, p, fn) => {
      const yaw = yawOf(p.tx, p.tz);
      b.at({ ...front, x: p.x, z: p.z, ry: s > 0 ? yaw : yaw + Math.PI }, fn);
    };
    const wingAt = (s, t, fn) => frameAt(s, arcAt(s, t), fn);
    const NSEG = 10; // 挡墙分十级（实物上是十来级带涡卷石的墩子）
    const segLen = dLen / NSEG;
    const SW = 4.6; // 台阶的宽
    const T0 = L0; // 台阶从石台的里端才开始往下走：之前的一段是月台正中那一块两边的平台
    // 月台正中那一块，连同两边台阶起步处的平台：一整块实心的石台，台面铺石板
    {
      const o1 = arcAt(1, T0, -(0.35 + SW)); // 第一级台阶的外端
      const i1 = arcAt(1, T0, -0.35); // 第一级台阶的里端（挡墙的外皮）
      const i0 = arcAt(1, -0.3, -0.35);
      const half = [[o1.x + 0.3, PZB], [o1.x, o1.z], [i1.x, i1.z], [i0.x, i0.z], [2.3, PZ1 - 0.2]];
      const land = [...half.map(([x, z]) => [-x, z]), ...half.slice().reverse()];
      b.add(G('hyt-landing', () => prism(land, F1 - 0.25)), { ...front, mat: 'stone', plain: true, fate: [0, 0.25] });
      b.add(G('hyt-landing-top', () => prism(land, 0.25)), { ...front, y: F1 - 0.25, mat: 'paving', fate: [0, 0.1] });
      // 月台两侧前缘剩下的一小段栏杆（台阶外侧的栏板以外）
      for (const s of [-1, 1]) balustrade(b, [[s * (o1.x + 0.9), PZB - 0.35], [s * (PHW - 0.3), PZB - 0.35]], { y: F1, bay: 1.6, group: 'hyt-top', fate: [0, 0.03] });
    }
    const stairY = (t) => F1 * Math.min(1, Math.max(0, 1 - (t - T0) / (dLen - T0)));
    const wallH = (k) => stairY(k * segLen) + 0.75; // 挡墙随台阶逐级降低
    const capTop = (k) => wallH(k) + 0.22;
    const gBodies = ZODIAC_SEAT.map(([seat, flip]) => G(`zodiac-seat-${seat}${flip ? '-m' : ''}`, () => zodiacBody(seat, flip)));
    const gHeads = ZODIAC.map((z, i) => G(`zodiac-head-${i}`, () => zodiacHead(i)));

    // 每一级跌落处的涡卷石：逗号形 —— 下端卷成一个圆头落在下一级的墙顶上，尾巴往上游甩上去、搭着上一级的边。
    // 两面都刻：沿边一道起线，卷涡两圈多、越卷越细，涡心一粒花心，尾巴上三片翻卷的叶尖。
    // （铜版画上每一级都有这样一只涡卷；卷涡上具体刻的什么看不清，起线和叶尖是按西洋楼别处的石雕补的）
    const voluteGeo = () => {
      const C = [0.42, 0.3];
      const R = 0.3;
      const pts = [];
      for (let i = 0; i <= 30; i++) {
        const a = ((100 - (i / 30) * 290) * Math.PI) / 180; // 从左上顺时针绕到左侧
        pts.push([C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R]);
      }
      pts.push([0.07, 0.45], [0.02, 0.58], [-0.02, 0.7], [0.12, 0.69], [0.26, 0.655]); // 尾巴：内缘上去，到尖，外缘回来
      const parts = [extrudeOutline(pts, 0.18, { bevel: 0.02 })];
      for (const side of [-1, 1]) {
        const zf = side * 0.088;
        // 沿边的起线
        const rim = pts.map(([x, y]) => new THREE.Vector3(C[0] + (x - C[0]) * 0.9, C[1] + 0.02 + (y - C[1] - 0.02) * 0.9, zf));
        parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 36, 0.012, 3, true));
        // 卷涡
        const sp = [];
        for (let i = 0; i <= 40; i++) {
          const u = i / 40;
          const a = Math.PI * 0.6 - u * Math.PI * 4.5;
          const r = 0.21 * (1 - u * 0.86);
          sp.push(new THREE.Vector3(C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r, zf));
        }
        parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 52, 0.018, 3, false));
        // 涡心
        parts.push(xf(new THREE.SphereGeometry(0.04, 7, 5), { x: C[0], y: C[1], z: zf, sz: 0.7 }));
        // 尾巴上的叶尖
        for (const [x, y, rz, k] of [[0.1, 0.5, 0.5, 1], [0.07, 0.6, 0.25, 0.85], [0.06, 0.675, 0.05, 0.6]]) {
          const leaf = new THREE.SphereGeometry(0.06, 5, 4);
          leaf.scale(0.55 * k, 1.25 * k, 0.3);
          leaf.rotateZ(rz);
          leaf.translate(x, y, zf);
          parts.push(leaf);
        }
      }
      return merge(parts);
    };
    const gVolute = { 1: G('hyt-wall-volute', voluteGeo), [-1]: G('hyt-wall-volute-m', () => mirrorX(voluteGeo())) };
    // 水槽里的小石瓶：铜版画上挡墙每一级都立着小瓶；西文的记载说栏板上有五十股小喷泉，水一级一级跌下来。
    // 把两条合起来读 —— 水是从这些小瓶里冒出来的 —— 是我的推断。
    // 西文的记载还说：水沿栏板一级一级跌下去，最后落进底下的三只石盆。所以台阶两侧的栏板都该有水，不只靠水池的一侧：
    // 每翼二十五只小瓶，里侧（靠水池的挡墙）十三只、外侧栏板十二只；外侧栏板脚下各一只石盆，第三只是池心的大水盆
    // （"三只"怎么分配没有记载，这是我的读法；外侧石盆的样子也是我定的）。
    const VASE = 0.4;
    const gVase = G('hyt-spout-vase', () => urn(VASE, 0.125));
    const spoutIn = (k) => (k < 3 ? [-0.25, 0.25] : [0]); // 沿墙的位置（占这一级长度的几分之几）
    const spoutOut = (k) => (k < 2 ? [-0.25, 0.25] : [0]);
    const ZO = 0.35 + SW + 0.25; // 外侧栏板的轴线离挡墙的轴线多远
    const segO = (segLen * (RA + ZO)) / RA; // 外侧栏板每一级的长
    const FOOT_B = 0.3; // 石盆底下方石座的高
    const FOOT_Y = FOOT_B + 0.94; // 外侧石盆里的水面
    // 石盆：方石座上一只高脚盆 —— 圈足、束腰上一道鼓节、盆腹一圈凸起的莲瓣、盆口一道串珠。
    // 样式跟着池心的大水盆走（同一套石作），尺寸小一号；它本身的样子没有图可依，是我定的
    const gFoot = G('hyt-foot-basin', () => {
      const parts = [lathe([[0, 0], [0.56, 0], [0.56, 0.1], [0.5, 0.14], [0.4, 0.2], [0.3, 0.3], [0.28, 0.38], [0.36, 0.44], [0.3, 0.5], [0.5, 0.56], [0.95, 0.7], [1.2, 0.86], [1.24, 0.94], [1.27, 0.97], [1.27, 1.02], [1.15, 1.02], [1.1, 0.92], [0, 0.86]], 32)];
      for (let i = 0; i < 20; i++) {
        const leaf = new THREE.SphereGeometry(1, 7, 6);
        leaf.scale(0.105, 0.34, 0.085);
        leaf.rotateZ(-1.12); // 顺着盆腹的斜面
        leaf.translate(0.84, 0.69, 0);
        leaf.rotateY((i / 20) * Math.PI * 2);
        parts.push(leaf);
      }
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        parts.push(xf(new THREE.SphereGeometry(0.032, 6, 4), { x: Math.cos(a) * 1.275, y: 0.995, z: Math.sin(a) * 1.275 }));
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        parts.push(xf(new THREE.SphereGeometry(0.06, 6, 5), { x: Math.cos(a) * 0.37, y: 0.44, z: Math.sin(a) * 0.37, sy: 0.8 }));
      }
      return merge(parts);
    });
    const gFootPanel = G('hyt-foot-panel', () => carvedFrieze(1.2, 0.2));
    const gFootWater = G('hyt-foot-water', () => flatShape(Array.from({ length: 20 }, (_, i) => [Math.cos((i / 20) * Math.PI * 2) * 1.1, Math.sin((i / 20) * Math.PI * 2) * 1.1]), 0));

    for (const s of [-1, 1]) {
      for (let k = 0; k < NSEG; k++) {
        const hgt = wallH(k);
        wingAt(s, (k + 0.5) * segLen, (bb) => {
          // 挡墙：条石砌的。今天只剩一道高高低低的墙根，越往外越矮（整块的石板会在遗址上立成一面六米高的孤墙）
          bb.wall(segLen + 0.06, hgt, 0.7, { course: 0.66, block: 1.4, mat: 'stone', ruin: { h: 1.9 - k * 0.13, vary: 0.7, debris: 0.3 } });
          bb.box(segLen + 0.12, 0.22, 0.9, { y: hgt, fate: [0, 0.3] });
          // 墙顶是一道水槽（青石槽底，两边是槽帮）：水沿着它一级一级跌下去
          bb.box(segLen - 0.02, 0.035, 0.54, { y: hgt + 0.22, mat: 'paving', tint: new THREE.Color(0.3, 0.4, 0.42), plain: true, group: 'hyt-top', fate: 'pop', noShadow: true });
          for (const e of [-1, 1]) bb.box(segLen + 0.06, 0.1, 0.13, { y: hgt + 0.22, z: e * 0.335, plain: true, group: 'hyt-top', fate: 'pop' });
          for (const dx of spoutIn(k)) bb.add(gVase, { x: dx * segLen, y: hgt + 0.25, group: 'hyt-top', fate: 'pop' });
          // 台阶外侧的栏板：实心的，随台阶分段降低。高的栏板今天不会孤零零立着。顶上也是一道水槽（比里侧的窄）
          const hp = stairY(k * segLen) + 0.8;
          bb.box(segO + 0.08, hp, 0.5, { z: -ZO, mat: 'stone', fate: stairY(k * segLen) < 1.3 ? [0.35, 0.3] : [0, 0.35] });
          bb.box(segO + 0.12, 0.17, 0.7, { y: hp, z: -ZO, fate: [0, 0.3] });
          bb.box(segO - 0.02, 0.035, 0.4, { y: hp + 0.17, z: -ZO, mat: 'paving', tint: new THREE.Color(0.3, 0.4, 0.42), plain: true, group: 'hyt-top', fate: 'pop', noShadow: true });
          for (const e of [-1, 1]) bb.box(segO + 0.06, 0.1, 0.11, { y: hp + 0.17, z: -ZO + e * 0.255, plain: true, group: 'hyt-top', fate: 'pop' });
          for (const dx of spoutOut(k)) bb.add(gVase, { x: dx * segO, y: hp + 0.2, z: -ZO, group: 'hyt-top', fate: 'pop' });
        });
        // 这一级比下一级高出一截的地方：一对涡卷石夹着跌水，落在下一级的墙顶上
        if (k < NSEG - 1 && capTop(k) - capTop(k + 1) > 0.3) {
          wingAt(s, (k + 1) * segLen, (bb) => {
            for (const e of [-1, 1]) {
              bb.add(gVolute[s], { x: s * 0.03, y: capTop(k + 1), z: e * 0.335, group: 'hyt-top', fate: [0, 0.3] });
              bb.add(gVolute[s], { x: s * 0.03, y: capTop(k + 1), z: -ZO + e * 0.255, s: 0.85, group: 'hyt-top', fate: [0, 0.3] });
            }
          });
        }
      }
      // 外侧栏板脚下的石盆：栏板上的水最后落进它里面
      wingAt(s, dLen + 1.05, (bb) => {
        const top = { group: 'hyt-top', fate: 'pop' };
        bb.box(1.5, FOOT_B - 0.06, 1.5, { ...top, z: -ZO, mat: 'marble' });
        bb.box(1.6, 0.06, 1.6, { ...top, y: FOOT_B - 0.06, z: -ZO, mat: 'marble' });
        for (let q = 0; q < 4; q++) {
          const a = (q * Math.PI) / 2;
          bb.add(gFootPanel, { ...top, x: -0.6 * Math.cos(a) + 0.754 * Math.sin(a), y: 0.02, z: -ZO + 0.6 * Math.sin(a) + 0.754 * Math.cos(a), ry: a, mat: 'marbleRelief' });
        }
        bb.add(gFoot, { ...top, y: FOOT_B, z: -ZO, mat: 'marbleFine' });
        bb.add(gFootWater, { y: FOOT_Y, z: -ZO, mat: 'tankWater', group: 'hyt-top', fate: 'pop', noShadow: true });
      });
      // 大台阶：在挡墙的外侧，从月台的侧边起步，沿着弧线降到地面
      const nStep = 30;
      const stepLen = (dLen - T0) / nStep;
      wingAt(s, T0 - 0.55, (bb) => bb.box(2.3, 0.3, SW, { y: F1 - 0.28, z: -(0.35 + SW / 2), mat: 'paving', fate: [0, 0.3] })); // 起步处的一块平台石，把月台和第一级接上
      for (let k = 0; k < nStep; k++) {
        const y = F1 - ((k + 1) * F1) / nStep;
        wingAt(s, T0 + (k + 0.5) * stepLen, (bb) => bb.box((stepLen * (RA + 0.35 + SW)) / RA + 0.04, F1 / nStep + 0.02, SW, { y: Math.max(0, y), z: -(0.35 + SW / 2), mat: 'paving', fate: y < 0.4 ? [0.4, 0.3] : [0, 0.35] }));
      }
      // 台阶底下的实心部分分五段垫起来（否则台阶是悬空的）
      for (let k = 0; k < 5; k++) {
        const hgt = F1 - ((k + 1) * F1) / 5 - 0.1;
        const span = (dLen - T0) / 5;
        if (hgt > 0.2) wingAt(s, T0 + (k + 0.5) * span, (bb) => bb.box((span * (RA + 0.35 + SW / 2)) / RA + 0.1, hgt, SW - 0.1, { plain: true, z: -(0.35 + SW / 2), mat: 'stone', fate: hgt < 2.2 ? [0.4, 0.2] : [0, 0.25] }));
      }
      wingAt(s, dLen + 0.6, (bb) => {
        bb.add(gUrn, { y: 1.4, group: 'hyt-top', fate: 'pop' });
        bb.box(1.1, 1.4, 1.1, { mat: 'stone', fate: [0.4, 0.3] });
      });
    }

    // ---------- 十二生肖：蚌壳两侧各一排，直线，"八"字 ----------
    // 依铜版画《海晏堂西面》：每排六尊，或盘腿、或支起一膝，坐在各自的小石座上（两层叠涩的矮方座），石座一座挨一座排在一道长石台上，
    // 石台与坐像差不多高，正面一尊一块方板、板心一个团窠；身子朝着水池、略向池心侧转，头扭向池前沿正中的水盆。
    // 排的走向和长度是在遗址的航拍图上量的（见上面"楼前的平面"）；石台的高矮、石座的样子是按画上与坐像的比例估的。
    // 画上石座一座挨一座；可遗址上的石台有十米多长，按真人大小的坐像（"与真人相仿"）排不满。
    // 这里照画：六尊紧挨着从里端排起，占 8.6 米；外端余下的 1.8 米做成端头的雕饰（画上外端正是一大团卷草、卧着一条鱼龙）。
    // "余下的一段就是那团雕饰"是我的推断 —— 航拍图上数不出石座，没法核对。
    // 水池：两侧就是石台的正面（画上池水直接贴着石台）；石台外端以外，池岸再往外、往前走三四米到最宽处，
    // 然后一道往外鼓的弧线收到正西的尖上 —— 文字里说的"菱形"。前半截的弧线是照遗址上现在的池岸描的。
    const POOL_W = 10.7; // 最宽处的半宽
    const POOL_WZ = SHELL_Z + 12.3; // 最宽处在哪
    const POOL_TIP = SHELL_Z + 19.8; // 西端的尖
    const kerbZ = (x) => POOL_TIP - (POOL_TIP - POOL_WZ) * (Math.abs(x) / POOL_W) ** 1.7;
    const frontAt = (t) => [t * POOL_W, kerbZ(t * POOL_W)]; // t = -1 … 1：从北头到南头
    // 池心偏西的高脚大水盆（文字里的"圆形喷水塔"）：十二生肖喷的水都落进它里面（画上午时的马正喷着，水线一直落到盆里）。
    // 位置是遗址池子里现存的那个圆形基座；盆口约 3 米、高出水面约 1.7 米，是按画上它与蚌壳、石台的比例估的；
    // 石质还是铜质没有记载，这里按石做。
    const BASIN = [0, SHELL_Z + 13.4];
    const BASIN_Y = 2.05; // 盆口的高
    // 石台：前沿是直的，后沿贴着挡墙
    const benchOutline = (() => {
      const pts = [rowAt(1, 0, BENCH_F), rowAt(1, ROWLEN, BENCH_F)].map((q) => [q.x, q.z]);
      // 挡墙上与某一点（沿排的方向）对齐的那一处
      const along = (p) => {
        let tb = 0;
        for (let t = -0.5, best = 1e9; t < dLen; t += 0.02) {
          const q = arcAt(1, t, 0.3);
          const e = Math.abs((q.x - p[0]) * Math.cos(PSI) + (q.z - p[1]) * Math.sin(PSI));
          if (e < best) {
            best = e;
            tb = t;
          }
        }
        return tb;
      };
      const tOut = along(pts[1]);
      const tIn = along(pts[0]);
      for (let i = 0; i <= 12; i++) {
        const q = arcAt(1, tOut + (tIn - tOut) * (i / 12), 0.3);
        pts.push([q.x, q.z]);
      }
      return pts;
    })();
    // 手里拿的东西（石雕，和人身是一体的），哪几尊拿着见 geo/statues.js 的 ZODIAC_PROP。
    // 扇、短棍、长杖配两手抱在胸前的坐姿：手在 (0, 0.5, 0.32)，东西歪向 +x 一侧；横棍配两手搭在膝上的坐姿：手在 (0.2, 0.55, 0.37)
    const rod = (from, to, r, knob) => {
      const a = new THREE.Vector3(...from);
      const d = new THREE.Vector3(...to).sub(a);
      const g = new THREE.CylinderGeometry(r, r, d.length(), 7);
      g.translate(0, d.length() / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
      g.translate(a.x, a.y, a.z);
      const parts = [g];
      if (knob) for (const p of [from, to]) parts.push(xf(new THREE.SphereGeometry(knob, 7, 5), { x: p[0], y: p[1], z: p[2] }));
      return merge(parts);
    };
    const propGeo = {
      fan: () => {
        // 折扇：打开一百一十度，扇面一折一折的（相邻的扇骨一前一后），握在胸前
        const N = 18;
        const R = 0.23;
        const pos = [];
        const rim = (i, back) => {
          const a = ((35 + (i / N) * 110) * Math.PI) / 180;
          return [Math.cos(a) * R, Math.sin(a) * R, (i % 2 ? 0.014 : 0) - (back ? 0.012 : 0)];
        };
        for (let i = 0; i < N; i++) {
          pos.push(0, 0, 0.004, ...rim(i, false), ...rim(i + 1, false)); // 正面
          pos.push(0, 0, -0.008, ...rim(i + 1, true), ...rim(i, true)); // 背面
          pos.push(...rim(i, true), ...rim(i + 1, true), ...rim(i + 1, false), ...rim(i, true), ...rim(i + 1, false), ...rim(i, false)); // 外沿
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.computeVertexNormals();
        g.rotateZ(-0.6); // 扇面歪向一侧
        g.rotateX(-0.32); // 上沿略微后仰，贴着胸口
        g.translate(-0.02, 0.5, 0.372);
        return g;
      },
      stick: () => rod([-0.07, 0.4, 0.37], [0.2, 0.86, 0.25], 0.014, 0.024),
      baton: () => rod([0.33, 0.53, 0.45], [-0.32, 0.62, 0.17], 0.015, 0.025),
      staff: () => rod([-0.13, 0.22, 0.42], [0.36, 1.5, 0.15], 0.017, 0.028),
    };
    const TURN = 0.4; // 身子只跟着头转过去这么多
    const gProp = (name, flip) => G(`zodiac-prop-${name}${flip ? '-m' : ''}`, () => (flip ? mirrorX(propGeo[name]()) : propGeo[name]()));
    const gPanel = G('hyt-bench-panel', () => carvedCartouche(0.62));
    const gPanelW = G('hyt-bench-panel-w', () => carvedCartouche(0.9)); // 石台正面的板：比墩子上的大，摆的时候再横向拉长一些
    // 鱼龙：几何体在 geo/dragonfish.js（头在 +x 一端）
    const gFish = { 1: G('hyt-fish', dragonFish), [-1]: G('hyt-fish-m', () => mirrorX(dragonFish())) };
    for (const s of [-1, 1]) {
      const outline = benchOutline.map(([x, z]) => [s * x, z]);
      b.add(G(`hyt-bench-${s}`, () => prism(outline, 1.25)), { ...front, mat: 'stone', fate: 'survive', lean: 0.004 });
      b.add(G(`hyt-bench-cap-${s}`, () => prism(outline, 0.16)), { ...front, y: 1.25, fate: [0, 0.3] });
      // 石台外端的墩子：比石台矮一截、往前凸出来，池沿的两头就收在它身上。
      // 画上这里是一大团卷草托着花，还卧着一条鱼龙；这里只做了墩子、正面一块团窠板、顶上一只涡卷
      frameAt(s, rowAt(s, ROWLEN + 0.55, BENCH_F + 0.3), (bb) => {
        bb.box(1.1, 1.0, 1.1, { mat: 'stone', fate: [0.4, 0.3] });
        bb.box(1.22, 0.12, 1.22, { y: 1.0, fate: [0, 0.3] });
        bb.add(gPanel, { y: 0.16, z: 0.552, mat: 'marbleRelief', fate: [0, 0.3] });
        bb.add(gVolute[s], { x: -s * 0.25, y: 1.12, z: 0.1, s: 0.9, group: 'hyt-top', fate: [0, 0.3] });
      });
      // 石台外端台面上的雕饰：一块满刻卷草的矮石座，上面卧一条鱼龙 —— 头朝外、垂向池沿，尾巴翻卷上去。
      // 画上这里有这么一团东西，可细部看不清；鱼龙的姿态是照西洋楼别处的鱼形石雕和巴洛克喷泉上常见的"海豚"做的，是我的推断
      {
        const eLen = ROWLEN - ZTAIL - 0.08;
        frameAt(s, rowAt(s, (ROWLEN + ZTAIL) / 2, 0.08), (bb) => {
          const top = { group: 'hyt-top', fate: 'pop' };
          bb.box(eLen, 0.34, 1.2, { ...top, y: BENCH_TOP, mat: 'marble' });
          bb.box(eLen + 0.08, 0.07, 1.28, { ...top, y: BENCH_TOP + 0.34, mat: 'marble' });
          bb.add(G(`hyt-bench-end-frieze`, () => carvedFrieze(eLen - 0.16, 0.26)), { ...top, x: -(eLen - 0.16) / 2, y: BENCH_TOP + 0.04, z: 0.604, mat: 'marbleRelief' });
          bb.add(gFish[s], { ...top, y: BENCH_TOP + 0.41, z: 0.02, mat: 'marbleFine' });
        });
        // 这一段石台的正面：一块横长的团窠板，和六尊像底下的接上
        frameAt(s, rowAt(s, (ROWLEN + ZTAIL) / 2, BENCH_F + 0.004), (bb) => bb.add(gPanelW, { y: 0.21, sx: 1.6, mat: 'marbleRelief', fate: [0, 0.3] }));
      }
      const PANEL = new THREE.Color(0.8, 0.79, 0.755); // 贴着水面风吹雨淋，比墙上的雕花旧
      for (let k = 0; k < 6; k++) {
        const idx = s > 0 ? k * 2 : k * 2 + 1; // 南岸（本地 +x）：子寅辰午申戌；北岸：丑卯巳未酉亥 —— 从靠近蚌壳的一端排起（与画上一致）
        const u = ZEND + k * ZGAP;
        const m0 = rowAt(s, u);
        // 石台正面：每尊像底下一块横长的板，板与板之间一道隔条
        frameAt(s, rowAt(s, u, BENCH_F + 0.004), (bb) => {
          // 今天：石台正面的板大多还在（2021 年的照片上看得见），外端的缺得多
          const now = { fate: k < 4 ? 'survive' : [0.4, 0.3], lean: 0.002 };
          bb.add(gPanelW, { y: 0.21, sx: 1.22, mat: 'marbleRelief', tint: PANEL, ...now });
          bb.box(0.12, 0.98, 0.06, { x: ZGAP / 2, y: 0.24, z: 0.02, ...now });
          if (k === 0) bb.box(0.12, 0.98, 0.06, { x: -ZGAP / 2, y: 0.24, z: 0.02, ...now });
        });
        // 今天台面上剩下的压面石：一块一块的，有的错开、有的缺了
        if (k !== 2 + (s > 0 ? 1 : 0)) frameAt(s, rowAt(s, u, BENCH_F - 0.62 + ((k * 7) % 3) * 0.05), (bb) => {
          bb.box(ZGAP * (0.72 + ((k * 5) % 4) * 0.07), 0.17, 1.3, { y: 1.25, ry: (((k * 11) % 5) - 2) * 0.02, mat: 'stone', fate: 'rubble', lean: 0.012 });
        });
        // 朝水盆的方向（相对于"正对水池"转过多少）
        const ex = s > 0 ? [m0.tx, m0.tz] : [-m0.tx, -m0.tz]; // 这一尊的局部 +x（局部 +z 是朝水池的法线）
        const dB = [BASIN[0] - m0.x, BASIN[1] - m0.z];
        const phi = Math.atan2(dB[0] * ex[0] + dB[1] * ex[1], dB[0] * m0.nx + dB[1] * m0.nz);
        const yBody = BENCH_TOP + ZSEAT;
        const [seat] = ZODIAC_SEAT[idx];
        const fwd = SEAT_FORWARD[seat];
        frameAt(s, m0, (bb) => {
          const top = { mat: 'marble', group: 'hyt-top', fate: 'pop' };
          bb.box(ZGAP - 0.02, 0.07, 1.24, { ...top, y: BENCH_TOP, z: 0.08 });
          bb.box(ZGAP - 0.18, 0.07, 1.08, { ...top, y: BENCH_TOP + 0.07, z: 0.08 });
          bb.box(ZGAP - 0.06, 0.06, 1.2, { ...top, y: BENCH_TOP + 0.14, z: 0.08 });
          // 人身（石）：朝水池，略向水盆侧转；兽首（铜）：整个扭向水盆
          bb.add(gBodies[idx], { y: yBody, z: fwd, ry: phi * TURN, mat: 'marbleFine', group: 'hyt-top', fate: 'pop' });
          // 龙（4）和蛇（5）身上是鳞不是毛：用不带毛发细纹的红铜
          bb.add(gHeads[idx], { y: yBody, z: fwd, ry: phi, mat: idx === 4 || idx === 5 ? 'bronzeRed' : 'bronzeFur', group: 'hyt-bronze', fate: 'pop' });
          const prop = ZODIAC_PROP[idx];
          if (prop) bb.add(gProp(...prop), { y: yBody, z: fwd, ry: phi * TURN, mat: 'marbleFine', group: 'hyt-top', fate: 'pop' });
        });
        // 水从口中射向水盆：十二道的落点在盆里错开一圈
        const [mf, mh] = ZODIAC_MOUTH[idx];
        const fx = Math.sin(phi) * mf;
        const fz = fwd + Math.cos(phi) * mf;
        const ta = (idx / 12) * Math.PI * 2;
        jets.zodiac.push({
          slot: idx,
          at: [m0.x + ex[0] * fx + m0.nx * fz, yBody + mh, m0.z + ex[1] * fx + m0.nz * fz],
          to: [BASIN[0] + Math.cos(ta) * 0.5, BASIN_Y - 0.08, BASIN[1] + Math.sin(ta) * 0.5],
        });
      }
    }

    // "扶梯式的流水石槽"：台阶的挡墙顶就是水槽，水分级下泻，成一道折叠的瀑布（文献所记；按原样重建的实物也是这样）
    for (const s of [-1, 1]) {
      // 第 k 级墙的中点为原点：沿墙 dx 米、朝水池 dz 米
      const P = (k, dx, dz, y) => {
        const q = arcAt(s, (k + 0.5) * segLen);
        return [q.x + q.tx * dx + q.nx * dz, y, q.z + q.tz * dx + q.nz * dz];
      };
      for (let k = 0; k < NSEG; k++) {
        const y = capTop(k) + 0.035 + 0.012;
        const x0 = -segLen / 2 + (k === 0 ? 0.35 : 0.07);
        const x1 = segLen / 2 - (k === NSEG - 1 ? 0.2 : 0);
        sheets.push([P(k, x0, -0.25, y), P(k, x0, 0.25, y), P(k, x1, 0.25, y), P(k, x1, -0.25, y)]); // 槽里淌着的水
        for (const dx of spoutIn(k)) jets.spouts.push(P(k, dx * segLen, 0, capTop(k) + 0.03 + VASE)); // 小石瓶的瓶口
        // 外侧栏板上的那一道（窄一些）
        const PO = (dx, dz, yy) => P(k, dx, dz - ZO, yy);
        const o0 = -segO / 2 + (k === 0 ? 0.35 : 0.07);
        const o1 = segO / 2 - (k === NSEG - 1 ? 0.05 : 0);
        sheets.push([PO(o0, -0.19, y), PO(o0, 0.19, y), PO(o1, 0.19, y), PO(o1, -0.19, y)]);
        for (const dx of spoutOut(k)) jets.spouts.push(PO(dx * segO, 0, capTop(k) + 0.03 + VASE));
        const q = arcAt(s, (k + 1) * segLen);
        if (k === NSEG - 1) {
          falls.push({ at: PO(segO / 2 + 0.06, 0, y + 0.02), land: FOOT_Y, v: [q.tx * 0.7, q.tz * 0.7] }); // 最后落进石盆
          continue;
        }
        if (capTop(k) - capTop(k + 1) < 0.3) continue;
        const yb = capTop(k + 1) + 0.035;
        sheets.push([P(k, segLen / 2 + 0.05, -0.25, y), P(k, segLen / 2 + 0.05, 0.25, y), P(k, segLen / 2 + 0.1, 0.25, yb), P(k, segLen / 2 + 0.1, -0.25, yb)]); // 跌下去的一级
        falls.push({ at: P(k, segLen / 2 + 0.02, 0, y + 0.02), land: yb, v: [q.tx * 0.7, q.tz * 0.7] });
        sheets.push([PO(segO / 2 + 0.05, -0.19, y), PO(segO / 2 + 0.05, 0.19, y), PO(segO / 2 + 0.1, 0.19, yb), PO(segO / 2 + 0.1, -0.19, yb)]);
        falls.push({ at: PO(segO / 2 + 0.02, 0, y + 0.02), land: yb, v: [q.tx * 0.7, q.tz * 0.7] });
      }
    }

    // ---------- 前庭的花木：月台两侧的绿篱花坛、池前和池畔的盆栽（依按原样重建的海晏堂；几何体是东院花园那一套） ----------
    {
      const need = (k) => pieces.geo(k, () => { throw new Error('几何体 ' + k + ' 应当已由 buildGarden 建好'); });
      const gHedge = need('hedge-seg');
      const gCone = need('topiary-cone');
      const gBalls = need('topiary-balls');
      const gPlanter = need('planter');
      const green = { mat: 'hedge', group: 'garden', fate: 'rise' };
      const potted = (x, z, kind) => {
        b.add(gPlanter, { x, z, mat: 'marble', group: 'planter', fate: 'pop' });
        b.add(kind === 'ball' ? gBalls : gCone, { ...green, x, y: 0.72, z });
      };
      const hedgeLine = (ax, az, bx, bz) => {
        const len = Math.hypot(bx - ax, bz - az);
        const n = Math.round(len / 2);
        const ry = Math.abs(bx - ax) > Math.abs(bz - az) ? 0 : Math.PI / 2;
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n;
          b.add(gHedge, { ...green, x: ax + (bx - ax) * t, y: 0.36, z: az + (bz - az) * t, ry, sx: len / n + 0.02, sy: 0.72, sz: 0.8 });
        }
      };
      const [hx0, hx1, hz0, hz1] = [32.5, 44, 12, 38];
      for (const s of [-1, 1]) {
        hedgeLine(s * hx0, hz0, s * hx1, hz0);
        hedgeLine(s * hx1, hz0, s * hx1, hz1);
        hedgeLine(s * hx1, hz1, s * hx0, hz1);
        hedgeLine(s * hx0, hz1, s * hx0, hz0);
        b.add(need('parterre-' + s), { ...green, x: s * (hx0 + hx1) / 2, z: (hz0 + hz1) / 2, ry: Math.PI / 2, s: 0.85 }); // 坛内的涡卷
        for (const [px, pz] of [[hx0 - 1.2, hz0 - 1.2], [hx1 + 1.2, hz0 - 1.2], [hx1 + 1.2, hz1 + 1.2], [hx0 - 1.2, hz1 + 1.2]]) potted(s * px, pz, 'cone');
        potted(s * (hx0 - 1.3), (hz0 + hz1) / 2, 'ball');
        // 水池前沿外：一左一右各一盆塔形的，让开池沿上的鱼龙
        {
          const e = frontAt(0.98);
          potted(s * (e[0] + 2.2), e[1] + 2.6, 'cone');
        }
      }
    }

    // ---------- 楼南、楼北各一个小喷泉池（"楼南楼北也各有小型喷泉池"） ----------
    {
      const R = 4.4;
      const ring = Array.from({ length: 28 }, (_, i) => [Math.cos((i / 28) * Math.PI * 2) * R, Math.sin((i / 28) * Math.PI * 2) * R]);
      const RIM2 = [[0.5, 0], [0.5, 0.1], [0.43, 0.15], [0.43, 0.46], [0.5, 0.52], [0.5, 0.62], [-0.03, 0.62], [-0.03, 0.52], [0.03, 0.46], [0.03, 0]];
      const gRim = G('hyt-sidepool-rim', () => sweep(RIM2, ring, { closed: true }));
      const gFloor = G('hyt-sidepool-floor', () => flatShape(ring, 0.04));
      const gSpout = G('hyt-sidepool-spout', () => merge([xf(urn(1.1, 0.42), {}), xf(new THREE.CylinderGeometry(0.5, 0.62, 0.5, 10), { y: -0.25 })]));
      for (const s of [-1, 1]) {
        const cx = s * 36;
        b.add(gRim, { ...front, x: cx, z: 0, fate: 'rise' });
        b.add(gFloor, { ...front, x: cx, z: 0, mat: 'paving', fate: 'rise', order: 0, noShadow: true, tint: new THREE.Color(0.42, 0.5, 0.5) });
        b.add(gSpout, { ...front, x: cx, y: 0.5, z: 0, fate: 'rise' });
        waters.push({ outline: ring.map(([x, z]) => toWorld(cx + x, z)), level: WATER, floor: 0.05 });
        jets.pool.push({ at: toWorld(cx, 0), y: 1.62, v: 6.4, r: 0.06 });
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.52;
          jets.pool.push({ at: toWorld(cx + Math.cos(a) * 2.9, Math.sin(a) * 2.9), v: 3.6, r: 0.035 });
        }
      }
    }

    // 水池：两侧是石台的正面，后面到叠石脚下；石台外端以外是一道矮石沿，绕过最宽处的圆角，收到正西的尖上。
    // 轮廓照遗址上现存的池子（航拍图上量的）。这个池子我改过两回都不对：先是一个十二米多深的半椭圆（前半截其实接近，
    // 可两排石台太"横"），后来照铜版画改成只有六米多深 —— 画的纵深不可靠，那一回是改错了。
    const pool = [];
    const P0 = [1.5, PZ1 + 1.2];
    const sideLine = [rowAt(1, -0.1, BENCH_F + 0.02), rowAt(1, ROWLEN + 0.05, BENCH_F + 0.02)]; // 南岸：石台的正面就是池壁
    // 南半边的池岸：石台外端 → 最宽处（圆角）→ 前沿的弧
    const TC = 0.84; // 前沿的弧从这里才开始（再往外是圆角）
    const halfKerb = (() => {
      const e1 = [sideLine[1].x, sideLine[1].z];
      const k = [POOL_W, POOL_WZ];
      const a = [k[0] + (e1[0] - k[0]) * 0.5, k[1] + (e1[1] - k[1]) * 0.5]; // 圆角从石台外端到最宽处的半路上起
      const c = frontAt(TC);
      const pts = [e1];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        pts.push([(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * k[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * k[1] + t * t * c[1]]);
      }
      return pts;
    })();
    const NF = 40;
    const kerbPath = [...halfKerb];
    for (let i = 1; i < NF; i++) kerbPath.push(frontAt(TC * (1 - (i / NF) * 2)));
    for (const p of halfKerb.slice().reverse()) kerbPath.push([-p[0], p[1]]);
    pool.push([-P0[0], P0[1]], [P0[0], P0[1]], [sideLine[0].x, sideLine[0].z], ...kerbPath, [-sideLine[0].x, sideLine[0].z]);
    // 池沿：从南岸石台外端的墩子起，绕过前面，到北岸的墩子
    const RIM = [[0.6, 0], [0.6, 0.12], [0.52, 0.18], [0.52, 0.5], [0.6, 0.56], [0.6, 0.66], [-0.03, 0.66], [-0.03, 0.56], [0.03, 0.5], [0.03, 0]];
    // 池子今天还在：航拍图上那圈轮廓就是量它量出来的。所以池沿不是"复原时才长出来"的，遗址态里就有 ——
    // 一段一段的石条，多数在原位，少数倒在旁边或者不见了（哪几段缺是随机的，不是照现场逐块对的）。
    // 池沿朝外（朝看的人）的一面满刻卷草：画上整道池沿都是卷草。浮雕和石条并成一个构件，石条倒了它跟着倒。
    // 遗址上的石条露天一百多年：比别的幸存构件脏，各自往土里陷下去一点。
    const KSEG = 5;
    const FR_W = 2.4; // 卷草图案一个循环的长
    const kerbS = [0];
    for (let i = 1; i < kerbPath.length; i++) kerbS.push(kerbS[i - 1] + Math.hypot(kerbPath[i][0] - kerbPath[i - 1][0], kerbPath[i][1] - kerbPath[i - 1][1]));
    const kerbTotal = kerbS[kerbS.length - 1];
    const frac = (v) => v - Math.floor(v);
    for (let i = 0, k = 0; i < kerbPath.length - 1; i += KSEG, k++) {
      const part = kerbPath.slice(i, i + KSEG + 1);
      if (part.length < 2) break;
      const i0 = i;
      const geo = G(`hyt-pool-rim-${k}`, () => {
        const parts = [plainR(sweep(RIM, part, { flip: false, caps: true }))];
        for (let j = 0; j < part.length - 1; j++) {
          const p = part[j];
          const q = part[j + 1];
          const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
          if (len < 0.12) continue;
          const d = [(p[0] - q[0]) / len, (p[1] - q[1]) / len]; // 面皮的 +x：从 q 走回 p，这样 +z 正好朝池外
          const g = panelR(len + 0.012, 0.34, len / 2, 0.27, 0, 'frieze', { uRepeat: len / FR_W }); // 略长一点，相邻两片在转折处咬住，不露缝
          const uv = g.attributes.uv.array;
          const u0 = (kerbTotal - kerbS[i0 + j + 1]) / FR_W; // 图案沿整道池沿连续
          for (let m = 0; m < uv.length; m += 2) uv[m] += u0;
          g.rotateY(Math.atan2(-d[1], d[0]));
          g.translate(q[0] + d[1] * 0.026, 0, q[1] - d[0] * 0.026); // 石条的外皮在路径以里 0.03 米，面皮浮在它外面 4 毫米
          parts.push(g);
        }
        return mergeR(parts);
      });
      b.add(geo, { ...front, mat: 'marbleRelief', fate: [0.74, 0.18], sink: 0.03 + 0.12 * frac(Math.sin(k * 12.9898) * 43758.5453), dirt: 0.7 + 0.3 * frac(Math.sin(k * 78.233) * 12543.21), old: true });
    }
    b.add(G('hyt-pool-floor', () => flatShape(pool, 0.04)), { ...front, mat: 'paving', fate: 'rise', order: 0, noShadow: true, tint: new THREE.Color(0.42, 0.5, 0.5) });
    waters.push({ outline: pool.map(([x, z]) => toWorld(x, z)), level: WATER, floor: 0.05 });
    // 池沿上的一整排石雕（【铜版画】）：正中一只瓜棱花瓶，两边各一条长卷草、一丛贝叶，再往外各卧一条鱼龙 —— 头朝正中、张着嘴，尾巴在外端卷成一个圈。
    // 高矮是按画上与石台的比例估的；件是直着做的，再沿池沿弯过去
    {
      const at = (s) => (d) => {
        const L0 = kerbTotal / 2;
        const pt = (q) => {
          const u = Math.max(0, Math.min(kerbTotal, L0 - s * q));
          let k = 1;
          while (k < kerbS.length - 1 && kerbS[k] < u) k++;
          const f = (u - kerbS[k - 1]) / (kerbS[k] - kerbS[k - 1]);
          return [0, 1].map((c) => kerbPath[k - 1][c] + (kerbPath[k][c] - kerbPath[k - 1][c]) * f);
        };
        const p = pt(d);
        const [a, c] = [pt(d - 0.4), pt(d + 0.4)];
        const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
        const [tx, tz] = [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
        return { x: p[0] - s * tz * 0.285, z: p[1] + s * tx * 0.285, tx, tz }; // 石沿的中线在内口以外 0.285 米
      };
      const on = { ...front, y: 0.655, group: 'hyt-top', fate: 'pop' };
      for (const s of [-1, 1]) {
        b.add(G(`hyt-kerb-dragon-${s}`, () => bendAlong(rimDragon().scale(1.08, 1.08, 1.08), at(s), 7.35, -1)), { ...on, mat: 'marbleFine' });
        b.add(G(`hyt-kerb-scroll-${s}`, () => bendAlong(kerbScroll().rotateY(-Math.PI / 2), at(s), 0, 1)), on);
      }
      b.add(G('hyt-kerb-boss', kerbBoss), { ...on, x: 0, z: POOL_TIP + 0.285 });
    }
    // 水盆：圈足、细腰上一道鼓节、大敞口的盆身，盆腹一圈莲瓣
    {
      const gBasin = G('hyt-basin', () => {
        const p = [
          [0, 0], [0.7, 0], [0.7, 0.14], [0.58, 0.2], [0.4, 0.3], [0.26, 0.46], [0.24, 0.6], [0.36, 0.7], [0.4, 0.78], [0.3, 0.86], [0.26, 0.94],
          [0.5, 1.08], [0.95, 1.24], [1.3, 1.46], [1.44, 1.68], [1.46, 1.8], [1.5, 1.84], [1.5, 2.0], [1.44, BASIN_Y], [1.36, BASIN_Y], [1.32, 1.96], [1.2, 1.8], [0, 1.74],
        ];
        const parts = [lathe(p, 32)];
        for (let i = 0; i < 24; i++) {
          const leaf = new THREE.SphereGeometry(1, 6, 5);
          leaf.scale(0.11, 0.3, 0.1);
          leaf.rotateZ(-0.84); // 顺着盆腹的斜面
          leaf.translate(1.15, 1.42, 0);
          leaf.rotateY((i / 24) * Math.PI * 2);
          parts.push(leaf);
        }
        return merge(parts);
      });
      // 盆底下的圆石座：遗址的池心至今留着一个圆座（航拍图上看得见），盆的位置就是照它定的。复原后它没在水面以下
      b.add(G('hyt-basin-base', () => xf(new THREE.CylinderGeometry(1.0, 1.08, 0.3, 28), { y: 0.15 })), { ...front, x: BASIN[0], z: BASIN[1], mat: 'stone', plain: true, fate: 'survive' });
      b.add(gBasin, { ...front, x: BASIN[0], z: BASIN[1], mat: 'marble', group: 'hyt-top', fate: 'pop' });
      const disc = Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * Math.PI * 2) * 1.33, Math.sin((i / 24) * Math.PI * 2) * 1.33]);
      b.add(G('hyt-basin-water', () => flatShape(disc, 0)), { ...front, x: BASIN[0], y: BASIN_Y - 0.08, z: BASIN[1], mat: 'tankWater', group: 'hyt-top', fate: 'pop', noShadow: true });
      // 盆满了，水从盆口漫出来，一圈落进池里
      for (let i = 0; i < 12; i++) {
        const a = ((i + 0.5) / 12) * Math.PI * 2;
        falls.push({ at: [BASIN[0] + Math.cos(a) * 1.52, BASIN_Y - 0.06, BASIN[1] + Math.sin(a) * 1.52], land: WATER, v: [Math.cos(a) * 0.3, Math.sin(a) * 0.3] });
      }
      jets.basin = [BASIN[0], BASIN_Y - 0.08, BASIN[1]];
    }
    // 月台两侧的铜香炉（复原图上楼前左右各一座）
    for (const s of [-1, 1]) {
      b.box(2.4, 1.5, 2.4, { ...front, x: s * 28, z: PZ1 + 16, mat: 'stone', fate: [0.3, 0.3] });
      b.add(G('hyt-censer', () => merge([xf(urn(1.5, 0.62), {}), xf(new THREE.ConeGeometry(0.5, 0.9, 10), { y: 1.9 })])), { ...front, x: s * 28, y: 1.5, z: PZ1 + 16, mat: 'brass', group: 'hyt-top', fate: 'pop' });
    }

    // =====================================================================  蓄水楼（楼后）
    // 平面依据（见记忆里的量测记录）：2026-12 在 Google 航拍图上量的遗址 ——
    //   今天那座长条土台（顶长约 27.5 米、宽约 11 米）在大石蚌以东 55–82.5 米，沿着楼的中轴；与记载的锡海长 27.36 米相符，
    //   所以土台就是锡海底下的台子。土台西边 13 米处（石蚌以东 42 米）有南北向的墙基。
    // 形制依据：铜版画《海晏堂北面》《海晏堂东面》—— 北面 3 + 7 + 3 共十三间，两头各一座上有瓦顶小楼的方楼（水车房），
    //   中间七间平顶就是锡海；巨柱式壁柱，假窗（长方窗上一个椭圆窗），实心的栏板墙上立石瓶；东面一道"之"字形的双跑大台阶。
    // 合起来就是"工"字：两头两横（南北向），中间一竖（东西向的锡海）。
    // 我自己定的：两横的南北长（21 米，画上只看得出"三间宽"）、楼高（台面 7.8 米：夯土台实测高约 6.3 米，加锡海深 1.44 米）、
    //   东横与西横等宽、南立面与北立面对称（画上看不到南面）、正楼与蓄水楼之间那个院子的围墙（遗址上只认得出北边一道墙基）。
    // 以前这里是一座贴着正楼的 26×24 米方台 —— 那是我没查画、没量遗址时想出来的，形状和位置都不对。
    const tank = { mat: 'stone', group: 'hyt-tank', plain: true };
    const U0 = SHELL_Z; // 航拍图上量的距离都从石蚌正面算起
    const RW0 = U0 - 42; // 西横的西面
    const RW1 = U0 - 55; // 西横的东面 = 锡海的西头
    const RE0 = U0 - 82.5; // 锡海的东头 = 东横的西面
    const RE1 = RE0 - 13; // 东横的东面
    const BHW = 10.5; // 两横的半长（南北向）
    const SHW = 5.6; // 中间一竖的半宽
    const TH = 7.8; // 台面
    const BASE = 1.3; // 石砌的墙脚
    const PAR = 1.05; // 栏板墙的高

    // ---- 构件 ----
    const gPil = G('res-pilaster', () => pilasterGeo(0.82, 0.24, TH - BASE - 1.21));
    // 假窗：长方窗套 + 窗台 + 窗楣；窗心是画出来的（文献：南北两面的窗是画的），用一块深色的板
    const gWinFrame = G('res-win-frame', () => {
      const W = 1.5;
      const Ht = 2.7;
      const parts = [];
      for (const s of [-1, 1]) parts.push(xf(new THREE.BoxGeometry(0.2, Ht, 0.14), { x: s * (W / 2 + 0.1), y: Ht / 2, z: 0.07 }));
      parts.push(xf(new THREE.BoxGeometry(W + 0.7, 0.16, 0.26), { y: -0.08, z: 0.13 })); // 窗台
      parts.push(xf(new THREE.BoxGeometry(W + 0.4, 0.2, 0.16), { y: Ht + 0.1, z: 0.08 }));
      parts.push(xf(new THREE.BoxGeometry(W + 0.8, 0.14, 0.3), { y: Ht + 0.27, z: 0.15 })); // 窗楣
      for (const s of [-1, 1]) parts.push(xf(new THREE.BoxGeometry(0.18, 0.34, 0.2), { x: s * (W / 2 + 0.05), y: -0.33, z: 0.1 })); // 窗台下的托
      // 窗棂：两竖三横
      for (const x of [-0.25, 0.25]) parts.push(xf(new THREE.BoxGeometry(0.05, Ht, 0.04), { x, y: Ht / 2, z: 0.035 }));
      for (const y of [0.68, 1.35, 2.02]) parts.push(xf(new THREE.BoxGeometry(W, 0.05, 0.04), { y, z: 0.035 }));
      return merge(parts);
    });
    const gWinPane = G('res-win-pane', () => xf(new THREE.BoxGeometry(1.5, 2.7, 0.04), { y: 1.35, z: 0.01 }));
    // 椭圆窗：一圈石套，上下各一个小花饰
    const ovalPts = (rx, ry, n = 28) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * rx, Math.sin((i / n) * Math.PI * 2) * ry]);
    const gOvalFrame = G('res-oval-frame', () => {
      const ring = extrudeOutline(ovalPts(0.78, 0.56), 0.16, { holes: [ovalPts(0.58, 0.38).reverse()] });
      const parts = [xf(ring, { z: 0.08 })];
      for (const s of [-1, 1]) parts.push(xf(new THREE.SphereGeometry(0.11, 7, 5), { y: s * 0.6, z: 0.14, sx: 1.6, sz: 0.6 }));
      for (const s of [-1, 1]) parts.push(xf(new THREE.SphereGeometry(0.08, 6, 5), { x: s * 0.82, z: 0.13, sy: 1.5, sz: 0.6 }));
      return merge(parts);
    });
    const gOvalPane = G('res-oval-pane', () => xf(extrudeOutline(ovalPts(0.6, 0.4), 0.04), { z: 0.02 }));
    // 券门：半圆券的石门套，拱心一块券心石
    const archPts = (hw, h, n = 14) => {
      const pts = [[-hw, 0]];
      for (let i = 0; i <= n; i++) pts.push([-Math.cos((i / n) * Math.PI) * hw, h - hw + Math.sin((i / n) * Math.PI) * hw]);
      pts.push([hw, 0]);
      return pts;
    };
    const DOOR_H = 3.5;
    const gDoorFrame = G('res-door-frame', () => {
      const ring = extrudeOutline(archPts(1.25, DOOR_H + 0.25), 0.2, { holes: [archPts(1.0, DOOR_H).reverse()] });
      const key = xf(new THREE.BoxGeometry(0.36, 0.6, 0.3), { y: DOOR_H + 0.15, z: 0.15 });
      return merge([xf(ring, { z: 0.1 }), key]);
    });
    const gDoorPane = G('res-door-pane', () => xf(extrudeOutline(archPts(1.0, DOOR_H), 0.04), { z: 0.02 }));
    const gUrnS = G('urn-s', () => urn(0.72, 0.24));
    const dark = new THREE.Color(0.5, 0.52, 0.55);

    // ---- 一面墙：从 (ax, az) 到 (bx, bz)，朝行进方向的右手一侧是外面；bays 间，door = 第几间开券门，open = 那一间栏板墙留口 ----
    const face = (ax, az, bx, bz, bays, { door = -1, open = -1, bare = false } = {}) => {
      const len = Math.hypot(bx - ax, bz - az);
      b.at({ x: (ax + bx) / 2, z: (az + bz) / 2, ry: yawOf(bx - ax, bz - az) }, (bb) => {
        // 墙身：石砌的墙脚（今天只剩它），上面是抹灰的墙
        bb.wall(len, BASE, 0.9, { ...tank, z: -0.45, course: 0.65, block: 1.5, ruin: { h: 0.55, vary: 0.5, debris: 0.25 } });
        bb.box(len + 0.04, 0.16, 1.0, { y: BASE, z: -0.42, mat: 'marble', group: 'hyt-tank', fate: [0, 0.25] });
        bb.box(len, TH - BASE - 0.24, 0.8, { y: BASE + 0.16, z: -0.4, mat: 'plaster', group: 'hyt-wall', fate: 'rise' });
        // 檐部：额枋、檐壁、挑檐
        bb.box(len + 0.1, 0.3, 0.16, { y: TH - 1.05, z: 0.05, mat: 'marble', group: 'hyt-order', fate: 'pop' });
        bb.box(len + 0.5, 0.2, 0.5, { y: TH - 0.34, z: 0.16, mat: 'marble', group: 'hyt-order', fate: 'pop' });
        bb.box(len + 0.7, 0.16, 0.7, { y: TH - 0.16, z: 0.24, mat: 'marble', group: 'hyt-order', fate: 'pop' });
        if (bare || bays < 1) {
          bb.box(len, PAR, 0.5, { y: TH, z: -0.3, mat: 'marble', group: 'hyt-top', fate: 'pop' });
          bb.box(len + 0.1, 0.12, 0.66, { y: TH + PAR, z: -0.3, mat: 'marble', group: 'hyt-top', fate: 'pop' });
          bb.add(gWinFrame, { y: 2.15, mat: 'marble', group: 'hyt-order', fate: 'pop' });
          bb.add(gWinPane, { y: 2.15, mat: 'glass', tint: dark, group: 'hyt-wall', fate: 'rise', noShadow: true });
          bb.add(gOvalFrame, { y: 5.95, mat: 'marble', group: 'hyt-order', fate: 'pop' });
          bb.add(gOvalPane, { y: 5.95, mat: 'glass', tint: dark, group: 'hyt-wall', fate: 'rise', noShadow: true });
          return;
        }
        const bl = len / bays;
        for (let k = 0; k <= bays; k++) {
          const x = -len / 2 + k * bl;
          const inset = k === 0 ? 0.42 : k === bays ? -0.42 : 0; // 转角处的壁柱收进来一点，两面的壁柱在角上并成一根角柱
          bb.add(gPil, { x: x + inset, y: BASE + 0.16, mat: 'marble', group: 'hyt-order', fate: 'pop' });
          // 栏板墙上的墩子和石瓶
          bb.box(0.9, PAR + 0.2, 0.62, { x: x + inset, y: TH, z: -0.3, mat: 'marble', group: 'hyt-top', fate: 'pop' });
          bb.add(gUrnS, { x: x + inset, y: TH + PAR + 0.2, z: -0.3, mat: 'marble', group: 'hyt-top', fate: 'pop' });
        }
        for (let k = 0; k < bays; k++) {
          const x = -len / 2 + (k + 0.5) * bl;
          // 檐壁上的一段卷草，栏板墙和它正面的雕花板
          bb.add(G(`res-frieze-${bl.toFixed(2)}`, () => carvedFrieze(bl - 1.3, 0.36)), { x: x - (bl - 1.3) / 2, y: TH - 0.73, z: 0.012, mat: 'marbleRelief', group: 'hyt-order', fate: 'pop' });
          if (k !== open) {
            bb.box(bl - 0.86, PAR, 0.44, { x, y: TH, z: -0.3, mat: 'marble', group: 'hyt-top', fate: 'pop' });
            bb.box(bl - 0.8, 0.12, 0.6, { x, y: TH + PAR, z: -0.3, mat: 'marble', group: 'hyt-top', fate: 'pop' });
            bb.add(G(`res-par-${bl.toFixed(2)}`, () => carvedFrieze(bl - 1.5, 0.5)), { x: x - (bl - 1.5) / 2, y: TH + 0.28, z: -0.076, mat: 'marbleRelief', group: 'hyt-top', fate: 'pop' });
          }
          if (k === door) {
            bb.add(gDoorFrame, { x, y: 0, mat: 'marble', group: 'hyt-order', fate: 'pop' });
            bb.add(gDoorPane, { x, y: 0, mat: 'glass', group: 'hyt-wall', fate: 'rise', noShadow: true });
            bb.add(gOvalFrame, { x, y: 6.0, mat: 'marble', group: 'hyt-order', fate: 'pop' });
            bb.add(gOvalPane, { x, y: 6.0, mat: 'glass', group: 'hyt-wall', fate: 'rise', noShadow: true });
          } else {
            bb.add(gWinFrame, { x, y: 2.15, mat: 'marble', group: 'hyt-order', fate: 'pop' });
            bb.add(gWinPane, { x, y: 2.15, mat: 'glass', tint: dark, group: 'hyt-wall', fate: 'rise', noShadow: true });
            bb.add(gOvalFrame, { x, y: 5.95, mat: 'marble', group: 'hyt-order', fate: 'pop' });
            bb.add(gOvalPane, { x, y: 5.95, mat: 'glass', tint: dark, group: 'hyt-wall', fate: 'rise', noShadow: true });
          }
        }
      });
    };
    // "工"字一圈十二面（北面朝西走、西面朝南走、南面朝东走、东面朝北走：外面总在右手边）
    face(-BHW, RE1, -BHW, RE0, 3, { door: 1 }); // 东横北面
    face(-BHW, RE0, -SHW, RE0, 1, { bare: true });
    face(-SHW, RE0, -SHW, RW1, 7, { door: 3 }); // 锡海北面
    face(-SHW, RW1, -BHW, RW1, 1, { bare: true });
    face(-BHW, RW1, -BHW, RW0, 3, { door: 1 }); // 西横北面
    face(-BHW, RW0, BHW, RW0, 5, { door: 2 }); // 西横西面（朝着正楼）
    face(BHW, RW0, BHW, RW1, 3, { door: 1 }); // 西横南面
    face(BHW, RW1, SHW, RW1, 1, { bare: true });
    face(SHW, RW1, SHW, RE0, 7, { door: 3 }); // 锡海南面
    face(SHW, RE0, BHW, RE0, 1, { bare: true });
    face(BHW, RE0, BHW, RE1, 3, { door: 1 }); // 东横南面
    face(BHW, RE1, -BHW, RE1, 5, { door: 2, open: 2 }); // 东横东面：大台阶上到正中一间

    // ---- 台面 ----
    const resOutline = [[-BHW, RE1], [-BHW, RE0], [-SHW, RE0], [-SHW, RW1], [-BHW, RW1], [-BHW, RW0], [BHW, RW0], [BHW, RW1], [SHW, RW1], [SHW, RE0], [BHW, RE0], [BHW, RE1]];
    b.add(G('res-deck', () => prism(resOutline.map(([x, z]) => [x * 0.985, z + (z > (RW0 + RE1) / 2 ? -0.15 : 0.15)]), 0.3)), { y: TH - 0.3, mat: 'paving', group: 'hyt-tank', fate: 'rise', order: 0.95 });
    // 台子里面是三合土夯的实心。今天外包的砖石被拆走，锡海底下的那一段土台还在（实测高约 6.3 米），顶上后来铺了草
    const mound = new THREE.Mesh(rammedMound(RW1 - RE0 - 0.8, 10.2, 6.3, { seed: 2.9, bulge: 0.4 }), materials.rammed);
    // 土台西头两角包着的砖：照片上两垛青砖夹着当中一段夯土，砖一皮一皮风化得凹凸不平（砌了多少是后来归安的，没有查到）
    const gBrick = G('res-brick', () => {
      const parts = [];
      const rnd = (i) => {
        const v = Math.sin(i * 91.7 + 13.1) * 43758.5453;
        return v - Math.floor(v);
      };
      for (let i = 0; i < 40; i++) {
        const cut = i > 33 ? (i - 33) * 0.14 * rnd(i + 3) : 0; // 顶上几皮残缺
        const w = 2.7 - (i % 2 ? 0.05 : 0) - rnd(i) * 0.06 - cut;
        const d = 3.4 - (i % 2 ? 0.05 : 0) - rnd(i + 50) * 0.06 - cut;
        parts.push(xf(new THREE.BoxGeometry(w, 0.128, d), { x: (rnd(i + 80) - 0.5) * 0.04 - cut / 2, y: 0.07 + i * 0.138, z: (rnd(i + 120) - 0.5) * 0.04 - cut / 2 }));
      }
      return merge(parts);
    });
    for (const s of [-1, 1]) b.add(gBrick, { x: s * 4.0, z: RW1 - 0.9, mat: 'brick', group: 'hyt-tank', fate: 'rubble', lean: 1e-6 });
    // 今天土台脚下一圈塌下来的土，长了草（推定的；复原时没有）
    b.add(G('res-talus', () => moundGeo(17, RW1 - RE0 + 6, 1.9, { slope: 4.4, seed: 5.3 })), { y: -0.06, z: (RW1 + RE0) / 2, mat: 'rammed', group: 'hyt-tank', fate: 'rubble', lean: 1e-6 });
    const mc = toWorld(0, (RW1 + RE0) / 2);
    mound.position.set(mc[0], 0, mc[1]);
    mound.castShadow = mound.receiveShadow = true;
    scene.add(mound);

    // ---- 锡海：27.36 × 5.72 米、深 1.44 米的包锡大水池，占满中间一竖的台面（尺寸是文献记载的） ----
    {
      const TL = 27.36;
      const TWd = 5.72;
      const zc = (RW1 + RE0) / 2;
      const tin = new THREE.Color(0.62, 0.66, 0.7);
      for (const s of [-1, 1]) {
        b.box(0.34, 0.5, TL + 0.1, { x: s * (TWd / 2 + 0.17), y: TH - 0.2, z: zc, mat: 'stone', tint: tin, plain: true, group: 'hyt-top', fate: 'pop' });
        b.box(TWd, 0.5, 0.34, { y: TH - 0.2, z: zc + s * (TL / 2 - 0.12), mat: 'stone', tint: tin, plain: true, group: 'hyt-top', fate: 'pop' });
      }
      b.box(TWd, 0.06, TL - 0.5, { y: TH + 0.08, z: zc, mat: 'tankWater', group: 'hyt-top', fate: 'pop', noShadow: true });
    }

    // ---- 两横顶上的水车房：三间的小楼，庑殿瓦顶（画上两头各一座；里面是提水的机械） ----
    const atticRoof = tiledRoof({ w: 15.2, d: 9.4, topW: 6.6, rise: 2.7, tile: 0.44, rows: 7, seed: 27 });
    const AH = 3.5;
    for (const zc of [(RW0 + RW1) / 2, (RE0 + RE1) / 2]) {
      b.at({ y: TH, z: zc, group: 'hyt-roof' }, (bb) => {
        bb.box(12.4, AH, 6.6, { mat: 'plaster', fate: 'rise' });
        bb.box(12.9, 0.3, 7.1, { mat: 'marble', fate: 'rise' });
        for (const sz of [-1, 1]) {
          for (let k = 0; k <= 3; k++) bb.box(0.5, AH, 0.3, { x: -6.2 + k * (12.4 / 3), z: sz * 3.3, mat: 'marble', fate: 'pop' });
          bb.at({ z: sz * 3.3, ry: sz > 0 ? 0 : Math.PI }, (w) => {
            for (let k = 0; k < 3; k++) {
              const x = -6.2 + (k + 0.5) * (12.4 / 3);
              w.add(gWinFrame, { x, y: 0.75, sy: 0.82, mat: 'marble', fate: 'pop' });
              w.add(gWinPane, { x, y: 0.75, sy: 0.82, mat: 'glass', tint: dark, fate: 'rise', noShadow: true });
            }
          });
        }
        for (const sx of [-1, 1]) {
          for (const z of [-3.15, 3.15]) bb.box(0.3, AH, 0.5, { x: sx * 6.2, z, mat: 'marble', fate: 'pop' });
          bb.at({ x: sx * 6.2, ry: (sx * Math.PI) / 2 }, (w) => {
            for (const x of [-1.5, 1.5]) {
              w.add(gWinFrame, { x, y: 0.75, sy: 0.82, mat: 'marble', fate: 'pop' });
              w.add(gWinPane, { x, y: 0.75, sy: 0.82, mat: 'glass', tint: dark, fate: 'rise', noShadow: true });
            }
          });
        }
        bb.box(13.0, 0.34, 7.2, { y: AH, mat: 'marble', fate: 'rise' });
        bb.add(G('res-attic-soffit', () => atticRoof.soffit), { y: AH + 0.34, mat: 'soffit', fate: 'rise' });
        bb.add(G('res-attic-tiles', () => atticRoof.tiles), { y: AH + 0.34, mat: 'tileBlue', fate: 'rise' });
        bb.add(G('res-attic-hips', () => atticRoof.hips), { y: AH + 0.34, mat: 'glazeYellow', fate: 'rise' });
        if (atticRoof.ridge) bb.add(G('res-attic-ridge', () => atticRoof.ridge), { y: AH + 0.34, mat: 'glazeYellow', fate: 'rise' });
      });
    }

    // ---- 东面的大台阶："之"字形的双跑（画上：下面一跑从正中往两边上到半高的平台，折回来再一跑上到正中的台面；平台底下正中是一个券洞门） ----
    {
      const LANE = 2.3; // 每一跑的宽
      const XI = 1.9; // 靠中间的一头
      const XO = 8.3; // 靠外的一头（再往外是半高的平台，到 BHW）
      const NS = 24; // 每跑的级数
      const HM = TH / 2;
      const TR = (XO - XI) / NS;
      const RS = HM / NS;
      const PH = 1.0; // 栏板高
      const ZE = LANE * 2 + 0.2; // 外侧栏板墙的中线
      const stairOpt = { mat: 'paving', group: 'hyt-front' };
      const mar = { mat: 'marble', group: 'hyt-front', fate: 'rise' };
      const top = { mat: 'marble', group: 'hyt-top', fate: 'pop' };
      b.at({ z: RE1, ry: Math.PI }, (bb) => {
        // 这个坐标系里 +z 朝东（朝外），x 沿着东面
        for (const s of [-1, 1]) {
          const key = s > 0 ? 'a' : 'b';
          const m = (pts) => pts.map(([x, y]) => [s * x, y]);
          const slab = (name, pts, d) => G(`res-st-${name}-${key}`, () => extrudeOutline(m(pts), d));
          for (let k = 0; k < NS; k++) {
            bb.box(TR + 0.03, RS + 0.02, LANE, { ...stairOpt, x: s * (XI + (k + 0.5) * TR), y: k * RS, z: LANE * 1.5, fate: k < 3 ? [0.3, 0.3] : [0, 0.3] }); // 下面一跑：在外侧
            bb.box(TR + 0.03, RS + 0.02, LANE, { ...stairOpt, x: s * (XO - (k + 0.5) * TR), y: HM + k * RS, z: LANE * 0.5, fate: [0, 0.25] }); // 上面一跑：贴着墙
          }
          // 台阶底下垫实
          bb.add(slab('lo', [[XI, 0], [XO, 0], [XO, HM]], LANE - 0.1), { z: LANE * 1.5, mat: 'stone', group: 'hyt-front', fate: 'rise' });
          bb.add(slab('up', [[XI, 0], [XO, 0], [XO, HM], [XI, TH]], LANE - 0.1), { z: LANE * 0.5, mat: 'plaster', group: 'hyt-front', fate: 'rise' });
          // 下面一跑朝外的一面：一堵斜顶的石墙，墙顶就是栏板；沿着踏步的斜线出一道线脚，栏板顶上压一条扶手石
          bb.add(slab('lw', [[XI - 0.3, 0], [XO, 0], [XO, HM + PH], [XI - 0.3, PH]], 0.4), { z: ZE, ...mar });
          bb.add(slab('ls', [[XI - 0.3, -0.1], [XO, HM - 0.1], [XO, HM + 0.06], [XI - 0.3, 0.06]], 0.5), { z: ZE, ...mar });
          bb.add(slab('lc', [[XI - 0.3, PH], [XO, HM + PH], [XO, HM + PH + 0.13], [XI - 0.3, PH + 0.13]], 0.56), { z: ZE, ...top });
          bb.box(XO - XI + 0.3, 0.42, 0.52, { x: s * (XI - 0.3 + XO) / 2, z: ZE, ...mar });
          // 上面一跑朝外的栏板
          bb.add(slab('uw', [[XO, HM], [XI, TH], [XI, TH + PH], [XO, HM + PH]], 0.3), { z: LANE + 0.15, ...top });
          bb.add(slab('uc', [[XO, HM + PH], [XI, TH + PH], [XI, TH + PH + 0.13], [XO, HM + PH + 0.13]], 0.46), { z: LANE + 0.15, ...top });
          // 半高的平台：条石砌的两面墙，里面填实
          const LW = BHW - XO;
          bb.at({ x: s * (XO + BHW) / 2, z: LANE * 2 + 0.1 }, (w) => w.wall(LW, HM, 0.6, { mat: 'stone', plain: true, group: 'hyt-front', course: 0.65, block: 1.1, ruin: { h: 0.4, vary: 0.3, debris: 0.25 } }));
          bb.at({ x: s * (BHW - 0.3), z: LANE - 0.1, ry: Math.PI / 2 }, (w) => w.wall(LANE * 2 - 0.2, HM, 0.6, { mat: 'stone', plain: true, group: 'hyt-front', course: 0.65, block: 1.15, ruin: { h: 0.4, vary: 0.3, debris: 0.25 } }));
          bb.box(LW - 0.6, HM - 0.14, LANE * 2 - 0.2, { x: s * ((XO + BHW) / 2 - 0.3), z: LANE - 0.1, mat: 'stone', plain: true, group: 'hyt-front', fate: 'rise' });
          bb.box(LW + 0.1, 0.16, LANE * 2 + 0.5, { ...stairOpt, x: s * (XO + BHW) / 2, y: HM - 0.14, z: LANE + 0.15, fate: [0, 0.2] });
          bb.box(LW + 0.16, 0.14, LANE * 2 + 0.56, { x: s * (XO + BHW) / 2, y: HM - 0.28, z: LANE + 0.15, ...mar }); // 平台沿口的线脚
          bb.box(LW - 0.5, PH, 0.36, { x: s * (XO + BHW) / 2, y: HM, z: ZE, ...top });
          bb.box(LW - 0.4, 0.13, 0.52, { x: s * (XO + BHW) / 2, y: HM + PH, z: ZE, ...top });
          bb.box(0.36, PH, LANE * 2, { x: s * (BHW - 0.2), y: HM, z: LANE + 0.05, ...top });
          bb.box(0.52, 0.13, LANE * 2, { x: s * (BHW - 0.2), y: HM + PH, z: LANE + 0.05, ...top });
          bb.add(G('res-st-lpanel', () => carvedFrieze(LW - 1.1, 0.5)), { x: s * (XO + BHW) / 2 - (LW - 1.1) / 2, y: HM + 0.25, z: ZE + 0.184, mat: 'marbleRelief', group: 'hyt-top', fate: 'pop' });
          // 墩子：台阶起步、平台的两个角、上到台面的地方，上面立石瓶
          for (const [px, pz, y0, hh, grp] of [[XI - 0.3, ZE, 0, PH + 0.35, 'hyt-front'], [XO + 0.1, ZE, 0, HM + PH + 0.3, 'hyt-front'], [BHW - 0.2, ZE, 0, HM + PH + 0.3, 'hyt-front'], [XI - 0.05, LANE + 0.15, TH, PH + 0.3, 'hyt-top']]) {
            bb.box(0.7, hh, 0.7, { x: s * px, y: y0, z: pz, mat: 'marble', group: grp, fate: grp === 'hyt-top' ? 'pop' : 'rise' });
            bb.box(0.86, 0.12, 0.86, { x: s * px, y: y0 + hh, z: pz, ...top });
            bb.add(gUrnS, { x: s * px, y: y0 + hh + 0.12, z: pz, ...top });
          }
        }
        // 正中：上面两跑到头的平台（就是台面的高度）；它底下是空的，正面一道券洞，进去是东面正中那一间的券门
        bb.box(XI * 2 + 0.1, 0.3, LANE + 0.2, { ...stairOpt, y: TH - 0.3, z: LANE * 0.5 + 0.1, fate: [0, 0.2] });
        const AW = 1.4;
        const AHt = 5.3;
        bb.add(G('res-st-arch', () => extrudeOutline([[-XI, 0], ...archPts(AW, AHt), [XI, 0], [XI, TH - 0.3], [-XI, TH - 0.3]], 0.4)), { z: LANE + 0.15, mat: 'marble', group: 'hyt-order', fate: 'pop' });
        bb.add(G('res-st-archring', () => {
          const pts = archPts(AW + 0.26, AHt + 0.26);
          const inner = archPts(AW, AHt).reverse();
          return merge([xf(extrudeOutline([...pts, ...inner], 0.14), { z: 0.07 }), xf(new THREE.BoxGeometry(0.4, 0.66, 0.26), { y: AHt + 0.12, z: 0.13 })]);
        }), { z: LANE + 0.35, mat: 'marble', group: 'hyt-order', fate: 'pop' });
        bb.box(XI * 2 + 0.3, 0.16, 0.6, { y: TH - 0.3, z: LANE + 0.2, mat: 'marble', group: 'hyt-order', fate: 'pop' });
        bb.box(XI * 2 - 0.7, PH, 0.3, { y: TH, z: LANE + 0.15, ...top });
        bb.box(XI * 2 - 0.6, 0.13, 0.46, { y: TH + PH, z: LANE + 0.15, ...top });
        bb.add(G('res-stair-cart', () => carvedCartouche(1.15)), { y: AHt + 0.62, z: LANE + 0.35, mat: 'marbleRelief', group: 'hyt-top', fate: 'pop' });
      });
    }

    // ---- 正楼与蓄水楼之间：一个夹在两楼当中的小院，南北各一道院墙（遗址上北边那道的墙基还认得出；南边按对称补的） ----
    for (const s of [-1, 1]) {
      b.at({ x: s * 5.3, z: (-HD + RW0) / 2, ry: Math.PI / 2 }, (bb) => {
        bb.wall(-HD - RW0, 3.4, 0.6, { ...tank, course: 0.68, block: 1.5, ruin: { h: 0.35, vary: 0.3, debris: 0.2 } });
        bb.box(-HD - RW0 + 0.02, 0.2, 0.84, { y: 3.4, mat: 'marble', group: 'hyt-tank', fate: [0, 0.2] });
      });
    }

    // ---- 楼北的花园：三个喷泉池（画上正中一个圆的、带栏杆，两边各一个多边形的；两边那两个的池沿今天还在，位置是航拍图上量的） ----
    {
      const RIMG = [[0.5, 0], [0.5, 0.1], [0.43, 0.15], [0.43, 0.46], [0.5, 0.52], [0.5, 0.62], [-0.03, 0.62], [-0.03, 0.52], [0.03, 0.46], [0.03, 0]];
      const ringOf = (R, n, a0 = 0) => Array.from({ length: n }, (_, i) => [Math.cos(a0 + (i / n) * Math.PI * 2) * R, Math.sin(a0 + (i / n) * Math.PI * 2) * R]);
      const oct = ringOf(3.6, 8, Math.PI / 8);
      const round = ringOf(4.6, 32);
      const gOctRim = G('res-pool-oct-rim', () => sweep(RIMG, oct, { closed: true }));
      const gOctFloor = G('res-pool-oct-floor', () => flatShape(oct, 0.04));
      const gRndRim = G('res-pool-rnd-rim', () => sweep(RIMG, round, { closed: true }));
      const gRndFloor = G('res-pool-rnd-floor', () => flatShape(round, 0.04));
      const gJetVase = G('res-pool-vase', () => merge([xf(urn(1.0, 0.36), {}), xf(new THREE.CylinderGeometry(0.42, 0.52, 0.5, 10), { y: -0.25 })]));
      const floorTint = new THREE.Color(0.42, 0.5, 0.5);
      const pool = (cx, cz, kind) => {
        const ring = kind === 'oct' ? oct : round;
        const R = kind === 'oct' ? 3.6 : 4.6;
        // 两个多边形池子的池沿今天还在原地：遗址态里就有，老旧、下陷
        b.add(kind === 'oct' ? gOctRim : gRndRim, { x: cx, z: cz, mat: 'marble', group: 'hyt-front', ...(kind === 'oct' ? { fate: 'survive', old: true, sink: 0.12, dirt: 0.9 } : { fate: 'rise' }) });
        b.add(kind === 'oct' ? gOctFloor : gRndFloor, { x: cx, z: cz, mat: 'paving', group: 'hyt-front', fate: 'rise', order: 0, noShadow: true, tint: floorTint });
        b.add(gJetVase, { x: cx, y: 0.5, z: cz, mat: 'marble', group: 'hyt-top', fate: 'pop' });
        waters.push({ outline: ring.map(([x, z]) => toWorld(cx + x, cz + z)), level: WATER, floor: 0.05 });
        jets.pool.push({ at: toWorld(cx, cz), y: 1.52, v: kind === 'oct' ? 5.6 : 7.4, r: 0.06 });
        const n = kind === 'oct' ? 4 : 8;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + 0.4;
          jets.pool.push({ at: toWorld(cx + Math.cos(a) * R * 0.62, cz + Math.sin(a) * R * 0.62), v: 3.4, r: 0.035 });
        }
        if (kind === 'round') balustrade(b, ringOf(R + 1.5, 16).map(([x, z]) => [cx + x, cz + z]), { y: 0, bay: 1.8, closed: true, lod: true, group: 'hyt-top', fate: [0, 0.02] });
      };
      const GP = [[-24.5, U0 - 46.9, 'oct'], [-30, U0 - 67, 'round'], [-25.7, U0 - 86.7, 'oct']];
      for (const [x, z, kind] of GP) pool(x, z, kind);
      // 成行的盆栽：画上花园里是一行行修剪过的树。沿着楼北一行、池子之间各一对
      const need = (k) => pieces.geo(k, () => { throw new Error('几何体 ' + k + ' 应当已由 buildGarden 建好'); });
      const gCone = need('topiary-cone');
      const gBalls = need('topiary-balls');
      const gPlanter = need('planter');
      const potted = (x, z, kind) => {
        b.add(gPlanter, { x, z, mat: 'marble', group: 'planter', fate: 'pop' });
        b.add(kind === 'ball' ? gBalls : gCone, { x, y: 0.72, z, mat: 'hedge', group: 'garden', fate: 'rise' });
      };
      for (let z = RW0 - 2; z > RE1 + 1; z -= 6.2) potted(-BHW - 5.9, z, 'cone'); // 路的北沿
      for (const z of [U0 - 57, U0 - 77]) for (const x of [-22, -30]) potted(x, z, 'ball');
    }
  });

  // 把喷口换算到世界坐标
  const w3 = (p) => {
    const q = toWorld(p[0], p[2]);
    return [q[0], p[1], q[1]];
  };
  const out = {
    waters,
    shell: w3(jets.shell),
    shellTo: w3(jets.shellTo),
    basin: w3(jets.basin),
    zodiac: jets.zodiac.map((j) => ({ slot: j.slot, at: w3(j.at), to: w3(j.to) })),
    spouts: jets.spouts.map(w3),
    pool: jets.pool.map((j) => ({ at: [j.at[0], j.y ?? WATER, j.at[1]], v: j.v, r: j.r })),
    sheets: sheets.map((q) => q.map(([x, y, z]) => [H.x - z, y, H.z + x])),
    veils: veils.map((v) => ({ a: toWorld(-v.w / 2, v.z), b: toWorld(v.w / 2, v.z), yTop: v.yTop, yBot: v.yBot })),
    falls: falls.map((f) => ({ at: w3(f.at), land: f.land, v: f.v ? [-f.v[1], f.v[0]] : null })), // 本地方向 (dx, dz) → 世界 (-dz, dx)
    centre: toWorld(0, HD + 22),
  };

  // 今日遗址上散落的碎石
  pieces.rubble(70, 'hyt', { seed: 17591, max: 1.3, group: 'hyt-rubble', region: 'west' });
  return out;
}
