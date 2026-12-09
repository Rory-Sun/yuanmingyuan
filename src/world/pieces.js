import * as THREE from 'three';
import { RNG } from '../lib/rng.js';
import { chamferBox, triCount } from '../geo/kit.js';
import { getRevealDepthMaterial } from '../materials/patch.js';

/**
 * 构件系统 —— 整个"废墟 ↔ 复原"的核心。
 *
 * 场景里每一块石头、每一段檐口、每一片屋面都登记为一个"构件"，带两个姿态：
 *   复原姿态：它在乾隆年间建成时的位置；
 *   遗址姿态：它今天的命运 ——
 *     survive  幸存：至今仍立在原处（如大水法石龛、远瀛观残柱），只是风化、微倾；
 *     debris   散落：倒在附近的荒草里，复原时腾空飞回原位；
 *     rise     无存：木构、屋面、灰墙等早已荡然无存，复原时自下而上"生长"出来；
 *     pop      无存的小件：以流光凝聚的方式出现；
 *     rubble   只属于今天的碎石：复原时沉入地下消失。
 * 复原进度 p∈[0,1] 是唯一的输入：任何时刻的画面都由 p 唯一决定，所以时间轴可以任意拖动。
 */

const FATE = { survive: 0, debris: 1, rise: 2, pop: 3, rubble: 4 };
// Windows 上 Chrome、Edge、Firefox 都把 WebGL 翻成 Direct3D 11：标成"静态"的顶点缓冲区头一次画时要另建一份（一个零点二毫秒上下），
// 一个景区几百种构件、上千个缓冲区，头一帧光这一项就要多卡零点几秒；标成"动态"就没有这一步，实测每帧照样快（Iris Xe 上同一组机位前后差在误差以内）。
// 别的平台不一定是这样翻的，"动态"也可能让驱动把数据放到慢一点的地方 —— 那边照旧用"静态"
const DYN_GEO = typeof navigator !== 'undefined' && /Windows/.test(navigator.userAgent);

// 几个区各自的包围球（含散落的碎石和飞行途中的石块）
const REGIONS = {
  east: new THREE.Sphere(new THREE.Vector3(0, 8, 8), 112),
  west: new THREE.Sphere(new THREE.Vector3(-160, 8, 24.5), 98),
};

const _m = new THREE.Matrix4();
const _t = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _q2 = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

const smooth = (t) => t * t * (3 - 2 * t);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);

/**
 * 合并重复顶点并建立索引（全部属性都相同才算重复）。
 * 做的事和 three 的 mergeVertices 一样，但哈希用整数而不是拼字符串：全场一百多种几何体启动时都要过一遍，快出一秒来。
 */
function weld(g, tol = 1e-4) {
  const names = Object.keys(g.attributes);
  const arrs = names.map((n) => g.attributes[n].array);
  const sizes = names.map((n) => g.attributes[n].itemSize);
  const count = g.attributes.position.count;
  const stride = sizes.reduce((a, b) => a + b, 0);
  const inv = 1 / tol;
  // 每个顶点量化成一行整数
  const q = new Int32Array(count * stride);
  for (let a = 0, off = 0; a < arrs.length; off += sizes[a], a++) {
    const arr = arrs[a];
    const s = sizes[a];
    for (let i = 0; i < count; i++) for (let k = 0; k < s; k++) q[i * stride + off + k] = Math.round(arr[i * s + k] * inv);
  }
  const buckets = new Map();
  const remap = new Uint32Array(count);
  const keep = [];
  for (let i = 0; i < count; i++) {
    const o = i * stride;
    let h = 0;
    for (let k = 0; k < stride; k++) h = (Math.imul(h, 16777619) ^ q[o + k]) | 0;
    let found = -1;
    const list = buckets.get(h);
    if (list !== undefined) {
      for (let c = 0; c < list.length && found < 0; c++) {
        const p = list[c] * stride;
        let same = true;
        for (let k = 0; k < stride; k++) {
          if (q[o + k] !== q[p + k]) {
            same = false;
            break;
          }
        }
        if (same) found = list[c];
      }
    }
    if (found < 0) {
      remap[i] = keep.length;
      keep.push(i);
      if (list !== undefined) list.push(i);
      else buckets.set(h, [i]);
    } else remap[i] = remap[found];
  }
  const out = new THREE.BufferGeometry();
  for (let a = 0; a < names.length; a++) {
    const s = sizes[a];
    const src = arrs[a];
    const dst = new src.constructor(keep.length * s);
    for (let i = 0; i < keep.length; i++) for (let k = 0; k < s; k++) dst[i * s + k] = src[keep[i] * s + k];
    out.setAttribute(names[a], new THREE.BufferAttribute(dst, s));
  }
  out.setIndex(new THREE.BufferAttribute(keep.length > 65535 ? remap : new Uint16Array(remap), 1));
  return out;
}

