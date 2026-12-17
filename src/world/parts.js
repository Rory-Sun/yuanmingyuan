import * as THREE from 'three';
import { extrudeOutline, merge, xf } from '../geo/kit.js';
import { baluster as balusterGeo, baseProfile, capital, columnBase, corniceProfile, ringMolding, roundShaft } from '../geo/classical.js';
import { carvedGrapeShaft } from '../geo/carved.js';
import { mergeR, panel, plain } from '../geo/reliefgeo.js';

// 各处通用的建筑部件：栏杆、柱子、壁柱、拱券门窗、钟面。

/** 局部 +x 轴转到 (dx, dz) 方向所需的绕 Y 转角 */
export const yawOf = (dx, dz) => Math.atan2(-dz, dx);

/**
 * 沿折线布置一道西式宝瓶栏杆（望柱 + 地栿 + 瓶柱 + 扶手）。
 * pts 为 [[x, z], ...]（搭建助手当前坐标系），y 为栏杆底面标高。
 */
export function balustrade(b, pts, { y = 0, h = 1.02, bay = 2.3, closed = false, mat = 'marble', lod = false, ...o } = {}) {
  const P = b.pieces;
  // lod：屋顶、高台上那些只会从远处看的栏杆用简化的瓶柱和望柱，省下四分之三的三角形
  const gBal = lod
    ? P.geo('baluster-lo', () => new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.05, 0.09], [0.1, 0.24], [0.04, 0.46], [0.085, 0.57], [0.085, 0.6], [0, 0.6]].map((p) => new THREE.Vector2(p[0], p[1])), 5).deleteAttribute('uv'))
    : P.geo('baluster', () => balusterGeo(0.6, 0.1));
  const gPost = lod
    ? P.geo(`bal-post-lo-${h}`, () => {
        const shaft = new THREE.BoxGeometry(0.34, h + 0.06, 0.34);
        shaft.translate(0, (h + 0.06) / 2, 0);
        const cap = new THREE.ConeGeometry(0.2, 0.42, 4);
        cap.rotateY(Math.PI / 4);
        cap.translate(0, h + 0.27, 0);
        return merge([shaft, cap]);
      })
    : P.geo(`bal-post-${h}`, () => {
    const shaft = new THREE.BoxGeometry(0.34, h + 0.06, 0.34);
    shaft.translate(0, (h + 0.06) / 2, 0);
    const cap = new THREE.CylinderGeometry(0.06, 0.24, 0.22, 4);
    cap.rotateY(Math.PI / 4);
    cap.translate(0, h + 0.17, 0);
    const ball = new THREE.SphereGeometry(0.11, 10, 8);
    ball.translate(0, h + 0.34, 0);
    return merge([shaft, cap, ball]);
  });
  const n = pts.length;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = pts[i];
    const c = pts[(i + 1) % n];
    const dx = c[0] - a[0];
    const dz = c[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.3) continue;
    const bays = Math.max(1, Math.round(len / bay));
    const bl = len / bays;
    b.at({ x: a[0], y, z: a[1], ry: yawOf(dx, dz), mat, ...o }, (bb) => {
      for (let k = 0; k < bays; k++) {
        const x0 = k * bl;
        bb.add(gPost, { x: x0 });
        bb.box(bl - 0.34, 0.15, 0.28, { x: x0 + bl / 2, y: 0 });
        bb.box(bl - 0.34, 0.13, 0.32, { x: x0 + bl / 2, y: h - 0.13 });
        const count = Math.max(1, Math.round((bl - 0.34) / 0.27));
        const step = (bl - 0.34) / count;
        for (let j = 0; j < count; j++) {
          bb.add(gBal, { x: x0 + 0.17 + (j + 0.5) * step, y: 0.15, sy: (h - 0.28) / 0.6 });
        }
      }
      if (!closed && i === segs - 1) bb.add(gPost, { x: len });
    });
  }
}

