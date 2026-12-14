import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { modernShed } from '../jz/today.js';
import { flatBridge } from '../jz/compound.js';
import { SW_NOW, LOST } from './layout.js';

/**
 * 舍卫城一带"今天"的地面：几条主要的路（照卫星影像上看得见的描，±5 米）、同乐园原址上的一组现代院落和零星几座现代房子
 * （影像上量的外廓，做什么用的不清楚，示意）、河上的几座今天的桥（开放地图上有，样子是示意）。
 */
const PATHS = [
  // 从西面弯过来、再沿着买卖街往南的那条园路（Google 夏季影像上重新描过：它正好从舍卫城南门的位置穿过去）
  [[-1236, 377], [-1212, 378], [-1196, 381], [-1183, 387], [-1175, 396], [-1170, 410], [-1169, 440], [-1167, 500], [-1164, 545], [-1160, 558]],
  [[-1173, 400], [-1150, 418], [-1141, 430]],
  [[-1168, 470], [-1150, 442], [-1141, 432]],
  [[-1240, 492], [-1200, 487], [-1170, 484]],
  [[-1305, 548], [-1240, 550], [-1165, 554], [-1100, 553], [-1068, 557]], // 南面沿河
  [[-1203, 120], [-1190, 140], [-1172, 170], [-1160, 205], [-1152, 232]], // 西峰秀色到舍卫城东北角
  [[-1255, 186], [-1238, 172], [-1225, 160]],
  [[-1160, 180], [-1132, 179], [-1113, 176]], // 过红桥往廓然大公
  [[-1116, 108], [-1113, 165], [-1110, 215], [-1108, 290], [-1104, 345]], // 廓然大公池西
  [[-1085, 217], [-1060, 215], [-1030, 223], [-1012, 240], [-1000, 290]], // 池南
  [[-996, 296], [-993, 360], [-986, 420], [-976, 468], [-973, 560]], // 福海西岸
  [[-1238, 350], [-1224, 352], [-1222, 388]],
  [[-1202, -52], [-1206, -36], [-1218, -18], [-1226, 0], [-1227, 30], [-1223, 60], [-1218, 88], [-1207, 105]], // 从北面进来的那条园路（Google 夏季影像上描的）
];
// 今天的现代房子 [x0, z0, x1, z1, 高]
const SHEDS = [
  // 同乐园原址上的一组院落
  [-1122, 452, -1088, 462, 3.6], [-1118, 484, -1102, 492, 3.2], [-1095, 482, -1078, 492, 3.2], [-1118, 503, -1100, 510, 3.2],
  [-1096, 520, -1077, 528, 3.2], [-1120, 530, -1101, 538, 3.2], [-1118, 541, -1078, 548, 3.4],
  [-1146, 418, -1136, 432, 3.8],
  [-1027, 238, -1018, 262, 3], [-1046, 272, -1035, 282, 3],
  [-1186, 159, -1176, 170, 2.8],
];
// 今天不长树的几片：舍卫城南面的大草地、现代院落、西峰秀色展示出来的基址、廓然大公池南
SW_NOW.push([-1222, 352, -1150, 556], [-1252, 470, -1222, 556], [-1128, 446, -1070, 552], [-1150, 585, -1062, 612],
  [-1246, 142, -1160, 182], [-1086, 206, -1030, 226], [-1150, 410, -1132, 436]);

/**
 * 盛时有水、今天填平了的河道：沿中线盖一条带子（当中浅浅洼下去一点），复原时沉下去。
 * list = [{ w 宽, line 中线, trim [起头缩进, 末尾缩进] }]；b 的缺省 fate 得是 'rubble'。key：几何体缓存的名字
 */
