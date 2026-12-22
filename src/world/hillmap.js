/**
 * 各景区隔开各景的土山（tools/terrain/hills.mjs 算出来的高度图）：六米一格、一字节五厘米，构建时内联。
 * 【实测】万方安和、武陵春色南、杏花春馆西一带照 1933 年《实测圆明园长春园万春园遗址形势图》上的等高线落位。
 *        全园的多少照测量统计校准：三园人工筑山 258 座，占地 15.2%，一般高 4 到 9 米。
 * 【文献】濂溪乐处环湖的外山、长春仙馆西北挡风的山、日天琳宇北面环抱的山是书上点名的。
 * 【推定】其余每一座的位置、走向、高矮：那幅实测图网上没有别处看得清的，照同一张图上看得出的布法推 —— 贴着河岸成条，背后和两侧围合，正面敞开。
 *        更早就有画可依的那几座（寿山、勤政亲贤北山、福海各岸……）另外写在各景区的 layout.js 里，两边取高的。
 */
const STEP = 6;

/** 返回 (x, z) => 高度（米）。patch 是这个景区细网格的范围 */
export function hillMap(dataUrl, patch) {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const w = Math.floor((patch.x1 - patch.x0) / STEP) + 1;
  const h = Math.floor((patch.z1 - patch.z0) / STEP) + 1;
  if (bin.length !== w * h) throw new Error(`土山高度图和景区范围对不上：${bin.length} ≠ ${w}×${h}`);
  const at = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : bin.charCodeAt(j * w + i));
  return (x, z) => {
    const fx = (x - patch.x0) / STEP;
    const fz = (z - patch.z0) / STEP;
    const i = Math.round(fx);
    const j = Math.round(fz);
    // 二次 B 样条：坡面是圆顺的，低太阳下看不出六米一格的折棱
    const a = fx - i;
    const b = fz - j;
    const u = [0.5 * (0.5 - a) ** 2, 0.75 - a * a, 0.5 * (0.5 + a) ** 2];
    const v = [0.5 * (0.5 - b) ** 2, 0.75 - b * b, 0.5 * (0.5 + b) ** 2];
    let s = 0;
    for (let q = 0; q < 3; q++) for (let p = 0; p < 3; p++) s += at(i + p - 1, j + q - 1) * u[p] * v[q];
    return Math.max(0, s / 20 - 0.12);
  };
}
