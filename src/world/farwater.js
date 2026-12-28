import * as THREE from 'three';
import { C } from './cy/layout.js';
import { F } from './fu/layout.js';
import { J } from './jz/layout.js';
import { LOST as QC_LOST, Q } from './qc/layout.js';
import { LOST as SW_LOST, W } from './sw/layout.js';
import { X } from './xb/layout.js';
import { N } from './xn/layout.js';

/**
 * 隔壁景区的湖和河。八个景区一次只搭一个，从高处看出去，别的景区只有草地和树；
 * 这里把各景区 layout.js 里的水面画成一张小图，远处的粗地面（ground.js、jz/ground.js）照着它涂成水，撒树时也让开。
 */
const B = { x0: -2250, z0: -250, w: 2850, h: 1900 };
const S = 0.36; // 每米几个像素
const CELL = 8; // 算地势用的粗格：几个像素一格

/** 把一片水画到画布上：[x0, z0, x1, z1, 圆角] | { w, line } | { poly }；LX、LZ 把世界坐标换成像素，k 是每米几个像素 */
export function drawWater(g, wt, LX, LZ, k) {
  g.beginPath();
  if (Array.isArray(wt)) {
    const [x0, z0, x1, z1, r] = wt;
    g.roundRect(LX(x0), LZ(z0), (x1 - x0) * k, (z1 - z0) * k, r * k);
    g.fill();
  } else if (wt.poly) {
    wt.poly.forEach((p, i) => (i ? g.lineTo(LX(p[0]), LZ(p[1])) : g.moveTo(LX(p[0]), LZ(p[1]))));
    g.closePath();
    g.fill();
  } else {
    // 一条河：沿折线、宽 w
    g.lineWidth = wt.w * k;
    wt.line.forEach((p, i) => (i ? g.lineTo(LX(p[0]), LZ(p[1])) : g.moveTo(LX(p[0]), LZ(p[1]))));
    g.stroke();
  }
}

let made = null;
/** { texture（R 盛时的水，G 今天的水）, rect, lakeAt(x, z) 在不在水里, flat(x, z) 1 = 离水远，0 = 湖面（地势要放平） } */
export function farWater() {
  if (made) return made;
  const w = Math.round(B.w * S);
  const h = Math.round(B.h * S);
  const canvas = () => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    return [c, g];
  };
  const LX = (x) => (x - B.x0) * S;
  const LZ = (z) => (z - B.z0) * S;
  const [sheet, g] = canvas();
  g.globalCompositeOperation = 'lighten';
  const dry = new Set([...QC_LOST, ...SW_LOST, ...J.ccRivers.filter((r) => !r.wet)]); // 今天已经填平的
  for (const Z of [X, N, W, J, F, Q, C]) {
    const [c, t] = canvas();
    const P = Z.patch;
    t.beginPath();
    t.rect(LX(P.x0), LZ(P.z0), (P.x1 - P.x0) * S, (P.z1 - P.z0) * S);
    t.clip();
    const put = (list, color) => {
      t.fillStyle = t.strokeStyle = color;
      for (const wt of list) drawWater(t, wt, LX, LZ, S);
    };
    put(Z.waters.filter((wt) => dry.has(wt)), '#f00');
    put(Z.waters.filter((wt) => !dry.has(wt)), '#ff0');
    put(Z.lands || [], '#000');
    g.drawImage(c, 0, 0);
  }
  const px = g.getImageData(0, 0, w, h).data;
  const nw = Math.ceil(w / CELL);
  const nh = Math.ceil(h / CELL);
  const near = new Float32Array(nw * nh); // 每格里水占几成
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) near[Math.floor(j / CELL) * nw + Math.floor(i / CELL)] += px[(j * w + i) * 4] / 255 / (CELL * CELL);
  const texture = new THREE.CanvasTexture(sheet);
  texture.flipY = false;
  texture.anisotropy = 4;
  const lakeAt = (x, z) => {
    const i = Math.floor(LX(x));
    const j = Math.floor(LZ(z));
    return i >= 0 && j >= 0 && i < w && j < h && px[(j * w + i) * 4] > 100;
  };
  const flat = (x, z) => {
    const fx = LX(x) / CELL - 0.5;
    const fz = LZ(z) / CELL - 0.5;
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix >= nw - 1 || iz >= nh - 1) return 1;
    const o = iz * nw + ix;
    const [tx, tz] = [fx - ix, fz - iz];
    const k = (near[o] * (1 - tx) + near[o + 1] * tx) * (1 - tz) + (near[o + nw] * (1 - tx) + near[o + nw + 1] * tx) * tz;
    return 1 - Math.min(1, k * 3);
  };
  made = { texture, rect: new THREE.Vector4(B.x0, B.z0, 1 / B.w, 1 / B.h), lakeAt, flat };
  return made;
}