/** 一根完整的圆柱：柱座、柱础、柱身、柱头分件登记。grape = 远瀛观正门那对满刻葡萄纹的巨柱 */
export function column(b, { x = 0, y = 0, z = 0, r = 0.4, pedestal = 0.9, shaft = 4.1, capH = 0.8, grape = false, fates = {}, ...o } = {}) {
  const P = b.pieces;
  const gPed = P.geo(`col-ped-${r}-${pedestal}`, () => {
    const w = r * 2.9;
    const core = new THREE.BoxGeometry(w, pedestal, w);
    core.translate(0, pedestal / 2, 0);
    return merge([core, ringMolding(baseProfile(pedestal * 0.3, 0.1), w, w), xf(ringMolding(corniceProfile(pedestal * 0.24, 0.1), w, w), { y: pedestal * 0.76 })]);
  });
  const gBase = P.geo(`col-base-${r}`, () => columnBase(r, 0.4));
  // 葡萄柱：整根柱身满刻葡萄藤（浮雕绕柱一周）
  const gShaft = P.geo(`col-shaft-${r}-${shaft}-${grape}`, () => (grape ? carvedGrapeShaft(r, shaft) : roundShaft(r, shaft, 20)));
  const gCap = P.geo(`col-cap-${r}-${capH}`, () => capital(r * 0.88, capH));
  b.at({ x, y, z, ...o }, (bb) => {
    bb.add(gPed, { fate: fates.ped ?? bb.O.fate });
    bb.add(gBase, { y: pedestal, fate: fates.base ?? bb.O.fate });
    bb.add(gShaft, { y: pedestal + 0.4, mat: grape ? 'marbleRelief' : bb.O.mat, fate: fates.shaft ?? bb.O.fate, lean: fates.lean || 0 });
    bb.add(gCap, { y: pedestal + 0.4 + shaft, fate: fates.cap ?? bb.O.fate });
  });
  return pedestal + 0.4 + shaft + capH;
}

/** 贴墙的方壁柱（整根一件）。原点在底面中心，背面贴墙（z = 0），向 +z 凸出 */
export function pilasterGeo(w = 0.8, proj = 0.2, h = 6.2) {
  const parts = [];
  const base = new THREE.BoxGeometry(w + 0.16, 0.42, proj + 0.08);
  base.translate(0, 0.21, (proj + 0.08) / 2);
  const shaft = new THREE.BoxGeometry(w, h - 0.42 - 0.66, proj);
  shaft.translate(0, 0.42 + (h - 1.08) / 2, proj / 2);
  parts.push(base, shaft);
  // 柱身凹槽
  for (const sx of [-1, 1]) {
    const flute = new THREE.BoxGeometry(w * 0.16, h - 1.9, 0.04);
    flute.translate(sx * w * 0.22, 0.42 + (h - 1.08) / 2, proj + 0.01);
    parts.push(flute);
  }
  // 壁柱头：叠涩 + 涡卷块
  const cap1 = new THREE.BoxGeometry(w + 0.1, 0.16, proj + 0.05);
  cap1.translate(0, h - 0.58, (proj + 0.05) / 2);
  const cap2 = new THREE.BoxGeometry(w + 0.26, 0.3, proj + 0.13);
  cap2.translate(0, h - 0.35, (proj + 0.13) / 2);
  const cap3 = new THREE.BoxGeometry(w + 0.4, 0.2, proj + 0.2);
  cap3.translate(0, h - 0.1, (proj + 0.2) / 2);
  parts.push(cap1, cap2, cap3);
  return merge(parts);
}

/** 拱券门窗的石套：外框 + 券心石 + 窗台。原点在洞口底边中心，贴墙面向 +z */
export function archSurroundGeo(w = 2.6, h = 5.2, t = 0.42, depth = 0.4) {
  const r = w / 2;
  const sy = h - r;
  const outer = [[-r - t, 0], [r + t, 0], [r + t, sy]];
  for (let i = 1; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    outer.push([Math.cos(a) * (r + t), sy + Math.sin(a) * (r + t)]);
  }
  const inner = [[-r, 0], [-r, sy]];
  for (let i = 13; i >= 1; i--) {
    const a = (i / 14) * Math.PI;
    inner.push([Math.cos(a) * r, sy + Math.sin(a) * r]);
  }
  inner.push([r, sy], [r, 0]);
  const frame = extrudeOutline(outer, depth, { bevel: 0.03, holes: [inner] });
  frame.translate(0, 0, depth / 2);
  const key = new THREE.BoxGeometry(0.5, 0.75, depth + 0.14);
  key.translate(0, h + t * 0.5, (depth + 0.14) / 2);
  const sill = new THREE.BoxGeometry(w + t * 2 + 0.3, 0.2, depth + 0.2);
  sill.translate(0, 0.1, (depth + 0.2) / 2);
  // 券脚两侧的涡卷耳
  const parts = [frame, key, sill];
  for (const sx of [-1, 1]) {
    const ear = new THREE.CylinderGeometry(0.22, 0.22, depth + 0.08, 12);
    ear.rotateX(Math.PI / 2);
    ear.translate(sx * (r + t + 0.1), sy, (depth + 0.08) / 2);
    parts.push(ear);
  }
  return merge(parts);
}

/**
 * 刻花的拱券门窗套：石套本身同上，朝外的一面沿两根门框、绕着券顶走一道连续的卷草，券心石上一个团窠。
 * 用带浮雕的汉白玉材质（marbleRelief）。卷草是浮雕图集里现成的"檐壁卷草"，缩到门框那么宽；
 * 铜版画上门窗套确是刻花的，但刻的什么花看不清 —— 花样是我配的。
 */
