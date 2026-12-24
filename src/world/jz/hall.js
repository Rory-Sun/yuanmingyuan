import * as THREE from 'three';
import { chineseRoof, latticePanel } from '../../geo/croof.js';
import { bracketGeo, paintedBand, tiledRoof } from '../../geo/roof.js';
import { lathe, merge } from '../../geo/kit.js';

/**
 * 一座中式殿宇，按清代官式的一般做法搭：台基、柱网、槛墙与隔扇门窗、额枋、屋顶。
 * 调用前先用 b.at({ x, z, ry }) 把坐标系摆到殿的正中；殿的正面朝 +z（南）。
 *
 *   bays   面阔方向各柱间的宽（米），含廊
 *   deep   进深方向各柱间的宽（由北到南）
 *   colH   檐柱高
 *   plinth 台基高；out 台明出沿
 *   roof   'xieshan' 歇山 | 'yingshan' 硬山 | 'xuanshan' 悬山（都是卷棚灰筒瓦）
 *   ring   true = 周围廊（外圈柱子敞着，墙和门窗装在里圈）；porch = 只有前廊（'s'）或前后廊（'sn'）
 *   doors  正面哪几间装隔扇门（按"墙线上的开间"从西往东数）；backDoors 同，背面
 *   open   true = 门殿：门的位置前后都敞着（不装门扇）
 *   stairs [{ side: 's' | 'n' | 'e' | 'w', at: 沿边的位置（米，相对正中）, w: 宽 }]
 *   dougong 檐下是否出斗栱
 *   annex  { w0, w1, d } 殿里走得进去、后墙当中又凸出去一块的（正大光明殿）：檐柱线上的开口半宽 w0、里圈墙的半宽 w1、凸出去多深。
 *          给了它，殿就是空心的：额枋、檐檩只压在四圈廊子上头，天花和里墙由做室内的那边搭；凸出去的那一块见 rearAnnex
 *   openMid 正面这一间当中两扇隔扇敞着（按墙线上的开间数）
 *
 * 返回 { W, D, eaveY, ridgeY }。所有构件都是"无存"（rise）：这一带今天地面上没有立着的东西。
 */
