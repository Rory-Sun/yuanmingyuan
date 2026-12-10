import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { merge } from './kit.js';
import { vertexNormals } from './normals.js';

/**
 * 中式建筑的屋顶：歇山（xieshan）、硬山 / 悬山（gable），可做卷棚（脊是圆的，没有正脊和吻）。
 * 圆明园的殿宇多是灰筒瓦卷棚顶（《四十景图》上一色的灰瓦），和西洋楼那边的琉璃庑殿顶是两回事，所以另写。
 *
 *   w, d    檐口外包尺寸（x 是面阔方向，z 是进深方向）
 *   rise    檐口到脊的高度
 *   shou    歇山的"收山"：山面那一坡从檐口往里收多少米就到山花（只有 xieshan 用）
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
  // 举折：中段下凹；卷棚到脊上收成圆的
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
  const H = (t) => (rise * prof(t)) / top;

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

  const PROFILE = [
    [0.0, 0.0, 0.62], [0.28, 0.0, 0.66], [0.37, 0.6, 0.9], [0.5, 1.0, 1.0], [0.63, 0.6, 0.9], [0.72, 0.0, 0.66],
  ];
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
    const across = [];
    for (let c = 0; c < nCols; c++) {
      const tint = 0.88 + rnd() * 0.2;
      for (const p of PROFILE) across.push([-half + (c + p[0]) * tileW, p[1] * TILE_H, p[2] * tint]);
    }
    across.push([half, 0, 0.64]);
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
        const p = axis === 0 ? surf(c, sgn * (hd - e)) : surf(sgn * (hw - e), c);
        const o = (i * nR + r) * 3;
        pos[o] = p.x;
        pos[o + 1] = p.y + across[i][1] - (r === 0 ? lip : 0);
        pos[o + 2] = p.z;
        const shade = across[i][2] * (r === 0 ? 0.8 : 0.9 + 0.1 * (rr / rows));
        col[o] = col[o + 1] = col[o + 2] = shade;
        uvs[(i * nR + r) * 2] = (c + half) / tileW;
        uvs[(i * nR + r) * 2 + 1] = r === 0 ? -0.12 : e * 1.12;
      }
    }
    const idx = new Uint32Array((nA - 1) * (nR - 1) * 6);
    let w = 0;
    for (let i = 0; i < nA - 1; i++) {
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
    // 檐口的勾头（每垄筒瓦檐端一枚圆瓦当）：一个圆心、一圈六个点，六个三角形
    const nOut = axis === 0 ? [0, 0, sgn] : [sgn, 0, 0];
    const cap = { pos: new Float32Array(nCols * 21), nrm: new Float32Array(nCols * 21), col: new Float32Array(nCols * 21).fill(0.95), uv: new Float32Array(nCols * 14), idx: new Uint32Array(nCols * 18) };
    let ci = 0;
    const R = tileW * 0.25;
    const cy = TILE_H * 0.3 - lip * 0.5;
    // 一圈六个点相对圆心的偏移（沿檐口方向、竖直方向）
    const ringDa = [0];
    const ringDy = [cy];
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * Math.PI * 2;
      ringDa.push(Math.cos(a0) * R);
      ringDy.push(cy + Math.sin(a0) * R);
    }
    const q = new Float64Array(21); // 这一枚的七个点（未取整的坐标，判断朝向用）
    for (let c = 0; c < nCols; c++) {
      const cc = -half + (c + 0.5) * tileW;
      const p = axis === 0 ? surf(cc, sgn * hd) : surf(sgn * hw, cc);
      const ex = p.x;
      const ey = p.y;
      const ez = p.z;
      const v0 = c * 7;
      for (let k = 0; k < 7; k++) {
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
      for (let k = 0; k < 6; k++) {
        const a = 3 * (1 + k);
        const b = 3 * (1 + ((k + 1) % 6));
        const nx = (q[a + 1] - q[1]) * (q[b + 2] - q[2]) - (q[a + 2] - q[2]) * (q[b + 1] - q[1]);
        const nz = (q[a] - q[0]) * (q[b + 1] - q[1]) - (q[a + 1] - q[1]) * (q[b] - q[0]);
        const out = nx * nOut[0] + nz * nOut[2] >= 0;
        cap.idx[ci++] = v0;
        cap.idx[ci++] = v0 + 1 + (out ? k : (k + 1) % 6);
        cap.idx[ci++] = v0 + 1 + (out ? (k + 1) % 6 : k);
      }
    }
    parts.push(cap);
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
  const ball = (p, r) => copies(baseGeo(`ball-${r}`, () => new THREE.SphereGeometry(r, 7, 5)), [p.x, p.y, p.z]);
  const gx = hw - g; // 山花所在的 x（歇山）；硬山、悬山就是屋面的两头
  // 脊顶：卷棚是一道圆的"罗锅"过垄脊，否则是正脊加两头的吻
  if (juanpeng) {
    const r = tube([new THREE.Vector3(-gx - 0.05, rise + 0.02, 0), new THREE.Vector3(0, rise + 0.02, 0), new THREE.Vector3(gx + 0.05, rise + 0.02, 0)], 0.17, 4);
    r.scale(1, 0.7, 1.9);
    r.translate(0, (rise + 0.02) * 0.3, 0);
    ridgeParts.push(r);
  } else {
    const beam = new THREE.BoxGeometry(gx * 2 + 0.3, 0.46, 0.3);
    beam.translate(0, rise + 0.2, 0);
    ridgeParts.push(beam);
    for (const s of [-1, 1]) {
      const wen = new THREE.BoxGeometry(0.5, 1.0, 0.32);
      wen.translate(s * (gx + 0.05), rise + 0.5, 0);
      ridgeParts.push(wen);
    }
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
        pts.push(new THREE.Vector3(x, surf(x, z).y + 0.09, z));
      }
      ridgeParts.push(tube(pts, 0.13));
      ridgeParts.push(ball(pts[pts.length - 1], 0.17));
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
          pts.push(new THREE.Vector3(p.x, p.y + 0.1, p.z));
        }
        // 几只小兽站在同一条曲线上：和脊共用一条曲线，弧长表只算一次
        const curve = new RidgeCurve(pts);
        ridgeParts.push(tube(pts, 0.13, 12, curve));
        ridgeParts.push(ball(pts[0].clone().add(new THREE.Vector3(0, 0.1, 0)), hd < 3.5 ? 0.09 : 0.12));
        const len = curve.getLength();
        for (let k = 0; k < (hd < 3.5 ? 0 : 3); k++) {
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
      ridgeParts.push(tube([new THREE.Vector3(sx * (gx + 0.02), y, -(hd - g)), new THREE.Vector3(sx * (gx + 0.02), y, 0), new THREE.Vector3(sx * (gx + 0.02), y, hd - g)], 0.12, 4));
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
    const n = 14;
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
        const ya = H((hd - Math.abs(za)) / hd) - 0.02;
        const yb = H((hd - Math.abs(zb)) / hd) - 0.02;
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
      // 山花当中一个金色的绶带：一枚圆盘、两条垂带（只有歇山、山花够大才做）
      if (hip && rise - y0 > 1.2) {
        const xh = sx * (gx - 0.22 + 0.025);
        const yc = y0 + (rise - y0) * 0.5;
        const R = Math.min(0.4, (rise - y0) * 0.16);
        const disc = new THREE.CylinderGeometry(R, R, 0.03, 18);
        disc.rotateZ(Math.PI / 2);
        disc.translate(xh, yc, 0);
        goldParts.push(disc);
        // 山花结带：圆盘两边各一个扁圆的结，下面两条飘带，先陡后缓地往两边飘下去
        const seg = (z0b, y0b, ang, len, wd, s2) => {
          const bx = new THREE.BoxGeometry(0.03, wd, len);
          bx.rotateX(s2 * ang); // +z 的一头往下
          bx.translate(xh, yc + y0b - Math.sin(ang) * len * 0.5, s2 * (z0b + Math.cos(ang) * len * 0.5));
          goldParts.push(bx);
          return [z0b + Math.cos(ang) * len, y0b - Math.sin(ang) * len];
        };
        for (const s2 of [-1, 1]) {
          const lp = new THREE.CylinderGeometry(R * 0.62, R * 0.62, 0.03, 16);
          lp.rotateZ(Math.PI / 2);
          lp.scale(1, 0.55, 1);
          lp.rotateX(-s2 * 0.3);
          lp.translate(xh, yc + R * 0.12, s2 * R * 1.3);
          goldParts.push(lp);
          const [z1, y1] = seg(R * 0.3, -R * 0.75, 1.1, R * 1.6, R * 0.26, s2);
          seg(z1 - 0.02, y1 + 0.02, 0.55, R * 1.4, R * 0.34, s2);
        }
      }
    }
  }
  const gable = gableParts.length ? merge(gableParts) : null;
  const gold = goldParts.length ? mergeIndexed(goldParts) : null;

  // ---- 檐底 ----
  const over = Math.min(hd * 0.5, 1.5);
  const seg = eaveSeg;
  const sPos = [];
  const sUv = [];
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
      return [p.x, p.y - 0.2, p.z];
    };
    for (let i = 0; i < seg; i++) {
      const c0 = -half + (i / seg) * half * 2;
      const c1 = -half + ((i + 1) / seg) * half * 2;
      const a = [Pt(c0, false), [c0 + half, 0]];
      const b = [Pt(c1, false), [c1 + half, 0]];
      const c = [Pt(c1, true), [c1 + half, 1]];
      const e = [Pt(c0, true), [c0 + half, 1]];
      // 连檐朝外的一面
      const fa = [Pt(c0, 2), [c0 + half, 0.05]];
      const fb = [Pt(c1, 2), [c1 + half, 0.05]];
      for (const t of [[a, b, fb], [a, fb, fa]]) {
        const [p0, p1, p2] = t.map((v) => v[0]);
        const nx = (p1[1] - p0[1]) * (p2[2] - p0[2]) - (p1[2] - p0[2]) * (p2[1] - p0[1]);
        const nz = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
        const outw = axis === 0 ? nz * sgn : nx * sgn;
        for (const v of outw >= 0 ? t : [t[0], t[2], t[1]]) {
          sPos.push(...v[0]);
          sUv.push(...v[1]);
        }
      }
      for (const t of [[a, b, c], [a, c, e]]) {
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
 * 一面墙上的门窗：每个开间一块面片，着色器按 uv 画出隔扇（u：一格 = 一扇；v：米，自下而上）。
 * kind 0 = 隔扇门（下面是裙板），1 = 槛窗（v 加 10：整扇都是棂格）
 */
export function latticePanel(w, h, leaves, kind = 0, pattern = 0) {
  const g = new THREE.BufferGeometry();
  const v0 = kind ? 10 : 0;
  const u0 = pattern * 100; // 棂心式样记在 u 的百位上（见 patch.js 的 Y_LATTICE）
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, 0, w / 2, 0, 0, w / 2, h, 0, -w / 2, h, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u0 + leaves, v0, u0 + leaves, v0 + h, u0, v0 + h], 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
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