export function carvedSurroundGeo(w = 2.6, h = 5.2, t = 0.42, depth = 0.4) {
  const r = w / 2;
  const sy = h - r;
  const z = depth + 0.004;
  const bw = t * 0.8; // 卷草带的宽
  const period = 2.4 * (bw / 0.5); // 图集里一段卷草 2.4 × 0.5 米，按带宽等比缩小后一个循环多长
  const parts = [plain(archSurroundGeo(w, h, t, depth))];
  let u = 0;
  const band = (len, cx, cy, rot) => {
    const g = panel(len, bw, 0, 0, 0, 'frieze', { uRepeat: Math.max(1.0001, len / period) });
    const uv = g.attributes.uv.array;
    const k = len / period / Math.max(1.0001, len / period);
    for (let i = 0; i < uv.length; i += 2) uv[i] = uv[i] * k + u;
    u += len / period;
    g.rotateZ(rot);
    g.translate(cx, cy, z);
    parts.push(g);
  };
  const rm = r + t / 2;
  const jamb = sy - 0.24;
  band(jamb, -rm, 0.22 + jamb / 2, Math.PI / 2); // 左框：从下往上
  const N = 10;
  for (let i = 0; i < N; i++) {
    const a = Math.PI - ((i + 0.5) / N) * Math.PI; // 从左往右翻过券顶
    band(2 * rm * Math.sin(Math.PI / N / 2) + 0.012, Math.cos(a) * rm, sy + Math.sin(a) * rm, a - Math.PI / 2);
  }
  band(jamb, rm, 0.22 + jamb / 2, -Math.PI / 2); // 右框：从上往下
  parts.push(panel(0.44, 0.66, 0, h + t * 0.5, depth + 0.144, 'cartouche'));
  return mergeR(parts);
}
/** 拱券洞口里的玻璃（一片深色的面） */
export function archGlassGeo(w = 2.6, h = 5.2) {
  const r = w / 2;
  const sy = h - r;
  const pts = [[-r, 0], [r, 0], [r, sy]];
  for (let i = 1; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    pts.push([Math.cos(a) * r, sy + Math.sin(a) * r]);
  }
  return extrudeOutline(pts, 0.05);
}

/** 方格窗棂（远瀛观门窗共镶玻璃 1206 块）：按拱形洞口裁切的横竖棂条 */
export function muntinGeo(w = 2.6, h = 5.2, cell = 0.46, door = false) {
  const r = w / 2;
  const sy = h - r;
  const parts = [];
  const nv = Math.max(2, Math.round(w / cell));
  for (let i = 0; i <= nv; i++) {
    const x = -r + (i / nv) * w;
    const top = sy + Math.sqrt(Math.max(0, r * r - x * x));
    const thick = i === nv / 2 ? 0.12 : 0.05;
    const bar = new THREE.BoxGeometry(thick, top, 0.06);
    bar.translate(x, top / 2, 0);
    parts.push(bar);
  }
  const nh = Math.round(h / cell);
  for (let j = 1; j < nh; j++) {
    const y = (j / nh) * h;
    const half = y <= sy ? r : Math.sqrt(Math.max(0, r * r - (y - sy) * (y - sy)));
    if (half < 0.1) continue;
    const bar = new THREE.BoxGeometry(half * 2, 0.05, 0.06);
    bar.translate(0, y, 0);
    parts.push(bar);
  }
  if (door) {
    // 门扇下段的实心裙板
    const panel = new THREE.BoxGeometry(w, 0.9, 0.07);
    panel.translate(0, 0.45, 0);
    parts.push(panel);
  }
  return merge(parts);
}

/** 钟面：白色表盘（返回 { face, gilt } 两件，分别用石材与金色） */
export function clockGeo(r = 1.0) {
  const face = new THREE.CylinderGeometry(r, r, 0.1, 32);
  face.rotateX(Math.PI / 2);
  const giltParts = [];
  const ring = new THREE.TorusGeometry(r, 0.075, 8, 36);
  giltParts.push(ring);
  const inner = new THREE.TorusGeometry(r * 0.72, 0.03, 6, 30);
  inner.translate(0, 0, 0.05);
  giltParts.push(inner);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const mark = new THREE.BoxGeometry(0.06, r * 0.17, 0.04);
    mark.translate(0, r * 0.84, 0.06);
    mark.rotateZ(a);
    giltParts.push(mark);
  }
  const hand1 = new THREE.BoxGeometry(0.06, r * 0.62, 0.03);
  hand1.translate(0, r * 0.31, 0.09);
  hand1.rotateZ(-0.9);
  const hand2 = new THREE.BoxGeometry(0.08, r * 0.42, 0.03);
  hand2.translate(0, r * 0.21, 0.08);
  hand2.rotateZ(1.3);
  const hub = new THREE.SphereGeometry(0.09, 8, 6);
  hub.translate(0, 0, 0.09);
  giltParts.push(hand1, hand2, hub);
  return { face, gilt: merge(giltParts) };
}
