import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 建筑几何工具库：所有构件都由这里的几个基本操作生成，单位为米，Y 轴向上。

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _n = new THREE.Vector3();

/** 只保留 position / normal，方便合并不同来源的几何体 */
export function strip(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

export function merge(list) {
  const parts = list.filter(Boolean).map(strip);
  if (parts.length === 1) return parts[0];
  return mergeGeometries(parts, false);
}

export function xf(geo, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx = 1, sy = 1, sz = 1 } = {}) {
  const g = geo.clone();
  if (s !== 1 || sx !== 1 || sy !== 1 || sz !== 1) g.scale(s * sx, s * sy, s * sz);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  if (x || y || z) g.translate(x, y, z);
  return g;
}

/**
 * 倒角石块：6 个面 + 12 条棱的斜面 + 8 个角，只有 24 个顶点、44 个三角形。
 * 顶点法线取所在平面的法线，于是棱上的斜面会自然产生一道柔和的高光——石头不会有刀锋一样的棱。
 */
export function chamferBox(w = 1, h = 1, d = 1, c = 0.03) {
  const hs = [w / 2, h / 2, d / 2];
  const cc = Math.min(c, hs[0] * 0.45, hs[1] * 0.45, hs[2] * 0.45);
  const pos = [];
  const nor = [];
  const idx = [];
  const vid = (axis, s, su, sv) => (axis * 2 + (s > 0 ? 0 : 1)) * 4 + (su > 0 ? 1 : 0) + (sv > 0 ? 2 : 0);
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    for (const s of [1, -1]) {
      for (const sv of [-1, 1]) {
        for (const su of [-1, 1]) {
          const p = [0, 0, 0];
          p[axis] = s * hs[axis];
          p[u] = su * (hs[u] - cc);
          p[v] = sv * (hs[v] - cc);
          pos.push(p[0], p[1], p[2]);
          const n = [0, 0, 0];
          n[axis] = s;
          nor.push(n[0], n[1], n[2]);
        }
      }
    }
  }
  const P = (i) => _a.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  const tri = (i0, i1, i2) => {
    const a = P(i0).clone();
    const b = P(i1).clone();
    const c2 = P(i2).clone();
    _n.subVectors(b, a).cross(_b.subVectors(c2, a));
    _c.copy(a).add(b).add(c2);
    if (_n.dot(_c) < 0) idx.push(i0, i2, i1);
    else idx.push(i0, i1, i2);
  };
  const quad = (i0, i1, i2, i3) => {
    tri(i0, i1, i2);
    tri(i0, i2, i3);
  };
  // 面
  for (let axis = 0; axis < 3; axis++) {
    for (const s of [1, -1]) quad(vid(axis, s, -1, -1), vid(axis, s, 1, -1), vid(axis, s, 1, 1), vid(axis, s, -1, 1));
  }
  // 棱：轴 a 的面与轴 b 的面之间，沿第三轴 e
  const faceVert = (axis, s, other) => {
    // other: {axisIndex: sign} for the two non-face axes
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    return vid(axis, s, other[u], other[v]);
  };
  for (let a = 0; a < 3; a++) {
    for (let b = a + 1; b < 3; b++) {
      const e = 3 - a - b;
      for (const sa of [1, -1]) {
        for (const sb of [1, -1]) {
          const A0 = faceVert(a, sa, { [b]: sb, [e]: -1 });
          const A1 = faceVert(a, sa, { [b]: sb, [e]: 1 });
          const B0 = faceVert(b, sb, { [a]: sa, [e]: -1 });
          const B1 = faceVert(b, sb, { [a]: sa, [e]: 1 });
          quad(A0, A1, B1, B0);
        }
      }
    }
  }
  // 角
  for (const sx of [1, -1]) {
    for (const sy of [1, -1]) {
      for (const sz of [1, -1]) {
        tri(faceVert(0, sx, { 1: sy, 2: sz }), faceVert(1, sy, { 2: sz, 0: sx }), faceVert(2, sz, { 0: sx, 1: sy }));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/**
 * 线脚放样：把一条剖面线（[外挑, 高度]，自下而上绕外侧走）沿水平路径（[x, z]）扫掠，转角自动斜接。
 * 檐口、台基、池沿、栏杆扶手、腰线都是它。
 *   closed     路径首尾相接（此时"外"自动取背离围合区域的一侧）
 *   flip       开放路径默认向行进方向右侧外挑，flip 则向左
 *   smoothPath 路径是曲线时用平滑法线，避免一段一段的折面
 *   caps       开放路径两端封口
 */
export function sweep(profile, path, { closed = false, flip = false, smoothPath = false, caps = false } = {}) {
  const n = path.length;
  const segCount = closed ? n : n - 1;
  let sign = flip ? -1 : 1;
  if (closed) {
    let area = 0;
    for (let i = 0; i < n; i++) {
      const p = path[i];
      const q = path[(i + 1) % n];
      area += p[0] * q[1] - q[0] * p[1];
    }
    sign = area > 0 ? -1 : 1;
    if (flip) sign = -sign;
  }
  // 每段的方向与外法线
  const segN = [];
  const segD = [];
  for (let i = 0; i < segCount; i++) {
    const p = path[i];
    const q = path[(i + 1) % n];
    let dx = q[0] - p[0];
    let dz = q[1] - p[1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    segD.push([dx, dz]);
    segN.push([-dz * sign, dx * sign]);
  }
  // 每个路径顶点的斜接方向与放大系数
  const mit = [];
  for (let i = 0; i < n; i++) {
    const prev = closed ? segN[(i - 1 + segCount) % segCount] : segN[Math.max(0, i - 1)];
    const next = closed ? segN[i % segCount] : segN[Math.min(segCount - 1, i)];
    let mx = prev[0] + next[0];
    let mz = prev[1] + next[1];
    const l = Math.hypot(mx, mz) || 1;
    mx /= l;
    mz /= l;
    const k = 1 / Math.max(0.25, mx * next[0] + mz * next[1]);
    mit.push([mx, mz, k]);
  }
  const pos = [];
  const nor = [];
  const pt = (i, j, out) => {
    const p = path[i % n];
    const m = mit[i % n];
    const pr = profile[j];
    return out.set(p[0] + m[0] * m[2] * pr[0], pr[1], p[1] + m[1] * m[2] * pr[0]);
  };
  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const v3 = new THREE.Vector3();
  const fn = new THREE.Vector3();
  const pushTri = (a, na, b, nb, c, nc, ref) => {
    _n.subVectors(b, a).cross(_b.subVectors(c, a));
    if (_n.dot(ref) < 0) {
      pos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
      nor.push(na.x, na.y, na.z, nc.x, nc.y, nc.z, nb.x, nb.y, nb.z);
    } else {
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      nor.push(na.x, na.y, na.z, nb.x, nb.y, nb.z, nc.x, nc.y, nc.z);
    }
  };
  const nA = new THREE.Vector3();
  const nB = new THREE.Vector3();
  for (let i = 0; i < segCount; i++) {
    const i1 = i + 1;
    for (let j = 0; j < profile.length - 1; j++) {
      const dxp = profile[j + 1][0] - profile[j][0];
      const dyp = profile[j + 1][1] - profile[j][1];
      const lp = Math.hypot(dxp, dyp);
      if (lp < 1e-6) continue;
      const px = dyp / lp; // 剖面法线：外挑方向分量
      const py = -dxp / lp; // 剖面法线：向上分量
      pt(i, j, v0);
      pt(i1, j, v1);
      pt(i1, j + 1, v2);
      pt(i, j + 1, v3);
      fn.set(segN[i][0] * px, py, segN[i][1] * px).normalize();
      if (smoothPath) {
        const ma = mit[i % n];
        const mb = mit[i1 % n];
        nA.set(ma[0] * px, py, ma[1] * px).normalize();
        nB.set(mb[0] * px, py, mb[1] * px).normalize();
      } else {
        nA.copy(fn);
        nB.copy(fn);
      }
      pushTri(v0, nA, v1, nB, v2, nB, fn);
      pushTri(v0, nA, v2, nB, v3, nA, fn);
    }
  }
  if (caps && !closed) {
    const contour = profile.map((p) => new THREE.Vector2(p[0], p[1]));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const end of [0, n - 1]) {
      const d = segD[end === 0 ? 0 : segCount - 1];
      const ref = fn.set(d[0], 0, d[1]).multiplyScalar(end === 0 ? -1 : 1).clone();
      for (const t of tris) {
        pt(end, t[0], v0);
        pt(end, t[1], v1);
        pt(end, t[2], v2);
        pushTri(v0, ref, v1, ref, v2, ref, ref);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** 旋转体：柱身、宝瓶栏杆、花盆、水盘、宝顶 */
export function lathe(points, segments = 20) {
  return strip(new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(Math.max(0, p[0]), p[1])), segments));
}

/** 把一个 XY 平面上的轮廓沿 Z 拉伸成板（居中），可带倒角：涡卷、山花、兽面都用它 */
export function extrudeOutline(points, depth, { bevel = 0, holes = [], curveSegments = 6 } = {}) {
  const shape = new THREE.Shape(points.map((p) => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1]))));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments,
  });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return strip(g);
}

