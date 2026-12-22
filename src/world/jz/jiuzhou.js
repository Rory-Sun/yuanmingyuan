import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder } from '../pieces.js';
import { J } from './layout.js';
import { hall, platform, yardWall, corridor, balustrade } from './hall.js';

/**
 * 九州清晏岛：前湖与后湖之间的一座方岛，中轴上自南向北三座殿 —— 圆明园殿、奉三无私殿、九洲清晏殿，两侧是东西两片院落。
 *
 * 依据：
 *   文献：圆明园殿五楹、奉三无私殿七楹、九洲清晏殿七间带北面三间抱厦和周围廊；圆明园殿后檐到奉三无私殿前檐十丈六尺（33.9 米）；
 *         中路院子宽约 26 米（同治重修图）；西路有乐安和、怡情书史、清晖阁（两层）、鱼池，东路是天地一家春（三进）
 *   图像（《圆明园四十景图》"九洲清晏"）：一色的灰瓦卷棚顶、红柱、青绿枋子、白墙，游廊相连，西北角一座两层楼，西边一座红栏木桥
 *   遗址量测：岛的范围（东西约 242 米、南北约 113 米）、四面水道的位置和宽度、今天岛东南角和西南角的两座桥
 *   推定：三座殿各自的开间和进深、屋顶样式；东西两路每一座房子的位置、朝向和大小（只知道"有哪几组"，没有可用的平面尺寸）
 */
const X = J.x;
export const JZ = {
  yuan: { z: 1030 }, // 圆明园殿
  feng: { z: 984.5 }, // 奉三无私殿
  qing: { z: 952.5 }, // 九洲清晏殿
  courtW: 26,
  pond: [X - 108, 965, X - 86, 985, 4], // 西路花园里的鱼池
  stoneBridges: [-86, 86], // 南面水道上的两座石桥（今天还在：重修过的）
  woodBridges: [[-1, 978], [1, 978], [1, 946]], // 东西水道上的木桥：[哪一边, z]
};
J.waters.push(JZ.pond);

