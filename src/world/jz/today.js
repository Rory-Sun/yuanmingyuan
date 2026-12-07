/**
 * 今天压在勤政亲贤西南角的一组现代平房（卫星影像上量的：东西向两排、南北向两排围成一个院子，南边还有几座）。
 * 它们是做什么用的不清楚，只按影像上的轮廓做成灰顶的砖房；复原开始后消失（fate: 'rubble'）。
 * [x0, z0, x1, z1, 檐高]
 */
export const MODERN = [
  [-1306, 1103, -1268, 1110, 3.2],
  [-1306, 1112.5, -1265, 1120, 3.4],
  [-1309, 1123, -1298, 1151, 3.2],
  [-1273, 1124, -1262, 1146, 3.2],
  [-1306, 1158, -1290, 1168, 3.0],
  [-1290, 1158, -1278, 1168, 3.0],
  [-1255, 1157, -1226, 1176, 4.2],
];

/** 一座两坡顶的现代平房 */
export function modernShed(b, [x0, z0, x1, z1, h], group) {
  const w = x1 - x0;
  const d = z1 - z0;
  const along = w >= d; // 屋脊顺着长边
  const L = along ? w : d;
  const S = along ? d : w;
  const o = { group, fate: 'rubble', plain: true };
  b.at({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: along ? 0 : Math.PI / 2 }, (c) => {
    c.box(L, h, S, { mat: 'plaster', ...o });
    c.box(L + 0.2, 0.35, S + 0.2, { mat: 'brick', ...o });
    const slope = 0.36;
    const half = S / 2 + 0.5;
    const rise = Math.tan(slope) * half;
    for (const s of [-1, 1]) c.box(L + 0.8, 0.16, half / Math.cos(slope), { y: h + rise / 2, z: (s * half) / 2, rx: s * slope, mat: 'tileGrey', ...o });
    // 几扇窗和一扇门：朝院子的一面（长边）
    const n = Math.max(1, Math.floor(L / 4));
    for (let i = 0; i < n; i++) c.box(1.4, 1.2, 0.08, { x: -L / 2 + (i + 0.5) * (L / n), y: 1.1, z: S / 2 + 0.02, mat: 'glass', ...o, noShadow: true });
  });
}
