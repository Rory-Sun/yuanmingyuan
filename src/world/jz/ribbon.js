import * as THREE from 'three';

/**
 * 沿一条折线铺一条平的带子（宽 2·hw），两头各多出 hw —— 盖在今天已经淤平、填平的河道上。
 * 从上往下看是逆时针的三角形，法线朝上
 */
export function ribbonGeometry(lines, hw) {
  const pos = [];
  for (const M of lines) {
    for (let i = 0; i < M.length - 1; i++) {
      const [x0, z0] = M[i];
      const [x1, z1] = M[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      const ux = (x1 - x0) / len;
      const uz = (z1 - z0) / len;
      const h = typeof hw === 'number' ? hw : hw(M);
      const ax = x0 - ux * h;
      const az = z0 - uz * h;
      const bx = x1 + ux * h;
      const bz = z1 + uz * h;
      const nx = -uz * h;
      const nz = ux * h;
      const q = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
      for (const k of [0, 1, 2, 0, 2, 3]) pos.push(q[k][0], 0, q[k][1]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}
