import * as THREE from 'three';
import { RNG } from '../lib/rng.js';
import { chamferBox, triCount } from '../geo/kit.js';
import { getRevealDepthMaterial } from '../materials/patch.js';
import { DrawLists } from '../core/drawlist.js';
import { lodSets } from '../core/lod.js';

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
const INST = 23; // 每个构件的实例数据占几个数：位置矩阵 16、深浅 3、出场效果 4
const LOD_ERR = [0, 0.045, 0.13, 0.24, 0.5, 1.1]; // 远处换用的五级精简几何体，各允许多少米的误差（见 lod.js）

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

/**
 * 把用到的各种构件的几何体打包：所有构件的位置放进一个大缓冲区、法线一个、贴图坐标一个……索引放进一个共用的索引缓冲区；
 * 每种构件的几何体只是指向其中一段（属性从它的第一个顶点起算，索引还是从 0 数，画的时候只画它那一段）。
 * 原来每种构件五六个缓冲区（每个属性一个，加索引）：Windows 上浏览器把 WebGL 翻成 Direct3D，每个缓冲区头一回用都要另建一份
 * （零点二毫秒上下），一个景区三百多种构件就是一千五百多个，头几帧要多卡零点几秒。数据本身一个数都没变，
 * 各属性也还是各放各的（没有交错到一起：画阴影只用位置，交错了每个顶点要多跨过几十个字节，实测鸟瞰时每帧慢几毫秒）
 */
function packGeometries(refs) {
  // 只打包最常见的情形：各属性都是 32 位浮点、带索引；别的（没有遇到过）原样留着
  const list = [...refs].filter((ref) => {
    const g = ref.geometry;
    return g.index && Object.values(g.attributes).every((a) => a.array instanceof Float32Array && !a.isInterleavedBufferAttribute);
  });
  // 索引：16 位的一个缓冲区，32 位的一个
  const index = new Map();
  for (const wide of [false, true]) {
    const part = list.filter((ref) => ref.geometry.index.array instanceof Uint32Array === wide);
    if (!part.length) continue;
    const arr = new (wide ? Uint32Array : Uint16Array)(part.reduce((a, r) => a + r.geometry.index.count, 0));
    const attr = new THREE.BufferAttribute(arr, 1);
    let at = 0;
    for (const ref of part) {
      arr.set(ref.geometry.index.array, at);
      index.set(ref, [attr, at, ref.geometry.index.count]);
      at += ref.geometry.index.count;
    }
  }
  // 每个属性名一个缓冲区，只装有这个属性的构件
  const packed = new Map(list.map((ref) => [ref, new THREE.BufferGeometry()]));
  const names = new Map();
  for (const ref of list) for (const [n, a] of Object.entries(ref.geometry.attributes)) names.set(`${n}|${a.itemSize}`, [n, a.itemSize]);
  for (const [n, size] of names.values()) {
    const part = list.filter((ref) => ref.geometry.attributes[n]?.itemSize === size);
    const data = new Float32Array(part.reduce((a, r) => a + r.geometry.attributes[n].array.length, 0));
    const buffer = new THREE.InterleavedBuffer(data, size); // "交错"缓冲区里只有这一个属性：借它能给每种构件指定起点
    let at = 0;
    for (const ref of part) {
      data.set(ref.geometry.attributes[n].array, at);
      packed.get(ref).setAttribute(n, new THREE.InterleavedBufferAttribute(buffer, size, at));
      at += ref.geometry.attributes[n].array.length;
    }
  }
  for (const ref of list) {
    const g = packed.get(ref);
    const [attr, start, count] = index.get(ref);
    g.setIndex(attr);
    g.setDrawRange(start, count);
    g.boundingBox = ref.geometry.boundingBox;
    g.boundingSphere = ref.geometry.boundingSphere;
    g.userData = ref.geometry.userData;
    ref.geometry = g; // 原来那份各属性各一个数组的不再留着
  }
}