/** 拱券的一块券石：圆环扇形棱柱。r0/r1 内外半径，a0/a1 起止角（从 +X 逆时针，弧度），depth 为进深 */
export function voussoir(r0, r1, a0, a1, depth, steps = 3) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([Math.cos(a) * r1, Math.sin(a) * r1]);
  }
  for (let i = steps; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([Math.cos(a) * r0, Math.sin(a) * r0]);
  }
  return extrudeOutline(pts, depth, { bevel: Math.min(0.02, depth * 0.1) });
}

/** 平面螺旋涡卷的轮廓点（阿基米德螺线带），用于拉伸成巴洛克涡卷 */
export function spiralBand(cx, cy, rStart, rEnd, turns, width, startAngle = 0, dir = 1, steps = 40) {
  const outer = [];
  const inner = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = startAngle + dir * t * turns * Math.PI * 2;
    const r = rStart + (rEnd - rStart) * t;
    const w = width * (1 - t * 0.55);
    outer.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    inner.push([cx + Math.cos(a) * Math.max(0.001, r - w), cy + Math.sin(a) * Math.max(0.001, r - w)]);
  }
  return outer.concat(inner.reverse());
}

/** 参数曲面网格（带厚度可选）：叶片、贝壳、屋面等自由形体 */
export function surface(fn, nu, nv, { doubleSided = false } = {}) {
  const pos = [];
  const idx = [];
  const p = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      fn(i / nu, j / nv, p);
      pos.push(p.x, p.y, p.z);
    }
  }
  const row = nu + 1;
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * row + i;
      const b = a + 1;
      const c = a + row + 1;
      const d = a + row;
      idx.push(a, b, c, a, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const front = strip(g);
  if (!doubleSided) return front;
  // 背面：复制一份、翻转绕序与法线（不能共用顶点，否则正反法线会互相抵消）
  const back = front.clone();
  const bp = back.attributes.position.array;
  const bn = back.attributes.normal.array;
  for (let i = 0; i < bp.length; i += 9) {
    for (let k = 0; k < 3; k++) {
      const t = bp[i + 3 + k];
      bp[i + 3 + k] = bp[i + 6 + k];
      bp[i + 6 + k] = t;
      const tn = bn[i + 3 + k];
      bn[i + 3 + k] = bn[i + 6 + k];
      bn[i + 6 + k] = tn;
    }
  }
  for (let i = 0; i < bn.length; i++) bn[i] = -bn[i];
  return mergeGeometries([front, back], false);
}

