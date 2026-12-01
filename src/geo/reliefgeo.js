import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getRelief, RELIEF_SIZE } from '../materials/relief.js';

// 带浮雕的几何体：每个顶点除了位置、法线，还带 uv（格内坐标）与 aTile（浮雕图集里的格子）。
// 一个构件里雕刻面与素面要合并成一体（否则幸存构件各自微倾，面皮会和石身错开），
// 所以素面也要带这两个属性 —— 指向图集里一小块纯平的"空白格"。

const rectOf = (name) => {
  const t = getRelief().tiles[name];
  if (!t) throw new Error(`没有这块浮雕：${name}`);
  return t.rect;
};

// 浮雕最高处凸出石面多少米（要与材质库里 marbleRelief 的 relief 一致）
const DEPTH = 0.05;

/** 浮雕在格内 (u, v) 处的高度 0..1（双线性取样）。图集的高度图已释放时返回 0 */
function heightAt(rect, u, v) {
  const R = getRelief();
  const H = R.height;
  if (!H) return 0;
  const S = RELIEF_SIZE;
  const x = Math.min(S - 1.001, Math.max(0, (rect[0] + u * rect[2]) * S - 0.5));
  const y = Math.min(R.rows - 1.001, Math.max(0, (1 - (rect[1] + v * rect[3])) * S - 0.5));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const a = H[y0 * S + x0];
  const b = H[y0 * S + x0 + 1];
  const c = H[(y0 + 1) * S + x0];
  const d = H[(y0 + 1) * S + x0 + 1];
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

/**
 * 把一块浮雕真正顶起来的网格：在 [x0, x1] × [y0, y1] 上按 res（米）打格子，每个顶点沿 +z 抬高"浮雕高度 × DEPTH"。
 * 法线仍取平面的法线 —— 明暗交给材质里的浮雕法线去算，几何起伏只负责轮廓和遮挡，两者不重复。
 * inside(x, y)：只在轮廓内的格子上出面；轮廓边上一圈的顶点高度压回 0，和底下的平面接上。
 */
function raised(x0, y0, x1, y1, z, rect, uvOf, res, inside = null) {
  const nx = Math.max(2, Math.ceil((x1 - x0) / res));
  const ny = Math.max(2, Math.ceil((y1 - y0) / res));
  const W = nx + 1;
  const X = (i) => x0 + ((x1 - x0) * i) / nx;
  const Y = (j) => y0 + ((y1 - y0) * j) / ny;
  const ok = new Uint8Array(W * (ny + 1)).fill(1);
  if (inside) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) ok[j * W + i] = inside(X(i), Y(j)) ? 1 : 0;
  const cell = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && ok[j * W + i] && ok[j * W + i + 1] && ok[(j + 1) * W + i] && ok[(j + 1) * W + i + 1];
  const hgt = new Float32Array(W * (ny + 1));
  const uvs = new Float32Array(W * (ny + 1) * 2);
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const [u, v] = uvOf(X(i), Y(j));
      uvs[(j * W + i) * 2] = u;
      uvs[(j * W + i) * 2 + 1] = v;
      // 四周的格子都在才算"里面的"顶点
      if (cell(i - 1, j - 1) && cell(i, j - 1) && cell(i - 1, j) && cell(i, j)) hgt[j * W + i] = heightAt(rect, u - Math.floor(u), v) * DEPTH;
    }
  }
  const pos = [];
  const nor = [];
  const uv = [];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      if (!cell(i, j)) continue;
      const a = j * W + i;
      const b = a + 1;
      const c = a + W + 1;
      const d = a + W;
      if (hgt[a] + hgt[b] + hgt[c] + hgt[d] < 1e-4 && inside) continue; // 平的地方底下已有平面，不必再铺一层
      for (const [k, ii, jj] of [[a, i, j], [b, i + 1, j], [c, i + 1, j + 1], [a, i, j], [c, i + 1, j + 1], [d, i, j + 1]]) {
        pos.push(X(ii), Y(jj), z + hgt[k]);
        nor.push(0, 0, 1);
        uv.push(uvs[k * 2], uvs[k * 2 + 1]);
      }
    }
  }
  return finish(pos, nor, uv, rect);
}

function finish(pos, nor, uv, rect) {
  const n = pos.length / 3;
  const tile = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) tile.set(rect, i * 4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aTile', new THREE.BufferAttribute(tile, 4));
  return g;
}

/** 素面：给普通几何体补上指向"空白格"的 uv 与 aTile */
export function plain(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  const rect = rectOf('blank');
  const tile = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) tile.set(rect, i * 4);
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).fill(0.5), 2));
  g.setAttribute('aTile', new THREE.BufferAttribute(tile, 4));
  return g;
}

/**
 * 按轮廓裁出的浮雕面皮：XY 平面上的一圈轮廓，放在 z 处，朝 +z（back 则朝 -z）。
 * bbox = [x0, y0, w, h] 是这块雕刻在几何体上占的范围，轮廓内的点按它映射到格内 uv。
 */
