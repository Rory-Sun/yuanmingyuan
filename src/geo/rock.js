import * as THREE from 'three';

/** 两团形体融在一起，k 是接缝处抹圆多宽 */
export const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/**
 * 太湖石一类的山石：几团鼓包沿一条歪斜的脊叠起来，刻出一道道沟，再掏几个前后穿透的窟窿 ——
 * "瘦、皱、漏、透"。从中心往外推的球面做不出窟窿和反扣的檐，所以先写成一个有内外之分的函数（里面为负），再在格子上取它的表面。
 * 面数不多（几百个三角形），法线直接从函数上取，石面上的沟和棱比网格细。
 *
 * 大小：底面大约 1 × 1，高 st（立石 1.6 上下，横卧的 1 上下）；坐在 y = 0 上。
 * 样子是照太湖石的通例配的，不是照哪一块实物。cell：格子大小，散在远处的小石头用粗一点的
 */
export function rockGeometry(seed, st = 1.6, cell = 0) {
  const rr = ranger(seed);
  const tall = st > 1.2;

  // 鼓包：[x, y, z, 半径 xz, 半径 y]
  const blobs = [];
  const n = tall ? 6 : 5;
  const a0 = rr(0, 6.28);
  if (tall) {
    // 脚窄、腰细、肩头往一边探出去
    const lean = rr(0.1, 0.2);
    blobs.push([0, 0.14, 0, 0.47, 0.42]);
    for (let i = 1; i < n; i++) {
      const t = i / (n - 1);
      const a = a0 + i * 2.3 + rr(-0.5, 0.5);
      const off = 0.13 + 0.05 * Math.sin(i * 1.9 + seed);
      const r = (i === n - 1 ? rr(0.17, 0.22) : rr(0.24, 0.34) * (1.08 - 0.26 * t));
      blobs.push([Math.cos(a) * off + Math.cos(a0) * lean * t, (0.18 + t * 0.66) * st, Math.sin(a) * off + Math.sin(a0) * lean * t, r, r * rr(0.8, 1.15) * Math.min(1.3, st / 1.4)]);
    }
  } else {
    for (let i = 0; i < n; i++) {
      const a = a0 + i * 2.4;
      const d = i === 0 ? 0 : rr(0.16, 0.3);
      const r = i === 0 ? 0.36 : rr(0.2, 0.3);
      blobs.push([Math.cos(a) * d, (i === 0 ? 0.36 : rr(0.25, 0.68)) * st, Math.sin(a) * d, r, r * st * rr(0.7, 1)]);
    }
    blobs.push([0, 0.1, 0, 0.44, 0.24 * st]);
  }
  // 窟窿：斜着凿进石身的管子 [起点, 方向, 半径, 是不是只凿进一半]。北方园子里的石头涡多眼少，三个里头只有一个穿透
  const holes = [];
  const nh = cell > 0.12 ? 1 : tall ? 3 : 2;
  for (let i = 0; i < nh; i++) {
    const a = a0 + 0.8 + i * 1.7 + rr(-0.4, 0.4);
    const up = rr(-0.4, 0.4);
    const l = Math.hypot(1, up);
    const y = tall ? (0.26 + (0.58 * (i + rr(0.1, 0.9))) / nh) * st : rr(0.35, 0.6) * st;
    holes.push([rr(-0.1, 0.1) + Math.cos(a0) * 0.06, y, rr(-0.1, 0.1) + Math.sin(a0) * 0.06, Math.cos(a) / l, up / l, Math.sin(a) / l, rr(0.045, 0.085), i % 3 !== 1]);
  }
  // 沟：几组方向，互相搅一搅
  const ax = [0, 1, 2].map(() => {
    const v = [rr(-1, 1), rr(-0.35, 0.35), rr(-1, 1)];
    const l = Math.hypot(...v) || 1;
    return v.map((q) => q / l);
  });
  const ph = [rr(0, 6), rr(0, 6), rr(0, 6)];
  const f = (x, y, z) => {
    let d = 1e3;
    for (const b of blobs) {
      const q = Math.hypot((x - b[0]) / b[3], (y - b[1]) / b[4], (z - b[2]) / b[3]);
      d = smin(d, (q - 1) * Math.min(b[3], b[4]), 0.1);
    }
    const u = x * ax[0][0] + y * ax[0][1] + z * ax[0][2];
    const v = x * ax[1][0] + y * ax[1][1] + z * ax[1][2];
    const w = x * ax[2][0] + y * ax[2][1] + z * ax[2][2];
    const w1 = u * 11 + 1.6 * Math.sin(v * 7 + y * 4 + ph[1]) + ph[0];
    const w2 = v * 19 + 1.4 * Math.sin(w * 13 - y * 6 + ph[2]) + ph[1];
    d += 0.05 * (Math.sqrt(Math.abs(Math.sin(w1))) - 0.6) * -1 + 0.03 * (0.5 - Math.abs(Math.sin(w2))) + 0.02 * Math.sin(w * 9 + y * 8 + ph[2]);
    // 弹子窝：石面上一个个指头大到拳头大的坑
    d += 0.035 * Math.max(0, Math.sin(u * 17 + ph[0]) * Math.sin(v * 15 + ph[1]) * Math.sin(y * 16 + ph[2]) - 0.25);
    for (const h of holes) {
      const px = x - h[0];
      const py = y - h[1];
      const pz = z - h[2];
      const t = px * h[3] + py * h[4] + pz * h[5];
      let e = Math.hypot(px - t * h[3], (py - t * h[4]) * 0.5, pz - t * h[5]) - h[6] * (1 + 0.9 * Math.min(1, Math.abs(t) * 2) ** 2);
      if (h[7]) e = Math.max(e, -t - 0.02);
      d = -smin(-d, e, 0.06); // 从石头里减掉
    }
    return Math.max(d, -y - 0.02);
  };

  return surface(f, cell || (tall ? 0.095 : 0.1), 0.72, st * 1.18, 1.2); // 底面撑到 1.1 米见方上下
}

