/**
 * 生成各景区的土山高度图（src/assets/hills/<景区>.bin）。
 *
 * 用法（开发服务器开着，浏览器控制台里）：
 *   const m = await import('/tools/terrain/hills.mjs?' + Date.now()); await m.make('xb');   // 或 m.makeAll()
 * 结果存进 shots/hills_<景区>.png（其实是二进制），拷到 src/assets/hills/<景区>.bin。
 *
 * 【依据】
 *   1933 年《实测圆明园长春园万春园遗址形势图》（1:2000）用橙黄的等高线画着每一座土山。整幅图网上没有看得清的，只找到万方安和、武陵春色南、
 *   杏花春馆西一带的一张局部照片（新京报 2021-02-22，搜狐转载）：那三百米见方的山照图落位（SURVEY）。
 *   别处照同一张图上看得出的布法推：山贴着河岸成条，离水三四米就起坡，坡度到一比二上下；院子在内侧的平地上，背后和两侧是山；一座山上有几个连着的山头。
 *   数量照测量统计校准：三园人工筑山 258 座，占地 15.2%（圆明园 15.35%、长春园 17.08%、绮春园 12.54%；杨振铎），一般高 4 到 9 米（郭黛姮）。
 *   文献上点名的几道（濂溪乐处环湖的外山、岛北的内山，长春仙馆西北挡风的山……）写在 RIDGES 里。
 *   铺地、房子（今昔两种样子）、稻田、空场、镜头要看出去的方向上都不堆。
 * 算法：标出能堆山的空地，求每一点离障碍多远（距离变换），山脊落在离障碍十来米的一圈，按"背后、两侧、水边优先"排队，取到测量统计的占地比例为止。
 */
const a = window.__app;
const CELL = 2; // 算的时候两米一格
export const OUT = 6; // 存的时候六米一格
const ZONES = { jz: 'ensureJz', fu: 'ensureFu', cy: 'ensureCy', xb: 'ensureXb', xn: 'ensureXn', sw: 'ensureSw', qc: 'ensureQc' };

const spin = () => new Promise((r) => {
  const ch = new MessageChannel();
  ch.port1.onmessage = () => (ch.port1.close(), r());
  ch.port2.postMessage(0);
});
/** 各园土山占地的比例（杨振铎的统计），算到这个数为止 */
const SHARE = { jz: 0.1535, fu: 0.1535, xb: 0.1535, xn: 0.1535, sw: 0.1535, cy: 0.1708, qc: 0.1254 };

/** 1933 年实测图的那张局部：图上坐标（照片缩到 1211 宽时的像素）→ 世界。用卍字殿标定：中心 (600, 486)，两向各 45 米；湖岸与 layout.js 里照影像描的差一两米 */
const WF = { x: -1695, z: 726.5, tilt: 0.078 };
const toMap = (x, z) => {
  const c = Math.cos(WF.tilt);
  const s = Math.sin(WF.tilt);
  const dx = x - WF.x;
  const dz = z - WF.z;
  return [600 + (dx * c - dz * s) / 0.2344, 486 + (dx * s + dz * c) / 0.242];
};
/** 图上读出来的山头：[中心 x, y, 半宽, 半高（像素，到山脚）, 高（米，一条等高线按一米数）] */
const SURVEY = [
  [315, 565, 72, 130, 5.5], [75, 620, 135, 105, 4.5], [188, 545, 40, 75, 3.5], [325, 880, 100, 125, 5.5], // 万方安和湖西岸
  [185, 312, 82, 115, 5.5], [60, 415, 105, 90, 3.5], // 河湾里
  [185, 85, 45, 70, 3.5], [318, 130, 42, 60, 3.5], [415, 222, 36, 66, 4.5], // 河湾北
  [548, 60, 62, 95, 6], [548, 165, 60, 95, 6], [590, 250, 70, 55, 5.5], [690, 272, 95, 48, 4], [830, 290, 95, 42, 4.5], [945, 292, 95, 45, 5], [1050, 262, 85, 50, 5], [1140, 195, 80, 52, 5], // 武陵春色与河之间的一道
  [955, 60, 150, 95, 6.5], [1090, 80, 90, 60, 5], // 武陵春色溪东
  [955, 415, 125, 105, 7.5], [1120, 405, 85, 70, 9], [1125, 495, 110, 75, 9], [1010, 500, 90, 60, 6], // 杏花春馆背后（峰顶高出平地约十米）
  [838, 640, 55, 130, 5], [838, 770, 48, 130, 4.5], // 杏花春馆西，贴着河
];
const surveyAt = (x, z) => {
  const [mx, my] = toMap(x, z);
  if (mx < -40 || mx > 1240 || my < 20 || my > 900) return null;
  let y = 0;
  for (const [cx, cy, rx, ry, h] of SURVEY) {
    const d2 = ((mx - cx) / rx) ** 2 + ((my - cy) / ry) ** 2;
    if (d2 < 1) y = Math.max(y, h * (1 - d2) ** 1.25);
  }
  return y;
};

