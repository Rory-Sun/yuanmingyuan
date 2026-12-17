import * as THREE from 'three';
import { lathe, merge } from '../geo/kit.js';
import { archGlassGeo, clockGeo, muntinGeo } from './parts.js';

/**
 * 西洋楼几座主楼的室内：地板、天花、内墙面、从里面看透亮的窗，和一批陈设（吊灯、宝座、挂毯、镜子、桌椅、钟、琴……）。
 *
 * 楼的外墙本来就是一圈空心的壳（见各楼的搭建代码），这里只是往壳里填东西；不做碰撞，人从门窗、墙上都能走进去。
 *
 * 依据：室内没有留下任何图像 —— 铜版画只画外观，样式雷图档里也没有西洋楼的室内。能查到的只有零星的文字：
 *   远瀛观里挂着法王路易十六送的博韦（Beauvais）挂毯，谐奇趣是"演奏中西音乐"的地方，方外观后来改作容妃做礼拜的清真寺、
 *   里面有两块刻着阿拉伯文的石碑，西洋楼各处陈设着西洋钟表、镜子和玩器。
 * 所以这里的东西"有什么"尽量照这些文字放，"长什么样、放在哪儿、多大"全是示意：一律是我配的，不是复原。
 * 楼板标高跟着外立面的层高走；楼梯没有做（不知道在哪儿），上下楼用 Q / E 键或者点楼上的窗。
 */
const C = (r, g, b) => new THREE.Color(r, g, b);
const WHITE = C(1.04, 1.12, 1.2); // 抹灰本色偏粉，乘上它成暖白
const WOOD = C(0.72, 0.5, 0.42); // 深色硬木（朱漆的底色压暗）
const OAK = C(1.1, 0.95, 0.8);

