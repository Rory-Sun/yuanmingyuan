import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { extrudeOutline, merge, xf } from './kit.js';
import { mirrorX } from './classical.js';
import { vertexNormals } from './normals.js';

/** 屋面的举折：t 从檐口（0）到脊（1），返回那里比檐口高多少。中段下凹；卷棚到脊上收成圆的 */
export function roofCurve(rise, juanpeng = true, sag = 0.11) {
  const T0 = 0.84;
  const base = (t) => t - sag * Math.sin(Math.PI * t);
  const dbase = (t) => 1 - sag * Math.PI * Math.cos(Math.PI * t);
  const prof = (t) => {
    if (!juanpeng || t <= T0) return base(t);
    const u = t - T0;
    const s0 = dbase(T0);
    return base(T0) + s0 * u - (s0 / (2 * (1 - T0))) * u * u;
  };
  const top = prof(1);
  return (t) => (rise * prof(t)) / top;
}

/** 一垄筒瓦的断面，半圆上取六个点，正中一段是平的（取在正中会出一道尖棱）：[横向位置（一垄为 1）, 高（筒瓦高为 1）, 明暗] */
const BARREL = [0, 1, 2, 3, 4, 5].map((k) => [0.5 - 0.22 * Math.cos((k * Math.PI) / 5), Math.sin((k * Math.PI) / 5), 0.66 + 0.34 * Math.sin((k * Math.PI) / 5)]);
/** 一坡瓦横着的各点 [沿檐口的位置, 高, 明暗]：一垄筒瓦六个点，两垄之间的板瓦是一整片（坡面正中要有一个点，攒尖的顶才合得上） */
export function tileRun(nCols, half, tileW, H, tint) {
  const out = [[-half, 0, 0.64]];
  for (let c = 0; c < nCols; c++) {
    const t = tint();
    if (c * 2 === nCols) out.push([0, 0, 0.64]);
    for (const p of BARREL) out.push([-half + (c + p[0]) * tileW, p[1] * H, p[2] * t]);
  }
  out.push([half, 0, 0.64]);
  return out;
}
/** 接缝垂直于坡面：筒瓦上高出屋面 h 的一点，和它同一道缝的瓦沟里的点水平差 h × 这个数（s 是屋面的坡度） */
export const jointSkew = (s) => s / (1 + s * s);

/**
 * 中式建筑的屋顶：歇山（xieshan）、硬山 / 悬山（gable），可做卷棚（脊是圆的，没有正脊和吻）。
 * 圆明园的殿宇多是灰筒瓦卷棚顶（《四十景图》上一色的灰瓦），和西洋楼那边的琉璃庑殿顶是两回事，所以另写。
 *
 *   w, d    檐口外包尺寸（x 是面阔方向，z 是进深方向）
 *   rise    檐口到脊的高度
 *   shou    歇山的"收山"：山面那一坡从檐口往里收多少米就到山花（只有 xieshan 用）
 *
 *   juanpeng false = 起正脊：一道高脊，两头各一只大吻（《四十景图》上安佑宫、方壶胜境、月地云居的殿楼都是）
 *
 * 做法和 roof.js 一样：屋面高度只是平面位置的函数，瓦垄是真实的几何（一垄一道半圆筒瓦）。
 * 返回 { tiles, ridges, gable, soffit, surf }：瓦面（带 uv、顶点色）、脊件、山花与博风、檐底。
 */
