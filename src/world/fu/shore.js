import { Builder } from '../pieces.js';
import { F } from './layout.js';
import { modernShed } from '../jz/today.js';

/**
 * 福海湖岸一圈"今天"的东西（复原开始后消失）。都照卫星影像（2026 年 12 月量，±3 米）：
 *   东岸一座游船码头（一道伸进湖里的栈桥，岸边一排黄色的脚踏船），码头后面树带外一座现代的大平房（做什么用的不清楚）；
 *   一圈环湖小路（示意：离水二十米上下）。
 */
const DOCK = { x0: -509, x1: -484, z0: 248, z1: 300 };
const SHEDS = [
  [-452, 214, -428, 262, 5.5],
  [-450, 268, -430, 308, 4.5],
];
/** 湖岸往外推 d 米的一圈（从湖心往外推：福海差不多是个凸的圆角方湖，够用） */
export function shoreRing(d) {
  return F.lake.map(([x, z]) => {
    const dx = x - F.cx;
    const dz = z - F.cz;
    const l = Math.hypot(dx, dz);
    return [x + (dx / l) * d, z + (dz / l) * d];
  });
}

export const shore = {
  name: 'shore',
  pave({ B }) {
    // 不模糊：这圈路跨了整片地面，模糊一遍要大半秒（画布画线本身有抗锯齿，边不会是锯齿）
    const ring = shoreRing(16);
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i];
      const [bx, bz] = ring[(i + 1) % ring.length];
      B.line(ax, az, bx, bz, 3);
    }
    // 码头上岸的一片硬地
    B.rect(-486, 255, -470, 300);
    B.blur(0);
  },
  build(pieces) {
    pieces.phase('fu-now', 0.02, 0.2);
    const b = new Builder(pieces, { mat: 'paving', group: 'fu-now', fate: 'rubble', region: 'fudock', seed: 4101 });
    const o = { group: 'fu-now', fate: 'rubble' };
    // 栈桥：贴岸一道南北向的，当中一道往西伸进湖里
    b.box(4, 0.25, DOCK.z1 - DOCK.z0, { x: DOCK.x1 - 2, y: 0.05, z: (DOCK.z0 + DOCK.z1) / 2, mat: 'paving', ...o });
    b.box(DOCK.x1 - DOCK.x0, 0.25, 3, { x: (DOCK.x0 + DOCK.x1) / 2, y: 0.05, z: 272, mat: 'paving', ...o });
    for (let z = DOCK.z0 + 2; z < DOCK.z1; z += 5) b.box(0.3, 2.6, 0.3, { x: DOCK.x1 - 0.4, y: -2.5, z, mat: 'stone', ...o, plain: true });
    for (let x = DOCK.x0 + 1; x < DOCK.x1 - 4; x += 5) for (const zz of [270.6, 273.4]) b.box(0.3, 2.6, 0.3, { x, y: -2.5, z: zz, mat: 'stone', ...o, plain: true });
    // 一排黄色的脚踏船：船身、一顶篷
    const rr = b.rng;
    const boat = (x, z, ry) =>
      b.at({ x, z, ry }, (c) => {
        c.box(3.0, 0.55, 1.6, { y: -0.75, mat: 'paintYellow', ...o, plain: true });
        c.box(2.0, 0.08, 1.5, { y: 0.9, mat: 'paintYellow', ...o, plain: true, noShadow: true });
        for (const s of [-1, 1]) for (const t of [-1, 1]) c.box(0.06, 1.1, 0.06, { x: s * 0.85, y: -0.2, z: t * 0.65, mat: 'stone', ...o, plain: true, noShadow: true });
      });
    for (let i = 0; i < 9; i++) boat(DOCK.x1 - 5.2, DOCK.z0 + 3 + i * 2.1, Math.PI / 2 + rr.range(-0.06, 0.06));
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) boat(DOCK.x0 + 3 + i * 2.6, 272 + s * 3.4, rr.range(-0.05, 0.05));
    for (const sh of SHEDS) modernShed(b, sh, 'fu-now');
  },
};