export function skin(outline, z, tile, bbox, { back = false, res = 0 } = {}) {
  const contour = outline.map((p) => new THREE.Vector2(p[0], p[1]));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  const pos = [];
  const nor = [];
  const uv = [];
  const nz = back ? -1 : 1;
  for (const t of tris) {
    const a = outline[t[0]];
    const b = outline[t[1]];
    const c = outline[t[2]];
    const ccw = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
    const order = ccw !== back ? [a, b, c] : [a, c, b];
    for (const p of order) {
      pos.push(p[0], p[1], z);
      nor.push(0, 0, nz);
      uv.push(Math.min(0.999, Math.max(0.001, (p[0] - bbox[0]) / bbox[2])), Math.min(0.999, Math.max(0.001, (p[1] - bbox[1]) / bbox[3])));
    }
  }
  const flat = finish(pos, nor, uv, rectOf(tile));
  if (!(res > 0) || back) return flat;
  // 正面：把浮雕真正顶起来（res 为格子大小）
  const inPoly = (x, y) => {
    let c = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const a = outline[i];
      const b = outline[j];
      if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  };
  const uvOf = (x, y) => [Math.min(0.999, Math.max(0.001, (x - bbox[0]) / bbox[2])), Math.min(0.999, Math.max(0.001, (y - bbox[1]) / bbox[3]))];
  const up = raised(bbox[0], bbox[1], bbox[0] + bbox[2], bbox[1] + bbox[3], z, rectOf(tile), uvOf, res, inPoly);
  return up.attributes.position.count ? mergeGeometries([flat, up], false) : flat;
}

/** 矩形浮雕面皮：中心在 (cx, cy)、宽 w 高 h，位于 z 处朝 +z。uRepeat > 1 时横向平铺（檐壁卷草） */
export function panel(w, h, cx, cy, z, tile, { uRepeat = 1, flipU = false, res = 0 } = {}) {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const y0 = cy - h / 2;
  const y1 = cy + h / 2;
  const e = uRepeat > 1 ? 0 : 0.001;
  let u0 = e;
  let u1 = uRepeat - e;
  if (flipU) [u0, u1] = [u1, u0];
  // res > 0：打成网格，把浮雕真正顶起来（四边一圈压回 0，和石板接上）
  if (res > 0 && uRepeat <= 1) {
    return raised(x0, y0, x1, y1, z, rectOf(tile), (x, y) => [u0 + ((u1 - u0) * (x - x0)) / w, 0.001 + (0.998 * (y - y0)) / h], res);
  }
  const pos = [x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z];
  const uv = [u0, 0.001, u1, 0.001, u1, 0.999, u0, 0.001, u1, 0.999, u0, 0.999];
  const nor = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1];
  return finish(pos, nor, uv, rectOf(tile));
}

/** 绕柱一周的浮雕柱身：带收分，u 绕柱一圈（图案需左右首尾相接），v 沿柱高 */
export function shaft(r, h, tile, { seg = 30, rows = 10, taper = 0.14 } = {}) {
  const pos = [];
  const nor = [];
  const uv = [];
  const P = (i, j) => {
    const t = j / rows;
    const a = (i / seg) * Math.PI * 2;
    const rr = r * (1 - taper * t * t + 0.02 * Math.sin(Math.PI * t));
    return { p: [Math.sin(a) * rr, h * t, Math.cos(a) * rr], n: [Math.sin(a), taper * t * (r / h) * 2, Math.cos(a)], u: i / seg, v: Math.min(0.999, Math.max(0.001, t)) };
  };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < seg; i++) {
      const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j), P(i + 1, j + 1), P(i, j + 1)];
      for (const v of q) {
        pos.push(...v.p);
        const l = Math.hypot(...v.n);
        nor.push(v.n[0] / l, v.n[1] / l, v.n[2] / l);
        uv.push(v.u, v.v);
      }
    }
  }
  // 上下封口（素面）
  const g = finish(pos, nor, uv, rectOf(tile));
  const caps = [];
  for (const [y, rr, ny] of [[0, r, -1], [h, r * (1 - taper), 1]]) {
    const c = new THREE.CircleGeometry(rr, seg);
    c.rotateX(ny > 0 ? -Math.PI / 2 : Math.PI / 2);
    c.translate(0, y, 0);
    caps.push(plain(c));
  }
  return mergeGeometries([g, ...caps], false);
}

/** 把若干带浮雕属性的几何体合成一个构件 */
export function mergeR(parts) {
  return mergeGeometries(parts.filter(Boolean), false);
}

/** 沿 X 镜像（保留全部属性）：左右成对的构件只画一侧 */
export function mirrorR(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 3) {
    p[i] = -p[i];
    n[i] = -n[i];
  }
  // 镜像后三角形绕序反了：每个三角形交换后两个顶点（所有属性一起换）
  for (const name of Object.keys(g.attributes)) {
    const at = g.attributes[name];
    const s = at.itemSize;
    const arr = at.array;
    for (let i = 0; i < arr.length; i += 3 * s) {
      for (let k = 0; k < s; k++) {
        const t = arr[i + s + k];
        arr[i + s + k] = arr[i + 2 * s + k];
        arr[i + 2 * s + k] = t;
      }
    }
  }
  return g;
}
