import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { latticePanel } from '../../geo/croof.js';
import { merge } from '../../geo/kit.js';
import { balustrade, LV } from '../jz/hall.js';
import { F } from './layout.js';

/**
 * 盛时湖上的船。
 * 【文】乾隆每年端午在望瀛洲看福海上的龙舟竞渡（圆明园官网研究文章、《圆明园百景史事分景汇编》）；
 *   蓬岛瑶台和岸上不通桥，"往来祇藉舟相通"。
 * 【画】《四十景图·四宜书屋》湖边泊着几只有桅的船。
 *   《雍正十二月行乐图·五月竞舟》（故宫博物院藏；看的是故宫青少网 young.dpm.org.cn/en/info/1099 上的局部）：竞渡的龙舟船身各刷一色
 *   （蓝、黄绿、红、青）、画龙鳞，船头龙首，龙尾高高翘起往里卷；桡手头上一条长长的平顶布棚，棚边垂着流苏，棚上插两排小红旗、一对长幡、
 *   一根挑着伞盖的高杆 —— 小龙舟照这个做。船上没有画楼阁。画里坐着人、伸着桨，这里是泊着的空船，不放。
 * 【推定】御舟的样子（船头龙首、船尾龙尾，船上两层黄顶的舱楼），各种船的大小、几只、泊在哪里：御舟一只、竞渡的小龙舟四只，
 *   都泊在望瀛洲前；画舫两只，一只在蓬岛瑶台南面的码头，一只在方壶胜境前。复原时从水里浮上来。
 *   舱顶做成木板卷棚、上油，不用陶瓦：园里游船的舱顶是什么料我没有查到记载，只是瓦太重、不会往船上压。
 */
const HULLS = new Map();
const HN = 32; // 沿船长分多少段；越往两头越密，船头船尾才收得圆
const station = (i, len) => (len / 2) * Math.sin(((i / HN) * 2 - 1) * (Math.PI / 2));
/** 船身：一只两头收尖、两头翘起的长匣子（局部原点在船底正中，船头朝 +x）。part：'hull' 船壳（上面敞着）、'deck' 甲板（比船舷低五厘米） */
function hullGeometry(len, w, h, part) {
  const k = `${len}-${w}-${h}-${part}`;
  if (HULLS.has(k)) return HULLS.get(k);
  const g = new THREE.BoxGeometry(len, h, w, HN, 3, 6);
  g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  // BoxGeometry 的六个面按 +x -x +y -y +z -z 分组：第三组就是甲板
  const top = g.groups[2];
  const idx = Array.from(g.index.array);
  g.setIndex(part === 'deck' ? idx.slice(top.start, top.start + top.count) : [...idx.slice(0, top.start), ...idx.slice(top.start + top.count)]);
  g.clearGroups();
  for (let i = 0; i < p.count; i++) {
    const x = station(Math.round((p.getX(i) / len + 0.5) * HN), len);
    p.setX(i, x);
    const y = p.getY(i);
    const z = p.getZ(i);
    const u = Math.min(1, Math.abs(x) / (len / 2));
    const t = Math.min(1, Math.max(0, y / h)); // 船底 y 有时是 -1e-17，开方会得 NaN
    const plan = Math.sqrt(Math.max(0, 1 - u ** 2.4));
    const sec = 0.45 + 0.55 * Math.sqrt(t);
    p.setZ(i, z * Math.max(0.03, plan) * sec * (part === 'deck' ? 0.98 : 1));
    p.setY(i, y + h * 0.9 * u ** 3 * t + h * 0.7 * u ** 4 * (1 - t) - (part === 'deck' ? 0.05 : 0));
  }
  g.deleteAttribute('uv');
  const f = g.toNonIndexed(); // 只留用到的那几个面
  f.computeVertexNormals();
  if (part === 'hull') smoothSides(f);
  HULLS.set(k, f);
  return f;
}

/** 拆成散三角形以后把同一点上夹角不大的法线并起来：船壳是一整张弯板，不是一格格的平面 */
function smoothSides(g) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const at = new Map();
  const key = (i) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
  for (let i = 0; i < p.count; i++) {
    const k = key(i);
    if (!at.has(k)) at.set(k, []);
    at.get(k).push(i);
  }
  const old = n.array.slice();
  const v = new THREE.Vector3();
  for (const list of at.values()) for (const i of list) {
    v.set(0, 0, 0);
    for (const j of list) {
      const dot = old[i * 3] * old[j * 3] + old[i * 3 + 1] * old[j * 3 + 1] + old[i * 3 + 2] * old[j * 3 + 2];
      if (dot > 0.5) v.add(new THREE.Vector3(old[j * 3], old[j * 3 + 1], old[j * 3 + 2]));
    }
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
}

