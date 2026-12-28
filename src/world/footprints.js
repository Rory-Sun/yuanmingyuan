import * as THREE from 'three';

/**
 * 构件占着哪些地方：把 keep 挑中的构件一个个登记到一米见方的格子里，返回 (x, z, r) => 这一圈里占没占。
 * 水边摆石头（shorerocks.js）、院子里的土山上种树都要问。登记几万个构件要几十毫秒，所以等第一次问的时候才做；
 * 合批（pieces.build）以后构件清单就清掉了，第一次问得赶在那之前。
 * keep(it, y, ey)：构件、它的中心高、半高
 */
export function footprints(pieces, keep) {
  let cells = null;
  const key = (x, z) => Math.floor(x) * 65536 + Math.floor(z);
  const mark = () => {
    cells = new Set();
    const v = new THREE.Vector3();
    for (const it of pieces.items) {
      const e = it.matrix.elements;
      const h = it.ref.half;
      v.copy(it.ref.center).applyMatrix4(it.matrix);
      if (!keep(it, v.y, Math.abs(e[1]) * h.x + Math.abs(e[5]) * h.y + Math.abs(e[9]) * h.z)) continue;
      // 顺着构件自己的两条边走：斜放的长条（桥、曲桥）才不会占掉一整个外接方块
      const [ax, az, bx, bz] = [e[0] * h.x, e[2] * h.x, e[8] * h.z, e[10] * h.z];
      const nu = Math.max(1, Math.ceil(Math.hypot(ax, az) * 2.5));
      const nv = Math.max(1, Math.ceil(Math.hypot(bx, bz) * 2.5));
      if (nu * nv > 40000) continue;
      for (let i = 0; i <= nu; i++) {
        for (let j = 0; j <= nv; j++) {
          const s = (i / nu) * 2 - 1;
          const t = (j / nv) * 2 - 1;
          cells.add(key(v.x + ax * s + bx * t, v.z + az * s + bz * t));
        }
      }
    }
  };
  return (x, z, r) => {
    if (!cells) mark();
    for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) if (cells.has(i * 65536 + j)) return true;
    return false;
  };
}
