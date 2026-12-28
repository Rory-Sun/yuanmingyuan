import * as THREE from 'three';
import { RNG } from '../lib/rng.js';
import { createNoise2D } from '../lib/noise.js';
import { shared } from '../core/shared.js';
import { L, distToAxis, inPool, hillOnPath } from './layout.js';
import { nearNorthWall, nearEastWall, nearNorthEnd, NORTH_X1 } from './northwall.js';
import { XY_WALLS } from './enclosure.js';
import { ARBORS } from './maze.js';
import { TUFT } from './ground.js';
import { farWater } from './farwater.js';
import { meadowDetail } from './meadow.js';
import { DrawLists } from '../core/drawlist.js';

/**
 * 植被：树、枯草。
 * 今天的遗址上是油松、侧柏和槐树，深秋草木枯黄；乾隆年间的西洋楼则是修剪齐整的法式园林。
 * 复原进度同时驱动"季节"：枯黄 → 葱绿；只属于今天的树隐去，只属于盛世的树长出。
 *
 * 一棵树 = 枝干 + 几十团"叶簇"。
 *   叶簇是始终正对镜头的小面片（侧看不会露出纸片的边），贴的是一小枝叶子的图：
 *   槐树是羽状复叶，油松是一把把针叶，侧柏是扁平的鳞叶小枝 —— 都是用 2D 画布一片片画出来的。
 *   图里除了明暗，还记着每片叶子各自的朝向：叶片是一片片朝向各异的小平面，
 *   向阳的亮、侧着的暗、背光的被照透，树冠才有"碎"而"闪"的质感，而不是一团均匀的绿。
 *   每团叶簇另有一条"树冠向外"的法线和一个"埋得多深"的系数，整个树冠因此像一个体积那样受光。
 */

// ---------- 叶簇图集（4×2：槐叶 / 松针 / 柳条 / 榆叶；柏枝 / 树皮 / 桃花 / 空） ----------
// 每格 R = 明暗，G、B = 叶面朝向（x、y），A = 镂空
const AT = 512;