/** 舷边一道金线：贴着船身的上沿走（和 hullGeometry 的上沿逐点对齐） */
function sheerGeometry(len, w, h) {
  const pos = [];
  const idx = [];
  for (const s of [-1, 1]) {
    for (let i = 1; i < HN; i++) {
      const x = station(i, len);
      const u = Math.abs(x) / (len / 2);
      const z = (w / 2) * Math.sqrt(1 - u ** 2.4);
      const y = h + h * 0.9 * u ** 3;
      const b = pos.length / 3;
      for (const [dz, dy] of [[0.035, -0.05], [0.035, 0.04], [-0.05, 0.04], [-0.05, -0.05]]) pos.push(x, y + dy, s * (z + dz));
      if (i === 1) continue;
      for (let k = 0; k < 4; k++) {
        const [p, q, r, t] = [b - 4 + k, b - 4 + ((k + 1) % 4), b + ((k + 1) % 4), b + k];
        if (s > 0) idx.push(p, t, r, p, r, q);
        else idx.push(p, r, t, p, q, r);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const f = g.toNonIndexed();
  f.computeVertexNormals();
  return f;
}

/** 一段由粗到细的弯管（龙颈、龙尾）：pts 是中线（局部，米），r0 → r1 是两头的半径 */
function taperTube(pts, r0, r1) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const TS = 20;
  const RS = 8;
  const g = new THREE.TubeGeometry(curve, TS, 1, RS, false);
  const p = g.attributes.position;
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= TS; i++) {
    const t = i / TS;
    curve.getPointAt(t, c);
    const r = r0 + (r1 - r0) * t;
    for (let j = 0; j <= RS; j++) {
      const k = i * (RS + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

/** 龙首、龙尾：船头一道 S 形昂起的龙颈、往前探的龙头（张口、两角、须），船尾一道往上卷的龙尾。s 是缩放，st 是龙尾的 */
function dragon(c, pieces, len, h, s, o, st = s, body = null) {
  const go = { mat: 'gold', ...o };
  const bo = body ? { mat: 'boatScale', tint: body, ...o } : go; // 龙颈、龙尾：小龙舟和船身一色
  const neck = pieces.geo('fu-dragon-neck', () => taperTube([[0, 0, 0], [0.45, 0.55, 0], [0.55, 1.3, 0], [0.4, 1.9, 0], [0.75, 2.35, 0]], 0.34, 0.2));
  const tail = pieces.geo('fu-dragon-tail', () => taperTube([[0, 0, 0], [-0.55, 0.45, 0], [-0.85, 1.3, 0], [-0.65, 2.0, 0], [-0.2, 2.3, 0], [0.05, 2.0, 0]], 0.3, 0.05));
  const x0 = len / 2 - 0.5 * s;
  const y0 = h * 1.7;
  c.add(neck, { x: x0, y: y0, s, ...bo });
  c.at({ x: x0 + 0.75 * s, y: y0 + 2.35 * s }, (q) => {
    q.box(0.95 * s, 0.42 * s, 0.42 * s, { x: 0.35 * s, y: -0.05 * s, rz: -0.12, ...go, plain: true }); // 上颚
    q.box(0.8 * s, 0.12 * s, 0.34 * s, { x: 0.38 * s, y: -0.3 * s, rz: 0.25, ...go, plain: true }); // 下颚（张着）
    for (const z of [-1, 1]) {
      q.box(0.7 * s, 0.09 * s, 0.09 * s, { x: -0.3 * s, y: 0.32 * s, z: z * 0.14 * s, rz: -0.55, ...go, plain: true, noShadow: true }); // 角
      q.box(0.5 * s, 0.05 * s, 0.05 * s, { x: 0.55 * s, y: -0.42 * s, z: z * 0.1 * s, rz: 0.5, ...go, plain: true, noShadow: true }); // 须
    }
    q.box(0.16 * s, 0.16 * s, 0.46 * s, { x: 0.22 * s, y: 0.16 * s, mat: 'wood', ...o, plain: true, noShadow: true }); // 眼
  });
  c.add(tail, { x: -(len / 2 - 0.5 * st), y: y0, s: st, ...bo });
}

// 竞渡的小龙舟（照《五月竞舟》）：[船身的颜色, 布棚的颜色]
const RACE = [
  [new THREE.Color(0.05, 0.13, 0.33), new THREE.Color(0.3, 0.44, 0.35)],
  [new THREE.Color(0.3, 0.26, 0.07), new THREE.Color(0.54, 0.31, 0.24)],
  [new THREE.Color(0.4, 0.07, 0.045), new THREE.Color(0.5, 0.45, 0.31)],
  [new THREE.Color(0.05, 0.23, 0.21), new THREE.Color(0.52, 0.33, 0.27)],
];
const RED = new THREE.Color(0.5, 0.05, 0.035);
/** 一条长幡：从横杆上垂下来的一长条布，越往下摆得越开；红边、米白的心子，外侧一溜绿牙子，底下剪成燕尾。原点在上端靠杆的一角 */
function bannerGeometry(s) {
  const [W, L, NU, NV] = [0.42, 2.1, 7, 24];
  const pos = [];
  const col = [];
  const P = (u, v) => {
    // 底边剪成燕尾：当中短、两边长
    const y = v * (L - (1 - Math.abs(2 * u - 1)) * 0.34 * v ** 3);
    const sway = 0.16 * v ** 1.6;
    return [u * W * (1 - 0.12 * v) + sway * (0.5 + 0.5 * Math.sin(v * 5 + s)), -y, 0.09 * v * Math.sin(v * 9 + u * 1.6 + s * 0.8) + 0.02 * Math.sin(u * 7 + v * 4)];
  };
  const tri = (a, b, c, k) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...b); // 两面都看得见
    for (let i = 0; i < 6; i++) col.push(...k);
  };
  const [red, white, green] = [[0.42, 0.04, 0.03], [0.62, 0.55, 0.4], [0.07, 0.26, 0.15]];
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const [a, b, c, d] = [P(i / NU, j / NV), P((i + 1) / NU, j / NV), P((i + 1) / NU, (j + 1) / NV), P(i / NU, (j + 1) / NV)];
    const k = i === 0 || i === NU - 1 || j < 1 || j > NV - 4 ? red : white;
    tri(a, d, c, k);
    tri(a, c, b, k);
  }
  for (let j = 1; j < NV - 1; j++) {
    const [a, b] = [P(1, j / NV), P(1, (j + 1) / NV)];
    tri(a, b, [(a[0] + b[0]) / 2 + 0.07, (a[1] + b[1]) / 2 - 0.03, (a[2] + b[2]) / 2], green);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.userData.whole = true; // 薄布两面贴在一起，不能精简
  return g;
}
/** 小龙舟上的布棚和旗幡伞盖；原点在甲板正中 */
function awning(q, pieces, cloth, o) {
  const L = 5.8;
  const D = 1.5;
  const H = 1.75;
  const n = { ...o, noShadow: true };
  for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) q.box(0.055, H, 0.055, { x: -L / 2 + 0.08 + (i / 5) * (L - 0.16), z: s * (D / 2 - 0.16), mat: 'wood', plain: true, ...o });
  // 棚顶：当中略鼓的一张布，四边垂下一圈牙子边
  q.add(pieces.geo('fu-race-awning', () => {
    const NX = 24;
    const g = new THREE.BoxGeometry(L, 0.03, D, NX, 1, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = (2 * p.getX(i)) / L;
      const v = (2 * p.getZ(i)) / D;
      p.setY(i, p.getY(i) + 0.13 * (1 - v * v) - 0.025 * Math.cos(u * Math.PI * 5) * (1 - v * v * 0.5));
    }
    g.deleteAttribute('uv');
    g.computeVertexNormals();
    return g;
  }), { y: H, mat: 'dougong', tint: cloth, ...o });
  q.add(pieces.geo('fu-race-fringe', () => {
    const parts = [];
    const strip = (len, turn, off) => {
      const k = Math.round(len / 0.29);
      const sh = new THREE.Shape();
      sh.moveTo(-len / 2, 0.05);
      for (let i = 0; i < k; i++) {
        const x = -len / 2 + (i / k) * len;
        sh.lineTo(x, -0.1);
        sh.quadraticCurveTo(x + len / k / 2, -0.32, x + len / k, -0.1);
      }
      sh.lineTo(len / 2, 0.05);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.015, bevelEnabled: false, curveSegments: 4 });
      g.translate(0, 0, off);
      if (turn) g.rotateY(Math.PI / 2);
      parts.push(g);
    };
    for (const s of [-1, 1]) strip(L, false, s * (D / 2) - 0.007);
    for (const s of [-1, 1]) strip(D, true, s * (L / 2) - 0.007);
    return merge(parts);
  }), { y: H, mat: 'dougong', tint: RED, ...n });
  // 棚上两排小红旗
  const poles = [];
  const flags = [];
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
    const x = -L / 2 + 0.5 + i * 0.72;
    poles.push(new THREE.CylinderGeometry(0.012, 0.012, 0.75, 5).translate(x, 0.37, s * 0.5));
    const f = new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [0.42, 0.1], [0, 0.24]].map((v) => new THREE.Vector2(...v))), { depth: 0.012, bevelEnabled: false });
    flags.push(f.translate(0.01, 0.5, -0.006).rotateY(0.35 * s + i * 0.12).translate(x, 0, s * 0.5));
  }
  q.add(pieces.geo('fu-race-flagpoles', () => merge(poles)), { y: H + 0.05, mat: 'wood', ...n });
  q.add(pieces.geo('fu-race-flags', () => merge(flags)), { y: H + 0.05, mat: 'dougong', tint: RED, ...n });
  // 船头一侧：一根高杆挑着伞盖，顶上一簇翎子
  q.at({ x: L / 2 - 0.9 }, (u) => {
    u.box(0.05, 4.1, 0.05, { mat: 'wood', plain: true, ...o });
    u.add(pieces.geo('fu-race-umbrella', () => merge([
      new THREE.CylinderGeometry(0.42, 0.46, 0.34, 14, 1, true),
      new THREE.ConeGeometry(0.5, 0.2, 14).translate(0, 0.27, 0),
    ])), { y: 3.6, mat: 'dougong', tint: RED, ...n });
    u.add(pieces.geo('fu-race-umbrella2', () => new THREE.CylinderGeometry(0.47, 0.48, 0.1, 14, 1, true).deleteAttribute('uv')), { y: 3.45, mat: 'gold', ...n });
    u.add(pieces.geo('fu-race-plume', () => merge([0, 1, 2, 3, 4].map((k) => new THREE.ConeGeometry(0.03, 0.75, 5).translate(0, 0.36, 0).rotateZ(-0.15 - k * 0.12)))), { y: 3.95, mat: 'dougong', tint: LV, ...n });
  });
  // 船尾一侧：一对长幡，红边白心
  q.at({ x: -L / 2 + 0.7 }, (u) => {
    for (const s of [-1, 1]) {
      u.box(0.05, 3.9, 0.05, { z: s * 0.3, mat: 'wood', plain: true, ...o });
      u.box(0.5, 0.035, 0.035, { x: 0.24, y: 3.78, z: s * 0.3, mat: 'wood', plain: true, ...n }); // 挑幡的横杆
      u.add(pieces.geo(`fu-race-banner${s}`, () => bannerGeometry(s)), { x: 0.03, y: 3.78, z: s * 0.3, mat: 'dougongC', ...n });
    }
  });
}

