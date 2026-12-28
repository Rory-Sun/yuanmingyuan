import * as THREE from 'three';
import { Builder } from './pieces.js';
import { interiorKit } from './interior.js';
import { L } from './layout.js';
import { extrudeOutline, flatShape, lathe, merge, sweep, xf } from '../geo/kit.js';
import { corniceProfile, obelisk, urn } from '../geo/classical.js';
import { galleryPanel, ironGate, lambrequin, pavilionPanel } from '../geo/infill.js';
import { bracketRing, paintedBand, tiledRoof, withColor } from '../geo/roof.js';
import { archGlassGeo, balustrade, carvedSurroundGeo, column, muntinGeo, pilasterGeo, yawOf } from './parts.js';

/**
 * 海晏堂以西的三处：方外观、五竹亭、养雀笼（都建于乾隆二十四年前后）。
 *
 * 依据分三等，代码里逐处注明：
 *   【遗址】卫星图上量的（±1 米）：方外观残柱的位置（南北两排、东西四根，柱距约 4.4 米）、两侧弧形台阶的墙基、
 *           门前的桥（宽约 4.3 米）和弧形水沟、东侧八角亭的圆台基（半径 4–4.7 米）、竹亭前东边那块花池的池沿。
 *   【铜版画】《方外观正面》《竹亭北面》《养雀笼东面》《养雀笼西面》：各自的样子 —— 几间、几层、什么屋顶、门窗和栏杆的式样。
 *   【推定】画上、遗址上都定不下来的，是我按比例和对称补的：所有高度、进深、瓦的颜色、竹亭和养雀笼的确切位置
 *           （竹亭遗址在树下；养雀笼遗址今天压在石构件堆场下面）、方外观西侧那座八角亭的台基（画上有亭子，遗址在树下看不到）。
 */

// ---------------------------------------------------------------- 几何小件

/** 分节的方石柱：方外观遗址上至今立着的就是这种 —— 一节素面的石鼓夹一道腰线，四面各嵌一块小方心 */
export function bandedPier(w, h) {
  const parts = [];
  const box = (bw, bh, y, bd = bw) => {
    const g = new THREE.BoxGeometry(bw, bh, bd);
    g.translate(0, y + bh / 2, 0);
    parts.push(g);
  };
  box(w + 0.24, 0.3, 0);
  box(w + 0.1, 0.12, 0.3);
  const y0 = 0.42;
  const capH = 0.46;
  const n = Math.max(2, Math.round((h - y0 - capH) / 0.8));
  const seg = (h - y0 - capH) / n;
  for (let i = 0; i < n; i++) {
    const y = y0 + i * seg;
    box(w, seg - 0.16, y);
    box(w + 0.14, 0.16, y + seg - 0.16);
    // 方心：四面各一块略凸的石板
    const ph = (seg - 0.16) * 0.56;
    box(w * 0.5, ph, y + (seg - 0.16 - ph) / 2, w + 0.07);
    box(w + 0.07, ph, y + (seg - 0.16 - ph) / 2, w * 0.5);
  }
  box(w + 0.1, 0.12, h - capH);
  box(w + 0.3, 0.18, h - capH + 0.12);
  box(w + 0.44, 0.16, h - 0.16);
  return merge(parts);
}

/** 一扇花格：单位大小（宽 1、高 1，底边在 y = 0），用时按开间缩放 */
function latticeGeo(nx = 5, ny = 8, t = 0.03) {
  const parts = [];
  for (let i = 0; i <= nx; i++) {
    const g = new THREE.BoxGeometry(t, 1, t);
    g.translate(-0.5 + i / nx, 0.5, 0);
    parts.push(g);
  }
  for (let j = 0; j <= ny; j++) {
    const g = new THREE.BoxGeometry(1, t * 0.7, t);
    g.translate(0, j / ny, 0);
    parts.push(g);
  }
  return merge(parts);
}

/**
 * 沿四分之一圆弧升起的一道墙（弧形台阶的扶手墙、墙基）。圆心在原点：θ = 0 在 +x（mirror 时 −x）方向，θ = π/2 在 −z 方向。
 * yTop(θ)、y0(θ) 给出各处的顶、底标高。
 */
export function arcWall(R, t, n, yTop, { y0 = () => 0, mirror = false } = {}) {
  const pos = [];
  const mx = mirror ? -1 : 1;
  const P = (r, th, y) => [mx * r * Math.cos(th), y, -r * Math.sin(th)];
  const quad = (a, b, c, d) => {
    if (mirror) pos.push(...a, ...c, ...b, ...a, ...d, ...c);
    else pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  };
  const ro = R + t / 2;
  const ri = R - t / 2;
  for (let i = 0; i < n; i++) {
    const a0 = ((i / n) * Math.PI) / 2;
    const a1 = (((i + 1) / n) * Math.PI) / 2;
    quad(P(ro, a0, y0(a0)), P(ro, a1, y0(a1)), P(ro, a1, yTop(a1)), P(ro, a0, yTop(a0)));
    quad(P(ri, a1, y0(a1)), P(ri, a0, y0(a0)), P(ri, a0, yTop(a0)), P(ri, a1, yTop(a1)));
    quad(P(ro, a0, yTop(a0)), P(ro, a1, yTop(a1)), P(ri, a1, yTop(a1)), P(ri, a0, yTop(a0)));
  }
  // 两个端头
  quad(P(ri, 0, y0(0)), P(ro, 0, y0(0)), P(ro, 0, yTop(0)), P(ri, 0, yTop(0)));
  const e = Math.PI / 2;
  quad(P(ro, e, y0(e)), P(ri, e, y0(e)), P(ri, e, yTop(e)), P(ro, e, yTop(e)));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * 多边形（八角、六角）攒尖屋面，瓦垄是真几何。topR > 0 是重檐的下檐（上沿留一个多边形的口）。
 * 返回 { tiles, hips, soffit }：tiles、hips 带顶点色（配琉璃釉材质），soffit 是朝下的檐底。
 */
export function polyRoof({ n = 8, r, topR = 0, rise, tile = 0.3, sag = 0.14, curl = 0.2, a0 = Math.PI / 8 }) {
  const pos = [];
  const col = [];
  const hp = [];
  const triO = (out, a, b, c, ref, v) => {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const d = (uy * vz - uz * vy) * ref[0] + (uz * vx - ux * vz) * ref[1] + (ux * vy - uy * vx) * ref[2];
    if (d >= 0) out.push(...a, ...b, ...c);
    else out.push(...a, ...c, ...b);
    if (out === pos) for (let k = 0; k < 3; k++) col.push(v, v * 0.98, v * 0.96);
  };
  const quadO = (out, a, b, c, d, ref, v) => {
    triO(out, a, b, c, ref, v);
    triO(out, a, c, d, ref, v);
  };
  const cs = Math.cos(Math.PI / n);
  const tn = Math.tan(Math.PI / n);
  const apE = r * cs;
  const apT = topR * cs;
  const prof = (t) => t - sag * Math.sin(Math.PI * t);
  const M = 6;
  for (let k = 0; k < n; k++) {
    const am = a0 + ((k + 0.5) / n) * Math.PI * 2;
    const nx = Math.cos(am);
    const nz = Math.sin(am);
    const tx = -nz;
    const tz = nx;
    const ref = [nx, 1.2, nz];
    const at = (s, t, lift = 0) => {
      const ap = apE + (apT - apE) * t;
      const hw = ap * tn;
      const e = hw > 1e-4 ? Math.min(1, Math.abs(s) / hw) : 0;
      return [nx * ap + tx * s, rise * prof(t) + curl * e * e * e * (1 - t) * (1 - t) + lift, nz * ap + tz * s];
    };
    // 底瓦面
    for (let j = 0; j < M; j++) {
      const t0 = j / M;
      const t1 = (j + 1) / M;
      const h0 = (apE + (apT - apE) * t0) * tn;
      const h1 = (apE + (apT - apE) * t1) * tn;
      for (let q = 0; q < 4; q++) {
        const u0 = -1 + q / 2;
        const u1 = -1 + (q + 1) / 2;
        quadO(pos, at(u0 * h0, t0), at(u1 * h0, t0), at(u1 * h1, t1), at(u0 * h1, t1), ref, 0.6);
      }
    }
    // 筒瓦垄：与坡向平行，到垂脊处截断
    const hwE = apE * tn;
    const cnt = Math.max(1, Math.round((2 * hwE) / tile));
    const step = (2 * hwE) / cnt;
    for (let i = 0; i < cnt; i++) {
      const s = -hwE + (i + 0.5) * step;
      const tMax = Math.min(1, (apE - Math.abs(s) / tn) / Math.max(1e-4, apE - apT));
      if (tMax < 0.1) continue;
      const w = step * 0.3;
      for (let j = 0; j < M; j++) {
        const t0 = (j / M) * tMax;
        const t1 = ((j + 1) / M) * tMax;
        quadO(pos, at(s - w, t0), at(s, t0, 0.075), at(s, t1, 0.075), at(s - w, t1), [nx - tx, 1, nz - tz], 0.86);
        quadO(pos, at(s, t0, 0.075), at(s + w, t0), at(s + w, t1), at(s, t1, 0.075), [nx + tx, 1, nz + tz], 1.0);
      }
      triO(pos, at(s - w, 0), at(s + w, 0), at(s, 0, 0.075), [nx, 0, nz], 0.9); // 勾头
    }
    // 檐口的一道封檐
    for (let q = 0; q < 4; q++) {
      const u0 = (-1 + q / 2) * hwE;
      const u1 = (-1 + (q + 1) / 2) * hwE;
      quadO(pos, at(u0, 0, -0.1), at(u1, 0, -0.1), at(u1, 0), at(u0, 0), [nx, 0, nz], 0.5);
    }
    // 垂脊：沿多边形的角线
    const av = a0 + (k / n) * Math.PI * 2;
    const cx = Math.cos(av);
    const cz = Math.sin(av);
    const hip = (t, side, lift) => {
      const rr = r + (topR - r) * t;
      return [cx * rr - cz * side, rise * prof(t) + curl * (1 - t) * (1 - t) + lift, cz * rr + cx * side];
    };
    for (let j = 0; j < M; j++) {
      const t0 = j / M;
      const t1 = (j + 1) / M;
      quadO(hp, hip(t0, -0.09, 0), hip(t0, 0, 0.17), hip(t1, 0, 0.17), hip(t1, -0.09, 0), [cx + cz, 1, cz - cx], 1);
      quadO(hp, hip(t0, 0, 0.17), hip(t0, 0.09, 0), hip(t1, 0.09, 0), hip(t1, 0, 0.17), [cx - cz, 1, cz + cx], 1);
    }
    triO(hp, hip(0, -0.09, 0), hip(0, 0.09, 0), hip(0, 0, 0.17), [cx, 0, cz], 1);
  }
  const mk = (arr, colors) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  };
  // 檐底：一张朝下的多边形
  const sf = [];
  for (let k = 0; k < n; k++) {
    const a = a0 + (k / n) * Math.PI * 2;
    const c = a0 + ((k + 1) / n) * Math.PI * 2;
    sf.push(0, -0.1, 0, Math.cos(a) * r, -0.1, Math.sin(a) * r, Math.cos(c) * r, -0.1, Math.sin(c) * r);
  }
  return { tiles: mk(pos, col), hips: withColor(mk(hp)), soffit: mk(sf) };
}

