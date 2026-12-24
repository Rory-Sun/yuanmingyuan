import * as THREE from 'three';
import { lods } from './lod.js';

/**
 * 每台相机各一份"这一帧要画的清单"。
 *
 * 原来一批构件（同几何体、同材质、同一片院子）、一格子树要么整批画、要么整批不画：站在正大光明殿前，身后的、四百米外的、
 * 小到不足一个像素的，全都照原样过一遍显卡。三角形是这里最大的开销（把画面缩到十六分之一，倒影那一道一点没快，主画面还剩六成）。
 * 现在逐个挑：看不见的不要，在画面上不到一个像素的不要，远的换精简的几何体（见 lod.js），挑中的抄进这台相机自己的实例缓冲区。
 * 主镜头和水面倒影各一份：倒影的画面小、又在晃，可以换得早一些。
 *
 * 原来那些整批的网格还在，只用来投影子（放在第 1 层，主镜头看不见；平时连组一起藏着，要重画阴影的那一帧才露出来）。
 */
const F = new Float64Array(20); // 视锥的五个面（不要远面：远处的靠大小筛）
const _pv = new THREE.Matrix4();
function planes(cam) {
  if (!cam.projectionMatrix) {
    // 朝六面拍的 CubeCamera（它自己没有投影矩阵）：不筛方向
    for (let i = 0; i < 5; i++) F.set([0, 0, 0, 1e9], i * 4);
    return;
  }
  const e = _pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
  for (let i = 0; i < 5; i++) {
    const r = i === 4 ? 2 : i >> 1;
    const s = i & 1 ? -1 : 1;
    const a = e[3] + s * e[r];
    const b = e[7] + s * e[r + 4];
    const c = e[11] + s * e[r + 8];
    const d = e[15] + s * e[r + 12];
    const l = 1 / Math.hypot(a, b, c);
    F[i * 4] = a * l;
    F[i * 4 + 1] = b * l;
    F[i * 4 + 2] = c * l;
    F[i * 4 + 3] = d * l;
  }
}

const MAXL = 6;
const cnt = new Int32Array(MAXL);
const hash = new Int32Array(MAXL);
const near = new Float64Array(MAXL);
const nearI = new Int32Array(MAXL);
const lim = new Float64Array(MAXL);

class DrawList {
  constructor(owner, name) {
    this.owner = owner;
    this.group = new THREE.Group();
    this.group.name = name;
    this.group.updateMatrixWorld = () => {}; // 里面的东西都已经是世界坐标，不必每帧往下算矩阵
    const { sources, stride } = owner;
    let at = 0;
    this.slots = sources.map((s) =>
      s.lod.errs.map(() => {
        const slot = { first: at, mesh: null, count: 0, hash: 0 };
        at += s.n * stride;
        return slot;
      }),
    );
    this.data = new Float32Array(at);
    this.inst = new THREE.InstancedInterleavedBuffer(this.data, stride, 1);
    this.inst.setUsage(THREE.DynamicDrawUsage);
    this.seen = new Float64Array(35);
    this.tris = 0;
    // 半透明的按登记的先后画，先建好（three 拿编号排先后）
    sources.forEach((s, i) => s.mesh.material.transparent && this._mesh(s, this.slots[i][0], 0));
  }