/** 一块崩裂的碎石：一块歪歪扭扭的条石，又被斜着劈掉几刀，棱磨得半圆 */
function brokenStone(seed) {
  const rng = new RNG(seed);
  // 每个断面：[朝外的方向, 离中心多远]。六个是原来的石面，歪一点；其余是断口
  const cuts = [];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) cuts.push([new THREE.Vector3().setComponent(a, s).add(new THREE.Vector3(rng.gauss(), rng.gauss(), rng.gauss()).multiplyScalar(0.13)).normalize(), rng.range(0.38, 0.5)]);
  for (let k = 0; k < 6; k++) cuts.push([new THREE.Vector3(rng.gauss(), rng.gauss(), rng.gauss()).normalize(), rng.range(0.4, 0.56)]);
  let g = new THREE.IcosahedronGeometry(1, 5);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = weld(g);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let sum = 0;
    for (const [n, h] of cuts) sum += Math.max(0, v.dot(n) / h) ** 18; // 各断面取最近的一个，交界处抹圆
    const w = Math.sin(v.x * 9.1 + seed) * Math.sin(v.y * 8.3 + seed * 1.7) * Math.sin(v.z * 10.7 + seed * 0.3);
    v.multiplyScalar(sum ** (-1 / 18) * (1 + 0.035 * w));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** 旧条石用的单位方块：每面横竖各分几格（at 是格线的位置），靠边的格线留给磨圆的棱（形状在着色器里算，见 patch.js 的 yWorn） */
function wornBox(at) {
  const n = at.length - 1;
  const g = new THREE.BoxGeometry(1, 1, 1, n, n, n).deleteAttribute('uv');
  const p = g.attributes.position;
  for (let i = 0; i < p.count * 3; i++) p.array[i] = at[Math.round((p.array[i] + 0.5) * n)];
  return g;
}

export class Pieces {
  /** settle：遗址上悬空的石头落到实处（见 _settle） */
  constructor({ groundY = () => 0, seed = 2024, settle = false } = {}) {
    this.settle = settle;
    this.groundY = groundY;
    this.rng = new RNG(seed);
    this.geos = new Map();
    this.items = [];
    this.batches = [];
    this.zones = {};
    this.halls = []; // 每间屋子里头的范围（世界坐标的盒子），见 hall()
    // 各组构件在复原进度上的出场时段
    this.phases = { default: [0.1, 0.8] };
    // 各组构件到乾隆四十八年时已经历的风化（0..0.9）：大水法落成于 1759 年，比远瀛观早二十多年
    this.keep = {};
    this.progress = -1;
    this.unitBox = this.geo('unit-box', () => chamferBox(1, 1, 1, 0.022));
    this.plainBox = this.geo('plain-box', () => new THREE.BoxGeometry(1, 1, 1).deleteAttribute('uv'));
    // 遗址上留着的条石：近处换成能磨圆、崩角的网格，二十几米外换粗一档的，再远还是原来的方块
    this.wornErr = [0, 0, 0];
    const lite = this.geo('worn-lite', () => wornBox([-0.5, -0.36, 0.36, 0.5])).geometry;
    this.worn = new Map(
      [this.unitBox, this.plainBox].map((ref) => {
        const w = this.geo(`worn-${ref.key}`, () => wornBox([-0.5, -0.4, -0.13, 0.13, 0.4, 0.5]));
        w.geometry.userData.far = { geo: [lite.clone(), ref.geometry.clone()], errs: this.wornErr };
        return [ref, w];
      }),
    );
  }

