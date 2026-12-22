import * as THREE from 'three';

/**
 * 三园的外廓和园墙的走线：哪里是园内、哪里是园墙外面。画地面（园外是田）、撒树（墙根不长树，园外只有村边路口才有成片的树）、搭园墙都问它。
 * 【遗址】北墙、圆明园和长春园之间那道墙、长春园的墙、藻园和紫碧山房两角、绮春园宫门和正觉寺照 northwall.js、各景区 layout.js 里量过的线（这里抄的是两头的坐标）。
 * 【推定】两头有依据、当中没有依据的，都按最短的走法连成直线：西墙中段（紫碧山房到藻园）、大宫门往西到藻园、往东到福园门、
 *   福海南面到洞天深处东面、绮春园的西面、东面和南面。误差几十米。
 * 【文】园墙当然是连着的一整圈（圆明园十八座门都开在墙上），所以宁可推定也不能断着。
 */
export const WALLS = {
  n: [[-2140, 25.3], [-331, -166.2]], // 北墙（northwall.js）
  e: [[-442.7, -154.4], [-356.6, 822.3]], // 圆明园和长春园之间（northwall.js）
  zb: [[-2140, 25.3], [-2140, 112.5]], // 紫碧山房的西墙（xb/zibi.js）
  w: [[-2140, 112.5], [-2019, 1030]],
  zy: [[-2019, 1030], [-2019, 1209], [-1835, 1209]], // 藻园（xb/zaoyuan.js）
  sw: [[-1835, 1209], [-1537, 1306]],
  gate: [[-1537, 1306], [-1217, 1306]], // 大宫门（jz/dagong.js）
  se: [[-1217, 1306], [-1108, 1154]],
  ft: [[-1108, 1154], [-936, 1154]], // 福园门（jz/dongtian.js）
  mid: [[-356.6, 822.3], [-931, 817], [-931, 1154], [-936, 1154]], // 圆明园的东南面，也是绮春园的北面、西面
  qw: [[-931, 1154], [-945, 1190], [-945, 1545], [-612, 1545]],
  qs: [[-552, 1545], [-296.9, 1514.4]],
  zj: [[-296.9, 1514.4], [-220.6, 1500.9]], // 正觉寺的南墙（qc/zhengjue.js）
  qm: [[-220.6, 1500.9], [-49, 1428.3]],
  qg: [[-49, 1428.3], [28.7, 1409.3]], // 绮春园宫门（qc/palace.js）
  qe: [[28.7, 1409.3], [52, 1475], [138, 1475], [138, 838], [150, 822]],
  cs: [[-356.6, 822.3], [150, 822], [150, 788], [511.5, 788]], // 长春园的南墙、东墙（cy/edges.js）
  ce: [[511.5, 788], [511.5, 104]],
};
/** 绮春园南头出水的那条河穿墙而过的口子（x 从…到…，z） */
export const WATER_GATE = [-612, -552, 1545];

// 最外面一圈（西洋楼那一截照它自己的院墙）
const EDGE = [
  ...WALLS.n, [-328, -115.5], [-322, -62], [455, -62], [530, -40], [530, 100], ...[...WALLS.ce].reverse(), [150, 788], [150, 822],
  ...[...WALLS.qe].reverse().slice(1), [-49, 1428.3], [-220.6, 1500.9], [-296.9, 1514.4], [-552, 1545], [-612, 1545],
  [-945, 1545], [-945, 1190], [-931, 1154], [-1108, 1154], [-1217, 1306], [-1537, 1306], [-1835, 1209], [-2019, 1209], [-2019, 1030], [-2140, 112.5],
];

const segDist2 = (x, z, [ax, az], [bx, bz]) => {
  const ux = bx - ax;
  const uz = bz - az;
  const t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
  return (x - ax - ux * t) ** 2 + (z - az - uz * t) ** 2;
};

/** 离最外一圈园墙多远（米）：墙外是正的，园内是负的 */
export function signedOut(x, z) {
  let inside = false;
  let d2 = Infinity;
  for (let i = 0, j = EDGE.length - 1; i < EDGE.length; j = i++) {
    const [ax, az] = EDGE[j];
    const [bx, bz] = EDGE[i];
    if (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) inside = !inside;
    d2 = Math.min(d2, segDist2(x, z, EDGE[j], EDGE[i]));
  }
  return inside ? -Math.sqrt(d2) : Math.sqrt(d2);
}

/** 离园墙多远（米）：园内是 0 */
export const outsideBy = (x, z) => Math.max(0, signedOut(x, z));

/**
 * 圆明园南面、绮春园南面不是田，是一片赐园（澄怀园、蔚秀园、畅春园、淑春园、熙春园……），当中是树和水 —— 这里只画成有树的草地。返回 0…1。
 * ground.js 的着色器里有同样的一段
 */
const step01 = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const southGardens = (x, z) => step01(1170, 1290, z - Math.max(0, x - 140) * 0.6) * step01(-1980, -1850, x);

const LINES = Object.values(WALLS).flatMap((p) => p.slice(1).map((b, i) => [p[i], b, Math.min(p[i][0], b[0]), Math.max(p[i][0], b[0]), Math.min(p[i][1], b[1]), Math.max(p[i][1], b[1])]));
/** 是不是就在某一段园墙跟前（种树要让开） */
export const nearParkWall = (x, z, r = 3.5) => LINES.some(([a, b, x0, x1, z0, z1]) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r && segDist2(x, z, a, b) < r * r);

/** 给地面的网格加上"离园墙多远"这一项（着色器里的 aOut；没加的网格一律算园内） */
export function markOutside(geo) {
  const p = geo.attributes.position.array;
  const out = new Float32Array(p.length / 3);
  for (let i = 0; i < out.length; i++) out[i] = signedOut(p[i * 3], p[i * 3 + 2]);
  geo.setAttribute('aOut', new THREE.BufferAttribute(out, 1));
  return geo;
}
