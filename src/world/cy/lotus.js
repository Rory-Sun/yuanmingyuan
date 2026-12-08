import { RNG } from '../../lib/rng.js';
import { lotusField } from '../fu/lotus.js';
import { C } from './layout.js';

/**
 * 今天海岳开襟四周的荷：夏季卫星影像上西湖几乎铺满了荷叶（只留几道水道），公园的介绍也说圆岛"四面一湖荷"。
 * 这里是深秋，用福海那套枯荷（浮叶、擎叶、倒伏的枯荷、莲蓬、折断的荷梗）；离岛越远越稀，岛边、码头前留一圈水面。
 * 复原开始后沉下去（清代海岳开襟四面有码头，湖上是开阔的水面 —— 推定）。密度、枯了几成都是示意。
 */
export const lotusCy = {
  name: 'lotus',
  attach(group, ground) {
    const rng = new RNG(5517);
    const pts = [];
    const { x: hx, z: hz, r } = C.hyk;
    // 在不在水里查地面算好的水陆图（逐点拿几百个顶点的岸线去比要好几秒）；只铺西湖（x 在长堤以西）
    const wet = (x, z) => ground.landAt(x, z) < 0.02;
    for (let i = 0; i < 28000; i++) {
      const x = rng.range(-322, -128);
      const z = rng.range(178, 520);
      const d = Math.hypot(x - hx, z - hz);
      if (d < r + 5) continue;
      // 离岛越远越稀：一百二十米以内铺满，再远渐稀
      if (rng.next() < Math.max(0, (d - 120) / 90)) continue;
      if (x > -120 + (z - 180) * 0.06 || !(wet(x, z) && wet(x + 3, z) && wet(x - 3, z) && wet(x, z + 3) && wet(x, z - 3))) continue;
      pts.push([x, z]);
    }
    this.mesh = lotusField(pts, C.waterY, rng);
    group.add(this.mesh);
  },
  setProgress(p) {
    if (!this.mesh) return;
    const k = Math.min(1, Math.max(0, (p - 0.04) / 0.18));
    this.mesh.visible = k < 1;
    this.mesh.position.y = -1.6 * k;
  },
};
