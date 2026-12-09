/**
 * 带索引网格的顶点法线：和 three 的 computeVertexNormals 是同一个算法（每个三角形的叉积 —— 也就是按面积加权 —— 加到三个顶点上，再归一），
 * 只是直接在类型化数组上算。three 那个每个顶点要过好几次 Vector3 的读写，十几万个顶点的地形网格要两百毫秒，这里十来毫秒。
 * pos：Float32Array（xyz 连排），idx：三角形索引。返回 Float32Array 法线
 */
export function vertexNormals(pos, idx) {
  const acc = new Float64Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3;
    const b = idx[i + 1] * 3;
    const c = idx[i + 2] * 3;
    // cb × ab，同 three
    const cbx = pos[c] - pos[b];
    const cby = pos[c + 1] - pos[b + 1];
    const cbz = pos[c + 2] - pos[b + 2];
    const abx = pos[a] - pos[b];
    const aby = pos[a + 1] - pos[b + 1];
    const abz = pos[a + 2] - pos[b + 2];
    const nx = cby * abz - cbz * aby;
    const ny = cbz * abx - cbx * abz;
    const nz = cbx * aby - cby * abx;
    acc[a] += nx;
    acc[a + 1] += ny;
    acc[a + 2] += nz;
    acc[b] += nx;
    acc[b + 1] += ny;
    acc[b + 2] += nz;
    acc[c] += nx;
    acc[c + 1] += ny;
    acc[c + 2] += nz;
  }
  const out = new Float32Array(pos.length);
  for (let i = 0; i < acc.length; i += 3) {
    const l = Math.sqrt(acc[i] * acc[i] + acc[i + 1] * acc[i + 1] + acc[i + 2] * acc[i + 2]) || 1;
    out[i] = acc[i] / l;
    out[i + 1] = acc[i + 1] / l;
    out[i + 2] = acc[i + 2] / l;
  }
  return out;
}