/** 正 n 边形的一圈顶点 [x, z] */
export const ringOf = (R, n, a0 = 0) => Array.from({ length: n }, (_, i) => [Math.cos(a0 + (i / n) * Math.PI * 2) * R, Math.sin(a0 + (i / n) * Math.PI * 2) * R]);

/** 把一条中线加宽成一条带子（溪流）：返回一圈轮廓和两岸的点 */
export function ribbon(pts, w) {
  const left = [];
  const right = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const c = pts[Math.min(pts.length - 1, i + 1)];
    let dx = c[0] - a[0];
    let dz = c[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    left.push([pts[i][0] - (dz * w) / 2, pts[i][1] + (dx * w) / 2]);
    right.push([pts[i][0] + (dz * w) / 2, pts[i][1] - (dx * w) / 2]);
  }
  return { outline: [...left, ...right.slice().reverse()], left, right };
}

// 池沿的剖面（与海晏堂几个小喷泉池同一式）
export const RIM = [[0.5, 0], [0.5, 0.1], [0.43, 0.15], [0.43, 0.46], [0.5, 0.52], [0.5, 0.62], [-0.03, 0.62], [-0.03, 0.52], [0.03, 0.46], [0.03, 0]];

export function buildWestGardens(pieces) {
  const G = (key, f) => pieces.geo(key, f);
  const WATER = L.pool.water; // 与别处的水面同高（共用一张倒影）
  const out = { waters: [], pool: [] };
  const need = (k) =>
    pieces.geo(k, () => {
      throw new Error('几何体 ' + k + ' 应当已由前面的搭建步骤建好');
    });
  const gCone = need('topiary-cone');
  const gBalls = need('topiary-balls');
  const gPlanter = need('planter');
  const gCrest = need('yyg-door-crest');
  // 驳岸的山石：圆头圆脑的大卵石（现成的 rock-N 是碎石块，棱角分明，当驳岸石太假）
  const rocks = [0, 1, 2].map((k) =>
    G(`bank-rock-${k}`, () => {
      const g = new THREE.SphereGeometry(1, 10, 6);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        const z = p.getZ(i);
        const n = 1 + 0.2 * Math.sin(x * 2.3 + k * 1.7) * Math.cos(z * 2.9 - k) + 0.13 * Math.sin(y * 4.1 + x * 3.3 + k * 2.2) + 0.08 * Math.cos(z * 5.7 + y * 2.1);
        p.setXYZ(i, x * n, Math.max(-0.25, y * n * 0.72), z * n);
      }
      g.deleteAttribute('uv');
      g.computeVertexNormals();
      return g;
    }),
  );
  const gLat = G('lattice-unit', () => latticeGeo(5, 8));
  const gLatWide = G('lattice-wide', () => latticeGeo(8, 3));
  const PLAT = new THREE.Color(0.6, 0.54, 0.44); // 台阶顶上平台的铺面：压暗、偏暖（隔着二层的窗看是一大片，不能白得像没贴图）
  const floorTint = new THREE.Color(0.42, 0.5, 0.5);

  for (const g of ['fwg-base', 'fwg-wall', 'fwg-order', 'fwg-roof', 'fwg-top', 'zhu', 'zhu-roof', 'yql-wall', 'yql-order', 'yql-roof', 'yql-top']) pieces.patina(g, 0.2);
  pieces.phase('fwg-base', 0.2, 0.38);
  pieces.phase('fwg-wall', 0.3, 0.6);
  pieces.phase('fwg-order', 0.32, 0.6);
  pieces.phase('fwg-roof', 0.56, 0.78);
  pieces.phase('fwg-top', 0.7, 0.88);
  pieces.phase('fwg-rubble', 0.01, 0.15);
  pieces.phase('zhu', 0.36, 0.64);
  pieces.phase('zhu-roof', 0.58, 0.8);
  pieces.phase('yql-wall', 0.3, 0.58);
  pieces.phase('yql-order', 0.34, 0.62);
  pieces.phase('yql-roof', 0.56, 0.78);
  pieces.phase('yql-top', 0.7, 0.88);
  pieces.phase('yql-rubble', 0.01, 0.15);

  const green = { mat: 'hedge', group: 'garden', fate: 'rise' };
  const potted = (b, x, z, kind = 'cone', s = 1) => {
    b.add(gPlanter, { x, z, s, mat: 'marble', group: 'planter', fate: 'pop' });
    b.add(kind === 'ball' ? gBalls : gCone, { x, y: 0.72 * s, z, s, ...green });
  };
  // 一座矩形的中式屋顶（庑殿或攒尖），按尺寸共享几何体
  const roofOn = (bb, key, spec, { y = 0, x = 0, z = 0, tiles = 'tileGreen', hips = 'glazeYellow', group, ridgeMat = null }) => {
    let made = null;
    const get = () => (made ||= tiledRoof(spec));
    const o = { x, y, z, fate: 'rise', ...(group ? { group } : {}) };
    bb.add(G(`${key}-soffit`, () => get().soffit), { ...o, mat: 'soffit' });
    bb.add(G(`${key}-tiles`, () => get().tiles), { ...o, mat: tiles, order: 0.8 });
    bb.add(G(`${key}-hips`, () => get().hips), { ...o, mat: hips, order: 0.9 });
    const hasRidge = !(spec.topW > 0 && spec.topD > 0);
    if (hasRidge) bb.add(G(`${key}-ridge`, () => get().ridge), { ...o, mat: ridgeMat || (spec.topW > 0 ? hips : 'gold'), order: 1, ...(spec.topW > 0 ? {} : { fate: 'pop' }) });
  };

  // ====================================================================== 方外观
  {
    const F = L.fwg;
    pieces.zone('fwg', { cx: F.x, cz: F.z - 3, rx: 15, rz: 10 });
    const root = new Builder(pieces, { mat: 'marble', group: 'fwg-order', zone: 'fwg', seed: 1760, lostAs: 'pop', region: 'fwg' });
    root.at({ x: F.x, z: F.z }, (b) => {
      // 【遗址】面阔三间、柱距 4.4 米（残柱在中轴两侧 2.2、6.6 米处），前后两排柱相距八米多。
      // 【推定】层高：按画上"柱距 : 檐口高"的比例，下层 3.4 米、上层 3.6 米
      const ST = 0.4;
      const GH = 3.4;
      const UH = 3.6;
      const HW = 6.8;
      const D = 8.8;
      const Y1 = ST + GH;
      const Y2 = Y1 + UH;
      const OUT = [[-HW, 0], [HW, 0], [HW, -D], [-HW, -D]];
      const along = (i, y, fn) => {
        const a = OUT[i];
        const c = OUT[(i + 1) % 4];
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
        b.at({ x: a[0], y, z: a[1], ry: yawOf(c[0] - a[0], c[1] - a[1]) }, (bb) => fn(bb, len, i));
      };

      // ---- 台明：今天还剩一部分条石
      for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 5; j++) {
          const sw = (2 * HW + 1.2) / 8;
          const sd = (D + 1.2) / 5;
          b.box(sw - 0.014, ST, sd - 0.014, { x: -HW - 0.6 + (i + 0.5) * sw, z: 0.6 - (j + 0.5) * sd, mat: 'stone', group: 'fwg-base', fate: [0.55, 0.15], old: true, sink: 0.1 });
        }
      }
      // ---- 下层：条石墙
      for (let i = 0; i < 4; i++) {
        along(i, ST, (bb, len) => bb.wall(len, GH, 0.55, { x: len / 2, z: -0.275, mat: 'stone', group: 'fwg-wall', course: GH / 8, block: 1.05, ruin: { h: 0.25, vary: 0.3, debris: 0.12 } }));
      }
      // ---- 分节方石柱：下层八根（前后各四），今天大半还立着 —— 这是方外观遗址最好认的样子
      const gPierG = G('fwg-pier-g', () => bandedPier(0.8, GH));
      const gPierU = G('fwg-pier-u', () => bandedPier(0.74, UH - 0.9));
      const pierFate = { '-6.6,f': 'survive', '-2.2,f': 'survive', '2.2,f': 'survive', '6.6,f': 'survive', '-6.6,b': 'survive', '-2.2,b': 'debris', '2.2,b': 'survive', '6.6,b': 'survive' };
      const upFate = { '-6.6,f': 'survive', '2.2,b': 'survive', '6.6,f': 'debris', '-2.2,f': 'debris' };
      for (const x of [-6.6, -2.2, 2.2, 6.6]) {
        for (const side of ['f', 'b']) {
          const z = side === 'f' ? 0.16 : -D - 0.16;
          const k = `${x},${side}`;
          b.add(gPierG, { x, y: ST, z, fate: pierFate[k], lean: 0.012 * (x > 0 ? 1 : -1), dirt: 0.5 });
          b.add(gPierU, { x, y: Y1, z, fate: upFate[k] || 'pop', lean: 0.012 * (x > 0 ? 1 : -1), dirt: 0.5, group: 'fwg-wall' });
        }
      }
      // ---- 门廊：两根方石柱托着二层的平台
      for (const s of [-1, 1]) b.add(gPierG, { x: s * 2.2, y: 0, z: 2.25, sy: Y1 / GH - 0.065, fate: s < 0 ? 'survive' : 'debris', lean: 0.02, dirt: 0.5 });
      for (let k = 0; k < 3; k++) b.box(5.6 + k * 0.5, 0.14, 0.42, { y: ST - (k + 1) * 0.134, z: 2.85 + (k + 0.5) * 0.36, mat: 'stone', group: 'fwg-base', fate: [0.4, 0.2] });
      b.box(5.2, ST, 2.4, { z: 1.7, mat: 'stone', group: 'fwg-base', fate: [0.5, 0.2] });
      // 正门：券门，门头一只蚌壳式的冠饰
      const mk = (w, h, door) => ({
        sur: G(`fwg-sur-${w}-${h}`, () => carvedSurroundGeo(w, h, 0.3, 0.3)),
        glass: G(`fwg-glass-${w}-${h}`, () => archGlassGeo(w, h)),
        mun: G(`fwg-mun-${w}-${h}-${door}`, () => muntinGeo(w, h, 0.36, door)),
      });
      const opening = (bb, d, x, y, z = 0) => {
        bb.add(d.glass, { x, y, z: z + 0.05, mat: 'glass', group: 'fwg-wall', fate: 'rise' });
        bb.add(d.mun, { x, y, z: z + 0.1, mat: 'marble', group: 'fwg-wall', fate: 'rise' });
        bb.add(d.sur, { x, y, z, mat: 'marbleRelief', group: 'fwg-order', fate: [0, 0.3] });
      };
      const dDoor = mk(1.7, 2.9, true);
      const dWin = mk(1.5, 2.5, false);
      opening(b, dDoor, 0, ST, 0);
      b.add(gCrest, { x: 0, y: ST + 2.9 + 0.3, z: 0.22, s: 0.5, group: 'fwg-top', fate: 'pop' });
      // 两次间各一只竖椭圆窗
      const gOvalF = G('fwg-oval-frame', () => {
        const ring = new THREE.TorusGeometry(1, 0.14, 6, 28);
        ring.scale(0.56, 0.86, 0.9);
        return ring;
      });
      const gOvalP = G('fwg-oval-pane', () => {
        const c = new THREE.CircleGeometry(1, 28);
        c.scale(0.56, 0.86, 1);
        return c;
      });
      // 椭圆窗的窗棂：两竖三横（没有它，一块深色玻璃远看是个黑洞）
      const gOvalM = G('fwg-oval-mun', () => {
        const bars = [];
        for (const x of [-0.19, 0.19]) { const h = 2 * 0.86 * Math.sqrt(1 - (x / 0.56) ** 2); const g = new THREE.BoxGeometry(0.045, h, 0.05); g.translate(x, 0, 0); bars.push(g); }
        for (const y of [-0.43, 0, 0.43]) { const w = 2 * 0.56 * Math.sqrt(1 - (y / 0.86) ** 2); const g = new THREE.BoxGeometry(w, 0.045, 0.05); g.translate(0, y, 0); bars.push(g); }
        return merge(bars);
      });
      for (const s of [-1, 1]) {
        b.add(gOvalM, { x: s * 4.4, y: ST + 1.9, z: 0.06, mat: 'marble', group: 'fwg-wall', fate: 'rise' });
        b.add(gOvalP, { x: s * 4.4, y: ST + 1.9, z: 0.03, mat: 'glass', group: 'fwg-wall', fate: 'rise' });
        b.add(gOvalF, { x: s * 4.4, y: ST + 1.9, z: 0.06, group: 'fwg-order', fate: [0, 0.3] });
      }
      // 下层檐口
      b.add(G('fwg-cornice-g', () => sweep(corniceProfile(0.4, 0.26), OUT, { closed: true })), { y: Y1 - 0.4, group: 'fwg-wall', fate: 'rise', order: 0.95 });

      // ---- 二层的外廊：正面一道窄廊，门廊上方凸出一个平台；东西两头接弧形台阶的落脚处
      const GX = HW + 1.4; // 外廊外缘
      b.box(2 * GX, 0.22, 1.5, { y: Y1 - 0.22, z: 0.75, group: 'fwg-wall', fate: 'rise' });
      b.box(6.4, 0.22, 1.5, { y: Y1 - 0.22, z: 2.15, group: 'fwg-wall', fate: 'rise' });
      for (let x = -GX + 0.5; x <= GX - 0.4; x += 1.55) if (Math.abs(x) > 3.3) b.box(0.28, 0.34, 1.2, { x, y: Y1 - 0.56, z: 0.75, group: 'fwg-top', fate: 'pop' });
      for (const s of [-1, 1]) {
        // 两侧的实心墙垛（上面是台阶到顶后的平台）
        b.at({ x: s * (HW + 0.7), y: 0, z: -2.85, ry: Math.PI / 2 }, (bb) => bb.wall(8.7, Y1 - 0.22, 1.4, { mat: 'stone', group: 'fwg-wall', course: (Y1 - 0.22) / 8, block: 1.1, ruin: { h: 0.3, vary: 0.3, debris: 0.1 } }));
        b.box(1.4, 0.22, 8.7, { x: s * (HW + 0.7), y: Y1 - 0.22, z: -2.85, mat: 'paving', tint: PLAT, group: 'fwg-wall', fate: 'rise' }); // 平台面铺条石（从二层东西窗里看出去正对着它）
      }
      const rail = { y: Y1, bay: 1.7, group: 'fwg-top', fate: [0, 0.03] };
      const ex = GX - 0.17;
      balustrade(b, [[HW + 0.1, -7.05], [ex, -7.05], [ex, -5.9]], rail);
      balustrade(b, [[ex, -3.5], [ex, 1.33], [3.03, 1.33], [3.03, 2.73], [-3.03, 2.73], [-3.03, 1.33], [-ex, 1.33], [-ex, -3.5]], rail);
      balustrade(b, [[-ex, -5.9], [-ex, -7.05], [-HW - 0.1, -7.05]], rail);
      const gUrnS = G('fwg-urn', () => urn(0.8, 0.24));
      for (const s of [-1, 1]) b.add(gUrnS, { x: s * 3.03, y: Y1 + 1.36, z: 2.73, group: 'fwg-top', fate: 'pop' });

      // ---- 上层：抹灰墙，三面开券窗
      for (let i = 0; i < 4; i++) along(i, Y1, (bb, len) => bb.box(len, UH, 0.5, { x: len / 2, z: -0.3, mat: 'plaster', group: 'fwg-wall', fate: 'rise' }));
      const winY = Y1 + 0.5;
      along(0, 0, (bb, len) => [-4.4, 0, 4.4].forEach((dx) => {
        opening(bb, dWin, len / 2 + dx, winY, -0.05);
        bb.add(gCrest, { x: len / 2 + dx, y: winY + 2.5 + 0.18, z: 0.12, s: 0.42, group: 'fwg-top', fate: 'pop' });
      }));
      for (const i of [1, 3]) along(i, 0, (bb, len) => [-2.2, 2.2].forEach((dx) => opening(bb, dWin, len / 2 + dx, winY, -0.05)));
      along(2, 0, (bb, len) => [-4.4, 0, 4.4].forEach((dx) => opening(bb, dWin, len / 2 + dx, winY, -0.05)));
      const ENT = [[0, 0], [0.05, 0], [0.05, 0.14], [0.09, 0.14], [0.09, 0.3], [0.04, 0.32], [0.04, 0.56], [0.1, 0.6], [0.16, 0.68], [0.3, 0.76], [0.38, 0.84], [0.38, 0.9], [0, 0.9]];
      b.add(G('fwg-entab', () => sweep(ENT, OUT, { closed: true })), { y: Y2 - 0.9, group: 'fwg-wall', fate: 'rise', order: 0.96 });

      // ---- 室内（构件见 interior.js）
      // 【文献·二手转引，未注档案号】：棚顶连墙满画西洋通景画；楼上东西墙四扇玻璃挂屏，贴王致诚画的人物绢画；
      //   楼下明间一面大玻璃镜，东间有西洋借光镜和"龙凤水法"，西间墙上挂郎世宁仿画的"西洋毯"；
      //   两块圆形白石的阿拉伯文碑，径四尺（约 1.3 米），嵌在室内墙上（碑佚，二十世纪初有照片；碑文这里没有刻）。
      // 照这些做的：天花画天、楼上东西墙四幅挂屏、楼下正中的大镜、西墙的挂毯、墙上两块圆碑。
      // 没有做：借光镜和龙凤水法（不知道是什么样子）。我定的：圆碑嵌在楼下后墙大镜两旁、宝座在楼上后墙正中（每座西洋楼都有宝座 —— 晁俊秀信）。
      // "为容妃改作清真寺"是传说（MIT Visualizing Cultures 称 legend）：没有查到任何礼拜陈设的记载，所以不摆礼拜用的东西。
      {
        const I = interiorKit(pieces, 'fwg-wall', 'fwgIn');
        const IX = HW - 0.6;
        const Z0 = -D + 0.6;
        const Z1 = -0.6;
        const ZC = -D / 2;
        const ls = (side, xs, w, h, sill) => xs.map((at) => ({ side, at, w, h, sill }));
        const GREEN = I.C(0.9, 1.04, 0.94);
        I.room(b, { x0: -IX, x1: IX, z0: Z0, z1: Z1, y: ST, h: GH, floor: 'stone', dado: 0, wall: GREEN, tongjing: true, lights: [{ side: 's', at: 0, w: 1.7, h: 2.9 }, ...ls('s', [-4.4, 4.4], 1.1, 1.7, 1.05)] });
        I.mirror(b, { x: 0, y: ST + 0.5, z: Z0 + 0.06, w: 1.7, h: 2.2 });
        I.table(b, { x: 0, y: ST, z: Z0 + 0.5, w: 1.9, d: 0.55, marble: true });
        for (const s of [-1, 1]) {
          I.roundStele(b, { x: s * 3.4, y: ST + 1.75, z: Z0 + 0.04 });
          I.vase(b, { x: s * 5.5, y: ST, z: Z0 + 0.7 });
          I.torchere(b, { x: s * 1.5, y: ST, z: Z0 + 0.6 });
          I.chandelier(b, { x: s * 3.2, y: ST + GH, z: ZC, s: 0.8, drop: 0.95, rose: false });
        }
        I.hanging(b, { x: -IX + 0.06, y: ST + 0.7, z: ZC, ry: Math.PI / 2, w: 3.2, h: 2.0 }); // 西间墙上的"西洋毯"
        I.clock(b, { x: IX - 0.45, y: ST, z: ZC, ry: -Math.PI / 2 });
        I.carpet(b, { x: 0, y: ST, z: ZC + 0.6, w: 3.4, d: 5.2 });
        // 楼上
        I.room(b, { x0: -IX, x1: IX, z0: Z0, z1: Z1, y: Y1, h: UH, slab: 0.1, dado: 0.8, wall: GREEN, tongjing: true, lights: [...ls('s', [-4.4, 0, 4.4], 1.5, 2.5, 0.5), ...ls('n', [-4.4, 4.4], 1.5, 2.5, 0.5), ...ls('e', [ZC - 2.2, ZC + 2.2], 1.5, 2.5, 0.5), ...ls('w', [ZC - 2.2, ZC + 2.2], 1.5, 2.5, 0.5)] });
        I.throne(b, { x: 0, y: Y1, z: Z0 + 2.1 });
        I.carpet(b, { x: 0, y: Y1, z: ZC + 2.0, w: 3.6, d: 3.2, tint: I.C(0.2, 0.36, 0.3) });
        for (const s of [-1, 1]) {
          I.chandelier(b, { x: s * 3.6, y: Y1 + UH, z: ZC + 0.6, s: 0.75, drop: 1.0, rose: false });
          // 东西墙：两窗之间并排两幅挂屏（一面墙两幅，共四幅）
          for (const dz of [-0.72, 0.72]) I.tapestry(b, { x: s * (IX - 0.06), y: Y1 + 1.15, z: ZC + dz, ry: (-s * Math.PI) / 2, w: 0.95, h: 1.6, art: 100 + (s > 0 ? 0 : 2) + (dz > 0 ? 1 : 0) }); // 绢地半身像，四扇各不相同
          I.curio(b, { x: s * 5.2, y: Y1, z: Z1 - 0.7, ry: Math.PI, kind: s > 0 ? 0 : 3 });
          I.chair(b, { x: s * 3.0, y: Y1, z: Z1 - 0.7, ry: Math.PI });
        }
      }
      // ---- 屋顶：重檐庑殿（画上是中式的瓦顶，脊上、角上立着西洋卷草式的脊饰）。瓦的颜色画上看不出 —— 绿瓦黄剪边是我定的
      b.at({ y: Y2, z: -D / 2, group: 'fwg-roof' }, (bb) => {
        const bx = HW + 0.1;
        const bz = D / 2 + 0.1;
        bb.box(bx * 2, 0.42, bz * 2, { mat: 'wood', fate: 'rise' });
        bb.add(G('fwg-band-low', () => paintedBand(bx * 2 + 0.04, bz * 2 + 0.04, 0.36)), { y: 0.03, mat: 'caihua', fate: 'rise', order: 0.5 });
        bb.box(bx * 2 - 0.1, 0.76, bz * 2 - 0.1, { y: 0.42, mat: 'wood', fate: 'rise' }); // 斗栱背后的垫拱板，一直顶到檐底
        bracketRing(bb, G, bx, bz, 0.42, 21, 13);
        roofOn(bb, 'fwg-low', { w: 2 * HW + 3.0, d: D + 3.0, topW: 2 * HW - 0.8, topD: D - 0.8, rise: 0.85, tile: 0.34, rows: 5, seed: 31 }, { y: 0.8 });
        bb.box(2 * HW - 1.0, 1.25, D - 1.0, { y: 1.4, mat: 'wood', fate: 'rise' });
        bb.add(G('fwg-band-up', () => paintedBand(2 * HW - 0.96, D - 0.96, 0.36)), { y: 2.26, mat: 'caihua', fate: 'rise', order: 0.6 });
        bb.box(2 * HW - 1.1, 0.52, D - 1.1, { y: 2.65, mat: 'wood', fate: 'rise' });
        bracketRing(bb, G, HW - 0.5, D / 2 - 0.5, 2.65, 17, 11);
        roofOn(bb, 'fwg-up', { w: 2 * HW + 1.0, d: D + 1.0, topW: 5.4, topD: 0, rise: 2.1, tile: 0.34, rows: 9, seed: 33 }, { y: 3.03 });
        // 脊饰：正脊正中一组、两端各一、上檐四角各一
        const top = 3.03 + 2.1;
        bb.add(gCrest, { y: top + 0.1, s: 0.62, mat: 'gold', group: 'fwg-top', fate: 'pop', order: 1 });
        for (const s of [-1, 1]) bb.add(gCrest, { x: s * 2.75, y: top + 0.05, ry: Math.PI / 2, s: 0.4, mat: 'gold', group: 'fwg-top', fate: 'pop', order: 1 });
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) bb.add(gCrest, { x: sx * (HW + 0.3), y: 3.03 + 0.42, z: sz * (D / 2 + 0.3), ry: Math.atan2(sx, sz), s: 0.3, mat: 'gold', group: 'fwg-top', fate: 'pop', order: 1 });
      });

      // ---- 两侧的弧形台阶（【遗址】东侧墙基是一道四分之一圆弧，离中轴 9.5–14.5 米；【铜版画】台阶从前方外侧起步，绕到楼的两肋上二层）
      const NS = 24;
      const SR = 5.0;
      const SWD = 2.2;
      const wallTop = (th) => (Y1 * th) / (Math.PI / 2) + 0.95;
      for (const s of [-1, 1]) {
        const cx = s * GX;
        const cz = 0.3;
        for (let i = 0; i < NS; i++) {
          const th = (((i + 0.5) / NS) * Math.PI) / 2;
          b.box(SWD, ((i + 1) / NS) * Y1, ((SR + SWD / 2) * (Math.PI / 2)) / NS + 0.03, {
            x: cx + s * SR * Math.cos(th), z: cz - SR * Math.sin(th), ry: s > 0 ? th : Math.PI - th,
            mat: 'stone', group: 'fwg-base', fate: i < 3 ? [0.6, 0.2] : [0, 0.12], plain: true,
          });
        }
        for (const [k, rr] of [['o', SR + SWD / 2 + 0.15], ['i', SR - SWD / 2 - 0.15]]) {
          b.add(G(`fwg-stair-wall-${k}-${s}`, () => arcWall(rr, 0.3, 16, wallTop, { mirror: s < 0 })), { x: cx, z: cz, group: 'fwg-wall', fate: 'rise' });
          b.add(G(`fwg-stair-cope-${k}-${s}`, () => arcWall(rr, 0.46, 16, (th) => wallTop(th) + 0.12, { y0: wallTop, mirror: s < 0 })), { x: cx, z: cz, group: 'fwg-top', fate: 'rise' });
          // 起步处的望柱和石瓶
          b.box(0.56, 1.3, 0.56, { x: cx + s * rr, z: cz + 0.36, group: 'fwg-order', fate: [0.2, 0.3] });
          b.add(gUrnS, { x: cx + s * rr, y: 1.3, z: cz + 0.36, group: 'fwg-top', fate: 'pop' });
        }
        // 外侧墙的墙基：东侧那道今天还在
        b.add(G(`fwg-stair-foot-${s}`, () => arcWall(SR + SWD / 2 + 0.15, 0.6, 14, () => 0.32, { mirror: s < 0 })), { x: cx, z: cz, mat: 'stone', group: 'fwg-base', fate: s > 0 ? 'survive' : 'rise', old: true, sink: 0.08, dirt: 0.9 });
      }

      // ---- 门前的弧形水沟和桥（【遗址】水沟在桥下离中轴最远，往东西两头向北弯；桥宽约 4.3 米、长约 8 米）
      const MR = 37;
      const MW = 2.5;
      const MZ = 8.5 - MR;
      const MA = 0.9;
      const MN = 30;
      const mp = (r, a) => [r * Math.sin(a), MZ + r * Math.cos(a)];
      const moat = [];
      for (let i = 0; i <= MN; i++) moat.push(mp(MR + MW, -MA + (2 * MA * i) / MN));
      for (let i = MN; i >= 0; i--) moat.push(mp(MR - MW, -MA + (2 * MA * i) / MN));
      // 沟底分成西、中、东三段，各归各的一小片（整条六十米长的一块会把这一片的包围球撑大）
      for (let j = 0; j < 3; j++) {
        const part = [];
        for (let i = j * 10; i <= j * 10 + 10; i++) part.push(mp(MR + MW, -MA + (2 * MA * i) / MN));
        for (let i = j * 10 + 10; i >= j * 10; i--) part.push(mp(MR - MW, -MA + (2 * MA * i) / MN));
        b.add(G(`fwg-moat-floor-${j}`, () => flatShape(part, 0.04)), { mat: 'paving', group: 'fwg-base', fate: 'rise', order: 0, noShadow: true, tint: floorTint, region: ['fwgW', 'fwg', 'fwgE'][j] });
      }
      out.waters.push({ outline: moat.map(([x, z]) => [F.x + x, F.z + z]), level: WATER, floor: 0.05 });
      for (const rr of [MR + MW + 0.21, MR - MW - 0.21]) {
        const arc = 2 * MA * rr;
        const n = Math.round(arc / 1.2);
        for (let k = 0; k < n; k++) {
          const a = -MA + ((k + 0.5) / n) * 2 * MA;
          const [x, z] = mp(rr, a);
          if (Math.abs(x) < 2.3) continue; // 桥下
          b.box(arc / n - 0.012, 0.52, 0.42, { x, z, ry: yawOf(Math.cos(a), -Math.sin(a)), group: 'fwg-base', fate: [Math.abs(x) < 24 && x > -6 ? 0.6 : 0.15, 0.1], old: true, sink: 0.12, region: x > 11 ? 'fwgE' : x < -11 ? 'fwgW' : 'fwg' });
        }
      }
      for (const s of [-1, 1]) {
        const [x, z] = mp(MR, s * MA);
        b.box(2 * MW + 0.84, 0.52, 0.42, { x: x + s * 0.21 * Math.cos(MA), z: z - 0.21 * Math.sin(MA), ry: yawOf(Math.sin(s * MA), Math.cos(MA)), group: 'fwg-base', fate: 'rise', region: s > 0 ? 'fwgE' : 'fwgW' });
      }
      // 桥：石梁平桥，两头各两步台阶
      const BZ0 = 4.9;
      const BZ1 = 12.1;
      for (let k = 0; k < 4; k++) b.box(4.3, 0.34, 1.78, { y: 0.5, z: BZ0 + 0.9 + k * 1.8, mat: 'stone', group: 'fwg-base', fate: 'survive', old: true, sink: 0.12, dirt: 0.8 });
      for (const z of [5.15, 6.7, 8.5, 10.3, 11.85]) b.box(4.3, 0.5, 0.5, { z, mat: 'stone', group: 'fwg-base', fate: 'survive', old: true, sink: 0.1 });
      for (const [z, d] of [[BZ0, -1], [BZ1, 1]]) {
        b.box(4.3, 0.56, 0.42, { z: z + d * 0.21, mat: 'stone', group: 'fwg-base', fate: [0.5, 0.2] });
        b.box(4.3, 0.28, 0.42, { z: z + d * 0.63, mat: 'stone', group: 'fwg-base', fate: [0.5, 0.2] });
      }
      for (const s of [-1, 1]) balustrade(b, [[s * 1.98, BZ0 + 0.05], [s * 1.98, BZ1 - 0.05]], { y: 0.84, bay: 1.75, group: 'fwg-top', fate: [0, 0.05] });
      // 桥头向两边撇开的卷草扶手（画上桥的两头各有一对，末端卷成一个大涡卷）
      const gVolute = G('fwg-volute', () => {
        const disc = new THREE.CylinderGeometry(0.52, 0.52, 0.3, 20);
        disc.rotateX(Math.PI / 2);
        disc.translate(0, 0.52, 0);
        const eye = new THREE.CylinderGeometry(0.2, 0.2, 0.42, 14);
        eye.rotateX(Math.PI / 2);
        eye.translate(0, 0.52, 0);
        const ringG = new THREE.TorusGeometry(0.4, 0.07, 6, 22);
        const r2 = ringG.clone();
        ringG.translate(0, 0.52, 0.16);
        r2.translate(0, 0.52, -0.16);
        return merge([disc, eye, ringG, r2]);
      });
      for (const [z0, dir] of [[BZ1 + 0.9, 1], [BZ0 - 0.9, -1]]) {
        for (const s of [-1, 1]) {
          const P0 = [s * 2.0, z0];
          // 靠楼的那一头收短一点：照南头的尺寸撇出去，涡卷正好顶到楼的墙根上，像靠墙立着一个圆环
          const P1 = dir > 0 ? [s * 2.5, z0 + dir * 2.2] : [s * 2.4, z0 + dir * 1.3];
          const P2 = dir > 0 ? [s * 5.0, z0 + dir * 3.2] : [s * 4.0, z0 + dir * 1.9];
          const at = (t) => [(1 - t) * (1 - t) * P0[0] + 2 * t * (1 - t) * P1[0] + t * t * P2[0], (1 - t) * (1 - t) * P0[1] + 2 * t * (1 - t) * P1[1] + t * t * P2[1]];
          for (let k = 0; k < 5; k++) {
            const p = at(k / 5);
            const q = at((k + 1) / 5);
            const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
            b.box(len + 0.04, 0.95 - k * 0.09, 0.3, { x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, ry: yawOf(q[0] - p[0], q[1] - p[1]), group: 'fwg-top', fate: [0, 0.1] });
          }
          const e = at(1);
          const d = at(0.9);
          b.add(gVolute, { x: e[0], z: e[1], ry: yawOf(e[0] - d[0], e[1] - d[1]), group: 'fwg-top', fate: [0, 0.2] });
        }
      }

      // ---- 甬路上的两座八角亭（【遗址】东边那座的圆台基还在；【铜版画】西边画着一座重檐的亭子，东边只露出带栏杆的台基 —— 我按对称两边都立了亭子）
      const gPavBase = G('fwg-pav-base', () => {
        const g = new THREE.CylinderGeometry(4.6, 4.85, 0.9, 8);
        g.rotateY(Math.PI / 8);
        g.translate(0, 0.45, 0);
        return g;
      });
      const pr1 = () => polyRoof({ n: 8, r: 4.15, topR: 2.5, rise: 0.75, tile: 0.3 });
      const pr2 = () => polyRoof({ n: 8, r: 3.25, topR: 0, rise: 2.0, tile: 0.28 });
      const gDrum = G('fwg-pav-drum', () => {
        const g = new THREE.CylinderGeometry(2.4, 2.4, 1.0, 8);
        g.rotateY(Math.PI / 8);
        g.translate(0, 0.5, 0);
        return g;
      });
      const gFinial = G('fwg-pav-finial', () => lathe([[0, 0], [0.34, 0], [0.36, 0.12], [0.2, 0.22], [0.16, 0.4], [0.3, 0.62], [0.36, 0.86], [0.26, 1.08], [0.1, 1.2], [0.07, 1.42], [0.12, 1.5], [0, 1.62]], 12));
      const pavilion = (px, pz, baseFate) =>
        b.at({ x: px, z: pz, region: px > 0 ? 'fwgE' : 'fwgW' }, (bb) => {
          bb.add(gPavBase, { mat: 'stone', group: 'fwg-base', fate: baseFate, old: true, sink: 0.3, dirt: 0.85 });
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            for (let st = 0; st < 3; st++) bb.box(2.2, 0.3 * (3 - st), 0.34, { x: Math.sin(a) * (4.75 + st * 0.34), z: Math.cos(a) * (4.75 + st * 0.34), ry: a, mat: 'stone', group: 'fwg-base', fate: 'rise' });
          }
          const v = ringOf(4.3, 8, Math.PI / 8);
          for (let j = 0; j < 8; j += 2) balustrade(bb, [v[j], v[(j + 1) % 8]], { y: 0.9, bay: 1.7, lod: true, group: 'fwg-top', fate: [0, 0.02] });
          const pv = ringOf(2.95, 8, Math.PI / 8);
          for (let j = 0; j < 8; j++) {
            const a = Math.PI / 8 + (j / 8) * Math.PI * 2;
            bb.box(0.44, 3.3, 0.44, { x: pv[j][0], y: 0.9, z: pv[j][1], ry: -a, group: 'fwg-order', fate: 'rise' });
            const q = pv[(j + 1) % 8];
            const len = Math.hypot(q[0] - pv[j][0], q[1] - pv[j][1]);
            bb.box(len + 0.3, 0.6, 0.46, { x: (pv[j][0] + q[0]) / 2, y: 4.2, z: (pv[j][1] + q[1]) / 2, ry: yawOf(q[0] - pv[j][0], q[1] - pv[j][1]), group: 'fwg-wall', fate: 'rise' });
          }
          const roof = { group: 'fwg-roof', fate: 'rise' };
          bb.add(G('fwg-pav-r1-soffit', () => pr1().soffit), { y: 4.92, mat: 'wood', ...roof });
          bb.add(G('fwg-pav-r1-tiles', () => pr1().tiles), { y: 4.82, mat: 'glazeGreen', ...roof });
          bb.add(G('fwg-pav-r1-hips', () => pr1().hips), { y: 4.82, mat: 'glazeYellow', ...roof });
          bb.add(gDrum, { y: 5.35, mat: 'wood', ...roof });
          bb.add(G('fwg-pav-r2-soffit', () => pr2().soffit), { y: 6.4, mat: 'wood', ...roof });
          bb.add(G('fwg-pav-r2-tiles', () => pr2().tiles), { y: 6.3, mat: 'glazeGreen', ...roof, order: 0.8 });
          bb.add(G('fwg-pav-r2-hips', () => pr2().hips), { y: 6.3, mat: 'glazeYellow', ...roof, order: 0.9 });
          bb.add(gFinial, { y: 8.2, mat: 'gold', group: 'fwg-top', fate: 'pop', order: 1 });
        });
      pavilion(19, L.hyt.z - F.z, 'survive');
      pavilion(-19, L.hyt.z - F.z, 'rise');

      // ---- 盆栽：门前、桥头、亭子四周（画上到处是修剪成塔形的树）
      for (const s of [-1, 1]) {
        for (const x of [4.6, 8.4, 12.2]) potted(b, s * x, 3.3);
        potted(b, s * 3.4, 13.6, 'ball');
        b.at({ region: s > 0 ? 'fwgE' : 'fwgW' }, (bb) => {
          for (const [dx, dz] of [[-6.2, -2.6], [6.2, -2.6], [-6.2, 2.6], [6.2, 2.6]]) potted(bb, s * 19 + dx, L.hyt.z - F.z + dz * 1.6);
        });
      }
    });
    pieces.rubble(48, 'fwg', { seed: 17601, max: 1.2, group: 'fwg-rubble', region: 'fwg' });
  }

  // ====================================================================== 五竹亭
  {
    const Z = L.zhu;
    const root = new Builder(pieces, { mat: 'bamboo', group: 'zhu', seed: 1770, lostAs: 'pop', region: 'zhu', fate: 'rise' });
    root.at({ x: Z.x, z: Z.z }, (b) => {
      // 【铜版画】五座亭子用廊子连成一排：正中一座小的单檐，带门；两旁各一座重檐；两头各一座更大的重檐，向北凸出。
      // 亭、廊的四壁都是花格。【推定】各亭的大小和间距（按画上与花池的比例）、高度、竹子和瓦的颜色
      // 柱子一节一节的：放大《竹亭北面》看，每根柱子上隔半米左右一道竹节，柱身是亮的、竹节是一道深线
      // 两样柱子，节的高低错开（真竹子不会齐成一条线）
      const nodes = [[0.15, 0.32, 0.49, 0.66, 0.84], [0.08, 0.24, 0.41, 0.59, 0.76, 0.92]];
      const gCol = nodes.map((at, k) => G(`zhu-col-${k}`, () => {
        const pts = [];
        const ys = [0, ...at, 1];
        for (let i = 0; i < ys.length - 1; i++) for (const [t, r] of [[0, 0.126], [0.06, 0.116], [0.5, 0.111], [0.94, 0.116]]) pts.push(new THREE.Vector2(r, ys[i] + (ys[i + 1] - ys[i]) * t));
        pts.push(new THREE.Vector2(0.126, 1));
        return new THREE.LatheGeometry(pts, 10);
      }));
      const gNode = nodes.map((at, k) => G(`zhu-col-node-${k}`, () => merge([0.0001, ...at, 0.9999].map((y) => xf(new THREE.CylinderGeometry(0.131, 0.131, 0.012, 10, 1, true), { y })))));
      let turn = 0;
      const nodeTint = new THREE.Color(0.34, 0.27, 0.2);
      const post = (bb, o) => {
        const k = turn++ % 2;
        bb.add(gCol[k], o);
        bb.add(gNode[k], { ...o, tint: nodeTint, noShadow: true });
      };
      // 四壁的彩色玻璃花格：竹条一件、玻璃一件，按开间的大小各做一份（拉伸的话圆窗会变扁）
      const glazed = (bb, kind, w, h, tone, o) => {
        const key = `zhu-${kind.name}-${w.toFixed(2)}-${tone}`;
        const made = (part) => () => kind(w, h, tone)[part];
        bb.add(G(key + '-bars', made('bars')), o);
        bb.add(G(key + '-glass', made('glass')), { ...o, mat: 'glassColor' });
      };
      const BASE = 0.35;
      const CH = 2.9;
      const pav = (px, pz, S, dbl, doors) =>
        b.at({ x: px, z: pz }, (bb) => {
          bb.box(S + 1.3, BASE, S + 1.3, { mat: 'stone' });
          const h = S / 2;
          const bay = S / 3;
          for (let side = 0; side < 4; side++) {
            const a = (side * Math.PI) / 2; // 0：北面（-z），依次转
            bb.at({ ry: a }, (f) => {
              for (let k = 0; k < 3; k++) {
                const x = -h + (k + 0.5) * bay;
                post(f, { x: -h + k * bay, y: BASE, z: -h, sy: CH });
                if (k === 1 && doors.includes(side)) {
                  f.add(G(`zhu-lambrequin-${S}`, () => lambrequin(bay - 0.2)), { x, y: BASE + CH - 0.26 - 0.62, z: -h }); // 门：上沿一块垂花板
                  continue;
                }
                f.box(bay - 0.24, 0.62, 0.07, { x, y: BASE, z: -h });
                glazed(f, pavilionPanel, bay - 0.2, CH - 0.6 - 0.25, side % 2, { x, y: BASE + 0.6, z: -h });
              }
              f.box(S + 0.3, 0.26, 0.2, { y: BASE + CH - 0.26, z: -h });
            });
          }
          const y = BASE + CH;
          if (dbl) {
            roofOn(bb, `zhu-low-${S}`, { w: S + 2.1, d: S + 2.1, topW: S - 0.7, topD: S - 0.7, rise: 0.7, tile: 0.3, rows: 4, seed: 41, orn: 0.55 }, { y, group: 'zhu-roof' });
            bb.box(S - 1.0, 1.05, S - 1.0, { y: y + 0.55 });
            for (let side = 0; side < 4; side++) bb.add(gLatWide, { y: y + 0.95, x: side % 2 ? (side === 1 ? 1 : -1) * (S / 2 - 0.47) : 0, z: side % 2 ? 0 : (side === 0 ? -1 : 1) * (S / 2 - 0.47), ry: side % 2 ? Math.PI / 2 : 0, sx: S - 1.2, sy: 0.55, mat: 'marble' });
            roofOn(bb, `zhu-up-${S}`, { w: S + 0.5, d: S + 0.5, rise: 0.4 * S, tile: 0.3, rows: 7, seed: 43, orn: 0.6 }, { y: y + 1.6, group: 'zhu-roof' });
          } else roofOn(bb, `zhu-one-${S}`, { w: S + 1.9, d: S + 1.9, rise: 0.48 * S, tile: 0.3, rows: 7, seed: 45, orn: 0.6 }, { y, group: 'zhu-roof' });
        });
      pav(0, 0.6, 3.8, false, [0, 2]);
      for (const s of [-1, 1]) {
        pav(s * 8.2, 0, 4.8, true, [0]);
        pav(s * 25, -3.6, 6.2, true, [0]);
      }
      // 廊子
      const gallery = (x0, x1, z) => {
        const len = x1 - x0;
        b.at({ x: x0, z }, (bb) => {
          bb.box(len, 0.3, 3.0, { x: len / 2, mat: 'stone' });
          const n = Math.max(1, Math.round(len / 2.3));
          const bay = len / n;
          for (let k = 0; k <= n; k++) for (const sz of [-1.15, 1.15]) post(bb, { x: k * bay, y: 0.3, z: sz, sy: 2.55 });
          for (let k = 0; k < n; k++) {
            const x = (k + 0.5) * bay;
            bb.box(bay - 0.24, 0.6, 0.07, { x, y: 0.3, z: 1.15 });
            glazed(bb, galleryPanel, bay - 0.2, 1.85, 0, { x, y: 0.88, z: 1.15 });
            bb.box(bay - 0.24, 0.07, 0.07, { x, y: 1.1, z: -1.15 });
            bb.add(gLatWide, { x, y: 0.34, z: -1.15, sx: bay - 0.24, sy: 0.72 });
          }
          for (const sz of [-1.15, 1.15]) bb.box(len, 0.22, 0.16, { x: len / 2, y: 2.72, z: sz });
          bb.box(len, 0.05, 3.3, { x: len / 2, y: 2.92 }); // 顶棚：不铺的话站在廊里抬头是空的
          roofOn(bb, `zhu-gal-${len.toFixed(1)}`, { w: len + 0.3, d: 3.9, topW: len - 0.4, topD: 0, rise: 0.85, tile: 0.3, rows: 4, seed: 47, orn: 0.5 }, { x: len / 2, y: 2.94, group: 'zhu-roof' });
        });
      };
      gallery(-25, -10.6, 0);
      gallery(-5.8, -1.9, 0.3);
      gallery(1.9, 5.8, 0.3);
      gallery(10.6, 25, 0);

      // ---- 亭前：正中一个圆喷泉池，两边各一块边沿作卷草形的花池（【遗址】东边那块的池沿还认得出，中心在中轴以东约 8 米）
      const ring = ringOf(3.0, 28);
      b.add(G('zhu-pool-rim', () => sweep(RIM, ring, { closed: true })), { z: -11, mat: 'marble' });
      b.add(G('zhu-pool-floor', () => flatShape(ring, 0.04)), { z: -11, mat: 'paving', order: 0, noShadow: true, tint: floorTint });
      b.add(G('zhu-pool-vase', () => merge([urn(1.0, 0.36), xf(new THREE.CylinderGeometry(0.42, 0.52, 0.5, 10), { y: -0.25 })])), { y: 0.5, z: -11, mat: 'marble', fate: 'pop' });
      out.waters.push({ outline: ring.map(([x, z]) => [Z.x + x, Z.z - 11 + z]), level: WATER, floor: 0.05 });
      out.pool.push({ at: [Z.x, 1.52, Z.z - 11], v: 5.4, r: 0.05 });
      const bed = [];
      for (let i = 0; i < 60; i++) {
        const t = (i / 60) * Math.PI * 2;
        const k = 1 + 0.075 * Math.cos(10 * t);
        bed.push([5.6 * k * Math.cos(t), 3.4 * k * Math.sin(t)]);
      }
      const gBedRim = G('zhu-bed-rim', () => sweep([[0.2, 0], [0.2, 0.3], [0.13, 0.4], [-0.02, 0.4], [-0.02, 0]], bed, { closed: true }));
      const gBedSoil = G('zhu-bed-soil', () => flatShape(bed.map(([x, z]) => [x * 0.98, z * 0.98]), 0.3));
      const gMound = G('zhu-bed-mound', () => {
        const s = new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2);
        s.deleteAttribute('uv');
        return s;
      });
      for (const s of [-1, 1]) {
        const o = { x: s * 8, z: -18.5 };
        b.add(gBedRim, { ...o, mat: 'marble', fate: s > 0 ? 'survive' : 'rise', old: true, sink: 0.1, dirt: 0.9 });
        b.add(gBedSoil, { ...o, ...green, noShadow: true });
        b.add(gMound, { ...o, y: 0.3, sx: 4.3, sy: 0.75, sz: 2.4, ...green });
        b.add(gBalls, { ...o, y: 0.75, s: 1.15, ...green });
        for (const dx of [-3.1, 3.1]) b.add(gCone, { x: o.x + dx, y: 0.5, z: o.z, s: 0.8, ...green });
      }
      for (const s of [-1, 1]) for (const z of [-7.6, -14.4, -24.5, -28.5]) potted(b, s * 3.3, z, z < -20 ? 'ball' : 'cone');
      for (const s of [-1, 1]) potted(b, s * 30.5, -4.5, 'cone', 1.3);
    });
  }

  // ====================================================================== 养雀笼
  {
    const Y = L.yql;
    const root = new Builder(pieces, { mat: 'marble', group: 'yql-order', seed: 1759, lostAs: 'pop', region: 'yql', fate: 'rise' });
    // 本地坐标：+z 朝东（东面是西洋式的正面），+x 朝北
    const toWorld = (x, z) => [Y.x + z, Y.z - x];
    root.at({ x: Y.x, z: Y.z, ry: Math.PI / 2 }, (b) => {
      const H1 = 6.0;
      const WD = 5.2; // 进深
      // 【铜版画·东面】平面内凹：正中一间券门（装铁花门），两边弧墙各有一个带喷泉的壁龛，两头是成对圆柱的墩台；顶上一圈栏杆，两头立方尖碑
      const EP = [[-10.6, 3.4], [-8.6, 3.4]];
      for (let i = 1; i <= 3; i++) {
        const f = ((i / 3) * Math.PI) / 2;
        EP.push([-2.6 - 6 * Math.cos(f), 3.4 - 3.4 * Math.sin(f)]);
      }
      EP.push([2.6, 0]);
      for (let i = 1; i <= 3; i++) {
        const f = ((1 - i / 3) * Math.PI) / 2;
        EP.push([2.6 + 6 * Math.cos(f), 3.4 - 3.4 * Math.sin(f)]);
      }
      EP.push([10.6, 3.4]);
      const NSEG = EP.length - 1;
      const along = (i, fn) => {
        const a = EP[i];
        const c = EP[i + 1];
        const dx = c[0] - a[0];
        const dz = c[1] - a[1];
        const len = Math.hypot(dx, dz);
        b.at({ x: a[0], z: a[1], ry: yawOf(dx, dz) }, (bb) => fn(bb, len, (x, z) => [a[0] + (dx / len) * x - (dz / len) * z, a[1] + (dz / len) * x + (dx / len) * z]));
      };
      // 楼身
      // 正中一间打通：东西两面各一扇铁花门，当中一条券顶的过道，隔着门看得见另一头的院子
      const DW = 1.2; // 门洞的半宽
      b.add(G('yql-passage', () => extrudeOutline([[-2.62, 0], [-DW, 0], ...Array.from({ length: 21 }, (_, i) => [-Math.cos((i / 20) * Math.PI) * DW, 4.4 - DW + Math.sin((i / 20) * Math.PI) * DW]), [DW, 0], [2.62, 0], [2.62, H1], [-2.62, H1]], WD)), { z: -WD / 2, mat: 'plaster', group: 'yql-wall' });
      b.box(DW * 2, 0.05, WD, { z: -WD / 2, mat: 'stoneAshlarIn', plain: true, group: 'yql-wall', noShadow: true, tint: new THREE.Color(0.8, 0.56, 0.36) }); // 券顶底下照不到天：用不反天光的石头、往暖里调，不然一片蓝
      for (const s of [-1, 1]) b.box(8, H1, WD - 0.1, { x: s * 6.6, z: -WD / 2 - 0.05, mat: 'plaster', group: 'yql-wall' });
      b.add(G('yql-flat-roof', () => flatShape([...EP, [10.6, -WD], [-10.6, -WD]], 0)), { y: H1 + 0.01, mat: 'paving', group: 'yql-wall', order: 1 });
      for (let i = 0; i < NSEG; i++) if (i !== 4) along(i, (bb, len) => bb.box(len + 0.04, H1, 0.6, { x: len / 2, z: -0.3, mat: 'plaster', group: 'yql-wall' }));
      const FOOT = [[0, 0], [0.13, 0], [0.13, 0.62], [0.07, 0.72], [0, 0.8]];
      b.add(G('yql-plinth', () => merge([sweep(FOOT, [...EP.slice(0, 5), [-DW - 0.1, 0]]), sweep(FOOT, [[DW + 0.1, 0], ...EP.slice(5)])])), { mat: 'stone', group: 'yql-wall' }); // 到门洞两边为止
      const ENT = [[0, 0], [0.06, 0], [0.06, 0.16], [0.1, 0.16], [0.1, 0.36], [0.04, 0.38], [0.04, 0.68], [0.1, 0.73], [0.18, 0.82], [0.34, 0.92], [0.44, 1.0], [0.44, 1.1], [0, 1.1]];
      b.add(G('yql-entab', () => sweep(ENT, EP)), { y: H1 - 1.1, group: 'yql-wall', order: 0.96 });
      const gPil = G('yql-pilaster', () => pilasterGeo(0.56, 0.18, H1 - 1.1));
      for (let i = 1; i < NSEG - 1; i++) along(i, (bb, len) => [0.34, len - 0.34].forEach((x) => bb.add(gPil, { x, fate: 'pop' })));
      // 正门
      const gSur = G('yql-gate-sur', () => carvedSurroundGeo(2.4, 4.4, 0.36, 0.36));
      const gIron = G('yql-gate-iron', () => ironGate(2.4, 4.4).iron);
      const gGilt = G('yql-gate-gilt', () => ironGate(2.4, 4.4).gilt);
      const gate = (bb, x, z) => {
        bb.add(gIron, { x, z: z + 0.12, mat: 'iron', group: 'yql-top', fate: 'pop' });
        bb.add(gGilt, { x, z: z + 0.125, mat: 'gold', group: 'yql-top', fate: 'pop' });
        bb.add(gSur, { x, z, mat: 'marbleRelief' });
      };
      along(4, (bb, len) => {
        gate(bb, len / 2, 0);
        bb.add(gCrest, { x: len / 2, y: 4.4 + 0.3, z: 0.25, s: 0.72, group: 'yql-top', fate: 'pop' });
      });
      // 壁龛喷泉
      const gNiche = G('yql-niche-sur', () => carvedSurroundGeo(1.2, 2.8, 0.24, 0.3));
      const gNicheGlass = G('yql-niche-glass', () => archGlassGeo(1.2, 2.8));
      const gVase = G('yql-vase', () => urn(1.0, 0.34));
      for (const i of [2, 6]) {
        along(i, (bb, len, P) => {
          bb.add(gNicheGlass, { x: len / 2, y: 1.0, z: 0.04, mat: 'glass', group: 'yql-wall' });
          bb.add(gNiche, { x: len / 2, y: 1.0, mat: 'marbleRelief' });
          bb.box(0.7, 1.0, 0.6, { x: len / 2, z: 0.5 });
          bb.add(gVase, { x: len / 2, y: 1.0, z: 0.5, group: 'yql-top', fate: 'pop' });
          const p = toWorld(...P(len / 2, 0.5));
          out.pool.push({ at: [p[0], 2.0, p[1]], v: 2.6, r: 0.022, small: true, land: 1.9 });
        });
      }
      // 两头的墩台：成对的圆柱
      for (const i of [0, NSEG - 1]) {
        along(i, (bb, len) => {
          for (const x of [0.5, len - 0.5]) column(bb, { x, z: 0.5, r: 0.25, pedestal: 0.8, shaft: H1 - 1.1 - 0.8 - 0.4 - 0.6, capH: 0.6, group: 'yql-order', fate: 'pop' });
          bb.box(len + 0.3, 0.28, 1.0, { x: len / 2, y: H1 - 1.1 - 0.02, z: 0.42, group: 'yql-wall' });
        });
      }
      // 顶上的栏杆、方尖碑、正中的冠饰
      balustrade(b, EP.map(([x, z]) => [x, z - 0.32]), { y: H1, bay: 1.35, lod: true, group: 'yql-top', fate: [0, 0.02] });
      const gOb = G('yql-obelisk', () => obelisk(0.5, 1.7));
      for (const s of [-1, 1]) for (const x of [8.75, 9.6, 10.45]) b.add(gOb, { x: s * x, y: H1 + 1.08, z: 3.08, group: 'yql-top', fate: 'pop' });
      b.add(gCrest, { y: H1 + 1.0, z: -0.3, s: 1.0, group: 'yql-top', fate: 'pop' });
      // 两边的矮栏：围出笼舍前的小院
      for (const s of [-1, 1]) balustrade(b, [[s * 10.6, 3.1], [s * 21.6, 3.1], [s * 21.6, -1.0]], { y: 0, bay: 2.2, lod: true, group: 'yql-top', fate: [0, 0.02] });

      // 【铜版画·西面】中式的三间牌楼门：正中一间高，两边低，各覆瓦顶；次间是带花格的券窗，窗前各有一座喷泉
      b.at({ z: -WD, ry: Math.PI }, (w) => {
        const gPostCap = G('yql-post-cap', () => obelisk(0.5, 0.9));
        for (const [x, h] of [[-7.4, 5.0], [-2.55, 6.2], [2.55, 6.2], [7.4, 5.0]]) {
          w.box(0.5, h, 0.5, { x, z: 0.32, fate: 'pop' });
          w.add(gPostCap, { x, y: h, z: 0.32, group: 'yql-top', fate: 'pop' });
        }
        w.box(5.6, 0.3, 0.5, { y: H1 - 0.1, z: 0.02, mat: 'wood', group: 'yql-wall' });
        w.add(G('yql-band-c', () => paintedBand(4.62, 0.44, 0.42)), { y: 5.0, z: 0.32, mat: 'caihua', group: 'yql-wall' });
        w.add(G('yql-band-c2', () => paintedBand(4.62, 0.44, 0.36)), { y: 5.6, z: 0.32, mat: 'caihua', group: 'yql-wall' });
        w.box(4.6, 1.15, 0.3, { y: 5.55, z: 0.32, mat: 'wood', group: 'yql-wall' }); // 两道彩画背后的墙心，顶到瓦底：不然屋顶悬在墙上头，中间透一条天
        gate(w, 0, 0.1);
        roofOn(w, 'yql-roof-c', { w: 7.0, d: 3.2, topW: 5.6, topD: 0, rise: 1.0, tile: 0.3, rows: 5, seed: 51, orn: 0.6 }, { y: 6.2, z: 0.32, tiles: 'tileYellow', hips: 'glazeGreen', group: 'yql-roof' });
        const gWinS = G('yql-win-sur', () => carvedSurroundGeo(2.2, 3.3, 0.3, 0.3));
        const gWinG = G('yql-win-glass', () => archGlassGeo(2.2, 3.3));
        const gWinM = G('yql-win-mun', () => muntinGeo(2.2, 3.3, 0.22, false));
        for (const s of [-1, 1]) {
          const x = s * 4.97;
          w.add(G('yql-band-s', () => paintedBand(4.35, 0.44, 0.4)), { x, y: 4.2, z: 0.32, mat: 'caihua', group: 'yql-wall' });
          w.add(gWinG, { x, y: 0.7, z: 0.15, mat: 'glass', group: 'yql-wall' });
          w.add(gWinM, { x, y: 0.7, z: 0.21, mat: 'bamboo', group: 'yql-wall' });
          w.add(gWinS, { x, y: 0.7, z: 0.1, mat: 'marbleRelief' });
          roofOn(w, 'yql-roof-s', { w: 6.2, d: 2.9, topW: 4.9, topD: 0, rise: 1.0, tile: 0.3, rows: 4, seed: 53, orn: 0.55 }, { x, y: 5.0, z: 0.32, tiles: 'tileYellow', hips: 'glazeGreen', group: 'yql-roof' });
          // 窗前的喷泉：石座上一只石瓶
          w.box(1.0, 1.1, 1.0, { x, z: 2.7 });
          w.add(gVase, { x, y: 1.1, z: 2.7, s: 1.15, group: 'yql-top', fate: 'pop' });
          const p = toWorld(-x, -WD - 2.7);
          out.pool.push({ at: [p[0], 2.3, p[1]], v: 3.4, r: 0.03, small: true, land: 2.2 });
        }
      });

      // 【铜版画·西面】门楼旁的笼舍：画上北边露出一座带窗的瓦房；南边那座是我按对称补的
      for (const s of [-1, 1]) {
        b.at({ x: s * 16.1, z: -5 }, (c) => {
          c.box(11.2, 0.5, 8.2, { mat: 'stone', group: 'yql-wall' });
          c.box(11, 3.5, 8, { mat: 'plaster', group: 'yql-wall' });
          for (const [fz, ry, n] of [[-4, Math.PI, 4], [4, 0, 3]]) {
            for (let k = 0; k < n; k++) {
              const x = -5.5 + ((k + 0.5) * 11) / n;
              c.at({ x, y: 1.0, z: fz + Math.sign(fz) * 0.02, ry }, (f) => {
                f.box(1.5, 2.0, 0.08, { fate: 'pop' });
                f.box(1.24, 1.74, 0.1, { y: 0.13, mat: 'glass', group: 'yql-wall' });
                f.add(gLat, { y: 0.13, z: 0.07, sx: 1.24, sy: 1.74, mat: 'bamboo', group: 'yql-wall' });
              });
            }
          }
          roofOn(c, 'yql-wing', { w: 12.8, d: 9.8, topW: 4.6, topD: 0, rise: 2.3, tile: 0.32, rows: 8, seed: 55, orn: 0.8 }, { y: 3.5, group: 'yql-roof' });
        });
      }

      // ---- 东面门前：一道南北向的溪流，山石驳岸，正对大门一座石桥（【铜版画·东面】前景）。溪流的走向和宽度是我定的
      const SX = 14; // 溪流中线离门楼
      // 两头一直通到南北院墙根下（从墙下的水关流进流出），不在草地当中凭空断掉
      const cl = [[-53.4, SX + 0.3], [-38, SX], [-22, SX + 0.6], [-8, SX - 0.6], [0, SX], [10, SX + 0.5], [22, SX - 0.4], [38, SX], [53.4, SX - 0.3]];
      const st = ribbon(cl, 4.4);
      b.add(G('yql-stream-floor', () => flatShape(st.outline, 0.04)), { mat: 'paving', group: 'yql-wall', order: 0, noShadow: true, tint: floorTint });
      out.waters.push({ outline: st.outline.map(([x, z]) => toWorld(x, z)), level: WATER, floor: 0.05 });
      const rr = b.rng;
      for (const bank of [st.left, st.right]) {
        for (let i = 0; i < bank.length - 1; i++) {
          const a = bank[i];
          const c = bank[i + 1];
          const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
          const n = Math.round(len / 0.62);
          for (let k = 0; k < n; k++) {
            const t = (k + rr.range(0.2, 0.8)) / n;
            const x = a[0] + (c[0] - a[0]) * t;
            const z = a[1] + (c[1] - a[1]) * t + rr.range(-0.25, 0.25);
            if (Math.abs(x) < 2.6) continue; // 桥
            {
              const k = rr.chance(0.2) ? rr.range(0.65, 0.9) : rr.range(0.3, 0.55);
              b.add(rr.pick(rocks), { x, y: 0.02, z, ry: rr.range(0, 6.28), sx: k * rr.range(0.8, 1.3), sy: k * rr.range(0.7, 1.1), sz: k * rr.range(0.8, 1.2), mat: 'stone', group: 'yql-wall', fate: 'pop', tint: new THREE.Color(0.62 + k * 0.1, 0.62 + k * 0.1, 0.6 + k * 0.08) });
            }
          }
        }
      }
      b.box(4.3, 0.36, 6.0, { y: 0.48, z: SX, mat: 'stone', group: 'yql-wall' });
      for (const [z, d] of [[SX - 3.0, -1], [SX + 3.0, 1]]) {
        b.box(4.3, 0.56, 0.42, { z: z + d * 0.21, mat: 'stone', group: 'yql-wall' });
        b.box(4.3, 0.28, 0.42, { z: z + d * 0.63, mat: 'stone', group: 'yql-wall' });
      }
      for (const s of [-1, 1]) balustrade(b, [[s * 1.98, SX - 2.95], [s * 1.98, SX + 2.95]], { y: 0.84, bay: 1.9, group: 'yql-top', fate: [0, 0.03] });
      // 盆栽：东面门前两排，西面门前的大树塔（两幅画上都是一排排修剪成塔形的树）
      for (const s of [-1, 1]) {
        for (const x of [4.2, 7.2, 10.2, 13.2, 16.2]) potted(b, s * x, 7.2, 'cone', 1.25);
        for (const z of [-12.5, -19, -25.5]) for (const x of [7.5, 12.5]) b.add(gCone, { x: s * x, z, s: 1.7, ...green });
      }
    });

    // ---- 今天：养雀笼原址是露天堆放西洋楼石构件的场地，一排排码着（【遗址】卫星图上数得出十来排）
    const yard = new Builder(pieces, { mat: 'marble', group: 'yql-rubble', seed: 2021, region: 'yql', fate: 'rubble' });
    const rg = yard.rng;
    const frag = [0, 1, 2].map((k) => need(`rock-${k}`));
    const gYardDrum = G('yard-drum', () => {
      const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
      g.rotateZ(Math.PI / 2);
      g.translate(0, 0.5, 0);
      return g;
    });
    // 一排排南北向码着，排与排之间留一条能走人的窄道；件有大有小：条石、柱础、柱身的鼓节、碎块
    for (let x = Y.x - 14; x <= Y.x + 14; x += 2.0) {
      let z = Y.z - 17.5 + rg.range(0, 0.5);
      while (z < Y.z + 17.5) {
        if (rg.chance(0.07)) {
          z += rg.range(0.8, 1.8);
          continue;
        }
        const q = rg.next();
        const len = rg.range(0.55, 1.5);
        const o = { x: x + rg.range(-0.12, 0.12), z: z + len / 2, mat: rg.chance(0.7) ? 'marble' : 'stone', old: true, dirt: rg.range(0.3, 0.9) };
        if (q < 0.5) yard.box(rg.range(0.6, 1.15), rg.range(0.28, 0.7), len, { ...o, ry: rg.gauss() * 0.05 });
        else if (q < 0.66) {
          const r = rg.range(0.5, 0.85);
          yard.add(gYardDrum, { ...o, sx: rg.range(0.7, 1.1), sy: r, sz: r, ry: rg.gauss() * 0.08 });
        } else if (q < 0.8) {
          const w = rg.range(0.7, 1.0);
          yard.box(w, 0.26, len, o);
          yard.box(w * 0.7, rg.range(0.25, 0.45), len * 0.7, { ...o, y: 0.26 });
        } else yard.add(rg.pick(frag), { ...o, y: 0.1, ry: rg.range(0, 6.28), sx: rg.range(0.5, 0.9), sy: rg.range(0.4, 0.7), sz: len * 0.6 });
        z += len + rg.range(0.08, 0.3);
      }
    }
  }

  return out;
}
