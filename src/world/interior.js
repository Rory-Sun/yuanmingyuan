import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ART_GRID, ART_TILES } from '../materials/interiortex.js';
import { clockGeo, muntinGeo } from './parts.js';

/**
 * 西洋楼几座主楼的室内：拼花地板、护墙板、裱织锦的墙、檐线和井格天花、带窗套和帘子的窗，和一批陈设
 * （吊灯、宝座和屏风、挂毯、镜子、桌椅、烛台、钟、琴、瓷瓶……）。
 *
 * 楼的外墙本来就是一圈空心的壳（见各楼的搭建代码），这里只是往壳里填东西；不做碰撞，人从门窗、墙上都能走进去。
 *
 * 依据：室内没有留下任何图像 —— 铜版画只画外观，样式雷图档里也没有西洋楼的室内。能查到的只有零星的文字（见各楼搭建代码里的注释）。
 * 所以这里的东西"有什么"尽量照文字放，"长什么样、放在哪儿、多大"是示意：装修照十八世纪欧洲宫室的通行样子配
 * （护墙板、织锦墙、镀金的框子、水晶吊灯、拼花地板），挂毯和地毯上的画是我画的（见 materials/interiortex.js），不是摹本。
 * 楼板标高跟着外立面的层高走；楼梯没有做（不知道在哪儿），上下楼用 Q / E 键或者点楼上的窗。
 *
 * 材质一律用 in 开头的那一套（materials/library.js）：屋里不按外头的太阳算光照。
 */
const C = (r, g, b) => new THREE.Color(r, g, b);
const CRIMSON = C(0.4, 0.1, 0.1); // 大红的绸，不是深绒
const IVORY = C(1, 0.98, 0.92);
const YELLOW = C(1.08, 0.82, 0.2); // 明黄（晁俊秀信里写的是 jonquille：水仙那种亮黄）。乘在浅地子的锦纹上

// 有的几何体带索引、有的不带（多面体、挤出体）：有一个不带，就全拆成不带的再合
const mg = (list) => mergeGeometries(list.some((g) => !g.index) ? list.map((g) => (g.index ? g.toNonIndexed() : g)) : list, false);
const cyl = (...a) => new THREE.CylinderGeometry(...a);
const boxG = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
// 把几个折点连成圆顺的轮廓线（旋转体的母线）
const smooth = (pts, n = 40) => new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(p[0], p[1]))).getPoints(n).map((v) => [Math.max(0.001, v.x), v.y]);
const latheG = (pts, seg = 12) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(Math.max(0, p[0]), p[1])), seg);

/** 把一个几何体的 uv（0…1）挪进图集的某一格里（四边各缩进一点，免得串色） */
function toTile(geo, tile) {
  const uv = geo.attributes.uv;
  const cx = tile % ART_GRID;
  const cy = Math.floor(tile / ART_GRID);
  const pad = 0.004;
  for (let i = 0; i < uv.count; i++) {
    const u = pad + uv.getX(i) * (1 - 2 * pad);
    const v = pad + uv.getY(i) * (1 - 2 * pad);
    uv.setXY(i, (cx + u) / ART_GRID, 1 - (cy + 1 - v) / ART_GRID);
  }
  return geo;
}

/** 拱窗的窗套：一圈等宽的边，朝 +z 凸出 depth */
function archRing(w, h, t, depth) {
  const r = w / 2;
  const sh = new THREE.Shape();
  sh.moveTo(-r - t, 0);
  sh.lineTo(r + t, 0);
  sh.lineTo(r + t, h - r);
  sh.absarc(0, h - r, r + t, 0, Math.PI, false);
  sh.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-r, 0);
  hole.lineTo(-r, h - r);
  hole.absarc(0, h - r, r, Math.PI, 0, true);
  hole.lineTo(r, 0);
  hole.closePath();
  sh.holes.push(hole);
  return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 10 });
}

/** 所有顶点的 uv 都指到"窗外"那张图上最亮的一点：烛火用 */
function glowUv(geo) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.3);
  return toTile(geo, ART_TILES.window);
}

/** 墙色（原来给抹灰用的浅色乘数）→ 织锦的颜色：把色相放大成一个柔和的有色墙面 */
function paperOf(wall) {
  const c = C(wall.r ** 5, wall.g ** 5, wall.b ** 5);
  c.multiplyScalar(0.74 / Math.max(c.r, c.g, c.b));
  return c.lerp(C(0.78, 0.75, 0.68), 0.45); // 压着饱和度：和外头石头、灰瓦是一个档次的颜色，不是漆出来的鲜色
}

