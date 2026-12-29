// 遗址状态下有没有悬空的石头：每块石头底面到地面 / 下面石头顶面的空隙（包围盒，和 _settle 分开算）
// 只查西洋楼，黄花阵不算。开发页面里：(await import('/tools/check/settle.mjs')).run()
export function run() {
  const T = window.__app.THREE, P = window.__app.pieces, all = [];
  const m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(), b = new T.Box3();
  for (const B of P.batches) for (let i = 0; i < B.n; i++) {
    if (B.fate[i] > 1 || /^maze/.test(B.mesh.userData.region)) continue;
    const r = B.ruin, k = i * 7, h = B.ref.half;
    s.fromArray(B.rest, i * 10 + 7);
    b.min.copy(h).negate(); b.max.copy(h);
    b.applyMatrix4(m.compose(p.fromArray(r, k), q.fromArray(r, k + 3), s));
    all.push({ key: B.ref.key, f: B.fate[i], a: b.min.toArray(), z: b.max.toArray() });
  }
  const cells = new Map(), C = 4, each = (o, fn) => { for (let i = Math.floor(o.a[0] / C); i <= Math.floor(o.z[0] / C); i++) for (let j = Math.floor(o.a[2] / C); j <= Math.floor(o.z[2] / C); j++) fn(i + ',' + j); };
  for (const o of all) each(o, (k) => { cells.has(k) ? cells.get(k).push(o) : cells.set(k, [o]); });
  const bad = [];
  for (const o of all) {
    let top = P.groundY((o.a[0] + o.z[0]) / 2, (o.a[2] + o.z[2]) / 2);
    each(o, (k) => { for (const c of cells.get(k)) if (c !== o && c.a[1] < o.a[1] && c.z[1] > top && c.a[0] < o.z[0] && c.z[0] > o.a[0] && c.a[2] < o.z[2] && c.z[2] > o.a[2]) top = Math.min(c.z[1], o.a[1]); });
    if (o.a[1] - top > 0.13) bad.push([o.key, +(o.a[1] - top).toFixed(2), o.f, ...o.a.map((v) => +v.toFixed(1))]);
  }
  return { 查了: all.length, 悬空: bad.length, 最大几处: bad.sort((x, y) => y[1] - x[1]).slice(0, 8) };
}