/** 一块崩裂的碎石：把多面体压成近似方块再随机凹凸，平面着色 */
function brokenStone(seed) {
  const g = new THREE.IcosahedronGeometry(0.62, 1);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 7.1 + seed) * Math.sin(v.y * 5.3 + seed * 1.7) * Math.sin(v.z * 6.7 + seed * 0.3);
    const box = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
    v.multiplyScalar((0.5 / Math.max(0.2, box)) * 0.62 + 0.38); // 向立方体靠拢
    v.multiplyScalar(1 + n * 0.22);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

export class Pieces {
  constructor({ groundY = () => 0, seed = 2024 } = {}) {
    this.groundY = groundY;
    this.rng = new RNG(seed);
    this.geos = new Map();
    this.items = [];
    this.batches = [];
    this.zones = {};
    // 各组构件在复原进度上的出场时段
    this.phases = { default: [0.1, 0.8] };
    // 各组构件到乾隆四十八年时已经历的风化（0..0.9）：大水法落成于 1759 年，比远瀛观早二十多年
    this.keep = {};
    this.progress = -1;
    this.unitBox = this.geo('unit-box', () => chamferBox(1, 1, 1, 0.022));
    this.plainBox = this.geo('plain-box', () => new THREE.BoxGeometry(1, 1, 1).deleteAttribute('uv'));
  }

  /** 登记一种几何体（按 key 共享）。几何体会被移到自身包围盒中心，便于翻滚和散落。 */
  geo(key, factory) {
    let ref = this.geos.get(key);
    if (ref) return ref;
    // 合并重复顶点并建立索引：程序生成的几何体每个三角形各占三个顶点，
    // 合并后顶点着色器的工作量降到原来的三分之一左右（核显上这是主要开销）
    const t0 = performance.now();
    let g = factory();
    const t1 = performance.now();
    if (!g.index) g = weld(g);
    const t2 = performance.now();
    g.computeBoundingBox();
    const bb = g.boundingBox;
    const center = bb.getCenter(new THREE.Vector3());
    const half = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    g.translate(-center.x, -center.y, -center.z);
    const pos = g.attributes.position;
    const aH = new Float32Array(pos.count);
    const hy = Math.max(1e-4, half.y);
    for (let i = 0; i < pos.count; i++) aH[i] = (pos.getY(i) + hy) / (2 * hy);
    g.setAttribute('aH', new THREE.BufferAttribute(aH, 1));
    g.computeBoundingSphere();
    if (DYN_GEO) {
      for (const a of Object.values(g.attributes)) a.setUsage(THREE.DynamicDrawUsage);
      g.index?.setUsage(THREE.DynamicDrawUsage);
    }
    ref = { key, geometry: g, center, half, tris: triCount(g), ms: [Math.round(t1 - t0), Math.round(t2 - t1)] };
    this.geos.set(key, ref);
    return ref;
  }

  /** 散落区：椭圆范围 + 若干堆积点 */
  zone(name, def) {
    this.zones[name] = { cx: 0, cz: 0, rx: 10, rz: 10, piles: [], avoid: null, ...def };
  }

  /** 这一组构件在复原完成时保留几成旧色 */
  patina(name, amount) {
    this.keep[name] = amount;
  }

  phase(name, start, end) {
    this.phases[name] = [start, end];
  }