function ranger(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const rnd = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 6; i++) rnd();
  return (a, b) => a + (b - a) * rnd();
}

/**
 * 一整座叠石：十几块竖着、斜着劈开的石头挤成一堆，主峰偏在一边，往另一头一级级低下去；石头和石头之间是深缝，
 * 半腰有挑出来的一层，山脚掏一两个洞。
 * 【依据】铜版画《线法山东门》两旁的叠石、《四十景图》里的假山：成堆成组、有高有低、满是竖着的褶和缝，不是散放的圆石头。
 * 【推定】具体的形状。宽 1.2、深 0.85、高 0.95 上下，坐在 y = 0 上（往下略埋一点）。
 */
export function massifGeometry(seed, cell = 0.06) {
  const rr = ranger(seed);
  const side = rr(0, 1) > 0.5 ? 1 : -1; // 主峰偏哪边
  const px = side * rr(0.1, 0.2);
  const cols = [];
  const n = 17;
  for (let i = 0; i < n; i++) {
    // 按向日葵的排法铺满一个扁圆，再错开一点
    const r = Math.sqrt((i + 0.5) / n);
    const a = i * 2.4 + rr(-0.35, 0.35);
    const x = Math.cos(a) * r * 0.5;
    const z = Math.sin(a) * r * 0.31;
    // 高低：主峰一处、另一头次峰一处，边上低
    const h = 0.16 + 0.76 * Math.exp(-(((x - px) / 0.2) ** 2 + (z / 0.24) ** 2)) + 0.4 * Math.exp(-(((x + px * 1.7) / 0.17) ** 2 + ((z - 0.06) / 0.2) ** 2));
    const b = rr(-0.75, 0.75);
    cols.push({ x, z, c: Math.cos(b), s: Math.sin(b), hx: rr(0.085, 0.15), hz: rr(0.08, 0.14), top: Math.min(0.96, h * rr(0.78, 1.14)), tu: rr(-0.75, 0.75), tv: rr(-0.6, 0.6), lx: rr(-0.16, 0.16) + x * 0.12, lz: rr(-0.14, 0.14) + z * 0.12, lip: rr(0.25, 0.7), lp: rr(0.015, 0.045) });
  }
  const holes = [0, 1].map((i) => [rr(-0.22, 0.22), rr(0.05, 0.12), 0, rr(-0.5, 0.5), rr(0.055, 0.085), i]);
  const ph = [rr(0, 6), rr(0, 6), rr(0, 6), rr(0, 6)];
  const f = (x, y, z) => {
    let d = 1e3;
    for (const q of cols) {
      if (y > q.top + 0.24) continue;
      const dx = x - q.x - q.lx * y;
      const dz = z - q.z - q.lz * y;
      if (dx * dx + dz * dz > 0.12) continue;
      const u = dx * q.c + dz * q.s;
      const v = dz * q.c - dx * q.s;
      const k = 1.16 - 0.34 * (y / q.top) + (y > q.lip * q.top ? 0.22 * (1 - (y / q.top - q.lip) / (1 - q.lip)) : 0); // 半腰往外挑一层，再往上收
      const e = Math.max(Math.abs(u) - q.hx * k, Math.abs(v) - q.hz * k, (y - q.top - q.tu * u - q.tv * v) * 0.8, (Math.abs(u) / q.hx + Math.abs(v) / q.hz - 1.55 * k) * 0.075);
      d = Math.min(d, e);
    }
    if (d > 0.3) d = Math.max(0.1, (Math.hypot(x / 0.62, y / 1, z / 0.42) - 1) * 0.3);
    // 竖缝、横断、小坑
    const w = x * 23 + z * 9 + 1.5 * Math.sin(y * 6 + ph[0]) + ph[1];
    const w2 = z * 25 - x * 7 + 1.3 * Math.sin(y * 5 + ph[2]) + ph[3];
    const h = y * 15 + 1.5 * Math.sin(x * 7 + z * 6 + ph[2]) + ph[3];
    d += 0.017 * (0.66 - Math.sqrt(Math.abs(Math.sin(w)))) + 0.014 * (0.66 - Math.sqrt(Math.abs(Math.sin(w2)))) + 0.018 * (Math.abs(Math.sin(h)) < 0.17 ? 0.7 : 0) + 0.01 * Math.sin(x * 17 + y * 19 + ph[1]) * Math.sin(z * 21 + y * 7);
    for (const o of holes) {
      const c = Math.cos(o[3]);
      const s = Math.sin(o[3]);
      const u = (x - o[0]) * c - z * s;
      const q = (x - o[0]) * s + z * c;
      let e = Math.max(Math.abs(u) - o[4], (y - o[1] - 0.1 + 0.7 * Math.abs(u)) * 0.75);
      if (o[5]) e = Math.max(e, -q);
      d = Math.max(d, -e);
    }
    return Math.max(d, -y - 0.05);
  };
  return surface(f, cell, 0.74, 1.06, 1);
}