  _mesh(s, slot, l) {
    const from = s.lod.geo[l];
    const geo = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(from.attributes)) geo.setAttribute(name, a);
    geo.setIndex(from.index);
    geo.setDrawRange(from.drawRange.start, from.drawRange.count);
    const m = new THREE.InstancedMesh(geo, s.mesh.material, 0);
    this.owner.bind(m, geo, this.inst, slot.first);
    m.frustumCulled = false; // 已经逐个挑过了
    m.boundingSphere = new THREE.Sphere(); // three 按球心的远近排先后：填最近的那一个
    m.receiveShadow = s.mesh.receiveShadow;
    m.matrixAutoUpdate = false;
    m.userData.view = true;
    m.userData.region = s.mesh.userData.region;
    m.visible = false;
    this.group.add(m);
    slot.mesh = m;
    slot.tris = Math.min(from.drawRange.count, from.index.count) / 3;
  }

  /**
   * 照这台相机重排清单。height 是画布高（像素）；tau 精简几何体的误差最多许几个像素；minPx 小于几个像素的不画。
   * 相机没动、构件没动、也没有新做好的精简版时什么也不做
   */
  fit(cam, height, tau, minPx) {
    const { owner, seen } = this;
    if (cam.projectionMatrix) cam.updateMatrixWorld();
    let same = true;
    const put = (i, v) => {
      if (seen[i] !== v) {
        seen[i] = v;
        same = false;
      }
    };
    const me = cam.matrixWorld.elements;
    const pe = cam.projectionMatrix?.elements; // 朝六面拍的 CubeCamera 没有
    for (let i = 0; i < 16; i++) {
      put(i, me[i]);
      put(16 + i, pe ? pe[i] : -1);
    }
    put(32, height + lods.version * 65536);
    put(34, tau);
    const moved = seen[33] !== owner.version;
    put(33, owner.version);
    if (same) return;

    planes(cam);
    const k = pe ? 0.5 * height * pe[5] : height / 2; // 一米远处的一米有多少像素
    const cx = me[12];
    const cy = me[13];
    const cz = me[14];
    const { sources, stride, life, gone, grow } = owner;
    const out = this.data;
    const [ax, ay, az, aw, bx, by, bz, bw, dx, dy, dz, dw, ex, ey, ez, ew, gx, gy, gz, gw] = F;
    let r0 = -1; // 攒着要上传的一段
    let r1 = -1;
    this.tris = 0;
    for (let si = 0; si < sources.length; si++) {
      const s = sources[si];
      const slots = this.slots[si];
      const nl = slots.length;
      for (let l = 0; l < nl; l++) {
        cnt[l] = hash[l] = 0;
        near[l] = 1e9;
        lim[l] = l === 0 ? 0 : s.lod.geo[l] ? (s.lod.errs[l] * k) / tau : Infinity; // 远过它就能用这一级（乘上构件自己的缩放）
      }
      const sp = s.sphere;
      const on =
        s.mesh.visible &&
        !(s.noMirror && this === owner.mirror) &&
        (!sp || (ax * sp.center.x + ay * sp.center.y + az * sp.center.z + aw > -sp.radius && bx * sp.center.x + by * sp.center.y + bz * sp.center.z + bw > -sp.radius && gx * sp.center.x + gy * sp.center.y + gz * sp.center.z + gw > -sp.radius));
      if (on) {
        const { data, first, n, rad, size, scl, up, far = Infinity } = s;
        for (let i = 0; i < n; i++) {
          const w = first + i * stride;
          if (life) {
            const now = data[w + 19];
            const then = data[w + 20];
            if (now * (1 - gone) <= 0 && then * grow <= 0 && now * then <= 0) continue; // 这时候没有这棵树
          } else if (data[w] === 0 && data[w + 1] === 0 && data[w + 2] === 0) continue; // 还没出场
          const x = data[w + 12];
          const y = data[w + 13] + up * scl[i];
          const z = data[w + 14];
          const r = -rad[i];
          if (ax * x + ay * y + az * z + aw < r || bx * x + by * y + bz * z + bw < r || dx * x + dy * y + dz * z + dw < r || ex * x + ey * y + ez * z + ew < r || gx * x + gy * y + gz * z + gw < r) continue;
          const d = Math.max(0.1, Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy) + (z - cz) * (z - cz)) + r);
          if (d > far || size[i] * k < minPx * d) continue;
          let l = nl - 1;
          while (l > 0 && d < lim[l] * scl[i]) l--;
          const o = slots[l].first + cnt[l]++ * stride;
          for (let j = 0; j < stride; j++) out[o + j] = data[w + j];
          hash[l] = (Math.imul(hash[l], 31) + i + 1) | 0;
          if (d < near[l]) {
            near[l] = d;
            nearI[l] = o;
          }
        }
      }
      for (let l = 0; l < nl; l++) {
        const slot = slots[l];
        const c = cnt[l];
        if (!c) {
          if (slot.mesh) slot.mesh.visible = false;
          slot.count = 0;
          continue;
        }
        if (!slot.mesh) this._mesh(s, slot, l);
        const m = slot.mesh;
        m.visible = true;
        m.count = c;
        this.tris += c * slot.tris;
        if (m.material.transparent && sp) m.boundingSphere.center.copy(sp.center);
        else m.boundingSphere.center.set(out[nearI[l] + 12], out[nearI[l] + 13], out[nearI[l] + 14]);
        if (!moved && slot.count === c && slot.hash === hash[l]) continue; // 还是上回那几个：不用再传
        slot.count = c;
        slot.hash = hash[l];
        // 隔得不远的几段并成一段传：一次多传几千字节，比多调用一次便宜
        const f1 = slot.first + c * stride;
        if (r1 >= 0 && slot.first - r1 < 6000) r1 = f1;
        else {
          if (r1 >= 0) this.inst.addUpdateRange(r0, r1 - r0);
          r0 = slot.first;
          r1 = f1;
        }
      }
    }
    if (r1 >= 0) {
      this.inst.addUpdateRange(r0, r1 - r0);
      this.inst.needsUpdate = true;
    }
  }
}

export class DrawLists {
  /**
   * parent 挂在哪个组底下。
   * sources：[{ mesh 材质、收不收影子照它, data 实例数据, first 从第几个数开始, n, rad 每个的包围球半径, size 每个最长的一边,
   *            scl 每个的缩放, up 球心比原点高多少（乘缩放）, lod 各级几何体（见 lod.js）, sphere 整批的包围球（没有就不先筛）, far 多远以外不画（没有就只看大小） }]
   * casters：只用来投影子的那些网格。bind(mesh, geo, 缓冲区, 起点)：把实例属性接上
   */
  constructor(parent, sources, casters, { stride, bind, life = false }) {
    this.sources = sources;
    this.stride = stride;
    this.bind = bind;
    this.life = life; // 树：第 19、20 个数是今天、盛时在不在
    this.gone = 0;
    this.grow = 1;
    this.version = 0; // 构件动过、复原进度变过就加一
    this.casters = new THREE.Group();
    this.casters.name = 'casters';
    this.casters.visible = false;
    this.casters.updateMatrixWorld = () => {};
    for (const m of casters) {
      m.layers.set(1);
      this.casters.add(m);
    }
    this.main = new DrawList(this, 'view');
    this.mirror = new DrawList(this, 'mirror');
    this.mirror.group.visible = false;
    parent.add(this.casters, this.main.group, this.mirror.group);
  }

  /** 接下来画主镜头还是倒影 */
  use(mirror) {
    this.main.group.visible = !mirror;
    this.mirror.group.visible = mirror;
  }
}