export function chineseRoof({ w, d, rise, type = 'xieshan', shou = 2.4, juanpeng = true, tile = 0.36, rows = 10, lip = 0.1, sag = 0.11, curl = null, flare = null, seed = 1, ends = true, eaveSeg = 12 }) {
  const hw = w / 2;
  const hd = d / 2;
  const hip = type === 'xieshan';
  const g = hip ? Math.min(shou, hd * 0.8) : 0;
  const CURL = hip ? (curl ?? Math.min(0.6, 0.036 * d)) : 0;
  const FLARE = hip ? (flare ?? Math.min(0.32, 0.018 * d)) : 0;
  const Lc = Math.min(0.42 * d, 5.5);
  const TILE_H = Math.min(0.085, tile * 0.24);
  const H = roofCurve(rise, juanpeng, sag);

  const out = new THREE.Vector3();
  const surf = (px, pz) => {
    const ex = hw - Math.abs(px);
    const ez = hd - Math.abs(pz);
    let t;
    if (!hip || ex >= g) t = ez / hd;
    else t = Math.min(ex, ez) / hd;
    t = Math.max(0, Math.min(1, t));
    let k = 0;
    if (hip) {
      const a = Math.max(0, 1 - Math.sqrt(ex * ex + ez * ez) / Lc); // 不用 Math.hypot：它慢好几倍，屋面每个顶点都要算一次
      k = a * a * (1 - t) * (1 - t);
    }
    const fl = FLARE * k;
    return out.set(px + Math.sign(px) * fl, H(t) + CURL * k, pz + Math.sign(pz) * fl);
  };

  let rs = seed * 7919 + 13;
  const rnd = () => {
    rs = (rs * 16807) % 2147483647;
    return rs / 2147483647;
  };

  // 瓦面：每一坡一张带索引的网格（顶点按"垄 × 排"排开），檐口每垄一枚勾头；最后拼成一份带索引的几何体。
  // 不拆成一个个散的三角形 —— 拆开以后构件系统还得把重复的顶点再焊回去，一座殿的屋顶光这一来一回就要几十毫秒
  const parts = [];
  const pushFace = (axis, sgn) => {
    const half = axis === 0 ? hw : hd;
    const nCols = Math.max(2, Math.round((half * 2) / tile));
    const tileW = (half * 2) / nCols;
    const across = tileRun(nCols, half, tileW, TILE_H, () => 0.88 + rnd() * 0.2);
    const skew = jointSkew(rise / hd);
    // 歇山的前后坡在山花那条线上断开：里头的瓦垄一直走到脊，外头的只到戗脊；
    // 长短两垄直接连面，会连出一张斜片，悬在屋面上头
    const cuts = [];
    if (axis === 0 && hip) {
      for (const at of [-(hw - g), hw - g]) {
        const i = across.findIndex((q) => q[0] > at);
        const [p, q] = [across[i - 1], across[i]];
        const k = (at - p[0]) / (q[0] - p[0]);
        const mid = [p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
        across.splice(i, 0, [at - 1e-4, ...mid], [at + 1e-4, ...mid]);
        cuts.push(i);
      }
    }
    const nA = across.length;
    const nR = rows + 2;
    const pos = new Float32Array(nA * nR * 3);
    const col = new Float32Array(nA * nR * 3);
    const uvs = new Float32Array(nA * nR * 2);
    for (let i = 0; i < nA; i++) {
      const c = across[i][0];
      // 这一垄从檐口往上能走多远
      let eMax;
      if (axis === 0) eMax = !hip || hw - Math.abs(c) >= g ? hd : hw - Math.abs(c);
      else eMax = Math.min(g, hd - Math.abs(c));
      for (let r = 0; r < nR; r++) {
        const rr = Math.max(0, r - 1);
        const e = eMax * (rr / rows);
        // 山面那一坡到山花脚下为止：最后一排要是正落在山花那条线上，会被当成前后坡，一下子跳到屋脊那么高，拉出一堵瓦墙把山花盖住
        const p = axis === 0 ? surf(c, sgn * (hd - e)) : surf(sgn * (hw - Math.min(e, g - 1e-4)), c);
        const o = (i * nR + r) * 3;
        pos[o] = p.x;
        pos[o + 1] = p.y + across[i][1] - (r === 0 ? lip : 0);
        pos[o + 2] = p.z;
        const shade = across[i][2] * (r === 0 ? 0.8 : 0.9 + 0.1 * (rr / rows));
        col[o] = col[o + 1] = col[o + 2] = shade;
        uvs[(i * nR + r) * 2] = (c + half) / tileW;
        uvs[(i * nR + r) * 2 + 1] = r === 0 ? -0.12 : (e + across[i][1] * skew) * 1.12;
      }
    }
    const idx = new Uint32Array((nA - 1 - cuts.length) * (nR - 1) * 6);
    let w = 0;
    for (let i = 0; i < nA - 1; i++) {
      if (cuts.includes(i)) continue;
      for (let r = 0; r < nR - 1; r++) {
        const a = i * nR + r;
        const b = (i + 1) * nR + r;
        idx[w++] = a;
        idx[w++] = b;
        idx[w++] = b + 1;
        idx[w++] = a;
        idx[w++] = b + 1;
        idx[w++] = a + 1;
      }
    }
    const nrm = vertexNormals(pos, idx);
    let sy = 0;
    for (let i = 1; i < nrm.length; i += 3) sy += nrm[i]; // 全部加起来：隔几个取一个会正好只取到檐口那一排竖着的面
    if (sy < 0) {
      // 翻过来：法线取反、三角形换绕向
      for (let i = 0; i < nrm.length; i++) nrm[i] = -nrm[i];
      for (let i = 0; i < idx.length; i += 3) {
        const t = idx[i + 1];
        idx[i + 1] = idx[i + 2];
        idx[i + 2] = t;
      }
    }
    parts.push({ pos, nrm, col, uv: uvs, idx });
    // 檐口的勾头（每垄筒瓦檐端一枚圆瓦当）：一个圆心、一圈 K 个点，K 个三角形
    const nOut = axis === 0 ? [0, 0, sgn] : [sgn, 0, 0];
    const K = 20;
    const nV = K + 1;
    const cap = { pos: new Float32Array(nCols * nV * 3), nrm: new Float32Array(nCols * nV * 3), col: new Float32Array(nCols * nV * 3).fill(0.95), uv: new Float32Array(nCols * nV * 2), idx: new Uint32Array(nCols * K * 3) };
    let ci = 0;
    const R = tileW * 0.25;
    const cy = TILE_H * 0.3 - lip * 0.5;
    // 一圈点相对圆心的偏移（沿檐口方向、竖直方向）
    const ringDa = [0];
    const ringDy = [cy];
    for (let k = 0; k < K; k++) {
      const a0 = (k / K) * Math.PI * 2;
      ringDa.push(Math.cos(a0) * R);
      ringDy.push(cy + Math.sin(a0) * R);
    }
    const q = new Float64Array(nV * 3); // 这一枚的各点（未取整的坐标，判断朝向用）
    for (let c = 0; c < nCols; c++) {
      const cc = -half + (c + 0.5) * tileW;
      const p = axis === 0 ? surf(cc, sgn * hd) : surf(sgn * hw, cc);
      const ex = p.x;
      const ey = p.y;
      const ez = p.z;
      const v0 = c * nV;
      for (let k = 0; k < nV; k++) {
        const o = k * 3;
        if (axis === 0) {
          q[o] = ex + ringDa[k];
          q[o + 1] = ey + ringDy[k];
          q[o + 2] = ez + sgn * 0.03;
        } else {
          q[o] = ex + sgn * 0.03;
          q[o + 1] = ey + ringDy[k];
          q[o + 2] = ez + ringDa[k];
        }
        const w3 = (v0 + k) * 3;
        cap.pos[w3] = q[o];
        cap.pos[w3 + 1] = q[o + 1];
        cap.pos[w3 + 2] = q[o + 2];
        cap.nrm[w3] = nOut[0];
        cap.nrm[w3 + 2] = nOut[2];
        cap.uv[(v0 + k) * 2] = c + 0.5;
        cap.uv[(v0 + k) * 2 + 1] = -0.3;
      }
      for (let k = 0; k < K; k++) {
        const a = 3 * (1 + k);
        const b = 3 * (1 + ((k + 1) % K));
        const nx = (q[a + 1] - q[1]) * (q[b + 2] - q[2]) - (q[a + 2] - q[2]) * (q[b + 1] - q[1]);
        const nz = (q[a] - q[0]) * (q[b + 1] - q[1]) - (q[a + 1] - q[1]) * (q[b] - q[0]);
        const out = nx * nOut[0] + nz * nOut[2] >= 0;
        cap.idx[ci++] = v0;
        cap.idx[ci++] = v0 + 1 + (out ? k : (k + 1) % K);
        cap.idx[ci++] = v0 + 1 + (out ? (k + 1) % K : k);
      }
    }
    parts.push(cap);
    const drip = [];
    for (let c = 1; c < nCols; c++) {
      const p = axis === 0 ? surf(-half + c * tileW, sgn * hd) : surf(sgn * hw, -half + c * tileW);
      drip.push([p.x, p.y, p.z]);
    }
    parts.push(drips(drip, nOut, tileW, lip));
  };
  pushFace(0, 1);
  pushFace(0, -1);
  if (hip) {
    pushFace(1, 1);
    pushFace(1, -1);
  }
  const tiles = joinIndexed(parts);

  // ---- 脊 ----
  const ridgeParts = [];
  const tube = (pts, r, seg = 12, curve = new RidgeCurve(pts)) => new THREE.TubeGeometry(curve, seg, r, 6, false);
  const kR = hd < 1.5 ? 0.6 : hd < 3.5 ? 0.85 : 1; // 牌楼、门楼那样的小屋顶，脊也细
  const gx = hw - g; // 山花所在的 x（歇山）；硬山、悬山就是屋面的两头
  // 脊顶：卷棚是一道圆的"罗锅"过垄脊，否则是正脊加两头的吻
  if (juanpeng) {
    const ge = gx + (ends ? -0.08 : 0.05); // 两头有垂脊的，收在垂脊里面，管口不露到山墙外
    const r = tube([new THREE.Vector3(-ge, rise + 0.02, 0), new THREE.Vector3(0, rise + 0.02, 0), new THREE.Vector3(ge, rise + 0.02, 0)], 0.17, 4);
    const kz = ends ? 1.9 : 0.8; // 游廊两头没有垂脊挡着，脊宽了会悬在瓦面两侧
    const ky = ends ? 0.7 : 0.5;
    r.scale(1, ky, kz);
    r.translate(0, (rise + 0.02) * (1 - ky), 0);
    ridgeParts.push(r);
  } else {
    // 正脊：脚线、脊筒、圆脊帽三层；两头的大吻张口咬着脊，尾巴往里卷。大小随屋面的高低走
    const k = Math.min(1.35, 0.1 + 0.9 * gx, Math.max(hd < 2.2 ? 0.42 : hd < 3.5 ? 0.6 : 0.7, rise / 3.2)); // 脊短的（牌楼的夹楼）吻跟着缩
    for (const [h, t, y] of [[0.14, 0.4, -0.04], [0.3, 0.26, 0.1], [0.1, 0.36, 0.4]]) {
      const beam = new THREE.BoxGeometry(gx * 2 - 0.2, h * k, t * k);
      beam.translate(0, rise + (y + h / 2) * k, 0);
      ridgeParts.push(beam);
    }
    const wen = extrudeOutline([[-0.36, 0], [0.38, 0], [0.42, 0.5], [0.32, 0.95], [0.08, 1.24], [-0.26, 1.24], [-0.44, 1.0], [-0.36, 0.86], [-0.2, 0.92], [-0.1, 0.78], [-0.16, 0.6], [-0.4, 0.5]], 0.34, { bevel: 0.03 });
    ridgeParts.push(xf(wen.clone(), { x: gx - 0.1 * k, y: rise - 0.04, s: k }), xf(mirrorX(wen), { x: -gx + 0.1 * k, y: rise - 0.04, s: k }));
  }
  if (type === 'gable' && ends) {
    // 硬山两头的博缝：一道灰砖板顺着屋面走，把瓦和檐底之间的口子封上，一直包到檐口
    const top = [];
    for (let i = 0; i <= 16; i++) {
      const z = -hd + (i / 16) * 2 * hd;
      top.push([z, H((hd - Math.abs(z)) / hd) + 0.02]);
    }
    const side = extrudeOutline([...top, ...top.map(([z, y]) => [z, y - 0.4]).reverse()].reverse(), 0.1);
    for (const sx of [-1, 1]) ridgeParts.push(xf(side.clone(), { x: sx * (gx - 0.03), ry: Math.PI / 2 }));
  }
  // 垂脊：沿山花（或山墙）的边，从脊上顺着前后坡下来
  for (const sx of ends ? [-1, 1] : []) {
    for (const sz of [-1, 1]) {
      const pts = [];
      const n = 10;
      const zEnd = hip ? hd - g : hd - 0.25;
      for (let i = 0; i <= n; i++) {
        const z = sz * (i / n) * zEnd; // 从脊（z = 0）顺坡走到山花脚下（或檐口）
        const x = sx * (gx - 0.12);
        pts.push(new THREE.Vector3(x, surf(x, z).y + 0.09 * kR, z));
      }
      ridgeParts.push(rib(pts, kR));
    }
  }
  if (hip) {
    // 戗脊：四个屋角
    for (const sx of [1, -1]) {
      for (const sz of [1, -1]) {
        const pts = [];
        const n = 10;
        for (let i = 0; i <= n; i++) {
          const e = (i / n) * g;
          const p = surf(sx * (hw - e), sz * (hd - e));
          pts.push(new THREE.Vector3(p.x, p.y + 0.1 * kR, p.z));
        }
        ridgeParts.push(rib(pts, kR));
        if (hd < 3.5) continue;
        // 脊上几只小兽
        const curve = new RidgeCurve(pts);
        const len = curve.getLength();
        for (let k = 0; k < 3; k++) {
          const u = (0.5 + k * 0.45) / len;
          if (u > 0.5) break;
          const q = curve.getPointAt(u);
          const beast = new THREE.ConeGeometry(0.085, 0.28, 5);
          beast.translate(q.x, q.y + 0.24, q.z);
          ridgeParts.push(beast);
        }
      }
    }
    // 博脊：山花脚下横着的一道
    for (const sx of [-1, 1]) {
      const y = H(g / hd) + 0.1;
      ridgeParts.push(rib([new THREE.Vector3(sx * (gx + 0.02), y, -(hd - g)), new THREE.Vector3(sx * (gx + 0.02), y, hd - g)], kR * 0.9));
    }
  }
  const ridges = mergeIndexed(ridgeParts);
  // 脊件没有逐片的颜色，但琉璃脊用的釉料材质要读顶点色（缺了这一项显卡按黑色算，琉璃脊就成了黑的）：补一份全白的
  ridges.setAttribute('color', new THREE.BufferAttribute(new Float32Array(ridges.attributes.position.count * 3).fill(1), 3));

  // ---- 山花板与博风板（歇山、悬山）----
  const gableParts = [];
  const goldParts = [];
  if (hip || type === 'xuanshan') {
    const z0 = hip ? hd - g : hd - 0.05;
    const y0 = hip ? H(g / hd) : H(0.05 / hd) - 0.3;
    const n = 28;
    const up = hip ? 0.03 : -0.02; // 上沿顶进垂脊里去，脊和板之间不露缝
    for (const sx of [-1, 1]) {
      const x = sx * (gx - (hip ? 0.22 : 0.02));
      const pos = [];
      const tri = (a, b, c) => {
        // 朝外（±x）
        const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
        for (const q of nx * sx >= 0 ? [a, b, c] : [a, c, b]) pos.push(...q);
      };
      for (let i = 0; i < n; i++) {
        const za = -z0 + (i / n) * 2 * z0;
        const zb = -z0 + ((i + 1) / n) * 2 * z0;
        const ya = H((hd - Math.abs(za)) / hd) + up;
        const yb = H((hd - Math.abs(zb)) / hd) + up;
        if (hip) {
          // 山花板
          tri([x, y0, za], [x, y0, zb], [x, yb, zb]);
          tri([x, y0, za], [x, yb, zb], [x, ya, za]);
        }
        // 博风板：贴着屋面边缘往下一条
        const xb = sx * (gx + (hip ? -0.1 : 0.04));
        const bw = 0.42;
        tri([xb, ya, za], [xb, yb, zb], [xb, yb - bw, zb]);
        tri([xb, ya, za], [xb, yb - bw, zb], [xb, ya - bw, za]);
      }
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      gg.computeVertexNormals();
      gableParts.push(gg);
      // 博缝板上的梅花钉：每隔一米多一簇五枚，贴金
      const xs2 = sx * (gx + (hip ? -0.1 : 0.04) + sx * 0.015);
      const len = z0 * 2;
      const nc = Math.max(2, Math.round(len / 1.15));
      const at = [];
      for (let k = 0; k <= nc; k++) {
        const zc = -z0 + 0.35 + (k / nc) * (len - 0.7);
        const yc = H((hd - Math.abs(zc)) / hd) - 0.02 - 0.21;
        for (const [dz, dy] of [[0, 0], [0.075, 0.075], [-0.075, 0.075], [0.075, -0.075], [-0.075, -0.075]]) at.push(xs2, yc + dy, zc + dz);
      }
      const stud = baseGeo(`stud-${sx}`, () => new THREE.SphereGeometry(0.032, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-sx * Math.PI / 2)); // 半球朝外
      goldParts.push(copies(stud, at));
      // 山花当中贴金的绶带（只有歇山、山花够大才做）
      if (hip && rise - y0 > 1.2) goldParts.push(sashOrnament(sx, sx * (gx - 0.22 + 0.012), y0, z0, rise - y0));
    }
  }
  const gable = gableParts.length ? merge(gableParts) : null;
  const gold = goldParts.length ? mergeIndexed(goldParts) : null;

  // ---- 檐底 ----
  const over = Math.min(hd * 0.5, 1.5);
  const seg = eaveSeg;
  const sPos = [];
  const sUv = [];
  const thick = ends ? 0.2 : 0.14; // 瓦面到檐底多厚
  const edge = (axis, sgn) => {
    const half = axis === 0 ? hw : hd;
    // 歇山两山的檐底只能伸到山花跟前：小屋顶（亭子）的收山和出檐差不多大，伸过头就会从山花外面露出来
    const ov = axis === 1 && hip ? Math.min(over, g * 0.75) : over;
    const Pt = (c, inset) => {
      if (inset === 2) {
        // 连檐：檐口那一条竖着的边，屋面才不像一张纸
        const p = axis === 0 ? surf(c, sgn * hd) : surf(sgn * hw, c);
        return [p.x, p.y - lip + 0.02, p.z];
      }
      if (!inset) {
        const p = axis === 0 ? surf(c, sgn * hd) : surf(sgn * hw, c);
        return [p.x, p.y - lip - 0.17, p.z];
      }
      // 里口：贴在那个位置的屋面底下（翼角起翘的地方跟着屋面走，不会从瓦面上戳出来）
      const ci = hip ? Math.max(-(half - ov), Math.min(half - ov, c)) : c;
      const p = axis === 0 ? surf(ci, sgn * (hd - ov)) : surf(sgn * (hw - ov), ci);
      return [p.x, p.y - thick, p.z];
    };
    for (let i = 0; i < seg; i++) {
      const c0 = -half + (i / seg) * half * 2;
      const c1 = -half + ((i + 1) / seg) * half * 2;
      const a = [Pt(c0, false), [c0 + half, 0]];
      const b = [Pt(c1, false), [c1 + half, 0]];
      const c = [Pt(c1, true), [c1 + half, 1]];
      const e = [Pt(c0, true), [c0 + half, 1]];
      // 连檐朝外的一面
      const fa = [Pt(c0, 2), [c0 + half, -1]]; // 竖着的面单给一段 uv（v 从 -2 到 -1）：着色器在上面画椽头
      const fb = [Pt(c1, 2), [c1 + half, -1]];
      const la = [a[0], [c0 + half, -2]];
      const lb = [b[0], [c1 + half, -2]];
      for (const t of [[la, lb, fb], [la, fb, fa]]) {
        const [p0, p1, p2] = t.map((v) => v[0]);
        const nx = (p1[1] - p0[1]) * (p2[2] - p0[2]) - (p1[2] - p0[2]) * (p2[1] - p0[1]);
        const nz = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
        const outw = axis === 0 ? nz * sgn : nx * sgn;
        for (const v of outw >= 0 ? t : [t[0], t[2], t[1]]) {
          sPos.push(...v[0]);
          sUv.push(...v[1]);
        }
      }
      const under = [[a, b, c], [a, c, e]];
      if (!ends) {
        // 游廊（两头不带垂脊的那种）里头没有天花，抬头就是椽子：檐底一直铺到脊上
        const r = (x) => [[x, H(1) - thick, 0], [x + half, 2.2]];
        under.push([e, c, r(c1)], [e, r(c1), r(c0)]);
      }
      for (const t of under) {
        const [p0, p1, p2] = t.map((v) => v[0]);
        const ny = (p1[2] - p0[2]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[2] - p0[2]);
        for (const v of ny <= 0 ? t : [t[0], t[2], t[1]]) {
          sPos.push(...v[0]);
          sUv.push(...v[1]);
        }
      }
    }
  };
  edge(0, 1);
  edge(0, -1);
  if (hip) {
    edge(1, 1);
    edge(1, -1);
  }
  const soffit = new THREE.BufferGeometry();
  soffit.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  soffit.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
  soffit.computeVertexNormals();

  return { tiles, ridges, gable, gold, soffit, surf: (x, z) => surf(x, z).clone(), H, gx };
}

/**
 * 一道脊：两面直的脊身，上头扣一垄筒瓦，比脊身宽出一线。pts 从一头排到另一头（都在同一个竖直面里），k = 1 时宽 0.27、高 0.32 米
 */
export function rib(pts, k = 1) {
  const n = pts.length;
  const [a, z] = [pts[0], pts[n - 1]];
  const l = Math.hypot(z.x - a.x, z.z - a.z) || 1;
  const S = new THREE.Vector3(-(z.z - a.z) / l, 0, (z.x - a.x) / l); // 横着的方向
  const arc = [];
  for (let i = 0; i <= 5; i++) {
    const t = Math.PI * (1 - i / 5);
    arc.push([Math.cos(t) * 0.135, 0.03 + Math.sin(t) * 0.13, Math.cos(t), Math.sin(t)]);
  }
  // 断面拆成几条，每条自带法线，棱才是硬的：[横, 竖, 法线横, 法线竖]
  const strips = [
    [[-0.1, -0.16, -1, 0], [-0.1, 0.03, -1, 0]], [[-0.1, 0.03, 0, -1], [-0.135, 0.03, 0, -1]], arc,
    [[0.135, 0.03, 0, -1], [0.1, 0.03, 0, -1]], [[0.1, 0.03, 1, 0], [0.1, -0.16, 1, 0]],
  ];
  const pos = [];
  const nrm = [];
  const idx = [];
  const rings = pts.map((p, i) => {
    const t = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
    return { p, t, U: new THREE.Vector3(0, 1, 0).addScaledVector(t, -t.y).normalize() };
  });
  const put = (r, [u, v], N) => {
    pos.push(r.p.x + S.x * u * k + r.U.x * v * k, r.p.y + r.U.y * v * k, r.p.z + S.z * u * k + r.U.z * v * k);
    nrm.push(N.x, N.y, N.z);
    return pos.length / 3 - 1;
  };
  const N = new THREE.Vector3();
  const face = (i, j, m) => {
    // 按法线定绕向
    const at = (q, c) => pos[q * 3 + c];
    const [ux, uy, uz] = [0, 1, 2].map((c) => at(j, c) - at(i, c));
    const [vx, vy, vz] = [0, 1, 2].map((c) => at(m, c) - at(i, c));
    const d = (uy * vz - uz * vy) * nrm[i * 3] + (uz * vx - ux * vz) * nrm[i * 3 + 1] + (ux * vy - uy * vx) * nrm[i * 3 + 2];
    if (d >= 0) idx.push(i, j, m);
    else idx.push(i, m, j);
  };
  for (const st of strips) {
    const base = pos.length / 3;
    for (const r of rings) for (const q of st) put(r, q, N.set(S.x * q[2] + r.U.x * q[3], r.U.y * q[3], S.z * q[2] + r.U.z * q[3]));
    const m = st.length;
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) {
      const o = base + i * m + j;
      face(o, o + 1, o + m + 1);
      face(o, o + m + 1, o + m);
    }
  }
  // 两头封上
  const outline = [[-0.1, -0.16], [-0.1, 0.03], ...arc, [0.1, 0.03], [0.1, -0.16]];
  for (const [r, s] of [[rings[0], -1], [rings[n - 1], 1]]) {
    N.copy(r.t).multiplyScalar(s);
    const c = put(r, [0, 0], N);
    const o = outline.map((q) => put(r, q, N));
    for (let i = 0; i < o.length - 1; i++) face(c, o[i], o[i + 1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

/**
 * 多角攒尖的屋面（四角、六角、八角亭）：瓦垄、勾头、檐底的椽子都和 chineseRoof 同一套，四角起翘，角上各一道脊。十二边以上当成圆的：不起翘、没有角脊。
 * r 檐口角上的半径，rise 檐口到顶的高；topR > 0 是重檐的下檐，只做到 topR 那一圈。正面（一条边）朝南，原点在檐口正中。
 * 返回 { tiles, ridges, soffit }
 */
export function pavilionRoof({ sides, r, topR = 0, rise, tile = 0.3, rows = 6, lip = 0.08, seed = 1 }) {
  const cs = Math.cos(Math.PI / sides);
  const sn = Math.sin(Math.PI / sides);
  const ap = r * cs; // 檐口正中到中心
  const hw = r * sn; // 檐口半边长
  const L = ap - topR * cs;
  const EXP = topR ? 1.12 : 1.4; // 下凹的程度
  const round = sides >= 12;
  const soft = round ? 0 : Math.sqrt(4 / sides); // 角越多，每个角翘得越少
  const CURL = Math.min(0.5, 0.09 * r + 0.04) * soft;
  const FLARE = Math.min(0.28, 0.05 * r) * soft;
  const TILE_H = Math.min(0.085, tile * 0.24);
  const parts = [];
  const sPos = [];
  const sUv = [];
  const ridgeParts = [];
  let rs = seed * 7919 + 13;
  const rnd = () => {
    rs = (rs * 16807) % 2147483647;
    return rs / 2147483647;
  };
  for (let f = 0; f < sides; f++) {
    const am = Math.PI / 2 + (f / sides) * Math.PI * 2;
    const [nx, nz, tx, tz] = [Math.cos(am), Math.sin(am), -Math.sin(am), Math.cos(am)];
    const half = (d) => hw * (1 - d / ap);
    // s 沿檐口，d 从檐口往里（水平距离）
    const surf = (s, d) => {
      const t = Math.min(1, d / L);
      const c = Math.max(0, half(d) - Math.abs(s));
      const a = Math.max(0, 1 - Math.sqrt(c * c + d * d) / hw);
      const k = a * a * (1 - t) * (1 - t);
      const u = ap - d + FLARE * k * cs;
      const v = s + Math.sign(s) * FLARE * k * sn;
      return [nx * u + tx * v, rise * Math.pow(t, EXP) + CURL * k, nz * u + tz * v];
    };
    // 瓦面
    const nCols = Math.max(2, Math.round((hw * 2) / tile));
    const tw = (hw * 2) / nCols;
    const across = tileRun(nCols, hw, tw, TILE_H, () => 0.88 + rnd() * 0.2);
    const skew = jointSkew(rise / L);
    const nA = across.length;
    const nR = rows + 2;
    const pos = new Float32Array(nA * nR * 3);
    const col = new Float32Array(nA * nR * 3);
    const uv = new Float32Array(nA * nR * 2);
    for (let i = 0; i < nA; i++) {
      const [s, h, c] = across[i];
      const dMax = Math.min(L, ap * (1 - Math.abs(s) / hw)); // 到角脊为止
      for (let q = 0; q < nR; q++) {
        const w = Math.max(0, q - 1) / rows;
        const p = surf(s, dMax * w);
        const o = i * nR + q;
        pos.set([p[0], p[1] + h - (q ? 0 : lip), p[2]], o * 3);
        col.fill(c * (q ? 0.9 + 0.1 * w : 0.8), o * 3, o * 3 + 3);
        uv[o * 2] = (s + hw) / tw;
        uv[o * 2 + 1] = q ? (dMax * w + h * skew) * 1.2 : -0.12;
      }
    }
    const idx = new Uint32Array((nA - 1) * (nR - 1) * 6);
    let w = 0;
    for (let i = 0; i < nA - 1; i++) for (let q = 0; q < nR - 1; q++) {
      const a = i * nR + q;
      const b = a + nR;
      idx.set([a, b + 1, b, a, a + 1, b + 1], w);
      w += 6;
    }
    const nrm = vertexNormals(pos, idx);
    let sy = 0;
    for (let i = 1; i < nrm.length; i += 3) sy += nrm[i];
    if (sy < 0) {
      for (let i = 0; i < nrm.length; i++) nrm[i] = -nrm[i];
      for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    }
    parts.push({ pos, nrm, col, uv, idx });
    // 勾头
    const K = 18;
    const cap = { pos: new Float32Array(nCols * (K + 1) * 3), nrm: new Float32Array(nCols * (K + 1) * 3), col: new Float32Array(nCols * (K + 1) * 3).fill(0.95), uv: new Float32Array(nCols * (K + 1) * 2), idx: new Uint32Array(nCols * K * 3) };
    for (let c = 0; c < nCols; c++) {
      const p = surf(-hw + (c + 0.5) * tw, 0);
      const v0 = c * (K + 1);
      for (let k = 0; k <= K; k++) {
        const a = ((k - 1) / K) * Math.PI * 2;
        const [ds, dy] = k ? [Math.cos(a) * tw * 0.25, Math.sin(a) * tw * 0.25] : [0, 0];
        cap.pos.set([p[0] + nx * 0.03 + tx * ds, p[1] + TILE_H * 0.3 - lip * 0.5 + dy, p[2] + nz * 0.03 + tz * ds], (v0 + k) * 3);
        cap.nrm.set([nx, 0, nz], (v0 + k) * 3);
        cap.uv.set([c + 0.5, -0.3], (v0 + k) * 2);
        if (k) cap.idx.set([v0, v0 + 1 + (k % K), v0 + k], (c * K + k - 1) * 3);
      }
    }
    parts.push(cap, drips(Array.from({ length: nCols - 1 }, (_, c) => surf(-hw + (c + 1) * tw, 0)), [nx, 0, nz], tw, lip));
    // 檐底：椽子从檐口往里收到柱头以内；檐口竖着的一条画椽头（uv 的约定同 chineseRoof）
    const inset = Math.min(L * 0.7, 1.5);
    const seg = sides > 6 ? 4 : 8;
    const lay = (tri, ref) => {
      const [A, B, C] = tri.map((q) => q[0]);
      const d = ((B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1])) * ref[0] + ((B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2])) * ref[1] + ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) * ref[2];
      for (const q of d >= 0 ? tri : [tri[0], tri[2], tri[1]]) {
        sPos.push(...q[0]);
        sUv.push(...q[1]);
      }
    };
    for (let i = 0; i < seg; i++) {
      const [u0, u1] = [-1 + (2 * i) / seg, -1 + (2 * (i + 1)) / seg];
      const under = (u, k) => {
        const p = surf(u * half(k * inset), k * inset);
        return [[p[0], p[1] - lip - 0.17 + 0.09 * k, p[2]], [u * hw + hw, k]];
      };
      const pt = (u, kind) => {
        const s = u * hw;
        const p = surf(s, 0);
        return [[p[0], p[1] - lip + (kind === 2 ? 0.02 : -0.17), p[2]], [s + hw, kind === 2 ? -1 : -2]];
      };
      lay([pt(u0, 3), pt(u1, 3), pt(u1, 2)], [nx, 0, nz]);
      lay([pt(u0, 3), pt(u1, 2), pt(u0, 2)], [nx, 0, nz]);
      // 枕头木：屋角往上翘，檐枋是平的，中间差的那一块三角用红木头垫上（uv 落在檐口那道红的连檐上），不然角上漏天
      const post = (u, top) => {
        const d = Math.min(0.9, (1.1 * cs) / inset);
        const [p] = under(u, d);
        return [[p[0], top ? p[1] + 0.1 : -0.12, p[2]], [0, -1.02]];
      };
      lay([post(u0, 0), post(u1, 0), post(u1, 1)], [nx, 0, nz]);
      lay([post(u0, 0), post(u1, 1), post(u0, 1)], [nx, 0, nz]);
      for (let k = 0; k < 3; k++) {
        lay([under(u0, k / 3), under(u1, k / 3), under(u1, (k + 1) / 3)], [0, -1, 0]);
        lay([under(u0, k / 3), under(u1, (k + 1) / 3), under(u0, (k + 1) / 3)], [0, -1, 0]);
      }
    }
    // 角脊；重檐的下檐再加一圈围脊
    const kR = Math.min(1, Math.max(0.55, r / 6));
    const V = ([x, y, z], up) => new THREE.Vector3(x, y + up * kR, z);
    const hip = [];
    for (let i = 0; i <= 8; i++) {
      const d = (i / 8) * L;
      hip.push(V(surf(half(d), d), 0.1));
    }
    if (!round) ridgeParts.push(rib(hip, kR));
    if (topR) ridgeParts.push(rib([V(surf(-half(L - 0.12), L - 0.12), 0.16), V(surf(half(L - 0.12), L - 0.12), 0.16)], kR * 1.35)); // 围脊：站在上层墙根外头
  }
  const tiles = joinIndexed(parts);
  const ridges = ridgeParts.length ? mergeIndexed(ridgeParts) : null; // 圆的攒尖顶没有脊
  if (ridges) ridges.setAttribute('color', new THREE.BufferAttribute(new Float32Array(ridges.attributes.position.count * 3).fill(1), 3));
  const soffit = new THREE.BufferGeometry();
  soffit.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  soffit.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
  soffit.computeVertexNormals();
  return { tiles, ridges, soffit };
}

/**
 * 一面墙上的门窗：每个开间一块面片，着色器按 uv 画出隔扇（见 patch.js 的 Y_LATTICE）。全园的门窗共用这一份单位大小的面片，
 * 宽、高、式样由 latticeAt 记在各自的缩放里 —— 原来一种扇数、一种高度就是一份几何体，一片院子光门窗就要多画二三十次
 */
export function latticePanel() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
/**
 * 一扇扇门窗的缩放：w × h 米，leaves 几扇（1–9），kind 0 = 隔扇门（下面是裙板）、1 = 槛窗（整扇都是棂格），pattern 棂心的式样。
 * 面片没有厚度，z 向怎么缩放都不改变形状，正好拿来记式样：千分之（扇数 + 10 × 门窗 + 100 × 棂心）
 */
export const latticeAt = (w, h, leaves, kind = 0, pattern = 0) => ({ sx: w, sy: h, sz: 0.001 * (leaves + 10 * kind + 100 * pattern) });

/**
 * 歇山山花上贴金的绶带：当中一枚圆环，两边各一个活结、一长一短两条飘带，顺着山花往两角飘下去。
 * 清官式山花的通行题材；这一幅的走线是我画的，不是照哪一座殿描的。
 * 坐标 (u, v)：u 以山花的半宽为 1，v 以山花的高为 1，都从山花脚下正中量起。带子当中略鼓，光才打得出起伏
 */
const SASH = [
  { p: [[0.05, 0.47], [0.1, 0.6], [0.19, 0.62], [0.24, 0.52], [0.17, 0.43], [0.05, 0.43]], w: 0.052 }, // 活结
  { p: [[0.05, 0.4], [0.15, 0.31], [0.26, 0.35], [0.37, 0.31], [0.44, 0.19], [0.55, 0.17], [0.66, 0.1]], w: 0.06 }, // 长的一条
  { p: [[0.03, 0.37], [0.06, 0.24], [0.15, 0.17], [0.24, 0.19], [0.32, 0.09], [0.42, 0.07]], w: 0.05 }, // 短的一条
];
function sashOrnament(sx, x, y0, z0, h) {
  const pos = [];
  const nrm = [];
  const idx = [];
  const lay = (pts, wd, closed) => {
    const base = pos.length / 3;
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
      const q = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const [nz, ny] = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
      const w = wd * (closed ? 1 : 0.78 + 0.3 * Math.sin((i / (n - 1)) * Math.PI * 3) + (i === n - 1 ? 0.35 : 0)) * 0.5; // 宽窄起伏，像在翻
      for (const s of [-1, 0, 1]) {
        pos.push(x + sx * (s ? 0 : 0.014), pts[i][1] + ny * s * w, pts[i][0] + nz * s * w);
        nrm.push(sx * (s ? 0.92 : 1), ny * s * 0.38, nz * s * 0.38);
      }
      if (!i && !closed) continue;
      const [a, b] = [base + ((i - 1 + n) % n) * 3, base + i * 3];
      for (const k of [0, 1]) {
        const quad = [a + k, b + k, b + k + 1, a + k + 1];
        const [P, Q, R] = quad.map((v) => [pos[v * 3 + 1], pos[v * 3 + 2]]);
        const out = ((Q[0] - P[0]) * (R[1] - P[1]) - (Q[1] - P[1]) * (R[0] - P[0])) * sx > 0;
        if (out) idx.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]);
        else idx.push(quad[0], quad[2], quad[1], quad[0], quad[3], quad[2]);
      }
    }
  };
  const ring = [];
  for (let k = 0; k < 14; k++) ring.push([Math.cos((k / 14) * Math.PI * 2) * h * 0.075, y0 + h * 0.45 + Math.sin((k / 14) * Math.PI * 2) * h * 0.075]);
  lay(ring, h * 0.045, true);
  for (const side of [-1, 1]) {
    for (const { p, w } of SASH) {
      const c = new THREE.CatmullRomCurve3(p.map(([u, v]) => new THREE.Vector3(side * u * z0, y0 + v * h, 0)));
      lay(c.getPoints(14).map((q) => [q.x, q.y]), h * w, false);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  return g;
}

/** 一片滴水的轮廓：[沿檐口（一垄为 1）, 往下多少米] */
export const DRIP = [[-0.27, 0], [-0.17, -0.062], [0, -0.095], [0.17, -0.062], [0.27, 0]];
/** 檐口的滴水：at 是每条瓦沟的檐口点，n 朝外的水平方向；一片下缘是圆的瓦，三个三角形 */
function drips(at, n, tw, lip) {
  const k = at.length;
  const [tx, tz] = [n[2], -n[0]]; // 沿檐口，(t × 下) 朝外
  const q = { pos: new Float32Array(k * 15), nrm: new Float32Array(k * 15), col: new Float32Array(k * 15).fill(0.8), uv: new Float32Array(k * 10), idx: new Uint32Array(k * 9) };
  at.forEach(([x, y, z], i) => {
    DRIP.forEach(([s, dy], j) => {
      const v = i * 5 + j;
      q.pos.set([x + tx * s * tw + n[0] * 0.014, y - lip * 0.8 + dy, z + tz * s * tw + n[2] * 0.014], v * 3);
      q.nrm.set([n[0] * 0.8 - tx * s * 2.2, 0.2, n[2] * 0.8 - tz * s * 2.2], v * 3);
      q.uv.set([i + 0.5, -0.3], v * 2);
    });
    q.idx.set([0, 1, 2, 0, 2, 3, 0, 3, 4].map((v) => i * 5 + v), i * 9);
  });
  return q;
}

/** 几份带索引的网格（{ pos, nrm, col, uv, idx }）拼成一份 BufferGeometry：顶点不到六万五时用 16 位索引 */
function joinIndexed(parts) {
  let nv = 0;
  let ni = 0;
  for (const p of parts) {
    nv += p.pos.length / 3;
    ni += p.idx.length;
  }
  const pos = new Float32Array(nv * 3);
  const nrm = new Float32Array(nv * 3);
  const col = new Float32Array(nv * 3);
  const uv = new Float32Array(nv * 2);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0;
  let w = 0;
  for (const p of parts) {
    pos.set(p.pos, v * 3);
    nrm.set(p.nrm, v * 3);
    col.set(p.col, v * 3);
    uv.set(p.uv, v * 2);
    for (let i = 0; i < p.idx.length; i++) idx[w++] = p.idx[i] + v;
    v += p.pos.length / 3;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

/**
 * 几份带索引的几何体合成一份，只留位置和法线，索引留着（脊、梅花钉都是管子、球、锥这些自带索引的）。
 * kit.js 的 merge 会先拆成散三角形，构件系统再焊回去；这里省掉这一来一回。有不带索引的就照旧走 merge
 */
function mergeIndexed(list) {
  const parts = list.filter(Boolean);
  if (parts.some((g) => !g.index || !g.attributes.normal)) return merge(parts);
  for (const g of parts) for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
  return parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
}

// 屋顶上重复的小件（梅花钉、脊头的圆球）每种只造一份，按位置平移复制：
// 每一枚都现造一个球体再平移，一座殿光梅花钉就有一百多枚，要好几毫秒
const BASES = new Map();
function baseGeo(key, make) {
  let b = BASES.get(key);
  if (!b) {
    const g = make();
    b = { pos: g.attributes.position.array, nrm: g.attributes.normal.array, idx: g.index.array };
    BASES.set(key, b);
  }
  return b;
}
/** 把 base 平移到 at（[x, y, z, x, y, z, …]）的每一处，拼成一份带索引的几何体（只有位置和法线） */
function copies(base, at) {
  const n = at.length / 3;
  const np = base.pos.length;
  const ni = base.idx.length;
  const nv = np / 3;
  const pos = new Float32Array(n * np);
  const nrm = new Float32Array(n * np);
  const idx = new Uint32Array(n * ni);
  for (let k = 0; k < n; k++) {
    const x = at[k * 3];
    const y = at[k * 3 + 1];
    const z = at[k * 3 + 2];
    const o = k * np;
    for (let j = 0; j < np; j += 3) {
      pos[o + j] = base.pos[j] + x;
      pos[o + j + 1] = base.pos[j + 1] + y;
      pos[o + j + 2] = base.pos[j + 2] + z;
    }
    nrm.set(base.nrm, o);
    const io = k * ni;
    for (let j = 0; j < ni; j++) idx[io + j] = base.idx[j] + k * nv;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

/**
 * 脊用的曲线：和 three 的 CatmullRomCurve3（向心参数化、不闭合）算出来的点一模一样，只是每一段的多项式系数算过一次就记住。
 * three 那个每取一个点都把这一段的系数重算一遍（三次开四次方、十几次除法），而一条脊光建弧长表就要取两百个点，
 * 一座殿十来条脊，这一项要三四毫秒
 */
class RidgeCurve extends THREE.CatmullRomCurve3 {
  constructor(points) {
    super(points);
    this.seg = [];
  }

  getPoint(t, target = new THREE.Vector3()) {
    const pts = this.points;
    const l = pts.length;
    const p = (l - 1) * t;
    let i = Math.floor(p);
    let w = p - i;
    if (w === 0 && i === l - 1) {
      i = l - 2;
      w = 1;
    }
    const c = this.seg[i] || (this.seg[i] = this.coeffs(i));
    const w2 = w * w;
    const w3 = w2 * w;
    return target.set(c[0] + c[1] * w + c[2] * w2 + c[3] * w3, c[4] + c[5] * w + c[6] * w2 + c[7] * w3, c[8] + c[9] * w + c[10] * w2 + c[11] * w3);
  }

  /** 第 i 段（pts[i] → pts[i+1]）三个坐标各自的三次多项式系数；算式、运算次序同 three */
  coeffs(i) {
    const pts = this.points;
    const l = pts.length;
    const p1 = pts[i];
    const p2 = pts[i + 1];
    // 两头各往外延一个点
    const p0 = i > 0 ? pts[i - 1] : { x: pts[0].x - pts[1].x + pts[0].x, y: pts[0].y - pts[1].y + pts[0].y, z: pts[0].z - pts[1].z + pts[0].z };
    const p3 = i + 2 < l ? pts[i + 2] : { x: pts[l - 1].x - pts[l - 2].x + pts[l - 1].x, y: pts[l - 1].y - pts[l - 2].y + pts[l - 1].y, z: pts[l - 1].z - pts[l - 2].z + pts[l - 1].z };
    const d2 = (a, b) => {
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const dz = a.z - b.z;
      return dx * dx + dy * dy + dz * dz;
    };
    let dt0 = Math.pow(d2(p0, p1), 0.25);
    let dt1 = Math.pow(d2(p1, p2), 0.25);
    let dt2 = Math.pow(d2(p2, p3), 0.25);
    if (dt1 < 1e-4) dt1 = 1.0;
    if (dt0 < 1e-4) dt0 = dt1;
    if (dt2 < 1e-4) dt2 = dt1;
    const out = [];
    for (const k of ['x', 'y', 'z']) {
      const x0 = p0[k];
      const x1 = p1[k];
      const x2 = p2[k];
      const x3 = p3[k];
      let t1 = (x1 - x0) / dt0 - (x2 - x0) / (dt0 + dt1) + (x2 - x1) / dt1;
      let t2 = (x2 - x1) / dt1 - (x3 - x1) / (dt1 + dt2) + (x3 - x2) / dt2;
      t1 *= dt1;
      t2 *= dt1;
      out.push(x1, t1, -3 * x1 + 3 * x2 - 2 * t1 - t2, 2 * x1 - 2 * x2 + t1 + t2);
    }
    return out;
  }
}