  /**
   * 登记一间屋子里头的范围，判断镜头在不在屋里用（见 cullInside）。
   * 挨着的两间（同层连通的、上下楼）在交界处补一个跨过去的盒子，走过去、上下楼时不会闪成室外
   */
  hall(matrix, { x0, x1, y, h, z0, z1 }) {
    const box = new THREE.Box3(new THREE.Vector3(x0, y, z0), new THREE.Vector3(x1, y + h, z1)).applyMatrix4(matrix);
    for (const o of this.halls.filter((q) => !q.joint)) {
      for (const a of ['x', 'y', 'z']) {
        const both = new THREE.Box3(box.min.clone().max(o.min), box.max.clone().min(o.max)); // 不用 intersect：两间不相交时它会清空
        if (['x', 'y', 'z'].some((c) => c !== a && both.max[c] - both.min[c] < 1)) continue; // 另外两个方向上要有重叠
        const [lo, hi] = box.min[a] < o.min[a] ? [box, o] : [o, box];
        if (Math.abs(hi.min[a] - lo.max[a]) > 0.9) continue;
        both.min[a] = lo.max[a] - 1;
        both.max[a] = hi.min[a] + 1;
        both.joint = true;
        this.halls.push(both);
      }
    }
    this.halls.push(box);
  }