/** 木板卷棚顶：一张拱起来的薄板，每隔半米一道压条，檐口一圈挂檐板。w 沿船长，d 横着船；原点在檐口高 */
function boardRoof(w, d, rise) {
  const N = 12;
  const arc = (r0, r1, x0, x1) => {
    // 截面是一段拱：从 z = -d/2 到 d/2，下皮 r0、上皮 r1（相对拱线的高）
    const sh = new THREE.Shape();
    const at = (i, r) => {
      const z = -d / 2 + (i / N) * d;
      return [z, rise * (1 - ((2 * z) / d) ** 2) + r];
    };
    sh.moveTo(...at(0, r0));
    for (let i = 1; i <= N; i++) sh.lineTo(...at(i, r0));
    for (let i = N; i >= 0; i--) sh.lineTo(...at(i, r1));
    const g = new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    g.translate(x0, 0, 0);
    return g;
  };
  const parts = [arc(0, 0.07, -w / 2, w / 2)];
  const n = Math.max(2, Math.round(w / 0.55));
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + 0.05 + (i / n) * (w - 0.1);
    parts.push(arc(0.07, 0.11, x - 0.045, x + 0.045));
  }
  const g = merge(parts);
  g.deleteAttribute('uv');
  return g;
}

/**
 * 船舱：两排方柱，柱间下面槛板、上面棂窗，两头敞着；上面一张木板卷棚顶。
 * 原点在舱底正中，长向沿 x。roofMat 舱顶的油饰；flat = 不起拱（上面还有一层，顶就是上一层的楼板）
 */
