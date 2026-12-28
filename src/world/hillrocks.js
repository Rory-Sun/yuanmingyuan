import { Builder } from './pieces.js';
import { RNG } from '../lib/rng.js';
import { createNoise2D } from '../lib/noise.js';
import { massifGeometry, rockGeometry, slabGeometry } from '../geo/rock.js';
import { nearParkWall } from './extent.js';
import { capsuleTest } from '../lib/capsules.js';

/**
 * 土山脚下的山石：一组一组地半埋在坡脚上，顺着山脚排，有一两块立着的。
 * 【依据】《四十景图》上的土山几乎都镶着石头（土包石、石包土），山脚、磴道口、水口处最多；今天遗址上的土山脚下还散着一些。
 * 【推定】哪一处有、几块、多大：没有记录，是随机摆的；今天只留下三成。
 */
export const hillRocksPart = (zone, patch, { groups = 130, seed = 7171, track = null } = {}) => ({
  name: 'hillrocks',
  build(pieces, ground) {
    const group = `${zone}hr`;
    pieces.phase(group, 0.25, 0.6);
    const b = new Builder(pieces, { mat: 'taihu', group, region: `${zone}Hr`, seed });
    // 0–2 有棱的扁石，3 立石，4–6 带主峰的一整块
    const geos = [...[0, 1, 2].map((k) => pieces.geo(`hill-slab-${k}`, () => slabGeometry(31 + k * 17), 240)), pieces.geo('hill-rock-3', () => rockGeometry(92, 1.5, 0.15), 280), ...[0, 1, 2].map((k) => pieces.geo(`hill-crag-${k}`, () => massifGeometry(29 + k * 19, 0.078), 340))];
    const rng = new RNG(seed);
    const nz = createNoise2D(seed);
    const at = [];
    const gy = pieces.groundY;
    const onTrack = track ? capsuleTest([[[track[0], 0, track[1]], [track[2], 0, track[3]], 11]]) : () => false; // 马道上不放
    // 坡脚：离平地半米到一米多高、坡度够陡的地方
    let hi = 1.5;
    const foot = (x, z) => {
      const h = gy(x, z);
      if (h < 0.3 || h > hi || ground.landAt(x, z) < 0.985 || nearParkWall(x, z, 5) || onTrack(x, z)) return null;
      const gx = (gy(x + 1.5, z) - gy(x - 1.5, z)) / 3;
      const gz = (gy(x, z + 1.5) - gy(x, z - 1.5)) / 3;
      const s = Math.hypot(gx, gz);
      return s > 0.2 ? [gx / s, gz / s] : null;
    };
    for (let i = 0; i < 60000 && at.length < groups; i++) {
      const x = rng.range(patch.x0 + 12, patch.x1 - 12);
      const z = rng.range(patch.z0 + 12, patch.z1 - 12);
      if (nz.fbm(x * 0.013 + 5, z * 0.013 + 11, 256, 2, 0.5) < -0.12) continue; // 有的山有，有的山没有
      hi = at.length % 3 === 2 ? 4.5 : 1.5; // 三组里有一组露在半坡上
      const g = foot(x, z);
      if (!g || at.some(([a, c]) => (a - x) ** 2 + (c - z) ** 2 < 20 * 20)) continue;
      at.push([x, z]);
      const n = rng.int(4, 8);
      let px = x;
      let pz = z;
      for (let k = 0; k < n; k++) {
        const d = foot(px, pz) || g;
        const stand = k === 1 && rng.chance(0.6);
        const s = stand ? rng.range(1.2, 2) : rng.range(1.1, 2.4) * (k > 3 ? 0.6 : 1);
        const up = rng.range(-0.3, 1.5);
        const qx = px + d[0] * up;
        const qz = pz + d[1] * up;
        if (k === 0) {
          // 一组里打头的一块最大
          const w = rng.range(2.2, 4.2);
          b.add(geos[rng.int(4, 6)], { x: qx, y: Math.min(gy(qx, qz), gy(qx - d[0] * w * 0.4, qz - d[1] * w * 0.4)) - 0.12, z: qz, sx: w, sy: w * rng.range(0.55, 0.95), sz: w * rng.range(0.7, 0.95), ry: rng.range(0, 6.28), fate: rng.chance(0.3) ? 'survive' : 'rise' });
        } else {
          b.add(geos[stand ? 3 : rng.int(0, 2)], {
            x: qx, y: gy(qx, qz) - 0.18 * s, z: qz, sx: s * rng.range(0.9, 1.35), sy: s * rng.range(0.7, 1.2), sz: s * rng.range(0.8, 1.2), ry: rng.range(0, 6.28), fate: rng.chance(0.3) ? 'survive' : 'rise', noShadow: k > 3,
          });
        }
        // 顺着山脚往前挪
        const step = s * rng.range(0.8, 1.5);
        px += -d[1] * step;
        pz += d[0] * step;
      }
    }
  },
});
