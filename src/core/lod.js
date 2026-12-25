import * as THREE from 'three';
import LodWorker from '../geo/simplify.worker.js?worker&inline';

/**
 * 远处用的精简几何体：在后台线程里排队做，做好一个换一个（没做好之前先用原样，画面是对的，只是慢些）。
 * version 每做好一个加一 —— 画面不动的时候也要据此重排一次要画的清单（见 drawlist.js）
 */
export const lods = { version: 0, count: 0, left: 0 };

const queue = [];
const crew = Array.from({ length: (navigator.hardwareConcurrency || 4) >= 8 ? 2 : 1 }, () => ({ worker: null, busy: null })); // 处理器线程多的用两个后台线程
let dead = false;
function giveUp() {
  dead = true; // 后台线程用不了：不换精简版
  lods.left = 0;
}
function pump() {
  for (const w of crew) {
    if (w.busy || dead || !queue.length) continue;
    if (!w.worker) {
      try {
        w.worker = new LodWorker();
      } catch (e) {
        giveUp();
        return;
      }
      w.worker.onmessage = ({ data }) => {
        const job = w.busy;
        w.busy = null;
        lods.left--;
        job.done(data);
        lods.version++;
        pump();
      };
      w.worker.onerror = giveUp;
    }
    w.busy = queue.shift();
    const [msg, transfer] = w.busy.make();
    w.worker.postMessage(msg, transfer);
  }
}
/** jobs：[{ weight 省得多的先做, make, done }]。后来的一批（刚进的景区）排在前面 */
function enqueue(jobs) {
  jobs.sort((a, b) => b.weight - a.weight);
  queue.unshift(...jobs);
  lods.left += jobs.length;
  pump();
}

const trisOf = (g) => Math.min(g.drawRange.count, g.index.count) / 3;

/** 打好包的几何体（见 pieces.js 的 packGeometries）里自己的那一段抄出来 */
function unpack(geo) {
  const { start, count } = geo.drawRange;
  const index = new Uint32Array(geo.index.array.subarray(start, start + Math.min(count, geo.index.count - start)));
  let nv = 0;
  for (const i of index) if (i >= nv) nv = i + 1;
  const attrs = Object.entries(geo.attributes).map(([name, a]) => {
    const n = a.itemSize;
    const [src, st, of] = a.isInterleavedBufferAttribute ? [a.data.array, a.data.stride, a.offset] : [a.array, n, 0];
    if (st === n) return { name, n, arr: src.slice(of, of + nv * n) };
    const arr = new Float32Array(nv * n);
    for (let i = 0; i < nv; i++) for (let j = 0; j < n; j++) arr[i * n + j] = src[i * st + of + j];
    return { name, n, arr };
  });
  return { attrs, index };
}

/** 一种几何体的各级：{ geo: [原样, 一级 | null, …], errs: [0, 米, …] }。只有一级的（本来就没几个三角形）errs 就是 [0] */
export function lodSets(list, errs) {
  const jobs = [];
  const sets = new Map();
  for (const [geo, count] of list) {
    const a = geo.attributes;
    const { far } = geo.userData; // 自带远处用的几份：{ geo: [由细到粗], errs }
    if (far) {
      sets.set(geo, { geo: [geo, ...far.geo], errs: far.errs });
      continue;
    }
    // 浮雕的图集坐标（aTile）一块一个样，不能取平均；whole：点名不要精简的
    if (!geo.index || !a.normal || a.aTile || geo.userData.whole || trisOf(geo) < 40) {
      sets.set(geo, { geo: [geo], errs: [0] });
      continue;
    }
    const e = geo.userData.errs || errs; // 件小而密的（雕像、花格）自带一串更细的误差：离得不远就能换
    const set = { geo: [geo, ...e.slice(1).map(() => null)], errs: e };
    sets.set(geo, set);
    jobs.push({
      weight: trisOf(geo) * count,
      make: () => {
        const u = unpack(geo);
        return [{ kind: 'piece', ...u, errs: e.slice(1) }, [u.index.buffer, ...u.attrs.map((x) => x.arr.buffer)]];
      },
      done: ({ out }) =>
        out.forEach((o, l) => {
          if (!o) return;
          const g = new THREE.BufferGeometry();
          const buffer = new THREE.InterleavedBuffer(o.data, o.stride);
          for (const [name, n, of] of o.layout) g.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, n, of));
          g.setIndex(new THREE.BufferAttribute(o.index, 1));
          set.geo[l + 1] = g;
          lods.count++;
        }),
    });
  }
  enqueue(jobs);
  return sets;
}

/**
 * 一张规则网格的地面：平的地方收成大三角形。errs 由小到大，各做一份索引，接在一个缓冲区里；
 * done(段) 拿到 [[起点, 个数], …]，画的时候挑一段
 */
export function thinTerrain(geo, nx, nz, errs, done) {
  enqueue([
    {
      weight: 1e9,
      make: () => {
        const c = (n) => geo.attributes[n].array.slice();
        const job = { kind: 'grid', pos: c('position'), nor: c('normal'), out: c('aOut'), nx, nz, errs };
        return [job, [job.pos.buffer, job.nor.buffer, job.out.buffer]];
      },
      done: ({ index }) => {
        const all = new Uint32Array(index.reduce((s, a) => s + a.length, 0));
        const parts = [];
        let at = 0;
        for (const a of index) {
          all.set(a, at);
          parts.push([at, a.length]);
          at += a.length;
        }
        geo.setIndex(new THREE.BufferAttribute(all, 1));
        geo.setDrawRange(...parts[0]);
        done(parts);
      },
    },
  ]);
}
