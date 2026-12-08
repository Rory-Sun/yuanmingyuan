import * as THREE from 'three';
import { Builder } from '../pieces.js';
import { hall } from '../jz/hall.js';
import { twoStorey } from '../jz/compound.js';
import { F } from './layout.js';

/**
 * 盛时湖上的船。
 * 【文】乾隆每年端午在望瀛洲看福海上的龙舟竞渡（圆明园官网研究文章、《圆明园百景史事分景汇编》）；
 *   蓬岛瑶台和岸上不通桥，"往来祇藉舟相通"。
 * 【画】《四十景图·四宜书屋》湖边泊着几只有桅的船。
 * 【推定】船的样子、大小、几只、泊在哪里：御舟一只（船头龙首、船尾龙尾，船上两层黄琉璃顶的舱楼）、竞渡的小龙舟四只，
 *   都泊在望瀛洲前；画舫两只，一只在蓬岛瑶台南面的码头，一只在方壶胜境前。复原时从水里浮上来。
 */
const HULLS = new Map();
/** 船身：一只两头收尖、两头翘起的长匣子（局部原点在船底正中，船头朝 +x） */
function hullGeometry(len, w, h) {
  const k = `${len}-${w}-${h}`;
  if (HULLS.has(k)) return HULLS.get(k);
  const g = new THREE.BoxGeometry(len, h, w, 20, 3, 6);
  g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const u = Math.min(1, Math.abs(x) / (len / 2));
    const t = Math.min(1, Math.max(0, y / h)); // 船底 y 有时是 -1e-17，开方会得 NaN
    const plan = Math.sqrt(Math.max(0, 1 - u ** 2.4));
    const sec = 0.45 + 0.55 * Math.sqrt(t);
    p.setZ(i, z * Math.max(0.04, plan) * sec);
    p.setY(i, y + h * 0.9 * u ** 3 * t + h * 0.7 * u ** 4 * (1 - t));
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  HULLS.set(k, g);
  return g;
}