export function triCount(geo) {
  return (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
}

/** 把一圈 [x, z] 轮廓三角化成一张朝上的水平面（池底、水面、铺地） */
export function flatShape(outline, y = 0) {
  const contour = outline.map((p) => new THREE.Vector2(p[0], p[1]));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  const pos = [];
  for (const t of tris) {
    const a = outline[t[0]];
    const b = outline[t[1]];
    const c = outline[t[2]];
    // 叉积的 y 分量决定朝向：朝下就交换两点
    const ny = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
    if (ny >= 0) pos.push(a[0], y, a[1], b[0], y, b[1], c[0], y, c[1]);
    else pos.push(a[0], y, a[1], c[0], y, c[1], b[0], y, b[1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const n = new Float32Array(pos.length);
  for (let i = 1; i < n.length; i += 3) n[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return g;
}

/** 两点之间的一段圆台（四肢、鹿角、枝干） */
export function limb(p0, p1, r0, r1, seg = 7) {
  const a = new THREE.Vector3(...p0);
  const b = new THREE.Vector3(...p1);
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q);
  g.translate(a.x, a.y, a.z);
  const j0 = new THREE.SphereGeometry(r0, seg, 5);
  j0.translate(a.x, a.y, a.z);
  const j1 = new THREE.SphereGeometry(r1, seg, 5);
  j1.translate(b.x, b.y, b.z);
  return merge([g, j0, j1]);
}