export function lostLids(b, pieces, list, key) {
  list.forEach(({ w, line, trim = [0, 0], mat = 'meadow' }, li) => {
    const n = line.length - 1;
    const pts = []; // 沿中线每三米一个点
    for (let i = 0; i < n; i++) {
      let [ax, az] = line[i];
      let [bx, bz] = line[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const t0 = i === 0 ? trim[0] / len : 0;
      const t1 = i === n - 1 ? trim[1] / len : 0;
      [ax, az, bx, bz] = [ax + (bx - ax) * t0, az + (bz - az) * t0, bx - (bx - ax) * t1, bz - (bz - az) * t1];
      const m = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 3));
      for (let k = i === 0 ? 0 : 1; k <= m; k++) pts.push([ax + ((bx - ax) * k) / m, az + ((bz - az) * k) / m]);
    }
    // 拐弯磨圆两遍（切角），带子在急弯的里侧才不会自己叠起来
    // （护城河宽，只有直角弯，用下面的斜接就行；磨圆了里侧反而叠）
    for (let r = 0; r < (w > 5 ? 0 : 2); r++) {
      const q = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i];
        const [bx, bz] = pts[i + 1];
        q.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
      }
      q.push(pts[pts.length - 1]);
      pts.length = 0;
      for (let i = 0; i < q.length; i += r ? 2 : 1) pts.push(q[i]);
      if (pts[pts.length - 1] !== q[q.length - 1]) pts.push(q[q.length - 1]);
    }
    // 接着别的旧河道的那一头（没缩进的）再伸出去五米，汇合的地方才盖得严
    const reach = (a, b) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [b[0] + ((b[0] - a[0]) / l) * 5, b[1] + ((b[1] - a[1]) / l) * 5];
    };
    if (!trim[1]) pts.push(reach(pts[pts.length - 2], pts[pts.length - 1]));
    if (!trim[0]) pts.unshift(reach(pts[1], pts[0]));
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const cx = (pts[0][0] + pts[pts.length - 1][0]) / 2;
    const cz = (pts[0][1] + pts[pts.length - 1][1]) / 2;
    const geo = pieces.geo(`${key}-${li}`, () => {
      const pos = [];
      const uv = [];
      const idx = [];
      const OFF = [-1, -0.62, -0.3, 0, 0.3, 0.62, 1];
      let s = 0;
      pts.forEach(([x, z], i) => {
        const a = pts[Math.max(0, i - 1)];
        const c = pts[Math.min(pts.length - 1, i + 1)];
        let tx = c[0] - a[0];
        let tz = c[1] - a[1];
        const tl = Math.hypot(tx, tz) || 1;
        tx /= tl;
        tz /= tl;
        // 拐角上斜接：两边的方向夹角越大，往外伸得越多
        let mit = 1;
        if (i > 0 && i < pts.length - 1) {
          const d0 = Math.hypot(x - a[0], z - a[1]) || 1;
          const d1 = Math.hypot(c[0] - x, c[1] - z) || 1;
          const cs = ((x - a[0]) * (c[0] - x) + (z - a[1]) * (c[1] - z)) / (d0 * d1);
          mit = Math.min(1.6, 1 / Math.sqrt(Math.max(0.2, (1 + cs) / 2)));
        }
        if (i) s += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
        const deep = 0.1 + 0.09 * (Math.sin(s * 0.11 + li * 2.1) + Math.sin(s * 0.047 + li)); // 洼得多深：0 到 0.28 米
        const end = Math.min(1, Math.min(s, 1e9) / 6); // 起头收平
        for (const o of OFF) {
          const join = Math.max(trim[1] ? 0 : 1 - (total - s) / 9, trim[0] ? 0 : 1 - s / 9, 0); // 汇合的那一头放宽
          const half = (w / 2 + (w > 5 ? 2.4 : 1.9) + (w > 5 ? 0.9 : 0.4) * Math.sin(s * 0.19 + o * 2 + li) + join * 2.5) * mit;
          const y = -0.03 - Math.max(0.02, deep) * end * (1 - o * o) ** 1.5 - 0.03 * Math.sin(s * 0.6 + o * 5);
          pos.push(x - cx - tz * o * half, y, z - cz + tx * o * half);
          uv.push(o * 0.5 + 0.5, s / 4);
        }
        if (i) {
          const r0 = (i - 1) * OFF.length;
          const r1 = i * OFF.length;
          for (let k = 0; k < OFF.length - 1; k++) idx.push(r0 + k, r1 + k, r0 + k + 1, r0 + k + 1, r1 + k, r1 + k + 1);
        }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      // 每个三角面都朝上：直角弯的里侧，前后两道横断面会交叉，面翻过去就成了窟窿
      for (let k = 0; k < idx.length; k += 3) {
        const [a, b2, c] = [idx[k] * 3, idx[k + 1] * 3, idx[k + 2] * 3];
        const ny = (pos[b2 + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[b2] - pos[a]) * (pos[c + 2] - pos[a + 2]);
        if (ny < 0) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
      }
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    });
    b.add(geo, { x: cx, y: 0, z: cz, mat, plain: true, noShadow: true });
  });
}

export const shoreSw = {
  name: 'shore',
  pave({ B }) {
    B.blur(1.5);
    for (const P of PATHS) for (let i = 0; i < P.length - 1; i++) B.line(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], 3.4);
    B.blur(0);
  },
  build(pieces) {
    pieces.phase('sw-now', 0.02, 0.2);
    const b = new Builder(pieces, { mat: 'plaster', group: 'sw-now', fate: 'rubble', region: 'swNow', seed: 9001 });
    for (const s of SHEDS) modernShed(b, s, 'sw-now');
    // 盛时的护城河、坐石临流的溪今天都填平了：沿河道盖一层土（只盖住水，留一道浅浅的干沟），复原时沉下去。
    // 两头接着今天还有水的河：那一头缩进几米，不盖到河上
    // 不是一道平直的沟：一条带子顺着河道走，当中浅浅洼下去一点，深浅、宽窄一段一段不一样（淤平的旧河道）
    lostLids(b, pieces, LOST, 'sw-lost');
    // 今天的桥：廓然大公西面河上的红桥、西峰秀色北面河上的木栈桥、南面河上的一座
    flatBridge(b, -1144, 180, { ry: 0, len: 17, w: 3, kind: 'wood', group: 'sw-now', region: 'swNow', fate: 'rubble' });
    flatBridge(b, -1204, 110, { ry: Math.PI / 2 - 0.4, len: 16, w: 2.4, kind: 'wood', group: 'sw-now', region: 'swNow', fate: 'rubble' });
    flatBridge(b, -1154, 578, { ry: Math.PI / 2, len: 15, w: 3, kind: 'stone', group: 'sw-now', region: 'swNow', fate: 'rubble' });
  },
};