// 东西两路的房子。只知道有哪几组院落、没有平面图：位置、朝向、大小都是按《四十景图》的疏密推定的。
// 房型：A 五间硬山前廊  B 三间硬山前廊（厢房）  C 七间硬山前廊  K 七间卷棚歇山前后廊  D 三间卷棚歇山前后廊（书房、水榭）
//       F 五间卷棚歇山前后廊  G 三间门殿（当中一间穿堂）  P 方亭
export const TYPES = {
  A: { bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [5.2, 1.4], colH: 3.5, roof: 'yingshan', porch: 's', doors: [2] },
  B: { bays: [3.3, 3.6, 3.3], deep: [4.6, 1.3], colH: 3.2, roof: 'yingshan', porch: 's', doors: [1] },
  C: { bays: [3.2, 3.3, 3.4, 3.6, 3.4, 3.3, 3.2], deep: [5.6, 1.5], colH: 3.7, roof: 'yingshan', porch: 's', doors: [3] },
  K: { bays: [3.2, 3.3, 3.4, 3.7, 3.4, 3.3, 3.2], deep: [1.3, 5.6, 1.3], colH: 3.8, roof: 'xieshan', porch: 'sn', doors: [2, 3, 4], backDoors: [3], over: 1.25 },
  D: { bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.2, roof: 'xieshan', porch: 'sn', doors: [1], backDoors: [1], over: 1.1 },
  F: { bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [1.3, 5.4, 1.3], colH: 3.6, roof: 'xieshan', porch: 'sn', doors: [1, 2, 3], backDoors: [2], over: 1.2 },
  G: { bays: [3.0, 3.6, 3.0], deep: [2.2, 2.2], colH: 3.4, roof: 'xuanshan', doors: [1], backDoors: [1], open: true },
  P: { bays: [3.6], deep: [3.6], colH: 3.0, roof: 'xieshan', doors: [0], backDoors: [0], open: true, sideWalls: false, over: 1.1, plinth: 0.5 },
};
// [类型, x（相对中轴）, z, 朝向（s 南 n 北 e 东 w 西）, 棂心（0 方格 1 步步锦 2 菱花 3 码三箭）, 另给的屋顶]
export const FACE = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };
const SIDE = [
  // ---- 西路 ----
  // 乐安和：西南一个院子，正殿七间，东西厢房，南面一座门
  ['K', -87, 1011, 's', 1], ['B', -70, 1024, 'w', 0], ['B', -104, 1024, 'e', 0], ['G', -87, 1036, 's', 3],
  // 怡情书史：东南一组，前殿后书房，一道廊连着
  ['A', -42, 1019, 's', 3, 'xuanshan'], ['D', -42, 1001, 's', 1],
  // 当中的花园：鱼池、池边方亭、池北水榭、一座小殿
  ['P', -82, 975, 's', 0], ['D', -97, 990, 'n', 2], ['A', -40, 968, 's', 0],
  // 北面临后湖：清晖阁（另搭，两层）、一座五间
  ['F', -40, 950, 'n', 1],
  // ---- 东路：天地一家春，三进院，一条南北轴线 ----
  ['G', 68, 1036, 's', 3], ['B', 50, 1023, 'e', 0], ['B', 86, 1023, 'w', 0], ['F', 68, 1009, 's', 1],
  ['B', 50, 995.5, 'e', 3], ['B', 86, 995.5, 'w', 3], ['K', 68, 982, 's', 2],
  ['C', 68, 950, 's', 1], ['B', 40, 965, 'e', 0], ['P', 100, 965, 's', 0],
];
// 每座房子台基加上前面一片铺地的范围（铺地、种树都要躲开它）
const footprint = ([t, x, z, f]) => {
  const T = TYPES[t];
  const W = T.bays.reduce((a, c) => a + c, 0) + 1.6;
  const D = T.deep.reduce((a, c) => a + c, 0) + 1.6;
  return f === 's' || f === 'n' ? [X + x - W / 2, z - D / 2, X + x + W / 2, z + D / 2] : [X + x - D / 2, z - W / 2, X + x + D / 2, z + W / 2];
};
// 院子里的树：盛时（今天整个岛是一片林子，另布）
JZ.yardTrees = [[-80, 1029, 'pine'], [-94, 1029, 'pine'], [-70, 993, 'broadleaf'], [-74, 962, 'broadleaf'], [-110, 948, 'pine'], [-52, 1010, 'broadleaf'], [-30, 976, 'pine'],
  [60, 1029, 'pine'], [76, 1029, 'pine'], [59, 1001, 'broadleaf'], [77, 1001, 'broadleaf'], [88, 961, 'pine'], [52, 972, 'broadleaf'], [104, 944, 'broadleaf'], [32, 1000, 'pine']];
// 假山石：[x, z, 堆的半径, 块数]
const ROCKS = [[-104, 962, 4.5, 9], [-66, 984, 3, 6], [-108, 990, 2.5, 4], [96, 958, 3.5, 7], [36, 944, 3, 5], [-30, 1030, 2.2, 4]];

/** 一块太湖石：多面体揉皱、拉高，孔洞用凹陷代替 */
/** 一块山石。st：高是宽的几倍（1.6 是立着的，1 上下是横卧的） */
export function taihuStone(seed, st = 1.6) {
  // 共用顶点再算法线：石面是圆浑的（不共用顶点的话每个三角面各有一条法线，石头像切出来的水晶）
  let g = new THREE.IcosahedronGeometry(0.5, 2);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  // 每块石头自己的一套方向：起伏不沿着坐标轴排
  const ax = [0, 1, 2].map((k) => new THREE.Vector3(Math.sin(seed * (1.3 + k)), Math.cos(seed * (0.7 + k * 1.9)), Math.sin(seed * (2.1 + k * 0.6) + 1)).normalize());
  const lean = Math.sin(seed * 0.9) * 0.2;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = v.dot(ax[0]);
    const b = v.dot(ax[1]);
    const c = v.dot(ax[2]);
    // 大形：两三个鼓包和凹进去的窝；中形：一道道棱
    const big = Math.sin(a * 6.5 + seed) * Math.sin(b * 5.5 + seed * 1.7) * 0.36 + Math.sin(c * 4.2 + seed * 0.4) * 0.17;
    const ridge = (0.5 - Math.abs(Math.sin(a * 11 + b * 7 + seed * 2.1))) * 0.14;
    v.multiplyScalar(1 + big + ridge);
    const t = Math.min(1, Math.max(0, v.y + 0.5)); // 0 底 … 1 顶
    const y = (v.y + 0.5) * st;
    // 底下大、上面收，顶上往一边歪一点：石头是"坐"在地上的
    const taper = 1.08 - 0.3 * t * t;
    p.setXYZ(i, v.x * taper + lean * t * t, y, v.z * taper);
  }
  g.computeVertexNormals();
  return g;
}

