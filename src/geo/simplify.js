/**
 * 远处用的精简几何体（纯计算，不碰 three，在后台线程里跑，见 simplify.worker.js）。
 *
 * 一座歇山顶三万个三角形，五百米外在画面上只有几十个像素 —— 每个像素摊到几百个三角形，显卡全白算了。
 * 这里给一个几何体做出误差不超过 eps 米的精简版：换上去的条件是 eps 在画面上不到一个像素，所以看不出换过。
 * 分两步：
 *   1. 空间按 eps 见方分格，同一格里的顶点并成一个（位置取平均；朝向或贴图坐标差得多的各留一份，棱角和接缝不会糊掉）；
 *   2. 边收缩：一个顶点挪到邻居身上，离它原来所在的那几个面都不超过 eps，就收掉 —— 平的地方因此只剩几个大三角形。
 * 收缩时法线、顶点色一路按面积累加取平均：一垄垄瓦收平以后，屋面拿到的是整片瓦的平均朝向和平均深浅，不是碰巧留下的那一个顶点的；
 * 按面积而不是按个数：石块倒角那一圈小面不会把大平面的朝向带歪。
 */
/** attrs：[{ name, n 每个顶点几个数, arr }]；src：三角形索引。返回同样格式的一份 { attrs, index } */
export function simplify({ attrs: A, index: src }, eps) {
  const ni = src.length;
  const nv = A[0].arr.length / A[0].n;
  const names = A.map((a) => a.name);
  const by = Object.fromEntries(A.map((a) => [a.name, a]));
  const P = by.position;
  const N = by.normal;
  const U = by.uv;
  if (!N) return null;

  // ---------- 1. 分格合并 ----------
  let mx = Infinity;
  let my = Infinity;
  let mz = Infinity;
  for (let i = 0, o = 0; i < nv; i++, o += 3) {
    if (P.arr[o] < mx) mx = P.arr[o];
    if (P.arr[o + 1] < my) my = P.arr[o + 1];
    if (P.arr[o + 2] < mz) mz = P.arr[o + 2];
  }
  // 每个顶点分摊到多大的面积
  const area = new Float32Array(nv).fill(1e-9);
  for (let i = 0; i < ni; i += 3) {
    const a = src[i] * 3;
    const b = src[i + 1] * 3;
    const c = src[i + 2] * 3;
    const p = P.arr;
    const ux = p[b] - p[a];
    const uy = p[b + 1] - p[a + 1];
    const uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a];
    const vy = p[c + 1] - p[a + 1];
    const vz = p[c + 2] - p[a + 2];
    const s = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    for (let j = 0; j < 3; j++) area[src[i + j]] += s;
  }
  const inv = 1 / eps;
  const cells = new Map();
  const vClu = new Int32Array(nv); // 顶点 → 簇
  const cCell = []; // 簇 → 格
  const next = []; // 同一格里的下一个簇
  const cSrc = []; // 簇里头一个顶点
  const head = []; // 格 → 头一个簇
  const cNum = []; // 簇里几个顶点
  const uvTol = Math.min(0.6, 6 * eps + 0.02); // 0 和 1 是一段花纹的两头，再远也不能并到一起
  const norTol = eps < 0.06 ? 0.8 : 0.45; // 近处用的那一级：四十五度的棱还要看得出是棱
  for (let i = 0; i < nv; i++) {
    const p = i * 3;
    const key = Math.floor((P.arr[p] - mx) * inv) + Math.floor((P.arr[p + 1] - my) * inv) * 4096 + Math.floor((P.arr[p + 2] - mz) * inv) * 16777216;
    let cell = cells.get(key);
    if (cell === undefined) {
      cell = head.length;
      cells.set(key, cell);
      head.push(-1);
    }
    const n = i * 3;
    let c = head[cell];
    for (; c >= 0; c = next[c]) {
      const m = cSrc[c] * 3;
      if (N.arr[n] * N.arr[m] + N.arr[n + 1] * N.arr[m + 1] + N.arr[n + 2] * N.arr[m + 2] < norTol) continue;
      if (U) {
        const a = i * 2;
        const b = cSrc[c] * 2;
        if (Math.abs(U.arr[a] - U.arr[b]) > uvTol || Math.abs(U.arr[a + 1] - U.arr[b + 1]) > uvTol) continue;
      }
      break;
    }
    if (c < 0) {
      c = cCell.length;
      cCell.push(cell);
      cSrc.push(i);
      cNum.push(0);
      next.push(head[cell]);
      head[cell] = c;
    }
    cNum[c]++;
    vClu[i] = c;
  }
  const nc = cCell.length;
  const nCell = head.length;
  // 每个簇的各项属性取平均；格的位置取格里所有顶点的平均（几个簇共用一个位置，接缝处不裂）
  const val = A.map((a) => new Float32Array(nc * a.n));
  const pos = new Float64Array(nCell * 3);
  const cnt = new Uint32Array(nCell);
  const kN = names.indexOf('normal');
  const kC = names.indexOf('color');
  const kU = names.indexOf('uv');
  const weight = new Float32Array(nc); // 簇攒下的面积
  for (let i = 0; i < nv; i++) {
    const c = vClu[i];
    for (let k = 0; k < A.length; k++) {
      const a = A[k];
      const w = k === kN || k === kC ? area[i] : 1;
      for (let j = 0, o = i * a.n; j < a.n; j++) val[k][c * a.n + j] += a.arr[o + j] * w;
    }
    weight[c] += area[i];
    const q = cCell[c];
    const p = i * 3;
    pos[q * 3] += P.arr[p];
    pos[q * 3 + 1] += P.arr[p + 1];
    pos[q * 3 + 2] += P.arr[p + 2];
    cnt[q]++;
  }
  for (let q = 0; q < nCell; q++) for (let j = 0; j < 3; j++) pos[q * 3 + j] /= cnt[q];
  for (let k = 0; k < A.length; k++) {
    if (k === kN || k === kC) continue; // 这两样后面还要接着累加，最后再除
    for (let c = 0; c < nc; c++) for (let j = 0; j < A[k].n; j++) val[k][c * A[k].n + j] /= cNum[c];
  }

  // 三角形：角上记簇
  let nt = 0;
  const T = new Int32Array(ni);
  const seen = new Set();
  for (let i = 0; i < ni; i += 3) {
    let a = vClu[src[i]];
    let b = vClu[src[i + 1]];
    let c = vClu[src[i + 2]];
    const x = cCell[a];
    const y = cCell[b];
    const z = cCell[c];
    if (x === y || y === z || x === z) continue;
    const lo = Math.min(x, y, z);
    if (y === lo) [a, b, c] = [b, c, a];
    else if (z === lo) [a, b, c] = [c, a, b];
    const key = (cCell[a] * nCell + cCell[b]) * nCell + cCell[c];
    if (seen.has(key)) continue;
    seen.add(key);
    T[nt * 3] = a;
    T[nt * 3 + 1] = b;
    T[nt * 3 + 2] = c;
    nt++;
  }

  // ---------- 2. 边收缩 ----------
  // 每一格攒着它碰过的那些面（二次误差矩阵，十个数）；挪到新位置时到这些面的距离平方和就是误差
  const Q = new Float64Array(nCell * 10);
  const plane = (q, a, b, c, d) => {
    const o = q * 10;
    Q[o] += a * a;
    Q[o + 1] += a * b;
    Q[o + 2] += a * c;
    Q[o + 3] += a * d;
    Q[o + 4] += b * b;
    Q[o + 5] += b * c;
    Q[o + 6] += b * d;
    Q[o + 7] += c * c;
    Q[o + 8] += c * d;
    Q[o + 9] += d * d;
  };
  const edges = new Map();
  const nrm = (i, out) => {
    const a = cCell[T[i * 3]] * 3;
    const b = cCell[T[i * 3 + 1]] * 3;
    const c = cCell[T[i * 3 + 2]] * 3;
    const ux = pos[b] - pos[a];
    const uy = pos[b + 1] - pos[a + 1];
    const uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a];
    const vy = pos[c + 1] - pos[a + 1];
    const vz = pos[c + 2] - pos[a + 2];
    out[0] = uy * vz - uz * vy;
    out[1] = uz * vx - ux * vz;
    out[2] = ux * vy - uy * vx;
    const l = Math.hypot(out[0], out[1], out[2]) || 1;
    out[0] /= l;
    out[1] /= l;
    out[2] /= l;
  };
  const n0 = [0, 0, 0];
  const face = new Float32Array(nt * 3);
  for (let i = 0; i < nt; i++) {
    nrm(i, n0);
    face.set(n0, i * 3);
    const a = cCell[T[i * 3]] * 3;
    const d = -(n0[0] * pos[a] + n0[1] * pos[a + 1] + n0[2] * pos[a + 2]);
    for (let j = 0; j < 3; j++) {
      const p = cCell[T[i * 3 + j]];
      const q = cCell[T[i * 3 + ((j + 1) % 3)]];
      plane(p, n0[0], n0[1], n0[2], d);
      const e = p < q ? p * nCell + q : q * nCell + p;
      const at = edges.get(e);
      if (at) at.push(i);
      else edges.set(e, [i]);
    }
  }
  // 轮廓边：这一面到这里为止，边那头没有接着的面。薄片（山花上贴的金绶带）并完以后正反两面叠在一起，
  // 边上虽有两个三角形，却是一正一反 —— 也算，不然整片都在一个平面里，会被当成平地收光
  const rims = [];
  for (const [e, at] of edges) {
    for (const i of at) if (!at.some((j) => j !== i && face[i * 3] * face[j * 3] + face[i * 3 + 1] * face[j * 3 + 1] + face[i * 3 + 2] * face[j * 3 + 2] > -0.5)) rims.push([e, i]);
  }
  for (const [e, i] of rims) {
    const p = Math.floor(e / nCell);
    const q = e - p * nCell;
    nrm(i, n0);
    let ex = pos[q * 3] - pos[p * 3];
    let ey = pos[q * 3 + 1] - pos[p * 3 + 1];
    let ez = pos[q * 3 + 2] - pos[p * 3 + 2];
    const l = Math.hypot(ex, ey, ez) || 1;
    ex /= l;
    ey /= l;
    ez /= l;
    const a = ey * n0[2] - ez * n0[1];
    const b = ez * n0[0] - ex * n0[2];
    const c = ex * n0[1] - ey * n0[0];
    const d = -(a * pos[p * 3] + b * pos[p * 3 + 1] + c * pos[p * 3 + 2]);
    plane(p, a, b, c, d);
    plane(q, a, b, c, d);
  }
  const cost = (p, q) => {
    // p 收到 q 身上
    const x = pos[q * 3];
    const y = pos[q * 3 + 1];
    const z = pos[q * 3 + 2];
    const a = p * 10;
    const b = q * 10;
    return (
      x * (x * (Q[a] + Q[b]) + 2 * (y * (Q[a + 1] + Q[b + 1]) + z * (Q[a + 2] + Q[b + 2]) + Q[a + 3] + Q[b + 3])) +
      y * (y * (Q[a + 4] + Q[b + 4]) + 2 * (z * (Q[a + 5] + Q[b + 5]) + Q[a + 6] + Q[b + 6])) +
      z * (z * (Q[a + 7] + Q[b + 7]) + 2 * (Q[a + 8] + Q[b + 8])) +
      Q[a + 9] +
      Q[b + 9]
    );
  };
  /**
   * 三角形 t 的 p 那个角挪到 q：换到 q 的哪一个簇上。没有贴图的挑朝向最像的；有贴图的，照这个三角形自己的贴图坐标往外推，
   * 推到 q 该是多少，挑对得上的那一个 —— 都对不上（跨过了接缝）就是 -1，这条边不能收。
   * 贴图对得上、朝向却差太远（q 那里只有倒角的朝向）：返回自己，把自己的朝向带过去，免得大平面借了四十五度的朝向、看着发鼓
   */
  const keepTol = eps < 0.06 ? 0.8 : 0.3;
  const uvs = val[kU];
  const uvTo = kU >= 0 ? uvs.slice() : null;
  const pick = (t, corner, q) => {
    const from = T[t * 3 + corner];
    const f = from * 3;
    const nv0 = val[kN];
    const fl = Math.hypot(nv0[f], nv0[f + 1], nv0[f + 2]) || 1;
    let u = 0;
    let v = 0;
    let tol = 0;
    if (kU >= 0) {
      const cb = T[t * 3 + ((corner + 1) % 3)];
      const cc = T[t * 3 + ((corner + 2) % 3)];
      const a = cCell[from] * 3;
      const b = cCell[cb] * 3;
      const c = cCell[cc] * 3;
      const e = q * 3;
      const ux = pos[b] - pos[a];
      const uy = pos[b + 1] - pos[a + 1];
      const uz = pos[b + 2] - pos[a + 2];
      const vx = pos[c] - pos[a];
      const vy = pos[c + 1] - pos[a + 1];
      const vz = pos[c + 2] - pos[a + 2];
      const dx = pos[e] - pos[a];
      const dy = pos[e + 1] - pos[a + 1];
      const dz = pos[e + 2] - pos[a + 2];
      const uu = ux * ux + uy * uy + uz * uz;
      const vv = vx * vx + vy * vy + vz * vz;
      const uv = ux * vx + uy * vy + uz * vz;
      const det = uu * vv - uv * uv;
      if (det > 1e-6 * uu * vv) {
        const du = dx * ux + dy * uy + dz * uz;
        const dv = dx * vx + dy * vy + dz * vz;
        const s = (du * vv - dv * uv) / det;
        const r = (dv * uu - du * uv) / det;
        const u0 = uvs[from * 2];
        const v0 = uvs[from * 2 + 1];
        const u1 = uvs[cb * 2] - u0;
        const v1 = uvs[cb * 2 + 1] - v0;
        const u2 = uvs[cc * 2] - u0;
        const v2 = uvs[cc * 2 + 1] - v0;
        u = u0 + s * u1 + r * u2;
        v = v0 + s * v1 + r * v2;
        tol = 0.01 + 3 * eps * Math.sqrt(Math.max((u1 * u1 + v1 * v1) / uu, (u2 * u2 + v2 * v2) / vv));
      }
    }
    let best = -1;
    let bs = -Infinity;
    let near = false;
    for (let c = head[q]; c >= 0; c = next[c]) {
      const g = c * 3;
      const gl = Math.hypot(nv0[g], nv0[g + 1], nv0[g + 2]) || 1;
      let s = (nv0[f] * nv0[g] + nv0[f + 1] * nv0[g + 1] + nv0[f + 2] * nv0[g + 2]) / (fl * gl);
      const facing = s > keepTol;
      if (tol) {
        const d = Math.hypot(uvs[c * 2] - u, uvs[c * 2 + 1] - v) / tol;
        if (d > 1) continue;
        s -= d;
      }
      near = true;
      if (facing && s > bs) {
        bs = s;
        best = c;
      }
    }
    if (best >= 0 || !near) return best;
    if (tol) {
      uvTo[from * 2] = u;
      uvTo[from * 2 + 1] = v;
    }
    return from;
  };
  const start = new Int32Array(nCell + 1);
  const lock = new Uint8Array(nCell);
  const PASSES = 14;
  const lim = eps * eps * 0.6;
  const adj = new Int32Array(nt * 3);
  const to = new Int32Array(nt * 3); // 与 adj 对应：那个角挪过去以后用哪个簇
  const merged = new Int32Array(nc); // 这个簇的朝向、颜色是第几次收边时并给别人的（同一次里只并一回）
  let stamp = 0;
  const n1 = [0, 0, 0];
  for (let pass = 0; pass < PASSES; pass++) {
    // 每一格挨着哪些三角形
    start.fill(0);
    for (let i = 0; i < nt * 3; i++) start[cCell[T[i]] + 1]++;
    for (let q = 0; q < nCell; q++) start[q + 1] += start[q];
    const fill = start.slice(0, nCell);
    for (let i = 0; i < nt * 3; i++) adj[fill[cCell[T[i]]]++] = (i / 3) | 0;
    lock.fill(0);
    const thr = lim * Math.min(1, ((pass + 1) / (PASSES - 4)) ** 2);
    let done = 0;
    for (let i = 0; i < nt; i++) {
      if (T[i * 3] < 0) continue;
      for (let j = 0; j < 3; j++) {
        let p = cCell[T[i * 3 + j]];
        let q = cCell[T[i * 3 + ((j + 1) % 3)]];
        if (lock[p] || lock[q]) continue;
        let e = cost(p, q);
        const e2 = cost(q, p);
        if (e2 < e) {
          [p, q] = [q, p];
          e = e2;
        }
        if (e > thr) continue;
        // p 周围不挨着 q 的三角形，挪过去以后不能翻面、不能塌成一条线
        let ok = true;
        const px = pos[p * 3];
        const py = pos[p * 3 + 1];
        const pz = pos[p * 3 + 2];
        for (let k = start[p]; k < start[p + 1] && ok; k++) {
          const t = adj[k];
          if (T[t * 3] < 0) continue;
          const a = cCell[T[t * 3]];
          const b = cCell[T[t * 3 + 1]];
          const c = cCell[T[t * 3 + 2]];
          if (a === q || b === q || c === q) {
            to[k] = -2;
            continue;
          }
          to[k] = 0;
          nrm(t, n0);
          pos[p * 3] = pos[q * 3];
          pos[p * 3 + 1] = pos[q * 3 + 1];
          pos[p * 3 + 2] = pos[q * 3 + 2];
          nrm(t, n1);
          pos[p * 3] = px;
          pos[p * 3 + 1] = py;
          pos[p * 3 + 2] = pz;
          if (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < 0.3) ok = false;
        }
        for (let k = start[p]; k < start[p + 1] && ok; k++) {
          const t = adj[k];
          if (T[t * 3] < 0 || to[k] < 0) continue;
          to[k] = pick(t, cCell[T[t * 3]] === p ? 0 : cCell[T[t * 3 + 1]] === p ? 1 : 2, q);
          if (to[k] < 0) ok = false;
        }
        if (!ok) continue;
        stamp++;
        const moved = [];
        for (let k = start[p]; k < start[p + 1]; k++) {
          const t = adj[k];
          if (T[t * 3] < 0) continue;
          let corner = -1;
          let dead = false;
          for (let m = 0; m < 3; m++) {
            const g = cCell[T[t * 3 + m]];
            if (g === p) corner = m;
            else if (g === q) dead = true;
          }
          if (corner < 0) continue;
          const from = T[t * 3 + corner];
          // 塌掉的三角形两个角都在：它自己就说明了 p 的这个簇接着 q 的哪一个
          let best = to[k];
          if (best < 0) for (let m = 0; m < 3; m++) if (cCell[T[t * 3 + m]] === q) best = T[t * 3 + m];
          if (best === from) moved.push(from);
          else if (merged[from] !== stamp) {
            merged[from] = stamp;
            for (const kk of [kN, kC]) {
              if (kk < 0) continue;
              const w = A[kk].n;
              for (let m = 0; m < w; m++) val[kk][best * w + m] += val[kk][from * w + m];
            }
            weight[best] += weight[from];
          }
          if (dead) T[t * 3] = -1;
          else T[t * 3 + corner] = best;
        }
        for (const c of moved) {
          if (cCell[c] === q) continue;
          cCell[c] = q;
          next[c] = head[q];
          head[q] = c;
          if (kU >= 0) {
            uvs[c * 2] = uvTo[c * 2];
            uvs[c * 2 + 1] = uvTo[c * 2 + 1];
          }
        }
        for (let m = 0; m < 10; m++) Q[q * 10 + m] += Q[p * 10 + m];
        lock[p] = lock[q] = 1;
        done++;
        break;
      }
    }
    let w = 0;
    for (let i = 0; i < nt; i++) {
      if (T[i * 3] < 0) continue;
      if (w !== i) T.copyWithin(w * 3, i * 3, i * 3 + 3);
      w++;
    }
    nt = w;
    if (!done && pass >= PASSES - 4) break;
  }

  // ---------- 写出 ----------
  const remap = new Int32Array(nc).fill(-1);
  const keep = [];
  const idx = new Uint32Array(nt * 3);
  for (let i = 0; i < nt * 3; i++) {
    const c = T[i];
    if (remap[c] < 0) {
      remap[c] = keep.length;
      keep.push(c);
    }
    idx[i] = remap[c];
  }
  const attrs = A.map((a, k) => {
    const arr = new Float32Array(keep.length * a.n);
    keep.forEach((c, i) => {
      const o = i * a.n;
      if (a.name === 'position') {
        for (let j = 0; j < 3; j++) arr[o + j] = pos[cCell[c] * 3 + j];
        return;
      }
      const d = k === kN ? Math.hypot(val[k][c * 3], val[k][c * 3 + 1], val[k][c * 3 + 2]) || 1 : k === kC ? weight[c] || 1 : 1;
      for (let j = 0; j < a.n; j++) arr[o + j] = val[k][c * a.n + j] / d;
    });
    return { name: a.name, n: a.n, arr };
  });
  return { attrs, index: keep.length > 65535 ? idx : new Uint16Array(idx) };
}