  /** 登记一种几何体（按 key 共享）。几何体会被移到自身包围盒中心，便于翻滚和散落。far：离镜头这么远以外不画 */
  geo(key, factory, far = Infinity) {
    let ref = this.geos.get(key);
    if (ref) return ref;
    // 合并重复顶点并建立索引：程序生成的几何体每个三角形各占三个顶点，
    // 合并后顶点着色器的工作量降到原来的三分之一左右（核显上这是主要开销）
    const t0 = performance.now();
    let g = factory();
    const t1 = performance.now();
    if (!g.index) g = Object.assign(weld(g), { userData: g.userData });
    const t2 = performance.now();
    g.computeBoundingBox();
    const bb = g.boundingBox;
    const center = bb.getCenter(new THREE.Vector3());
    const half = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    g.translate(-center.x, -center.y, -center.z);
    const hy = Math.max(1e-4, half.y);
    const heights = (geo) => {
      const pos = geo.attributes.position;
      const aH = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) aH[i] = (pos.getY(i) + hy) / (2 * hy);
      geo.setAttribute('aH', new THREE.BufferAttribute(aH, 1));
    };
    heights(g);
    const { lite } = g.userData; // 自带一份远处用的简版：{ geo, err 差多少米 }
    if (lite) {
      const l = weld(lite.geo);
      l.translate(-center.x, -center.y, -center.z);
      heights(l);
      g.userData = { far: { geo: [l], errs: [0, lite.err] } };
    }
    g.computeBoundingSphere();
    ref = { key, geometry: g, center, half, far, tris: triCount(g), ms: [Math.round(t1 - t0), Math.round(t2 - t1)] };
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
      gone: !!opts.gone, // 今天的遗址上没有它，但抽签照抽：别的石头散落在哪儿不跟着变
      loose: !!opts.loose, // 今天散在地上的石头（同是 "rubble"，今天园里的平房、码头不算）
      dirt: opts.dirt, // 幸存构件的污损程度 0..1（不给则随机取 0–0.35）
      old: !!opts.old, // 幸存构件：一直露天留在原地，遗址态里要老旧得多（着色器里另有一档）
      tint: opts.tint || null,
      noShadow: !!opts.noShadow,
      inside: !!opts.inside, // 室内的东西：不接受阴影（屋里晒不到太阳，全靠环境光会又暗又冷；让它照常受光，见 interior.js）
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
      this.add(ref, rng.chance(0.3) ? 'marble' : mat, m, { fate: 'rubble', loose: true, group, region });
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
    if (rng.chance(0.07)) {
      const odd = rng.int(0, 2);
      if (ext[odd] < 2 * ext[upAxis]) upAxis = odd; // 又薄又大的板子不会自己立着
    }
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
    // 顺着地势躺：在坡上、坎边上的大石板不能一头悬空
    const e = Math.min(2.5, Math.max(...ext.filter((_, i) => i !== upAxis)));
    const g = [this.groundY(x + e, z), this.groundY(x - e, z), this.groundY(x, z + e), this.groundY(x, z - e), this.groundY(x, z)];
    const slope = (a, b) => Math.max(-0.7, Math.min(0.7, (b - a) / (2 * e)));
    quat.premultiply(_q2.setFromUnitVectors(UP, _v.set(slope(g[0], g[1]), 1, slope(g[2], g[3])).normalize()));
    let pile = 0;
    for (const pl of zone.piles) {
      const d = Math.hypot(x - pl[0], z - pl[1]);
      if (d < pl[2]) pile = Math.max(pile, pl[3] * (1 - d / pl[2]) * rng.range(0.25, 1));
    }
    const sink = halfUp * rng.range(0.25, 1.1);
    pos.set(x, g.reduce((a, b) => a + b) / 5 + halfUp - sink + pile, z);
  }

  /** 室内的批次：镜头离那座楼十几米以外就整批不画（外面的窗玻璃不透明，从外头本来也看不见屋里）。每帧调一次。返回镜头进屋的程度 0…1 */
  cullInside(camera) {
    let indoor = 0;
    if (!this.inside) return indoor;
    const p = camera.position;
    for (const { min, max } of this.halls) {
      const d = Math.min(p.x - min.x, max.x - p.x, p.y - min.y, max.y - p.y, p.z - min.z, max.z - p.z);
      indoor = Math.max(indoor, Math.min(1, d + 0.5)); // 墙厚半米：从外墙面到进屋半米，这一米里渐变，不跳
    }
    for (const m of this.inside) {
      const v = m.boundingSphere.center.distanceTo(camera.position) < m.boundingSphere.radius + 15;
      if (v && this.onInsideShow) this.onInsideShow(m.userData.region, m.boundingSphere.center);
      m.visible = v;
    }
    return indoor;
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
    // 每处室内占的范围：判断镜头是不是在屋里
    this.rooms = {};
    for (const it of this.items) if (it.inside) (this.rooms[it.region] ||= new THREE.Box3()).expandByPoint(it.pos);
    const batch = () => {
      const groups = new Map();
      for (const it of this.items) {
        const key = `${it.ref.key}|${it.mat}|${it.region}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(it);
      }
      return groups;
    };
    for (const list of batch().values()) for (const it of list) this._roll(it, rng, range[it.group]);
    for (const it of this.items) if (it.gone) it.fate = 'pop';
    // 遗址上留着的条石换成能磨圆、崩角的那种（抽过签再换：各块散落在哪儿不受影响）
    for (const it of this.items) {
      const worn = (it.fate === 'survive' || it.fate === 'debris' || it.loose) && !it.inside && materials[it.mat]?.defines?.Y_LIVED && this.worn.get(it.ref);
      if (!worn) continue;
      it.ref = worn;
      it.fx[1] += it.fate === 'survive' ? 40 : 80;
    }
    if (this.settle) this._settle();
    const groups = batch();
    packGeometries(new Set(this.items.map((it) => it.ref)));
    let totalTris = 0;
    const counts = { survive: 0, debris: 0, rise: 0, pop: 0, rubble: 0 };
    // 所有批次的实例数据（每个构件 23 个数：位置矩阵 16、深浅 3、出场效果 4）放在同一个缓冲区里，每一批只是指向其中一段。
    // 原来每批三个缓冲区：Windows 上浏览器把 WebGL 翻成 Direct3D，每个缓冲区头一回用都要另建一份（零点二毫秒上下，
    // 标成"动态"也只是推迟两三帧），一个景区七八百批就是两千多个，头几帧要多卡零点几秒。改动的时候只上传变了的那几段
    const data = new Float32Array(this.items.length * INST);
    const inst = new THREE.InstancedInterleavedBuffer(data, INST, 1);
    inst.setUsage(THREE.DynamicDrawUsage);
    this.inst = inst;
    let start = 0;
    for (const [, list] of groups) {
      const n = list.length;
      const ref = list[0].ref;
      const material = materials[list[0].mat];
      if (!material) throw new Error(`未知材质：${list[0].mat}`);
      // 每一批一份几何体对象，顶点和索引都指向打好包的共用缓冲区里这种构件的那一段（见 packGeometries）
      const geo = new THREE.BufferGeometry();
      for (const name of Object.keys(ref.geometry.attributes)) geo.setAttribute(name, ref.geometry.attributes[name]);
      if (ref.geometry.index) geo.setIndex(ref.geometry.index);
      geo.setDrawRange(ref.geometry.drawRange.start, ref.geometry.drawRange.count);
      geo.boundingBox = ref.geometry.boundingBox;
      geo.boundingSphere = ref.geometry.boundingSphere;
      const first = start * INST; // 这一批在共用缓冲区里从哪儿开始
      start += n;
      const fx = new THREE.InterleavedBufferAttribute(inst, 4, first + 19);
      geo.setAttribute('aFx', fx);
      const mesh = new THREE.InstancedMesh(geo, material, n);
      mesh.instanceMatrix = new THREE.InterleavedBufferAttribute(inst, 16, first);
      mesh.instanceColor = new THREE.InterleavedBufferAttribute(inst, 3, first + 16);
      // three 自带的读写按"每批一个独立数组"取数，这里改成从共用缓冲区里这一批的那一段取（射线检测走 getMatrixAt）
      mesh.getMatrixAt = (i, m) => m.fromArray(data, first + i * INST);
      mesh.setMatrixAt = (i, m) => {
        m.toArray(data, first + i * INST);
      };
      // 一批构件要么都在东院、要么都在西院：给它一个罩住整个院子的包围球，镜头（或阴影）照不到那个院子时整批跳过
      mesh.frustumCulled = true;
      mesh.boundingSphere = REGIONS[list[0].region] || REGIONS.east;
      mesh.userData.region = list[0].region;
      mesh.castShadow = !list[0].noShadow;
      mesh.receiveShadow = !list[0].inside;
      if (list[0].inside) (this.inside ||= []).push(mesh);
      mesh.customDepthMaterial = getRevealDepthMaterial();

      const b = {
        ref,
        mesh,
        n,
        fx,
        first,
        fate: new Uint8Array(n),
        t0: new Float32Array(n),
        t1: new Float32Array(n),
        rest: new Float32Array(n * 10),
        ruin: new Float32Array(n * 7),
        arc: new Float32Array(n),
        lastU: new Float32Array(n).fill(-1),
      };
      for (let i = 0; i < n; i++) {
        const it = list[i];
        counts[it.fate] = (counts[it.fate] || 0) + 1;
        b.fate[i] = FATE[it.fate] ?? FATE.rise;
        b.rest.set([it.pos.x, it.pos.y, it.pos.z, it.quat.x, it.quat.y, it.quat.z, it.quat.w, it.scl.x, it.scl.y, it.scl.z], i * 10);
        b.ruin.set(it.lie, i * 7);
        b.arc[i] = it.arc;
        [b.t0[i], b.t1[i]] = it.when;
        fx.setXYZW(i, 0, 0, ...it.fx);
        it.color.toArray(data, first + i * INST + 16);
      }
      totalTris += ref.tris * n;
      this.batches.push(b);
    }
    this._lists(scene, data);
    this.stats = { pieces: this.items.length, batches: this.batches.length, tris: Math.round(totalTris), counts };
    this.items = null;
    return this.stats;
  }

  /**
   * 遗址上的散石、残墙、残柱：底下没有东西托着的，落到地面或下面那块石头上。从低往高一块块来，下面的落了，上面的跟着落。
   * 只比包围盒：要的是没有悬空的石头，不是力学。
   */
  _settle() {
    const C = 4;
    const cells = new Map();
    const box = new THREE.Box3();
    const list = this.items.filter((it) => (it.fate === 'survive' || it.fate === 'debris' || it.loose) && !/^maze/.test(it.region)).map((it) => {
      const [x, y, z, ...q] = it.lie;
      box.max.copy(it.ref.half);
      box.min.copy(it.ref.half).negate();
      box.applyMatrix4(_m.compose(_p.set(x, y, z), _q.set(...q), it.scl));
      const near = [];
      const o = { it, x0: box.min.x, x1: box.max.x, y0: box.min.y, y1: box.max.y, z0: box.min.z, z1: box.max.z, near };
      for (let i = Math.floor(o.x0 / C); i <= Math.floor(o.x1 / C); i++) for (let j = Math.floor(o.z0 / C); j <= Math.floor(o.z1 / C); j++) {
        const k = i + ',' + j;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(o);
        near.push(cells.get(k));
      }
      return o;
    }).sort((a, b) => a.y0 - b.y0);
    for (const o of list) {
      // 散石要当中一半压着东西才算放稳；还立在原位的，沾着边就算
      const s = o.it.fate === 'survive' ? 0.05 : Math.min(o.x1 - o.x0, o.z1 - o.z0) * 0.25;
      let top = this.groundY((o.x0 + o.x1) / 2, (o.z0 + o.z1) / 2);
      for (const c of o.near) for (const q of c) {
        if (q === o || q.y0 > o.y0 - 0.02 || q.y1 <= top || q.x0 > o.x1 - s || q.x1 < o.x0 + s || q.z0 > o.z1 - s || q.z1 < o.z0 + s) continue;
        top = Math.min(q.y1, o.y0);
      }
      const gap = o.y0 - top;
      if (gap < 0.12) continue;
      const d = gap + 0.04; // 压进土里一点
      o.it.lie[1] -= d;
      o.y0 -= d;
      o.y1 -= d;
    }
  }

  /** 给一个构件抽签：遗址上怎么躺、什么时候出场、多脏、深浅。r 是它那一组的高度范围 */
  _roll(it, rng, r) {
    const fate = FATE[it.fate] ?? FATE.rise;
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
      const wide = Math.max(it.ref.half.x * it.scl.x, it.ref.half.z * it.scl.z); // 整片的台基不能跟着小石块一样歪：一百米长的歪半度，边上就抬起半米，把上头的土盖住
      const lean = it.lean || rng.gauss() * 0.006 * Math.min(1, 4 / wide);
      _q2.setFromAxisAngle(_v.set(rng.range(-1, 1), 0, rng.range(-1, 1)).normalize(), lean);
      _q.premultiply(_q2);
      _p.y -= it.sink;
    }
    it.lie = [_p.x, _p.y, _p.z, _q.x, _q.y, _q.z, _q.w];
    it.arc = 1.2 + 0.22 * Math.hypot(_p.x - it.pos.x, _p.z - it.pos.z) + rng.range(0, 1.2);

    // 出场时间：组的时段内，自下而上，略带随机
    const ph = this.phases[it.group] || this.phases.default;
    const k = it.order !== undefined ? it.order : r.max - r.min > 0.01 ? (it.pos.y - r.min) / (r.max - r.min) : 0.5;
    const span = ph[1] - ph[0];
    const dur = fate === FATE.debris ? Math.min(span * 0.5, 0.11) : fate === FATE.rise ? Math.min(span * 0.45, 0.09) : Math.min(span * 0.4, 0.06);
    const start = ph[0] + (span - dur) * Math.min(1, Math.max(0, k * 0.86 + rng.next() * 0.14));
    it.when = [start, start + dur];

    let dirt = fate === FATE.debris ? rng.range(0.45, 1) : fate === FATE.rubble ? rng.range(0.55, 1) : fate === FATE.survive ? rng.range(0, 0.35) : 0;
    if (fate === FATE.survive && it.dirt !== undefined) dirt = it.dirt; // 随机数照取，免得后面的构件跟着变
    // [种子, w]。w 的整数部分 = 保留的旧色（十分之几），露天留在原地的加 20，旧条石立着的加 40、倒着的加 80；小数部分 = 额外污损（留出一点余量，免得插值误差跨过整数）
    it.fx = [rng.next() * 10, Math.round((this.keep[it.group] || 0) * 10) + (it.old && fate === FATE.survive ? 20 : 0) + 0.001 + Math.min(1, dirt) * 0.99];
    // 每块石头深浅略有不同：一色的白是塑料
    const tv = 0.9 + rng.next() * 0.17;
    it.color = new THREE.Color(tv * (1 + rng.gauss() * 0.012), tv, tv * (1 - Math.abs(rng.gauss()) * 0.03));
    if (it.inside) it.color.setRGB(1, 1, 1); // 室内：一面墙是许多贴片拼的，各有各的深浅就成了一格一格的色块
    if (it.tint) it.color.multiply(it.tint);
  }

  /** 各批整个儿只用来投影子；真正画的时候逐个挑（见 drawlist.js） */
  _lists(scene, data) {
    const count = new Map();
    for (const b of this.batches) count.set(b.ref.geometry, (count.get(b.ref.geometry) || 0) + b.n);
    const lod = lodSets(count, LOD_ERR);
    const sources = this.batches.map((b) => {
      const { ref, rest, n, mesh } = b;
      const { radius, center } = ref.geometry.boundingSphere;
      const s = { mesh, data, first: b.first, n, up: 0, rad: new Float32Array(n), size: new Float32Array(n), scl: new Float32Array(n), lod: lod.get(ref.geometry), sphere: mesh.boundingSphere, far: ref.far };
      for (let i = 0; i < n; i++) {
        const [x, y, z] = [Math.abs(rest[i * 10 + 7]), Math.abs(rest[i * 10 + 8]), Math.abs(rest[i * 10 + 9])];
        s.scl[i] = Math.max(x, y, z);
        s.rad[i] = (radius + center.length()) * s.scl[i] * 1.12; // 小件凝聚出来时会胀过头一点
        s.size[i] = 2 * Math.max(ref.half.x * x, ref.half.y * y, ref.half.z * z);
      }
      return s;
    });
    this.lists = new DrawLists(scene, sources, this.batches.map((b) => b.mesh), {
      stride: INST,
      bind: (mesh, geo, inst, first) => {
        mesh.instanceMatrix = new THREE.InterleavedBufferAttribute(inst, 16, first);
        mesh.instanceColor = new THREE.InterleavedBufferAttribute(inst, 3, first + 16);
        geo.setAttribute('aFx', new THREE.InterleavedBufferAttribute(inst, 4, first + 19));
      },
    });
  }

  /** 这几批不进水面倒影 */
  noMirror(meshes) {
    const set = new Set(meshes);
    for (const s of this.lists.sources) if (set.has(s.mesh)) s.noMirror = true;
  }

  /** 把所有构件摆到复原进度 p 对应的姿态。只更新发生变化的构件。 */
  setProgress(p) {
    if (p === this.progress) return false;
    this.progress = p;
    let touched = false;
    const errs = p < 0.8 ? [0.015, 0.045] : [1e-4, 1e-4]; // 复原到八成，风化就退尽了（app.js 的 uWeather）：条石又是方的，用不着细网格
    if (this.wornErr[1] !== errs[0]) {
      [this.wornErr[1], this.wornErr[2]] = errs;
      touched = true;
    }
    const data = this.inst.array;
    for (const b of this.batches) {
      let dirty = false;
      const { rest, ruin } = b;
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
        const w = b.first + i * INST;
        _m.toArray(data, w);
        data[w + 19] = glow;
        data[w + 20] = hide;
      }
      if (dirty) {
        this.inst.addUpdateRange(b.first, b.n * INST); // 只上传变了的这一批（相邻的几批 three 会并成一段）
        touched = true;
      }
    }
    if (touched) {
      this.inst.needsUpdate = true;
      this.lists.version++;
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