/** 文献上点名的山：沿折线，w = 半宽，h = 高 */
const RIDGES = {
  // 濂溪乐处：外山倒 U 形环湖，均高 6 米、最高约 7.5 米；岛北的内山最高约 4.5 米（圆明园管理处 2025-08-01 学术课题）
  xn: [
    { w: 15, h: 7, pts: [[-1697, 385], [-1699, 340], [-1700, 290], [-1693, 250], [-1668, 224], [-1630, 214], [-1590, 212], [-1550, 211], [-1520, 226], [-1500, 252], [-1489, 290], [-1490, 340], [-1494, 380]] },
  ],
  xb: [
    { w: 15, h: 7, pts: [[-1697, 385], [-1699, 340], [-1700, 290], [-1693, 250], [-1668, 224], [-1630, 214], [-1590, 212]] },
    { w: 14, h: 6, pts: [[-1770, 322], [-1820, 330], [-1868, 352], [-1905, 385]] }, // 日天琳宇"北侧土山環抱"：环河外
    { w: 15, h: 5.5, pts: [[-1712, 890], [-1700, 935], [-1680, 985], [-1690, 1035], [-1712, 1080]] }, // 山高水长"後擁連岡"：楼东、值房背后
  ],
  // 长春仙馆西北："為遮蔽西北風而堆築土山"
  jz: [{ w: 14, h: 6, pts: [[-1626, 1140], [-1622, 1100], [-1608, 1070], [-1575, 1066], [-1540, 1070]] }],
};
/** 书上说是平的地方：一座山也不堆 [x0, z0, x1, z1] */
const FLAT = {
  xb: [[-1888, 838, -1768, 1175]], // 山高水长楼前："中央地勢平衍，凡數頃"（《日下旧闻考》卷八十一）
};
const ridgeAt = (list, x, z) => {
  let y = 0;
  for (const { pts, w, h } of list || []) {
    let d = 1e9;
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k];
      const bx = pts[k + 1][0] - ax;
      const bz = pts[k + 1][1] - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)));
      d = Math.min(d, Math.hypot(x - ax - bx * t, z - az - bz * t));
    }
    if (d < w) y = Math.max(y, h * (1 - (d / w) ** 2) ** 1.25);
  }
  return y;
};

const smooth = (x0, x1, t) => {
  const k = Math.min(1, Math.max(0, (t - x0) / (x1 - x0)));
  return k * k * (3 - 2 * k);
};

async function rects(zone) {
  const L = {
    jz: ['/src/world/jz/layout.js', 'J'], fu: ['/src/world/fu/layout.js', 'F'], cy: ['/src/world/cy/layout.js', 'C'], xb: ['/src/world/xb/layout.js', 'X'],
    xn: ['/src/world/xn/layout.js', 'N'], sw: ['/src/world/sw/layout.js', 'W'], qc: ['/src/world/qc/layout.js', 'Q'],
  }[zone];
  const mods = [await import(L[0])];
  const Z = mods[0][L[1]];
  for (const f of { fu: ['/src/world/fu/yards.js'], cy: ['/src/world/cy/yards.js'], xb: ['/src/world/xb/yards.js'] }[zone] || []) mods.push(await import(f));
  const keep = [];
  for (const m of mods) for (const [k, v] of Object.entries(m)) if (/_(THEN|NOW|BOTH|YARDS)$/.test(k)) keep.push(...v);
  return { Z, keep };
}

const inPoly = (poly, x, z) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};