/** 一套八种石形：前三种是立石（别的景区也用），后面四种横卧、最后一种是瘦高的峰石 */
export function rockSet(pieces) {
  const st = [1.6, 1.6, 1.6, 1.0, 0.8, 1.25, 1.1, 2.2];
  return st.map((h, k) => (k < 3 ? pieces.geo(`jz-taihu-${k}`, () => taihuStone(5 + k * 13)) : pieces.geo(`jz-rock-${k}`, () => taihuStone(5 + k * 13, h))));
}

/**
 * 叠一堆石头：底下一块横卧的大石，上面多半再压一块小的，旁边靠一块；间或是一块立着的峰石带一块脚石。
 * sc：这一堆大约几米宽；y：地面的高度。
 */
export function rockPile(b, set, x, z, sc, y, o = {}) {
  const r = b.rng;
  const put = (k, dx, dz, dy, s, tall) =>
    b.add(set[k], { x: x + dx, y: y + dy, z: z + dz, sx: s * r.range(1.0, 1.45), sy: s * tall, sz: s * r.range(0.9, 1.3), ry: r.range(0, 6.28), rz: r.range(-0.26, 0.26), ...o.opt });
  if (o.peak ?? r.chance(0.1)) {
    put(7, 0, 0, -0.5, sc * 0.72, r.range(0.9, 1.15));
    put(3 + r.int(0, 1), r.range(-0.5, 0.5) * sc, r.range(-0.5, 0.5) * sc, -0.4, sc * 0.7, r.range(0.8, 1.1));
    return;
  }
  put(3 + r.int(0, 3), 0, 0, -0.45, sc, r.range(0.8, 1.15));
  if (r.chance(0.7)) put(r.int(0, 6), r.range(-0.3, 0.3) * sc, r.range(-0.3, 0.3) * sc, sc * r.range(0.4, 0.65), sc * r.range(0.5, 0.72), r.range(0.55, 0.85));
  if (r.chance(0.45)) put(3 + r.int(0, 3), r.range(-0.85, 0.85) * sc, r.range(-0.85, 0.85) * sc, -0.4, sc * r.range(0.5, 0.8), r.range(0.8, 1.1));
}

