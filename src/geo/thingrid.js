/**
 * 规则网格的地面，平的地方收成大三角形（纯计算，在后台线程里跑）。
 *
 * 两米一格铺满一个景区是四十多万个三角形，可园子里大半是平地。做法是直角三角形二分网（RTIN）：从大块的等腰直角三角形开始，
 * 斜边中点那个顶点如果离斜边超过 err，就从那里一分为二，分到够准为止。相邻两块在公共边上要不要分看的是同一个顶点，
 * 所以大小三角形之间不裂缝。顶点一个不动，只是换一份索引 —— 岸边挪到水线上的那些顶点离斜边远，自然全留着。
 *
 *   pos  每个顶点三个数；nor 法线（朝向差得多也算误差：土山上的起伏靠明暗显出来）；out 离园墙多远（折线处要留）
 *   nx、nz  格数
 */
export function thinGrid({ pos, nor, out, nx, nz }, err) {
  const S = 128; // 一大块的边长（格），2 的幂
  const gx = nx + 1;
  const tx = Math.ceil(nx / S);
  const tz = Math.ceil(nz / S);
  const W = tx * S + 1;
  const H = tz * S + 1;
  const E = new Float32Array(W * H); // 每个格点的误差：比 err 大就得在这儿分
  const errAt = (ax, az, bx, bz, mx, mz) => {
    // 有一头在网格外面：得分到边界正好是三角形的边为止
    if (ax > nx || bx > nx || az > nz || bz > nz) return 1e9;
    const a = ax + az * gx;
    const b = bx + bz * gx;
    const m = mx + mz * gx;
    const d = Math.hypot((pos[a * 3] + pos[b * 3]) / 2 - pos[m * 3], (pos[a * 3 + 1] + pos[b * 3 + 1]) / 2 - pos[m * 3 + 1], (pos[a * 3 + 2] + pos[b * 3 + 2]) / 2 - pos[m * 3 + 2]);
    const n = Math.hypot((nor[a * 3] + nor[b * 3]) / 2 - nor[m * 3], (nor[a * 3 + 1] + nor[b * 3 + 1]) / 2 - nor[m * 3 + 1], (nor[a * 3 + 2] + nor[b * 3 + 2]) / 2 - nor[m * 3 + 2]);
    const o = Math.abs((out[a] + out[b]) / 2 - out[m]);
    return Math.max(d, n * 0.6, o * 0.1);
  };
  // 一大块里各级三角形的斜边两端（所有大块都一样）
  const nTri = S * S * 2 - 2;
  const nPar = nTri - S * S;
  const co = new Uint16Array(nTri * 4);
  for (let i = 0; i < nTri; i++) {
    let id = i + 2;
    let ax = 0;
    let ay = 0;
    let bx = 0;
    let by = 0;
    let cx = 0;
    let cy = 0;
    if (id & 1) bx = by = cx = S;
    else ax = ay = cy = S;
    while ((id >>= 1) > 1) {
      const mx = (ax + bx) >> 1;
      const my = (ay + by) >> 1;
      if (id & 1) {
        bx = ax;
        by = ay;
        ax = cx;
        ay = cy;
      } else {
        ax = bx;
        ay = by;
        bx = cx;
        by = cy;
      }
      cx = mx;
      cy = my;
    }
    co.set([ax, ay, bx, by], i * 4);
  }
  // 从最小的三角形往大的算：大三角形的误差不小于它里面小三角形的。一级一级地把所有大块过一遍，公共边上的格点两边取大的
  for (let i = nTri - 1; i >= 0; i--) {
    const ax = co[i * 4];
    const ay = co[i * 4 + 1];
    const bx = co[i * 4 + 2];
    const by = co[i * 4 + 3];
    const mx = (ax + bx) >> 1;
    const my = (ay + by) >> 1;
    const cx = mx + my - ay;
    const cy = my + ax - mx;
    for (let t = 0; t < tx * tz; t++) {
      const ox = (t % tx) * S;
      const oz = ((t / tx) | 0) * S;
      if (ox + Math.min(ax, bx, cx) >= nx || oz + Math.min(ay, by, cy) >= nz) continue; // 整个在外面
      const m = (oz + my) * W + ox + mx;
      const inside = ox + Math.max(ax, bx, cx) <= nx && oz + Math.max(ay, by, cy) <= nz;
      let e = inside ? errAt(ox + ax, oz + ay, ox + bx, oz + by, ox + mx, oz + my) : 1e9;
      if (i < nPar) {
        e = Math.max(e, E[(oz + ((ay + cy) >> 1)) * W + ox + ((ax + cx) >> 1)], E[(oz + ((by + cy) >> 1)) * W + ox + ((bx + cx) >> 1)]);
      }
      if (e > E[m]) E[m] = e;
    }
  }
  const idx = [];
  const walk = (ax, ay, bx, by, cx, cy) => {
    const mx = (ax + bx) >> 1;
    const my = (ay + by) >> 1;
    if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && E[my * W + mx] > err) {
      walk(cx, cy, ax, ay, mx, my);
      walk(bx, by, cx, cy, mx, my);
      return;
    }
    if (ax > nx || bx > nx || cx > nx || ay > nz || by > nz || cy > nz) return;
    idx.push(ax + ay * gx, cx + cy * gx, bx + by * gx);
  };
  for (let t = 0; t < tx * tz; t++) {
    const x = (t % tx) * S;
    const z = ((t / tx) | 0) * S;
    walk(x, z, x + S, z + S, x + S, z);
    walk(x + S, z + S, x, z, x, z + S);
  }
  // 绕向：正面朝上
  const y = (i) => {
    const a = idx[i] * 3;
    const b = idx[i + 1] * 3;
    const c = idx[i + 2] * 3;
    return (pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2]);
  };
  for (let i = 0; i < idx.length; i += 3) if (y(i) < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  return new Uint32Array(idx);
}