function cabin(q, pieces, { bays, D, colH, roofMat, flat = false, o }) {
  const p = { plain: true, ...o };
  const W = bays.reduce((a, c) => a + c, 0);
  q.box(W + 0.16, 0.1, D + 0.16, { mat: 'woodBare', ...p });
  const hw = colH - 0.75 - 0.18; // 窗顶到檐下的绿枋，不留缝
  const hq = Math.max(0.5, Math.round(hw * 4) / 4);
  let x = -W / 2;
  for (let i = 0; i <= bays.length; i++) {
    for (const s of [-1, 1]) q.box(0.15, colH, 0.15, { x, y: 0.1, z: (s * D) / 2, mat: 'wood', ...p });
    if (i === bays.length) break;
    const w = bays[i] - 0.15;
    const xc = x + bays[i] / 2;
    const n = Math.max(2, Math.round(w / 0.8));
    for (const s of [-1, 1]) {
      const z = (s * D) / 2;
      q.box(w, 0.65, 0.07, { x: xc, y: 0.1, z, mat: 'wood', ...p });
      q.add(pieces.geo(`jz-lat-${n}-${hq}-1-1`, () => latticePanel(1, hq, n, 1, 1)), { x: xc, y: 0.75, z: z + s * 0.02, ry: s > 0 ? 0 : Math.PI, sx: w, sy: hw / hq, mat: 'lattice', ...o, noShadow: true });
      q.box(w, hw, 0.03, { x: xc, y: 0.75, z: z - s * 0.03, mat: 'glass', ...p, noShadow: true });
    }
    x += bays[i];
  }
  // 檐下一圈绿枋，压一道金线
  for (const s of [-1, 1]) {
    q.box(W + 0.16, 0.3, 0.18, { y: 0.1 + colH - 0.3, z: (s * D) / 2, mat: 'dougong', tint: LV, ...p, noShadow: true });
    q.box(W + 0.18, 0.04, 0.2, { y: 0.1 + colH - 0.3, z: (s * D) / 2, mat: 'gold', ...p, noShadow: true });
    q.box(0.18, 0.3, D, { x: (s * W) / 2, y: 0.1 + colH - 0.3, mat: 'dougong', tint: LV, ...p, noShadow: true });
  }
  const y = 0.1 + colH;
  const w = W + 0.9;
  const d = D + 0.8;
  if (flat) q.box(w, 0.1, d, { y, mat: 'woodBare', ...p });
  else {
    const rise = D * 0.17;
    q.add(pieces.geo(`fu-boatroof-${w.toFixed(1)}-${d.toFixed(1)}`, () => boardRoof(w, d, rise)), { y: y - rise * (1 - (D / d) ** 2) + 0.02, mat: roofMat, ...o });
    // 舱顶两头的山花板：补上拱顶和枋子之间那一弯
    const gEnd = pieces.geo(`fu-boatgable-${D}`, () => {
      const top = [];
      for (let i = 0; i <= 10; i++) {
        const z = D / 2 - (i / 10) * D;
        top.push(new THREE.Vector2(z, rise * ((D / d) ** 2 - ((2 * z) / d) ** 2) + 0.03));
      }
      const g = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-D / 2, -0.04), new THREE.Vector2(D / 2, -0.04), ...top]), { depth: 0.05, bevelEnabled: false });
      g.rotateY(Math.PI / 2);
      g.translate(-0.025, 0, 0);
      g.deleteAttribute('uv');
      return g;
    });
    for (const s of [-1, 1]) q.add(gEnd, { x: (s * W) / 2, y, mat: 'wood', ...o, noShadow: true });
  }
  for (const s of [-1, 1]) q.box(w, 0.13, 0.05, { y: y - (flat ? 0.06 : 0.09 + D * 0.17 * (1 - (D / d) ** 2)), z: (s * d) / 2, mat: roofMat, ...p, noShadow: true }); // 挂檐板
  return y + 0.1;
}