export const jiuzhou = {
  pave({ R, S, B }) {
    const I = J.island;
    // 盛时：岛上几乎全是院子。《四十景图》"九州清晏"上院子都是素土，不是草坪、也看不出满铺砖；院墙外靠岸一圈是长着杂草的土地
    S.blur(3);
    S.rect(I.x0 + 7, I.z0 + 7, I.x1 - 7, I.z1 - 7);
    R.blur(1.5);
    R.rect(X - 17, 938, X + 17, 1038); // 中路三殿之间和殿的四周：砖墁地（推定）
    // 每座房子前面一片铺地，院子之间走一条条甬路
    for (const h of SIDE) {
      const [x0, z0, x1, z1] = footprint(h);
      const f = h[3];
      const ext = 3.2;
      R.rect(x0 - 0.6 + (f === 'w' ? -ext : 0), z0 - 0.6 + (f === 'n' ? -ext : 0), x1 + 0.6 + (f === 'e' ? ext : 0), z1 + 0.6 + (f === 's' ? ext : 0));
    }
    R.rect(X + 66, 942, X + 70, 1040); // 天地一家春的中轴甬路
    R.rect(X + 44, 1021, X + 92, 1025);
    R.rect(X + 44, 993.5, X + 92, 997.5);
    R.rect(X + 30, 963, X + 108, 967);
    R.rect(X - 89, 1000, X - 85, 1040); // 乐安和
    R.rect(X - 108, 1022, X - 66, 1026);
    R.rect(X - 44, 994, X - 40, 1030); // 怡情书史
    R.rect(X - 62, 950, X - 58, 998); // 花园里的廊下
    R.rect(X - 60, 973, X - 79, 977);
    R.rect(X - 112, 987, X - 84, 989.5); // 池北水榭前
    R.rect(X - 112, 958, X - 30, 961); // 清晖阁前
    R.rect(X - 8, 930, X + 8, 940); // 码头
    for (const bx of JZ.stoneBridges) R.rect(X + bx - 3, 1036, X + bx + 3, 1062);
    R.blur(0);
    // 今天：岛上一圈环路，穿过三座殿址的一条南北小路
    B.blur(2);
    B.line(I.x0 + 12, I.z0 + 10, I.x1 - 12, I.z0 + 10, 3);
    B.line(I.x0 + 12, I.z1 - 9, I.x1 - 12, I.z1 - 9, 3);
    B.line(I.x0 + 12, I.z0 + 10, I.x0 + 12, I.z1 - 9, 3);
    B.line(I.x1 - 12, I.z0 + 10, I.x1 - 12, I.z1 - 9, 3);
    B.line(X + 22, I.z0 + 10, X + 22, I.z1 - 9, 2.4);
    for (const bx of JZ.stoneBridges) B.line(X + bx, I.z1 - 9, X + bx, 1066, 3.4);
    B.line(X - 190, 1066, X - 60, 1066, 3.4);
    B.line(X + 58, 1066, X + 190, 1066, 3.4);
    B.blur(0);
  },

  build(pieces) {
    pieces.phase('jzc', 0.1, 0.5);
    pieces.phase('jzc-roof', 0.4, 0.7);
    pieces.phase('jzs', 0.24, 0.62);
    pieces.phase('jzs-roof', 0.52, 0.82);
    pieces.phase('jzl', 0.36, 0.7);
    pieces.phase('jzl-roof', 0.6, 0.86);
    pieces.phase('jzruin', 0.02, 0.2);
    const b = new Builder(pieces, { mat: 'stone', group: 'jzc', fate: 'rise', region: 'jzc', seed: 913 });

    // ---- 中路三殿 ----
    // 圆明园殿：五间，前后出廊，当中三间开门（这是岛的正门，穿堂而过）
    let yuan;
    b.at({ x: X, z: JZ.yuan.z }, (c) => {
      yuan = hall(c, pieces, {
        group: 'jzc', bays: [3.8, 4.2, 4.6, 4.2, 3.8], deep: [1.5, 6, 1.5], colH: 4.1, plinth: 0.75, roof: 'xieshan', porch: 'sn',
        doors: [1, 2, 3], backDoors: [1, 2, 3], over: 1.3, rows: 8, lattice: 3,
        stairs: [{ side: 's', at: 0, w: 8 }, { side: 'n', at: 0, w: 8 }],
      });
    });
    // 奉三无私殿：七间，前后廊
    let feng;
    b.at({ x: X, z: JZ.feng.z }, (c) => {
      feng = hall(c, pieces, {
        group: 'jzc', bays: [3.6, 4.0, 4.2, 4.5, 4.2, 4.0, 3.6], deep: [1.5, 10, 1.5], colH: 4.5, plinth: 0.9, roof: 'xieshan', porch: 'sn',
        doors: [2, 3, 4], backDoors: [3], over: 1.4, rows: 9, shou: 3.2, lattice: 2,
        stairs: [{ side: 's', at: 0, w: 8 }, { side: 'n', at: 0, w: 5 }],
      });
    });
    // 九洲清晏殿：七间，周围廊，北面出三间抱厦，对着后湖
    let qing;
    b.at({ x: X, z: JZ.qing.z }, (c) => {
      qing = hall(c, pieces, {
        group: 'jzc', bays: [1.5, 3.9, 4.1, 4.3, 4.6, 4.3, 4.1, 3.9, 1.5], deep: [1.5, 4, 4, 4, 1.5], colH: 4.6, plinth: 1.0, roof: 'xieshan', ring: true,
        doors: [2, 3, 4], backDoors: [2, 3, 4], over: 1.4, rows: 9, lattice: 1,
        stairs: [{ side: 's', at: 0, w: 8 }, { side: 'e', at: 0, w: 3 }, { side: 'w', at: 0, w: 3 }],
      });
      // 抱厦：三间，敞着，屋顶和大殿的后坡勾连搭
      c.at({ z: -(qing.D / 2 + 1.1 + 2.6) }, (p) => {
        hall(p, pieces, {
          group: 'jzc', bays: [4.3, 4.6, 4.3], deep: [5.2], colH: 4.0, plinth: 1.0, out: 0.9, roof: 'xuanshan',
          doors: [0, 1, 2], backDoors: [0, 1, 2], open: true, sideWalls: false, over: 1.0, rows: 6,
          stairs: [{ side: 'n', at: 0, w: 6 }],
        });
      });
    });

    // ---- 中路的游廊：三座殿之间，沿院子两边 ----
    const cw = JZ.courtW / 2;
    const lo = { group: 'jzl' };
    const zY = JZ.yuan.z - yuan.D / 2 - 1.2; // 圆明园殿的后檐
    const zF0 = JZ.feng.z + feng.D / 2 + 1.2;
    const zF1 = JZ.feng.z - feng.D / 2 - 1.2;
    const zQ = JZ.qing.z + qing.D / 2 + 1.3;
    for (const s of [-1, 1]) {
      const x = X + s * cw;
      corridor(b, pieces, X + s * (yuan.W / 2 + 1.2), JZ.yuan.z, x, JZ.yuan.z, lo); // 从殿的山墙接出来
      corridor(b, pieces, x, JZ.yuan.z + 1, x, zF0 - 5, lo);
      corridor(b, pieces, x, zF0 - 5, X + s * (feng.W / 2 + 1.2), zF0 - 5, lo);
      corridor(b, pieces, X + s * (feng.W / 2 + 1.2), zF1 + 4, x + s * 5, zF1 + 4, lo);
      corridor(b, pieces, x + s * 5, zF1 + 5, x + s * 5, zQ - 6, lo);
      corridor(b, pieces, x + s * 5, zQ - 6, X + s * (qing.W / 2 + 1.3), zQ - 6, lo);
    }

    // ---- 东西两路 ----
    const bs = new Builder(pieces, { mat: 'stone', group: 'jzs', fate: 'rise', region: 'jzc', seed: 917 });
    for (const [t, x, z, f, lat, roof] of SIDE) {
      const T = TYPES[t];
      bs.at({ x: X + x, z, ry: FACE[f] }, (c) => {
        hall(c, pieces, {
          group: 'jzs', plinth: 0.45, out: 0.8, rows: 5, tile: 0.46, paint: 'su', lattice: lat,
          ...T, ...(roof ? { roof } : {}),
          stairs: [{ side: 's', at: 0, w: 3.2 }, ...(T.porch === 'sn' || T.open ? [{ side: 'n', at: 0, w: 3.2 }] : [])],
        });
      });
    }
    // 清晖阁：西北角的两层楼，七间，对着后湖。下层一圈腰檐，上层收进去一步
    bs.at({ x: X - 82, z: 953 }, (c) => {
      const lower = hall(c, pieces, {
        group: 'jzs', bays: [3.1, 3.3, 3.4, 3.6, 3.4, 3.3, 3.1], deep: [1.4, 6.2, 1.4], colH: 3.4, plinth: 0.6, roof: 'xieshan', porch: 'sn',
        doors: [2, 3, 4], backDoors: [2, 3, 4], over: 1.2, rise: 1.5, shou: 2.4, rows: 5, tile: 0.46, paint: 'su', lattice: 2,
        stairs: [{ side: 's', at: 0, w: 4 }],
      });
      // 上层坐在下层的屋面上：平坐的台子压住腰檐的上半截，四周一圈栏杆
      c.at({ y: lower.eaveY - 0.05 }, (u) => {
        const up = hall(u, pieces, {
          group: 'jzs', bays: [2.9, 3.3, 3.4, 3.6, 3.4, 3.3, 2.9], deep: [1.1, 5.2, 1.1], colH: 3.1, plinth: 0.75, out: 0.35, roof: 'xieshan', porch: 'sn',
          doors: [1, 2, 3, 4, 5], backDoors: [1, 2, 3, 4, 5], over: 1.2, rows: 6, tile: 0.46, paint: 'su', lattice: 2,
        });
        u.at({ y: up.y0 }, (r) => balustrade(r, up.W + 0.5, up.D + 0.5, { group: 'jzs', h: 0.95 }));
      });
    });
    // 院墙：白粉墙，灰瓦墙帽。两路各自围起来，院与院之间的墙接在殿的两山上
    const wo = { group: 'jzs', h: 2.5 };
    const wall = (ax, az, bx, bz) => yardWall(bs, pieces, X + ax, az, X + bx, bz, wo);
    // 西路
    wall(-23, 1037, -81.5, 1037);
    wall(-92.5, 1037, -114, 1037); // 当中让出乐安和的门
    wall(-114, 1037, -114, 940);
    wall(-114, 940, -23, 940);
    wall(-62, 1037, -62, 997);
    wall(-62, 997, -84, 997);
    wall(-90, 997, -114, 997);
    wall(-23, 993, -55, 993);
    // 东路
    wall(23, 1037, 62.5, 1037);
    wall(73.5, 1037, 114, 1037); // 当中让出天地一家春的门
    wall(114, 1037, 114, 940);
    wall(114, 940, 23, 940);
    wall(27, 1037, 27, 940);
    wall(27, 1005.5, 59, 1005.5); // 接在正殿后檐的两角上：廊子走在墙前
    wall(77, 1005.5, 114, 1005.5);
    wall(27, 978.5, 55.6, 978.5);
    wall(80.4, 978.5, 114, 978.5);
    // 游廊
    const cor = (ax, az, bx, bz) => corridor(bs, pieces, X + ax, az, X + bx, bz, lo);
    // 天地一家春：正殿两头接出廊子，拐到厢房山墙
    for (const s of [-1, 1]) {
      cor(68 + s * 9.6, 1009, 68 + s * 18, 1009);
      cor(68 + s * 18, 1009.8, 68 + s * 18, 1017);
      cor(68 + s * 12.9, 982, 68 + s * 18, 982);
      cor(68 + s * 18, 982.8, 68 + s * 18, 990);
    }
    // 怡情书史：前殿、后书房之间
    cor(-32.4, 1019, -29, 1019);
    cor(-29, 1018.2, -29, 1001);
    cor(-29, 1001, -36.4, 1001);
    // 花园：一条南北长廊，半路分出一枝到方亭
    cor(-60, 993, -60, 958);
    cor(-60.8, 975, -78.5, 975);

    // 假山石
    const stones = [0, 1, 2].map((k) => pieces.geo(`jz-taihu-${k}`, () => taihuStone(5 + k * 13)));
    const rr = new Builder(pieces, { mat: 'stone', group: 'jzl', fate: 'rise', region: 'jzc', seed: 919 }).rng;
    for (const [x, z, r, n] of ROCKS) {
      for (let i = 0; i < n; i++) {
        const a = rr.range(0, Math.PI * 2);
        const d = Math.sqrt(rr.next()) * r;
        const px = X + x + Math.cos(a) * d;
        const pz = z + Math.sin(a) * d;
        const k = 1 - d / r;
        const sc = 0.7 + k * 1.3 + rr.range(0, 0.4);
        bs.add(stones[i % 3], { x: px, y: pieces.groundY(px, pz) - 0.15, z: pz, sx: sc * rr.range(0.8, 1.3), sy: sc * rr.range(0.8, 1.5), sz: sc * rr.range(0.7, 1.1), ry: rr.range(0, 6.28), mat: 'taihu', group: 'jzl' });
      }
    }

    // ---- 码头：九洲清晏殿抱厦北面，伸进后湖 ----
    b.at({ x: X, z: J.island.z0 + 1 }, (c) => {
      c.box(14, 1.6, 7, { y: -1.2, mat: 'stone', group: 'jzl' });
      for (let i = 0; i < 4; i++) c.box(8, 0.16, 0.4, { y: 0.24 - i * 0.16, z: -3.5 - 0.2 - i * 0.4, mat: 'stone', plain: true, group: 'jzl' });
    });

    // ---- 驳岸：岛的四边是条石砌的直岸（《四十景图》上岛岸是齐整的石岸）----
    {
      const I = J.island;
      const bank = { mat: 'stoneAshlar', group: 'jzl', order: 0 };
      b.box(I.x1 - I.x0 + 1.2, 1.9, 0.9, { x: X, y: -1.75, z: I.z1 + 0.9, ...bank });
      b.box(180, 1.9, 0.9, { x: X - 12, y: -1.75, z: I.z0 - 0.9, ...bank });
      for (const s of [-1, 1]) b.box(0.9, 1.9, I.z1 - I.z0 + 2.6, { x: X + s * (I.x1 - X + 0.9), y: -1.75, z: (I.z0 + I.z1) / 2, ...bank });
    }

    // ---- 桥 ----
    // 南面水道上的两座石桥：今天还在（重修过），所以是"幸存"
    for (const bx of JZ.stoneBridges) {
      b.at({ x: X + bx, z: 1048.5, group: 'jzl', fate: 'survive' }, (c) => {
        const L = 15;
        c.box(5.2, 0.5, L, { y: 0.0, mat: 'stone', plain: true, dirt: 0.2 });
        for (const pz of [-3, 3]) c.box(4.6, 1.6, 0.9, { y: -1.6, z: pz, mat: 'stone', plain: true });
        for (const s of [-1, 1]) {
          c.box(0.22, 0.6, L - 0.4, { x: s * 2.45, y: 0.5, mat: 'marble', plain: true, dirt: 0.15 });
          for (let i = 0; i <= 6; i++) c.box(0.26, 1.0, 0.26, { x: s * 2.45, y: 0.5, z: -L / 2 + 0.3 + (i / 6) * (L - 0.6), mat: 'marble', dirt: 0.15 });
        }
      });
    }
    // 东西水道上的木桥：红栏杆、木板桥面（《四十景图》西边画着一座）
    for (const [s, z] of JZ.woodBridges) {
      b.at({ x: X + s * 128.5, z, group: 'jzl' }, (c) => {
        const L = 19;
        c.box(L, 0.22, 3.2, { y: 0.1, mat: 'wood', plain: true });
        for (const px of [-5, 0, 5]) for (const pz of [-1.3, 1.3]) c.box(0.3, 2.4, 0.3, { x: px, y: -2.2, z: pz, mat: 'wood', plain: true });
        for (const sz of [-1, 1]) {
          c.box(L, 0.09, 0.09, { y: 1.2, z: sz * 1.5, mat: 'wood', plain: true });
          c.box(L, 0.07, 0.07, { y: 0.75, z: sz * 1.5, mat: 'wood', plain: true });
          for (let i = 0; i <= 8; i++) c.box(0.13, 1.1, 0.13, { x: -L / 2 + (i / 8) * L, y: 0.3, z: sz * 1.5, mat: 'wood', plain: true });
        }
      });
    }

    // ---- 今天：三座殿的台基清理出来了，是一圈矮矮的条石边、里面填土；复原时沉下去，换成完整的台基 ----
    const ruin = { fate: 'rubble', group: 'jzruin', noShadow: false };
    for (const [h, zc] of [[yuan, JZ.yuan.z], [feng, JZ.feng.z], [qing, JZ.qing.z]]) {
      const w = h.W + 2.4;
      const d = h.D + 2.4;
      b.at({ x: X, z: zc }, (c) => {
        c.box(w - 0.5, 0.3, d - 0.5, { mat: 'siteFill', plain: true, ...ruin }); // 清理后的台基面：铺着浅色碎石
        c.box(w, 0.36, 0.4, { z: d / 2, ...ruin });
        c.box(w, 0.36, 0.4, { z: -d / 2, ...ruin });
        c.box(0.4, 0.36, d, { x: w / 2, ...ruin });
        c.box(0.4, 0.36, d, { x: -w / 2, ...ruin });
        // 几块露出来的柱础
        for (let i = 0; i < 6; i++) c.box(0.7, 0.2, 0.7, { x: -w / 2 + 2 + ((i * 7.3) % (w - 4)), y: 0.28, z: ((i % 3) - 1) * (d / 2 - 2), ...ruin });
      });
    }
    // 三一八烈士纪念碑：民国十八年立在岛上的，今天还在；位置只是示意（在奉三无私殿址西侧）
    b.at({ x: X - 40, z: 986 }, (c) => {
      const hex = pieces.geo('jz-318-base', () => {
        const g = new THREE.CylinderGeometry(4.6, 5, 1.2, 6);
        g.translate(0, 0.6, 0);
        g.deleteAttribute('uv');
        return g;
      });
      const shaft = pieces.geo('jz-318-shaft', () => {
        const g = new THREE.CylinderGeometry(0.42, 0.85, 8.4, 6);
        g.translate(0, 4.2, 0);
        g.deleteAttribute('uv');
        return g;
      });
      c.add(hex, { mat: 'stone', ...ruin });
      c.add(shaft, { y: 1.2, mat: 'marble', ...ruin });
    });
  },
};