  /** 登记一个构件。matrix 是它（未居中的原始几何体）在复原姿态下的世界矩阵。 */
  add(ref, mat, matrix, opts = {}) {
    this.items.push({
      ref,
      mat,
      matrix: matrix.clone(),
      fate: opts.fate || 'rise',
      group: opts.group || 'default',
      zone: opts.zone || null,
      order: opts.order,
      ruin: opts.ruin || null, // 显式指定的遗址姿态 { x, y, z, rx, ry, rz }
      lean: opts.lean || 0, // 幸存构件的倾斜（弧度）
      sink: opts.sink || 0, // 幸存构件陷入土中的深度（米）
      dirt: opts.dirt, // 幸存构件的污损程度 0..1（不给则随机取 0–0.35）
      old: !!opts.old, // 幸存构件：一直露天留在原地，遗址态里要老旧得多（着色器里另有一档）
      tint: opts.tint || null,
      noShadow: !!opts.noShadow,
      region: opts.region || 'east', // 所在的区：东院（大水法）或西院（海晏堂）
    });
  }

  /** 今日遗址上的无名碎石：只存在于遗址状态，复原时沉入地下 */
  rubble(count, zone, { seed = 1, mat = 'stone', group = 'rubble', min = 0.3, max = 1.5, region = 'east' } = {}) {
    const rng = new RNG(seed);
    const rocks = [0, 1, 2].map((k) => this.geo(`rock-${k}`, () => brokenStone(31 + k * 17)));
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const ref = rng.chance(0.5) ? this.unitBox : rng.pick(rocks);
      const big = Math.pow(rng.next(), 2.2);
      scl.set(min + (max - min) * (0.25 + 0.75 * big) * rng.range(0.6, 1), rng.range(0.22, 0.62) * (0.6 + big), rng.range(min, min + (max - min) * 0.6));
      this._scatter({ ref, zone }, pos, quat, scl, rng);
      m.compose(pos, quat, scl);
      this.add(ref, rng.chance(0.3) ? 'marble' : mat, m, { fate: 'rubble', group, region });
    }
  }

  _scatter(item, pos, quat, scl, rng) {
    const zone = this.zones[item.zone] || this.zones.default;
    const hx = item.ref.half.x * scl.x;
    const hy = item.ref.half.y * scl.y;
    const hz = item.ref.half.z * scl.z;
    let x = 0;
    let z = 0;
    for (let tries = 0; tries < 30; tries++) {
      // 向中心聚拢的椭圆分布：靠近建筑根部的地方石头最多
      const a = rng.range(0, Math.PI * 2);
      const r = Math.pow(rng.next(), 0.75);
      x = zone.cx + Math.cos(a) * r * zone.rx;
      z = zone.cz + Math.sin(a) * r * zone.rz;
      if (!zone.avoid || !zone.avoid(x, z)) break;
    }
    // 倒卧姿态：让最短的一边朝上（石头总是躺平的），再随机偏转
    const ext = [hx, hy, hz];
    let upAxis = 0;
    if (ext[1] <= ext[0] && ext[1] <= ext[2]) upAxis = 1;
    else if (ext[2] <= ext[0] && ext[2] <= ext[1]) upAxis = 2;
    if (rng.chance(0.07)) upAxis = rng.int(0, 2);
    // 多数石块大致顺着建筑轴线摆放（遗址经过整理归位），少数随意
    const yaw = rng.chance(0.62) ? rng.int(0, 3) * (Math.PI / 2) + rng.gauss() * 0.16 : rng.range(0, Math.PI * 2);
    const tilt = rng.gauss() * 0.11;
    const tilt2 = rng.gauss() * 0.11;
    const flip = rng.chance(0.5) ? Math.PI : 0;
    if (upAxis === 0) _e.set(tilt, yaw, Math.PI / 2 + tilt2 + flip, 'YXZ');
    else if (upAxis === 2) _e.set(Math.PI / 2 + tilt + flip, yaw, tilt2, 'YXZ');
    else _e.set(tilt + flip, yaw, tilt2, 'YXZ');
    quat.setFromEuler(_e);
    const halfUp = ext[upAxis];
    let pile = 0;
    for (const pl of zone.piles) {
      const d = Math.hypot(x - pl[0], z - pl[1]);
      if (d < pl[2]) pile = Math.max(pile, pl[3] * (1 - d / pl[2]) * rng.range(0.25, 1));
    }
    const sink = halfUp * rng.range(0.25, 1.1);
    pos.set(x, this.groundY(x, z) + halfUp - sink + pile, z);
  }

  /** 生成所有批次（同几何体同材质的构件合成一次绘制），并排定每个构件的出场时间 */
  build(scene, materials) {
    const rng = this.rng;
    // 每组的高度范围 → 自下而上的出场顺序
    const range = {};
    for (const it of this.items) {
      _m.copy(it.matrix).multiply(_t.makeTranslation(it.ref.center.x, it.ref.center.y, it.ref.center.z));
      _m.decompose(_p, _q, _s);
      it.pos = _p.clone();
      it.quat = _q.clone();
      it.scl = _s.clone();
      const r = (range[it.group] ||= { min: Infinity, max: -Infinity });
      r.min = Math.min(r.min, _p.y);
      r.max = Math.max(r.max, _p.y);
    }
    // 没有预先写死包围球的区（方外观、五竹亭、养雀笼各自一小片）：按里面的构件实际占的地方算一个贴身的球。
    // 球越贴身越好 —— 站在海晏堂前朝东看时，身后几十米的方外观应当整批跳过；一个罩住半个院子的大球会把镜头也罩进去，一样也跳不过
    const boxes = {};
    for (const it of this.items) {
      if (REGIONS[it.region]) continue;
      const bx = (boxes[it.region] ||= new THREE.Box3());
      const r = Math.max(it.ref.half.x * it.scl.x, it.ref.half.y * it.scl.y, it.ref.half.z * it.scl.z);
      bx.expandByPoint(_v.set(it.pos.x - r, Math.max(0, it.pos.y - r), it.pos.z - r));
      bx.expandByPoint(_v.set(it.pos.x + r, it.pos.y + r, it.pos.z + r));
    }
    for (const k of Object.keys(boxes)) {
      const sp = boxes[k].getBoundingSphere(new THREE.Sphere());
      sp.radius += 5; // 碎石散落、石块升起途中会略微出界
      REGIONS[k] = sp;
    }
    const groups = new Map();
    for (const it of this.items) {
      const key = `${it.ref.key}|${it.mat}|${it.region}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(it);
    }
    let totalTris = 0;
    const counts = { survive: 0, debris: 0, rise: 0, pop: 0, rubble: 0 };
    for (const [, list] of groups) {
      const n = list.length;
      const ref = list[0].ref;
      const material = materials[list[0].mat];
      if (!material) throw new Error(`未知材质：${list[0].mat}`);
      const geo = new THREE.BufferGeometry();
      for (const name of Object.keys(ref.geometry.attributes)) geo.setAttribute(name, ref.geometry.attributes[name]);
      if (ref.geometry.index) geo.setIndex(ref.geometry.index);
      const fx = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      fx.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aFx', fx);
      const mesh = new THREE.InstancedMesh(geo, material, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // 一批构件要么都在东院、要么都在西院：给它一个罩住整个院子的包围球，镜头（或阴影）照不到那个院子时整批跳过
      mesh.frustumCulled = true;
      mesh.boundingSphere = REGIONS[list[0].region] || REGIONS.east;
      mesh.userData.region = list[0].region;
      mesh.castShadow = !list[0].noShadow;
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = getRevealDepthMaterial();

      const b = {
        ref,
        mesh,
        n,
        fx,
        fate: new Uint8Array(n),
        t0: new Float32Array(n),
        t1: new Float32Array(n),
        rest: new Float32Array(n * 10),
        ruin: new Float32Array(n * 7),
        arc: new Float32Array(n),
        lastU: new Float32Array(n).fill(-1),
      };
      const color = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const it = list[i];
        const fate = FATE[it.fate] ?? FATE.rise;
        counts[it.fate] = (counts[it.fate] || 0) + 1;
        b.fate[i] = fate;
        b.rest.set([it.pos.x, it.pos.y, it.pos.z, it.quat.x, it.quat.y, it.quat.z, it.quat.w, it.scl.x, it.scl.y, it.scl.z], i * 10);
        // 遗址姿态
        _p.copy(it.pos);
        _q.copy(it.quat);
        if (it.ruin) {
          _p.set(it.ruin.x ?? it.pos.x, it.ruin.y ?? it.pos.y, it.ruin.z ?? it.pos.z);
          _e.set(it.ruin.rx || 0, it.ruin.ry || 0, it.ruin.rz || 0, 'YXZ');
          _q.setFromEuler(_e);
          if (it.ruin.relative) _q.premultiply(it.quat);
        } else if (fate === FATE.debris) {
          this._scatter(it, _p, _q, it.scl, rng);
        } else if (fate === FATE.survive) {
          const lean = it.lean || rng.gauss() * 0.006;
          _q2.setFromAxisAngle(_v.set(rng.range(-1, 1), 0, rng.range(-1, 1)).normalize(), lean);
          _q.premultiply(_q2);
          _p.y -= it.sink;
        }
        b.ruin.set([_p.x, _p.y, _p.z, _q.x, _q.y, _q.z, _q.w], i * 7);
        b.arc[i] = 1.2 + 0.22 * Math.hypot(_p.x - it.pos.x, _p.z - it.pos.z) + rng.range(0, 1.2);

        // 出场时间：组的时段内，自下而上，略带随机
        const ph = this.phases[it.group] || this.phases.default;
        const r = range[it.group];
        const k = it.order !== undefined ? it.order : r.max - r.min > 0.01 ? (it.pos.y - r.min) / (r.max - r.min) : 0.5;
        const span = ph[1] - ph[0];
        const dur = fate === FATE.debris ? Math.min(span * 0.5, 0.11) : fate === FATE.rise ? Math.min(span * 0.45, 0.09) : Math.min(span * 0.4, 0.06);
        const start = ph[0] + (span - dur) * Math.min(1, Math.max(0, k * 0.86 + rng.next() * 0.14));
        b.t0[i] = start;
        b.t1[i] = start + dur;

        let dirt = fate === FATE.debris ? rng.range(0.45, 1) : fate === FATE.rubble ? rng.range(0.55, 1) : fate === FATE.survive ? rng.range(0, 0.35) : 0;
        if (fate === FATE.survive && it.dirt !== undefined) dirt = it.dirt; // 随机数照取，免得后面的构件跟着变
        // w：整数部分 = 保留的旧色（十分之几），小数部分 = 额外污损（留出一点余量，免得插值误差跨过整数）
        fx.setXYZW(i, 0, 0, rng.next() * 10, Math.round((this.keep[it.group] || 0) * 10) + (it.old && fate === FATE.survive ? 20 : 0) + 0.001 + Math.min(1, dirt) * 0.99);
        // 每块石头深浅略有不同：一色的白是塑料
        const tv = 0.9 + rng.next() * 0.17;
        color.setRGB(tv * (1 + rng.gauss() * 0.012), tv, tv * (1 - Math.abs(rng.gauss()) * 0.03));
        if (it.tint) color.multiply(it.tint);
        mesh.setColorAt(i, color);
      }
      // 每实例颜色标成"动态"（同 instanceMatrix、aFx）：Windows 上"静态"缓冲区头一次画时要另建一份，几百批就是几百毫秒（见 vegetation.js 的 emit）
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor.needsUpdate = true;
      totalTris += ref.tris * n;
      scene.add(mesh);
      this.batches.push(b);
    }
    this.stats = { pieces: this.items.length, batches: this.batches.length, tris: Math.round(totalTris), counts };
    this.items = null;
    return this.stats;
  }

  /** 把所有构件摆到复原进度 p 对应的姿态。只更新发生变化的构件。 */
  setProgress(p) {
    if (p === this.progress) return false;
    this.progress = p;
    let touched = false;
    for (const b of this.batches) {
      let dirty = false;
      const { rest, ruin, fx } = b;
      for (let i = 0; i < b.n; i++) {
        let u = (p - b.t0[i]) / (b.t1[i] - b.t0[i]);
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        if (u === b.lastU[i]) continue;
        b.lastU[i] = u;
        dirty = true;
        const o = i * 10;
        const r = i * 7;
        const fate = b.fate[i];
        let glow = 0;
        let hide = 0;
        if (fate === FATE.survive) {
          const e = smooth(u);
          _p.set(ruin[r], ruin[r + 1], ruin[r + 2]).lerp(_v.set(rest[o], rest[o + 1], rest[o + 2]), e);
          _q.set(ruin[r + 3], ruin[r + 4], ruin[r + 5], ruin[r + 6]).slerp(_q2.set(rest[o + 3], rest[o + 4], rest[o + 5], rest[o + 6]), e);
          _s.set(rest[o + 7], rest[o + 8], rest[o + 9]);
          glow = 0.22 * Math.sin(Math.PI * u);
        } else if (fate === FATE.debris) {
          const e = easeInOut(u);
          _p.set(ruin[r], ruin[r + 1], ruin[r + 2]).lerp(_v.set(rest[o], rest[o + 1], rest[o + 2]), e);
          _p.y += b.arc[i] * Math.sin(Math.PI * e);
          _q.set(ruin[r + 3], ruin[r + 4], ruin[r + 5], ruin[r + 6]).slerp(_q2.set(rest[o + 3], rest[o + 4], rest[o + 5], rest[o + 6]), e);
          _s.set(rest[o + 7], rest[o + 8], rest[o + 9]);
          glow = Math.pow(Math.sin(Math.PI * u), 0.6);
        } else if (fate === FATE.rise) {
          _p.set(rest[o], rest[o + 1], rest[o + 2]);
          _q.set(rest[o + 3], rest[o + 4], rest[o + 5], rest[o + 6]);
          if (u <= 0) _s.set(0, 0, 0);
          else _s.set(rest[o + 7], rest[o + 8], rest[o + 9]);
          hide = 1 - u;
          glow = 0.12 * Math.sin(Math.PI * u);
        } else if (fate === FATE.pop) {
          const k = u <= 0 ? 0 : easeOutBack(u);
          _p.set(rest[o], rest[o + 1] + (1 - smooth(u)) * 0.9, rest[o + 2]);
          _q.set(rest[o + 3], rest[o + 4], rest[o + 5], rest[o + 6]);
          _s.set(rest[o + 7] * k, rest[o + 8] * k, rest[o + 9] * k);
          glow = Math.pow(1 - u, 1.5) * (u > 0 ? 1 : 0);
        } else {
          // rubble：今天才有的碎石，复原时下沉缩小
          const e = smooth(u);
          const k = 1 - e;
          _p.set(ruin[r], ruin[r + 1] - e * rest[o + 8] * 0.6, ruin[r + 2]);
          _q.set(ruin[r + 3], ruin[r + 4], ruin[r + 5], ruin[r + 6]);
          _s.set(rest[o + 7] * k, rest[o + 8] * k, rest[o + 9] * k);
        }
        _m.compose(_p, _q, _s);
        b.mesh.setMatrixAt(i, _m);
        fx.array[i * 4] = glow;
        fx.array[i * 4 + 1] = hide;
      }
      if (dirty) {
        b.mesh.instanceMatrix.needsUpdate = true;
        fx.needsUpdate = true;
        touched = true;
      }
    }
    return touched;
  }
}

/**
 * 搭建助手：带变换栈的"画笔"，让各建筑的搭建代码读起来像施工说明。
 * 约定：box 的 (x, y, z) 是底面中心；add 的 (x, y, z) 是几何体自身原点。
 */
export class Builder {
  constructor(pieces, defaults = {}) {
    this.pieces = pieces;
    this.stack = [new THREE.Matrix4()];
    this.opts = [{ mat: 'marble', fate: 'rise', group: 'default', zone: 'default', ...defaults }];
    this.rng = new RNG(defaults.seed || 99);
  }

  get M() {
    return this.stack[this.stack.length - 1];
  }

  get O() {
    return this.opts[this.opts.length - 1];
  }

  /** 进入一个局部坐标系 / 一组默认属性，执行 fn 后自动退出 */
  at({ x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = 1, sz = 1, ...o } = {}, fn) {
    _q.setFromAxisAngle(UP, ry);
    const local = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(sx, sy, sz));
    this.stack.push(this.M.clone().multiply(local));
    this.opts.push({ ...this.O, ...o });
    try {
      fn(this);
    } finally {
      this.stack.pop();
      this.opts.pop();
    }
    return this;
  }

  /** 命运可以写死，也可以给一个 [幸存, 散落] 的概率让每块石头抽签（其余为"无存"） */
  _fate(o) {
    if (Array.isArray(o.fate)) {
      const r = this.rng.next();
      if (r < o.fate[0]) return 'survive';
      if (r < o.fate[0] + o.fate[1]) return 'debris';
      return o.lostAs || 'pop';
    }
    return o.fate;
  }

  add(ref, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, s = 1, ...o } = {}) {
    const opt = { ...this.O, ...o };
    _e.set(rx, ry, rz, 'YXZ');
    _q.setFromEuler(_e);
    const local = _t.compose(_p.set(x, y, z), _q, _s.set(sx * s, sy * s, sz * s));
    const world = _m.multiplyMatrices(this.M, local);
    this.pieces.add(ref, opt.mat, world, { ...opt, fate: this._fate(opt) });
    return this;
  }

  /** 一块倒角石：w 宽(x) × h 高(y) × d 深(z)，(x, y, z) 为底面中心 */
  box(w, h, d, { x = 0, y = 0, z = 0, ...o } = {}) {
    // plain：用不倒角的素方块（当前这一层的默认属性里设了也算）
    const ref = (o.plain ?? this.O.plain) ? this.pieces.plainBox : this.pieces.unitBox;
    return this.add(ref, { x, y: y + h / 2, z, sx: w, sy: h, sz: d, ...o });
  }

  /**
   * 一道条石墙：沿 x 方向长 len、高 h、厚 d，底面中心在 (x, y, z)，错缝砌筑。
   * 每块石头都是独立构件，所以整面墙可以散落、飞回。
   */
  wall(len, h, d, { x = 0, y = 0, z = 0, course = 0.5, block = 1.1, ruin = null, ...o } = {}) {
    const rows = Math.max(1, Math.round(h / course));
    const ch = h / rows;
    // ruin：残墙的轮廓 { h 平均残高, vary 起伏, debris 其余石块散落在地的比例 }。
    // 石头从地面往上连续留到一条起伏的线为止，线以上的才散落或无存 —— 这样残墙上不会有悬空的石块。
    // 起伏要缓（vary 不超过 1.1 上下），否则错缝的上一皮会压在缺口上
    const ph = ruin ? [this.rng.next() * 6.283, this.rng.next() * 6.283] : null;
    const top = (xc) => Math.max(0, ruin.h + ruin.vary * (0.62 * Math.sin(xc * 0.42 + ph[0]) + 0.38 * Math.sin(xc * 1.27 + ph[1])));
    for (let r = 0; r < rows; r++) {
      const cols = Math.max(1, Math.round(len / block));
      const off = r % 2 ? 0.5 : 0;
      const bw = len / cols;
      for (let c = -1; c < cols; c++) {
        let x0 = -len / 2 + (c + off) * bw;
        let x1 = x0 + bw;
        x0 = Math.max(x0, -len / 2);
        x1 = Math.min(x1, len / 2);
        if (x1 - x0 < 0.05) continue;
        const xc = (x0 + x1) / 2;
        const fate = ruin ? { fate: (r + 0.7) * ch <= top(xc) ? 'survive' : [0, ruin.debris ?? 0.25] } : null;
        this.box(x1 - x0 - 0.008, ch - 0.008, d, { x: x + xc, y: y + r * ch, z, ...o, ...fate });
      }
    }
    return this;
  }
}