/** 一只船。kind：'royal' 御舟、'race' 竞渡的小龙舟、'barge' 画舫 */
function boat(b, pieces, x, z, ry, kind, o, color = 0) {
  const spec = { royal: [21, 5.2, 1.5], race: [12, 1.4, 0.6], barge: [12, 3.4, 1.0] }[kind];
  const [len, w, h] = spec;
  const draft = h * 0.45;
  b.at({ x, y: F.waterY - draft, z, ry }, (c) => {
    c.add(pieces.geo(`fu-hull-${kind}`, () => hullGeometry(len, w, h, 'hull')), kind === 'race' ? { mat: 'boatScale', tint: RACE[color][0], ...o } : { mat: 'wood', ...o });
    // 甲板（本色的木板）、舷边一道金线
    c.add(pieces.geo(`fu-deck-${kind}`, () => hullGeometry(len, w, h, 'deck')), { mat: 'woodBare', ...o });
    c.add(pieces.geo(`fu-sheer-${kind}`, () => sheerGeometry(len, w, h)), { mat: 'gold', ...o, noShadow: true });
    if (kind === 'royal') {
      dragon(c, pieces, len, h, 1.25, o);
      // 两层舱楼：楼下五间，顶上一圈栏杆；楼上三间，黄油的卷棚顶
      c.at({ x: -0.6, y: h + 0.08 }, (q) => {
        const y1 = cabin(q, pieces, { bays: [1.8, 2.0, 2.4, 2.0, 1.8], D: 3.4, colH: 2.3, roofMat: 'paintYellow', flat: true, o });
        q.at({ y: y1 }, (u) => {
          balustrade(u, 10.5, 3.9, { group: o.group, h: 0.8 });
          cabin(u, pieces, { bays: [2.0, 2.4, 2.0], D: 2.5, colH: 2.1, roofMat: 'paintYellow', o });
        });
      });
      // 船头一面黄旗
      c.box(0.12, 5.5, 0.12, { x: len / 2 - 3.2, y: h, mat: 'wood', plain: true, ...o });
      c.box(1.6, 1.1, 0.04, { x: len / 2 - 2.4, y: h + 4.2, mat: 'paintYellow', plain: true, ...o, noShadow: true });
    } else if (kind === 'race') {
      dragon(c, pieces, len, h, 0.82, o, 0.86, RACE[color][0]);
      // 舱面一排坐板
      for (let i = 0; i < 8; i++) c.box(0.2, 0.06, w * 0.8, { x: -len * 0.24 + i * len * 0.07, y: h + 0.16, mat: 'woodBare', plain: true, ...o, noShadow: true });
      c.at({ y: h - 0.05 }, (q) => awning(q, pieces, RACE[color][1], o));
    } else {
      // 画舫：船上一座卷棚小舱，前后敞着，顶是刷过桐油的木板
      c.at({ x: -0.3, y: h + 0.08 }, (q) => cabin(q, pieces, { bays: [2.0, 2.4, 2.0], D: 2.3, colH: 2.1, roofMat: 'woodBare', o }));
    }
  });
}