export function interiorKit(pieces, group, region) {
  const G = (k, f) => pieces.geo(k, f);
  // 室内的构件自成一个区（region）：和外面的同种构件分开成批，才能单独关掉"接受阴影"；离得远时也整批不画
  const base = { group, fate: 'rise', region, inside: true, noShadow: true, mat: 'inWhite', plain: true };
  let tapN = 0;

  // ---- 带贴图的平片：竖着的（朝 +z）、平铺的（朝上）、倒扣的（朝下）。tile < 0：整张贴图
  const quad = (tile, kind = 'v') =>
    G(`int-quad-${tile}-${kind}`, () => {
      const g = new THREE.PlaneGeometry(1, 1);
      if (tile >= 0) toTile(g, tile);
      if (kind === 'h') g.rotateX(-Math.PI / 2);
      if (kind === 'c') g.rotateX(Math.PI / 2);
      return g;
    });
  // 一张画竖着切成 n 条里的第 k 条（屏风五扇合成一幅通景）
  const slice = (tile, k, n) =>
    G(`int-slice-${tile}-${k}-${n}`, () => {
      const g = new THREE.PlaneGeometry(1, 1);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (k + uv.getX(i)) / n);
      return toTile(g, tile);
    });
  // 地毯：单独一张图里的第 k 张（红 / 蓝 / 绿）
  const gCarpet = (k) =>
    G(`int-carpet-${k}`, () => {
      const g = new THREE.PlaneGeometry(1, 1);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, ((k % 2) + 0.004 + uv.getX(i) * 0.992) / 2, 1 - (Math.floor(k / 2) + 0.004 + (1 - uv.getY(i)) * 0.992) / 2);
      return g.rotateX(-Math.PI / 2);
    });
  let screenN = 0;
  const gWallTile = quad(-1, 'v');
  const gFloorTile = quad(-1, 'h');
  const gSky = quad(ART_TILES.sky, 'c');
  // 阴影 / 光斑贴片。mode：f 上下颠倒，s 改成横向渐变（左暗），sf 横向（右暗）
  const tq = (tile, kind, mode = '') =>
    G(`int-tq-${tile}-${kind}-${mode}`, () => {
      const g = new THREE.PlaneGeometry(1, 1);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        if (mode === 'f') uv.setXY(i, u, 1 - v);
        else if (mode === 's') uv.setXY(i, v, u);
        else if (mode === 'sf') uv.setXY(i, v, 1 - u);
      }
      toTile(g, tile);
      if (kind === 'h') g.rotateX(-Math.PI / 2);
      if (kind === 'c') g.rotateX(Math.PI / 2);
      return g;
    });
  const SG = ART_TILES.shadeGrad;
  const shade = { ...base, mat: 'inShade' };
  const gBlob = tq(ART_TILES.shadeBlob, 'h');
  /** 家具脚下的一团暗影 */
  // 影子往背着太阳的一边拖出去一截（太阳的方位照盛时那一档：西南偏上；构件自己的坐标系里要换算一下）
  const _away = new THREE.Vector3();
  const _inv = new THREE.Matrix4();
  const under = (fn, fw, fd, tall = 0.8) => (b, o) => {
    const w = typeof fw === 'function' ? fw(o) : fw;
    const d = typeof fd === 'function' ? fd(o) : fd;
    b.add(gBlob, { ...shade, x: o.x, y: o.y + 0.052, z: o.z, ry: o.ry || 0, sx: w, sz: d });
    _away.set(0.59, 0, -0.81).transformDirection(_inv.copy(b.M).invert()).multiplyScalar(tall * 0.45);
    b.add(gBlob, { ...shade, x: o.x + _away.x, y: o.y + 0.05, z: o.z + _away.z, ry: o.ry || 0, sx: w * 1.1, sz: d * 1.1 });
    return fn(b, o);
  };

  // 帘子：一片起褶的布，单位宽 × 单位高，原点在外侧脚下，三分之一高的地方束一下
  const gDrape = G('int-drape3', () => {
    const g = new THREE.PlaneGeometry(1, 1, 112, 8);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5;
      const v = p.getY(i) + 0.5;
      const tie = 0.94 - 0.14 * v; // 直垂：上头收在帘杆上略宽，往下自然垂拢一点；不束腰（束带加波形幔头是十九世纪的样子）
      p.setXYZ(i, u * tie, v, Math.sin(u * 31.4) * (0.036 + 0.012 * Math.sin(u * 9 + v * 2)) + 0.012 * Math.sin(u * 13 + 0.6) + 0.05); // 五道宽而浅的圆褶；下摆是平的
    }
    g.computeVertexNormals();
    return g;
  });
  // 帘头：一条带波浪下摆的布，单位宽，原点在上边正中
  const gPelmet = G('int-pelmet', () => {
    const g = new THREE.PlaneGeometry(1, 0.42, 24, 3);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5;
      const v = p.getY(i) / 0.42 + 0.5;
      const sag = (1 - v) * 0.035 * Math.abs(Math.sin(u * Math.PI * 9)); // 平直的短幔，下沿一排小扇贝边
      p.setXYZ(i, p.getX(i), p.getY(i) - 0.21 + sag, Math.sin(u * 60) * 0.012 + (1 - v) * 0.03);
    }
    g.computeVertexNormals();
    return g;
  });

  // 一面墙的内墙面：踢脚、护墙板、腰线、织锦、檐线。bb 的原点在墙的左端脚下，+x 沿墙，+z 朝屋里
  const wallFace = (bb, len, h, dado0, paper, tj = false, ts = 1) => {
    const dado = tj ? 0 : dado0; // 通景画：从踢脚到檐线一整面都是画，没有护墙板
    const strip = (hh, t, yy, o = {}) => bb.box(len, hh, t, { ...base, x: len / 2, y: yy, z: t / 2, ...o });
    strip(h, 0.03, 0);
    const d0 = dado > 0 ? dado : 0.16;
    if (dado > 0) {
      strip(dado, 0.045, 0, { tint: C(0.9, 0.89, 0.86) });
      const np = Math.max(1, Math.round(len / 1.15));
      for (let i = 0; i < np; i++) bb.box(len / np - 0.22, dado - 0.34, 0.02, { ...base, x: ((i + 0.5) * len) / np, y: 0.2, z: 0.055 });
      strip(0.07, 0.085, dado - 0.03);
      strip(0.02, 0.09, dado - 0.05, { mat: 'inGold' });
    }
    strip(0.15, 0.06, 0);
    // 织锦
    const p0 = d0 + 0.04;
    const p1 = h - 0.62;
    const nu = Math.max(1, Math.round(len / ts));
    const nv = Math.max(1, Math.round((p1 - p0) / ts));
    if (tj) {
      // 【文献】"棚顶连墙"画西洋通景画：墙是画出来的一排券廊，廊外是园子。一间一幅，间宽两米半上下
      const nb = Math.max(1, Math.round(len / ((p1 - p0) * 0.95)));
      for (const ex of [0.03, len - 0.03]) bb.box(0.06, p1 - p0, 0.03, { ...base, x: ex, y: p0, z: 0.034, mat: 'inGold', tint: C(0.8, 0.78, 0.72) }); // 画的两头用一道描金边收口
      for (let i = 0; i < nb; i++) bb.add(quad([ART_TILES.tjWall, ART_TILES.tjWallB, ART_TILES.tjWallC, ART_TILES.tjWallD][tjN++ % 4]), { ...base, x: ((i + 0.5) * len) / nb, y: (p0 + p1) / 2, z: 0.034, sx: len / nb, sy: p1 - p0, mat: 'inArt' });
    } else {
      for (let i = 0; i < nu; i++) {
        for (let j = 0; j < nv; j++) bb.add(gWallTile, { ...base, x: ((i + 0.5) * len) / nu, y: p0 + ((j + 0.5) * (p1 - p0)) / nv, z: 0.034, sx: len / nu, sy: (p1 - p0) / nv, mat: 'inWall', tint: paper });
      }
    }
    // 墙角的暗：贴地一条、贴天花一条、檐线底下一条、两头竖着各一条（屋里的光是从窗子漫进来的，角落里总要暗一些）
    bb.add(tq(SG, 'h', 'f'), { ...shade, x: len / 2, y: 0.042, z: 0.4, sx: len, sz: 0.8 });
    bb.add(tq(SG, 'c'), { ...shade, x: len / 2, y: h - 0.126, z: 0.45, sx: len, sz: 0.9 });
    bb.add(tq(SG, 'v', 'f'), { ...shade, x: len / 2, y: p1 - (p1 - d0) * 0.32, z: 0.037, sx: len, sy: (p1 - d0) * 0.64 });
    if (len > 2) for (const s of [0, 1]) bb.add(tq(SG, 'v', s ? 'sf' : 's'), { ...shade, x: s ? len - 0.35 : 0.35, y: (d0 + p1) / 2, z: 0.038, sx: 0.7, sy: p1 - d0 });
    // 檐线：一道金线、一条素带、三层出挑
    strip(0.03, 0.05, p1, { mat: 'inGold' });
    strip(0.3, 0.04, p1 + 0.03);
    strip(0.06, 0.1, h - 0.3);
    strip(0.03, 0.13, h - 0.24, { mat: 'inGold' });
    strip(0.09, 0.2, h - 0.21);
  };

  /** 单独一段内墙面（两间屋子连通处，侧面露出来的那一小段外墙）：(x, z) 是左端，ry 朝向 */
  const panel = (b, { x, y, z, ry = 0, len, h, wall = C(1, 1, 1), paper = paperOf(wall), dado = 0.95, tongjing = false }) => b.at({ x, y, z, ry }, (bb) => wallFace(bb, len, h, dado, paper, tongjing));

  /**
   * 一间屋子：(x0…x1) × (z0…z1)，地面在 y，净高 h。lights 是窗：{ side: 'n'|'s'|'e'|'w', at, w, h, sill, arch }，
   * n / s / w / e 是 z0 / z1 / x0 / x1 那面墙，at 是沿墙的坐标（n、s 面是 x，w、e 面是 z）。
   * open：哪几面不砌内墙面（和隔壁一间连通），写成 'ew' 这样。drape：帘子的颜色（null 不挂）。
   * wall：墙的色调（浅色乘数，放大成织锦的颜色）；paper：直接给织锦的颜色
   */
  const room = (b, { x0, x1, z0, z1, y, h, wall = C(1, 1, 1), paper = paperOf(wall), floor = 'wood', slab = 0.04, lights = [], dado = 0.95, ceil = true, open = '', drape = CRIMSON, sky = false, tongjing = false, tile = 1, bead = false, nook = 0 }) => {
    const w = x1 - x0;
    const d = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    if (d > 1) pieces.hall(b.M, { x0, x1, y, h, z0, z1 }); // 八角亭是一面墙一面墙拼的，自己登记
    // 地面：楼板 + 一块块的拼花地板 / 黑白石地面
    b.box(w, slab, d, { ...base, x: cx, y: y + 0.03 - slab, z: cz, mat: 'inWood' });
    const ft = floor === 'wood' ? 1.15 : 1.3;
    const nx = Math.max(1, Math.round(w / ft));
    const nz = Math.max(1, Math.round(d / ft));
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) b.add(gFloorTile, { ...base, x: x0 + ((i + 0.5) * w) / nx, y: y + 0.034, z: z0 + ((j + 0.5) * d) / nz, sx: w / nx, sz: d / nz, mat: floor === 'wood' ? 'inParquet' : 'inChecker' });
    }
    // 天花：白板 + 井格的梁，交点上一枚金钉
    const top = y + h - 0.12;
    if (ceil) {
      b.box(w, 0.08, d, { ...base, x: cx, y: top, z: cz });
      const bx = Math.max(1, Math.round(w / 3.2));
      const bz = Math.max(1, Math.round(d / 3.2));
      if (tongjing) {
        // 通景画的顶是平的（海墁），满画一架藤萝，不露梁、不分井格
        const cx2 = Math.max(1, Math.round(w / 2.6));
        const cz2 = Math.max(1, Math.round(d / 2.6));
        for (let i = 0; i < cx2; i++) for (let j = 0; j < cz2; j++) b.add(quad(ART_TILES.tjCeil, 'c'), { ...base, x: x0 + ((i + 0.5) * w) / cx2, y: top - 0.004, z: z0 + ((j + 0.5) * d) / cz2, sx: w / cx2, sz: d / cz2, mat: 'inArt' });
      } else
      for (let i = 1; i < bx; i++) {
        b.box(0.2, 0.14, d, { ...base, x: x0 + (i * w) / bx, y: top - 0.14, z: cz });
        b.box(0.34, 0.045, d, { ...base, x: x0 + (i * w) / bx, y: top - 0.045, z: cz }); // 梁根一道出挑的线脚
        b.box(0.07, 0.012, d, { ...base, x: x0 + (i * w) / bx, y: top - 0.15, z: cz, mat: 'inGold' }); // 梁底一条描金线
      }
      if (!tongjing) for (let j = 1; j < bz; j++) {
        b.box(w, 0.14, 0.2, { ...base, x: cx, y: top - 0.14, z: z0 + (j * d) / bz });
        b.box(w, 0.045, 0.34, { ...base, x: cx, y: top - 0.045, z: z0 + (j * d) / bz });
        b.box(w, 0.012, 0.07, { ...base, x: cx, y: top - 0.15, z: z0 + (j * d) / bz, mat: 'inGold' });
      }
      // 每格板心一块浅浮雕的团花（自配：这些屋子的天花没有记载）
      if (!tongjing && !sky) for (let i = 0; i < bx; i++) for (let j = 0; j < bz; j++) b.add(quad(ART_TILES.coffer, 'c'), { ...base, x: x0 + ((i + 0.5) * w) / bx, y: top - 0.004, z: z0 + ((j + 0.5) * d) / bz, sx: w / bx - (bx > 1 ? 0.4 : 0.1), sz: d / bz - (bz > 1 ? 0.4 : 0.1), mat: 'inArt' });
      // sky：井格里画天（【文献】谐奇趣、方外观、海晏堂后殿"棚顶连墙"画西洋通景画 —— 画的什么不知道，这里只画了天和云）
      if (sky) for (let i = 0; i < bx; i++) for (let j = 0; j < bz; j++) b.add(gSky, { ...base, x: x0 + ((i + 0.5) * w) / bx, y: top - 0.004, z: z0 + ((j + 0.5) * d) / bz, sx: w / bx - 0.2, sz: d / bz - 0.2, mat: 'inArt' });
      if (!tongjing) for (let i = 1; i < bx; i++) for (let j = 1; j < bz; j++) b.box(0.3, 0.05, 0.3, { ...base, x: x0 + (i * w) / bx, y: top - 0.19, z: z0 + (j * d) / bz, mat: 'inGold' });
    }
    // 四面墙：每面都在自己的坐标里搭（原点在墙的左端脚下，+x 沿墙，+z 朝屋里）。nook：正面往外凸出一截、比屋子窄的，正面那道墙两头各缩进多少
    const sides = { n: { x: x0, z: z0, ry: 0, len: w }, s: { x: x1 - nook, z: z1, ry: Math.PI, len: w - 2 * nook }, w: { x: x0, z: z1, ry: Math.PI / 2, len: d }, e: { x: x1, z: z0, ry: -Math.PI / 2, len: d } };
    const along = { n: (at) => at - x0, s: (at) => x1 - nook - at, w: (at) => z1 - at, e: (at) => at - z0 };
    for (const side of 'nswe') {
      if (open.includes(side)) continue;
      const S = sides[side];
      const len = S.len;
      b.at({ x: S.x, y, z: S.z, ry: S.ry }, (bb) => {
        wallFace(bb, len, h, dado, paper, tongjing, tile);
        // 窗
        for (const L of lights) {
          if (L.side !== side) continue;
          const arch = L.arch !== false;
          const key = `${L.w}-${L.h}-${arch}`;
          const gPane = G(`int-pane-${key}`, () => {
            const r = L.w / 2;
            const sh = new THREE.Shape();
            sh.moveTo(-r, 0);
            sh.lineTo(r, 0);
            if (arch) {
              sh.lineTo(r, L.h - r);
              sh.absarc(0, L.h - r, r, 0, Math.PI, false);
            } else {
              sh.lineTo(r, L.h);
              sh.lineTo(-r, L.h);
            }
            sh.closePath();
            const g = new THREE.ShapeGeometry(sh, 10);
            const pos = g.attributes.position;
            for (let i = 0; i < pos.count; i++) g.attributes.uv.setXY(i, pos.getX(i) / L.w + 0.5, pos.getY(i) / L.h);
            return toTile(g, ART_TILES.window);
          });
          const gMun = G(`int-mun-${key}`, () => {
            if (arch) return muntinGeo(L.w, L.h, 0.72, false); // 【文献】窗上镶的是大块的平板玻璃（用西洋大镜裁的）：屋里看，格子比外立面上画的疏
            const parts = [];
            const mx = Math.max(2, Math.round(L.w / 0.7));
            const my = Math.max(2, Math.round(L.h / 0.7));
            for (let i = 0; i <= mx; i++) parts.push(boxG(0.045, L.h, 0.05, -L.w / 2 + (i / mx) * L.w, 0, 0));
            for (let j = 0; j <= my; j++) parts.push(boxG(L.w, 0.045, 0.05, 0, (j / my) * L.h, 0));
            return mg(parts);
          });
          const sill = L.sill || 0;
          bb.at({ x: along[side](L.at), y: sill }, (wb) => {
            wb.add(gPane, { ...base, z: 0.05, mat: `inWin_${region}` });
            // 太阳照进来落在地上的那一格格光（着色器里顺着太阳光投下去；太阳不在这面墙外头就不画）
            wb.add(G(`int-sunwin-${key}-${sill}`, () => {
              const g = new THREE.PlaneGeometry(L.w, L.h).translate(0, L.h / 2, 0);
              const p = g.attributes.position;
              const a = new Float32Array(p.count);
              for (let i = 0; i < p.count; i++) a[i] = p.getY(i) + sill;
              g.setAttribute('aPool', new THREE.BufferAttribute(a, 1));
              return toTile(g, ART_TILES.sunwin);
            }), { ...base, z: 0.02, mat: 'inSun' });
            // 窗前地上一片漫进来的天光
            const reach = Math.min(L.h * 1.25 + sill, 5.2);
            wb.add(tq(ART_TILES.pool, 'h', 'f'), { ...base, mat: 'inPool', y: 0.056 - sill, z: reach / 2 + 0.1, sx: L.w * 2.1, sz: reach });
            wb.add(gMun, { ...base, z: 0.085, tint: C(0.34, 0.31, 0.27) }); // 逆光的窗棂是一道深色的剪影
            if (arch) wb.add(G(`int-sur-${key}`, () => archRing(L.w, L.h, 0.15, 0.1)), { ...base, z: 0.03 });
            else {
              for (const s of [-1, 1]) wb.box(0.16, L.h + 0.16, 0.12, { ...base, x: s * (L.w / 2 + 0.08), z: 0.06 });
              wb.box(L.w + 0.32, 0.16, 0.12, { ...base, y: L.h, z: 0.06 });
            }
            if (arch && bead) {
              // 窗套外沿一道描金线，里口一道退进去的线脚
              wb.add(G(`int-surb-${key}`, () => archRing(L.w + 0.3, L.h + 0.15, 0.022, 0.115)), { ...base, z: 0.03, mat: 'inGold' });
              wb.add(G(`int-surc-${key}`, () => archRing(L.w + 0.1, L.h + 0.05, 0.03, 0.125)), { ...base, z: 0.03, tint: C(0.9, 0.89, 0.86) });
            }
            if (sill > 0.2) wb.box(L.w + 0.4, 0.05, 0.13, { ...base, y: -0.05, z: 0.065, mat: 'inMarble' });
            if (drape && L.h > 2.2) {
              const foot = -Math.min(sill - 0.05, 0.5);
              const dh = Math.min(L.h + 0.3, h - sill - 0.75);
              for (const s of [-1, 1]) {
                wb.add(gDrape, { ...base, x: s * (L.w / 2 + 0.34), y: foot, z: 0.2, sx: -s * 0.42, sy: dh - foot, mat: 'inFabric', tint: drape });
              }
              wb.add(gPelmet, { ...base, y: dh, z: 0.24, sx: L.w + 0.9, sy: 0.72, mat: 'inFabric', tint: drape });
              wb.box(L.w + 1.0, 0.05, 0.16, { ...base, y: dh, z: 0.22, mat: 'inGold' });
            }
          });
        }
      });
    }
  };

  // ---- 陈设。都以 (x, y, z) 为落脚点、ry 为朝向（本地 +z 是正面）
  // 车削的腿：单位高、半径 1，用的时候缩放
  const gLeg = G('int-leg', () => latheG([[0.55, 0], [0.75, 0.03], [0.4, 0.09], [0.36, 0.3], [0.62, 0.6], [0.86, 0.78], [0.5, 0.85], [0.95, 0.9], [0.95, 1], [0, 1]], 10));
  const legs = (bb, hw, hd, hgt, r) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bb.add(gLeg, { ...base, x: sx * hw, z: sz * hd, sx: r, sz: r, sy: hgt, mat: 'inWood' });
  };

  const ringOf = (n, r, f, off = 0) =>
    mg(Array.from({ length: n }, (_, i) => {
      const g = f();
      g.translate(r, 0, 0);
      g.rotateY(((i + off) / n) * Math.PI * 2);
      return g;
    }));
  const gChand = G('int-chandelier2', () => {
    const parts = [latheG([[0, 0], [0.04, 0.02], [0.13, 0.1], [0.17, 0.2], [0.07, 0.3], [0.05, 0.46], [0.13, 0.56], [0.15, 0.64], [0.05, 0.74], [0.03, 0.9], [0, 0.9]].flatMap((p, i, a) => (i ? [[(a[i - 1][0] + p[0]) / 2 + (Math.abs(a[i - 1][0] - p[0]) > 0.03 ? 0.008 : 0), (a[i - 1][1] + p[1]) / 2], p] : [p])), 28)];
    const tier = (n, r, y, s, off) =>
      parts.push(ringOf(n, 0, () => {
        const arm = new THREE.TorusGeometry(r / 2, 0.013 * s, 8, 24, Math.PI);
        arm.rotateZ(Math.PI);
        arm.translate(r / 2, y, 0);
        return mg([arm, cyl(0.055 * s, 0.02 * s, 0.05 * s, 16).translate(r, y + 0.02, 0), cyl(0.085 * s, 0.085 * s, 0.012, 20).translate(r, y - 0.01, 0)]);
      }, off));
    tier(8, 0.62, 0.3, 1, 0);
    tier(6, 0.4, 0.58, 0.8, 0.5);
    parts.push(cyl(0.2, 0.05, 0.06, 28).translate(0, 0.87, 0));
    return mg(parts);
  });
  const gCandles = G('int-candles', () => mg([ringOf(8, 0.62, () => cyl(0.014, 0.014, 0.17, 6).translate(0, 0.43, 0)), ringOf(6, 0.4, () => cyl(0.012, 0.012, 0.14, 6).translate(0, 0.69, 0), 0.5)]));
  const gTear = (r) => latheG([[0.001, 0], [r * 0.7, r * 0.5], [r, r * 1.5], [r * 0.8, r * 2.8], [r * 0.4, r * 4.2], [0.001, r * 5.6]], 20);
  const flame = (y) => () => gTear(0.012).translate(0, y - 0.045, 0);
  const gFlames = G('int-flames', () => glowUv(mg([ringOf(8, 0.62, flame(0.56)), ringOf(6, 0.4, flame(0.8), 0.5)])));
  // 水晶坠子：几圈倒挂的小锥，底下一只水晶球
  const gDrops = G('int-drops', () => {
    const drop = (y) => () => new THREE.OctahedronGeometry(0.016).scale(1, 2.6, 1).translate(0, y, 0);
    return mg([ringOf(24, 0.6, drop(0.22)), ringOf(18, 0.36, drop(0.5)), ringOf(10, 0.12, drop(0.0)), new THREE.SphereGeometry(0.045, 8, 6).translate(0, -0.05, 0)]);
  });
  const gRose = quad(ART_TILES.rose, 'c');
  /** 吊灯：y 是天花的高度（room 的 y + h），drop 是吊下来多少。顶上天花正中一块描金的灯池 */
  const chandelier = (b, { x = 0, y, z = 0, s = 1, drop = 1.6, rose = true }) => {
    const o = { ...base, x, y: y - 0.12 - drop * s, z, s };
    b.add(gChand, { ...o, mat: 'inGold' });
    b.add(gCandles, { ...o, mat: 'inWhite', tint: IVORY });
    b.add(gFlames, { ...o, mat: 'inFlame' });
    b.add(gDrops, { ...o, mat: 'inMirror', tint: C(1.25, 1.25, 1.2) });
    if (drop > 0.9) b.box(0.03 * s, (drop - 0.9) * s, 0.03 * s, { ...base, x, y: y - 0.12 - (drop - 0.9) * s, z, mat: 'inGold' });
    if (rose) b.add(gRose, { ...base, x, y: y - 0.125, z, sx: 1.9 * s, sz: 1.9 * s, mat: 'inArt' }); // 通景画的平顶上不做灯池，灯直接从画里垂下来
  };

  // 画框：四条带线脚的金边，围着 w × h（原点在下边正中）
  const frame = (bb, w, h, t = 0.11, z = 0.02) => {
    for (const s of [-1, 1]) {
      bb.box(t, h + 2 * t, 0.06, { ...base, x: s * (w / 2 + t / 2), y: -t, z, mat: 'inGold', plain: false });
      bb.box(t * 0.4, h + t, 0.08, { ...base, x: s * (w / 2 + t * 0.2), y: -t / 2, z, mat: 'inGold' });
    }
    for (const yy of [-t, h]) bb.box(w + 2 * t, t, 0.06, { ...base, y: yy, z, mat: 'inGold', plain: false });
    for (const yy of [-t * 0.4, h]) bb.box(w + t, t * 0.4, 0.08, { ...base, y: yy, z, mat: 'inGold' });
    // 外沿再起一道凸线
    for (const s of [-1, 1]) bb.box(t * 0.2, h + 2 * t, 0.095, { ...base, x: s * (w / 2 + t * 0.9), y: -t, z, mat: 'inGold' });
    for (const yy of [-t, h + t * 0.8]) bb.box(w + 2 * t, t * 0.2, 0.095, { ...base, y: yy, z, mat: 'inGold' });
  };

  let tjN = 0; // 通景画的四个画稿轮着用
  // 挂毯单独一张图（一排四幅）
  const gTap = (k) =>
    G(`int-tap-${k}`, () => {
      const g = new THREE.PlaneGeometry(1, 1);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, ((k % 4) + 0.002 + uv.getX(i) * 0.996) / 4, (k < 4 ? 0.5 : 0) + (0.001 + uv.getY(i) * 0.998) * 0.5);
      return g;
    });
  /** 挂毯：金框里一幅织出来的园林人物。(x, y, z) 是下边正中 */
  const tapestry = (b, { x, y, z, ry = 0, w = 2.4, h = 3, art }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.add(tq(ART_TILES.shadeBlob, 'v'), { ...shade, y: h / 2 - 0.1, z: 0.012, sx: (w + 0.3) * 1.5, sy: (h + 0.3) * 1.5 }); // 挂在墙上的东西，身后一圈软影
      frame(bb, w, h);
      if (art == null || art >= 100) bb.add(gTap(art == null ? tapN++ % 4 : art - 96), { ...base, y: h / 2, z: 0.05, sx: w, sy: h, mat: 'inTap' }); // 100 以上：下一排的半身像
      else bb.add(quad(art), { ...base, y: h / 2, z: 0.05, sx: w, sy: h, mat: 'inArt' });
    });

  /** 壁挂的西洋毯：不装框，顶上一根杆子穿环挂着，四边是织出来的边，底下一排穗子。(x, y, z) 是下边正中 */
  const gHangRod = G('int-hang-rod', () => mg([cyl(0.018, 0.018, 1.06, 10).rotateZ(Math.PI / 2), ...[-1, 1].map((sx) => new THREE.SphereGeometry(0.034, 10, 8).translate(sx * 0.53, 0, 0)), ...Array.from({ length: 11 }, (_, i) => new THREE.TorusGeometry(0.026, 0.004, 5, 12).rotateY(Math.PI / 2).translate((i - 5) / 10.4, -0.012, 0))]));
  const gFringe = G('int-fringe', () => mg(Array.from({ length: 120 }, (_, i) => boxG(0.0032, 1, 0.004, (i + 0.5) / 120 - 0.5 + 0.0012 * Math.sin(i * 7.3), -1, 0.002 * Math.sin(i * 3.1)))));
  const hanging = (b, { x, y, z, ry = 0, w = 3.2, h = 2.0 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.add(tq(ART_TILES.shadeBlob, 'v'), { ...shade, y: h / 2 - 0.1, z: 0.012, sx: (w + 0.3) * 1.4, sy: (h + 0.3) * 1.4 });
      bb.add(quad(ART_TILES.savon), { ...base, y: h / 2, z: 0.03, sx: w, sy: h, mat: 'inArt' });
      bb.add(gHangRod, { ...base, y: h + 0.02, z: 0.045, sx: w, mat: 'inGold' });
      bb.add(gFringe, { ...base, y: 0, z: 0.03, sx: w, sy: 0.09, mat: 'inWhite', tint: C(0.86, 0.72, 0.42) });
    });

  const gCrest = G('int-crest', () => mg([cyl(0.5, 0.5, 0.07, 20, 1).rotateX(Math.PI / 2).scale(1, 0.62, 1), new THREE.SphereGeometry(0.1, 8, 6).translate(0, 0.34, 0)]));
  /** 西洋大镜子：金框、顶上一块拱形的冠饰 */
  const gBoss = G('int-boss', () => new THREE.SphereGeometry(0.045, 12, 8).scale(1, 1, 0.5));
  const mirror = (b, { x, y, z, ry = 0, w = 1.3, h = 2.4 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.add(tq(ART_TILES.shadeBlob, 'v'), { ...shade, y: h / 2 - 0.1, z: 0.012, sx: (w + 0.3) * 1.5, sy: (h + 0.3) * 1.5 });
      frame(bb, w, h, 0.1);
      bb.add(gCrest, { ...base, y: h + 0.1, z: 0.03, sx: Math.min(0.8, w * 0.6), sy: 0.6, mat: 'inGold' });
      bb.box(w, h, 0.03, { ...base, z: 0.03, mat: 'inMirror' });
      // 镜面四边磨出的斜边：一圈窄的亮线
      const bev = { ...base, z: 0.031, mat: 'inMirror', tint: C(1.7, 1.7, 1.66) };
      for (const sx of [-1, 1]) bb.box(0.022, h, 0.03, { ...bev, x: sx * (w / 2 - 0.011) });
      for (const yy of [0, h - 0.022]) bb.box(w, 0.022, 0.03, { ...bev, y: yy });
      // 镜框里口一道凸线，四角各一块方的角花
      for (const sx of [-1, 1]) bb.box(0.02, h + 0.04, 0.085, { ...base, x: sx * (w / 2 + 0.01), y: -0.02, z: 0.02, mat: 'inGold' });
      for (const yy of [-0.02, h]) bb.box(w + 0.04, 0.02, 0.085, { ...base, y: yy, z: 0.02, mat: 'inGold' });
      for (const sx of [-1, 1]) for (const yy of [-0.11, h - 0.02]) {
        bb.box(0.13, 0.13, 0.1, { ...base, x: sx * (w / 2 + 0.055), y: yy, z: 0.02, mat: 'inGold', plain: false });
        bb.add(gBoss, { ...base, x: sx * (w / 2 + 0.055), y: yy + 0.065, z: 0.07, mat: 'inGold' });
      }
    });

  const table = (b, { x, y, z, ry = 0, w = 1.8, d = 0.9, h = 0.8, marble = false, wood = null }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.box(w, 0.05, d, { ...base, y: h - 0.05, mat: marble ? 'inMarble' : 'inWood', plain: false });
      bb.box(w - 0.06, 0.03, d - 0.06, { ...base, y: h - 0.08, mat: 'inGold' });
      const wt = wood ? { tint: wood } : {};
      bb.box(w - 0.2, 0.05, d - 0.2, { ...base, y: h - 0.13, mat: 'inWood', ...wt }); // 束腰
      bb.box(w - 0.1, 0.1, d - 0.1, { ...base, y: h - 0.23, mat: 'inWood', plain: false, ...wt }); // 牙板
      bb.box(w - 0.09, 0.008, d - 0.09, { ...base, y: h - 0.235, mat: 'inGold' });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bb.add(gLeg, { ...base, x: sx * (w / 2 - 0.1), z: sz * (d / 2 - 0.1), sx: 0.05, sz: 0.05, sy: h - 0.13, mat: 'inWood', ...wt });
    });

  // 椅子：木头的部分一件，包面的部分一件
  // 椅子：十八世纪中叶法国式的扶手椅（档案只说有"西洋椅"一类的陈设，样式是我配的）—— 四条三弯腿、曲边的牙板、
  // 一圈起线的木框围着软包靠背、顶上一朵贝壳花、两只带软垫的扶手；木框描金，面子是锦
  const ni = (g) => (g.index ? g.toNonIndexed() : g);
  const cabriole = (dx, dz, back = false) => {
    const g = latheG([[0.02, 0], [0.03, 0.012], [0.019, 0.045], [0.016, 0.14], [0.021, 0.26], [0.034, 0.35], [0.04, 0.4], [0.036, 0.44], [0, 0.44]], 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) / 0.44;
      const o = 0.03 * Math.sin(2 * Math.PI * (t - 0.55)) + 0.008; // 膝头鼓出去、脚踝收进来、脚尖又翻出去
      p.setX(i, p.getX(i) + dx * o * 0.75);
      p.setZ(i, p.getZ(i) + (back ? -1 : 1) * o * 0.75);
    }
    g.computeVertexNormals();
    return g.translate(dx * 0.23, 0, dz);
  };
  const backShape = (w, h, inset) => {
    const sh = new THREE.Shape();
    const a = w / 2 - inset;
    const t = h - inset;
    const b0 = inset;
    sh.moveTo(-a * 0.86, b0);
    sh.quadraticCurveTo(0, b0 - 0.02 * (inset ? 0.4 : 1), a * 0.86, b0);
    sh.bezierCurveTo(a * 1.02, b0 + 0.02, a * 1.04, t * 0.5, a, t * 0.82);
    sh.bezierCurveTo(a * 0.96, t * 0.98, a * 0.5, t * 0.96, 0, t + 0.035 * (inset ? 0.5 : 1));
    sh.bezierCurveTo(-a * 0.5, t * 0.96, -a * 0.96, t * 0.98, -a, t * 0.82);
    sh.bezierCurveTo(-a * 1.04, t * 0.5, -a * 1.02, b0 + 0.02, -a * 0.86, b0);
    return sh;
  };
  const BACK_TILT = -0.13;
  const backAt = (g) => g.rotateX(BACK_TILT).translate(0, 0.5, -0.22);
  const gChairWood = G('int-chair-wood4', () => {
    const parts = [];
    for (const sx of [-1, 1]) {
      parts.push(cabriole(sx, 0.2));
      parts.push(cabriole(sx, -0.2, true));
      // 扶手：从靠背框上出来，往前平伸，再一道弯落到座框上
      const arm = new THREE.CatmullRomCurve3([new THREE.Vector3(sx * 0.235, 0.74, -0.25), new THREE.Vector3(sx * 0.275, 0.7, -0.1), new THREE.Vector3(sx * 0.285, 0.69, 0.04), new THREE.Vector3(sx * 0.275, 0.62, 0.1), new THREE.Vector3(sx * 0.255, 0.52, 0.1), new THREE.Vector3(sx * 0.245, 0.45, 0.14)]);
      parts.push(new THREE.TubeGeometry(arm, 20, 0.017, 8));
    }
    // 座框：四面牙板，前面和两侧的下沿是曲的
    parts.push(boxG(0.54, 0.05, 0.5, 0, 0.41, 0));
    parts.push(new THREE.TorusGeometry(0.42, 0.016, 6, 16, 0.62).rotateZ(Math.PI * 1.5 - 0.31).translate(0, 0.825, 0.245));
    for (const sx of [-1, 1]) parts.push(new THREE.TorusGeometry(0.42, 0.014, 6, 16, 0.56).rotateZ(Math.PI * 1.5 - 0.28).rotateY(Math.PI / 2).translate(sx * 0.265, 0.825, 0));
    // 靠背：一圈起线的框（外圈大、里头挖空留给软包）
    const ring = backShape(0.5, 0.49, 0);
    ring.holes.push(backShape(0.5, 0.49, 0.045));
    parts.push(backAt(new THREE.ExtrudeGeometry(ring, { depth: 0.018, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -0.009)));
    parts.push(backAt(new THREE.ExtrudeGeometry(backShape(0.5, 0.49, 0.03), { depth: 0.006, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.012))); // 背板
    // 背面：一圈起线、当中一块略鼓的板心，不是一块素板
    const rim = backShape(0.5, 0.49, 0.07);
    rim.holes.push(backShape(0.5, 0.49, 0.085));
    parts.push(backAt(new THREE.ExtrudeGeometry(rim, { depth: 0.005, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.017)));
    parts.push(backAt(new THREE.ExtrudeGeometry(backShape(0.5, 0.49, 0.11), { depth: 0.002, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -0.018)));
    return mg(parts.map(ni));
  });
  // 描金：靠背顶上一朵贝壳花（一把扇形的瓣）、两边各一片卷叶，前腿膝头各一朵小贝壳，前牙板正中一朵花
  const gChairGilt = G('int-chair-gilt4', () => {
    const parts = [];
    const shell = (r) => mg([...Array.from({ length: 7 }, (_, k) => new THREE.SphereGeometry(r * 0.3, 8, 6).scale(0.5, 1.5, 0.4).translate(0, r * 0.62, 0).rotateZ((k - 3) * 0.36)), new THREE.SphereGeometry(r * 0.26, 8, 6).scale(1, 0.8, 0.5)].map(ni));
    parts.push(backAt(shell(0.075).translate(0, 0.515, 0.012)));
    for (const sx of [-1, 1]) {
      for (const k of [0, 1]) parts.push(backAt(new THREE.SphereGeometry(0.02, 8, 6).scale(1.7 - k * 0.5, 0.5, 0.4).rotateZ(-sx * (0.25 + k * 0.2)).translate(sx * (0.07 + k * 0.05), 0.515 - k * 0.014, 0.012)));
      parts.push(shell(0.04).rotateX(Math.PI).rotateY(sx * 0.6).translate(sx * 0.245, 0.385, 0.232));
    }
    parts.push(shell(0.05).rotateX(Math.PI).translate(0, 0.4, 0.262));
    return mg(parts.map(ni));
  });
  const gChairPad = G('int-chair-pad3', () => {
    const pad = (w, hh, d) => {
      const g = new THREE.BoxGeometry(w, hh, d, 6, 2, 6);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const e = Math.max(Math.abs(p.getX(i)) / (w / 2), Math.abs(p.getZ(i)) / (d / 2));
        if (p.getY(i) > 0) p.setY(i, p.getY(i) * (1.5 - 1.1 * e ** 4));
      }
      g.computeVertexNormals();
      return g.translate(0, hh / 2, 0);
    };
    // 靠背的软包：照框里那块的形状挤出来，面上略鼓
    const bp = new THREE.ExtrudeGeometry(backShape(0.5, 0.49, 0.048), { depth: 0.012, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.014, bevelSegments: 3, curveSegments: 10 });
    const parts = [pad(0.5, 0.075, 0.46).translate(0, 0.435, 0.01), backAt(bp.translate(0, 0, -0.004))];
    for (const sx of [-1, 1]) parts.push(pad(0.05, 0.022, 0.17).translate(sx * 0.282, 0.7, -0.03)); // 扶手上的小垫
    const g = mg(parts.map(ni));
    // 锦面：按位置铺一层团花（贴图用图集里的锦）
    const uv = g.attributes.uv;
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) uv.setXY(i, Math.min(1, Math.max(0, (p.getX(i) + 0.32) / 0.64)), Math.min(1, Math.max(0, (p.getY(i) + p.getZ(i) - 0.1) / 0.9)));
    return toTile(g, ART_TILES.brocade);
  });
  const chair = (b, { x, y, z, ry = 0, tint = C(0.62, 0.2, 0.18), wood = null }) => {
    b.add(gChairWood, { ...base, x, y, z, ry, mat: 'inWood', ...(wood ? { tint: wood } : {}) });
    b.add(gChairGilt, { ...base, x, y, z, ry, mat: 'inGold' });
    b.add(gChairPad, { ...base, x, y, z, ry, mat: 'inArt', tint: C(Math.min(1, tint.r * 1.35), Math.min(1, tint.g * 1.5 + 0.06), Math.min(1, tint.b * 1.5 + 0.05)) });
  };
  const gFinial = G('int-finial', () => latheG([[0, 0], [0.05, 0], [0.05, 0.03], [0.025, 0.06], [0.045, 0.09], [0.06, 0.13], [0.05, 0.17], [0.03, 0.2], [0.015, 0.24], [0.01, 0.27], [0, 0.28]], 16));
  const gBurner = G('int-burner', () => latheG([[0, 0], [0.16, 0], [0.18, 0.04], [0.06, 0.1], [0.05, 0.62], [0.1, 0.7], [0.2, 0.76], [0.24, 0.9], [0.2, 1.02], [0.1, 1.06], [0.12, 1.12], [0.05, 1.22], [0.02, 1.3], [0, 1.3]].flatMap((p, i, a) => (i ? [[(a[i - 1][0] * 0.5 + p[0] * 0.5) * (Math.abs(a[i - 1][0] - p[0]) > 0.03 ? 1.06 : 1), (a[i - 1][1] + p[1]) / 2], p] : [p])), 28));
  // 方的带线脚的座子 / 顶子：车削的轮廓只转四段，再拧 45 度，就是一个四方的、上下有叠涩的台子
  const sq = (pts) => latheG(pts.map(([r, yy]) => [r * Math.SQRT2, yy]), 4).rotateY(Math.PI / 4);
  // 靠背、扶手的搭脑：一条两头翘、中间拱的曲木（单位宽）
  // 帽子的轮廓是一道连续的云头曲线：两头低、一层层卷上去，正中一朵如意头；正面再起几朵卷草和一颗宝珠（雕出来的花，不是素板）
  const gRail = G('int-throne-rail2', () => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.5, 0);
    sh.lineTo(0.5, 0);
    sh.lineTo(0.5, 0.035);
    sh.bezierCurveTo(0.44, 0.03, 0.46, 0.09, 0.38, 0.085);
    sh.bezierCurveTo(0.3, 0.08, 0.31, 0.135, 0.23, 0.13);
    sh.bezierCurveTo(0.15, 0.125, 0.16, 0.185, 0.09, 0.185);
    sh.bezierCurveTo(0.05, 0.185, 0.05, 0.24, 0, 0.24);
    sh.bezierCurveTo(-0.05, 0.24, -0.05, 0.185, -0.09, 0.185);
    sh.bezierCurveTo(-0.16, 0.185, -0.15, 0.125, -0.23, 0.13);
    sh.bezierCurveTo(-0.31, 0.135, -0.3, 0.08, -0.38, 0.085);
    sh.bezierCurveTo(-0.46, 0.09, -0.44, 0.03, -0.5, 0.035);
    sh.closePath();
    const body = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -0.025);
    const curl = (x, y, r, a) => new THREE.TorusGeometry(r, r * 0.3, 6, 14, Math.PI * 1.5).rotateZ(a).translate(x, y, 0.034).toNonIndexed();
    return mg([
      body,
      ...[-1, 1].flatMap((sx) => [curl(sx * 0.37, 0.045, 0.026, sx > 0 ? 0.3 : 1.3), curl(sx * 0.24, 0.07, 0.034, sx > 0 ? 2.2 : -0.6), curl(sx * 0.11, 0.105, 0.04, sx > 0 ? 0.3 : 1.3)]),
      new THREE.SphereGeometry(0.036, 12, 8).scale(1, 1, 0.5).translate(0, 0.17, 0.034).toNonIndexed(),
      new THREE.TorusGeometry(0.05, 0.008, 6, 18).translate(0, 0.17, 0.034).toNonIndexed(),
    ]);
  });
  // 金板上一排起地的卷草（单位宽）：宝座束腰、围子边上用
  const gScrollBand = G('int-scroll-band', () =>
    mg(Array.from({ length: 14 }, (_, i) => new THREE.TorusGeometry(0.024, 0.007, 5, 12, Math.PI * 1.5).rotateZ(i % 2 ? 0.4 : Math.PI + 0.4).translate((i - 6.5) / 14, i % 2 ? 0.012 : -0.012, 0))));
  // 须弥座：上下出涩、中间束腰的台子（单位：半宽 1，高 1；用的时候缩放）
  const gSumeru = G('int-sumeru', () => sq([[0, 0], [1, 0], [1, 0.14], [0.96, 0.2], [0.98, 0.26], [0.9, 0.34], [0.9, 0.62], [0.98, 0.7], [0.96, 0.78], [1, 0.84], [1, 1], [0, 1]]));
  const gBolster = G('int-bolster', () => toTile(mg([cyl(0.09, 0.09, 0.62, 12).rotateX(Math.PI / 2), new THREE.SphereGeometry(0.09, 10, 6).scale(1, 1, 0.4).translate(0, 0, 0.31), new THREE.SphereGeometry(0.09, 10, 6).scale(1, 1, 0.4).translate(0, 0, -0.31)]), ART_TILES.brocade));
  // 鼓起来的坐褥：一块四边收圆的垫子（单位见方、单位厚）
  const gPad = G('int-pad', () => {
    const g = new THREE.BoxGeometry(1, 1, 1, 8, 2, 8);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const e = Math.max(Math.abs(x), Math.abs(z)) * 2;
      const k = 1 - 0.55 * e ** 6;
      p.setY(i, (p.getY(i) + 0.5) * k * (1 + 0.25 * (1 - e * e)));
      p.setX(i, x * (1 - 0.04 * (1 - k)));
    }
    g.computeVertexNormals();
    return toTile(g, ART_TILES.brocade);
  });
  // 香筒（清宫宝座前成对的陈设）：莲花座上一根细长的筒，顶上一座重檐的小亭
  const gTong = G('int-xiangtong', () =>
    mg([
      // 座：仰覆莲的束腰座
      latheG([[0, 0], [0.15, 0], [0.16, 0.03], [0.11, 0.07], [0.13, 0.1], [0.09, 0.14], [0.07, 0.2], [0.1, 0.24], [0.11, 0.28], [0.07, 0.3], [0.066, 0.34], [0, 0.34]], 24),
      // 筒身是镂空的：一圈细的斜棂交成菱格，上下几道箍；里头另套一根暗的芯子，看过去是透的
      ...Array.from({ length: 16 }, (_, i) => [-1, 1].map((d) => {
        const pts = Array.from({ length: 9 }, (_, k) => new THREE.Vector3(Math.cos((i / 16) * Math.PI * 2 + d * (k / 8) * 1.6) * 0.06, 0.34 + (k / 8) * 0.71, Math.sin((i / 16) * Math.PI * 2 + d * (k / 8) * 1.6) * 0.06));
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.0045, 4);
      })).flat(),
      ...[0.34, 0.58, 0.82, 1.05].map((yy) => new THREE.TorusGeometry(0.061, 0.008, 6, 24).rotateX(Math.PI / 2).translate(0, yy, 0)),
      latheG([[0, 1.05], [0.07, 1.05], [0.075, 1.07], [0.055, 1.09], [0, 1.09]], 24),
      latheG([[0.16, 1.09], [0.1, 1.13], [0.06, 1.16], [0.06, 1.2], [0.12, 1.2], [0.07, 1.24], [0.03, 1.28], [0.035, 1.31], [0.012, 1.35], [0, 1.38]], 6),
    ]));
  const gTongCore = G('int-xiangtong-core', () => cyl(0.045, 0.045, 0.71, 12).translate(0, 0.34 + 0.355, 0));
  /** 宝座：两层的地平床上一张大椅（须弥座、三屏式靠背、曲木搭脑、坐褥靠背引枕），身后一架五扇的屏风，两旁各一只香炉 */
  const throne = (b, { x, y, z, ry = 0, cushion = YELLOW }) =>
    b.at({ x, y, z, ry }, (bb) => {
      // 地平：三级（晁俊秀信："带几级台阶的平台"）
      // 紫红漆：黑漆在背光的屋里只剩一条金线，看不出是台阶；踢面上描一道金卷草，上下各一道金边（漆色、花样是我定的）
      [[4.9, 3.5, 0.1], [4.3, 3.0, 0], [3.7, 2.6, -0.1]].forEach(([w, d, oz], i) => {
        const y0 = i * 0.14;
        bb.box(w, 0.14, d, { ...base, y: y0, z: oz, mat: 'inWood', plain: false, tint: C(2.5, 1.35, 1.2) });
        for (const yy of [0.004, 0.122]) bb.box(w + 0.016, 0.012, d + 0.016, { ...base, y: y0 + yy, z: oz, mat: 'inGold' });
        // 一段一米上下，接着排：拉得太长卷草就扁了
        const run = (len, put) => {
          const n = Math.round(len / 1.05);
          for (let k = 0; k < n; k++) put(((k + 0.5) / n - 0.5) * (len - 0.24), ((len - 0.24) / n) * 0.96);
        };
        run(w, (u, l) => bb.add(gScrollBand, { ...base, x: u, y: y0 + 0.07, z: oz + d / 2 + 0.008, sx: l, sy: 1.4, sz: 1, mat: 'inGold' }));
        for (const s of [-1, 1]) run(d, (u, l) => bb.add(gScrollBand, { ...base, x: s * (w / 2 + 0.008), y: y0 + 0.07, z: oz + u, ry: (s * Math.PI) / 2, sx: l, sy: 1.4, sz: 1, mat: 'inGold' }));
      });
      bb.add(gCarpet(0), { ...base, y: 0.425, z: -0.1, sx: 3.4, sz: 2.3, mat: 'inCarpet' });
      bb.add(gBlob, { ...shade, y: 0.43, z: -0.3, sx: 3.4, sz: 2.4 });
      const Y = 0.42;
      // 座：须弥座式，束腰描金
      bb.add(gSumeru, { ...base, y: Y, z: -0.35, sx: 0.97, sy: 0.5, sz: 0.55, mat: 'inWood' });
      bb.box(1.76, 0.1, 0.02, { ...base, y: Y + 0.2, z: 0.15, mat: 'inGold' });
      bb.add(gScrollBand, { ...base, y: Y + 0.25, z: 0.162, sx: 1.7, sy: 1.5, sz: 1, mat: 'inGold' });
      bb.add(gPad, { ...base, y: Y + 0.5, z: -0.3, sx: 1.6, sy: 0.13, sz: 0.86, mat: 'inArt', tint: cushion });
      // 靠背：三屏，中间高，各压一条曲木搭脑；屏心包锦
      const back = (px, w, hgt) => {
        bb.box(w, hgt, 0.07, { ...base, x: px, y: Y + 0.5, z: -0.84, mat: 'inWood', plain: false });
        bb.box(w - 0.1, hgt - 0.12, 0.012, { ...base, x: px, y: Y + 0.55, z: -0.803, mat: 'inGold' });
        bb.add(quad(ART_TILES.brocade), { ...base, x: px, y: Y + 0.55 + (hgt - 0.12) / 2, z: -0.794, sx: w - 0.16, sy: hgt - 0.2, mat: 'inArt', tint: cushion });
        bb.add(gRail, { ...base, x: px, y: Y + 0.5 + hgt, z: -0.84, sx: w, mat: 'inGold' });
      };
      back(0, 0.78, 0.98);
      for (const s of [-1, 1]) back(s * 0.66, 0.5, 0.72);
      for (const s of [-1, 1]) {
        // 扶手：一块矮屏加搭脑，里头靠一只引枕
        // 围子的两侧：后半截高、前半截矮，一级级落下来；上沿各压一道描金的边
        bb.box(0.06, 0.46, 0.46, { ...base, x: s * 0.92, y: Y + 0.5, z: -0.6, mat: 'inWood', plain: false });
        bb.box(0.06, 0.28, 0.46, { ...base, x: s * 0.92, y: Y + 0.5, z: -0.14, mat: 'inWood', plain: false });
        bb.box(0.07, 0.02, 0.47, { ...base, x: s * 0.92, y: Y + 0.96, z: -0.6, mat: 'inGold' });
        bb.box(0.07, 0.02, 0.47, { ...base, x: s * 0.92, y: Y + 0.78, z: -0.14, mat: 'inGold' });
        bb.add(gScrollBand, { ...base, x: s * 0.955, y: Y + 0.72, z: -0.6, ry: (s * Math.PI) / 2, sx: 0.4, sy: 1.6, sz: 1, mat: 'inGold' });
        bb.add(gScrollBand, { ...base, x: s * 0.955, y: Y + 0.63, z: -0.14, ry: (s * Math.PI) / 2, sx: 0.4, sy: 1.4, sz: 1, mat: 'inGold' });
        bb.add(gBolster, { ...base, x: s * 0.76, y: Y + 0.72, z: -0.3, mat: 'inArt', tint: cushion });
        bb.add(gTong, { ...base, x: s * 1.55, y: Y, z: 0.62, sx: 0.62, sz: 0.62, sy: 0.9, mat: 'inGold' });
        bb.add(gTongCore, { ...base, x: s * 1.55, y: Y, z: 0.62, sx: 0.62, sz: 0.62, sy: 0.9, mat: 'inWood', tint: C(0.12, 0.1, 0.09) });
      }
      // 脚踏
      bb.add(gSumeru, { ...base, y: Y, z: 0.48, sx: 0.4, sy: 0.2, sz: 0.2, mat: 'inWood' });
      bb.add(gPad, { ...base, y: Y + 0.2, z: 0.48, sx: 0.68, sy: 0.05, sz: 0.3, mat: 'inArt', tint: cushion });
      // 屏风：五扇，每扇底下一块裙板、上头一道描金的帽子，正中加一块云头。五扇合起来是一幅山水；各座宝座轮着用两个画稿
      const scr = screenN++ % 2 ? ART_TILES.screenB : ART_TILES.screen;
      for (let i = -2; i <= 2; i++) {
        const a = Math.abs(i);
        const pw = 0.84;
        const ph = 2.9 - a * 0.22;
        bb.at({ x: i * 0.83 - Math.sign(i) * a * 0.03, y: Y, z: -1.3 + a * a * 0.085, ry: -i * 0.2 }, (p) => {
          p.box(pw, ph, 0.06, { ...base, mat: 'inWood', plain: false });
          p.box(pw - 0.16, 0.2, 0.07, { ...base, y: 0.08, mat: 'inGold' });
          p.box(pw - 0.22, 0.14, 0.075, { ...base, y: 0.11, mat: 'inWood' });
          p.add(slice(scr, i + 2, 5), { ...base, y: 0.4 + (ph - 0.56) / 2, z: 0.034, sx: pw - 0.12, sy: ph - 0.56, mat: 'inArt' });
          for (const s of [-1, 1]) p.box(0.015, ph - 0.56, 0.04, { ...base, x: s * (pw / 2 - 0.06), y: 0.4, z: 0.02, mat: 'inGold' });
          p.box(pw - 0.12, 0.015, 0.04, { ...base, y: 0.385, z: 0.02, mat: 'inGold' });
          p.add(gRail, { ...base, y: ph - 0.02, sx: pw, sy: i === 0 ? 1.5 : 0.8, mat: 'inGold' });
        });
      }
    });
  /** 地毯。tint 只用来挑花色：偏蓝的铺蓝地毯，偏绿的铺绿地毯，其余铺红的 */
  const carpet = (b, { x, y, z, w = 4, d = 6, tint }) => {
    const k = !tint ? 0 : tint.b > tint.r && tint.b >= tint.g ? 1 : tint.g > tint.r ? 2 : 0;
    b.add(gCarpet(k), { ...base, x, y: y + 0.045, z, sx: w, sz: d, mat: 'inCarpet' });
  };

  /** 落地的西洋钟：底座、钟身（一条看得见钟摆的窗）、钟头、拱顶和尖饰 */
  // 钟面：白珐琅盘、一圈细的镀金边、十二道刻度（整点的四道粗些）、两根针
  const gFace = G('int-clock-face3', () => toTile(new THREE.CircleGeometry(0.2, 40).translate(0, 0, 0.052), ART_TILES.dial));
  const gGilt = G('int-clock-gilt2', () => mg([new THREE.TorusGeometry(0.205, 0.013, 8, 40), new THREE.TorusGeometry(0.228, 0.007, 6, 40).translate(0, 0, -0.01)]).translate(0, 0, 0.012));
  const gMarks = G('int-clock-marks', () =>
    mg([
      ...Array.from({ length: 12 }, (_, k) => boxG(k % 3 ? 0.008 : 0.016, k % 3 ? 0.03 : 0.045, 0.003, 0, 0.14, 0).rotateZ((-k * Math.PI) / 6)),
      ...Array.from({ length: 60 }, (_, k) => boxG(0.003, 0.008, 0.003, 0, 0.18, 0).rotateZ((-k * Math.PI) / 30)),
      boxG(0.012, 0.1, 0.004, 0, -0.012, 0.002).rotateZ(-1.05),
      boxG(0.008, 0.15, 0.004, 0, -0.016, 0.004).rotateZ(1.25),
      new THREE.CylinderGeometry(0.014, 0.014, 0.008, 10).rotateX(Math.PI / 2),
    ]).translate(0, 0, 0.056));
  // 一圈细金线（嵌板、玻璃门的边）
  const goldLine = (bb, w, h, y, z, t = 0.012) => {
    for (const sx of [-1, 1]) bb.box(t, h, 0.008, { ...base, x: sx * (w / 2), y, z, mat: 'inGold' });
    for (const yy of [y, y + h - t]) bb.box(w + t, t, 0.008, { ...base, y: yy, z, mat: 'inGold' });
  };
  const gBob = G('int-clock-bob', () => mg([cyl(0.055, 0.055, 0.012, 24).rotateX(Math.PI / 2), new THREE.TorusGeometry(0.055, 0.006, 6, 24)]));
  const gClockCol = G('int-clock-col', () => cyl(0.022, 0.026, 0.48, 12).translate(0, 0.3, 0));
  const gClockCap = G('int-clock-cap', () => mg([latheG([[0, 0], [0.036, 0], [0.036, 0.02], [0.028, 0.04], [0.026, 0.06], [0, 0.06]], 12), latheG([[0, 0.54], [0.024, 0.54], [0.034, 0.57], [0.036, 0.6], [0, 0.6]], 12)]));
  const clock = (b, { x, y, z, ry = 0 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      // 底座：一圈踢脚、一块镶金线的嵌板
      bb.box(0.68, 0.08, 0.46, { ...base, mat: 'inWood', plain: false });
      bb.box(0.62, 0.42, 0.4, { ...base, y: 0.08, mat: 'inWood', plain: false });
      goldLine(bb, 0.4, 0.26, 0.16, 0.2);
      bb.box(0.66, 0.02, 0.44, { ...base, y: 0.5, mat: 'inWood' });
      bb.box(0.68, 0.02, 0.46, { ...base, y: 0.52, mat: 'inGold' });
      // 钟身：正面一扇玻璃门，四边镶金线；里头看得见摆杆和圆的摆锤；腰上一道镀金的花饰
      bb.box(0.44, 1.2, 0.3, { ...base, y: 0.54, mat: 'inWood', plain: false });
      bb.box(0.24, 0.94, 0.02, { ...base, y: 0.66, z: 0.15, mat: 'inWood', tint: C(0.1, 0.08, 0.07) });
      bb.box(0.012, 0.66, 0.012, { ...base, y: 0.86, z: 0.158, mat: 'inGold' });
      bb.add(gBob, { ...base, y: 0.84, z: 0.16, mat: 'inGold' });
      goldLine(bb, 0.24, 0.94, 0.66, 0.162);
      bb.add(gScrollBand, { ...base, y: 1.66, z: 0.156, sx: 0.36, sy: 1.2, sz: 1, mat: 'inGold' });
      bb.box(0.5, 0.025, 0.36, { ...base, y: 1.715, mat: 'inWood' });
      bb.box(0.66, 0.04, 0.44, { ...base, y: 1.74, mat: 'inGold' });
      // 钟头：四角各一根带金柱头柱础的小圆柱，上头一道出檐的线脚
      bb.box(0.56, 0.6, 0.38, { ...base, y: 1.78, mat: 'inWood', plain: false });
      for (const sx of [-1, 1]) {
        bb.add(gClockCol, { ...base, x: sx * 0.3, y: 1.78, z: 0.2, mat: 'inWood' });
        bb.add(gClockCap, { ...base, x: sx * 0.3, y: 1.78, z: 0.2, mat: 'inGold' });
      }
      bb.box(0.7, 0.03, 0.48, { ...base, y: 2.35, mat: 'inGold' });
      bb.box(0.66, 0.03, 0.44, { ...base, y: 2.32, mat: 'inWood' });
      bb.add(gCrest, { ...base, y: 2.38, sx: 0.6, sz: 5, mat: 'inWood' });
      for (const s of [-1, 0, 1]) bb.add(gFinial, { ...base, x: s * 0.26, y: s ? 2.38 : 2.7, mat: 'inGold' });
      bb.add(gFace, { ...base, y: 2.08, z: 0.2, mat: 'inArt' });
      bb.add(gGilt, { ...base, y: 2.08, z: 0.24, mat: 'inGold' });
    });

  /** 管风琴（示意）：一座木柜，正面三组高低不等的铜管，下面是琴键和琴凳 */
  const gPipes = G('int-organ-pipes', () =>
    mg(Array.from({ length: 21 }, (_, i) => {
      const k = i % 7;
      const hgt = 0.9 + (i >= 7 && i < 14 ? 1.2 : 0.7) * (1 - Math.abs(k - 3) / 3.6);
      return mg([cyl(0.05, 0.05, hgt, 8).translate(0, hgt / 2, 0), new THREE.ConeGeometry(0.05, 0.1, 8).translate(0, hgt + 0.05, 0)]).translate((i - 10) * 0.125, 0, 0);
    })));
  const organ = (b, { x, y, z, ry = 0 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.box(3.0, 1.2, 0.9, { ...base, mat: 'inWood', plain: false });
      bb.box(3.0, 2.5, 0.5, { ...base, y: 1.2, z: -0.2, mat: 'inWood', plain: false });
      for (const s of [-1, 1]) bb.box(0.12, 2.5, 0.56, { ...base, x: s * 0.92, y: 1.2, z: -0.19, mat: 'inGold' });
      bb.box(3.2, 0.16, 0.66, { ...base, y: 3.7, z: -0.2, mat: 'inGold', plain: false });
      bb.add(gCrest, { ...base, y: 3.86, z: -0.2, sx: 1.6, mat: 'inGold' });
      for (const s of [-1, 1]) bb.add(gFinial, { ...base, x: s * 1.45, y: 3.86, z: -0.2, s: 1.4, mat: 'inGold' });
      bb.add(gPipes, { ...base, y: 1.3, z: 0.09, mat: 'inGold' });
      bb.box(1.5, 0.05, 0.3, { ...base, y: 0.96, z: 0.55, mat: 'inWhite', tint: IVORY });
      for (let i = 0; i < 10; i++) bb.box(0.05, 0.02, 0.18, { ...base, x: -0.63 + i * 0.14, y: 1.01, z: 0.5, mat: 'inWood', tint: C(0.2, 0.2, 0.2) });
      bb.box(1.6, 0.1, 0.36, { ...base, y: 0.86, z: 0.56, mat: 'inWood' });
      bb.at({ z: 1.05 }, (s) => {
        s.box(0.9, 0.06, 0.4, { ...base, y: 0.44, mat: 'inFabric', tint: CRIMSON, plain: false });
        legs(s, 0.38, 0.14, 0.44, 0.04);
      });
    });

  /** 石碑：碑座、碑身、圆首，碑心一块磨光的面（碑文没有刻） */
  const gSteleHead = G('int-stele-head', () => cyl(0.5, 0.5, 0.22, 20, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2));
  const stele = (b, { x, y, z, ry = 0 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.box(1.4, 0.4, 0.7, { ...base, mat: 'inMarble', tint: C(0.8, 0.8, 0.78), plain: false });
      bb.box(1.0, 1.9, 0.22, { ...base, y: 0.4, mat: 'inMarble', plain: false });
      bb.add(gSteleHead, { ...base, y: 2.3, mat: 'inMarble' });
      bb.box(0.78, 1.5, 0.23, { ...base, y: 0.6, mat: 'inMarble', tint: C(0.72, 0.72, 0.7) });
    });

  /** 青花大瓶，立在一只木几上 */
  const gVase = G('int-vase2', () => toTile(latheG(smooth([[0.16, 0], [0.165, 0.02], [0.135, 0.07], [0.15, 0.14], [0.255, 0.42], [0.275, 0.62], [0.2, 0.84], [0.098, 0.98], [0.105, 1.08], [0.15, 1.165], [0.125, 1.18]], 56), 48), ART_TILES.vase));
  // 西洋瓷花尊：瓮形，色地开光，口、颈、足各一道镀金的铜箍，两只小耳
  const gUrn = G('int-urn2', () => toTile(latheG(smooth([[0.1, 0.14], [0.2, 0.3], [0.268, 0.5], [0.28, 0.67], [0.235, 0.85], [0.15, 0.955], [0.118, 1.0]], 48), 48), ART_TILES.euroVase));
  const gUrnGilt = G('int-urn-gilt2', () =>
    mg([
      // 足：方座上一段束腰的圆足，带两道线脚
      boxG(0.3, 0.03, 0.3, 0, 0),
      latheG([[0, 0.03], [0.14, 0.03], [0.15, 0.045], [0.135, 0.06], [0.09, 0.075], [0.055, 0.1], [0.06, 0.118], [0.085, 0.125], [0.1, 0.14], [0, 0.14]], 40),
      // 口：外撇的口沿，颈上一道凸箍
      latheG([[0.112, 0.985], [0.128, 0.99], [0.13, 1.005], [0.115, 1.015], [0.118, 1.05], [0.15, 1.09], [0.165, 1.1], [0.165, 1.112], [0.14, 1.118], [0.12, 1.1], [0.1, 1.06], [0.1, 1.0]], 40),
      // 双耳：一大一小两个卷，像一条卷草叶从肩上翻下来
      ...[-1, 1].flatMap((sx) => [
        new THREE.TorusGeometry(0.075, 0.013, 8, 22, Math.PI * 1.15).rotateZ(-Math.PI * 0.62).scale(sx, 1, 1).translate(sx * 0.235, 0.84, 0),
        new THREE.TorusGeometry(0.028, 0.012, 8, 16, Math.PI * 1.5).rotateZ(Math.PI * 0.2).scale(sx, 1, 1).translate(sx * 0.3, 0.925, 0),
        new THREE.TorusGeometry(0.022, 0.01, 8, 14, Math.PI * 1.5).rotateZ(-Math.PI * 0.9).scale(sx, 1, 1).translate(sx * 0.285, 0.775, 0),
        new THREE.SphereGeometry(0.02, 10, 8).scale(1, 1.3, 0.8).translate(sx * 0.262, 0.905, 0),
      ]),
    ]));
  const vase = (b, { x, y, z, euro = false }) => {
    b.box(0.46, 0.05, 0.46, { ...base, x, y: y + 0.5, z, mat: euro ? 'inMarble' : 'inWood', plain: false });
    b.at({ x, y, z }, (bb) => legs(bb, 0.17, 0.17, 0.5, 0.035));
    if (euro) {
      b.add(gUrn, { ...base, x, y: y + 0.55, z, mat: 'inArt' });
      b.add(gUrnGilt, { ...base, x, y: y + 0.55, z, mat: 'inGold' });
    } else b.add(gVase, { ...base, x, y: y + 0.55, z, mat: 'inArt' });
  };

  /** 高烛台：一根车削的柱子上三枝烛 */
  const gTorch = G('int-torchere', () => mg([latheG([[0, 0], [0.2, 0], [0.215, 0.02], [0.21, 0.05], [0.13, 0.09], [0.07, 0.14], [0.05, 0.2], [0.045, 0.4], [0.055, 0.5], [0.085, 0.56], [0.09, 0.62], [0.06, 0.69], [0.04, 0.74], [0.032, 0.9], [0.03, 1.2], [0.036, 1.3], [0.06, 1.37], [0.11, 1.43], [0.155, 1.47], [0.16, 1.5], [0.15, 1.52], [0, 1.52]], 28), ...[[0.26, 0.052], [0.33, 0.05], [0.8, 0.04], [0.86, 0.036], [1.04, 0.035], [1.1, 0.034], [1.24, 0.036]].map(([yy, rr]) => new THREE.TorusGeometry(rr, 0.009, 6, 20).rotateX(Math.PI / 2).translate(0, yy, 0)), ...[-1, 0, 1].map((k) => mg([cyl(0.026, 0.02, 0.03, 10).translate(k * 0.1, 1.535, 0)]))]));
  const gTorchCandle = G('int-torchere-candle', () => mg([-1, 0, 1].map((k) => cyl(0.011, 0.012, 0.24, 8).translate(k * 0.1, 1.67, 0))));
  const gTorchFlame = G('int-torchere-flame', () => glowUv(mg([-1, 0, 1].map((k) => gTear(0.011).translate(k * 0.1, 1.793, 0)))));
  const torchere = (b, { x, y, z, ry = 0 }) => {
    b.add(gTorch, { ...base, x, y, z, ry, mat: 'inGold' });
    b.add(gTorchCandle, { ...base, x, y, z, ry, mat: 'inWhite', tint: C(1.55, 1.48, 1.3) });
    b.add(gTorchFlame, { ...base, x, y, z, ry, mat: 'inFlame' });
  };

  /** 壁龛（方外观用）：金框里一面花砖的尖券 */
  const niche = (b, { x, y, z, ry = 0, w = 1.5, h = 2.9 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.add(tq(ART_TILES.shadeBlob, 'v'), { ...shade, y: h / 2 - 0.1, z: 0.012, sx: (w + 0.3) * 1.5, sy: (h + 0.3) * 1.5 });
      frame(bb, w, h, 0.1);
      bb.add(quad(ART_TILES.niche), { ...base, y: h / 2, z: 0.05, sx: w, sy: h, mat: 'inArt' });
    });

  // 座钟（法式）：束腰的方座、钟身四角四根小柱、正面嵌钟盘、穹顶上一只宝瓶
  const gMantel = G('int-mantel-clock', () =>
    mg([
      sq([[0, 0], [0.2, 0], [0.2, 0.025], [0.17, 0.045], [0.185, 0.065], [0.16, 0.085], [0.16, 0.1], [0, 0.1]]).scale(1, 1, 0.68),
      boxG(0.26, 0.3, 0.17, 0, 0.1),
      sq([[0, 0.4], [0.15, 0.4], [0.165, 0.42], [0.15, 0.44], [0, 0.44]]).scale(1, 1, 0.68),
      new THREE.SphereGeometry(0.115, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 0.7).translate(0, 0.44, 0),
      latheG([[0, 0.52], [0.02, 0.52], [0.012, 0.545], [0.035, 0.58], [0.03, 0.62], [0.012, 0.64], [0.016, 0.66], [0, 0.69]], 8),
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => mg([cyl(0.014, 0.016, 0.27, 6).translate(0, 0.25, 0), new THREE.SphereGeometry(0.02, 6, 4).translate(0, 0.39, 0), cyl(0.022, 0.022, 0.02, 6).translate(0, 0.11, 0)]).translate(sx * 0.145, 0, sz * 0.095))),
      new THREE.TorusGeometry(0.085, 0.012, 5, 20).translate(0, 0.27, 0.09),
    ]));
  const gDial = G('int-dial2', () => toTile(new THREE.CircleGeometry(0.08, 28), ART_TILES.dial));
  // 浑仪：几道交错的铜环套着一颗小球，立在车削的柱上 —— 一看就是件"仪器"
  const gArmil = G('int-armillary', () =>
    mg([
      latheG([[0, 0], [0.13, 0], [0.14, 0.025], [0.05, 0.06], [0.025, 0.1], [0.04, 0.16], [0.02, 0.2], [0.02, 0.27], [0, 0.27]], 10),
      ...[[0, 0], [Math.PI / 2, 0], [Math.PI / 2 - 0.41, 0], [0, Math.PI / 2]].map(([rx, ry]) => new THREE.TorusGeometry(0.19, 0.009, 5, 28).rotateX(rx).rotateY(ry).translate(0, 0.47, 0)),
      new THREE.TorusGeometry(0.2, 0.014, 5, 28).rotateX(Math.PI / 2).translate(0, 0.47, 0),
      new THREE.SphereGeometry(0.05, 10, 8).translate(0, 0.47, 0),
      cyl(0.006, 0.006, 0.44, 5).rotateZ(0.41).translate(0, 0.47, 0),
    ]));
  // 天球仪：球、子午圈、地平圈，三条弯腿的架子
  const gGlobe = [ART_TILES.star, ART_TILES.earth].map((t) => G(`int-globe-${t}`, () => toTile(new THREE.SphereGeometry(0.19, 40, 24).rotateZ(0.41).translate(0, 0.37, 0), t)));
  let globeN = 0;
  const gGlobeStand = G('int-globe-stand', () =>
    mg([
      new THREE.TorusGeometry(0.215, 0.011, 8, 48).translate(0, 0.37, 0),
      new THREE.TorusGeometry(0.235, 0.008, 6, 48).rotateX(Math.PI / 2).scale(1, 2.4, 1).translate(0, 0.37, 0), // 地平圈：一圈扁的宽环
      ...Array.from({ length: 36 }, (_, i) => boxG(0.003, 0.004, 0.022, 0, 0.388, 0.236).rotateY((i * Math.PI) / 18)), // 环面上的刻度
      latheG([[0, 0], [0.15, 0], [0.16, 0.012], [0.155, 0.026], [0.12, 0.034], [0.06, 0.055], [0.03, 0.1], [0.028, 0.12], [0.05, 0.14], [0.05, 0.15], [0, 0.17]], 32),
      ...[0, 1, 2].map((k) => new THREE.TorusGeometry(0.2, 0.012, 8, 18, Math.PI / 2).rotateZ(-Math.PI / 2).translate(0, 0.37, 0).rotateY((k * Math.PI * 2) / 3)),
    ]));
  // 提梁钟（灯笼钟）：方座、方身、四角尖饰、上头一口钟碗和提梁
  const gLantern = G('int-lantern-clock', () =>
    mg([
      sq([[0, 0], [0.15, 0], [0.15, 0.02], [0.125, 0.04], [0.135, 0.055], [0.115, 0.07], [0, 0.07]]),
      boxG(0.2, 0.3, 0.2, 0, 0.07),
      sq([[0, 0.37], [0.125, 0.37], [0.135, 0.385], [0.115, 0.4], [0, 0.4]]),
      new THREE.SphereGeometry(0.1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.42, 0),
      latheG([[0, 0.52], [0.012, 0.52], [0.02, 0.55], [0.008, 0.58], [0, 0.6]], 6),
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => latheG([[0, 0.4], [0.014, 0.4], [0.02, 0.43], [0.008, 0.47], [0, 0.5]], 6).translate(sx * 0.1, 0, sz * 0.1))),
      new THREE.TorusGeometry(0.075, 0.008, 4, 18).translate(0, 0.22, 0.101),
    ]));
  /**
   * 一件西洋珍玩，摆在一张小几上（【文献】晁俊秀 1786 年信：远瀛观厅里摆满了机械玩意，"中间只剩一条小路"）。
   * 是什么东西信里没有细说，这里轮着摆四样：座钟、浑仪、天球仪、提梁钟 —— 样子是我配的。小几两种：云石面的、黑漆描金的
   */
  const gGueridon = G('int-gueridon', () => latheG([[0, 0], [0.21, 0], [0.22, 0.025], [0.1, 0.05], [0.045, 0.09], [0.032, 0.2], [0.06, 0.3], [0.066, 0.36], [0.032, 0.46], [0.028, 0.6], [0.05, 0.69], [0.13, 0.74], [0.15, 0.76], [0, 0.76]], 20));
  const gRoundTop = G('int-round-top', () => cyl(0.31, 0.31, 0.035, 32).translate(0, 0.0175, 0));
  const curio = (b, { x, y, z, ry = 0, kind = 0, h: h0 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      const k = ((kind % 4) + 4) % 4;
      const h = h0 ?? [0.8, 0.7, 0.88, 0.96][k]; // 几子高矮不一
      const stone = k % 2 === 0;
      const make = Math.floor((((kind % 12) + 12) % 12) / 4); // 三种几子轮着用：长方几、独梃圆几、高方几
      if (make === 1) {
        bb.add(gGueridon, { ...base, sy: (h - 0.035) / 0.76, mat: 'inWood' });
        bb.add(gRoundTop, { ...base, y: h - 0.035, mat: stone ? 'inMarble' : 'inWood', plain: false });
        bb.add(gRoundTop, { ...base, y: h - 0.05, s: 0.94, sy: 0.5, mat: 'inGold' });
      } else if (make === 2) {
        bb.box(0.5, 0.035, 0.5, { ...base, y: h - 0.035, mat: stone ? 'inMarble' : 'inWood', plain: false });
        bb.box(0.45, 0.02, 0.45, { ...base, y: h - 0.055, mat: 'inGold' });
        bb.box(0.38, 0.04, 0.38, { ...base, y: h - 0.095, mat: 'inWood' }); // 束腰
        bb.box(0.44, 0.07, 0.44, { ...base, y: h - 0.165, mat: 'inWood', plain: false }); // 牙板
        bb.box(0.445, 0.008, 0.445, { ...base, y: h - 0.17, mat: 'inGold' });
        bb.box(0.36, 0.02, 0.36, { ...base, y: 0.12, mat: 'inWood', plain: false });
        bb.box(0.42, 0.03, 0.42, { ...base, y: 0, mat: 'inWood', plain: false }); // 托泥
        legs(bb, 0.185, 0.185, h - 0.09, 0.04);
      } else {
        bb.box(0.68, 0.035, 0.48, { ...base, y: h - 0.035, mat: stone ? 'inMarble' : 'inWood', plain: false });
        bb.box(0.62, 0.02, 0.42, { ...base, y: h - 0.055, mat: 'inGold' });
        bb.box(0.58, 0.09, 0.38, { ...base, y: h - 0.145, mat: 'inWood' });
        bb.box(0.4, 0.02, 0.26, { ...base, y: 0.2, mat: 'inWood', plain: false }); // 腿间一块搁板
        legs(bb, 0.25, 0.15, h - 0.05, 0.036);
      }
      if (k === 0) {
        bb.add(gMantel, { ...base, y: h, mat: 'inGold' });
        bb.add(gDial, { ...base, y: h + 0.27, z: 0.089, mat: 'inArt' });
      } else if (k === 1) {
        bb.add(gArmil, { ...base, y: h, mat: 'inGold' });
      } else if (k === 2) {
        bb.add(gGlobeStand, { ...base, y: h, mat: 'inGold' });
        bb.add(gGlobe[globeN++ % 2], { ...base, y: h, mat: 'inArt' }); // 天球仪、地球仪轮着摆
      } else {
        bb.add(gLantern, { ...base, y: h, mat: 'inGold' });
        bb.add(gDial, { ...base, y: h + 0.22, z: 0.1, s: 0.86, mat: 'inArt' });
      }
    });
  /** "西洋琴"（【文献】乾隆二十五年陈设清单里谐奇趣水法殿有"西洋琴"，是哪一种琴没有说）：这里做成一架羽管键琴 —— 一头宽一头窄的琴身架在车削的腿上，是我的推测 */
  // 琴身是翼形：低音一侧（坐在键盘前的左手边）是直边，高音一侧过了琴头就向里弯，琴尾只剩键盘端三分之一宽。
  // 琴身、音板、琴架、琴盖都用同一条轮廓（d 是往里收多少，y0 是从键盘端往后让出多少）
  const harpWing = (d = 0, y0 = 0) => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.45 + d, y0 + d);
    sh.lineTo(0.45 - d, y0 + d);
    sh.lineTo(0.45 - d, 0.7 - d * 0.3);
    sh.quadraticCurveTo(0.05 - d * 0.8, 1.05 - d * 0.6, -0.15 - d * 0.6, 2.0 - d); // 弯边是一条往里凹的连续弧线
    sh.lineTo(-0.45 + d, 2.0 - d);
    sh.closePath();
    return sh;
  };
  const harpExt = (sh, depth, y) => new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 18 }).rotateX(-Math.PI / 2).translate(0, y, 0);
  const harpRing = (d0, d1, y0 = 0) => {
    const sh = harpWing(d0, y0);
    sh.holes.push(harpWing(d1, y0));
    return sh;
  };
  // 弯边在 x 处离键盘端多远
  const harpBent = (x) => {
    if (x <= -0.15) return 2.0;
    const t = (0.8 - Math.sqrt(Math.max(0, 0.64 - 0.8 * (0.45 - x)))) / 0.4;
    return 0.7 + 0.7 * t + 0.6 * t * t;
  };
  const gHarpCase = G('int-harp-caseb', () => mg([harpExt(harpWing(0, 0.08), 0.145, 0.84), harpExt(harpRing(0, 0.022, 0.08), 0.075, 0.985)].map(ni)));
  const gHarpBoard = G('int-harp-boardb', () => harpExt(harpWing(0.022, 0.26), 0.008, 0.985));
  const gHarpStand = G('int-harp-standb', () => harpExt(harpWing(0, 0.03), 0.05, 0.79));
  const gHarpStandGilt = G('int-harp-stand-giltb', () => harpExt(harpRing(-0.006, 0.004, 0.03), 0.012, 0.812));
  const lidAt = (g) => g.translate(0.45, 0, 1.05).rotateZ(0.62); // 琴盖：合页在直边上，掀起来
  const gHarpLid = G('int-harp-lid2b', () => lidAt(harpExt(harpWing(-0.004, 0.02), 0.012, 0)));
  const gHarpLidIn = G('int-harp-lid-in2b', () => lidAt(harpExt(harpWing(0.03, 0.02), 0.004, -0.004)));
  const gHarpLidOut = G('int-harp-lid-out3b', () => lidAt(mg([harpExt(harpRing(0.06, 0.072, 0.02), 0.003, 0.012), harpExt(harpRing(0.13, 0.136, 0.02), 0.003, 0.012)].map(ni))));
  // 琴腿：车旋腿，上下各一段方，中间一只花瓶形的旋木，节上描金
  const gHarpLeg = G('int-harp-leg', () => mg([boxG(0.07, 0.12, 0.07, 0, 0.67, 0), boxG(0.07, 0.1, 0.07, 0, 0.11, 0), latheG([[0, 0.21], [0.028, 0.21], [0.04, 0.26], [0.045, 0.34], [0.03, 0.44], [0.022, 0.56], [0.03, 0.64], [0.03, 0.67], [0, 0.67]], 14), latheG([[0, 0], [0.03, 0], [0.038, 0.04], [0.028, 0.09], [0.03, 0.11], [0, 0.11]], 14)]));
  const gHarpLegGilt = G('int-harp-leg-gilt', () => mg([0.215, 0.45, 0.655].map((yy) => new THREE.TorusGeometry(yy === 0.45 ? 0.03 : 0.034, 0.007, 6, 16).rotateX(Math.PI / 2).translate(0, yy, 0))));
  const gHarpRose = G('int-harp-rose', () => new THREE.TorusGeometry(0.06, 0.008, 6, 28).rotateX(Math.PI / 2));
  const gHarpHole = G('int-harp-hole', () => cyl(0.06, 0.06, 0.002, 28));
  const harpsichord = (b, { x, y, z, ry = 0 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      // 琴身：薄而窄长，外头是彩漆（这里用暗绿）描金线；不是后来钢琴那样的黑厚身子
      bb.add(gHarpCase, { ...base, mat: 'inWhite', tint: C(0.34, 0.44, 0.36) });
      // 音板沉在琴身里头，四周的琴帮高出一截；上面是一排琴弦（低音在直边一侧最长）、斜的一道琴码、靠键盘一道压条
      bb.add(gHarpBoard, { ...base, mat: 'inWhite', tint: C(1.05, 0.84, 0.56) });
      for (let i = 0; i < 22; i++) {
        const sxx = -0.37 + i * 0.035;
        const len = harpBent(sxx) - 0.32 - 0.1;
        bb.box(0.0016, 0.0016, len, { ...base, x: sxx, y: 1.0, z: -0.32 - len / 2, mat: 'inWhite', tint: C(1.5, 1.38, 1.0) });
      }
      bb.box(0.82, 0.03, 0.05, { ...base, y: 0.995, z: -0.27, mat: 'inWood', tint: C(0.5, 0.42, 0.4) }); // 压条
      bb.box(0.8, 0.008, 0.012, { ...base, y: 0.993, z: -0.36, mat: 'inWood' }); // 弦枕
      bb.at({ x: -0.07, y: 0.993, z: -1.3, ry: 0.484 }, (br) => br.box(0.014, 0.01, 1.0, { ...base, z: 0, mat: 'inWood' })); // 琴码：跟着弦尾斜过去
      for (const yy of [0.87, 1.05]) {
        bb.box(0.012, 0.01, 2.0, { ...base, x: -0.456, y: yy, z: -1.0, mat: 'inGold' });
        bb.box(0.012, 0.01, 0.7, { ...base, x: 0.456, y: yy, z: -0.35, mat: 'inGold' });
      }
      // 键盘
      // 键盘：黑的本键、白的升降键（十八世纪法国琴常见的配色，和后来的钢琴相反；这架琴是哪国做的没有记载，是推定）
      bb.box(0.84, 0.02, 0.16, { ...base, y: 0.87, z: 0.02, mat: 'inWood', tint: C(0.14, 0.12, 0.11) });
      for (let i = 0; i < 21; i++) bb.box(0.002, 0.004, 0.16, { ...base, x: -0.42 + i * 0.04, y: 0.888, z: 0.02, mat: 'inWood', tint: C(0.04, 0.04, 0.04) });
      for (let i = 0; i < 20; i++) if (i % 7 !== 2 && i % 7 !== 6) bb.box(0.02, 0.012, 0.09, { ...base, x: -0.4 + (i + 0.5) * 0.04, y: 0.89, z: -0.01, mat: 'inWhite', tint: IVORY });
      // 键盘上方的挡板：描金卷草
      bb.box(0.86, 0.1, 0.014, { ...base, y: 0.9, z: -0.075, mat: 'inWhite', tint: C(0.3, 0.4, 0.33) });
      for (const k of [-1, 1]) bb.add(gScrollBand, { ...base, x: k * 0.2, y: 0.95, z: -0.066, sx: 0.4, sy: 0.45, sz: 0.5, mat: 'inGold' });
      // 琴身的直边和琴头：每面一圈金线框，框里一排描金卷草
      bb.at({ x: -0.452, y: 0.84, z: -1.05, ry: -Math.PI / 2 }, (sd) => {
        goldLine(sd, 1.9, 0.2, 0.02, 0);
        for (const k of [-1, 0, 1]) sd.add(gScrollBand, { ...base, x: k * 0.6, y: 0.12, z: 0.004, sx: 0.6, sy: 0.62, sz: 0.5, mat: 'inGold' });
      });
      bb.at({ x: 0.452, y: 0.84, z: -0.36, ry: Math.PI / 2 }, (sd) => {
        goldLine(sd, 0.6, 0.2, 0.02, 0);
        sd.add(gScrollBand, { ...base, y: 0.12, z: 0.004, sx: 0.5, sy: 0.55, sz: 0.5, mat: 'inGold' });
      });
      // 音板上的圆音孔（一圈金边）
      bb.add(gHarpRose, { ...base, x: 0.24, y: 0.995, z: -0.62, sx: 0.8, sz: 0.8, mat: 'inGold' });
      bb.add(gHarpHole, { ...base, x: 0.24, y: 0.9935, z: -0.62, sx: 0.8, sz: 0.8, mat: 'inWood', tint: C(0.06, 0.05, 0.05) });
      // 支起来的薄琴盖，里面一层浅色（常画着画，这里没有画）
      bb.at({ x: -0.45, y: 1.09, z: -1.05 }, (lid) => {
        lid.add(gHarpLid, { ...base, mat: 'inWhite', tint: C(0.34, 0.44, 0.36) });
        lid.add(gHarpLidOut, { ...base, mat: 'inGold' }); // 琴盖外面：里外两圈金线框，跟着翼形走
        lid.add(gHarpLidIn, { ...base, mat: 'inGold' });
        // 琴盖里面画一幅风景（十八世纪的琴常这么做；画的什么是我配的），四周留一圈金边
        lid.add(G('int-harp-lid-pic2b', () => toTile(new THREE.PlaneGeometry(0.74, 0.56).rotateY(Math.PI / 2).rotateZ(-Math.PI / 2).translate(0.42, -0.0075, 0.62).rotateZ(0.62), ART_TILES.oil)), { ...base, mat: 'inArt' });
      });
      bb.box(0.009, 0.53, 0.009, { ...base, x: 0.405, y: 1.06, z: -0.55, mat: 'inWood' }); // 撑杆：细的一根，立在琴帮上
      // 琴架：单独的一副架子，六条细车腿，腿间有横枨
      bb.add(gHarpStand, { ...base, mat: 'inWood' });
      bb.add(gHarpStandGilt, { ...base, mat: 'inGold' });
      for (const lz of [-0.12, -1.0, -1.88]) {
        const xr = lz > -0.5 ? 0.38 : lz > -1.5 ? 0.12 : -0.2; // 右边的腿跟着弯边往里收
        for (const lx of [-0.38, xr]) {
          bb.add(gHarpLeg, { ...base, x: lx, z: lz, mat: 'inWood' });
          bb.add(gHarpLegGilt, { ...base, x: lx, z: lz, mat: 'inGold' });
        }
        bb.box(xr + 0.38, 0.04, 0.04, { ...base, x: (xr - 0.38) / 2, y: 0.15, z: lz, mat: 'inWood' });
      }
      bb.box(0.04, 0.04, 1.76, { ...base, x: -0.38, y: 0.15, z: -1.0, mat: 'inWood' });
      // 小圆凳
      bb.at({ z: 0.55 }, (st) => {
        st.add(G('int-stool-seat', () => cyl(0.19, 0.17, 0.07, 16).translate(0, 0.46, 0)), { ...base, mat: 'inFabric', tint: CRIMSON });
        for (let k = 0; k < 3; k++) st.add(gLeg, { ...base, x: Math.cos((k * 2 * Math.PI) / 3) * 0.13, z: Math.sin((k * 2 * Math.PI) / 3) * 0.13, sx: 0.022, sz: 0.022, sy: 0.43, mat: 'inWood' });
      });
    });
  /** 嵌在墙上的圆碑（【文献】方外观的两块阿拉伯文碑：圆形白石，径四尺，嵌在室内墙上；碑佚，碑文没有刻）。(x, y, z) 是圆心 */
  const gDisc = G('int-disc', () => cyl(0.5, 0.5, 0.08, 28, 1).rotateX(Math.PI / 2));
  const gSteleRing = G('int-stele-ring', () => mg([new THREE.TorusGeometry(0.5, 0.035, 8, 40), new THREE.TorusGeometry(0.43, 0.012, 6, 40), ...Array.from({ length: 16 }, (_, i) => new THREE.TorusGeometry(0.026, 0.008, 4, 10, Math.PI * 1.5).rotateZ((i % 2 ? 1 : -1) * 0.8).translate(0.465, 0, 0.002).rotateZ((i * Math.PI) / 8))]));
  // 碑文已佚：只在碑心刻几行细槽，示意行款（不是文字）
  const gSteleLines = G('int-stele-lines3', () =>
    mg([-0.26, -0.17, -0.08, 0.01, 0.1, 0.19, 0.28].flatMap((yy, i) => {
      const half = Math.sqrt(0.4 * 0.4 - yy * yy) - 0.03;
      const out = [];
      const n = Math.round((2 * half) / 0.012);
      // 一行是一条连着的、微微起伏的线（示意连写的行款），隔几步断一下算词间；线上线下散几点，间或一道竖笔
      for (let k = 0; k < n; k++) {
        const u = k / n;
        const gap = Math.sin(u * (19 + i * 3) + i * 1.7) > 0.93;
        if (gap) continue;
        const xx = -half + (k + 0.5) * ((2 * half) / n);
        const wv = 0.006 * Math.sin(u * (31 + i * 5) + i) + 0.004 * Math.sin(u * 77 + i * 2);
        out.push(boxG((2 * half) / n + 0.002, 0.0045, 0.0012, xx, yy + wv, 0));
        const h = Math.sin(k * 12.9898 + i * 78.233) * 43758.5453;
        const r = h - Math.floor(h);
        if (r < 0.1) out.push(boxG(0.004, 0.026 + r * 0.12, 0.0012, xx, yy + wv, 0));
        else if (r < 0.2) out.push(boxG(0.005, 0.005, 0.0012, xx, yy + wv + 0.016, 0));
        else if (r < 0.27) out.push(boxG(0.005, 0.005, 0.0012, xx, yy + wv - 0.012, 0));
        else if (r < 0.33) out.push(boxG(0.012, 0.004, 0.0012, xx, yy + wv + 0.012, 0).rotateZ(0.0));
      }
      return out;
    })));  const roundStele = (b, { x, y, z, ry = 0, dia = 1.28, drop = 1.75 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.add(tq(ART_TILES.shadeBlob, 'v'), { ...shade, y: -0.08, z: 0.012, sx: (dia + 0.3) * 1.45, sy: (dia + 0.3) * 1.45 });
      // 碑嵌在一段实墙墩上（墙是通景画，画里是券洞；碑不能悬在画出来的空处）
      const pt = dia / 2 + 0.72; // 墩子从地面一直到碑上头（drop 是碑心离地多高）
      bb.box(dia + 0.56, drop + pt, 0.05, { ...base, y: -drop, z: 0.0, mat: 'inWhite', tint: C(1.1, 1.08, 1.02) });
      bb.box(dia + 0.7, 0.07, 0.09, { ...base, y: pt, z: 0.0, mat: 'inWhite', tint: C(1.16, 1.14, 1.08) });
      bb.box(dia + 0.7, 0.2, 0.09, { ...base, y: -drop, z: 0.0, mat: 'inWhite', tint: C(1.16, 1.14, 1.08) });
      // 墩子是石头砌的：几道横缝、当中错开的竖缝；上下各加一道线脚
      const nj = Math.round((drop + pt - 0.3) / 0.46);
      for (let j = 1; j < nj; j++) {
        const yy = -drop + 0.2 + (j * (drop + pt - 0.27)) / nj;
        if (Math.abs(yy) < dia / 2 + 0.1) {
          for (const sx of [-1, 1]) bb.box(0.2, 0.012, 0.052, { ...base, x: sx * (dia / 2 + 0.17), y: yy, z: 0.0, tint: C(0.62, 0.6, 0.56) });
        } else {
          bb.box(dia + 0.56, 0.012, 0.052, { ...base, y: yy, z: 0.0, tint: C(0.62, 0.6, 0.56) });
          bb.box(0.012, (drop + pt - 0.27) / nj, 0.052, { ...base, x: (j % 2 ? 0.3 : -0.3), y: yy - (drop + pt - 0.27) / nj, z: 0.0, tint: C(0.62, 0.6, 0.56) });
        }
      }
      bb.box(dia + 0.64, 0.04, 0.07, { ...base, y: pt - 0.06, z: 0.0, tint: C(1.1, 1.08, 1.02) });
      bb.box(dia + 0.64, 0.05, 0.07, { ...base, y: -drop + 0.2, z: 0.0, tint: C(1.1, 1.08, 1.02) });
      bb.add(gDisc, { ...base, z: 0.05, s: dia + 0.04, mat: 'inWhite', tint: C(1.5, 1.49, 1.46) });
      bb.add(gSteleRing, { ...base, z: 0.106, s: dia, mat: 'inWhite', tint: C(1.3, 1.29, 1.25) });
      bb.add(gSteleLines, { ...base, y: -0.004 * dia, z: 0.1034, s: dia, mat: 'inWhite', tint: C(1.25, 1.22, 1.14) }); // 每道刻线下沿一道受光的亮边
        bb.add(gSteleLines, { ...base, z: 0.1038, s: dia, mat: 'inWhite', tint: C(0.62, 0.6, 0.55) }); // 阴刻：贴着碑面的一道道暗线，不凸出来
    });
  /** 紫檀雕花的大挂屏（【文献】海晏堂"南楼下挂紫檀雕西洋人物大挂屏"）：深色木板上几块起地的雕板，雕的什么没有做 */
  const woodScreen = (b, { x, y, z, ry = 0, w = 2.6, h = 1.7 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      bb.box(w, h, 0.07, { ...base, mat: 'inWood', plain: false });
      const FIG = [ART_TILES.relA, ART_TILES.relB, ART_TILES.relC];
      for (let i = 0; i < 3; i++) {
        const pw = w / 3 - 0.16;
        bb.box(pw, h - 0.3, 0.09, { ...base, x: (i - 1) * (w / 3), y: 0.15, mat: 'inWood', tint: C(1.5, 1.3, 1.2), plain: false });
        // 起地的雕板：人物的大形（染成紫檀色的画片充当浮雕的明暗；雕的是什么西洋人物没有记载）
        bb.add(quad(FIG[i]), { ...base, x: (i - 1) * (w / 3), y: h / 2, z: 0.047, sx: pw - 0.06, sy: h - 0.36, mat: 'inArt', tint: C(0.62, 0.3, 0.27) });
      }
      bb.box(w + 0.1, 0.06, 0.1, { ...base, y: h, mat: 'inWood', plain: false });
      bb.box(w + 0.1, 0.06, 0.1, { ...base, y: -0.06, mat: 'inWood', plain: false });
      bb.add(tq(ART_TILES.shadeBlob, 'v'), { ...shade, y: h / 2, z: -0.03, sx: (w + 0.3) * 1.4, sy: (h + 0.3) * 1.4 });
    });

  /** 风琴时钟（【文献】谐奇趣西八方亭有"风琴时钟"）：一座钟，下半截是一排小风琴管 */
  const gOrganDome = G('int-organ-dome', () => sq([[0, 0], [0.26, 0], [0.25, 0.05], [0.2, 0.12], [0.11, 0.18], [0.05, 0.21], [0, 0.22]]));
  const organClock = (b, { x, y, z, ry = 0 }) =>
    b.at({ x, y, z, ry }, (bb) => {
      const line = (w, h2, yy, zz) => {
        // 柜面上描金的一圈线
        for (const yv of [yy, yy + h2]) bb.box(w, 0.008, 0.006, { ...base, y: yv, z: zz, mat: 'inGold' });
        for (const sx of [-1, 1]) bb.box(0.008, h2, 0.006, { ...base, x: (sx * w) / 2, y: yy, z: zz, mat: 'inGold' });
      };
      // 下段：柜座
      bb.box(1.2, 0.08, 0.66, { ...base, mat: 'inWood', plain: false });
      bb.box(1.08, 0.62, 0.58, { ...base, y: 0.08, mat: 'inWood', plain: false });
      bb.box(0.84, 0.44, 0.012, { ...base, y: 0.17, z: 0.29, mat: 'inWood', tint: C(1.5, 1.3, 1.2) });
      line(0.84, 0.44, 0.17, 0.298);
      bb.add(quad(ART_TILES.grille), { ...base, y: 0.39, z: 0.297, sx: 0.5, sy: 0.3, mat: 'inArt', tint: C(0.8, 0.76, 0.66) });
      line(0.52, 0.32, 0.23, 0.299);
      bb.box(1.16, 0.025, 0.64, { ...base, y: 0.7, mat: 'inGold' });
      bb.box(1.2, 0.05, 0.66, { ...base, y: 0.725, mat: 'inWood', plain: false });
      // 中段：风琴箱。正面一块镂空的镀金花板，音管藏在后头
      bb.box(1.0, 0.88, 0.5, { ...base, y: 0.775, mat: 'inWood', plain: false });
      bb.add(quad(ART_TILES.grille), { ...base, y: 0.775 + 0.44, z: 0.253, sx: 0.78, sy: 0.72, mat: 'inArt' });
      line(0.8, 0.74, 0.845, 0.256);
      for (const s of [-1, 1]) {
        bb.box(0.05, 0.8, 0.03, { ...base, x: s * 0.45, y: 0.815, z: 0.25, mat: 'inGold' });
        bb.box(0.08, 0.04, 0.04, { ...base, x: s * 0.45, y: 0.775, z: 0.25, mat: 'inGold' });
        bb.box(0.08, 0.04, 0.04, { ...base, x: s * 0.45, y: 1.615, z: 0.25, mat: 'inGold' });
      }
      bb.box(1.1, 0.025, 0.56, { ...base, y: 1.655, mat: 'inGold' });
      bb.box(1.16, 0.05, 0.6, { ...base, y: 1.68, mat: 'inWood', plain: false });
      // 上段：钟楼，钟面占柜宽的三分之一
      bb.box(0.52, 0.52, 0.34, { ...base, y: 1.73, mat: 'inWood', plain: false });
      bb.add(gFace, { ...base, y: 1.99, z: 0.13, s: 0.85, mat: 'inArt' });
      bb.add(gGilt, { ...base, y: 1.99, z: 0.168, s: 0.85, mat: 'inGold' });
      line(0.46, 0.46, 1.76, 0.172);
      bb.box(0.58, 0.03, 0.38, { ...base, y: 2.25, mat: 'inGold' });
      bb.add(gOrganDome, { ...base, y: 2.28, mat: 'inWood' });
      bb.add(gFinial, { ...base, y: 2.5, s: 1.2, mat: 'inGold' });
      for (const s of [-1, 1]) {
        bb.add(gFinial, { ...base, x: s * 0.42, y: 1.73, s: 0.9, mat: 'inGold' });
        bb.add(gFinial, { ...base, x: s * 0.22, y: 2.28, s: 0.6, mat: 'inGold' });
      }
    });  return {
    base, blob: gBlob, pad: gPad, bolster: gBolster, dial: gFace, dialGilt: gGilt, dialMarks: gMarks, vaseBody: gVase, room, panel, roundStele, woodScreen, chandelier, tapestry, hanging, mirror, carpet, organ, stele, niche, C,
    curio: under(curio, 1.2, 1.0),
    harpsichord: under(harpsichord, 3.0, 2.0),
    organClock: under(organClock, 2.0, 1.5),
    table: under(table, (o) => ((o.w ?? 1.8) + 0.2) * 1.5, (o) => ((o.d ?? 0.9) + 0.2) * 1.5),
    chair: under(chair, 1.2, 1.2),
    throne: under(throne, 6.4, 5.4, 1.6),
    clock: under(clock, 1.3, 1.1, 2.2),
    vase: under(vase, 1.2, 1.2),
    torchere: under(torchere, 1.0, 1.0),
  };
}