export function hall(b, pieces, o) {
  const G = (key, f) => pieces.geo(key, f);
  const { bays, deep, colH = 4, plinth = 0.6, out = 1.1, roof = 'yingshan', ring = false, porch = '', doors = [], backDoors = [], open = false, stairs = [], dougong = false, tile = 0.4, rows = 8, over = 1.25, lattice = 0, paint = 'xuan' } = o;
  const sum = (a) => a.reduce((p, c) => p + c, 0);
  const W = sum(bays);
  const D = sum(deep);
  const xs = [-W / 2];
  for (const w of bays) xs.push(xs[xs.length - 1] + w);
  const zs = [-D / 2];
  for (const d of deep) zs.push(zs[zs.length - 1] + d);
  const nx = xs.length;
  const nz = zs.length;
  const colR = Math.max(0.16, Math.min(0.3, colH * 0.052));
  const y0 = plinth;
  // fate：缺省 'rise'（今天不在）；今天还立着的（比如原址重建的长春园宫门）给 'survive'
  const opt = { group: o.group || 'jz', fate: o.fate || 'rise' };

  // ---- 台基 ----
  platform(b, pieces, { w: W + out * 2, d: D + out * 2, h: plinth, stairs, group: o.group, fate: opt.fate });

  // ---- 柱 ----
  // 柱子、柱础、棂格窗都只做一份单位大小的几何体，按尺寸缩放（着色器按实例的缩放还原纹理尺度）：
  // 每种柱高、每种开间宽各做一份的话，一组院子就多出几十批绘制
  const gCol = G('jz-col-unit', () => {
    const g = new THREE.CylinderGeometry(0.94, 1, 1, 14, 1, true);
    g.translate(0, 0.5, 0);
    return g;
  });
  const gBase = G('jz-colbase-unit', () => lathe([[0, 0], [1.9, 0], [1.9, 0.05], [1.25, 0.14], [1.05, 0.16], [0, 0.16]], 14));
  const isOuter = (i, j) => i === 0 || j === 0 || i === nx - 1 || j === nz - 1;
  const isInner = (i, j) => (i === 1 || i === nx - 2 || j === 1 || j === nz - 2) && i >= 1 && j >= 1 && i <= nx - 2 && j <= nz - 2;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      if (o.annex && j < 2 && Math.abs(xs[i]) < o.annex.w0 - 0.1) continue; // 后檐接出去的那一段不立柱
      if (!(isOuter(i, j) || (ring && isInner(i, j)) || (porch.includes('s') && j === nz - 2) || (porch.includes('n') && j === 1))) continue;
      b.add(gBase, { x: xs[i], y: y0 - 0.02, z: zs[j], sx: colR, sz: colR, mat: 'stone', ...opt, order: 0.05 });
      b.add(gCol, { x: xs[i], y: y0 + 0.12, z: zs[j], sx: colR, sy: colH, sz: colR, mat: 'wood', ...opt });
    }
  }

  // ---- 墙线：门窗和墙装在哪一圈柱子上 ----
  const i0 = ring ? 1 : 0;
  const i1 = ring ? nx - 2 : nx - 1;
  const jN = ring || porch.includes('n') ? 1 : 0; // 北
  const jS = ring || porch.includes('s') ? nz - 2 : nz - 1; // 南（正面）
  const top = colH - 0.55; // 上槛之下
  const sill = 0.95;
  // 棂格窗：扇数和高度（取到四分之一米）相同的共用一份，宽度照实缩放
  const panel = (w, h, kind) => {
    const leaves = Math.max(2, Math.round(w / 1.15));
    const hq = Math.max(0.5, Math.round(h * 4) / 4);
    return [G(`jz-lat-${leaves}-${hq}-${kind}-${lattice}`, () => latticePanel(1, hq, leaves, kind, lattice)), { sx: w, sy: h / hq }];
  };
  const face = (zLine, dir, doorSet) => {
    // dir = 1：朝南的一面；-1：朝北
    for (let i = i0; i < i1; i++) {
      const w = xs[i + 1] - xs[i] - colR * 1.7;
      const xc = (xs[i] + xs[i + 1]) / 2;
      const k = i - i0;
      const ry = dir > 0 ? 0 : Math.PI;
      if (doorSet === 'wall') {
        if (o.annex && Math.abs(xc) < o.annex.w0) continue;
        b.box(xs[i + 1] - xs[i], 1.2, 0.36, { x: xc, y: y0, z: zLine, mat: 'brick', plain: true, ...opt });
        b.box(xs[i + 1] - xs[i] - 0.02, top + 0.55 - 1.2, 0.34, { x: xc, y: y0 + 1.2, z: zLine, mat: 'whitewash', plain: true, ...opt });
        continue;
      }
      if (doorSet.includes(k)) {
        if (!open && dir > 0 && o.openMid === k) {
          // 四扇里当中两扇敞着，只画两边的
          const hq = Math.max(0.5, Math.round((top - 0.1) * 4) / 4);
          const one = G(`jz-lat-1-${hq}-0-${lattice}`, () => latticePanel(1, hq, 1, 0, lattice));
          for (const s of [-1, 1]) {
            b.add(one, { x: xc + s * w * 0.375, y: y0 + 0.1, z: zLine + 0.02, sx: w / 4, sy: (top - 0.1) / hq, mat: 'lattice', ...opt, noShadow: true });
            b.box(w / 4, top - 0.1, 0.04, { x: xc + s * w * 0.375, y: y0 + 0.1, z: zLine - 0.06, mat: 'glass', plain: true, ...opt, noShadow: true });
          }
        } else if (!open) {
          const [pg, ps] = panel(w, top - 0.1, 0);
          b.add(pg, { x: xc, y: y0 + 0.1, z: zLine + dir * 0.02, ry, ...ps, mat: 'lattice', ...opt, noShadow: true });
        }
        b.box(w, 0.1, 0.16, { x: xc, y: y0, z: zLine, mat: 'wood', plain: true, ...opt }); // 下槛
      } else {
        b.box(w, sill, 0.34, { x: xc, y: y0, z: zLine, mat: 'brick', plain: true, ...opt });
        b.box(w + 0.1, 0.07, 0.42, { x: xc, y: y0 + sill, z: zLine, mat: 'stone', plain: true, ...opt }); // 榻板
        const [pg, ps] = panel(w, top - sill - 0.07, 1);
        b.add(pg, { x: xc, y: y0 + sill + 0.07, z: zLine + dir * 0.02, ry, ...ps, mat: 'lattice', ...opt, noShadow: true });
      }
      // 门窗背后一层暗色：不然能从棂格的面片背面看穿
      if ((!open || !doorSet.includes(k)) && !(dir > 0 && o.openMid === k)) b.box(w, top - 0.1, 0.04, { x: xc, y: y0 + 0.1, z: zLine - dir * 0.06, mat: 'glass', plain: true, ...opt, noShadow: true });
      b.box(xs[i + 1] - xs[i] - colR * 1.4, 0.55, 0.14, { x: xc, y: y0 + top, z: zLine, mat: 'wood', plain: true, ...opt }); // 上槛与横披
    }
  };
  face(zs[jS], 1, doors);
  face(zs[jN], -1, backDoors.length || open ? backDoors : 'wall');
  // 两山：实墙（下碱青砖，上身白粉）。硬山的山墙一直砌到屋面底下，见下
  const sideD = zs[jS] - zs[jN];
  const sideZ = (zs[jS] + zs[jN]) / 2;
  const gableWalls = roof === 'yingshan';
  if (!gableWalls && o.sideWalls !== false) {
    for (const s of [0, 1]) {
      const x = s ? xs[i1] : xs[i0];
      b.box(0.36, 1.2, sideD, { x, y: y0, z: sideZ, mat: 'brick', plain: true, ...opt });
      b.box(0.34, colH - 1.2, sideD - 0.02, { x, y: y0 + 1.2, z: sideZ, mat: 'whitewash', plain: true, ...opt });
    }
  }

  // ---- 额枋、檐檩、天花 ----
  const beamH = 0.5;
  const yBeam = y0 + colH + 0.12 - beamH;
  // 一整块实心的垫木。走得进去的殿只留四圈：压在廊子上头，当中和后檐接出去的那一段空着
  const slab = (w, h, d, q) => {
    if (!o.annex) return b.box(w, h, d, q);
    const t = (w - W) / 2 + bays[0] + 0.17;
    const g = o.annex.w1 + 0.18;
    b.box(w, h, t, { ...q, z: (d - t) / 2 });
    for (const s of [-1, 1]) {
      b.box(w / 2 - g, h, t, { ...q, x: s * (w / 2 + g) * 0.5, z: -(d - t) / 2 });
      b.box(t, h, d - 2 * t, { ...q, x: (s * (w - t)) / 2 });
    }
  };
  const gap = o.annex ? o.annex.w0 : 0;
  b.add(G(`jz-band-${bays.join('_')}-${deep.join('_')}-${colR.toFixed(2)}-${gap}`, () => bayBand(xs, zs, beamH, colR * 0.62, (run, m) => run === 2 && Math.abs(m) < gap)), { y: yBeam, mat: paint === 'su' ? 'caihuaSu' : 'caihua', ...opt, order: 0.6 });
  slab(W + colR * 0.8, beamH, D + colR * 0.8, { y: yBeam, mat: 'wood', plain: true, ...opt, order: 0.6, noShadow: true }); // 额枋里面是实的：挡住天光
  let yTop = y0 + colH + 0.12;
  if (dougong) {
    const gBr = G('dougong', bracketGeo);
    const tint = [new THREE.Color(0.2, 0.34, 0.62), new THREE.Color(0.16, 0.46, 0.32)];
    let n = 0;
    const row = (x0, x1, z, ry) => {
      const len = Math.abs(x1 - x0);
      const cnt = Math.max(1, Math.round(len / 1.1));
      for (let k = 0; k <= cnt; k++) {
        const t = k / cnt;
        if (z === -D / 2 && ry === Math.PI && Math.abs(x0 + (x1 - x0) * t) < gap) continue;
        b.add(gBr, { x: ry % Math.PI === 0 ? x0 + (x1 - x0) * t : z, y: yTop, z: ry % Math.PI === 0 ? z : x0 + (x1 - x0) * t, ry, mat: 'dougong', tint: tint[n++ % 2], ...opt, order: 0.7, noShadow: true });
      }
    };
    row(-W / 2, W / 2, D / 2, 0);
    row(-W / 2, W / 2, -D / 2, Math.PI);
    row(-D / 2, D / 2, W / 2, Math.PI / 2);
    row(-D / 2, D / 2, -W / 2, -Math.PI / 2);
    slab(W + 0.5, 0.36, D + 0.5, { y: yTop, mat: 'wood', plain: true, ...opt, order: 0.7, noShadow: true });
    yTop += 0.36;
  }

  // ---- 屋顶 ----
  const hipRoof = roof === 'xieshan';
  const rw = W + (hipRoof ? over * 2 : roof === 'xuanshan' ? 1.6 : 0.5);
  const rd = D + over * 2;
  const rise = o.rise ?? rd * 0.5 * (hipRoof ? 0.62 : 0.58);
  const shou = o.shou ?? over + (ring ? bays[0] : 0) + 0.35;
  const rkey = `jz-roof-${roof}-${rw.toFixed(2)}-${rd.toFixed(2)}-${rise.toFixed(2)}-${shou.toFixed(2)}-${tile}`;
  // 'wudian' 庑殿顶（四坡、一条正脊）：用西洋楼那套琉璃屋面的写法（roof.js 的 tiledRoof），灰瓦
  if (roof === 'wudian') {
    const ww = W + over * 2;
    const eY = yTop + 0.55 + (dougong ? 0.3 : 0) - over * 0.33;
    const rk = `jz-wudian-${ww.toFixed(2)}-${rd.toFixed(2)}-${tile}`;
    let T = null;
    const TT = () => (T ||= tiledRoof({ w: ww, d: rd, topW: Math.max(1, ww - rd * 1.05), topD: 0, rise: rd * 0.36, tile, rows, seed: Math.round(ww * 7 + rd * 13) }));
    const ro = { ...opt, group: (o.group || 'jz') + '-roof' };
    b.box(W + colR * 0.8, 0.44, D + colR * 0.8, { y: yTop, mat: 'wood', plain: true, ...opt, order: 0.65, noShadow: true });
    b.add(G(rk + '-t', () => TT().tiles), { y: eY, mat: o.roofMat || 'tileGreyRoof', ...ro });
    b.add(G(rk + '-h', () => TT().hips), { y: eY, mat: o.ridgeMat || 'tileGrey', ...ro });
    b.add(G(rk + '-r', () => TT().ridge), { y: eY, mat: o.ridgeMat || 'tileGrey', ...ro });
    b.add(G(rk + '-s', () => TT().soffit), { y: eY, mat: 'soffit', ...ro, noShadow: true });
    return { W, D, eaveY: eY, ridgeY: eY + rd * 0.36, y0 };
  }
  let R = null;
  const RR = () => (R ||= chineseRoof({ w: rw, d: rd, rise, type: hipRoof ? 'xieshan' : roof === 'xuanshan' ? 'xuanshan' : 'gable', shou, tile, rows, seed: Math.round(rw * 7 + rd * 13) }));
  // 檐口比檐檩低：出檐一米多，按屋面的坡度落下去
  // 柱头以上：垫板和檐檩（红），檐椽从檐檩往外挑、往下斜，檐口差不多和柱头一样高 —— 额枋彩画露在檐下
  slab(W + colR * 0.8, 0.44, D + colR * 0.8, { y: yTop, mat: 'wood', plain: true, ...opt, order: 0.65, noShadow: true });
  const eaveY = yTop + 0.55 + (dougong ? 0.3 : 0) - over * 0.33; // 有斗栱的殿出檐更深、檐口抬高一些，斗栱露在檐下
  const ropt = { ...opt, group: (o.group || 'jz') + '-roof' };
  // roofMat / ridgeMat：琉璃瓦顶（比如镂月开云的蓝琉璃）；缺省是灰筒瓦
  b.add(G(rkey + '-t', () => RR().tiles), { y: eaveY, mat: o.roofMat || 'tileGreyRoof', ...ropt });
  b.add(G(rkey + '-r', () => RR().ridges), { y: eaveY, mat: o.ridgeMat || 'tileGrey', ...ropt });
  b.add(G(rkey + '-s', () => RR().soffit), { y: eaveY, mat: 'soffit', ...ropt, noShadow: true });
  if (roof !== 'yingshan') b.add(G(rkey + '-g', () => RR().gable), { y: eaveY, mat: 'wood', ...ropt });
  if (roof !== 'yingshan') b.add(G(rkey + '-au', () => RR().gold), { y: eaveY, mat: 'gold', ...ropt, noShadow: true }); // 梅花钉、绶带
  if (gableWalls) {
    // 山墙：从地面一直到屋面底下的五边形
    const gw = G(rkey + '-wall', () => {
      const r = RR();
      const hd = rd / 2;
      const pts = [];
      const n = 12;
      const zb = D / 2 + 0.25;
      pts.push([-zb, 0], [zb, 0]);
      for (let i = 0; i <= n; i++) {
        const z = zb - (i / n) * 2 * zb;
        pts.push([z, eaveY - y0 + r.H((hd - Math.abs(z)) / hd) - 0.06]);
      }
      const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false });
      g.rotateY(Math.PI / 2); // 轮廓的 x → -z：对称，无妨
      g.translate(-0.2, 0, 0);
      g.deleteAttribute('uv');
      g.userData.whole = true; // 远处也用原样：檐檩的头埋在墙里，离外皮只有十厘米，墙一收薄红的就露出来了
      return g;
    });
    for (const s of [-1, 1]) {
      b.add(gw, { x: s * (W / 2), y: y0, mat: 'whitewash', ...opt });
      b.box(0.46, 1.2, D + 0.56, { x: s * (W / 2), y: y0, mat: 'brick', plain: true, ...opt });
    }
  }
  return { W, D, eaveY, ridgeY: eaveY + rise, y0 };
}