/** 一段由粗到细的弯管（龙颈、龙尾）：pts 是中线（局部，米），r0 → r1 是两头的半径 */
function taperTube(pts, r0, r1) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const TS = 20;
  const RS = 8;
  const g = new THREE.TubeGeometry(curve, TS, 1, RS, false);
  const p = g.attributes.position;
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= TS; i++) {
    const t = i / TS;
    curve.getPointAt(t, c);
    const r = r0 + (r1 - r0) * t;
    for (let j = 0; j <= RS; j++) {
      const k = i * (RS + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

/** 龙首、龙尾：船头一道 S 形昂起的龙颈、往前探的龙头（张口、两角、须），船尾一道往上卷的龙尾。s 是缩放 */
function dragon(c, pieces, len, h, s, o) {
  const go = { mat: 'gold', ...o };
  const neck = pieces.geo('fu-dragon-neck', () => taperTube([[0, 0, 0], [0.45, 0.55, 0], [0.55, 1.3, 0], [0.4, 1.9, 0], [0.75, 2.35, 0]], 0.34, 0.2));
  const tail = pieces.geo('fu-dragon-tail', () => taperTube([[0, 0, 0], [-0.55, 0.45, 0], [-0.85, 1.3, 0], [-0.65, 2.0, 0], [-0.2, 2.3, 0], [0.05, 2.0, 0]], 0.3, 0.05));
  const x0 = len / 2 - 0.5 * s;
  const y0 = h * 1.7;
  c.add(neck, { x: x0, y: y0, s, ...go });
  c.at({ x: x0 + 0.75 * s, y: y0 + 2.35 * s }, (q) => {
    q.box(0.95 * s, 0.42 * s, 0.42 * s, { x: 0.35 * s, y: -0.05 * s, rz: -0.12, ...go, plain: true }); // 上颚
    q.box(0.8 * s, 0.12 * s, 0.34 * s, { x: 0.38 * s, y: -0.3 * s, rz: 0.25, ...go, plain: true }); // 下颚（张着）
    for (const z of [-1, 1]) {
      q.box(0.7 * s, 0.09 * s, 0.09 * s, { x: -0.3 * s, y: 0.32 * s, z: z * 0.14 * s, rz: -0.55, ...go, plain: true, noShadow: true }); // 角
      q.box(0.5 * s, 0.05 * s, 0.05 * s, { x: 0.55 * s, y: -0.42 * s, z: z * 0.1 * s, rz: 0.5, ...go, plain: true, noShadow: true }); // 须
    }
    q.box(0.16 * s, 0.16 * s, 0.46 * s, { x: 0.22 * s, y: 0.16 * s, mat: 'wood', ...o, plain: true, noShadow: true }); // 眼
  });
  c.add(tail, { x: -x0, y: y0, s, ...go });
}

/** 一只船。kind：'royal' 御舟、'race' 竞渡的小龙舟、'barge' 画舫 */
function boat(b, pieces, x, z, ry, kind, o) {
  const spec = { royal: [21, 5.2, 1.5], race: [12, 1.4, 0.6], barge: [12, 3.4, 1.0] }[kind];
  const [len, w, h] = spec;
  const draft = h * 0.45;
  b.at({ x, y: F.waterY - draft, z, ry }, (c) => {
    c.add(pieces.geo(`fu-hull-${kind}`, () => hullGeometry(len, w, h)), { mat: kind === 'barge' ? 'wood' : kind === 'race' ? 'paintYellow' : 'wood', ...o });
    // 甲板、舷边一道金线
    c.box(len * 0.74, 0.08, w * 0.78, { y: h + 0.02, mat: 'paving', plain: true, ...o });
    for (const s of [-1, 1]) c.box(len * 0.72, 0.12, 0.08, { y: h - 0.05, z: (s * w * 0.79) / 2, mat: 'gold', plain: true, ...o, noShadow: true });
    if (kind === 'royal') {
      dragon(c, pieces, len, h, 1.25, o);
      c.at({ x: -0.6, y: h + 0.08 }, (q) => twoStorey(q, pieces, 0, 0, { ...o, bays: [2.4, 2.8, 2.4], deep: [0.9, 2.4, 0.9], colH: 2.3, lattice: 2, roofMat: 'tileYellow', ridgeMat: 'glazeGreen', allMat: true, plinth: 0.12, stairs: [] }));
      // 船头一面黄旗
      c.box(0.12, 5.5, 0.12, { x: len / 2 - 3.2, y: h, mat: 'wood', plain: true, ...o });
      c.box(1.6, 1.1, 0.04, { x: len / 2 - 2.4, y: h + 4.2, mat: 'paintYellow', plain: true, ...o, noShadow: true });
    } else if (kind === 'race') {
      dragon(c, pieces, len, h, 0.5, o);
      // 舱面一排坐板
      for (let i = 0; i < 9; i++) c.box(0.12, 0.1, w * 0.8, { x: -len * 0.32 + i * len * 0.08, y: h + 0.08, mat: 'wood', plain: true, ...o, noShadow: true });
      c.box(0.08, 2.6, 0.08, { x: -len / 2 + 1.6, y: h, mat: 'wood', plain: true, ...o });
      c.box(0.9, 0.6, 0.03, { x: -len / 2 + 2.05, y: h + 1.9, mat: 'redwall', plain: true, ...o, noShadow: true });
    } else {
      // 画舫：船上一座卷棚小舱，前后敞着
      c.at({ x: -0.8, y: h + 0.08 }, (q) => hall(q, pieces, { group: o.group, bays: [2.2, 2.6, 2.2], deep: [2.6], colH: 2.2, roof: 'xuanshan', plinth: 0.1, out: 0.15, rows: 4, tile: 0.4, paint: 'su', lattice: 1, doors: [0, 1, 2], backDoors: [0, 1, 2], stairs: [] }));
    }
  });
}

export const boats = {
  name: 'boats',
  build(pieces) {
    pieces.phase('fuBoat', 0.5, 0.82);
    pieces.phase('fuBoat-roof', 0.6, 0.9);
    const o = { group: 'fuBoat', fate: 'rise' };
    const bw = new Builder(pieces, { mat: 'wood', ...o, region: 'fuW', seed: 4601 });
    // 望瀛洲前：御舟顺着岸泊着，四只竞渡的小龙舟一字排开
    boat(bw, pieces, -953, 296, Math.PI / 2, 'royal', { ...o, region: 'fuW' });
    for (let i = 0; i < 4; i++) boat(bw, pieces, -957 + i * 5.5, 336 + (i % 2) * 2, Math.PI / 2, 'race', { ...o, region: 'fuW' });
    // 蓬岛瑶台南面码头、方壶胜境前各一只画舫
    const bp = new Builder(pieces, { mat: 'wood', ...o, region: 'fuPd', seed: 4602 });
    boat(bp, pieces, -704, 489, 0.05, 'barge', { ...o, region: 'fuPd' });
    const bf = new Builder(pieces, { mat: 'wood', ...o, region: 'fuFhW', seed: 4603 });
    boat(bf, pieces, -548, 104, -0.3, 'barge', { ...o, region: 'fuFhW' });
  },
};
