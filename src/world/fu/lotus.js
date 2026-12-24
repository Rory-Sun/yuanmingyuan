import * as THREE from 'three';
import { RNG } from '../../lib/rng.js';
import { F } from './layout.js';

/**
 * 今天的荷：方壶胜境那片湖湾里满是荷（夏季卫星影像上一片），福海沿岸几处也有。今天这一侧是深秋：
 * 浮在水上的、擎出水面的荷叶（叶面有一道道叶脉、浅色的叶心，不少焦了边、破了洞），倒伏的枯荷、莲蓬、折断的荷梗。
 * 荷叶一次绘制画完（四种叶面拼在一张贴图里，按实例挑），荷梗、莲蓬各一次。复原开始后沉下去（清代的画上这一带是开阔的水面）。
 * 别的景区里盛时也种荷的几处（曲院风荷、濂溪乐处、廓然大公），复原后换成夏天的一片：叶子全绿、挺得高、开着花（lotusField 的 summer）。
 * 哪一片荷有多密、枯了几成，都是照"深秋的荷塘"的样子布的，不是哪一天的实况。
 */
const inPoly = (pts, x, z) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i];
    const [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
// 水里的台基跟前不长（台基四周留一两米水面）
const KEEP = [
  [-546, 37, -508, 87],
  [-579, 36, -558, 72],
];
const nearEast = (x, z) => Math.hypot(x + 492, z - 50) < 10.5;
// 福海沿岸的几片（位置示意）
const PATCHES = [
  [-935, 640, -885, 725],
  [-575, 655, -505, 712],
  [-905, 184, -845, 215],
];

/**
 * 叶面贴图：2 × 2 四种 —— 0 还绿着的、1 焦了边的、2 破了几个洞的、3 枯透了的。
 * 颜色是乘在每片叶子自己的颜色上的（叶心最亮、叶脉略亮、叶缘略暗）；圆外和破洞透明（alphaTest 裁掉）。
 */
function leafTexture() {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S * 2;
  const g = cv.getContext('2d');
  const rng = new RNG(4407);
  const NOTCH = 0.07;
  for (let v = 0; v < 4; v++) {
    const ox = (v % 2) * S;
    const oy = Math.floor(v / 2) * S;
    const cx = ox + S / 2;
    const cy = oy + S / 2;
    const R = S / 2 - 3;
    g.save();
    g.beginPath();
    g.moveTo(cx, cy);
    // 叶缘不是正圆：一圈小起伏
    for (let k = 0; k <= 72; k++) {
      const a = NOTCH + (k / 72) * (Math.PI * 2 - NOTCH * 2);
      const r = R * (0.96 + 0.04 * Math.sin(a * 9 + v) + rng.range(-0.012, 0.012));
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.closePath();
    g.clip();
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R);
    const dry = v === 3;
    gr.addColorStop(0, dry ? '#c8b494' : '#fffbe0');
    gr.addColorStop(0.07, dry ? '#b49a78' : '#e6ecd4');
    gr.addColorStop(0.16, dry ? '#a48a68' : '#c4c8bc');
    gr.addColorStop(0.75, dry ? '#987e5c' : '#b4b8ae');
    gr.addColorStop(1, dry ? '#6e5638' : '#8e968a');
    g.fillStyle = gr;
    g.fillRect(ox, oy, S, S);
    // 斑驳：深浅不一的小块
    for (let k = 0; k < 90; k++) {
      const a = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(rng.next()) * R;
      g.fillStyle = `rgba(${dry ? '60,40,20' : '70,80,60'},${rng.range(0.04, 0.12)})`;
      g.beginPath();
      g.ellipse(cx + Math.cos(a) * r, cy + Math.sin(a) * r, rng.range(4, 16), rng.range(3, 10), rng.range(0, 3), 0, Math.PI * 2);
      g.fill();
    }
    // 叶脉：从叶心放射出去，到外圈分成两叉
    const nV = 19;
    g.strokeStyle = dry ? 'rgba(70,50,30,0.55)' : 'rgba(235,240,220,0.55)';
    g.lineCap = 'round';
    for (let k = 0; k < nV; k++) {
      const a = NOTCH + ((k + 0.5) / nV) * (Math.PI * 2 - NOTCH * 2);
      const r0 = R * 0.07;
      const r1 = R * 0.62;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      g.stroke();
      g.lineWidth = 1.4;
      for (const s of [-1, 1]) {
        const b = a + s * 0.07;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        g.lineTo(cx + Math.cos(b) * R * 0.97, cy + Math.sin(b) * R * 0.97);
        g.stroke();
      }
    }
    // 叶心一圈浅色
    g.fillStyle = dry ? 'rgba(200,180,150,0.6)' : 'rgba(255,252,225,0.75)';
    g.beginPath();
    g.arc(cx, cy, R * 0.06, 0, Math.PI * 2);
    g.fill();
    // 焦边：沿叶缘一段段褐色，往里参差
    if (v === 1 || v === 2 || v === 3) {
      const n = v === 1 ? 26 : 12;
      for (let k = 0; k < n; k++) {
        const a = rng.range(0, Math.PI * 2);
        const d = rng.range(0.1, v === 1 ? 0.32 : 0.2) * R;
        g.fillStyle = `rgba(${v === 3 ? '50,34,18' : '112,78,40'},${rng.range(0.55, 0.85)})`;
        g.beginPath();
        g.ellipse(cx + Math.cos(a) * R, cy + Math.sin(a) * R, d, d * rng.range(1.2, 2.4), a, 0, Math.PI * 2);
        g.fill();
      }
    }
    // 破洞（褐色的一圈边）、叶缘的缺口
    if (v === 2 || v === 3) {
      const holes = [];
      for (let k = 0; k < (v === 2 ? 7 : 10); k++) {
        const a = rng.range(0, Math.PI * 2);
        const r = rng.range(0.35, 0.92) * R;
        holes.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, rng.range(4, r > 0.85 * R ? 22 : 11)]);
      }
      g.fillStyle = 'rgba(90,60,30,0.8)';
      for (const [x, y, r] of holes) {
        g.beginPath();
        g.arc(x, y, r + 3, 0, Math.PI * 2);
        g.fill();
      }
      g.globalCompositeOperation = 'destination-out';
      for (const [x, y, r] of holes) {
        g.beginPath();
        g.ellipse(x, y, r, r * rng.range(0.6, 1), rng.range(0, 3), 0, Math.PI * 2);
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * 一片叶：半径 0.5，四圈、28 瓣，叶缘起伏、比叶心高（实例在 y 上缩放：浮叶压平、擎叶留着）。
 * crumple：枯荷 —— 叶缘参差缩进、一道道皱褶、沿一条线对折起来（翻过来挂在梗上）
 */
function leafGeometry(crumple = 0) {
  const rr0 = new RNG(4411 + crumple);
  const bite = Array.from({ length: 29 }, () => rr0.range(0, 1));
  // 叶脉、焦边都在贴图上，网格只管叶面的碗形和起伏：浮叶两圈十八瓣（一万多片叶子，三角面要省），枯叶三圈二十瓣（要折皱）
  const NR = crumple ? 3 : 2;
  const NA = crumple ? 20 : 18;
  const GAP = 0.07;
  const pos = [0, 0, 0];
  const uv = [0.5, 0.5];
  for (let r = 1; r <= NR; r++) {
    const rr = (r / NR) * 0.5;
    const k = (rr / 0.5) ** 2;
    for (let a = 0; a <= NA; a++) {
      const ang = GAP + (a / NA) * (Math.PI * 2 - GAP * 2);
      const ux = Math.cos(ang) * rr;
      const uz = Math.sin(ang) * rr;
      if (!crumple) {
        pos.push(ux, k * 0.16 + Math.sin(ang * 7 + r * 1.3) * 0.014 * k, uz);
      } else {
        const sh = 1 - 0.3 * k * bite[a];
        const x = ux * sh;
        const z = uz * sh * (1 - 0.5 * k);
        pos.push(x, k * 0.2 + Math.sin(ang * 6 + crumple) * 0.06 * k + (bite[(a + 7) % 29] - 0.5) * 0.06 * k + Math.abs(uz) * 0.35 * k, z);
      }
      uv.push(0.5 + ux, 0.5 - uz);
    }
  }
  const idx = [];
  for (let a = 0; a < NA; a++) idx.push(0, 1 + a + 1, 1 + a);
  for (let r = 1; r < NR; r++) {
    const o0 = 1 + (r - 1) * (NA + 1);
    const o1 = 1 + r * (NA + 1);
    for (let a = 0; a < NA; a++) idx.push(o0 + a, o0 + a + 1, o1 + a + 1, o0 + a, o1 + a + 1, o1 + a);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function makeLotus() {
  const rng = new RNG(4401);
  const pts = [];
  const tryPut = (x, z) => {
    if (KEEP.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1) || nearEast(x, z)) return;
    pts.push([x, z]);
  };
  for (let i = 0; i < 26000; i++) {
    const x = rng.range(-606, -452);
    const z = rng.range(36, 175);
    if (inPoly(F.bay, x, z) && inPoly(F.bay, x + 2, z) && inPoly(F.bay, x - 2, z) && inPoly(F.bay, x, z + 2) && inPoly(F.bay, x, z - 2)) tryPut(x, z);
  }
  for (const [x0, z0, x1, z1] of PATCHES) {
    for (let i = 0; i < 900; i++) {
      const x = rng.range(x0, x1);
      const z = rng.range(z0, z1);
      // 一片片的，边缘稀
      const u = Math.hypot((x - (x0 + x1) / 2) / ((x1 - x0) / 2), (z - (z0 + z1) / 2) / ((z1 - z0) / 2));
      if (u > 1 || rng.next() < u * u) continue;
      if (inPoly(F.lake, x, z) && inPoly(F.lake, x + 3, z) && inPoly(F.lake, x - 3, z) && inPoly(F.lake, x, z + 3) && inPoly(F.lake, x, z - 3)) tryPut(x, z);
    }
  }
  return lotusField(pts, F.waterY, rng);
}

/** 荷花：三圈花瓣（外圈张开、里圈拢着）围着一只嫩莲蓬。直径约 1，用的时候缩放；顶点色从瓣根的白到瓣尖的粉 */
function flowerGeometry() {
  const pos = [];
  const col = [];
  const idx = [];
  const petal = (a, open, len, w, tip) => {
    // 一瓣：沿长向三段，当中宽、两头收；往里弯成勺子
    const o = pos.length / 3;
    const rows = [[0, 0.25], [0.4, 1], [0.78, 0.78], [1, 0.06]];
    for (const [t, k] of rows) {
      const tilt = open * (0.55 + 0.45 * (1 - t)); // 越到瓣尖越往上拢
      const r = 0.05 + Math.sin(tilt) * len * t;
      const y = Math.cos(tilt) * len * t;
      for (const s of [-1, 0, 1]) {
        const side = s * w * k;
        const cup = (1 - Math.abs(s)) * 0.045 * k; // 瓣心往外凹一点
        const rr = r + cup;
        pos.push(Math.cos(a) * rr - Math.sin(a) * side, y - cup * 0.4, Math.sin(a) * rr + Math.cos(a) * side);
        const m = Math.min(1, 0.12 + tip * t ** 1.4);
        col.push(1, 1 - 0.62 * m, 1 - 0.42 * m);
      }
    }
    for (let r = 0; r < 3; r++) for (let s = 0; s < 2; s++) {
      const p = o + r * 3 + s;
      idx.push(p, p + 3, p + 1, p + 1, p + 3, p + 4);
    }
  };
  for (let k = 0; k < 7; k++) petal((k / 7) * Math.PI * 2, 1.35, 0.5, 0.15, 0.75);
  for (let k = 0; k < 6; k++) petal(((k + 0.5) / 6) * Math.PI * 2, 0.85, 0.48, 0.145, 0.9);
  for (let k = 0; k < 5; k++) petal(((k + 0.2) / 5) * Math.PI * 2, 0.4, 0.4, 0.12, 1);
  const o = pos.length / 3; // 莲蓬
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    pos.push(Math.cos(a) * 0.09, 0.17, Math.sin(a) * 0.09);
    col.push(0.72, 0.62, 0.14);
  }
  for (let k = 1; k < 5; k++) idx.push(o, o + k + 1, o + k);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 今天这一片：复原开始就沉下去 */
export function sinkAutumn(mesh, p) {
  const k = Math.min(1, Math.max(0, (p - 0.04) / 0.18));
  mesh.visible = k < 1;
  mesh.position.y = -1.6 * k;
}
/** 盛时这一片：从水里长上来 */
export function riseSummer(mesh, p) {
  const k = Math.min(1, Math.max(0, (p - 0.3) / 0.22));
  mesh.visible = k > 0;
  mesh.position.y = -1.9 * (1 - k);
}

/**
 * 在给定的点位上铺一片荷（长春园等处也用）：pts = [[x, z], ...]，y0 = 水面高。
 * 缺省是深秋的（今天）；summer = 盛时那一侧的夏天：叶子都绿着，开着花 —— 树是夏天的树，荷也得是夏天的荷。
 * 花是粉红的：乾隆咏曲院风荷"红衣印波，长虹摇影"
 */
export function lotusField(pts, y0, rng, summer = false) {
  const up = new THREE.Vector3(0, 1, 0);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const qy = new THREE.Quaternion();
  const qt = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v3 = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const col = new THREE.Color();
  const leaves = []; // [pos, quat, scale, 种类, 颜色]
  const stalks = []; // [底, 顶, 颜色]
  const pods = []; // [顶, 方向]
  // 一根梗：从水下斜着伸到 top；返回梗顶
  const stalk = (x, z, h, lean, dirA, c) => {
    const top = new THREE.Vector3(x + Math.cos(dirA) * lean * h, y0 + h, z + Math.sin(dirA) * lean * h);
    stalks.push([new THREE.Vector3(x, y0 - 0.3, z), top, c]);
    return top;
  };
  const green = () => col.setHSL(rng.range(0.19, 0.27), rng.range(0.3, 0.5), rng.range(0.1, 0.19)).clone();
  const yellowing = () => col.setHSL(rng.range(0.11, 0.18), rng.range(0.3, 0.5), rng.range(0.1, 0.2)).clone();
  const brown = () => col.setHSL(rng.range(0.06, 0.1), rng.range(0.25, 0.45), rng.range(0.08, 0.15)).clone();
  const stem = () => col.setHSL(rng.range(0.06, 0.12), rng.range(0.25, 0.4), rng.range(0.03, 0.06)).clone();
  const flowers = []; // [位置, 朝向, 大小, 颜色]
  const fresh = () => col.setHSL(rng.range(0.27, 0.345), rng.range(0.34, 0.5), rng.range(0.1, 0.2)).clone();
  const freshStem = () => col.setHSL(rng.range(0.22, 0.3), 0.4, rng.range(0.05, 0.09)).clone();
  for (const [x, z] of summer ? pts : []) {
    const r = rng.next();
    const a = rng.range(0, Math.PI * 2);
    const s = rng.range(0.55, 1.35);
    if (r < 0.46) {
      e.set(rng.range(-0.05, 0.05), a, rng.range(-0.05, 0.05));
      leaves.push([new THREE.Vector3(x, y0 + 0.02, z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(s, s * 0.2, s), 0, fresh()]);
    } else if (r < 0.91) {
      // 擎叶：比秋天的高、挺，叶面斜得少
      const top = stalk(x, z, rng.range(0.35, 1.3), rng.range(0, 0.12), rng.range(0, Math.PI * 2), freshStem());
      qy.setFromAxisAngle(up, a);
      e.set(rng.range(-0.32, 0.32), 0, rng.range(-0.32, 0.32));
      qt.setFromEuler(e);
      leaves.push([top.clone(), qt.clone().multiply(qy), new THREE.Vector3(s, s * rng.range(0.9, 1.4), s), 0, fresh()]);
    } else {
      // 花：高出叶面一头；三成是没开的（拢成一支），一成是白的
      const top = stalk(x, z, rng.range(1.0, 1.65), rng.range(0, 0.1), rng.range(0, Math.PI * 2), freshStem());
      const bud = rng.next() < 0.3;
      const w = bud ? rng.range(0.13, 0.17) : rng.range(0.27, 0.38);
      e.set(rng.range(-0.3, 0.3), a, rng.range(-0.3, 0.3));
      const pale = rng.next() < 0.1;
      col.setRGB(1, pale ? 1.7 : rng.range(0.82, 1.05), pale ? 1.35 : rng.range(0.86, 1.05));
      flowers.push([top, new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(w, bud ? w * 2.1 : w, w), col.clone()]);
    }
  }
  for (const [x, z] of summer ? [] : pts) {
    const r = rng.next();
    const a = rng.range(0, Math.PI * 2);
    const s = rng.range(0.55, 1.4);
    if (r < 0.56) {
      // 浮叶：贴着水面，压平
      const kind = rng.next() < 0.45 ? 0 : rng.next() < 0.6 ? 1 : 2;
      e.set(rng.range(-0.06, 0.06), a, rng.range(-0.06, 0.06));
      leaves.push([new THREE.Vector3(x, y0 + 0.02, z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(s, s * 0.22, s), kind, kind === 0 ? green() : yellowing()]);
    } else if (r < 0.84) {
      // 擎叶：一根梗托着，叶面像一只浅碗，被风吹得斜一点
      const h = rng.range(0.25, 1.2);
      const top = stalk(x, z, h, rng.range(0, 0.18), rng.range(0, Math.PI * 2), col.setHSL(rng.range(0.14, 0.22), 0.35, rng.range(0.035, 0.06)).clone());
      qy.setFromAxisAngle(up, a);
      e.set(rng.range(-0.45, 0.45), 0, rng.range(-0.45, 0.45));
      qt.setFromEuler(e);
      const kind = rng.next() < 0.4 ? 0 : rng.next() < 0.55 ? 1 : 2;
      leaves.push([top.clone(), qt.clone().multiply(qy), new THREE.Vector3(s, s * rng.range(0.9, 1.5), s), kind, kind === 0 ? green() : yellowing()]);
    } else if (r < 0.94) {
      // 枯荷：高梗顶上一片翻过来、垂下去的枯叶，梗也歪着
      const h = rng.range(0.5, 1.35);
      const top = stalk(x, z, h, rng.range(0.1, 0.45), rng.range(0, Math.PI * 2), stem());
      qy.setFromAxisAngle(up, a);
      e.set(Math.PI + rng.range(-1.1, 1.1), 0, rng.range(-1.1, 1.1));
      qt.setFromEuler(e);
      const w = s * rng.range(0.55, 0.85);
      leaves.push([top.clone(), qt.clone().multiply(qy), new THREE.Vector3(w, w * rng.range(0.8, 1.6), w), 3, brown()]);
    } else if (r < 0.975) {
      // 莲蓬：梗顶上一只，多半低着头
      const h = rng.range(0.45, 1.2);
      const top = stalk(x, z, h, rng.range(0.05, 0.3), rng.range(0, Math.PI * 2), stem());
      const tilt = rng.range(0.3, 1.6);
      const ta = rng.range(0, Math.PI * 2);
      pods.push([top, new THREE.Vector3(Math.cos(ta) * Math.sin(tilt), Math.cos(tilt), Math.sin(ta) * Math.sin(tilt))]);
    } else {
      // 折断的荷梗：下半截立着，上半截折过去
      const h = rng.range(0.3, 0.9);
      const top = stalk(x, z, h, rng.range(0, 0.15), rng.range(0, Math.PI * 2), stem());
      const ba = rng.range(0, Math.PI * 2);
      const bt = rng.range(1.1, 2.4);
      const len = rng.range(0.3, 0.8);
      const end = top.clone().add(new THREE.Vector3(Math.cos(ba) * Math.sin(bt) * len, Math.cos(bt) * len, Math.sin(ba) * Math.sin(bt) * len));
      end.y = Math.max(end.y, y0 + 0.02);
      stalks.push([top, end, stem()]);
    }
  }

  // ---- 荷叶 ----
  const OFF = [[0, 0.5], [0.5, 0.5], [0, 0], [0.5, 0]];
  const lm = new THREE.MeshStandardMaterial({ color: 0xffffff, map: leafTexture(), roughness: 0.6, side: THREE.DoubleSide, alphaTest: 0.5 });
  lm.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aVar;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vMapUv * 0.5 + aVar;');
  };
  lm.customProgramCacheKey = () => 'ymy-lotus-atlas';
  const leafMesh = (list, geo) => {
    const vars = new Float32Array(list.length * 2);
    list.forEach((l, i) => {
      vars[i * 2] = OFF[l[3]][0];
      vars[i * 2 + 1] = OFF[l[3]][1];
    });
    geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(vars, 2));
    const mesh = new THREE.InstancedMesh(geo, lm, list.length);
    list.forEach(([p, qq, s, , c], i) => {
      mesh.setMatrixAt(i, m.compose(p, qq, s));
      mesh.setColorAt(i, c);
    });
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    return mesh;
  };
  const lmesh = leafMesh(leaves.filter((l) => l[3] !== 3), leafGeometry());
  const dead = leaves.filter((l) => l[3] === 3);

  // ---- 荷梗（细的五棱柱，从水下斜着伸上来）----
  const sg = new THREE.CylinderGeometry(0.008, 0.013, 1, 5, 1, true).translate(0, 0.5, 0);
  const smesh = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), stalks.length);
  stalks.forEach(([a, b, c], i) => {
    v3.subVectors(b, a);
    const len = v3.length();
    q.setFromUnitVectors(up, v3.normalize());
    smesh.setMatrixAt(i, m.compose(a, q, sc.set(1, len, 1)));
    smesh.setColorAt(i, c);
  });
  smesh.computeBoundingSphere();

  // ---- 莲蓬：倒圆锥，顶面平 ----
  const pg = new THREE.CylinderGeometry(0.06, 0.022, 0.075, 10).translate(0, 0.0375, 0);
  const pmesh = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: 0x4a3520, roughness: 0.9 }), pods.length);
  pods.forEach(([p, d], i) => {
    q.setFromUnitVectors(up, d);
    const k = rng.range(0.8, 1.3);
    pmesh.setMatrixAt(i, m.compose(p, q, sc.set(k, k, k)));
  });
  pmesh.computeBoundingSphere();

  const g = new THREE.Group();
  g.add(lmesh, smesh);
  if (dead.length) g.add(leafMesh(dead, leafGeometry(1)));
  if (pods.length) g.add(pmesh);
  if (flowers.length) {
    const fmesh = new THREE.InstancedMesh(flowerGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), flowers.length);
    flowers.forEach(([p, qq, s, c], i) => {
      fmesh.setMatrixAt(i, m.compose(p, qq, s));
      fmesh.setColorAt(i, c);
    });
    fmesh.receiveShadow = true;
    fmesh.computeBoundingSphere();
    g.add(fmesh);
  }
  g.userData.counts = { leaves: leaves.length, stalks: stalks.length, pods: pods.length, flowers: flowers.length };
  return g;
}

export const lotus = {
  name: 'lotus',
  attach(group) {
    this.mesh = makeLotus();
    group.add(this.mesh);
  },
  setProgress(p) {
    if (this.mesh) sinkAutumn(this.mesh, p);
  },
};