/**
 * 后檐接出去的几间（正大光明殿放宝座的地方）：台基、一排檐柱、三面实墙、额枋斗栱和一座小歇山顶，顶子的前坡插进大殿的后坡里（勾连搭）。
 * 坐标系还是大殿的（原点在殿正中，朝南是 +z）；z0 是大殿后檐柱的位置（负数），xs 是接出来那几间的柱位，w1 里圈墙的半宽，d 往后凸多少，
 * ring 廊深（檐柱到墙）；其余同 hall
 */
export function rearAnnex(b, pieces, { xs, z0, zWall, w1, d, ring, colH, plinth, out, over, tile, rows, group }) {
  const G = (key, f) => pieces.geo(key, f);
  const opt = { group, fate: 'rise' };
  const R = xs[xs.length - 1];
  const z1 = z0 - d;
  const colR = Math.max(0.16, Math.min(0.3, colH * 0.052));
  b.at({ z: (z0 + z1 - 2 * out) / 2 + 0.02 }, (c) => platform(c, pieces, { w: (R + out) * 2, d: d + 0.04, h: plinth, group }));
  for (const x of xs) {
    b.add(G('jz-colbase-unit', () => new THREE.BufferGeometry()), { x, y: plinth - 0.02, z: z1, sx: colR, sz: colR, mat: 'stone', ...opt, order: 0.05 });
    b.add(G('jz-col-unit', () => new THREE.BufferGeometry()), { x, y: plinth + 0.12, z: z1, sx: colR, sy: colH, sz: colR, mat: 'wood', ...opt });
  }
  // 三面墙，和大殿后墙两头剩下的那一小截
  const zb = z1 + ring;
  const wall = (w, dd, x, z) => {
    b.box(w, 1.2, dd, { x, y: plinth, z, mat: 'brick', plain: true, ...opt });
    b.box(w - (w > dd ? 0 : 0.02), colH - 1.2, dd - (w > dd ? 0.02 : 0), { x, y: plinth + 1.2, z, mat: 'whitewash', plain: true, ...opt });
  };
  wall(w1 * 2 + 0.36, 0.36, 0, zb);
  for (const s of [-1, 1]) {
    wall(0.36, zWall - zb - 0.36, s * w1, (zWall + zb) / 2);
    wall(R - w1 + 0.18, 0.36, s * (w1 + (R - w1) / 2 - 0.09), zWall);
  }
  // 额枋、斗栱、檐檩：三面
  const beamH = 0.5;
  const yBeam = plinth + colH + 0.12 - beamH;
  b.add(G(`jz-band-annex-${R}-${d}`, () => bayBand(xs, [z1, z0], beamH, colR * 0.62, (run) => run === 0)), { y: yBeam, mat: 'caihua', ...opt, order: 0.6 });
  const slab = (e, h, y, order) => {
    const t = ring + 0.17 + e;
    b.box((R + e) * 2, h, t, { y, z: z1 - e + t / 2, mat: 'wood', plain: true, ...opt, order, noShadow: true });
    for (const s of [-1, 1]) b.box(R - w1 - 0.18 + e, h, d - t + e, { x: s * (w1 + 0.18 + (R - w1 - 0.18 + e) / 2), y, z: (z0 + z1 - e + t) / 2, mat: 'wood', plain: true, ...opt, order, noShadow: true });
  };
  slab(0.1, beamH, yBeam, 0.6);
  let y = yBeam + beamH;
  const gBr = G('dougong', bracketGeo);
  const tint = [new THREE.Color(0.2, 0.34, 0.62), new THREE.Color(0.16, 0.46, 0.32)];
  const n = Math.round((R * 2) / 1.1);
  for (let k = 0; k <= n; k++) b.add(gBr, { x: -R + (k / n) * R * 2, y, z: z1, ry: Math.PI, mat: 'dougong', tint: tint[k % 2], ...opt, order: 0.7, noShadow: true });
  const m = Math.round(d / 1.1);
  for (const s of [-1, 1]) for (let k = 1; k < m; k++) b.add(gBr, { x: s * R, y, z: z1 + (k / m) * d, ry: (s * Math.PI) / 2, mat: 'dougong', tint: tint[k % 2], ...opt, order: 0.7, noShadow: true });
  slab(0.25, 0.36, y, 0.7);
  y += 0.36;
  slab(0.1, 0.44, y, 0.65);
  // 小歇山顶：北坡的檐口和大殿齐平，南坡钻进大殿的瓦面底下
  const rw = (R + over) * 2;
  const zE = z1 - over;
  const zF = z0 + 1.1;
  const rd = zF - zE;
  const rise = rd * 0.5 * 0.62;
  const eaveY = y + 0.55 + 0.3 - over * 0.33;
  const key = `jz-roof-annex-${rw.toFixed(2)}-${rd.toFixed(2)}`;
  let RF = null;
  const RR = () => (RF ||= chineseRoof({ w: rw, d: rd, rise, type: 'xieshan', shou: over + ring * 0.6, tile, rows, seed: 4711 }));
  const ro = { ...opt, group: group + '-roof', y: eaveY, z: (zE + zF) / 2 };
  b.add(G(key + '-t', () => RR().tiles), { ...ro, mat: 'tileGreyRoof' });
  b.add(G(key + '-r', () => RR().ridges), { ...ro, mat: 'tileGrey' });
  b.add(G(key + '-s', () => RR().soffit), { ...ro, mat: 'soffit', noShadow: true });
  b.add(G(key + '-g', () => RR().gable), { ...ro, mat: 'wood' });
  b.add(G(key + '-au', () => RR().gold), { ...ro, mat: 'gold', noShadow: true });
}