/**
 * 有棱的扁石：两三层顺着层理裂开的石板错着摞在一起，断面是一个个平面。驳岸、山脚、台阶边上用。
 * 【依据】《四十景图》上水边、坡脚的石头画的是一层层横着的硬折线（"折带皴"），北方园子的驳岸也多用青石、黄石，是有棱有面的。
 * 宽 1.1、深 0.8、高 0.6 上下，坐在 y = 0 上。面很少（一百来个三角形），棱角是真的折面。
 */
export function slabGeometry(seed) {
  const rr = ranger(seed);
  const pos = [];
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  const layers = rr(0, 1) > 0.7 ? 3 : 2;
  let y = -0.04;
  let cx = 0;
  let cz = 0;
  for (let l = 0; l < layers; l++) {
    const n = Math.round(rr(4.6, 7.4));
    const sc = [0.56, 0.46, 0.34][l] * rr(0.9, 1.12);
    const th = l ? rr(0.12, 0.26) : rr(0.26, 0.42);
    const [tx, tz] = [rr(-0.34, 0.34), rr(-0.34, 0.34)];
    const a0 = rr(0, 6.28);
    const ring = Array.from({ length: n }, (_, i) => {
      const a = a0 + ((i + rr(-0.34, 0.34)) / n) * Math.PI * 2;
      const r = sc * rr(0.72, 1.22);
      return [Math.cos(a) * r, Math.sin(a) * r * 0.74];
    });
    const lv = (k, h) => ring.map(([x, z]) => [cx + x * k, y + h + x * k * tx + z * k * tz + rr(-0.012, 0.012), cz + z * k]);
    const [b0, b1, b2] = [lv(rr(0.86, 0.96), 0), lv(1, th * rr(0.55, 0.8)), lv(rr(0.72, 0.9), th)];
    const top = [cx, y + th + 0.02, cz];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      for (const [p, q] of [[b0, b1], [b1, b2]]) {
        tri(p[i], q[i], q[j]);
        tri(p[i], q[j], p[j]);
      }
      tri(b2[i], top, b2[j]);
    }
    y += th * 0.88;
    cx += rr(-0.17, 0.17);
    cz += rr(-0.12, 0.12);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * 壁立的山崖石（"峭石壁立"）：几根竖着劈开的棱柱挤在一起，高低错落，柱面上一道道竖裂、几道横断。
 * 宽 1.3、深 0.8、高 1 上下，坐在 y = 0 上；正面朝 +z。样子是照北方叠石常用的青石、黄石配的。
 */
export function cliffGeometry(seed) {
  const rr = ranger(seed);
  const cols = Array.from({ length: 7 }, (_, i) => {
    const x = -0.5 + i * 0.167 + rr(-0.05, 0.05);
    const a = rr(-0.5, 0.5);
    return { x, z: rr(-0.14, 0.1) + (i % 2) * 0.07, c: Math.cos(a), s: Math.sin(a), hx: rr(0.1, 0.19), hz: rr(0.15, 0.26), top: rr(0.52, 1) * (1 - 0.35 * Math.abs(x)), tilt: rr(-0.5, 0.5), lean: rr(-0.1, 0.1) };
  });
  const ph = [rr(0, 6), rr(0, 6), rr(0, 6), rr(0, 6)];
  const f = (x, y, z) => {
    let d = 1e3;
    for (const q of cols) {
      const dx = x - q.x - q.lean * y;
      const dz = z - q.z;
      const u = dx * q.c + dz * q.s;
      const v = dz * q.c - dx * q.s;
      const k = 1.12 - 0.3 * y; // 往上收
      const e = Math.max(Math.abs(u) - q.hx * k, Math.abs(v) - q.hz * k, (y - q.top - q.tilt * u) * 0.8, (Math.abs(u) / q.hx + Math.abs(v) / q.hz - 1.62 * k) * 0.09);
      d = Math.min(d, e);
    }
    const w = x * 21 + 1.3 * Math.sin(y * 5 + ph[0]) + ph[1];
    const t = y * 13 + 1.5 * Math.sin(x * 6 + z * 5 + ph[2]) + ph[3];
    d += 0.02 * (0.7 - Math.sqrt(Math.abs(Math.sin(w)))) + 0.022 * (Math.abs(Math.sin(t)) ** 0.35 < 0.55 ? 0.6 : 0) + 0.012 * Math.sin(z * 23 + y * 9 + ph[0]) + 0.012 * Math.sin(x * 9 + y * 17 + ph[2]);
    return Math.max(d, -y - 0.02);
  };
  return surface(f, 0.1, 0.78, 1.12, 1);
}

/**
 * 笋石（"玉筍嶙峋"）：一根独立的石柱，断面不圆，往上收成钝尖，柱身有竖沟和一个个嵌着的结核（白果峰）。
 * 底宽约 0.4、高 1，坐在 y = 0 上，竖着放大用。
 */
export function spireGeometry(seed) {
  const rr = ranger(seed);
  const a0 = rr(0, 6.28);
  const bend = rr(0.03, 0.09);
  const flat = rr(0.8, 0.96);
  const top = rr(0.88, 1);
  const n = Math.round(rr(3, 5.4));
  const ph = [rr(0, 6), rr(0, 6), rr(0, 6)];
  const c = Math.cos(a0);
  const s = Math.sin(a0);
  const f = (x, y, z) => {
    const px = x - c * bend * Math.sin(y * 3 + ph[0]);
    const pz = z - s * bend * Math.sin(y * 3 + ph[0]);
    const u = px * c + pz * s;
    const v = (pz * c - px * s) / flat;
    const r = Math.hypot(u, v);
    const a = Math.atan2(v, u);
    const R = (0.2 - 0.09 * Math.max(0, y) ** 1.4) * (1 + 0.16 * Math.sin(y * 7 + ph[1]) * (0.4 + 0.6 * y)) * (1 + 0.13 * Math.cos(a * n + ph[2] + y * 0.8));
    let d = (r - R) * 0.8;
    d = Math.max(d, (y - top + 1.7 * r * r + 0.5 * u) * 0.6); // 断口歪着
    d += 0.016 * (0.6 - Math.sqrt(Math.abs(Math.sin(a * 5 + y * 3 + ph[0])))) - 0.014 * Math.max(0, Math.sin(a * 6 + ph[1]) * Math.sin(y * 34 + ph[2]) - 0.2);
    return Math.max(d, -y - 0.02);
  };
  return surface(f, 0.068, 0.34, 1.06, 1);
}

/**
 * 在格子上取表面（每个跨界的格子一个点，跨界的棱两边四个格子连成一个面）；法线直接从函数上取。
 * f(x, y, z) 里面为负；H 格子大小，R 水平半宽，top 高到哪里，W 取完以后水平方向撑大几倍
 */
export function surface(f, H, R, top, W) {
  const nx = Math.ceil((2 * R) / H);
  const ny = Math.ceil((top + 0.16) / H);
  const val = new Float32Array((nx + 1) * (ny + 1) * (nx + 1));
  const at = (i, j, k) => (k * (ny + 1) + j) * (nx + 1) + i;
  const X = (i) => -R + i * H;
  const Y = (j) => -0.1 + j * H;
  for (let k = 0; k <= nx; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) val[at(i, j, k)] = f(X(i), Y(j), X(k));
  const pos = [];
  const cell = new Int32Array(val.length).fill(-1);
  const E = [[0, 0, 0, 1, 0, 0], [0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1], [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [0, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1], [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [1, 1, 0, 1, 1, 1]];
  for (let k = 0; k < nx; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let c = 0;
        for (const e of E) {
          const a = val[at(i + e[0], j + e[1], k + e[2])];
          const b = val[at(i + e[3], j + e[4], k + e[5])];
          if (a < 0 === b < 0) continue;
          const t = a / (a - b);
          sx += e[0] + (e[3] - e[0]) * t;
          sy += e[1] + (e[4] - e[1]) * t;
          sz += e[2] + (e[5] - e[2]) * t;
          c++;
        }
        if (!c) continue;
        cell[at(i, j, k)] = pos.length / 3;
        pos.push(X(i) + (sx / c) * H, Y(j) + (sy / c) * H, X(k) + (sz / c) * H);
      }
    }
  }
  const idx = [];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nx; k++) {
    for (let j = 1; j < ny; j++) {
      for (let i = 1; i < nx; i++) {
        const v0 = val[at(i, j, k)] < 0;
        if (v0 !== val[at(i + 1, j, k)] < 0) quad(cell[at(i, j - 1, k - 1)], cell[at(i, j, k - 1)], cell[at(i, j, k)], cell[at(i, j - 1, k)], !v0);
        if (v0 !== val[at(i, j + 1, k)] < 0) quad(cell[at(i - 1, j, k - 1)], cell[at(i - 1, j, k)], cell[at(i, j, k)], cell[at(i, j, k - 1)], !v0);
        if (v0 !== val[at(i, j, k + 1)] < 0) quad(cell[at(i - 1, j - 1, k)], cell[at(i, j - 1, k)], cell[at(i, j, k)], cell[at(i - 1, j, k)], !v0);
      }
    }
  }
  const nor = new Float32Array(pos.length);
  const e = 0.012;
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]];
    const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
    g[0] /= W;
    g[2] /= W;
    const l = Math.hypot(...g) || 1;
    nor.set([g[0] / l, g[1] / l, g[2] / l], i);
    pos[i] *= W;
    pos[i + 2] *= W;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