export function interiorKit(pieces, group, region) {
  const G = (k, f) => pieces.geo(k, f);
  // 室内的构件自成一个区（region）：和外面的同种构件分开成批，才能单独关掉"接受阴影"；离得远时也整批不画
  const base = { group, fate: 'rise', region, inside: true, noShadow: true };

  /**
   * 一间屋子：(x0…x1) × (z0…z1)，地面在 y，净高 h。lights 是窗：{ side: 'n'|'s'|'e'|'w', at, w, h, sill, arch }，
   * n / s / w / e 是 z0 / z1 / x0 / x1 那面墙，at 是沿墙的坐标（n、s 面是 x，w、e 面是 z）。
   */
  const room = (b, { x0, x1, z0, z1, y, h, wall = C(1.0, 1.06, 1.0), floor = 'wood', slab = 0.04, lights = [], dado = 1.0, ceil = true, open = '' }) => {
    const w = x1 - x0;
    const d = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    b.box(w, slab, d, { ...base, x: cx, y: y + 0.04 - slab, z: cz, mat: floor === 'wood' ? 'woodBare' : 'paving', tint: floor === 'wood' ? OAK : C(0.95, 0.95, 0.93), plain: true, noShadow: true });
    if (ceil) b.box(w, 0.08, d, { ...base, x: cx, y: y + h - 0.2, z: cz, mat: 'plaster', tint: WHITE, plain: true });
    // open：哪几面不砌内墙面（和隔壁一间连通），写成 'ew' 这样
    for (const [sx, sz, len, vert, side] of [[0, -1, w, false, 'n'], [0, 1, w, false, 's'], [-1, 0, d, true, 'w'], [1, 0, d, true, 'e']]) {
      if (open.includes(side)) continue;
      const px = cx + sx * (w / 2 - 0.025);
      const pz = cz + sz * (d / 2 - 0.025);
      const dims = (t, hh) => (vert ? [t, hh, len] : [len, hh, t]);
      b.box(...dims(0.05, h), { ...base, x: px, y, z: pz, mat: 'plaster', tint: wall, plain: true });
      if (dado > 0) b.box(...dims(0.04, dado), { ...base, x: px - sx * 0.04, y: y + 0.04, z: pz - sz * 0.04, mat: 'wood', tint: WOOD, plain: true });
      b.box(...dims(0.2, 0.2), { ...base, x: px - sx * 0.1, y: y + h - 0.4, z: pz - sz * 0.1, mat: 'marble', plain: true });
    }
    for (const L of lights) {
      const arch = L.arch !== false;
      const key = `${L.w}-${L.h}-${arch}`;
      const gPane = G(`int-pane-${key}`, () => {
        if (arch) return archGlassGeo(L.w, L.h);
        const g = new THREE.BoxGeometry(L.w, L.h, 0.04);
        g.translate(0, L.h / 2, 0);
        return g;
      });
      const gMun = G(`int-mun-${key}`, () => {
        if (arch) return muntinGeo(L.w, L.h, 0.46, false);
        const parts = [];
        const nx = Math.max(2, Math.round(L.w / 0.42));
        const ny = Math.max(2, Math.round(L.h / 0.44));
        for (let i = 0; i <= nx; i++) {
          const bar = new THREE.BoxGeometry(0.045, L.h, 0.05);
          bar.translate(-L.w / 2 + (i / nx) * L.w, L.h / 2, 0);
          parts.push(bar);
        }
        for (let j = 0; j <= ny; j++) {
          const bar = new THREE.BoxGeometry(L.w, 0.045, 0.05);
          bar.translate(0, (j / ny) * L.h, 0);
          parts.push(bar);
        }
        return merge(parts);
      });
      const pose = { n: { x: L.at, z: z0 + 0.05, ry: 0 }, s: { x: L.at, z: z1 - 0.05, ry: Math.PI }, w: { x: x0 + 0.05, z: L.at, ry: Math.PI / 2 }, e: { x: x1 - 0.05, z: L.at, ry: -Math.PI / 2 } }[L.side];
      b.at({ ...pose, y: y + (L.sill || 0) }, (bb) => {
        bb.add(gPane, { ...base, z: 0.035, mat: 'daylight', noShadow: true });
        bb.add(gMun, { ...base, z: 0.075, mat: 'marble', noShadow: true });
      });
    }
  };

  // ---- 陈设。都以 (x, y, z) 为落脚点、ry 为朝向（本地 +z 是正面）
  const gChand = G('int-chandelier', () => {
    const parts = [lathe([[0, 0], [0.05, 0.02], [0.16, 0.14], [0.07, 0.28], [0.05, 0.5], [0.12, 0.62], [0.04, 0.74], [0.02, 0.9], [0, 0.9]], 10)];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const arm = new THREE.TorusGeometry(0.3, 0.014, 5, 10, Math.PI);
      arm.rotateZ(Math.PI);
      arm.translate(0.3, 0.3, 0);
      const cup = new THREE.CylinderGeometry(0.05, 0.02, 0.05, 8);
      cup.translate(0.6, 0.32, 0);
      const g = merge([arm, cup]);
      g.rotateY(a);
      parts.push(g);
    }
    return merge(parts);
  });
  const ring8 = (f) => merge(Array.from({ length: 8 }, (_, i) => {
    const g = f();
    g.translate(0.6, 0, 0);
    g.rotateY((i / 8) * Math.PI * 2);
    return g;
  }));
  const gCandles = G('int-candles', () => ring8(() => new THREE.CylinderGeometry(0.014, 0.014, 0.16, 6).translate(0, 0.43, 0)));
  const gFlames = G('int-flames', () => ring8(() => new THREE.SphereGeometry(0.03, 6, 5).scale(1, 1.7, 1).translate(0, 0.56, 0)));
  /** 吊灯：y 是天花的高度，drop 是吊下来多少 */
  const chandelier = (b, { x = 0, y, z = 0, s = 1, drop = 1.6 }) => {
    const o = { ...base, x, y: y - drop * s, z, s, noShadow: true };
    b.add(gChand, { ...o, mat: 'gold' });
    b.add(gCandles, { ...o, mat: 'felt' });
    b.add(gFlames, { ...o, mat: 'daylight' });
    if (drop > 0.9) b.box(0.035 * s, (drop - 0.9) * s, 0.035 * s, { ...base, x, y: y - (drop - 0.9) * s, z, mat: 'gold', plain: true });
  };

  /** 挂毯 / 挂画：金框里一幅织物，当中一块浅色的画心 */
  const tapestry = (b, { x, y, z, ry = 0, w = 2.4, h = 3, tint = C(0.35, 0.42, 0.62) }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.box(w + 0.18, h + 0.18, 0.05, { ...base, mat: 'gold', plain: true });
      bb.box(w, h, 0.07, { ...base, y: 0.09, mat: 'felt', tint, plain: true });
      bb.box(w * 0.62, h * 0.66, 0.085, { ...base, y: 0.09 + h * 0.17, mat: 'felt', tint: C(0.86, 0.8, 0.62), plain: true });
      bb.box(w * 0.3, h * 0.3, 0.1, { ...base, y: 0.09 + h * 0.35, mat: 'felt', tint: tint.clone().multiplyScalar(1.5), plain: true });
    });

  /** 西洋大镜子：金框、顶上一块冠饰 */
  const mirror = (b, { x, y, z, ry = 0, w = 1.3, h = 2.4 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.box(w + 0.2, h + 0.2, 0.06, { ...base, mat: 'gold', plain: true });
      bb.box(w * 0.5, 0.3, 0.07, { ...base, y: h + 0.2, mat: 'gold' });
      bb.box(w, h, 0.075, { ...base, y: 0.1, mat: 'glass', tint: C(5.2, 5.6, 6), plain: true, noShadow: true });
    });

  const table = (b, { x, y, z, ry = 0, w = 1.8, d = 0.9, h = 0.8, tint = WOOD }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.box(w, 0.07, d, { ...base, y: h - 0.07, mat: 'wood', tint });
      bb.box(w - 0.16, 0.1, d - 0.16, { ...base, y: h - 0.17, mat: 'wood', tint, plain: true });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bb.box(0.08, h - 0.07, 0.08, { ...base, x: sx * (w / 2 - 0.1), z: sz * (d / 2 - 0.1), mat: 'wood', tint, plain: true });
    });

  const chair = (b, { x, y, z, ry = 0, tint = WOOD }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.box(0.56, 0.06, 0.5, { ...base, y: 0.44, mat: 'wood', tint });
      bb.box(0.5, 0.05, 0.44, { ...base, y: 0.5, mat: 'silk', plain: true });
      bb.box(0.56, 0.62, 0.05, { ...base, y: 0.5, z: -0.225, mat: 'wood', tint });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bb.box(0.05, 0.44, 0.05, { ...base, x: sx * 0.24, z: sz * 0.2, mat: 'wood', tint, plain: true });
    });

  /** 宝座：地平床上一张大椅，身后一架三扇的屏风 */
  const throne = (b, { x, y, z, ry = 0 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.box(3.6, 0.22, 2.6, { ...base, mat: 'wood', tint: WOOD });
      bb.box(3.2, 0.03, 2.2, { ...base, y: 0.22, mat: 'felt', tint: C(0.62, 0.2, 0.16), plain: true });
      bb.box(1.7, 0.5, 1.0, { ...base, y: 0.22, z: -0.3, mat: 'wood', tint: WOOD });
      bb.box(1.5, 0.1, 0.84, { ...base, y: 0.72, z: -0.26, mat: 'silk' });
      bb.box(1.7, 0.95, 0.1, { ...base, y: 0.72, z: -0.76, mat: 'gold' });
      for (const s of [-1, 1]) bb.box(0.1, 0.5, 0.9, { ...base, x: s * 0.82, y: 0.72, z: -0.3, mat: 'gold' });
      bb.box(0.7, 0.2, 0.36, { ...base, y: 0.22, z: 0.5, mat: 'wood', tint: WOOD });
      for (const [px, pr, pw] of [[0, 0, 1.7], [-1.62, 0.32, 1.5], [1.62, -0.32, 1.5]]) {
        bb.at({ x: px, y: 0.22, z: -1.14 + Math.abs(px) * 0.15, ry: pr }, (p) => {
          p.box(pw, 2.7, 0.07, { ...base, mat: 'wood', tint: WOOD });
          p.box(pw - 0.3, 1.9, 0.09, { ...base, y: 0.6, mat: 'felt', tint: C(0.3, 0.44, 0.4), plain: true });
          p.box(pw - 0.1, 0.16, 0.1, { ...base, y: 2.7, mat: 'gold' });
        });
      }
    });

  const carpet = (b, { x, y, z, w = 4, d = 6, tint = C(0.6, 0.18, 0.15) }) => {
    b.box(w, 0.02, d, { ...base, x, y: y + 0.04, z, mat: 'felt', tint: C(0.2, 0.22, 0.4), plain: true, noShadow: true });
    b.box(w - 0.5, 0.025, d - 0.5, { ...base, x, y: y + 0.04, z, mat: 'felt', tint, plain: true, noShadow: true });
    b.box(w * 0.4, 0.03, d * 0.4, { ...base, x, y: y + 0.04, z, mat: 'felt', tint: C(0.85, 0.7, 0.4), plain: true, noShadow: true });
  };

  /** 落地的西洋钟 */
  const gFace = G('int-clock-face', () => clockGeo(0.2).face);
  const gGilt = G('int-clock-gilt', () => clockGeo(0.2).gilt);
  const clock = (b, { x, y, z, ry = 0 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.box(0.6, 0.5, 0.4, { ...base, mat: 'wood', tint: WOOD });
      bb.box(0.46, 1.2, 0.3, { ...base, y: 0.5, mat: 'wood', tint: WOOD });
      bb.box(0.62, 0.6, 0.4, { ...base, y: 1.7, mat: 'wood', tint: WOOD });
      bb.box(0.5, 0.12, 0.3, { ...base, y: 2.3, mat: 'gold' });
      bb.add(gFace, { ...base, y: 2.0, z: 0.2, mat: 'marble' });
      bb.add(gGilt, { ...base, y: 2.0, z: 0.24, mat: 'gold' });
    });

  /** 管风琴（示意）：一座木柜，正面一排高低不等的铜管，下面是琴键 */
  const gPipes = G('int-organ-pipes', () => merge(Array.from({ length: 13 }, (_, i) => {
    const hgt = 1.0 + 0.9 * (1 - Math.abs(i - 6) / 6);
    const g = new THREE.CylinderGeometry(0.055, 0.055, hgt, 8);
    g.translate((i - 6) * 0.17, hgt / 2, 0);
    return g;
  })));
  const organ = (b, { x, y, z, ry = 0 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.box(2.6, 1.2, 0.9, { ...base, mat: 'wood', tint: WOOD });
      bb.box(2.6, 2.2, 0.5, { ...base, y: 1.2, z: -0.2, mat: 'wood', tint: WOOD });
      bb.box(2.8, 0.14, 0.6, { ...base, y: 3.4, z: -0.2, mat: 'gold' });
      bb.add(gPipes, { ...base, y: 1.3, z: 0.09, mat: 'gold' });
      bb.box(1.5, 0.06, 0.3, { ...base, y: 0.95, z: 0.55, mat: 'felt', plain: true });
      bb.box(0.9, 0.06, 0.4, { ...base, y: 0.42, z: 0.95, mat: 'wood', tint: WOOD });
      for (const s of [-1, 1]) bb.box(0.06, 0.42, 0.34, { ...base, x: s * 0.4, z: 0.95, mat: 'wood', tint: WOOD, plain: true });
    });

  /** 石碑：碑座、碑身、圆首 */
  const gSteleHead = G('int-stele-head', () => {
    const g = new THREE.CylinderGeometry(0.5, 0.5, 0.22, 20, 1, false, 0, Math.PI);
    g.rotateX(Math.PI / 2);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const stele = (b, { x, y, z, ry = 0 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.box(1.4, 0.4, 0.7, { ...base, mat: 'stone' });
      bb.box(1.0, 1.9, 0.22, { ...base, y: 0.4, mat: 'marble' });
      bb.add(gSteleHead, { ...base, y: 2.3, mat: 'marble' });
      bb.box(0.78, 1.5, 0.23, { ...base, y: 0.6, mat: 'stone', tint: C(0.8, 0.8, 0.78), plain: true });
    });

  /** 青花大瓶，立在一只木几上 */
  const gVase = G('int-vase', () => lathe([[0, 0], [0.16, 0], [0.18, 0.04], [0.13, 0.12], [0.26, 0.42], [0.28, 0.6], [0.2, 0.84], [0.1, 0.98], [0.1, 1.08], [0.15, 1.16], [0.13, 1.18], [0, 1.18]], 16));
  const vase = (b, { x, y, z, tint = C(1, 1, 1), mat = 'paintBlue' }) => {
    b.box(0.5, 0.5, 0.5, { ...base, x, y, z, mat: 'wood', tint: WOOD });
    b.add(gVase, { ...base, x, y: y + 0.5, z, mat, tint });
  };

  return { base, room, chandelier, tapestry, mirror, table, chair, throne, carpet, clock, organ, stele, vase, C };
}