/** 精确的欧氏距离变换（Felzenszwalb）：f = 0 的格子是障碍，返回每格到最近障碍的距离（格） */
function edt(free, w, h) {
  const INF = 1e12;
  const n = Math.max(w, h);
  const f = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  const g = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = free[i] ? INF : 0;
  const pass = (len, get, set) => {
    for (let q = 0; q < len; q++) f[q] = get(q);
    let k = 0;
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let q = 1; q < len; q++) {
      let s;
      do {
        const r = v[k];
        s = (f[q] + q * q - (f[r] + r * r)) / (2 * q - 2 * r);
      } while (s <= z[k] && --k > -1);
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) {
      while (z[k + 1] < q) k++;
      d[q] = (q - v[k]) ** 2 + f[v[k]];
    }
    for (let q = 0; q < len; q++) set(q, d[q]);
  };
  for (let x = 0; x < w; x++) pass(h, (q) => g[q * w + x], (q, val) => (g[q * w + x] = val));
  for (let y = 0; y < h; y++) pass(w, (q) => g[y * w + q], (q, val) => (g[y * w + q] = val));
  return Float32Array.from(g, Math.sqrt);
}

export async function make(zone, { save = true } = {}) {
  const { createNoise2D } = await import('/src/lib/noise.js');
  const { viewPoints, VIEWS, AUTO_VIEWS } = await import('/src/core/director.js');
  const { SPOT_FLIGHTS } = await import('/src/ui.js');
  const ms = {};
  let t0 = performance.now();
  const lap = async (k) => {
    ms[k] = Math.round(performance.now() - t0);
    window.__hillStep = `${zone} ${k} ${ms[k]}`;
    await spin();
    t0 = performance.now();
  };
  await a[ZONES[zone]]();
  await lap('搭景区');
  a.setZone(zone);
  const G = a[zone];
  const { Z, keep } = await rects(zone);
  const P = Z.patch;
  const w = Math.ceil((P.x1 - P.x0) / CELL);
  const h = Math.ceil((P.z1 - P.z0) / CELL);
  const X = (i) => P.x0 + (i + 0.5) * CELL;
  const ZZ = (j) => P.z0 + (j + 0.5) * CELL;
  const free = new Uint8Array(w * h).fill(1);
  const built = new Float32Array(w * h); // 盛时有房子的格子
  const land = (x, z) => G.ground.landAt(x, z);
  // 水和岸边三四米
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = X(i);
      const z = ZZ(j);
      if (land(x, z) < 0.999) free[j * w + i] = 0;
      else if (Math.min(land(x + 1.5, z), land(x - 1.5, z), land(x, z + 1.5), land(x, z - 1.5)) < 0.98) free[j * w + i] = 0;
    }
  }
  // 铺地、草坪、院子、今天的土路
  const mask = G.ground.uniforms.uGMask.value.image;
  const K = mask.width / (P.x1 - P.x0);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const o = (Math.min(mask.height - 1, Math.floor((j + 0.5) * CELL * K)) * mask.width + Math.min(mask.width - 1, Math.floor((i + 0.5) * CELL * K))) * 4;
      const d = mask.data;
      if (d[o] > 40 || d[o + 1] > 40 || (d[o + 2] > 110 && surveyAt(X(i), ZZ(j)) === null)) free[j * w + i] = 0;
    }
  }
  // 布局里点名不长树的地方（院子、稻田、空场、今天的草地）
  for (const r of [...keep, ...(FLAT[zone] || [])]) {
    const poly = typeof r[0] !== 'number';
    const xs = poly ? r.map((p) => p[0]) : [r[0], r[2]];
    const zs = poly ? r.map((p) => p[1]) : [r[1], r[3]];
    const i0 = Math.max(0, Math.floor((Math.min(...xs) - P.x0) / CELL));
    const i1 = Math.min(w - 1, Math.ceil((Math.max(...xs) - P.x0) / CELL));
    const j0 = Math.max(0, Math.floor((Math.min(...zs) - P.z0) / CELL));
    const j1 = Math.min(h - 1, Math.ceil((Math.max(...zs) - P.z0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!poly || inPoly(r, X(i), ZZ(j))) free[j * w + i] = 0;
  }
  await lap('水与铺地');
  // 构件：今昔两种样子里落在哪儿
  const prev = a.progress;
  let nInst = 0;
  const skipped = [];
  for (const p of [0, 1]) {
    a.setProgress(p);
    a.scene.updateMatrixWorld(true);
    G.group.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      if (o.geometry.attributes.aLife) return; // 树
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox;
      const m = o.matrixWorld.clone();
      const n = o.isInstancedMesh ? o.count : 1;
      const mm = m.clone();
      for (let k = 0; k < n; k++) {
        if (o.isInstancedMesh) {
          o.getMatrixAt(k, mm);
          mm.premultiply(m);
        } else mm.copy(m);
        const e = mm.elements;
        const cx = (bb.min.x + bb.max.x) / 2;
        const cy = (bb.min.y + bb.max.y) / 2;
        const cz = (bb.min.z + bb.max.z) / 2;
        const hx = (bb.max.x - bb.min.x) / 2;
        const hy = (bb.max.y - bb.min.y) / 2;
        const hz = (bb.max.z - bb.min.z) / 2;
        const wx = e[0] * cx + e[4] * cy + e[8] * cz + e[12];
        const wy = e[1] * cx + e[5] * cy + e[9] * cz + e[13];
        const wz = e[2] * cx + e[6] * cy + e[10] * cz + e[14];
        const rx = Math.abs(e[0]) * hx + Math.abs(e[4]) * hy + Math.abs(e[8]) * hz;
        const ry = Math.abs(e[1]) * hx + Math.abs(e[5]) * hy + Math.abs(e[9]) * hz;
        const rz = Math.abs(e[2]) * hx + Math.abs(e[6]) * hy + Math.abs(e[10]) * hz;
        if (rx * 2 > 150 || rz * 2 > 150) {
          if (k === 0) skipped.push([o.name || o.material?.name || o.type, Math.round(rx * 2), Math.round(rz * 2)]);
          continue;
        }
        if (rx + rz < 0.02 || wy + ry < -5) continue;
        nInst++;
        const pad = 2.5;
        const i0 = Math.max(0, Math.floor((wx - rx - pad - P.x0) / CELL));
        const i1 = Math.min(w - 1, Math.floor((wx + rx + pad - P.x0) / CELL));
        const j0 = Math.max(0, Math.floor((wz - rz - pad - P.z0) / CELL));
        const j1 = Math.min(h - 1, Math.floor((wz + rz + pad - P.z0) / CELL));
        for (let j = j0; j <= j1; j++) {
          for (let i = i0; i <= i1; i++) {
            free[j * w + i] = 0;
            if (p && wy + ry > 2.5) built[j * w + i] = 1;
          }
        }
      }
    });
    await spin();
  }
  a.setProgress(prev);
  await lap('构件');
  // 镜头：机位、运镜走过的一线周围不堆；从机位到注视点的一段，山不许挡着
  const segs = [];
  const eyes = [];
  for (const pts of viewPoints(zone)) for (let i = 0; i < pts.length; i++) {
    segs.push([pts[i], pts[Math.min(i + 1, pts.length - 1)]]);
  }
  for (const v of VIEWS) {
    if ((v.zone || 'xyl') !== zone) continue;
    for (const k of AUTO_VIEWS[v.id] || [v]) eyes.push([k.pos, k.tgt]);
  }
  for (const s of SPOT_FLIGHTS) if (s.pos[0] > P.x0 && s.pos[0] < P.x1 && s.pos[2] > P.z0 && s.pos[2] < P.z1) {
    segs.push([s.pos, s.pos]);
    eyes.push([s.pos, s.tgt]);
  }
  const cap = new Float32Array(w * h).fill(99);
  for (const [p, q] of segs) {
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[2] - p[2]) / 3));
    for (let k = 0; k <= n; k++) {
      const x = p[0] + ((q[0] - p[0]) * k) / n;
      const y = p[1] + ((q[1] - p[1]) * k) / n;
      const z = p[2] + ((q[2] - p[2]) * k) / n;
      const R = 9;
      for (let j = Math.floor((z - R - P.z0) / CELL); j <= (z + R - P.z0) / CELL; j++) {
        for (let i = Math.floor((x - R - P.x0) / CELL); i <= (x + R - P.x0) / CELL; i++) {
          if (i < 0 || j < 0 || i >= w || j >= h) continue;
          if (Math.hypot(X(i) - x, ZZ(j) - z) < R) cap[j * w + i] = Math.min(cap[j * w + i], Math.max(0, y - 2.2));
        }
      }
    }
  }
  for (const [p, t] of eyes) {
    const len = Math.hypot(t[0] - p[0], t[2] - p[2]);
    if (len < 4) continue;
    const ux = (t[0] - p[0]) / len;
    const uz = (t[2] - p[2]) / len;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const dx = X(i) - p[0];
        const dz = ZZ(j) - p[2];
        const f = dx * ux + dz * uz;
        if (f < 0 || f > len + 6) continue;
        const s = Math.abs(dx * uz - dz * ux);
        if (s > Math.min(f * 0.6, 34) + 6) continue;
        const y = p[1] + ((t[1] - p[1]) * f) / len - Math.min(f * 0.1, 2.5); // 视线再往下让一点：看得见注视点跟前的地
        cap[j * w + i] = Math.min(cap[j * w + i], Math.max(0, y));
      }
    }
  }
  await lap('镜头');

  const D = edt(free, w, h);
  await lap('距离');
  // 院落背后、两侧：往南看得见房子的地方（房子在它南面）= 背后；正面（房子在它北面）让开
  const blurB = new Float32Array(w * h);
  {
    // 把盛时的房子按 20 米模糊一下当"院落密度"
    const R = 10;
    const tmp = new Float32Array(w * h);
    for (let j = 0; j < h; j++) {
      let s = 0;
      for (let i = -R; i < w; i++) {
        if (i + R < w) s += built[j * w + i + R];
        if (i - R - 1 >= 0) s -= built[j * w + i - R - 1];
        if (i >= 0) tmp[j * w + i] = s;
      }
    }
    for (let i = 0; i < w; i++) {
      let s = 0;
      for (let j = -R; j < h; j++) {
        if (j + R < h) s += tmp[(j + R) * w + i];
        if (j - R - 1 >= 0) s -= tmp[(j - R - 1) * w + i];
        if (j >= 0) blurB[j * w + i] = s / (2 * R + 1) ** 2;
      }
    }
  }
  const B = (i, j) => blurB[Math.min(h - 1, Math.max(0, j)) * w + Math.min(w - 1, Math.max(0, i))];
  const noise = createNoise2D(4711);
  const H = new Float32Array(w * h); // 山形（还没排队取舍的）
  const rank = new Float32Array(w * h).fill(-9); // 排队的名次：越大越先堆
  const fixed = new Float32Array(w * h);
  const wet = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) wet[j * w + i] = land(X(i), ZZ(j)) < 0.999 ? 0 : 1;
  const Dw = edt(wet, w, h); // 离水多远
  const slopeAt = (d) => (d < 4 ? d * d * 0.085 : 1.36 + (d - 4) * 0.56); // 山脚缓，往上一比二不到
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const o = j * w + i;
      const d = D[o] * CELL; // 离障碍多少米
      if (d < 1) continue;
      const x = X(i);
      const z = ZZ(j);
      const lim = Math.min(slopeAt(d), cap[o]);
      const bump = 0.86 + 0.28 * (noise.fbm(x * 0.045 + 7, z * 0.045 + 13, 256, 2, 0.5) * 0.5 + 0.5);
      const sv = surveyAt(x, z);
      fixed[o] = Math.min(lim, Math.max(sv || 0, ridgeAt(RIDGES[zone], x, z)) * bump);
      if (sv !== null) continue; // 有实测图的地方只照图
      const q = 16; // 三十来米
      const back = Math.min(1, B(i, j + q) * 5); // 房子在它南面
      const sides = Math.min(1, Math.max(B(i - q, j), B(i + q, j)) * 5);
      const front = Math.min(1, B(i, j - q) * 5); // 房子在它北面：院子的正面
      const shore = Math.exp(-(((Dw[o] * CELL - 15) / 14) ** 2)); // 贴着河岸
      const seg = noise.fbm(x * 0.0125 + 3.1, z * 0.0125 + 8.7, 256, 2, 0.5); // 一座一座断开
      rank[o] = seg * 1.1 + back * 0.55 + sides * 0.3 + shore * 0.4 - front * 0.55 * (1 - back);
      // 山脊：离障碍十来米的一圈；再往里是谷地，宽处另起一道
      const wig = noise.fbm(x * 0.03 + 11, z * 0.03 + 5, 256, 2, 0.5) * 4;
      const ring = Math.exp(-(((d - 12 - wig) / 10) ** 2));
      const r2 = 1 - Math.abs(noise.fbm(x * 0.0105 + 21, z * 0.0105 + 2, 256, 2, 0.5)) * 4.2;
      const inner = smooth(18, 32, d) * Math.max(0, r2) * 0.9;
      const peak = 4.2 + 5.2 * (noise.fbm(x * 0.021 + 7, z * 0.021 + 13, 256, 3, 0.5) * 0.5 + 0.5);
      H[o] = Math.min(lim, Math.max(ring, inner) * peak * bump);
    }
  }
  // 排队取舍：门槛从高往低找，占地（高出平地四十厘米的算）凑到统计的比例
  const old = new Float32Array(w * h); // layout.js 里原有的山
  for (const m of [...Z.hills, ...(Z.shou ? [Z.shou] : [])]) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const d2 = ((X(i) - m.x) / m.rx) ** 2 + ((ZZ(j) - m.z) / m.rz) ** 2;
      if (d2 < 1) old[j * w + i] = Math.max(old[j * w + i], m.h * (1 - d2) ** 2);
    }
  }
  const shape = (th) => {
    let n = 0;
    const out = new Float32Array(w * h);
    for (let o = 0; o < w * h; o++) {
      out[o] = Math.max(fixed[o], H[o] * smooth(th, th + 0.28, rank[o]));
      if (Math.max(out[o], old[o]) > 0.4) n++;
    }
    return [out, n / (w * h)];
  };
  let lo = -2;
  let hi = 2.5;
  for (let k = 0; k < 18; k++) {
    const mid = (lo + hi) / 2;
    if (shape(mid)[1] > SHARE[zone]) lo = mid;
    else hi = mid;
  }
  const [picked, share] = shape(hi);
  H.set(picked);
  await lap('山形');
  // 抹圆：六米的高斯
  const blur = (src, R) => {
    const kern = Array.from({ length: 2 * R + 1 }, (_, k) => Math.exp(-(((k - R) / (R * 0.55)) ** 2) / 2));
    const s0 = kern.reduce((p, c) => p + c, 0);
    const t = new Float32Array(w * h);
    const out = new Float32Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let s = 0;
      for (let k = -R; k <= R; k++) s += src[j * w + Math.min(w - 1, Math.max(0, i + k))] * kern[k + R];
      t[j * w + i] = s / s0;
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let s = 0;
      for (let k = -R; k <= R; k++) s += t[Math.min(h - 1, Math.max(0, j + k)) * w + i] * kern[k + R];
      out[j * w + i] = s / s0;
    }
    return out;
  };
  const S = blur(H, 2);
  // 障碍上归零，边上照距离收
  for (let o = 0; o < w * h; o++) S[o] = Math.min(S[o], cap[o]) * smooth(0, 4, D[o] * CELL);
  // 存：六米一格，一字节 = 5 厘米
  const ow = Math.floor((P.x1 - P.x0) / OUT) + 1;
  const oh = Math.floor((P.z1 - P.z0) / OUT) + 1;
  const bytes = new Uint8Array(ow * oh);
  let over2 = 0;
  let max = 0;
  let vol = 0;
  for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) {
    const ci = Math.min(w - 1, Math.max(0, Math.round((i * OUT) / CELL - 0.5)));
    const cj = Math.min(h - 1, Math.max(0, Math.round((j * OUT) / CELL - 0.5)));
    const v = S[cj * w + ci];
    bytes[j * ow + i] = Math.min(255, Math.round(v * 20));
    if (v > 2) over2++;
    if (v > max) max = v;
    vol += v;
  }
  if (save) await fetch(`/__shot?name=hills_${zone}`, { method: 'POST', body: new Blob([bytes]) });
  // 预览图：蓝 = 水，灰 = 障碍，绿→白 = 山
  if (save) {
    const cv = new OffscreenCanvas(w, h);
    const g = cv.getContext('2d');
    const im = g.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const o = j * w + i;
      const t = Math.min(1, S[o] / 9);
      const c = land(X(i), ZZ(j)) < 0.5 ? [60, 110, 170] : built[o] ? [150, 60, 50] : S[o] > 0.3 ? [60 + 180 * t, 110 + 110 * t, 50 + 150 * t] : free[o] ? [120, 140, 90] : [170, 165, 150];
      im.data.set([...c, 255], o * 4);
    }
    g.putImageData(im, 0, 0);
    await fetch(`/__shot?name=hillmap_${zone}`, { method: 'POST', body: await cv.convertToBlob({ type: 'image/png' }) });
  }
  return { zone, w: ow, h: oh, bytes: bytes.length, 占地: +(share * 100).toFixed(1), 门槛: +hi.toFixed(2), 高过两米: +((over2 / (ow * oh)) * 100).toFixed(1), 最高: +max.toFixed(1), 构件: nInst, 跳过: skipped.slice(0, 12), 眼: eyes.length, ms };
}

export async function makeAll() {
  const out = [];
  for (const z of Object.keys(ZONES)) out.push(await make(z));
  return out;
}