export const boats = {
  name: 'boats',
  build(pieces) {
    pieces.phase('fuBoat', 0.5, 0.82);
    pieces.phase('fuBoat-roof', 0.6, 0.9);
    const o = { group: 'fuBoat', fate: 'rise' };
    const bw = new Builder(pieces, { mat: 'wood', ...o, region: 'fuW', seed: 4601 });
    // 望瀛洲前：御舟顺着岸泊着，四只竞渡的小龙舟一字排开
    boat(bw, pieces, -953, 296, Math.PI / 2, 'royal', { ...o, region: 'fuW' });
    for (let i = 0; i < 4; i++) boat(bw, pieces, -957 + i * 5.5, 336 + (i % 2) * 2, Math.PI / 2, 'race', { ...o, region: 'fuW' }, i);
    // 蓬岛瑶台南面码头、方壶胜境前各一只画舫
    const bp = new Builder(pieces, { mat: 'wood', ...o, region: 'fuPd', seed: 4602 });
    boat(bp, pieces, -704, 489, 0.05, 'barge', { ...o, region: 'fuPd' });
    const bf = new Builder(pieces, { mat: 'wood', ...o, region: 'fuFhW', seed: 4603 });
    boat(bf, pieces, -548, 104, -0.3, 'barge', { ...o, region: 'fuFhW' });
  },
};
