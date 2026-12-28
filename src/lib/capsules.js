/**
 * 一组水平面上的"胶囊"（线段 a–b 加半径 r，只看 x、z）：返回 test(x, z, top)，点落在任何一个里头就是 true。
 * top：这里打算栽的东西顶到多高 —— 给了的话，线段在这一处比它高出 4 米以上就不算挡（a、b 的 y 是镜头高度）；不给就一律算。
 * 种树时每个候选点都要问一遍"是不是在镜头走廊里"，一个景区上千条走廊、几万个候选点，逐条去算要将近一秒。
 * 这里先把每条胶囊的外框登记到 cell 米见方的格子里，查的时候只看那一格里的几条 —— 判断式和逐条算的完全一样，结果不变。
 */
export function capsuleTest(caps, cell = 16) {
  const segs = caps.map(([a, b, r]) => {
    const ux = b[0] - a[0];
    const uz = b[2] - a[2];
    return { ax: a[0], ay: a[1], az: a[2], ux, uy: b[1] - a[1], uz, l2: ux * ux + uz * uz, r };
  });
  const bins = new Map();
  const key = (ix, iz) => (ix + 32768) * 65536 + (iz + 32768);
  segs.forEach((s, i) => {
    const x0 = Math.floor((Math.min(s.ax, s.ax + s.ux) - s.r) / cell);
    const x1 = Math.floor((Math.max(s.ax, s.ax + s.ux) + s.r) / cell);
    const z0 = Math.floor((Math.min(s.az, s.az + s.uz) - s.r) / cell);
    const z1 = Math.floor((Math.max(s.az, s.az + s.uz) + s.r) / cell);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const k = key(ix, iz);
        const list = bins.get(k);
        if (list) list.push(i);
        else bins.set(k, [i]);
      }
    }
  });
  return (x, z, top = Infinity) => {
    const list = bins.get(key(Math.floor(x / cell), Math.floor(z / cell)));
    if (!list) return false;
    for (const i of list) {
      const { ax, ay, az, ux, uy, uz, l2, r } = segs[i];
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / l2)) : 0;
      if (Math.hypot(x - ax - ux * t, z - az - uz * t) < r && ay + uy * t < top + 4) return true;
    }
    return false;
  };
}