/**
 * 额枋彩画：一个开间一幅，正对着柱子分间（相邻两间一青一绿交替：贴图横向两半各一幅）。
 * xs、zs 是柱网；off 是彩画面离柱中线往外的距离；
 * skip(第几面, 这一段的中点) 返回真就空着不画（面：0 南 1 东 2 北 3 西）
 */
function bayBand(xs, zs, h, off, skip) {
  const pos = [];
  const uv = [];
  const x0 = xs[0] - off;
  const x1 = xs[xs.length - 1] + off;
  const z0 = zs[0] - off;
  const z1 = zs[zs.length - 1] + off;
  // 四面各沿柱网分段：[起点, 终点, 每一段的分界]
  const runs = [
    [(t) => [t, z1], [x0, ...xs.slice(1, -1), x1]], // 南面，由西往东
    [(t) => [x1, t], [z1, ...zs.slice(1, -1).reverse(), z0]], // 东面，由南往北
    [(t) => [t, z0], [x1, ...xs.slice(1, -1).reverse(), x0]], // 北面，由东往西
    [(t) => [x0, t], [z0, ...zs.slice(1, -1), z1]], // 西面，由北往南
  ];
  for (const [r, [at, cuts]] of runs.entries()) {
    for (let k = 0; k < cuts.length - 1; k++) {
      if (skip?.(r, (cuts[k] + cuts[k + 1]) / 2)) continue;
      const [ax, az] = at(cuts[k]);
      const [bx, bz] = at(cuts[k + 1]);
      const u0 = (k % 2) * 0.5;
      pos.push(ax, 0, az, bx, 0, bz, bx, h, bz, ax, 0, az, bx, h, bz, ax, h, az);
      uv.push(u0, 0, u0 + 0.5, 0, u0 + 0.5, 1, u0, 0, u0 + 0.5, 1, u0, 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/**
 * 台基 / 月台：青砖台帮，四周压一圈阶条石；stairs 同 hall（at 是沿那条边的位置）。
 * 台阶朝外下行，两侧有垂带。
 */
export function platform(b, pieces, { w, d, h, stairs = [], group = 'jz', y = 0, fate = 'rise' }) {
  const opt = { group, fate };
  b.box(w, h - 0.16, d, { y, mat: 'brick', plain: true, ...opt, order: 0 });
  b.box(w + 0.06, 0.16, d + 0.06, { y: y + h - 0.16, mat: 'stone', ...opt, order: 0.02 });
  if (w > 3 && d > 3) b.box(w - 0.9, 0.02, d - 0.9, { y: y + h - 0.005, mat: 'floorBrick', plain: true, ...opt, order: 0.04, noShadow: true }); // 台面墁砖，四周一圈阶条石
  for (const st of stairs) {
    const n = Math.max(1, Math.round(h / 0.15));
    const run = 0.32;
    const ry = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[st.side];
    const edge = st.side === 's' || st.side === 'n' ? d / 2 : w / 2;
    const sgn = st.side === 'n' || st.side === 'w' ? -1 : 1; // 转过去以后"沿边的位置"方向反了
    b.at({ ry, y }, (bb) => {
      bb.at({ x: sgn * (st.at || 0) * (st.side === 'e' || st.side === 'w' ? -1 : 1), z: edge }, (c) => {
        for (let i = 0; i < n; i++) c.box(st.w, h * (1 - (i + 1) / (n + 1)), run, { z: run * (i + 0.5), mat: 'stone', ...opt, order: 0.03 });
        const len = Math.hypot(n * run, h);
        const ang = Math.atan2(h, n * run);
        const gDai = pieces.geo(`jz-chuidai-${h.toFixed(2)}-${n}`, () => {
          const g = new THREE.BoxGeometry(0.34, 0.2, len);
          g.rotateX(ang);
          g.translate(0, h / 2 - 0.04, (n * run) / 2);
          return g;
        });
        for (const s of [-1, 1]) c.add(gDai, { x: s * (st.w / 2 + 0.17), mat: 'stone', ...opt, order: 0.03 });
      });
    });
  }
}

/** 一段院墙：沿 (x0,z0)-(x1,z1)，高 h；白粉墙身、青砖下碱、灰瓦墙帽。mat 可换成虎皮石 */
export function yardWall(b, pieces, x0, z0, x1, z1, { h = 2.6, mat = 'whitewash', group = 'jz', t = 0.42, fate = 'rise', capMat = 'tileGrey' } = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 0.2) return;
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  const opt = { group, fate };
  b.at({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry }, (c) => {
    if (mat === 'brick' || mat === 'rubbleWall') {
      // 上下一种料的墙砌成一整块：下碱若像白粉墙那样凸出三厘米，那一线窄台面远看只有零点几个像素，会闪成一串白点
      c.box(len, h, t, { mat, plain: true, ...opt, order: 0.2 });
    } else {
      c.box(len, 0.7, t + 0.06, { mat: 'brick', plain: true, ...opt, order: 0.1 });
      c.box(len, h - 0.7, t, { y: 0.7, mat, plain: true, ...opt, order: 0.3 });
    }
    const cap = pieces.geo('jz-wallcap', () => {
      const g = new THREE.CylinderGeometry(0.42, 0.42, 1, 3, 1, false);
      g.rotateZ(Math.PI / 2);
      g.rotateX(Math.PI / 2 + Math.PI);
      g.scale(1, 0.55, 1);
      const m = merge([g]);
      m.computeBoundingBox();
      m.translate(0, -m.boundingBox.min.y, 0);
      return m;
    });
    c.add(cap, { y: h, sx: len, sz: Math.max(1, t / 0.42), mat: capMat, ...opt, order: 0.9 });
  });
}

/**
 * 游廊：沿 (x0,z0)-(x1,z1) 的一条敞廊，一间三米上下，卷棚顶。
 * 每间用的是同一份几何体（按间实例化），整条廊只多三四次绘制。
 */
export function corridor(b, pieces, x0, z0, x1, z1, { group = 'jz', colH = 2.8, w = 2.1 } = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 1.5) return;
  const n = Math.max(1, Math.round(len / 3));
  const L = len / n;
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  const opt = { group, fate: 'rise' };
  const ropt = { group: group + '-roof', fate: 'rise' };
  let R = null;
  const RR = () => (R ||= chineseRoof({ w: 3, d: w + 1.5, rise: 0.82, type: 'gable', tile: 0.5, rows: 3, ends: false, eaveSeg: 1, seed: 5 }));
  const gT = pieces.geo('jz-lang-t', () => RR().tiles);
  const gR = pieces.geo('jz-lang-r', () => RR().ridges);
  const gS = pieces.geo('jz-lang-s', () => RR().soffit);
  const gCol = pieces.geo(`jz-lang-col-${colH}`, () => {
    const g = new THREE.CylinderGeometry(0.1, 0.11, colH, 8, 1, true);
    g.translate(0, colH / 2, 0);
    return g;
  });
  b.at({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry }, (c) => {
    c.box(len, 0.3, w + 0.7, { mat: 'stone', plain: true, ...opt, order: 0 });
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) c.add(gCol, { x: -len / 2 + i * L, y: 0.3, z: (s * w) / 2, mat: 'wood', ...opt });
    for (const s of [-1, 1]) {
      c.box(len, 0.24, 0.12, { y: 0.3 + colH - 0.3, z: (s * w) / 2, mat: 'dougong', plain: true, ...opt, noShadow: true }); // 檐枋：青绿
      c.box(len, 0.06, 0.07, { y: 0.3 + 0.5, z: (s * w) / 2, mat: 'wood', plain: true, ...opt, noShadow: true }); // 坐凳
    }
    const ey = 0.3 + colH + 0.1 - 0.3;
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (i + 0.5) * L;
      c.add(gT, { x, y: ey, sx: L / 3, mat: 'tileGreyRoof', ...ropt });
      c.add(gR, { x, y: ey, sx: L / 3, mat: 'tileGrey', ...ropt });
      c.add(gS, { x, y: ey, sx: L / 3, mat: 'soffit', ...ropt, noShadow: true });
    }
  });
}

/** 一圈木栏杆（楼上的平坐）：沿 w × d 的矩形四边，局部原点在矩形中心、栏杆脚下 */
export function balustrade(b, w, d, { group = 'jz', h = 1.0 } = {}) {
  const opt = { group, fate: 'rise', mat: 'wood', plain: true, noShadow: true };
  const side = (len, x, z, ry) => {
    b.at({ x, z, ry }, (c) => {
      const n = Math.max(1, Math.round(len / 1.6));
      for (let i = 0; i <= n; i++) c.box(0.12, h + 0.1, 0.12, { x: -len / 2 + (i / n) * len, ...opt });
      c.box(len, 0.08, 0.1, { y: h - 0.08, ...opt }); // 寻杖
      c.box(len, 0.06, 0.06, { y: h * 0.45, ...opt }); // 腰枋
      for (let i = 0; i < n * 4; i++) c.box(0.035, h * 0.45, 0.035, { x: -len / 2 + ((i + 0.5) / (n * 4)) * len, y: h * 0.45, ...opt });
    });
  };
  side(w, 0, d / 2, 0);
  side(w, 0, -d / 2, 0);
  side(d, w / 2, 0, Math.PI / 2);
  side(d, -w / 2, 0, Math.PI / 2);
}
