import * as THREE from 'three';
import { extrudeOutline, lathe, merge, strip, xf } from './kit.js';
import { mirrorX } from './classical.js';

/**
 * 中式琉璃瓦屋顶（矩形平面）。西洋楼"中西合璧"最直观的地方，就是巴洛克石墙上扣着这样的屋顶。
 *
 *   w, d        檐口外包尺寸
 *   topW, topD  屋面上沿尺寸：topD = 0 是庑殿顶（正脊长 topW）；都为 0 是攒尖；都不为 0 是重檐的下檐
 *   rise        屋面总高
 *
 * 做法（屋面曲线的思路参考了同机「故宫微缩」项目里验证过的写法）：
 *   · 屋面高度是平面位置的函数：自檐口向上分排，中段下凹（举折）；
 *   · 翼角的起翘、出翘按到屋角的距离三次方衰减，并沿坡向上按平方消失 —— 翘角是檐口的事；
 *     因为只依赖平面位置，相邻两坡在垂脊处天然吻合；
 *   · 瓦垄是真实几何：每垄一道半圆筒瓦，垄与垄平行，在垂脊处被斜切；檐口垂下一道勾头滴水。
 * 返回 { tiles, hips, ridge, soffit }，分别挂不同材质。
 */
export function tiledRoof({ w, d, topW = 0, topD = 0, rise, curl = null, flare = null, sag = 0.13, tile = 0.34, rows = 9, lip = 0.11, seed = 1, orn = 1 }) {
  const hw = w / 2;
  const hd = d / 2;
  const tw = topW / 2;
  const td = topD / 2;
  const runX = Math.max(1e-3, hw - tw);
  const runZ = Math.max(1e-3, hd - td);
  const short = Math.min(w, d);
  const CURL = curl ?? 0.055 * short;
  const FLARE = flare ?? 0.03 * short;
  const Lc = 0.42 * short;
  const TILE_H = Math.min(0.085, tile * 0.24);
  const prof = (t) => t - sag * Math.sin(Math.PI * t);

  // 平面位置 → 屋面点
  const out = new THREE.Vector3();
  const surf = (px, pz) => {
    const ex = hw - Math.abs(px);
    const ez = hd - Math.abs(pz);
    const t = Math.max(0, Math.min(1, Math.min(ex / runX, ez / runZ)));
    const a = Math.max(0, 1 - Math.hypot(ex, ez) / Lc);
    const k = a * a * a * (1 - t) * (1 - t);
    const fl = FLARE * k;
    return out.set(px + Math.sign(px) * fl, rise * prof(t) + CURL * k, pz + Math.sign(pz) * fl);
  };

  // 一垄瓦的横剖面：[横向位置(占垄宽比例), 高度系数, 明暗]
  const PROFILE = [
    [0.0, 0.0, 0.66], [0.28, 0.0, 0.7], [0.37, 0.6, 0.9], [0.5, 1.0, 1.0], [0.63, 0.6, 0.9], [0.72, 0.0, 0.7],
  ];
  let rs = seed * 7919 + 13;
  const rnd = () => {
    rs = (rs * 16807) % 2147483647;
    return rs / 2147483647;
  };

  const faces = [];
  // axis: 0 = 前后坡（瓦垄沿 x 排列，朝 ±z），1 = 两山（瓦垄沿 z 排列，朝 ±x）
  const buildFace = (axis, sgn) => {
    const half = axis === 0 ? hw : hd; // 沿檐口方向的半长
    const run = axis === 0 ? runZ : runX; // 本坡的水平进深
    const otherRun = axis === 0 ? runX : runZ;
    const nCols = Math.max(2, Math.round((half * 2) / tile));
    const tileW = (half * 2) / nCols;
    const across = [];
    for (let c = 0; c < nCols; c++) {
      const tint = 0.9 + rnd() * 0.16;
      for (const p of PROFILE) across.push([-half + (c + p[0]) * tileW, p[1] * TILE_H, p[2] * tint]);
    }
    across.push([half, 0, 0.68]);
    const nA = across.length;
    const nR = rows + 2; // 多一排：檐口的勾头滴水
    const pos = new Float32Array(nA * nR * 3);
    const col = new Float32Array(nA * nR * 3);
    const uvs = new Float32Array(nA * nR * 2); // u：第几垄 + 垄内位置；v：沿坡面自檐口向上的距离（米）—— 着色器按它分出一块块瓦
    for (let i = 0; i < nA; i++) {
      const c = across[i][0];
      const eMax = Math.min(run, ((half - Math.abs(c)) * run) / otherRun); // 到垂脊为止
      for (let r = 0; r < nR; r++) {
        const rr = Math.max(0, r - 1);
        const e = eMax * (rr / rows);
        const p = axis === 0 ? surf(c, sgn * (hd - e)) : surf(sgn * (hw - e), c);
        const o = (i * nR + r) * 3;
        pos[o] = p.x;
        pos[o + 1] = p.y + across[i][1] - (r === 0 ? lip : 0);
        pos[o + 2] = p.z;
        // 越靠屋脊越亮一点、檐口勾头略暗：瓦面不是一色
        const shade = across[i][2] * (r === 0 ? 0.8 : 0.9 + 0.1 * (rr / rows));
        col[o] = col[o + 1] = col[o + 2] = shade;
        uvs[(i * nR + r) * 2] = (c + half) / tileW;
        uvs[(i * nR + r) * 2 + 1] = r === 0 ? -0.12 : e * 1.12;
      }
    }
    const idx = [];
    for (let i = 0; i < nA - 1; i++) {
      for (let r = 0; r < nR - 1; r++) {
        const a = i * nR + r;
        const b = (i + 1) * nR + r;
        idx.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // 法线应朝上：朝下就翻转绕序
    const nrm = g.attributes.normal;
    let sy = 0;
    for (let i = 0; i < nrm.count; i += 7) sy += nrm.getY(i);
    if (sy < 0) {
      for (let i = 0; i < idx.length; i += 3) {
        const t = idx[i + 1];
        idx[i + 1] = idx[i + 2];
        idx[i + 2] = t;
      }
      g.setIndex(idx);
      g.computeVertexNormals();
    }
    faces.push(g.toNonIndexed());

    // 檐口的瓦当：每垄筒瓦的檐端是一枚圆形的"勾头"，两垄之间垂下一片尖底的"滴水"
    const oPos = [];
    const oNor = [];
    const oCol = [];
    const oUv = [];
    const nOut = axis === 0 ? [0, 0, sgn] : [sgn, 0, 0];
    const eave = (c) => {
      const p = axis === 0 ? surf(c, sgn * hd) : surf(sgn * hw, c);
      return [p.x, p.y, p.z];
    };
    const at = (p, da, dy, outward) => (axis === 0 ? [p[0] + da, p[1] + dy, p[2] + sgn * outward] : [p[0] + sgn * outward, p[1] + dy, p[2] + da]);
    const tri = (a, b, c, shade, u) => {
      const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
      const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      for (const q of nx * nOut[0] + nz * nOut[2] >= 0 ? [a, b, c] : [a, c, b]) {
        oPos.push(q[0], q[1], q[2]);
        oNor.push(nOut[0], nOut[1], nOut[2]);
        oCol.push(shade, shade, shade);
        oUv.push(u, -0.3);
      }
    };
    for (let c = 0; c < nCols; c++) {
      const tint = across[c * PROFILE.length + 3][2];
      const p = eave(-half + (c + 0.5) * tileW);
      const R = tileW * 0.25;
      const cy = TILE_H * 0.3 - lip * 0.5;
      const ctr = at(p, 0, cy, 0.03);
      for (let k = 0; k < 8; k++) {
        const a0 = (k / 8) * Math.PI * 2;
        const a1 = ((k + 1) / 8) * Math.PI * 2;
        tri(ctr, at(p, Math.cos(a0) * R, cy + Math.sin(a0) * R, 0.03), at(p, Math.cos(a1) * R, cy + Math.sin(a1) * R, 0.03), tint * 1.06, c + 0.5);
      }
      if (c > 0) {
        const q = eave(-half + c * tileW);
        tri(at(q, -tileW * 0.27, -lip * 0.85, 0.012), at(q, tileW * 0.27, -lip * 0.85, 0.012), at(q, 0, -lip * 0.85 - 0.14, 0.012), tint * 0.8, c);
      }
    }
    const og = new THREE.BufferGeometry();
    og.setAttribute('position', new THREE.Float32BufferAttribute(oPos, 3));
    og.setAttribute('normal', new THREE.Float32BufferAttribute(oNor, 3));
    og.setAttribute('color', new THREE.Float32BufferAttribute(oCol, 3));
    og.setAttribute('uv', new THREE.Float32BufferAttribute(oUv, 2));
    faces.push(og);
  };
  buildFace(0, 1);
  buildFace(0, -1);
  buildFace(1, 1);
  buildFace(1, -1);
  const tiles = mergeKeepColor(faces);

  // 垂脊：沿四条屋角线走的脊筒，下端翘起，蹲着一排小兽
  const hipParts = [];
  for (const sx of [1, -1]) {
    for (const sz of [1, -1]) {
      const pts = [];
      const n = 12;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const p = surf(sx * (hw - t * runX), sz * (hd - t * runZ));
        pts.push(new THREE.Vector3(p.x, p.y + 0.1, p.z));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.TubeGeometry(curve, 16, 0.14 * orn, 6, false);
      hipParts.push(tube);
      // 脊端的套兽 / 仙人
      const tip = new THREE.SphereGeometry(0.19 * orn, 8, 6);
      tip.scale(1, 1.25, 1);
      tip.translate(pts[0].x, pts[0].y + 0.16 * orn, pts[0].z);
      hipParts.push(tip);
      const len = curve.getLength();
      const beasts = Math.min(5, Math.max(2, Math.floor(len / 1.3)));
      for (let k = 0; k < beasts; k++) {
        const u = (0.55 + k * 0.5) / len;
        if (u > 0.5) break;
        const q = curve.getPointAt(u);
        const beast = new THREE.ConeGeometry(0.1 * orn, 0.34 * orn, 5);
        beast.translate(q.x, q.y + 0.27 * orn, q.z);
        hipParts.push(beast);
      }
    }
  }
  const hips = merge(hipParts);

  // 正脊与两端的正吻（庑殿顶）；攒尖顶则是宝顶
  let ridge = null;
  if (td < 1e-3 && tw > 1e-3) {
    const beam = new THREE.BoxGeometry(tw * 2 + 0.5 * orn, 0.42 * orn, 0.34 * orn);
    beam.translate(0, rise + 0.16 * orn, 0);
    const cap = new THREE.CylinderGeometry(0.13 * orn, 0.13 * orn, tw * 2 + 0.5 * orn, 8);
    cap.rotateZ(Math.PI / 2);
    cap.translate(0, rise + 0.42 * orn, 0);
    const wen = extrudeOutline(
      [[-0.36, 0], [0.38, 0], [0.42, 0.5], [0.3, 0.95], [0.05, 1.2], [-0.28, 1.16], [-0.46, 0.9], [-0.22, 0.84], [-0.08, 0.62], [-0.32, 0.46]],
      0.3,
      { bevel: 0.03 },
    );
    wen.scale(orn, orn, orn);
    ridge = merge([beam, cap, xf(wen, { x: tw + 0.2 * orn, y: rise - 0.02 }), xf(mirrorX(wen), { x: -tw - 0.2 * orn, y: rise - 0.02 })]);
  } else if (td < 1e-3 && tw < 1e-3) {
    ridge = xf(
      lathe([[0, 0], [0.42, 0], [0.46, 0.12], [0.3, 0.2], [0.24, 0.34], [0.4, 0.52], [0.44, 0.72], [0.3, 0.94], [0.12, 1.06], [0.1, 1.3], [0.17, 1.42], [0.06, 1.62], [0, 1.7]], 12),
      { y: (rise - 0.08) / orn },
    );
    ridge.scale(orn, orn, orn);
  }

  // 檐底：自檐口向内收到墙面的一圈底板。uv：u = 沿檐口的米数，v = 0（檐口）→ 1（墙根）——
  // 着色器按它画出一根根椽子和椽子之间的望板
  const over = Math.min(runX, runZ, 1.5);
  const seg = 14;
  const sPos = [];
  const sUv = [];
  const edge = (axis, sgn) => {
    const half = axis === 0 ? hw : hd;
    const P = (c, inset) => {
      const p = axis === 0 ? surf(c, sgn * hd) : surf(sgn * hw, c);
      const q = [p.x, p.y - lip - 0.04, p.z];
      if (inset) {
        if (axis === 0) q[2] -= sgn * over;
        else q[0] -= sgn * over;
        q[1] -= 0.12;
      }
      return q;
    };
    for (let i = 0; i < seg; i++) {
      const c0 = -half + (i / seg) * half * 2;
      const c1 = -half + ((i + 1) / seg) * half * 2;
      const a = [P(c0, false), [c0 + half, 0]];
      const b = [P(c1, false), [c1 + half, 0]];
      const c = [P(c1, true), [c1 + half, 1]];
      const e = [P(c0, true), [c0 + half, 1]];
      for (const t of [[a, b, c], [a, c, e]]) {
        // 檐底朝下：按法线决定绕序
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
  edge(1, 1);
  edge(1, -1);
  const soffit = new THREE.BufferGeometry();
  soffit.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  soffit.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
  soffit.computeVertexNormals();

  return { tiles, hips: withColor(hips), ridge: ridge ? withColor(ridge) : null, soffit, surf: (x, z) => surf(x, z).clone() };
}

/** 琉璃材质开了顶点色，所以脊件也要带一份（纯白）顶点色，否则会被渲染成黑色 */
export function withColor(geo, v = 1) {
  const n = geo.attributes.position.count;
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(v), 3));
  return geo;
}

/** 合并带顶点色的几何体（保留 position / normal / color） */
function mergeKeepColor(list) {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o);
    nor.set(g.attributes.normal.array, o);
    col.set(g.attributes.color.array, o);
    uv.set(g.attributes.uv.array, (o / 3) * 2);
    o += g.attributes.position.count * 3;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

export { strip };

/**
 * 一攒斗栱（简化的三踩）：坐斗上出一道横栱、一道外挑的翘，栱上托三个升，翘头再托一道外拽栱。
 * 原点在墙面、底面中心，向 +z 出挑约半米，高约 0.36 米。
 */
export function bracketGeo() {
  const box = (w, h, d, x, y, z) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y + h / 2, z);
    return g;
  };
  const parts = [
    box(0.2, 0.12, 0.2, 0, 0, 0.1), // 坐斗
    box(0.58, 0.09, 0.1, 0, 0.12, 0.08), // 正心栱
    box(0.1, 0.09, 0.52, 0, 0.12, 0.26), // 翘
    box(0.52, 0.08, 0.09, 0, 0.21, 0.47), // 外拽栱
    box(0.1, 0.07, 0.16, 0, 0.29, 0.5), // 耍头
  ];
  for (const x of [-0.23, 0, 0.23]) parts.push(box(0.11, 0.08, 0.11, x, 0.21, 0.08)); // 三个升
  for (const x of [-0.2, 0.2]) parts.push(box(0.1, 0.07, 0.1, x, 0.29, 0.47));
  return merge(parts);
}

/**
 * 一圈额枋（只有四个立面）：画着彩画的梁。uv：u 以"开间"计（每边恰好排整数个，所以彩画的箍头落在转角），v 自下而上 0..1。
 */
export function paintedBand(w, d, h, bay = 3.4) {
  const hw = w / 2;
  const hd = d / 2;
  const pos = [];
  const uv = [];
  const idx = [];
  const sides = [
    [[-hw, hd], [hw, hd]],
    [[hw, hd], [hw, -hd]],
    [[hw, -hd], [-hw, -hd]],
    [[-hw, -hd], [-hw, hd]],
  ];
  let u0 = 0;
  for (const [a, b] of sides) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(len / bay));
    const base = pos.length / 3;
    pos.push(a[0], 0, a[1], b[0], 0, b[1], b[0], h, b[1], a[0], h, a[1]);
    uv.push(u0, 0, u0 + n, 0, u0 + n, 1, u0, 1);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    u0 += n;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
