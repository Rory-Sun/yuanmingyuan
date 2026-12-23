import { simplify } from './simplify.js';
import { thinGrid } from './thingrid.js';

// 后台线程：给远处用的精简几何体、把地形里平的地方收成大三角形。都是进了景区以后慢慢做，做好一个换一个。
self.onmessage = ({ data: job }) => {
  if (job.kind === 'grid') {
    const index = job.errs.map((e) => thinGrid(job, e));
    self.postMessage({ id: job.id, index }, index.map((a) => a.buffer));
    return;
  }
  // 一级接着一级：下一级从上一级的结果接着收
  let last = { attrs: job.attrs, index: job.index };
  const out = [];
  for (const eps of job.errs) {
    const n = last.index.length / 3;
    const g = n > (eps < 0.06 ? 60 : 24) ? simplify(last, eps) : null; // 本来就没几个三角形的，近处那一级不必换
    // 省不了多少的不要；收得只剩几片的也不要（一块三米的石头不能因为误差许了一米就没了）
    if (!g || g.index.length / 3 > n * 0.75 || g.index.length / 3 < 8) {
      out.push(null);
      continue;
    }
    last = g;
    // 交给显卡时各属性交错放在一个缓冲区里
    const stride = g.attrs.reduce((s, a) => s + a.n, 0);
    const nv = g.attrs[0].arr.length / g.attrs[0].n;
    const data = new Float32Array(nv * stride);
    const layout = [];
    let of = 0;
    for (const a of g.attrs) {
      for (let i = 0; i < nv; i++) for (let j = 0; j < a.n; j++) data[i * stride + of + j] = a.arr[i * a.n + j];
      layout.push([a.name, a.n, of]);
      of += a.n;
    }
    out.push({ data, stride, layout, index: g.index.slice() });
  }
  self.postMessage({ id: job.id, out }, out.filter(Boolean).flatMap((o) => [o.data.buffer, o.index.buffer]));
};