function makeFoliageAtlas() {
  const S = AT * 4; // 宽
  const SH = AT * 2; // 高
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = SH;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.lineCap = 'round';
  const col = (l, nx = 0, ny = 0) => `rgb(${Math.round(Math.max(0, Math.min(1, l)) * 255)},${Math.round(128 + Math.max(-1, Math.min(1, nx)) * 110)},${Math.round(128 + Math.max(-1, Math.min(1, ny)) * 110)})`;
  const tile = (ox, oy, fn) => {
    g.save();
    g.beginPath();
    g.rect(ox, oy, AT, AT);
    g.clip();
    g.translate(ox, oy);
    fn();
    g.restore();
  };
  // 一片叶子的随机朝向，再叠上 bias（这片叶子在簇里的位置：越靠外越朝外，整簇因此像鼓起来的一团）
  const facet = (rng, bias, k = 0.62) => {
    const a = rng.range(0, Math.PI * 2);
    const t = rng.range(0.1, 0.8) * k;
    return [Math.cos(a) * t + bias[0], Math.sin(a) * t + bias[1]];
  };
  // 一片尖卵形的小叶：沿中脉微微对折，两半明暗、朝向略有不同
  const leaflet = (x, y, ang, len, wid, l, n) => {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.fillStyle = col(l, n[0], n[1]);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(len * 0.4, -wid * 1.3, len, 0);
    g.quadraticCurveTo(len * 0.4, wid * 1.3, 0, 0);
    g.fill();
    g.fillStyle = col(l * 0.8, n[0] * 0.55, n[1] * 0.55);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(len * 0.4, wid * 1.3, len, 0);
    g.closePath();
    g.fill();
    g.restore();
  };
  const C = AT / 2;

  // 槐：一小枝羽状复叶。暗的先画（靠后），亮的后画（靠前）
  tile(0, 0, () => {
    const rng = new RNG(808);
    const R = AT * 0.46;
    g.lineWidth = 2.4;
    for (let i = 0; i < 7; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = R * rng.range(0.45, 0.7);
      g.strokeStyle = col(0.3);
      g.beginPath();
      g.moveTo(C + rng.gauss() * 10, C + rng.gauss() * 10);
      g.quadraticCurveTo(C + Math.cos(a) * r * 0.5 + rng.gauss() * 14, C + Math.sin(a) * r * 0.5 + rng.gauss() * 14, C + Math.cos(a) * r, C + Math.sin(a) * r + r * 0.12);
      g.stroke();
    }
    const leaves = [];
    for (let i = 0; i < 300; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = Math.pow(rng.next(), 0.62) * R * 0.76 * (0.82 + 0.18 * Math.sin(a * 3 + 0.7) * Math.sin(a * 4 + 2.1));
      leaves.push({ x: C + Math.cos(a) * r, y: C + Math.sin(a) * r * 0.94, out: a, l: rng.next() });
    }
    leaves.sort((p, q) => p.l - q.l);
    for (const lf of leaves) {
      // 一半朝外，一半随意：都朝外的话整簇像一朵放射的花，重复起来一眼就认得出
      const dir = rng.chance(0.5) ? lf.out + rng.gauss() * 0.8 : rng.range(0, Math.PI * 2);
      let dx = Math.cos(dir);
      let dy = Math.sin(dir) * 0.9 + 0.38; // 下垂
      const dl = Math.hypot(dx, dy);
      dx /= dl;
      dy /= dl;
      const len = rng.range(22, 40);
      const l = 0.3 + 0.7 * lf.l;
      const bias = [((lf.x + dx * len * 0.5 - C) / R) * 0.5, (-(lf.y + dy * len * 0.5 - C) / R) * 0.5];
      const base = Math.atan2(dy, dx);
      g.strokeStyle = col(l * 0.5, bias[0], bias[1]);
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(lf.x, lf.y);
      g.lineTo(lf.x + dx * len, lf.y + dy * len);
      g.stroke();
      const pairs = 4 + rng.int(0, 2);
      for (let k = 0; k <= pairs; k++) {
        const t = (k + 0.7) / (pairs + 0.9);
        const px = lf.x + dx * len * t;
        const py = lf.y + dy * len * t;
        const ll = len * rng.range(0.2, 0.27) * (1 - 0.25 * t);
        for (const sgn of [-1, 1]) leaflet(px, py, base + sgn * rng.range(0.85, 1.2), ll, ll * 0.3, l * rng.range(0.82, 1.12), facet(rng, bias));
      }
      leaflet(lf.x + dx * len, lf.y + dy * len, base, len * 0.24, len * 0.07, l * 1.06, facet(rng, bias));
    }
  });

  // 油松：一把把针叶，生在枝梢的后大半段，朝上的针更亮
  tile(AT, 0, () => {
    const rng = new RNG(809);
    const shoots = [];
    // 枝梢多而短、朝向各异：整团的轮廓是一蓬毛茸茸的圆，而不是一颗放射的星
    for (let i = 0; i < 62; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r0 = Math.sqrt(rng.next()) * 150 * (0.8 + 0.2 * Math.sin(a * 5 + 1));
      const dir = rng.chance(0.6) ? a + rng.gauss() * 0.7 : rng.range(0, Math.PI * 2);
      shoots.push({ a: dir, x: C + Math.cos(a) * r0, y: C + Math.sin(a) * r0 * 0.86, len: rng.range(26, 46), l: rng.next() });
    }
    shoots.sort((p, q) => p.l - q.l);
    for (const s of shoots) {
      const dx = Math.cos(s.a);
      const dy = Math.sin(s.a) * 0.86;
      const base = Math.atan2(dy, dx);
      g.strokeStyle = col(0.26);
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(s.x, s.y);
      g.lineTo(s.x + dx * s.len * 0.8, s.y + dy * s.len * 0.8);
      g.stroke();
      // 一把里的针疏一点、长一点，明暗一根一个样：画得又密又匀的话，缩小以后整把糊成一片，看着就是一片阔叶
      const l0 = 0.5 + 0.4 * s.l;
      g.lineWidth = 1.7;
      for (let k = 0; k < 24; k++) {
        const t = rng.range(0.1, 1.0);
        const px = s.x + dx * s.len * 0.8 * t;
        const py = s.y + dy * s.len * 0.8 * t;
        const na = base + rng.range(-1.5, 1.5) * (1 - 0.35 * t);
        const nl = rng.range(36, 64);
        const up = -Math.sin(na);
        const side = rng.chance(0.5) ? 1 : -1;
        // 针叶是细圆柱：受光方向取垂直于针的方向，再偏向上
        g.strokeStyle = col(l0 * (0.78 + 0.26 * up) * rng.range(0.55, 1.3), -Math.sin(na) * 0.45 * side, -Math.cos(na) * 0.45 * side + 0.3);
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl);
        g.stroke();
      }
    }
  });

  // 侧柏：扁平的鳞叶小枝，一片片像小扇子，大多朝上。小枝短而密，攒成一团，当中不透：十米外读到的是一团深绿，不是一片片大叶子
  tile(0, AT, () => {
    const rng = new RNG(810);
    const [RX, RY] = [AT * 0.36, AT * 0.4];
    // 垫底：一层暗的，边沿碎
    for (let i = 0; i < 420; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(rng.next()) * 0.9;
      g.fillStyle = col(rng.range(0.1, 0.24), Math.cos(a) * r * 0.4, 0.1);
      g.beginPath();
      g.ellipse(C + Math.cos(a) * r * RX, C + 8 + Math.sin(a) * r * RY, rng.range(9, 17), rng.range(16, 30), rng.gauss() * 0.4, 0, Math.PI * 2);
      g.fill();
    }
    const sprays = [];
    for (let i = 0; i < 230; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(rng.next());
      sprays.push({ x: C + Math.cos(a) * r * RX, y: C + 26 + Math.sin(a) * r * RY, a: -Math.PI / 2 + Math.cos(a) * r * 0.55 + rng.gauss() * 0.36, len: rng.range(34, 62), l: rng.next() });
    }
    sprays.sort((p, q) => p.l - q.l);
    for (const s of sprays) {
      const dx = Math.cos(s.a);
      const dy = Math.sin(s.a);
      const l0 = 0.26 + 0.6 * s.l;
      const bias = [((s.x - C) / C) * 0.6, 0.3 - ((s.y - C) / C) * 0.3];
      const n = Math.floor(s.len / 4.6);
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const px = s.x + dx * s.len * t;
        const py = s.y + dy * s.len * t;
        const bl = (15 - 11 * t) * rng.range(0.75, 1.15);
        const ba = s.a + (k % 2 ? 1 : -1) * rng.range(0.5, 0.8);
        const f = facet(rng, bias, 0.45);
        g.strokeStyle = col(l0 * rng.range(0.78, 1.14), f[0], f[1]);
        g.lineWidth = 2.9 - 1.1 * t;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(ba) * bl, py + Math.sin(ba) * bl);
        g.stroke();
      }
      g.strokeStyle = col(l0 * 0.9, bias[0], bias[1]);
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(s.x, s.y);
      g.lineTo(s.x + dx * s.len, s.y + dy * s.len);
      g.stroke();
    }
  });

  // 树皮：不透明，纵向的裂沟与棱
  tile(AT, AT, () => {
    const rng = new RNG(811);
    g.fillStyle = col(0.5);
    g.fillRect(0, 0, AT, AT);
    for (let i = 0; i < 1100; i++) {
      const dark = rng.chance(0.6);
      const x = rng.range(0, AT);
      const y = rng.range(-40, AT);
      const len = rng.range(18, 90);
      g.strokeStyle = col(dark ? rng.range(0.24, 0.42) : rng.range(0.54, 0.7), dark ? 0 : rng.range(-0.5, 0.5), 0);
      g.lineWidth = dark ? rng.range(1, 3) : rng.range(1.5, 4.5);
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + rng.range(-7, 7), y + len * 0.33, x + rng.range(-7, 7), y + len * 0.66, x + rng.range(-5, 5), y + len);
      g.stroke();
    }
  });

  // 垂柳：一把从上垂到底的细枝条，两边互生着窄长的柳叶，叶尖朝下
  tile(AT * 2, 0, () => {
    const rng = new RNG(812);
    const strands = [];
    for (let i = 0; i < 22; i++) strands.push({ x: C + rng.gauss() * 62, y0: rng.range(4, 70), len: rng.chance(0.3) ? rng.range(170, 320) : rng.range(330, 495), sway: rng.gauss() * 44, l: rng.next() });
    strands.sort((p, q) => p.l - q.l);
    for (const st of strands) {
      const x0 = Math.max(60, Math.min(AT - 60, st.x));
      const len = Math.min(st.len, AT - 14 - st.y0);
      const l0 = 0.32 + 0.68 * st.l;
      const at = (t) => [x0 + st.sway * t * t + Math.sin(t * 5 + st.l * 9) * 5, st.y0 + len * t];
      const bias = [((x0 - C) / C) * 0.5, 0.1];
      g.strokeStyle = col(l0 * 0.55, bias[0], bias[1]);
      g.lineWidth = 1.5;
      g.beginPath();
      for (let k = 0; k <= 12; k++) {
        const p = at(k / 12);
        if (k) g.lineTo(p[0], p[1]);
        else g.moveTo(p[0], p[1]);
      }
      g.stroke();
      const n = Math.floor(len / 9);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const p = at(t);
        const sgn = k % 2 ? 1 : -1;
        const ll = rng.range(30, 46) * (1 - 0.3 * t);
        leaflet(p[0], p[1], Math.PI / 2 + sgn * rng.range(0.28, 0.62), ll, ll * 0.085, l0 * rng.range(0.8, 1.14), facet(rng, bias, 0.5));
      }
    }
  });

  // 榆（杂树）：单叶，卵形带尖，密密地攒成一个圆团
  tile(AT * 3, 0, () => {
    const rng = new RNG(813);
    const R = AT * 0.45;
    g.lineWidth = 2.2;
    for (let i = 0; i < 9; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = R * rng.range(0.5, 0.8);
      g.strokeStyle = col(0.28);
      g.beginPath();
      g.moveTo(C + rng.gauss() * 12, C + rng.gauss() * 12);
      g.quadraticCurveTo(C + Math.cos(a) * r * 0.5 + rng.gauss() * 16, C + Math.sin(a) * r * 0.5 + rng.gauss() * 16, C + Math.cos(a) * r, C + Math.sin(a) * r);
      g.stroke();
    }
    const leaves = [];
    for (let i = 0; i < 430; i++) {
      const a = rng.range(0, Math.PI * 2);
      // 轮廓有凹有凸：半径随方向起伏
      const edge = 0.8 + 0.2 * Math.sin(a * 3 + 1.3) * Math.sin(a * 5 + 0.4);
      const r = Math.pow(rng.next(), 0.6) * R * 0.86 * edge;
      leaves.push({ x: C + Math.cos(a) * r, y: C + Math.sin(a) * r * 0.92, out: a, l: rng.next() });
    }
    leaves.sort((p, q) => p.l - q.l);
    for (const lf of leaves) {
      const dir = rng.chance(0.45) ? lf.out + rng.gauss() * 0.9 : rng.range(0, Math.PI * 2);
      const ang = Math.atan2(Math.sin(dir) * 0.9 + 0.3, Math.cos(dir));
      const len = rng.range(30, 46);
      const l = 0.26 + 0.74 * lf.l;
      const bias = [((lf.x - C) / R) * 0.55, (-(lf.y - C) / R) * 0.55];
      leaflet(lf.x - Math.cos(ang) * len * 0.5, lf.y - Math.sin(ang) * len * 0.5, ang, len, len * 0.27, l * rng.range(0.85, 1.12), facet(rng, bias));
    }
  });

  // 山桃：细枝上一朵挨一朵的五瓣花，夹着零星刚展开的小叶
  tile(AT * 2, AT, () => {
    const rng = new RNG(814);
    const R = AT * 0.44;
    const twigs = [];
    for (let i = 0; i < 13; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r0 = rng.range(0, 0.25) * R;
      const b = a + rng.gauss() * 0.5;
      twigs.push({ x: C + Math.cos(a) * r0, y: C + Math.sin(a) * r0, a: b, len: R * rng.range(0.55, 0.95), bend: rng.gauss() * 0.5, l: rng.next() });
    }
    const flowers = [];
    for (const tw of twigs) {
      const at = (t) => {
        const aa = tw.a + tw.bend * t;
        return [tw.x + Math.cos(aa) * tw.len * t, tw.y + Math.sin(aa) * tw.len * t * 0.94];
      };
      g.strokeStyle = col(0.2);
      g.lineWidth = 2.6;
      g.beginPath();
      for (let k = 0; k <= 8; k++) {
        const p = at(k / 8);
        if (k) g.lineTo(p[0], p[1]);
        else g.moveTo(p[0], p[1]);
      }
      g.stroke();
      const n = Math.floor(tw.len / 11);
      for (let k = 0; k < n; k++) {
        const p = at((k + 0.6) / n);
        flowers.push({ x: p[0] + rng.gauss() * 7, y: p[1] + rng.gauss() * 7, l: rng.next(), leaf: rng.chance(0.14) });
      }
    }
    flowers.sort((p, q) => p.l - q.l);
    for (const fl of flowers) {
      const bias = [((fl.x - C) / R) * 0.5, (-(fl.y - C) / R) * 0.5];
      if (fl.leaf) {
        const ang = rng.range(0, Math.PI * 2);
        leaflet(fl.x, fl.y, ang, rng.range(20, 30), 4.2, 0.2 + 0.2 * fl.l, facet(rng, bias));
        continue;
      }
      const l = 0.5 + 0.5 * fl.l;
      const rr = rng.range(7.5, 11.5);
      const a0 = rng.range(0, Math.PI * 2);
      const sq = rng.range(0.55, 1); // 花朵朝向各异：侧着的压扁
      const tilt = rng.range(0, Math.PI);
      g.save();
      g.translate(fl.x, fl.y);
      g.rotate(tilt);
      g.scale(1, sq);
      for (let k = 0; k < 5; k++) {
        const a = a0 + (k / 5) * Math.PI * 2;
        const f = facet(rng, bias, 0.45);
        g.fillStyle = col(l * rng.range(0.86, 1.1), f[0], f[1]);
        g.beginPath();
        g.ellipse(Math.cos(a) * rr * 0.62, Math.sin(a) * rr * 0.62, rr * 0.56, rr * 0.4, a, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = col(l * 0.5, bias[0], bias[1]); // 花心深一点
      g.beginPath();
      g.arc(0, 0, rr * 0.2, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  });

  // 画布 → 贴图。镂空处的颜色填成该格的平均叶色：否则缩小时叶缘会混进黑色，出现黑边
  const src = g.getImageData(0, 0, S, SH).data;
  const out = new Uint8Array(S * SH * 4);
  const mean = [];
  const cells = [];
  for (let cy = 0; cy < 2; cy++) for (let cx = 0; cx < 4; cx++) cells.push([cx * AT, cy * AT]);
  for (const [ox, oy] of cells) {
    let r = 0;
    let gg = 0;
    let b = 0;
    let n = 0;
    for (let y = oy; y < oy + AT; y += 3) {
      for (let x = ox; x < ox + AT; x += 3) {
        const i = (y * S + x) * 4;
        if (src[i + 3] > 200) {
          r += src[i];
          gg += src[i + 1];
          b += src[i + 2];
          n++;
        }
      }
    }
    mean.push(n ? [r / n, gg / n, b / n] : [128, 128, 128]);
  }
  for (let y = 0; y < SH; y++) {
    const row = (SH - 1 - y) * S; // 上下翻转：画布的顶边是贴图的 v = 1
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      const o = (row + x) * 4;
      const a = src[i + 3];
      if (a < 10) {
        const m = mean[(y >= AT ? 4 : 0) + Math.min(3, Math.floor(x / AT))];
        out[o] = m[0];
        out[o + 1] = m[1];
        out[o + 2] = m[2];
        out[o + 3] = 0;
      } else {
        out[o] = src[i];
        out[o + 1] = src[i + 1];
        out[o + 2] = src[i + 2];
        out[o + 3] = a;
      }
    }
  }
  const tex = new THREE.DataTexture(out, S, SH, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 绿篱、整形树表面的小叶：密密地铺满整张图，四边能无缝相接（材质里按三个方向平铺）。
 * 编码与叶簇图集相同：R 明暗，G、B 叶面朝向。
 */
function makeHedgeTexture() {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const rng = new RNG(606);
  const col = (l, nx, ny) => `rgb(${Math.round(Math.max(0, Math.min(1, l)) * 255)},${Math.round(128 + Math.max(-1, Math.min(1, nx)) * 110)},${Math.round(128 + Math.max(-1, Math.min(1, ny)) * 110)})`;
  g.fillStyle = col(0.12, 0, 0); // 叶隙：篱内的暗处
  g.fillRect(0, 0, S, S);
  const leaves = [];
  for (let i = 0; i < 1500; i++) leaves.push({ x: rng.range(0, S), y: rng.range(0, S), a: rng.range(0, Math.PI * 2), len: rng.range(8, 13), l: rng.next() });
  leaves.sort((p, q) => p.l - q.l); // 暗的先画（靠里），亮的后画（靠外）
  for (const lf of leaves) {
    const l = 0.22 + 0.78 * lf.l;
    const ta = rng.range(0, Math.PI * 2);
    const tt = rng.range(0.1, 0.75);
    const nx = Math.cos(ta) * tt;
    const ny = Math.sin(ta) * tt;
    // 靠近边缘的叶子在对边再画一遍，贴图才能无缝相接
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        const x = lf.x + ox;
        const y = lf.y + oy;
        if (x < -16 || x > S + 16 || y < -16 || y > S + 16) continue;
        g.save();
        g.translate(x, y);
        g.rotate(lf.a);
        g.fillStyle = col(l, nx, ny);
        g.beginPath();
        g.ellipse(0, 0, lf.len / 2, lf.len * 0.3, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = col(l * 1.18, nx, ny);
        g.lineWidth = 0.8;
        g.beginPath();
        g.moveTo(-lf.len / 2, 0);
        g.lineTo(lf.len / 2, 0);
        g.stroke();
        g.restore();
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// 图集里各小图的 UV 范围（留出边距，避免 mipmap 串色）
const TILE = {
  leaf: [0.004, 0.508, 0.246, 0.992],
  needle: [0.254, 0.508, 0.496, 0.992],
  willow: [0.504, 0.508, 0.746, 0.992],
  elm: [0.754, 0.508, 0.996, 0.992],
  cypress: [0.004, 0.008, 0.246, 0.492],
  bark: [0.27, 0.04, 0.48, 0.46],
  blossom: [0.504, 0.008, 0.746, 0.492],
};

// ---------- 树的几何 ----------
class TreeMesh {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.off = [];
    this.card = [];
    this.shade = [];
    this.kind = [];
    this.hang = []; // 1 = 垂挂的面片（柳丝）：不管从哪儿看都竖直
    this.idx = [];
    this.sticks = []; // 各段枝干的参数、各团叶簇的头一个顶点：做远处用的简化版时照着挑（见 thin）
    this.puffs = [];
    this.barkRun = 0; // 沿枝干累计走过的长度（米）：让树皮纹理一段接一段连续
  }

  /** 一段枝干：seg 棱圆台，不封口 */
  stick(a, b, r0, r1, seg = 5) {
    const axis = new THREE.Vector3().subVectors(b, a);
    const len = axis.length();
    if (len < 1e-4) return;
    this.sticks.push([a.clone(), b.clone(), r0, r1]);
    axis.normalize();
    a = a.clone().addScaledVector(axis, -r0 * 0.4); // 往回伸一点：两段粗细、朝向不同，正好对头接会露一道缝
    const ref = Math.abs(axis.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(ref, axis).normalize();
    const v = new THREE.Vector3().crossVectors(axis, u);
    const t = TILE.bark;
    const base = this.pos.length / 3;
    // 每 5 米走完一遍贴图，到头折返（三角波），所以接头处纹理是连着的
    const wave = (d) => {
      const k = (d / 5) % 2;
      return t[1] + (t[3] - t[1]) * (k > 1 ? 2 - k : k);
    };
    const v0 = wave(this.barkRun);
    this.barkRun += len;
    const v1 = wave(this.barkRun);
    for (let k = 0; k <= seg; k++) {
      const ang = (k / seg) * Math.PI * 2;
      const n = new THREE.Vector3().addScaledVector(u, Math.cos(ang)).addScaledVector(v, Math.sin(ang));
      const uu = t[0] + ((t[2] - t[0]) * k) / seg;
      for (const [p, r, vv] of [[a, r0, v0], [b, r1, v1]]) {
        this.pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
        this.nor.push(n.x, n.y, n.z);
        this.uv.push(uu, vv);
        this.off.push(0, 0);
        this.card.push(1, 0, 0);
        this.shade.push(1);
        this.kind.push(1);
        this.hang.push(0);
      }
    }
    for (let k = 0; k < seg; k++) {
      const i = base + k * 2;
      this.idx.push(i, i + 2, i + 3, i, i + 3, i + 1);
    }
  }

  /**
   * 一团叶簇：一张正对镜头的面片。
   *   c 中心；size 宽（米）；aspect 高宽比；n 受光用的"树冠向外"方向；shade 埋得多深（1 = 最外层）；
   *   roll 允许随机转多大的角度（松针团、柏枝要保持上下方向，只能小转）
   */
  puff(c, size, tile, n, shade, rng, aspect = 1, roll = Math.PI, hang = 0) {
    const a = rng.range(-roll, roll);
    const flip = rng.chance(0.5) ? -1 : 1;
    // 面片在树上的朝向是固定的：法线 n 朝树冠外，T 是面片自己的"右"（绕 n 转过 a 角），"上"尽量朝天。
    // T 的长度兼作标记：2 = 贴图左右镜像
    const nn = new THREE.Vector3(n.x, n.y, n.z).normalize();
    const ref = Math.abs(nn.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const t0 = new THREE.Vector3().crossVectors(ref, nn).normalize();
    const b0 = new THREE.Vector3().crossVectors(nn, t0);
    const T = t0.multiplyScalar(Math.cos(a)).addScaledVector(b0, Math.sin(a)).multiplyScalar(flip < 0 ? 2 : 1);
    const h = size / 2;
    const base = this.pos.length / 3;
    this.puffs.push(base);
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const ox = sx * h;
      const oy = sy * h * aspect;
      const u = (sx * flip + 1) / 2;
      const v = (sy + 1) / 2;
      this.pos.push(c.x, c.y, c.z);
      this.nor.push(n.x, n.y, n.z);
      this.uv.push(tile[0] + (tile[2] - tile[0]) * u, tile[1] + (tile[3] - tile[1]) * v);
      this.off.push(ox, oy);
      this.card.push(T.x, T.y, T.z);
      this.shade.push(shade);
      this.kind.push(0);
      this.hang.push(hang);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /**
   * 远处用的简化版：叶簇隔几团留一团（cards 是留多少团），留下的放大，补足少掉的面积；细过 minR 米的枝不画，其余改成三棱的。
   * 朝向、深浅都是原来那几团的；位置往树冠里收一点 —— 叶簇大了，不收的话树冠会胖出一圈，圆鼓鼓的
   */
  thin(cards, minR) {
    const m = new TreeMesh();
    for (const [a, b, r0, r1] of this.sticks) if (Math.max(r0, r1) >= minR) m.stick(a, b, r0, r1, 3);
    // 柳丝是一条条竖着的，并得太狠就成了一团：多留些条数，每条少放宽一点
    if (this.hang.includes(1)) cards *= 1.75;
    const f = Math.min(1, cards / this.puffs.length);
    const grow = 0.96 / Math.sqrt(f);
    this.puffs.forEach((v0, i) => {
      if (Math.floor((i + 1) * f + 1e-6) === Math.floor(i * f + 1e-6)) return;
      const base = m.pos.length / 3;
      const hang = this.hang[v0];
      for (let v = v0; v < v0 + 4; v++) {
        for (const [k, n] of [['pos', 3], ['nor', 3], ['uv', 2], ['card', 3], ['shade', 1], ['kind', 1], ['hang', 1]]) for (let j = 0; j < n; j++) m[k].push(this[k][v * n + j]);
        if (f < 1 && !hang) {
          const at = m.pos.length - 3;
          const [w, h] = [Math.abs(this.off[v * 2]), Math.abs(this.off[v * 2 + 1])];
          m.pos[at] -= this.nor[v * 3] * w * (grow - 1) * 0.75;
          m.pos[at + 1] -= this.nor[v * 3 + 1] * h * (grow - 1) * 0.75;
          m.pos[at + 2] -= this.nor[v * 3 + 2] * w * (grow - 1) * 0.75;
        }
        // 柳丝只放宽，不拉长
        m.off.push(this.off[v * 2] * (f === 1 ? 1 : hang ? Math.min(2.6, 0.9 / f) : grow), this.off[v * 2 + 1] * (f === 1 || hang ? 1 : grow));
      }
      m.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    return m.build();
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aOff', new THREE.Float32BufferAttribute(this.off, 2));
    g.setAttribute('aCard', new THREE.Float32BufferAttribute(this.card, 3));
    g.setAttribute('aShade', new THREE.Float32BufferAttribute(this.shade, 1));
    g.setAttribute('aKind', new THREE.Float32BufferAttribute(this.kind, 1));
    g.setAttribute('aHang', new THREE.Float32BufferAttribute(this.hang, 1));
    g.setIndex(this.idx);
    return g;
  }
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const randDir = (rng, upBias = 0) => {
  const v = V(rng.gauss(), rng.gauss() + upBias, rng.gauss());
  return v.lengthSq() < 1e-6 ? V(0, 1, 0) : v.normalize();
};

/**
 * 槐树（阔叶）：约 10 米高。主干一路向上，大枝在三到五米之间错落地分出来，先上扬再平展；
 * 每根大枝和它的侧枝梢头各托着一团叶，树冠因此是几个圆团攒成的，轮廓有凹有凸，枝干在叶隙里看得见。
 * far = 远处用的简化版。
 */
function broadleaf(seed, far = false, elm = false) {
  const rng = new RNG(seed);
  const m = new TreeMesh();
  const seg = far ? 5 : 7;
  // 主干：微微弯着向上，越来越细
  const lean = V(rng.range(-0.5, 0.5), 0, rng.range(-0.5, 0.5));
  const ys = [0.3, 1.9, 3.3, 4.6, 5.9, 7.2];
  const rs = [0.27, 0.22, 0.19, 0.14, 0.085, 0.04];
  const trunk = ys.map((y, i) => V(lean.x * (y / 7.2) ** 1.4 + (i ? rng.range(-0.12, 0.12) : 0), y, lean.z * (y / 7.2) ** 1.4 + (i ? rng.range(-0.12, 0.12) : 0)));
  m.stick(V(trunk[0].x, -0.35, trunk[0].z), trunk[0], 0.44, rs[0], seg); // 根部外张
  for (let i = 0; i < trunk.length - 1; i++) m.stick(trunk[i], trunk[i + 1], rs[i], rs[i + 1], i < 2 ? seg : 5);
  const trunkAt = (y) => {
    for (let i = 0; i < trunk.length - 1; i++) {
      if (y <= trunk[i + 1].y) return trunk[i].clone().lerp(trunk[i + 1], (y - trunk[i].y) / (trunk[i + 1].y - trunk[i].y));
    }
    return trunk[trunk.length - 1].clone();
  };
  const crown = V(lean.x * 0.8, 6.3, lean.z * 0.8);
  const lobes = [trunk[trunk.length - 1].clone().add(V(0, 0.5, 0))];
  const nb = far ? 4 : 6;
  for (let i = 0; i < nb; i++) {
    const t = i / (nb - 1);
    const from = trunkAt(2.9 + 2.5 * t + rng.range(-0.15, 0.15));
    const a = i * 2.4 + rng.range(-0.35, 0.35); // 黄金角：上下相邻的大枝不朝同一边
    const len = (3.5 - 1.3 * t) * rng.range(0.88, 1.12); // 下面的长而平，上面的短而陡
    const rise = 1.0 + 1.3 * t;
    const dir = V(Math.cos(a), 0, Math.sin(a));
    const p1 = from.clone().addScaledVector(dir, len * 0.3).add(V(0, rise * 0.55, 0));
    const p2 = from.clone().addScaledVector(dir, len * 0.68).add(V(rng.range(-0.2, 0.2), rise * 0.9, rng.range(-0.2, 0.2)));
    const p3 = from.clone().addScaledVector(dir, len).add(V(0, rise, 0));
    const r0 = 0.12 - 0.035 * t;
    m.stick(from, p1, r0, r0 * 0.72, 5);
    m.stick(p1, p2, r0 * 0.72, r0 * 0.48, 4);
    m.stick(p2, p3, r0 * 0.48, 0.03, 4);
    lobes.push(p3);
    if (!far) {
      const a2 = a + rng.range(0.7, 1.2) * (i % 2 ? 1 : -1);
      const e2 = p1.clone().add(V(Math.cos(a2) * 1.5, rng.range(0.7, 1.4), Math.sin(a2) * 1.5));
      m.stick(p1, e2, r0 * 0.5, 0.025, 4);
      lobes.push(e2);
    }
  }
  // 再补几团填空的（没有画枝，藏在叶子后面）
  for (let i = 0; i < (far ? 2 : 3); i++) {
    const d = randDir(rng, 0.6);
    lobes.push(crown.clone().add(V(d.x * 2.2, d.y * 1.8 + 0.6, d.z * 2.2)));
  }
  const per = (far ? 4 : 6) + (elm ? 1 : 0);
  const leafTile = elm ? TILE.elm : TILE.leaf;
  for (const lobe of lobes) {
    for (let j = 0; j < per; j++) {
      const c = lobe.clone().add(V(rng.gauss() * 0.72, rng.gauss() * 0.5 + 0.15, rng.gauss() * 0.72));
      const out = c.clone().sub(crown);
      const depth = Math.min(1, out.length() / 3.6);
      const hf = Math.min(1, Math.max(0, (c.y - 3.6) / 5.2));
      const n = V(out.x / 3.8, out.y / 3.0 + 0.3, out.z / 3.8).normalize();
      m.puff(c, (elm ? rng.range(1.55, 2.05) : rng.range(1.75, 2.35)) * (far ? 1.3 : 1), leafTile, n, (0.4 + 0.6 * depth) * (0.72 + 0.28 * hf), rng);
    }
  }
  return m;
}

/**
 * 油松：主干向一侧弯，下半截光秃；大枝一轮一轮平展，先微微下垂、梢头再翘起，
 * 枝的后大半段托着一层层扁平的针叶团，树顶平阔如伞。
 */
function pine(seed, far = false) {
  const rng = new RNG(seed);
  const m = new TreeMesh();
  const bend = V(rng.range(-0.9, 0.9), 0, rng.range(-0.9, 0.9));
  const pts = [V(0, -0.35, 0), V(0, 0.3, 0), V(bend.x * 0.2, 2.6, bend.z * 0.2), V(bend.x * 0.65, 5.2, bend.z * 0.65), V(bend.x * 1.1, 7.6, bend.z * 1.1), V(bend.x * 1.25, 9.0, bend.z * 1.25)];
  const rad = [0.46, 0.3, 0.26, 0.21, 0.14, 0.07];
  for (let i = 0; i < pts.length - 1; i++) m.stick(pts[i], pts[i + 1], rad[i], rad[i + 1], far ? 5 : 6);
  const trunkAt = (y) => {
    for (let i = 1; i < pts.length - 1; i++) {
      if (y <= pts[i + 1].y) return pts[i].clone().lerp(pts[i + 1], (y - pts[i].y) / (pts[i + 1].y - pts[i].y));
    }
    return pts[pts.length - 1].clone();
  };
  const crown = V(bend.x, 7.2, bend.z);
  const tiers = far ? 3 : 5;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const y = 4.3 + 4.3 * t;
    const from = trunkAt(y);
    const top = i === tiers - 1;
    const nbr = top ? 4 : 3;
    for (let k = 0; k < nbr; k++) {
      const a = i * 2.1 + (k / nbr) * Math.PI * 2 + rng.range(-0.5, 0.5);
      const len = (3.1 - 1.5 * t) * rng.range(0.75, 1.15) + (top ? 0.6 : 0);
      const dir = V(Math.cos(a), 0, Math.sin(a));
      const mid = from.clone().addScaledVector(dir, len * 0.55).add(V(rng.range(-0.15, 0.15), -0.14 * (1 - t) + rng.range(-0.08, 0.08), rng.range(-0.15, 0.15)));
      const end = from.clone().addScaledVector(dir, len).add(V(0, 0.25 + 0.4 * t + rng.range(0, 0.25), 0));
      const r0 = 0.085 - 0.04 * t;
      m.stick(from, mid, r0, r0 * 0.6, 4);
      m.stick(mid, end, r0 * 0.6, 0.02, 3);
      const np = far ? 4 : 6;
      for (let j = 0; j < np; j++) {
        const u0 = rng.range(0.3, 1.12);
        const u = j === 0 ? 1 : u0; // 梢头总有一团针叶，不露一根光杆
        const at = u < 0.55 ? from.clone().lerp(mid, u / 0.55) : mid.clone().lerp(end, (u - 0.55) / 0.45);
        const c = at.add(V(rng.gauss() * 0.5, rng.range(0.1, 0.36), rng.gauss() * 0.5));
        const n = V((c.x - crown.x) * 0.45, 1, (c.z - crown.z) * 0.45).normalize();
        m.puff(c, rng.range(1.6, 2.15) * (far ? 1.35 : 1), TILE.needle, n, 0.58 + 0.42 * t + rng.range(-0.06, 0.06), rng, 0.62, 0.3);
      }
    }
  }
  const tip = pts[pts.length - 1];
  for (let j = 0; j < (far ? 3 : 5); j++) {
    m.puff(tip.clone().add(V(rng.gauss() * 0.6, rng.range(0, 0.4), rng.gauss() * 0.6)), rng.range(1.6, 2.0), TILE.needle, V(rng.gauss() * 0.3, 1, rng.gauss() * 0.3).normalize(), 1, rng, 0.62, 0.3);
  }
  return m;
}

/** 侧柏：纺锤形的树冠，密得看不穿，底下露出两成树干；岁数大的顶上宽一些、乱一些。芯子里是暗的 */
function cypress(seed, far = false) {
  const rng = new RNG(seed);
  const m = new TreeMesh();
  const k = far ? 5 : 6;
  m.stick(V(0, -0.3, 0), V(0, 0.3, 0), 0.32, 0.21, k);
  m.stick(V(0, 0.3, 0), V(0, 2.8, 0), 0.21, 0.15, k);
  m.stick(V(0, 2.8, 0), V(0, 6.6, 0), 0.15, 0.05, far ? 3 : 4);
  const old = rng.range(0, 1); // 0 尖、1 老而宽
  const wide = rng.range(1.15, 1.4);
  const shape = (t) => Math.sin(Math.PI * (0.17 + (0.83 - 0.09 * old) * Math.pow(t, 0.72 + 0.36 * old)));
  const H = (t) => 2.15 + 6.3 * t;
  // 芯子：几团暗的叠在中轴上，从哪儿看都不透
  for (let i = 0; i < (far ? 3 : 6); i++) {
    const t = (i + 0.35) / (far ? 3 : 6);
    m.puff(V(0, H(t), 0), (0.7 + 1.35 * shape(t)) * (far ? 1.2 : 1), TILE.cypress, V(rng.gauss() * 0.4, 1, rng.gauss() * 0.4).normalize(), 0.34, rng, 1.35, 0.2);
  }
  const rings = far ? 5 : 10;
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const s = shape(t);
    const n = far ? 3 : Math.round(2.6 + 4.4 * s);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + i * 1.3 + rng.range(-0.3, 0.3);
      const r = wide * s * rng.range(0.52, 0.74);
      const c = V(Math.cos(a) * r, H(t) + rng.range(-0.28, 0.28), Math.sin(a) * r);
      m.puff(c, (0.66 + 0.72 * s) * rng.range(0.88, 1.16) * (far ? 1.4 : 1), TILE.cypress, V(Math.cos(a), (i + j) % 2 ? 0.3 : 0.8, Math.sin(a)).normalize(), 0.56 + 0.36 * t + rng.range(-0.06, 0.08), rng, 1.25 + 0.6 * t * t, 0.3);
    }
  }
  return m;
}

const elm = (seed, far = false) => broadleaf(seed + 500, far, true);

/**
 * 垂柳：主干粗短、微斜，两三米处分成几根大枝，向上向外拱出去，梢头往下弯；
 * 枝的外半段挂满一条条垂下来的柳丝（竖长的面片，只许小角度转），越靠外垂得越低。
 */
function willow(seed, far = false) {
  const rng = new RNG(seed);
  const m = new TreeMesh();
  const seg = far ? 5 : 7;
  const lean = V(rng.range(-1.3, 1.3), 0, rng.range(-1.3, 1.3)); // 柳树多半是斜的
  const t0 = V(0, 0.9, 0);
  const t1 = V(lean.x * 0.35, 2.0, lean.z * 0.35);
  const t2 = V(lean.x, 3.2 + rng.range(-0.3, 0.3), lean.z);
  m.stick(V(-lean.x * 0.12, -0.35, -lean.z * 0.12), t1, 0.56, 0.27, seg); // 根到分杈下一段到底：中间不接头，树干上不出环
  m.stick(t1, t2, 0.27, 0.23, seg);
  const crown = V(lean.x, 6.4, lean.z);
  const nb = far ? 5 : 7;
  const strand = (at, u, k = 1) => {
    const w = rng.range(0.8, 1.2) * (far ? 1.5 : 1);
    const asp = rng.range(1.3, 4.2) * (0.7 + 0.3 * u) * k; // 长短错开：下缘才不齐
    const c = V(at.x, at.y + 0.3 - (w * asp) / 2, at.z); // 面片的顶边挂在枝上
    const out = V(c.x - crown.x, 0, c.z - crown.z);
    const depth = Math.min(1, out.length() / 3.6);
    m.puff(c, w, TILE.willow, V(out.x, 1.6, out.z).normalize(), (0.5 + 0.5 * depth) * (0.8 + 0.2 * Math.min(1, at.y / 8.5)), rng, asp, 0.1, 1);
  };
  for (let i = 0; i < nb; i++) {
    const a = i * 2.4 + rng.range(-0.3, 0.3);
    const reach = rng.range(2.6, 4.1) * (i === 0 ? 0.35 : 1); // 头一根近乎直上，撑起树顶
    const top = rng.range(7.6, 9.4) - (i === 0 ? 0 : reach * 0.25);
    const dir = V(Math.cos(a), 0, Math.sin(a));
    // 一条先上扬、到顶再弯下来的曲线（三次贝塞尔），分成小段画，不出折角
    const c1 = t2.clone().addScaledVector(dir, reach * 0.12).add(V(0, (top - t2.y) * 0.75, 0));
    const c2 = t2.clone().addScaledVector(dir, reach * 0.75).add(V(rng.range(-0.3, 0.3), top - t2.y + 0.9, rng.range(-0.3, 0.3)));
    const e = t2.clone().addScaledVector(dir, reach * 1.12).add(V(0, top - t2.y - 1.3, 0));
    const bez = (t) => {
      const k = 1 - t;
      return t2.clone().multiplyScalar(k * k * k).addScaledVector(c1, 3 * k * k * t).addScaledVector(c2, 3 * k * t * t).addScaledVector(e, t * t * t);
    };
    const r0 = 0.17 - 0.012 * i;
    const ns = far ? 4 : 8;
    let prev = t2;
    for (let k = 1; k <= ns; k++) {
      const p = bez(k / ns);
      const ra = r0 * (1 - (k - 1) / ns) ** 1.3 + 0.022;
      const rb = r0 * (1 - k / ns) ** 1.3 + 0.022;
      m.stick(prev, p, ra, rb, k < 3 ? 5 : 4);
      prev = p;
    }
    const nst = far ? 6 : 10;
    for (let j = 0; j < nst; j++) {
      const u = rng.range(0.3, 1.0);
      strand(bez(u).add(V(rng.gauss() * 0.6, rng.range(-0.1, 0.25), rng.gauss() * 0.6)), u);
    }
  }
  // 树顶补一圈短的，盖住枝架
  for (let j = 0; j < (far ? 6 : 14); j++) {
    const a = rng.range(0, Math.PI * 2);
    const r = Math.sqrt(rng.next()) * 2.6;
    strand(V(crown.x + Math.cos(a) * r, rng.range(7.3, 8.4) - r * 0.3, crown.z + Math.sin(a) * r), 0.3, 1.25);
  }
  return m;
}

/**
 * 山桃：矮树。主干很短，一米上下就分成三四根斜出的枝，再分小枝，树冠是敞开的杯形，枝条从花间露出来。
 * 照十个单位高来搭（和别的树一样），栽的时候按三到五米缩小。
 */
function peach(seed, far = false) {
  const rng = new RNG(seed);
  const m = new TreeMesh();
  const fork = V(rng.range(-0.3, 0.3), 2.3 + rng.range(-0.3, 0.3), rng.range(-0.3, 0.3));
  m.stick(V(0, -0.5, 0), V(fork.x * 0.4, 1.1, fork.z * 0.4), 0.42, 0.27, far ? 5 : 6);
  m.stick(V(fork.x * 0.4, 1.1, fork.z * 0.4), fork, 0.27, 0.24, far ? 5 : 6);
  const crown = V(fork.x, 6.6, fork.z);
  const limb = (pts, r0, r1, n, sides) => {
    const c = new THREE.CatmullRomCurve3(pts).getPoints(n);
    const wob = [rng.range(0, 6.28), rng.range(0, 6.28)];
    c.forEach((p, k) => { // 越往梢上越扭：山桃的枝没有笔直的
      const w = 0.13 * Math.min(1, (k / n) * 1.6) * (k === n ? 0 : 1);
      p.x += Math.sin(k * 1.35 + wob[0]) * w;
      p.z += Math.cos(k * 1.1 + wob[1]) * w;
    });
    const r = (k) => r1 + (r0 - r1) * (1 - k / n) ** 1.35; // 上半截收得快
    for (let k = 0; k < n; k++) m.stick(c[k], c[k + 1], r(k), r(k + 1), sides);
    // 花贴着枝开：上半截隔一段一小簇，光杆不露在外头
    for (let k = Math.ceil(n * 0.5); k < n; k++) {
      const out = V(c[k].x - crown.x, 0.3, c[k].z - crown.z).normalize();
      m.puff(c[k].clone().addScaledVector(out, 0.16).add(V(rng.gauss() * 0.1, rng.gauss() * 0.12, rng.gauss() * 0.1)), rng.range(0.95, 1.4), TILE.blossom, out, 0.9, rng);
    }
  };
  const nb = far ? 3 : 4;
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * Math.PI * 2 + rng.range(-0.4, 0.4);
    const dir = V(Math.cos(a), 0, Math.sin(a));
    const reach = rng.range(2.6, 3.8);
    const p1 = fork.clone().addScaledVector(dir, reach * 0.45).add(V(0, rng.range(1.9, 2.6), 0));
    const p2 = fork.clone().addScaledVector(dir, reach).add(V(rng.range(-0.3, 0.3), rng.range(4.6, 6.4), rng.range(-0.3, 0.3)));
    const q0 = fork.clone().lerp(p1, 0.5).add(V(dir.x * 0.25 + rng.range(-0.15, 0.15), -0.3, dir.z * 0.25 + rng.range(-0.15, 0.15)));
    const q1 = p1.clone().lerp(p2, 0.5).add(V(dir.x * 0.4 + rng.range(-0.25, 0.25), 0.3, dir.z * 0.4 + rng.range(-0.25, 0.25)));
    if (far) {
      m.stick(fork, q0, 0.18, 0.15, 5);
      m.stick(q0, p1, 0.15, 0.12, 5);
      m.stick(p1, q1, 0.12, 0.07, 4);
      m.stick(q1, p2, 0.07, 0.03, 4);
    } else {
      // 近处：顺着这几个点走一条弯的曲线，分成小段画，不出折角
      limb([fork.clone().add(V(0, -0.35, 0)), q0, p1, q1, p2], 0.19, 0.028, 11, 5);
    }
    const tips = [p2];
    for (let k = 0; k < (far ? 1 : 2); k++) {
      const a2 = a + (k ? -1 : 1) * rng.range(0.6, 1.1);
      const e = p1.clone().add(V(Math.cos(a2) * rng.range(1.6, 2.4), rng.range(1.6, 3.4), Math.sin(a2) * rng.range(1.6, 2.4)));
      if (far) m.stick(p1, e, 0.08, 0.025, 4);
      else {
        // 小枝先顺着大枝走一截，再岔出去往上翘
        const run = p2.clone().sub(p1).multiplyScalar(0.16);
        limb([p1.clone().addScaledVector(run, -0.35), p1.clone().add(run), p1.clone().lerp(e, 0.55).add(V(Math.cos(a2) * 0.22, -0.12, Math.sin(a2) * 0.22)), e], 0.085, 0.022, 7, 4);
      }
      tips.push(e);
    }
    for (const tip of tips) {
      for (let j = 0; j < (far ? 3 : 4); j++) {
        const back = rng.range(0, 0.45); // 花沿着枝往回开，不只在梢头
        const c = tip.clone().lerp(p1, back).add(V(rng.gauss() * 0.6, rng.gauss() * 0.5 + 0.2, rng.gauss() * 0.6));
        if (!j) c.copy(tip).add(V(0, 0.25, 0)); // 每根枝的梢头都要有一簇，不留光杆戳在花外面
        const out = c.clone().sub(crown);
        const n = V(out.x / 3.6, out.y / 3 + 0.4, out.z / 3.6).normalize();
        m.puff(c, rng.range(2.1, 2.8) * (far ? 1.25 : 1), TILE.blossom, n, 0.62 + 0.38 * Math.min(1, out.length() / 3.4), rng);
      }
    }
  }
  return m;
}

/**
 * 灌木：没有主干，五六根细枝从地面散出来，叶子一直长到离地一两拃。照十个单位高来搭，栽的时候缩到一两米。
 * 单数的种子是矮而宽的一丛，双数的高一些、散一些
 */
function shrub(seed, far = false) {
  const rng = new RNG(seed);
  const m = new TreeMesh();
  const low = seed % 2 === 1;
  const R = low ? 5.6 : 4.2;
  const top = low ? 7.4 : 9.4;
  const crown = V(0, top * 0.36, 0);
  const lobes = [];
  const n = far ? 7 : 11;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rng.range(-0.3, 0.3);
    const t = (i + 0.5) / n; // 0 = 正中最高的，1 = 外圈贴地的
    const r = R * Math.sqrt(t) * rng.range(0.8, 1.15);
    lobes.push(V(Math.cos(a) * r, Math.max(1.5, top * (0.86 - 0.62 * t) * rng.range(0.82, 1.12)), Math.sin(a) * r));
  }
  lobes.forEach((c, i) => {
    if (!far && i % 2 === 0) {
      const foot = V(c.x * 0.12, -0.4, c.z * 0.12);
      const mid = V(c.x * 0.45, c.y * 0.6, c.z * 0.45);
      m.stick(foot, mid, 0.2, 0.13, 3);
      m.stick(mid, c, 0.13, 0.05, 3);
    }
    const per = far ? 3 : 5;
    for (let j = 0; j < per; j++) {
      const p = c.clone().add(V(rng.gauss() * 0.95, rng.gauss() * 0.8, rng.gauss() * 0.95));
      p.y = Math.max(1.1, p.y);
      const out = p.clone().sub(crown);
      const depth = Math.min(1, out.length() / R);
      m.puff(p, rng.range(2.5, 3.5) * (far ? 1.35 : 1), rng.chance(0.75) ? TILE.leaf : TILE.elm, V(out.x / R, out.y / top + 0.35, out.z / R).normalize(), (0.42 + 0.58 * depth) * (0.62 + 0.38 * Math.min(1, p.y / (top * 0.7))), rng);
    }
  });
  return m;
}

// ---------- 材质 ----------
const TREE_VERT_PARS = /* glsl */ `
attribute vec2 aOff;   // 叶簇面片的角点偏移（米）；枝干为 0
attribute vec3 aCard;  // 面片在树上的"右"方向（长度为 2 表示贴图左右镜像）
attribute float aShade;
attribute float aKind;
attribute float aHang;
attribute vec3 aTint; // x: 明暗  y: 入秋后变黄的程度  z: 色相偏移
attribute vec2 aLife; // x: 今天存在  y: 盛世存在
uniform float uTime;
uniform float uGone;
uniform float uGrow;
uniform vec3 uSunDirW;
varying vec2 vLUv;
varying float vShade;
varying float vKind;
varying vec3 vTint;
varying vec3 vCT; // 面片的右、上、法线（视空间），片元里把贴图上每片叶子的朝向转出来
varying vec3 vCB;
varying vec4 vCN; // w: 贴图是否左右镜像
varying float vDist;
`;
const TREE_VERT_MAIN = /* glsl */ `
vLUv = uv;
vShade = mix( aShade, position.y / 9.0, aKind ); // 枝干用不着明暗，改记离地多高（油松的树皮上下两种颜色）
vKind = aKind;
vTint = aTint;
float tLife = max( max( aLife.x * ( 1.0 - uGone ), aLife.y * uGrow ), aLife.x * aLife.y );
transformed *= tLife;
#ifdef USE_INSTANCING
  vec3 tIp = instanceMatrix[3].xyz;
  float tScale = length( instanceMatrix[0].xyz );
#else
  vec3 tIp = vec3( 0.0 );
  float tScale = 1.0;
#endif
float tSway = sin( uTime * 1.1 + tIp.x * 0.31 + tIp.z * 0.27 ) * 0.6 + sin( uTime * 2.3 + tIp.x * 0.7 + position.y * 0.9 ) * 0.3;
float tHf = clamp( position.y / 10.0, 0.0, 1.2 );
transformed.x += tSway * 0.07 * tHf * tHf * ( 1.0 - aKind * 0.6 );
transformed.z += tSway * 0.045 * tHf * tHf * ( 1.0 - aKind * 0.6 );
`;
// 叶簇的面片长在树上、朝树冠外，但会向镜头偏过来一些 —— 正对着的不动，侧着的最多偏到正对。
// 所以绕着树走时，叶子的图案是跟着树转的（不再像贴在镜头上）；同时又不会出现侧看成一条线的纸片。
const TREE_VERT_BILLBOARD = /* glsl */ `
{
  float tFl = sin( uTime * 1.6 + position.x * 3.1 + position.y * 2.3 + tIp.x * 0.9 ) * 0.05;
  vec2 tO = aOff * ( tScale * tLife );
  tO = vec2( tO.x - tO.y * tFl, tO.y + tO.x * tFl );
  vec3 tV = normalize( - mvPosition.xyz );
  vec3 tNf = normalize( transformedNormal );
  vec3 tNb = normalize( tV + tNf * ( 0.62 * clamp( dot( tNf, tV ) * 3.0, -1.0, 1.0 ) ) );
  #ifdef USE_INSTANCING
    vec3 tT = mat3( modelViewMatrix ) * ( mat3( instanceMatrix ) * aCard );
  #else
    vec3 tT = mat3( modelViewMatrix ) * aCard;
  #endif
  tT -= tNb * dot( tT, tNb );
  tT = dot( tT, tT ) > 1e-8 ? normalize( tT ) : vec3( 1.0, 0.0, 0.0 );
  if ( aHang > 0.5 ) {
    // 垂挂的面片："右"取水平方向，"上"就是竖直的 —— 否则俯看、侧看时柳丝会歪成交叉的一把
    vec3 tA = cross( normalize( mat3( viewMatrix ) * vec3( 0.0, 1.0, 0.0 ) ), tNb );
    if ( dot( tA, tA ) > 1e-6 ) tT = normalize( tA ) * ( dot( tA, tT ) < 0.0 ? -1.0 : 1.0 );
  }
  vec3 tB = cross( tNb, tT );
  mvPosition.xyz += tT * tO.x + tB * tO.y;
  gl_Position = projectionMatrix * mvPosition;
  vDist = - mvPosition.z;
  vCT = tT;
  vCB = tB;
  vCN = vec4( tNb, dot( aCard, aCard ) > 2.25 ? -1.0 : 1.0 );
}
`;
// 查阴影时把叶簇朝太阳方向挪半米：面片正对着光，不挪的话会被自己和紧邻的叶簇挡成一片斑驳
const TREE_VERT_SHADOW = /* glsl */ `
#ifdef USE_SHADOWMAP
  worldPosition.xyz += uSunDirW * ( 0.55 * tScale * ( 1.0 - aKind ) );
#endif
`;
const TREE_FRAG_PARS = /* glsl */ `
uniform sampler2D uAtlas;
uniform float uSeason;
uniform float uThin;
uniform float uSoft;
uniform float uWax;
uniform float uHue;
uniform vec3 uSummer;
uniform vec3 uAutumn;
uniform vec3 uBark;
uniform vec3 uBarkLow;
uniform vec3 uSunDirV;
uniform vec3 uSunColorF;
uniform vec3 uAmbient;
varying vec2 vLUv;
varying float vShade;
varying float vKind;
varying vec3 vTint;
varying vec3 vCT;
varying vec3 vCB;
varying vec4 vCN;
varying float vDist;
vec3 tLeaf;
float tLeafK;
vec4 tTex;
`;
const TREE_FRAG_COLOR = /* glsl */ `
// 远看时一簇叶子在屏幕上只有十几个像素，贴图会自动换成缩得很小的那几级 —— 叶隙和每片叶子的明暗都被平均掉，
// 整簇变成一块色斑。往清楚的那一级偏一级多（开着多重采样，不会闪得厉害），叶子的碎劲儿就留住了
tTex = texture2D( uAtlas, vLUv, -1.35 * smoothstep( 18.0, 80.0, vDist ) );
tLeafK = 1.0 - vKind;
{
  // 深秋落了一部分叶：先掉的是簇里靠后、颜色深的那些，枝条因此露出来
  float tFall = uThin * vTint.y * ( 1.0 - uSeason );
  if ( tLeafK > 0.5 && tTex.r < tFall ) discard;
  // 远处提高保留比例：缩小的贴图里细碎的叶隙会把整团叶子"吃掉"
  float tThr = mix( 0.5, 0.3, smoothstep( 25.0, 140.0, vDist ) );
  float tCov = clamp( ( tTex.a - tThr ) / max( fwidth( tTex.a ), 0.0001 ) + 0.5, 0.0, 1.0 );
  // 针叶细到一个像素里有好几根：边缘不能收成一刀切的硬边（那样像阔叶），按盖住的多少留成毛茸茸的
  tCov = mix( tCov, smoothstep( 0.06, 0.72, tTex.a ), uSoft );
  if ( tLeafK > 0.5 && tCov <= 0.0 ) discard;
  diffuseColor.a = mix( 1.0, tCov, tLeafK );
}
float tBloom = step( 2.0, vTint.z ); // 色相偏移给到 3：一树桃花（只有盛时）
float tHue = vTint.z * ( 1.0 - tBloom ) * uHue;
vec3 tBase = mix( mix( uSummer, uAutumn, vTint.y ), uSummer, uSeason ) * vTint.x;
tBase.r *= 1.0 + tHue * 0.42;
tBase.g *= 1.0 + tHue * 0.1;
tBase.b *= 1.0 - tHue * 0.3;
tBase = mix( tBase, vec3( 0.80, 0.42, 0.50 ) * vTint.x, tBloom * 0.82 );
// 亮的叶片偏黄绿，暗的偏青
tLeaf = tBase * ( 0.22 + 1.2 * tTex.r ) * mix( vec3( 0.86, 0.96, 1.12 ), vec3( 1.2, 1.08, 0.7 ), tTex.r );
vec3 tBark = mix( uBarkLow, uBark, smoothstep( 0.3, 0.66, vShade ) ) * ( 0.4 + 1.0 * tTex.r );
diffuseColor.rgb = mix( tLeaf * vShade, tBark, vKind );
`;
// 法线：树冠向外的方向（给出体积感）掺上贴图里每片叶子自己的朝向（给出碎闪的质感）
const TREE_FRAG_NORMAL = /* glsl */ `
normal = normalize( vNormal );
{
  vec2 tN = ( tTex.gb * 2.0 - 1.0 ) * 1.16;
  tN.x *= vCN.w;
  vec3 tLn = normalize( vCT ) * tN.x + normalize( vCB ) * tN.y + normalize( vCN.xyz ) * sqrt( max( 0.05, 1.0 - dot( tN, tN ) ) );
  normal = normalize( mix( normal + tLn * ( 0.85 * tLeafK ), normal, vKind ) );
}
`;
const TREE_FRAG_EMISSIVE = /* glsl */ `
{
  vec3 tV = normalize( vViewPosition );
  float tNL = dot( normal, uSunDirV );
  vec3 tSun = uSunColorF * RECIPROCAL_PI;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
    tSun *= ymyCloudShade(); // 云影底下的树一起暗下来
  #endif
  // 透光：背着太阳的叶片被照透，偏黄绿；迎着太阳看时最明显
  float tThru = clamp( - tNL, 0.0, 1.0 ) * ( 0.4 + 0.6 * pow( max( dot( tV, - uSunDirV ), 0.0 ), 2.0 ) );
  totalEmissiveRadiance += tLeaf * vec3( 1.25, 1.1, 0.5 ) * tSun * tThru * 0.5 * tLeafK * vShade;
  // 明暗交界放软：叶丛不是一个硬球
  totalEmissiveRadiance += diffuseColor.rgb * tSun * ( clamp( tNL * 0.6 + 0.4, 0.0, 1.0 ) - max( tNL, 0.0 ) ) * 0.55 * tLeafK;
  // 向阳的叶面有一点蜡质的反光
  float tSp = pow( max( dot( normal, normalize( uSunDirV + tV ) ), 0.0 ), 22.0 ) * max( tNL, 0.0 );
  totalEmissiveRadiance += tSun * tSp * uWax * tLeafK * vShade;
  // 天光：朝上的多、朝下的少
  float tUp = dot( normal, viewMatrix[1].xyz ) * 0.5 + 0.5;
  totalEmissiveRadiance += diffuseColor.rgb * uAmbient * ( 0.5 + 0.6 * tUp );
}
`;

function foliageMaterial(uniforms, { summer, autumn, bark, barkLow = bark, thin = 0, hue = 1, soft = 0, wax = 0.1 }) {
  const u = { ...uniforms, uHue: { value: hue }, uSummer: { value: new THREE.Color(...summer) }, uAutumn: { value: new THREE.Color(...autumn) }, uBark: { value: new THREE.Color(...bark) }, uBarkLow: { value: new THREE.Color(...barkLow) }, uThin: { value: thin }, uSoft: { value: soft }, uWax: { value: wax } };
  // 树叶用兰伯特光照 + 手动加天光、透光：比整套 PBR 省得多，核显上差别明显
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.alphaToCoverage = true; // 开着多重采样时叶缘是柔的，不是锯齿
  mat.shadowSide = THREE.DoubleSide;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.uniforms.uAmbient = shared.uAmbient;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${TREE_VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${TREE_VERT_MAIN}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${TREE_VERT_BILLBOARD}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n${TREE_VERT_SHADOW}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${TREE_FRAG_PARS}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${TREE_FRAG_COLOR}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${TREE_FRAG_NORMAL}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${TREE_FRAG_EMISSIVE}`);
  };
  mat.customProgramCacheKey = () => 'ymy-foliage-7';
  return mat;
}

function foliageDepthMaterial(uniforms) {
  const mat = new THREE.MeshDepthMaterial();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAtlas = uniforms.uAtlas;
    shader.uniforms.uGone = uniforms.uGone;
    shader.uniforms.uGrow = uniforms.uGrow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aOff;\nattribute vec3 aCard;\nattribute float aKind;\nattribute float aHang;\nattribute vec2 aLife;\nuniform float uGone;\nuniform float uGrow;\nvarying vec2 vLUv;\nvarying float vKind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLUv = uv;\nvKind = aKind;\nfloat tLife = max( max( aLife.x * ( 1.0 - uGone ), aLife.y * uGrow ), aLife.x * aLife.y );\ntransformed *= tLife;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        #ifdef USE_INSTANCING
          float tScale = length( instanceMatrix[0].xyz );
          vec2 tT = ( mat3( modelViewMatrix ) * ( mat3( instanceMatrix ) * aCard ) ).xy;
        #else
          float tScale = 1.0;
          vec2 tT = ( mat3( modelViewMatrix ) * aCard ).xy;
        #endif
        tT = dot( tT, tT ) > 1e-8 ? normalize( tT ) : vec2( 1.0, 0.0 );
        if ( aHang > 0.5 ) {
          vec2 tU = ( mat3( viewMatrix ) * vec3( 0.0, 1.0, 0.0 ) ).xy;
          if ( dot( tU, tU ) > 1e-6 ) { tU = normalize( tU ); tT = vec2( tU.y, - tU.x ) * ( dot( vec2( tU.y, - tU.x ), tT ) < 0.0 ? -1.0 : 1.0 ); }
        }
        vec2 tO = aOff * ( tScale * tLife );
        mvPosition.xy += tT * tO.x + vec2( - tT.y, tT.x ) * tO.y;
        gl_Position = projectionMatrix * mvPosition;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uAtlas;\nvarying vec2 vLUv;\nvarying float vKind;')
      .replace('void main() {', 'void main() {\n  if ( vKind < 0.5 && texture2D( uAtlas, vLUv ).a < 0.42 ) discard;');
  };
  mat.customProgramCacheKey = () => 'ymy-foliage-depth-4';
  return mat;
}

// ---------- 枯草丛 ----------
function makeGrassTexture() {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const rng = new RNG(515);
  for (let i = 0; i < 46; i++) {
    const x0 = S / 2 + rng.gauss() * 16;
    const lean = rng.gauss() * 26;
    const hgt = rng.range(60, 122);
    const l = Math.round(rng.range(0.45, 1) * 255);
    g.strokeStyle = `rgb(${l},${l},${l})`;
    g.lineWidth = rng.range(1.6, 3.2);
    g.beginPath();
    g.moveTo(x0, S);
    g.quadraticCurveTo(x0 + lean * 0.3, S - hgt * 0.6, x0 + lean, S - hgt);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function grassGeometry() {
  const pos = [];
  const uv = [];
  const nor = [];
  for (let k = 0; k < 2; k++) {
    const a = (k / 2) * Math.PI + 0.4;
    const dx = Math.cos(a) * 0.5;
    const dz = Math.sin(a) * 0.5;
    const quad = [[-dx, 0, -dz, 0, 0], [dx, 0, dz, 1, 0], [dx, 0.62, dz, 1, 1], [-dx, 0.62, -dz, 0, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(quad[i][0], quad[i][1], quad[i][2]);
      uv.push(quad[i][3], quad[i][4]);
      nor.push(0, 1, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

function grassMaterial(tex, uniforms) {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassTex = { value: tex };
    shader.uniforms.uAmbient = shared.uAmbient;
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uGroundP = uniforms.uGroundP;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uGroundP;\nvarying vec2 vLUv;\nvarying vec3 vGCol;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLUv = uv;
        vGCol = instanceColor;
        vec3 gIp = instanceMatrix[3].xyz;
        // 与地面同一道"潮水"：复原漫过之处，荒草退去
        float gW = clamp( ( uGroundP * 330.0 - length( gIp.xz - vec2( 0.0, 14.0 ) ) ) / 46.0, 0.0, 1.0 );
        transformed *= 1.0 - gW * gW * ( 3.0 - 2.0 * gW );
        float gS = sin( uTime * 1.7 + gIp.x * 0.9 + gIp.z * 0.7 ) + 0.5 * sin( uTime * 3.1 + gIp.x * 2.1 );
        transformed.x += gS * 0.05 * uv.y * uv.y;
        transformed.z += gS * 0.03 * uv.y * uv.y;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uGrassTex;\nuniform vec3 uAmbient;\nvarying vec2 vLUv;\nvarying vec3 vGCol;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec4 gTex = texture2D( uGrassTex, vLUv );
        if ( gTex.a < 0.3 ) discard;
        diffuseColor.rgb = vGCol * ( 0.45 + 0.75 * gTex.r ) * ( 0.55 + 0.6 * vLUv.y );
        totalEmissiveRadiance += diffuseColor.rgb * uAmbient * 0.9;`,
      )
      .replace('#include <color_fragment>', '')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );');
  };
  mat.customProgramCacheKey = () => 'ymy-grass';
  return mat;
}

// ---------- 近处的草叶 ----------
// 地面的草是"画"出来的，远看够了，走到跟前就是一张平面。所以在镜头周围十几米见方的范围里长出一根根真实的草叶：
// 草丛的位置是固定在地上的，只是哪些被画出来随镜头移动（位置对一块方砖取模），走到哪里脚下都有草，数量却不变。
// 草叶的高矮、颜色跟着地面走：遗址上是稀疏枯黄的荒草，盛世的草坪是又短又密的绿草，铺地和池子里不长。
const BLADE_TILE = 11;
const BLADE_TILE_FAR = 32;

function createBlades(scene, groundUniforms) {
  // 两圈：脚边十一米见方是密的；外面三十二米见方稀稀拉拉，只有遗址上的荒草用（草坪短，远了看不出一根根）
  const N1 = 18000;
  const N = N1 + 15000;
  const rng = new RNG(8128);
  // 一丛三根：每根是一条两节、上尖下宽、向外弯的小带子
  const pos = [];
  const idx = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const lean = 0.2 + 0.22 * k;
    const hgt = 1 - 0.22 * k;
    const base = pos.length / 3;
    const P = (side, t) => {
      const w = 0.03 * (1 - t * 0.75) * side;
      const out = 0.05 + lean * t * t;
      pos.push(ca * out - sa * w, t * hgt, sa * out + ca * w);
    };
    P(-1, 0);
    P(1, 0);
    P(-1, 0.55);
    P(1, 0.55);
    pos.push(ca * (0.05 + lean), hgt, sa * (0.05 + lean));
    idx.push(base, base + 1, base + 3, base, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  const seed = new Float32Array(N * 4);
  const tile = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    tile[i] = i < N1 ? BLADE_TILE : BLADE_TILE_FAR;
    seed.set([rng.next() * tile[i], rng.next() * tile[i], rng.next(), rng.next()], i * 4);
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setIndex(idx);
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
  geo.setAttribute('aTile', new THREE.InstancedBufferAttribute(tile, 1));
  geo.instanceCount = N;
  const T = L.terrace;
  const uniforms = {
    uGMask: groundUniforms.uGMask,
    uGRect: groundUniforms.uGRect,
    uGroundP: groundUniforms.uGroundP,
    uTime: shared.uTime,
    uCamB: { value: new THREE.Vector3() },
    uTer: { value: new THREE.Vector4(T.x0, T.z0, T.x1, T.z1) },
    uTerM: { value: 10 }, // 高台四周不长草的范围：遗址上是坍塌的土坡（不是平地），复原后只是台脚
  };
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.uniforms.uAmbient = shared.uAmbient;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aSeed; // xy: 在方砖里的位置  z、w: 随机数
        attribute float aTile; // 方砖的边长（里圈、外圈）
        uniform sampler2D uGMask;
        uniform vec4 uGRect;
        uniform float uGroundP;
        uniform float uTime;
        uniform vec3 uCamB;
        uniform vec4 uTer;
        uniform float uTerM;
        varying vec3 vBCol;
        float bHash( vec2 p ) { // 和地面的 gHash 是同一个
          vec3 q = fract( p.xyx * vec3( 0.1031, 0.1030, 0.0973 ) );
          q += dot( q, q.yzx + 33.33 );
          return fract( ( q.x + q.y ) * q.z );
        }
        float bVal( vec2 p ) {
          vec2 i = floor( p );
          vec2 f = p - i;
          f = f * f * ( 3.0 - 2.0 * f );
          return mix( mix( bHash( i ), bHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( bHash( i + vec2( 0.0, 1.0 ) ), bHash( i + 1.0 ), f.x ), f.y );
        }`,
      )
      .replace(
        '#include <begin_vertex>',
        `
        float bT = aTile;
        float bFar = step( 20.0, bT );
        vec2 bC = uCamB.xz + mod( aSeed.xy - uCamB.xz + bT * 0.5, bT ) - bT * 0.5;
        float bD = length( bC - uCamB.xz );
        vec2 bUv = ( bC - uGRect.xy ) * uGRect.zw;
        vec4 bM = vec4( 0.0 );
        if ( bUv.x > 0.0 && bUv.x < 1.0 && bUv.y > 0.0 && bUv.y < 1.0 ) bM = textureLod( uGMask, bUv, 0.0 );
        // 与地面同一道"潮水"：复原漫过之处，荒草换成草坪
        float bL = clamp( ( uGroundP * 330.0 - length( bC - vec2( clamp( bC.x, ${L.yql.x.toFixed(1)}, 0.0 ), ${(L.hyt.z - 4).toFixed(1)} ) ) ) / 46.0, 0.0, 1.0 );
        bL = bL * bL * ( 3.0 - 2.0 * bL );
        float bTall = mix( 0.14, 0.4, aSeed.z ) * step( aSeed.w, 0.42 ); // 荒草：稀，高矮不齐
        // 荒草一片一片地长，片和片之间是踩秃的土；片的边上矮一些
        float bRuin = bTall * ( 1.0 - 0.92 * bM.b ) * smoothstep( 0.38, 0.6, bVal( bC * 0.45 + 7.0 ) * 0.6 + bVal( bC * 1.6 ) * 0.4 );
        float bLawn = smoothstep( 0.6, 0.85, bM.g );
        float bYard = smoothstep( 0.2, 0.42, bM.g ) * ( 1.0 - bLawn );
        // 素土的院子里只有零星几丛：格子里抽中了的，整格的草叶都聚到那一丛上（位置、大小和地面上画的草影一致，见 ground.js 的 YMY_TUFT）
        float bTuft = 0.0;
        float bEdge = 0.0; // 0 = 一撮的当中，往边上越来越大
        if ( bYard * bL > 0.5 ) {
          const float bF = ${TUFT.toFixed(2)};
          vec2 bI = floor( bC * bF );
          bTuft = step( bHash( bI + 31.0 ), 0.42 * bHash( floor( bI / 5.0 ) + 3.0 ) );
          float bR = mix( 0.09, 0.27, bHash( bI + 23.0 ) );
          float bK = min( 2.0, floor( pow( fract( aSeed.z * 13.7 ), 1.4 ) * 3.0 ) ); // 归到三小撮里的哪一撮（大的一撮分得多）
          vec2 bQ = fract( aSeed.zw * 7.3 ) - 0.5;
          bEdge = dot( bQ, bQ ) * 4.0;
          bC = ( bI + 0.5 + ( vec2( bHash( bI + 5.0 ), bHash( bI + 13.0 ) ) - 0.5 ) * 0.6 ) / bF
            + ( vec2( bHash( bI + 41.0 + bK * 7.0 ), bHash( bI + 47.0 + bK * 7.0 ) ) - 0.5 ) * 2.4 * bR
            + bQ * ( 0.55 + 0.6 * dot( bQ, bQ ) * 4.0 ) * bR * ( 1.5 - 0.4 * bK );
        }
        float bRest = mix( bTall * 0.7, mix( 0.055, 0.105, aSeed.z ), bLawn ) * ( 1.0 - bM.r );
        bRest = mix( bRest, bTuft * mix( 0.04, 0.21, aSeed.z * aSeed.z ) * ( 1.0 - 0.55 * min( bEdge, 1.0 ) ) * ( 1.0 - bM.r ), bYard );
        float bH = mix( bRuin, bRest * ( 1.0 - bFar ), bL );
        bH *= 1.0 - smoothstep( bT * ( 0.16 + 0.24 * fract( aSeed.z * 5.3 ) ), bT * 0.48, bD ); // 方砖的边上渐渐稀、渐渐矮，看不出边界
        bH *= 1.0 - smoothstep( 96.0, 104.0, length( bC - vec2( clamp( bC.x, ${(L.apronX + 10).toFixed(1)}, 0.0 ), ${L.hyt.z.toFixed(1)} ) ) ); // 场地之外是起伏的土山
        bH *= 1.0 - step( uTer.x - uTerM, bC.x ) * step( bC.x, uTer.z + uTerM ) * step( uTer.y - uTerM, bC.y ) * step( bC.y, uTer.w + uTerM );
        // 复原后的海晏堂一层地面就在地坪上：楼里不长草（遗址状态下楼基里照旧长荒草）
        bH *= 1.0 - bL * step( ${(L.hyt.x - L.hyt.d / 2 - 0.5).toFixed(1)}, bC.x ) * step( bC.x, ${(L.hyt.x + L.hyt.d / 2 + 0.5).toFixed(1)} ) * step( ${(L.hyt.z - L.hyt.w / 2 - 0.5).toFixed(1)}, bC.y ) * step( bC.y, ${(L.hyt.z + L.hyt.w / 2 + 0.5).toFixed(1)} );
        float bA = aSeed.w * 6.2832;
        float bCa = cos( bA );
        float bSa = sin( bA );
        vec3 bP = vec3( bCa * position.x - bSa * position.z, position.y, bSa * position.x + bCa * position.z );
        float bW = mix( ( 0.09 + 0.62 * bH ) * ( 1.0 + 0.5 * bFar ), max( bH, 0.3 ), bL ) * step( mix( 0.02, 0.002, bL ), bH ); // 荒草矮的就细，不摊成一片
        float bS = sin( uTime * 1.7 + bC.x * 0.9 + bC.y * 0.7 ) + 0.5 * sin( uTime * 3.1 + bC.x * 2.1 );
        vec3 transformed = vec3( bC.x + bP.x * bW + bS * 0.05 * bH * position.y * position.y, bP.y * bH, bC.y + bP.z * bW + bS * 0.03 * bH * position.y * position.y );
        vec3 bDry = mix( vec3( 0.3, 0.235, 0.085 ), vec3( 0.44, 0.34, 0.13 ), aSeed.z );
        bDry = mix( bDry, vec3( 0.13, 0.16, 0.05 ), step( 0.3, aSeed.w ) * 0.8 );
        vec3 bGreen = mix( vec3( 0.07, 0.112, 0.035 ), vec3( 0.12, 0.175, 0.055 ), fract( aSeed.z * 7.0 ) );
        bGreen = mix( bGreen, mix( vec3( 0.105, 0.115, 0.045 ), vec3( 0.25, 0.215, 0.1 ), step( 0.72, fract( aSeed.z * 3.1 ) ) ), bYard * 0.75 ); // 院子里踩剩下的草：发黄，夹着枯叶
        vBCol = mix( bDry, bGreen, bL ) * ( 0.72 + 0.6 * position.y );`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uAmbient;\nvarying vec3 vBCol;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = vBCol;\ntotalEmissiveRadiance += vBCol * uAmbient * 0.9;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal ) * ( gl_FrontFacing ? 1.0 : -1.0 );\nnormal = normalize( vNormal );');
  };
  mat.customProgramCacheKey = () => 'ymy-blades7';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  // 草只长在镜头脚下这一圈（地坪高 0，里圈到 5.3 米、外圈到 15.4 米就矮没了）：这一圈不在画面里就整个不画 —— 站得高、往平处看都是这样
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 16);
  const out = {
    mesh,
    uniforms,
    N,
    count: N,
    aim(camera) {
      uniforms.uCamB.value.copy(camera.position);
      geo.boundingSphere.center.set(camera.position.x, 0.2, camera.position.z);
      geo.boundingSphere.radius = uniforms.uGroundP.value > 0.999 ? 7 : 16;
    },
  };
  // 完全复原以后外圈一根也不长，不必过一遍顶点着色
  mesh.onBeforeRender = () => {
    geo.instanceCount = uniforms.uGroundP.value > 0.999 ? Math.min(N1, out.count) : out.count;
  };
  scene.add(mesh);
  return out;
}

// ---------- 布置 ----------
export function createVegetation(scene, ground, groundUniforms) {
  const t0 = performance.now();
  const atlas = makeFoliageAtlas();
  shared.uHedgeTex.value = makeHedgeTexture();
  const atlasMs = Math.round(performance.now() - t0);
  const uniforms = {
    uAtlas: { value: atlas },
    uTime: shared.uTime,
    uSeason: { value: 0 },
    uGone: { value: 0 },
    uGrow: { value: 0 },
    uSunDirV: { value: new THREE.Vector3(0, 1, 0) },
    uSunDirW: shared.uSunDir,
    uSunColorF: { value: new THREE.Color(1, 1, 1) },
  };
  const depthMat = foliageDepthMaterial(uniforms);
  // 每种树两个近处的样子、一个远处用的简化样子。
  // 颜色压得比直觉暗：低角度阳光下中等亮度的绿会发荧光
  const species = {
    broadleaf: { make: broadleaf, variants: [11, 23, 37], mat: foliageMaterial(uniforms, { summer: [0.075, 0.118, 0.036], autumn: [0.36, 0.25, 0.05], bark: [0.11, 0.09, 0.072], thin: 0.5 }) },
    pine: { make: pine, variants: [5, 17, 41], mat: foliageMaterial(uniforms, { summer: [0.048, 0.077, 0.032], autumn: [0.058, 0.086, 0.036], bark: [0.145, 0.084, 0.058], barkLow: [0.082, 0.07, 0.06], soft: 1, hue: 0.5 }) },
    cypress: { make: cypress, variants: [3, 29, 43], mat: foliageMaterial(uniforms, { summer: [0.041, 0.066, 0.034], autumn: [0.05, 0.075, 0.036], bark: [0.12, 0.092, 0.075], hue: 0.35, wax: 0.012 }) },
    elm: { make: elm, variants: [13, 31, 47], mat: foliageMaterial(uniforms, { summer: [0.056, 0.1, 0.034], autumn: [0.33, 0.2, 0.045], bark: [0.1, 0.085, 0.07], thin: 0.45 }) },
    willow: { make: willow, variants: [7, 19, 53], mat: foliageMaterial(uniforms, { summer: [0.082, 0.126, 0.034], autumn: [0.34, 0.27, 0.06], bark: [0.1, 0.088, 0.07], thin: 0.35, hue: 0.25 }) },
    peach: { make: peach, variants: [9, 27, 59], mat: foliageMaterial(uniforms, { summer: [0.075, 0.118, 0.036], autumn: [0.36, 0.25, 0.05], bark: [0.085, 0.06, 0.055] }) },
    shrub: { make: shrub, variants: [60, 73, 86], mat: foliageMaterial(uniforms, { summer: [0.062, 0.1, 0.034], autumn: [0.25, 0.165, 0.05], bark: [0.1, 0.08, 0.06], thin: 0.4, hue: 1.2 }) },
  };
  const emptyLists = () => Object.fromEntries(Object.keys(species).map((k) => [k, [[], [], []]]));
  // 阔叶树不止一种：成片地分槐、榆（几十米一片，不是一棵隔一棵地掺）；开花的是山桃；
  // 水边点名要柳的，今天的岸上掺三成杂树
  const kindNoise = createNoise2D(6203);
  const pickKind = (kind, x, z, life, bloom) => {
    if (kind === 'broadleaf' && bloom) return 'peach';
    const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
    if (kind === 'willow1') return 'willow'; // 点名栽的柳
    if (kind === 'willow') {
      if (kindNoise.fbm(x * 0.05 + 31, z * 0.05 + 17, 256, 2, 0.5) + (h - 0.5) * 0.3 > -0.14) return 'willow';
      kind = 'broadleaf';
    }
    if (kind === 'broadleaf') return kindNoise.fbm(x * 0.021 + 3, z * 0.021 + 7, 256, 2, 0.5) + (h - 0.5) * 0.5 > 0.06 ? 'elm' : 'broadleaf';
    return kind;
  };

  const T = L.terrace;
  const P = L.plaza;
  const S = L.site;
  const CT = L.court;
  const HY = L.hyt;
  // 盛世时不能长树的地方：建筑、水池、广场铺地
  const builtUp = (x, z) =>
    (x > T.x0 - 3 && x < T.x1 + 3 && z > T.z0 - 3 && z < T.z1 + 9) ||
    (x > P.x0 - 1 && x < P.x1 + 1 && z > P.z0 - 1 && z < P.z1 + 1) ||
    inPool(x, z, 4);
  // 今天也不长树的地方：石龛、残柱、土台顶、水池、游人道
  const ruinClear = (x, z) =>
    (x > T.x0 - 1 && x < T.x1 + 1 && z > T.z0 - 1 && z < T.z1 + 1) ||
    (Math.abs(x) < 17 && z > -32 && z < 22) ||
    (Math.abs(x) < 15 && z > 48 && z < 60) ||
    (z > L.towers[0].z + 2 && z < L.towers[0].z + 13 && Math.abs(x) < 60) || // 池南那条东西向的游人道
    (Math.abs(x) < 12 && z > 20 && z < 50) || // 中轴：游人从大水法走到观水法的路（镜头在这两处之间飞也走这里）
    L.towers.some((t) => Math.hypot(x - t.x, z - t.z) < L.towerPoolR + 1.5);

  // 蓄水楼和楼北的花园占的地方（盛时、今天都不长大树：今天这里是土台和游人道）
  const resClear = (x, z) => x > HY.x + 21 && x < HY.x + 87 && z > HY.z - 41 && z < HY.z + 32; // 南边一直清到楼南通往东院的那条路

  // 机位之间直线飞行要经过的几条走廊（遗址态）：石龛前往西、方外观那一院的东西向游人道、海晏堂池前斜着飞去养雀笼的一线、养雀笼机位四周
  const flightClear = (x, z) =>
    (x > -40 && x < -17 && Math.abs(z - 13) < 5) ||
    (x > -30 && x < -10 && Math.abs(z - 49) < 10) ||
    (x < -196 && x > -326 && Math.abs(z - 24.5) < 11) ||
    (x < -195 && x > -297 && Math.abs(z - (38.5 - (x + 195) * -0.1127)) < 6) ||
    Math.hypot(x + 297, z - 27) < 12 ||
    (x < -306 && x > -357 && Math.abs(z - 90) < 8) || // 谐奇趣月台往东院起飞的一线
    (x > 5 && x < 64 && Math.abs(z - (50.6 - 0.343 * x)) < 5) || // 御座往东飞去线法山的一线
    (x >= 64 && x < 100 && z > 11.6 - (99 - x) * 0.42 && z < 23.6) || // 线法山门遗址往西起飞的一扇（正好是今天那条土路两边）
    (x > 95 && x < 114 && z > 8.1 && z < 32.1) || // 线法山门里、山脚前："线法山"机位站的地方
    (x < -234 && x > -262 && Math.abs((x + 236) * 0.351 - (z - 47) * 0.936) < 4); // 方外观的机位往谐奇趣、黄花阵起飞的一线（五竹亭遗址北面那片树里）
  const density = createNoise2D(4711);
  /** 成片的林子和片与片之间的空地（0…1.2），过渡很窄：满地均匀地撒，从高处看一眼就假 */
  const wooded = (x, z) => 0.04 + 1.16 * THREE.MathUtils.smoothstep(density.fbm(x * 0.012 + 5, z * 0.012 + 9, 256, 3, 0.5), -0.1, 0.06);
  const W2 = L.west2;
  let w2Own = false;
  const EA = L.east;
  let eOwn = false;
  const list = emptyLists();
  const { lakeAt } = farWater();
  const add = (kind, x, z, h, life, rng, autumn, lift = 0) => {
    kind = pickKind(kind, x, z, life, false);
    let v = rng.int(0, 1);
    // 离场地一百多米开外的树用简化的样子：那么远看不出枝杈，省下一半的三角形
    if (distToAxis(x, z) > 135) v = 2;
    // 只属于今天的树长在坍塌的土台上，要落在土丘表面
    const y = (life[1] === 0 ? ground.groundY(x, z) - 0.15 : ground.baseY(x, z) - 0.1) + lift;
    const item = { x, y, z, s: h / (kind === 'cypress' ? 9 : 10), rot: rng.range(0, Math.PI * 2), life, tint: [rng.range(0.78, 1.18), autumn, rng.range(-1, 1)] };
    // 今天自生的树不长在镜头飞行的几条走廊上（随机数照抽不误，这样别的树不会跟着挪位置）
    if (life[1] === 0 && flightClear(x, z)) return;
    // 最西头一院（谐奇趣、黄花阵）里的树另行布置：早先绕着场地撒的林带落在这里面的不要
    if (!w2Own && x > W2.x0 - 3 && x < W2.x1 && z > W2.z0 - 3 && z < W2.z1 + 3) return;
    // 东段（线法山、方河、线法画）同样另行布置
    if (x > 38 && x < 102 && Math.abs(z - L.xf.z) < 4.2) return; // 出东墙通线法山门的那条路
    if (life[1] === 1 && x > -328 && x < -304 && z > 108.5 && z < 128.5) return; // 谐奇趣机位往东起飞的一线（盛时）
    if (life[1] === 1 && x > L.xqq.x - 46 && x < L.xqq.x - 4 && z > L.xqq.z - 37 && z < L.xqq.z - 10) return; // 谐奇趣的蓄水楼和它门前的甬路（盛时）
    if (!eOwn && x > EA.x0 && x < EA.x1 + 3 && z > EA.z0 - 3 && z < EA.z1 + 3) return;
    // 圆明园的东墙、北墙东头（enclosure.js 里搭的那两段）上不长树
    if ((nearNorthWall(x, z) && x > XY_WALLS.northX0 - 4 && x < NORTH_X1 + 4) || nearNorthEnd(x, z) || (nearEastWall(x, z) && z < XY_WALLS.eastZ1 + 4)) return;
    if (z > 110 && lakeAt(x, z)) return; // 南面长春园的湖里
    list[kind][v].push(item);
  };

  // 1. 四周的林带：把地平线遮住，疏密由噪声决定（均匀是假的第一特征）
  {
    const rng = new RNG(1001);
    let placed = 0;
    for (let i = 0; i < 3600 && placed < 760; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = 62 + Math.pow(rng.next(), 1.5) * 270;
      const x = Math.cos(a) * r;
      const z = 8 + Math.sin(a) * r;
      if (x > S.x0 && x < S.x1 && z > S.z0 && z < S.z1) continue;
      if (x > CT.x0 - 2 && x < CT.x1 && z > CT.z0 - 2 && z < CT.z1 + 2) continue; // 西院里另行布置
      if (x > L.apronX - 4 && x <= CT.x0 && Math.abs(z - L.yql.z) < 32) continue; // 养雀笼西面门前
      const d = wooded(x, z);
      const near = r < 150 ? 1.35 : 1;
      if (rng.next() > d * near * 1.2) continue;
      const q = rng.next();
      if (q < 0.5) add('broadleaf', x, z, rng.range(9, 16), [1, 1], rng, rng.range(0.35, 1));
      else if (q < 0.82) add('pine', x, z, rng.range(8, 14), [1, 1], rng, 0);
      else add('cypress', x, z, rng.range(7, 12), [1, 1], rng, 0);
      placed++;
    }
  }
  // 2. 只属于今天的树：遗址上自生的松、槐
  {
    const rng = new RNG(1002);
    let placed = 0;
    for (let i = 0; i < 900 && placed < 46; i++) {
      const x = rng.range(S.x0, S.x1);
      const z = rng.range(S.z0, S.z1);
      if (ruinClear(x, z) || resClear(x, z)) continue;
      if (!builtUp(x, z) && rng.chance(0.5)) continue;
      const q = rng.next();
      if (q < 0.5) add('pine', x, z, rng.range(7, 12), [1, 0], rng, 0);
      else if (q < 0.85) add('broadleaf', x, z, rng.range(7, 13), [1, 0], rng, rng.range(0.5, 1));
      else add('cypress', x, z, rng.range(6, 9), [1, 0], rng, 0);
      placed++;
    }
  }
  // 2b. 西院（海晏堂）：今天楼址四周是自生的杂树；盛世时沿院墙是成行的松柏
  {
    const rng = new RNG(1012);
    // 楼、月台、蓄水楼占的地方
    const hytClear = (x, z) => x > HY.x - 52 && x < HY.x + 50 && Math.abs(z - HY.z) < HY.w / 2 + 9;
    let placed = 0;
    for (let i = 0; i < 900 && placed < 40; i++) {
      const x = rng.range(L.hytWest + 3, CT.x1 - 3);
      const z = rng.range(CT.z0 + 3, CT.z1 - 3);
      if (hytClear(x, z) || resClear(x, z)) continue;
      const q = rng.next();
      if (q < 0.45) add('pine', x, z, rng.range(7, 12), [1, 0], rng, 0);
      else if (q < 0.85) add('broadleaf', x, z, rng.range(7, 13), [1, 0], rng, rng.range(0.5, 1));
      else add('cypress', x, z, rng.range(6, 9), [1, 0], rng, 0);
      placed++;
    }
    for (let x = CT.x0 + 7; x < CT.x1 - 5; x += 8.5) {
      add('cypress', x + rng.range(-0.8, 0.8), CT.z0 + 5, rng.range(8, 10), [0, 1], rng, 0);
      add('pine', x + rng.range(-1, 1), CT.z1 - 5, rng.range(9, 12), [0, 1], rng, 0);
    }
    for (let z = CT.z0 + 12; z < CT.z1 - 8; z += 8.5) {
      if (Math.abs(z - L.yql.z) < 27) continue; // 养雀笼和两翼的鸟笼占着
      add('broadleaf', CT.x0 + 6 + rng.range(-1, 1), z, rng.range(10, 14), [0, 1], rng, 0.5);
    }
  }
  // 2c. 方外观、五竹亭、养雀笼一带。
  //     今天：除了清理出来的方外观遗址、东西向的游人道和堆石构件的场地，其余都是密林（卫星图上竹亭的位置整个在树冠下面）；
  //     盛时：铜版画上三处建筑背后、两侧都画着成片的树，位置是我按画意散布的
  {
    const rng = new RNG(1013);
    const F = L.fwg;
    const ZH = L.zhu;
    const Y = L.yql;
    const x0 = CT.x0 + 4;
    const x1 = L.hytWest - 2;
    const path = (x, z) => Math.abs(z - Y.z) < 5.5;
    const yard = (x, z) => x < Y.x + 24 && z > Y.z - 23 && z < Y.z + 44; // 石构件堆场（露天的：西南面不留树，免得整个场子罩在树影里）
    const clearNow = (x, z) =>
      path(x, z) || yard(x, z) ||
      (Math.abs(x - F.x) < 19 && z > F.z - 15 && z < F.z + 25) || // 残柱、台阶墙基、桥
      (x > F.x && x < F.x + 30 && z > F.z + 2 && z < F.z + 24) || // 水沟东段和八角亭的圆台基
      Math.hypot(x - (F.x + 8), z - (ZH.z - 18.5)) < 8; // 竹亭前东边那块花池的池沿
    const clearThen = (x, z) =>
      path(x, z) ||
      (Math.abs(x - F.x) < 42 && z > F.z - 13 && z < F.z + 27) || // 方外观、两座八角亭、水沟
      (Math.abs(x - F.x) < 35 && z > ZH.z - 28 && z < ZH.z + 9) || // 五竹亭和亭前的花池、水池
      (x < Y.x + 24 && Math.abs(z - Y.z) < 29); // 养雀笼、鸟笼、门前的小河
    let placed = 0;
    for (let i = 0; i < 4000 && placed < 190; i++) {
      const x = rng.range(x0, x1);
      const z = rng.range(CT.z0 + 3, CT.z1 - 3);
      if (clearNow(x, z)) continue;
      const q = rng.next();
      if (q < 0.4) add('pine', x, z, rng.range(7, 12), [1, 0], rng, 0);
      else if (q < 0.88) add('broadleaf', x, z, rng.range(8, 14), [1, 0], rng, rng.range(0.5, 1));
      else add('cypress', x, z, rng.range(6, 9), [1, 0], rng, 0);
      placed++;
    }
    placed = 0;
    for (let i = 0; i < 2400 && placed < 46; i++) {
      const x = rng.range(x0, x1);
      const z = rng.range(CT.z0 + 9, CT.z1 - 9);
      if (clearThen(x, z)) continue;
      const q = rng.next();
      if (q < 0.45) add('pine', x, z, rng.range(8, 12), [0, 1], rng, 0);
      else if (q < 0.85) add('broadleaf', x, z, rng.range(9, 14), [0, 1], rng, rng.range(0.3, 0.7));
      else add('cypress', x, z, rng.range(7, 10), [0, 1], rng, 0);
      placed++;
    }
    // 院子外面、西头的林带：原来的林带是绕着大水法撒的，到这边已经稀了，补一圈把地平线遮住
    placed = 0;
    for (let i = 0; i < 4000 && placed < 300; i++) {
      const x = rng.range(-546, -206);
      const z = rng.range(-173.5, 222.5);
      if (x > CT.x0 - 3 && z > CT.z0 - 3 && z < CT.z1 + 3) continue;
      if (x > L.apronX - 4 && z > Y.z - 32 && z < Y.z + 56) continue;
      const dx = Math.max(CT.x0 - x, 0);
      const dz = Math.max(CT.z0 - z, 0, z - CT.z1);
      const d = Math.hypot(dx, dz);
      const den = wooded(x, z);
      if (rng.next() > den * (d < 70 ? 1.5 : 1.5 - (d - 70) / 160)) continue;
      const q = rng.next();
      if (q < 0.5) add('broadleaf', x, z, rng.range(9, 16), [1, 1], rng, rng.range(0.35, 1));
      else if (q < 0.82) add('pine', x, z, rng.range(8, 14), [1, 1], rng, 0);
      else add('cypress', x, z, rng.range(7, 12), [1, 1], rng, 0);
      placed++;
    }
  }
  // 2d. 最西头一院：谐奇趣、黄花阵。
  //     今天【遗址】：谐奇趣的残石场、楼北的圆池、湖和重建的迷宫之外全是密林（卫星图）；迷宫四角和北半正中各有几棵大树；
  //     盛时【铜版画】：楼两侧、湖岸、迷宫两边和北面的土山上画着成片的树，位置是我按画意散布的
  {
    w2Own = true;
    const rng = new RNG(1014);
    const Q = L.xqq;
    const MZ = L.maze;
    const inMaze = (x, z, m) => Math.abs(x - MZ.x) < MZ.hw + m && z > MZ.z - MZ.north - m && z < MZ.z + MZ.south + m;
    const gateZ = MZ.z + MZ.south + 10;
    const road = (x, z) => Math.abs(z - L.yql.z) < 5.5 && x > Q.x - 8;
    const lake = (x, z) => Math.abs(x - Q.x + 1) < 39 && z > Q.z + 32 && z < Q.z + 65;
    const clearNow = (x, z) =>
      inMaze(x, z, 4) || road(x, z) || lake(x, z) ||
      (Math.abs(x - Q.x) < 19 && z > Q.z - 10 && z < Q.z + 34) || // 残石场
      Math.hypot(x - Q.x, z - Q.fountainZ) < 9.5 || // 楼北的圆池
      (Math.abs(z - (Q.z - 19)) < 4 && x > Q.x - 36) || // 残石场北边的游人道
      (x > MZ.x - 5 && x < Q.x + 7 && z > MZ.z + MZ.south && z < Q.fountainZ); // 往北去迷宫的路
    const clearThen = (x, z) =>
      inMaze(x, z, 3) || lake(x, z) ||
      (z > gateZ - 2 && z < gateZ + 4) || // 花园门那道墙
      (z > MZ.z + MZ.south && z < gateZ) || // 阵南的小河
      (Math.abs(x - Q.x) < 31 && z > Q.z - 10 && z < Q.z + 35) || // 主楼、游廊、八角楼、月台
      (Math.abs(x - Q.x) < 15 && z > gateZ && z < Q.z - 10) || // 楼北到花园门：圆池、甬路
      (Math.abs(z - L.yql.z) < 16 && x > Q.x - 8); // 养雀笼西面门前
    let placed = 0;
    for (let i = 0; i < 6000 && placed < 230; i++) {
      const x = rng.range(W2.x0 + 3, W2.x1 - 3);
      const z = rng.range(W2.z0 + 3, W2.z1 - 3);
      if (clearNow(x, z)) continue;
      const q = rng.next();
      if (q < 0.35) add('pine', x, z, rng.range(7, 12), [1, 0], rng, 0);
      else if (q < 0.88) add('broadleaf', x, z, rng.range(8, 14), [1, 0], rng, rng.range(0.5, 1));
      else add('cypress', x, z, rng.range(6, 9), [1, 0], rng, 0);
      placed++;
    }
    // 迷宫里今天的大树（卫星影像）：三座花架的位置上各一棵、东北那座里一棵小的，北半正中的院子里长满了
    for (const [dx, dz] of [...ARBORS.filter(([x, z]) => x < 0 || z > 0), [-6, -33.5], [4.5, -36], [-3, -39], [7.5, -41], [-7.5, -43.5], [1.5, -45.5], [-3.5, -50], [6.5, -49.5]]) {
      add('broadleaf', MZ.x + dx + rng.range(-0.6, 0.6), MZ.z + dz + rng.range(-0.6, 0.6), rng.range(9, 13), [1, 0], rng, rng.range(0.5, 1));
    }
    add('broadleaf', MZ.x + 22.3, MZ.z - 22.6, 4.2, [1, 0], rng, 0.6);
    // 花架顶上的藤萝（【铜版画】一圈细柱撑着一顶垂叶）：一丛丛矮的，根都抬到架子顶上
    for (const [dx, dz] of ARBORS) {
      for (let k = 0; k < 40; k++) {
        const a = k * 2.4;
        const r = 3.45 * Math.sqrt((k + 0.4) / 40);
        add('shrub', MZ.x + dx + Math.cos(a) * r, MZ.z + dz + Math.sin(a) * r, 1.9 - r * 0.1, [0, 1], rng, 0.12, 2.25 - r * 0.05 - (r > 2.9 ? 0.45 : 0));
      }
    }
    placed = 0;
    for (let i = 0; i < 4000 && placed < 86; i++) {
      const x = rng.range(W2.x0 + 4, W2.x1 - 4);
      const z = rng.range(W2.z0 + 4, W2.z1 - 4);
      if (clearThen(x, z)) continue;
      const q = rng.next();
      if (q < 0.4) add('pine', x, z, rng.range(8, 12), [0, 1], rng, 0);
      else if (q < 0.85) add('broadleaf', x, z, rng.range(9, 14), [0, 1], rng, rng.range(0.3, 0.7));
      else add('cypress', x, z, rng.range(7, 10), [0, 1], rng, 0);
      placed++;
    }
    w2Own = false;
    // 院子外面的林带：北面的土山上、西面和南面都要有树把地平线遮住
    placed = 0;
    for (let i = 0; i < 6000 && placed < 420; i++) {
      const x = rng.range(-586, -322);
      const z = rng.range(-283.5, 286.5);
      if (x > CT.x0 - 3 && z > CT.z0 - 3 && z < CT.z1 + 3) continue;
      const dx = Math.max(W2.x0 - x, 0, x - W2.x1);
      const dz = Math.max(W2.z0 - z, 0, z - W2.z1);
      const d = Math.hypot(dx, dz);
      if (d < 3) continue;
      const den = wooded(x, z);
      if (rng.next() > den * (d < 60 ? 1.7 : 1.7 - (d - 60) / 130)) continue;
      const q = rng.next();
      if (q < 0.5) add('broadleaf', x, z, rng.range(9, 16), [1, 1], rng, rng.range(0.35, 1));
      else if (q < 0.82) add('pine', x, z, rng.range(8, 14), [1, 1], rng, 0);
      else add('cypress', x, z, rng.range(7, 12), [1, 1], rng, 0);
      placed++;
    }
  }
  // 2e. 东段：线法山、方河、线法画。
  //     今天【遗址】：卫星图上从大水法东墙到方河西岸整个是密林，只有一条往东的土路到线法山门为止；方河四岸一圈树，
  //                  东岸以东是树林和停车场（停车场没有做，也当林子）；
  //     盛时【铜版画】：线法山上满山松柏（盘道上不栽），两座门两侧、方河南北两岸、线法画两旁都画着成片的树
  {
    eOwn = true;
    const rng = new RNG(1015);
    const XF = L.xf;
    const lakeBox = (x, z, m) => x > XF.lakeX0 - m && x < XF.lakeX1 + m && Math.abs(z - XF.z) < XF.lakeHW + m;
    const onHill = (x, z, m = 0) => Math.hypot(x - XF.hillX, z - XF.z) < XF.hillR + m;
    const clearNow = (x, z) =>
      lakeBox(x, z, 5) ||
      (x < XF.gateX + 7 && Math.abs(z - XF.z + 1.5) < 4.5) || // 往东的土路
      (Math.abs(x - XF.gateX) < 5 && Math.abs(z - XF.z) < 10) || // 山门的残垛
      (Math.abs(x - XF.egateX) < 5 && Math.abs(z - XF.z) < 10) ||
      (x > XF.lakeX0 - 14 && x < XF.lakeX0 && Math.abs(z - XF.z) < 10) || // 方河西岸的空场
      (onHill(x, z) && hillOnPath(x, z, 0.9));
    const clearThen = (x, z) =>
      lakeBox(x, z, 7) ||
      x < XF.gateX + 6 || // 山门前的修剪树阵
      Math.abs(z - XF.z) < 6 || // 中轴的墁道
      (Math.abs(x - XF.egateX) < 7) ||
      (x > XF.gateX && x < XF.hillX - XF.hillR - 1 && Math.abs(z - XF.z) < 32) || // 山前的修剪树阵
      (onHill(x, z, 6) && !onHill(x, z, -1.5)) || // 山脚的矮墙和绕山的路
      (onHill(x, z) && hillOnPath(x, z, 1.1)) ||
      (x > XF.egateX && x < XF.egateX + 24 && Math.abs(z - XF.z) < 27) || // 东门外的修剪树和叠石
      (x > XF.lakeX1 && Math.abs(z - XF.z) < XF.lakeHW + 16.5 - Math.max(0, x - XF.flatX0) * 0.1); // 线法画的戏台
    let placed = 0;
    for (let i = 0; i < 9000 && placed < 460; i++) {
      const x = rng.range(EA.x0 + 3, EA.x1 - 3);
      const z = rng.range(EA.z0 + 3, EA.z1 - 3);
      if (clearNow(x, z)) continue;
      const q = rng.next();
      if (q < 0.3) add('pine', x, z, rng.range(7, 12), [1, 0], rng, 0);
      else if (q < 0.88) add('broadleaf', x, z, rng.range(8, 14), [1, 0], rng, rng.range(0.5, 1));
      else add('cypress', x, z, rng.range(6, 9), [1, 0], rng, 0);
      placed++;
    }
    // 今天山上也是满山的树
    placed = 0;
    for (let i = 0; i < 2000 && placed < 64; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(rng.range(0.03, 1)) * (XF.hillR - 1);
      const x = XF.hillX + Math.cos(a) * r;
      const z = XF.z + Math.sin(a) * r;
      if (r > XF.hillTop + 1 && hillOnPath(x, z, 0.9)) continue;
      if (r <= XF.hillTop + 1 && r < 4.5) continue; // 亭子的台基
      if (rng.chance(0.3)) add('pine', x, z, rng.range(7, 11), [1, 0], rng, 0);
      else add('broadleaf', x, z, rng.range(8, 13), [1, 0], rng, rng.range(0.5, 1));
      placed++;
    }
    // 盛时：山上的松柏
    placed = 0;
    const hillTrees = [];
    const rngH = new RNG(1016); // 山上的树自己一套随机数：别处的树增减，山上的排布不跟着变
    for (let i = 0; i < 9000 && placed < 230; i++) {
      const a = rngH.range(0, Math.PI * 2);
      const r = Math.sqrt(rngH.range(0.08, 1)) * (XF.hillR - 1.5);
      const x = XF.hillX + Math.cos(a) * r;
      const z = XF.z + Math.sin(a) * r;
      if (hillOnPath(x, z, 0.7) || hillTrees.some(([a, c]) => (a - x) ** 2 + (c - z) ** 2 < 5.3)) continue;
      // 正东留一道口子：山顶的亭子就是为了往东看线法画的
      if (x > XF.hillX && Math.abs(z - XF.z) < 4 + (x - XF.hillX) * 0.22) continue;
      // 西南也留一道：从山门里（"线法山"机位、铜版画《线法山正面》的取景）望得见山顶的亭子
      {
        const cx = XF.gateX + 3.5 - XF.hillX;
        const cz = 11.6;
        const t = Math.max(0, Math.min(1, ((x - XF.hillX) * cx + (z - XF.z) * cz) / (cx * cx + cz * cz)));
        if (Math.hypot(x - XF.hillX - cx * t, z - XF.z - cz * t) < 3.6) continue;
      }
      hillTrees.push([x, z]);
      // 越靠山顶越矮：画上树梢顺着山形斜下去，亭子始终露在外头
      const top = 1 - 0.25 * (1 - r / XF.hillR);
      if (rngH.chance(0.45)) add('pine', x, z, rngH.range(4.6, 7) * top, [0, 1], rngH, 0);
      else add('cypress', x, z, rngH.range(4.6, 7.4) * top, [0, 1], rngH, 0);
      placed++;
    }
    // 【铜版画·线法山正面】当中那条山脊上只有三棵：山脚一棵，半腰左右各一棵
    for (const [r, s, h] of [[25.6, 0.02, 5.4], [14.2, 0.24, 4.6], [14.2, -0.24, 4.8]]) {
      const x = XF.hillX - Math.cos(s) * r;
      const z = XF.z + Math.sin(s) * r;
      if (!hillOnPath(x, z, 0.3)) add('pine', x, z, h, [0, 1], rngH, 0);
    }
    // 盛时：其余各处
    placed = 0;
    for (let i = 0; i < 6000 && placed < 150; i++) {
      const x = rng.range(EA.x0 + 4, EA.x1 - 4);
      const z = rng.range(EA.z0 + 3.5, EA.z1 - 3.5);
      if (clearThen(x, z) || onHill(x, z)) continue;
      const q = rng.next();
      if (q < 0.4) add('pine', x, z, rng.range(8, 12), [0, 1], rng, 0);
      else if (q < 0.85) add('broadleaf', x, z, rng.range(9, 14), [0, 1], rng, rng.range(0.3, 0.7));
      else add('cypress', x, z, rng.range(7, 10), [0, 1], rng, 0);
      placed++;
    }
    eOwn = false;
    // 墙外的林带：原来的林带是绕着大水法撒的，到这边已经稀了
    placed = 0;
    for (let i = 0; i < 9000 && placed < 620; i++) {
      const x = rng.range(70, 640);
      const z = rng.range(-250, 320);
      const dx = Math.max(EA.x0 - x, 0, x - EA.x1);
      const dz = Math.max(EA.z0 - z, 0, z - EA.z1);
      const d = Math.hypot(dx, dz);
      if (d < 3.5) continue;
      const den = wooded(x, z);
      if (rng.next() > den * (d < 60 ? 1.7 : 1.7 - (d - 60) / 130)) continue;
      const q = rng.next();
      if (q < 0.5) add('broadleaf', x, z, rng.range(9, 16), [1, 1], rng, rng.range(0.35, 1));
      else if (q < 0.82) add('pine', x, z, rng.range(8, 14), [1, 1], rng, 0);
      else add('cypress', x, z, rng.range(7, 12), [1, 1], rng, 0);
      placed++;
    }
  }
  // 3. 只属于盛世的树：围墙内对称成行的松柏与槐
  {
    const rng = new RNG(1003);
    for (const sx of [-1, 1]) {
      for (let z = S.z0 + 6; z < S.z1 - 4; z += 7.5) {
        const x = sx * (S.x1 - 5 + rng.range(-0.6, 0.6));
        const link = sx < 0 && Math.abs(z + 1.5 - HY.z) < 13; // 蓄水楼大台阶正对着的这一段不栽：从台阶脚下往东的甬路从这里过
        if (!resClear(x, z) && !link) add('cypress', x, z + rng.range(-0.8, 0.8), rng.range(8, 10), [0, 1], rng, 0);
        if (!builtUp(sx * 55, z) && !resClear(sx * 55, z + 3.5) && !link) add('broadleaf', sx * (55 + rng.range(-1.5, 1.5)), z + 3.5, rng.range(10, 14), [0, 1], rng, 0.5);
      }
    }
    for (let x = S.x0 + 8; x < S.x1 - 6; x += 8) {
      add('pine', x + rng.range(-1, 1), S.z1 - 4, rng.range(9, 12), [0, 1], rng, 0);
      if (Math.abs(x) > 30) add('pine', x + rng.range(-1, 1), S.z0 + 5, rng.range(9, 13), [0, 1], rng, 0);
    }
  }

  // 4. 林下的灌木：跟着树走。盛时只有院墙外面那几圈林子里有 —— 铜版画上院子里的树底下都是干干净净的地
  {
    const rng = new RNG(1017);
    w2Own = eOwn = true;
    for (const t of Object.values(list).flat(2)) {
      const [now, then] = t.life;
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(1.4, 4.2);
      const big = rng.next();
      if (rng.next() > 0.62 || !now) continue;
      const x = t.x + Math.cos(a) * r;
      const z = t.z + Math.sin(a) * r;
      if (ruinClear(x, z) || resClear(x, z)) continue;
      add('shrub', x, z, 0.8 + 1.8 * big * big, [1, then && big > 0.35 ? 1 : 0], rng, rng.range(0.3, 1));
    }
    w2Own = eOwn = false;
  }

  const meshes = [];
  // 只有今天才有的树（0）、只有盛时才有的树（1）、一直都在的树（2）分开成片：复原以后今天的树缩成零大小，混在一片里的话显卡照样要算一遍，
  // 投影子时再算一遍 —— 整片跳过，每帧省好几毫秒
  const eraOf = (it) => (it.life[0] > 0 && it.life[1] > 0 ? 2 : it.life[1] > 0 ? 1 : 0);
  const eraOn = [true, true, true];
  const showEra = (m) => (m.visible = eraOn[m.userData.era]);
  // 各片景区的树各有一份要画的清单（见 core/drawlist.js）。远处换用的四级：棵高在画面上不到一百一十、五十五、二十六、十四个像素时换
  const TREE_ERR = [0, 0.062, 0.122, 0.26, 0.48];
  const lists = {};
  let sources = [];
  const bindTree = (mesh, geo, inst, first) => {
    mesh.instanceMatrix = new THREE.InterleavedBufferAttribute(inst, 16, first);
    geo.setAttribute('aTint', new THREE.InterleavedBufferAttribute(inst, 3, first + 16));
    geo.setAttribute('aLife', new THREE.InterleavedBufferAttribute(inst, 2, first + 19));
  };
  const makeLists = (key, parent, casters) => {
    lists[key] = new DrawLists(parent, sources, casters, { stride: 21, bind: bindTree, life: true });
    lists[key].gone = uniforms.uGone.value;
    lists[key].grow = uniforms.uGrow.value;
    sources = [];
  };
  const counts = {};
  let tris = 0;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  // 把一批树（同一种、同一个样子）做成若干个实例网格：按 keyOf 分片，各自带包围球
  const emit = (kind, v, all, keyOf, parent, tag) => {
    if (!all.length) return;
    const lod = ((species[kind].geo ||= {})[v] ||= (() => {
      const t = species[kind].make(species[kind].variants[v], v === 2);
      // 灌木小，投影子用精简的一级就够
      if (kind === 'shrub') {
        const geo = [t.build(), t.thin(26, 0.1), t.thin(12, 1), t.thin(6, 1)];
        return { geo, errs: [0, 0.1, 0.2, 0.42], cast: geo[1] };
      }
      return { geo: [t.build(), t.thin(60, 0.04), t.thin(32, 0.07), t.thin(16, 0.15), t.thin(9, 0.25)], errs: TREE_ERR };
    })());
    const base = lod.cast || lod.geo[0];
    if (!base.boundingSphere) base.computeBoundingSphere();
    // 镜头（和阴影相机）看不到的那几片整个不画。
    // 场地东西长四百米，站在大水法前时，养雀笼那头的几百棵树不该再过一遍顶点着色
    const zones = new Map();
    for (const it of all) {
      const key = `${keyOf(it)}/${eraOf(it)}`;
      if (!zones.has(key)) zones.set(key, []);
      zones.get(key).push(it);
    }
    // 这一种树所有各片的实例数据（每棵 21 个数：位置矩阵 16、色调 3、今昔存在 2）放在同一个缓冲区里，每一片只是指向其中一段。
    // 原来每片三个缓冲区（矩阵、色调、存在）：Windows 上浏览器把 WebGL 翻成 Direct3D，每个缓冲区头一回用都要另建一份
    // （零点二毫秒上下；标成"动态"也只是推迟两三帧），一个景区上千片树就是三千多个，头几帧要多卡半秒
    const STRIDE = 21;
    const data = new Float32Array(all.length * STRIDE);
    const inst = new THREE.InstancedInterleavedBuffer(data, STRIDE, 1);
    const { radius, center } = base.boundingSphere;
    const src = { data, first: 0, n: all.length, up: center.y, rad: new Float32Array(all.length), size: new Float32Array(all.length).fill(1e9), scl: new Float32Array(all.length), lod, sphere: null };
    sources.push(src);
    let start = 0;
    for (const items of zones.values()) {
      const geo = new THREE.BufferGeometry();
      geo.setIndex(base.index);
      for (const name of Object.keys(base.attributes)) geo.setAttribute(name, base.attributes[name]);
      geo.boundingSphere = base.boundingSphere.clone();
      const mesh = new THREE.InstancedMesh(geo, species[kind].mat, items.length);
      // 由南向北排序：从广场看过去时近处的树先画，深度测试挡掉后面的，省掉大量重复着色
      items.sort((a, b) => b.z - a.z);
      const first = start * STRIDE; // 这一片在共用缓冲区里从哪儿开始
      items.forEach((it, i) => {
        q.setFromAxisAngle(up, it.rot);
        m4.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(it.s, it.s * (0.9 + (it.tint[0] - 0.78) * 0.4), it.s));
        const o = first + i * STRIDE;
        m4.toArray(data, o);
        data.set(it.tint, o + 16);
        data.set(it.life, o + 19);
        src.scl[start + i] = it.s;
        if (kind === 'shrub') src.size[start + i] = it.s * 2.6; // 高不到三四个像素的就不画了
        src.rad[start + i] = (radius + 1.5) * it.s * 1.1 + 1; // 叶簇伸出去的、风里摆的都算上
      });
      start += items.length;
      mesh.instanceMatrix = new THREE.InterleavedBufferAttribute(inst, 16, first);
      // three 自带的读写按"每片一个独立数组"取数，这里改成从共用缓冲区里这一片的那一段取（算包围球、射线检测都走它）
      mesh.getMatrixAt = (i, m) => m.fromArray(data, first + i * STRIDE);
      mesh.setMatrixAt = (i, m) => {
        m.toArray(data, first + i * STRIDE);
        inst.needsUpdate = true;
      };
      geo.setAttribute('aTint', new THREE.InterleavedBufferAttribute(inst, 3, first + 16));
      geo.setAttribute('aLife', new THREE.InterleavedBufferAttribute(inst, 2, first + 19));
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius += 2; // 风里枝叶会摆
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = depthMat;
      if (tag) mesh.userData.zone = tag;
      mesh.userData.era = eraOf(items[0]);
      showEra(mesh);
      parent.add(mesh);
      meshes.push(mesh);
      src.mesh ||= { material: mesh.material, receiveShadow: true, visible: true, userData: {} };
      counts[kind] = (counts[kind] || 0) + items.length;
      tris += (geo.index.count / 3) * items.length;
    }
  };
  // 最西头那一大片（林带一直撒到五百多米外）再按九十米见方的格子分
  const mainKey = (it) => (it.x > S.x1 ? 200 + Math.floor(it.x / 90) * 10 + Math.floor((it.z + 330) / 90) : it.x > CT.x0 ? (it.x > CT.x1 ? 0 : it.x > L.hytWest ? 1 : 2) * 4 + (it.z < -50 ? 0 : it.z < 10 ? 1 : it.z < 66 ? 2 : 3) : 100 + Math.floor((it.x + 600) / 90) * 10 + Math.floor((it.z + 330) / 90));
  for (const kind of Object.keys(species)) for (let v = 0; v < 3; v++) emit(kind, v, list[kind][v], mainKey, scene, null);
  makeLists('xyl', scene, meshes);

  // 枯草丛
  const grassTex = makeGrassTexture();
  const grassMat = grassMaterial(grassTex, { uTime: shared.uTime, uGroundP: groundUniforms.uGroundP });
  const grng = new RNG(2024);
  const tufts = [];
  const gn = createNoise2D(99);
  const sstep = (a, b, v) => {
    const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  for (let i = 0; i < 60000 && tufts.length < 8000; i++) {
    const a = grng.range(0, Math.PI * 2);
    const r = Math.pow(grng.next(), 0.62) * 84; // 越靠近遗址中心越密，远处交给地面贴图
    const x = Math.cos(a) * r;
    const z = 12 + Math.sin(a) * r;
    // 有密有疏：一片长得旺，一片几乎是光地；游人踩实的土路上草稀，石缝、土台、池底草密
    let d = 0.1 + 0.95 * sstep(-0.3, 0.3, gn.fbm(x * 0.05 + 2, z * 0.05 + 7, 256, 3, 0.55));
    if (z > L.towers[0].z + 3 && z < L.towers[0].z + 12) d *= 0.22;
    if (Math.abs(x) < 4 && z > 30 && z < 52) d *= 0.3;
    if (grng.next() > d) continue;
    const big = grng.next();
    const kind = grng.next(); // 同一丛里的草是一个颜色：要黄都黄
    const s0 = 0.5 + big * big * 1.3;
    tufts.push([x, ground.groundY(x, z), z, s0, grng.range(0, Math.PI), grng.next(), kind]);
    // 草是一丛一丛长的：身边再带出几棵小的，围成一簇
    const more = grng.int(0, 3);
    for (let k = 0; k < more; k++) {
      const x2 = x + grng.gauss() * 0.42 * s0;
      const z2 = z + grng.gauss() * 0.42 * s0;
      tufts.push([x2, ground.groundY(x2, z2), z2, s0 * grng.range(0.5, 0.9), grng.range(0, Math.PI), grng.next(), kind]);
    }
  }
  // 方外观遗址四周也长着枯草（残柱脚下、石缝里密，游人道上稀）
  for (let i = 0; i < 30000 && tufts.length < 10800; i++) {
    const a = grng.range(0, Math.PI * 2);
    const r = Math.pow(grng.next(), 0.7) * 46;
    const x = L.fwg.x + Math.cos(a) * r;
    const z = L.fwg.z + 10 + Math.sin(a) * r;
    let d = 0.1 + 0.95 * sstep(-0.3, 0.3, gn.fbm(x * 0.05 + 2, z * 0.05 + 7, 256, 3, 0.55));
    if (Math.abs(z - L.hyt.z) < 3) d *= 0.15;
    if (grng.next() > d) continue;
    const big = grng.next();
    const kind = grng.next();
    const s0 = 0.5 + big * big * 1.3;
    tufts.push([x, ground.groundY(x, z), z, s0, grng.range(0, Math.PI), grng.next(), kind]);
    const more = grng.int(0, 3);
    for (let k = 0; k < more; k++) {
      const x2 = x + grng.gauss() * 0.42 * s0;
      const z2 = z + grng.gauss() * 0.42 * s0;
      tufts.push([x2, ground.groundY(x2, z2), z2, s0 * grng.range(0.5, 0.9), grng.range(0, Math.PI), grng.next(), kind]);
    }
  }
  const grass = new THREE.InstancedMesh(grassGeometry(), grassMat, tufts.length);
  const col = new THREE.Color();
  tufts.forEach((t, i) => {
    q.setFromAxisAngle(up, t[4]);
    m4.compose(new THREE.Vector3(t[0], t[1] - 0.03, t[2]), q, new THREE.Vector3(t[3], t[3] * (0.7 + t[5] * 0.8), t[3]));
    grass.setMatrixAt(i, m4);
    // 枯黄为主，夹杂尚绿的
    const k = t[6];
    if (k < 0.72) col.setRGB(0.3 + t[5] * 0.16, 0.235 + t[5] * 0.1, 0.085 + t[5] * 0.04);
    else col.setRGB(0.13 + t[5] * 0.06, 0.155 + t[5] * 0.05, 0.05);
    grass.setColorAt(i, col);
  });
  grass.instanceColor.needsUpdate = true;
  grass.frustumCulled = false;
  grass.receiveShadow = true;
  scene.add(grass);

  const blades = createBlades(scene, groundUniforms);

  const sunV = new THREE.Vector3();
  return {
    lists,
    counts: { ...counts, treeTris: Math.round(tris), atlasMs, grass: tufts.length },
    meshes,
    /**
     * 另一片景区的树：plant(add) 里逐棵登记 —— add(kind, x, y, z, h, life, rng, autumn, far)；按 cell 米见方的格子分片，挂到 parent 底下
     */
    plantZone(plant, parent, tag, cell = 80) {
      const lz = emptyLists();
      plant((kind, x, y, z, h, life, rng, autumn, far = false, bloom = false) => {
        kind = pickKind(kind, x, z, life, bloom);
        const v = far ? 2 : rng.int(0, 1);
        const tint = [rng.range(0.78, 1.18), autumn, rng.range(-1, 1)];
        if (bloom) tint[2] = 3;
        lz[kind][v].push({ x, y, z, s: h / (kind === 'cypress' ? 9 : 10), rot: rng.range(0, Math.PI * 2), life, tint });
      });
      const n0 = meshes.length;
      const keyOf = (it) => Math.floor(it.x / cell) * 1000 + Math.floor(it.z / cell);
      for (const kind of Object.keys(lz)) for (let v = 0; v < 3; v++) emit(kind, v, lz[kind][v], keyOf, parent, tag);
      makeLists(tag, parent, meshes.slice(n0));
      return meshes.slice(n0);
    },
    atlas,
    blades: blades.mesh,
    /** 画质低时少长一些草叶 */
    setDetail(quality) {
      blades.count = quality === 'low' ? 7000 : blades.N;
      meadowDetail.share = quality === 'low' ? 0.4 : 1;
    },
    setProgress(p) {
      uniforms.uSeason.value = THREE.MathUtils.smoothstep(p, 0.25, 0.85);
      uniforms.uGone.value = THREE.MathUtils.smoothstep(p, 0.06, 0.34);
      uniforms.uGrow.value = THREE.MathUtils.smoothstep(p, 0.6, 0.92);
      const on = [uniforms.uGone.value < 1, uniforms.uGrow.value > 0];
      if (on[0] !== eraOn[0] || on[1] !== eraOn[1]) {
        [eraOn[0], eraOn[1]] = on;
        meshes.forEach(showEra);
      }
      for (const l of Object.values(lists)) {
        if (l.gone === uniforms.uGone.value && l.grow === uniforms.uGrow.value) continue;
        l.gone = uniforms.uGone.value;
        l.grow = uniforms.uGrow.value;
        l.version++;
      }
      grass.visible = p < 0.82;
      blades.uniforms.uTerM.value = 10 - 9.2 * THREE.MathUtils.smoothstep(p, 0.2, 0.34);
    },
    update(camera) {
      sunV.copy(shared.uSunDir.value).transformDirection(camera.matrixWorldInverse);
      uniforms.uSunDirV.value.copy(sunV);
      uniforms.uSunColorF.value.copy(shared.uSunColor.value);
      blades.aim(camera);
    },
  };
}
