import * as THREE from 'three';
import { chineseRoof, latticeAt, latticePanel, roofCurve } from '../../geo/croof.js';
import { dougongGeo, paintedBand, tiledRoof } from '../../geo/roof.js';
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
 *   zheng  true = 屋顶起正脊、两头大吻（缺省是卷棚）
 *   wall / sill  山墙、后墙的墙身（缺省白粉）和槛墙（缺省青砖）用什么料
 *   attic  true = 重檐的上层：没有门窗，只露一圈红板和额枋、斗栱（下檐的屋面靠上来，板子往下多垂一截）
 *   annex  { w0, w1, d } 殿里走得进去、后墙当中又凸出去一块的（正大光明殿）：檐柱线上的开口半宽 w0、里圈墙的半宽 w1、凸出去多深。
 *          给了它，殿就是空心的：额枋、檐檩只压在四圈廊子上头，天花和里墙由做室内的那边搭；凸出去的那一块见 rearAnnex
 *   under  [半宽, 半进深]：楼阁的腰檐，上头那层楼的平坐罩住这么大一块 —— 罩在底下的瓦、脊、山花不做
 *   openMid 正面这一间当中两扇隔扇敞着（按墙线上的开间数）
 *
 * 返回 { W, D, eaveY, ridgeY }。所有构件都是"无存"（rise）：这一带今天地面上没有立着的东西。
 */
export function hall(b, pieces, o) {
  const G = (key, f) => pieces.geo(key, f);
  const { bays, deep, colH = 4, plinth = 0.6, out = 1.1, roof = 'yingshan', ring = false, porch = '', doors = [], backDoors = [], open = false, stairs = [], dougong = false, tile = 0.4, rows = 8, over = 1.25, lattice = 0, paint = 'xuan', zheng = false, attic = false, wall = 'whitewash', sill: sillMat = 'brick' } = o;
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
  // 柱子、柱础、棂格窗、彩画枋都只做一份单位大小的几何体，按尺寸缩放（着色器按实例的缩放还原纹理尺度）：
  // 每种柱高、每种开间宽各做一份的话，一组院子就多出几十批绘制
  const gCol = colUnit(pieces);
  const gBase = colBase(pieces);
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
  const gLat = G('jz-lat', latticePanel);
  const panel = (w, h, kind) => latticeAt(w, h, Math.max(2, Math.round(w / 1.15)), kind, lattice);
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
        b.box(xs[i + 1] - xs[i] - 0.02, top + 0.55 - 1.2, 0.34, { x: xc, y: y0 + 1.2, z: zLine, mat: wall, plain: true, ...opt });
        continue;
      }
      if (doorSet.includes(k)) {
        if (!open && dir > 0 && o.openMid === k) {
          // 四扇里当中两扇敞着，只画两边的
          for (const s of [-1, 1]) {
            b.add(gLat, { x: xc + s * w * 0.375, y: y0 + 0.1, z: zLine + 0.02, ...latticeAt(w / 4, top - 0.1, 1, 0, lattice), mat: 'lattice', ...opt, noShadow: true });
            b.box(w / 4, top - 0.1, 0.04, { x: xc + s * w * 0.375, y: y0 + 0.1, z: zLine - 0.06, mat: 'glass', plain: true, ...opt, noShadow: true });
          }
        } else if (!open) {
          b.add(gLat, { x: xc, y: y0 + 0.1, z: zLine + dir * 0.02, ry, ...panel(w, top - 0.1, 0), mat: 'lattice', ...opt, noShadow: true });
        }
        b.box(w, 0.1, 0.16, { x: xc, y: y0, z: zLine, mat: 'wood', plain: true, ...opt }); // 下槛
      } else {
        b.box(w, sill, 0.34, { x: xc, y: y0, z: zLine, mat: sillMat, plain: true, ...opt });
        b.box(w + 0.1, 0.07, 0.42, { x: xc, y: y0 + sill, z: zLine, mat: 'stone', plain: true, ...opt }); // 榻板
        b.add(gLat, { x: xc, y: y0 + sill + 0.07, z: zLine + dir * 0.02, ry, ...panel(w, top - sill - 0.07, 1), mat: 'lattice', ...opt, noShadow: true });
      }
      // 门窗背后一层暗色：不然能从棂格的面片背面看穿
      if ((!open || !doorSet.includes(k)) && !(dir > 0 && o.openMid === k)) b.box(w, top - 0.1, 0.04, { x: xc, y: y0 + 0.1, z: zLine - dir * 0.06, mat: 'glass', plain: true, ...opt, noShadow: true });
      b.box(xs[i + 1] - xs[i] - colR * 1.4, 0.55, 0.14, { x: xc, y: y0 + top, z: zLine, mat: 'wood', plain: true, ...opt }); // 上槛与横披
    }
  };
  if (attic) b.box(W - 0.1, colH + 1.4, D - 0.1, { y: y0 - 1.4, mat: 'wood', plain: true, ...opt });
  else {
    face(zs[jS], 1, doors);
    face(zs[jN], -1, backDoors.length || open ? backDoors : 'wall');
  }
  // 两山：实墙（下碱青砖，上身白粉）。硬山的山墙一直砌到屋面底下，见下
  const sideD = zs[jS] - zs[jN];
  const sideZ = (zs[jS] + zs[jN]) / 2;
  const gableWalls = roof === 'yingshan';
  if (!gableWalls && !attic && o.sideWalls !== false) {
    for (const s of [0, 1]) {
      const x = s ? xs[i1] : xs[i0];
      b.box(0.36, 1.2, sideD, { x, y: y0, z: sideZ, mat: 'brick', plain: true, ...opt });
      b.box(0.34, colH - 1.2, sideD - 0.02, { x, y: y0 + 1.2, z: sideZ, mat: wall, plain: true, ...opt });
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
  bayBand(b, G, xs, zs, beamH, colR * 0.62, { y: yBeam, mat: paint === 'su' ? 'caihuaSu' : 'caihua', ...opt, order: 0.6 }, (run, m) => run === 2 && Math.abs(m) < gap);
  slab(W + colR * 0.8, beamH, D + colR * 0.8, { y: yBeam, mat: 'wood', plain: true, ...opt, order: 0.6, noShadow: true }); // 额枋里面是实的：挡住天光
  let yTop = y0 + colH + 0.12;
  const yBr = yTop; // 额枋顶：斗栱从这儿起
  if (dougong) yTop += 0.36;

  // ---- 屋顶 ----
  const hipRoof = roof === 'xieshan';
  const rw = W + (hipRoof ? over * 2 : roof === 'xuanshan' ? 1.6 : 0.5);
  const rd = D + over * 2;
  const rise = o.rise ?? rd * 0.5 * (hipRoof ? 0.62 : 0.58);
  const shou = o.shou ?? over + (ring ? bays[0] : 0) + 0.35;
  const rkey = `jz-roof-${roof}-${rw.toFixed(2)}-${rd.toFixed(2)}-${rise.toFixed(2)}-${shou.toFixed(2)}-${tile}${zheng ? '-z' : ''}${o.under ? '-u' + o.under.map((v) => v.toFixed(2)).join('-') : ''}`;
  // 'wudian' 庑殿顶（四坡、一条正脊）：用西洋楼那套琉璃屋面的写法（roof.js 的 tiledRoof），灰瓦
  if (roof === 'wudian') {
    const ww = W + over * 2;
    const eY = yTop + 0.55 + (dougong ? 0.3 : 0) - over * 0.33;
    const hw = (i) => rd * 0.36 * (i / (rd / 2) - 0.13 * Math.sin((Math.PI * i) / (rd / 2))); // 离檐口 i 米处的屋面高（同 tiledRoof）
    const io = Math.min(rd / 2, 1.5);
    const rk = `jz-wudian-${ww.toFixed(2)}-${rd.toFixed(2)}-${tile}`;
    let T = null;
    const TT = () => (T ||= tiledRoof({ w: ww, d: rd, topW: Math.max(1, ww - rd * 1.05), topD: 0, rise: rd * 0.36, tile, rows, rafters: true, seed: Math.round(ww * 7 + rd * 13) }));
    const ro = { ...opt, group: (o.group || 'jz') + '-roof' };
    if (dougong) bracketRows(b, G, opt, { rows: hallRows(xs, zs, 0), y: yBr, top: eY - 0.28 + (hw(io) + 0.08) * Math.min(1, (over - BR_OUT - 0.1) / io) });
    b.box(W + (dougong ? -0.04 : colR * 0.8), eY - 0.05 - yBr + hw(over - (dougong ? 0 : colR * 0.4)), D + (dougong ? -0.04 : colR * 0.8), { y: yBr, mat: 'wood', plain: true, ...opt, order: 0.65, noShadow: true });
    b.add(G(rk + '-t', () => TT().tiles), { y: eY, mat: o.roofMat || 'tileGreyRoof', ...ro });
    b.add(G(rk + '-h', () => TT().hips), { y: eY, mat: o.ridgeMat || 'tileGrey', ...ro });
    b.add(G(rk + '-r', () => TT().ridge), { y: eY, mat: o.ridgeMat || 'tileGrey', ...ro });
    b.add(G(rk + '-s', () => TT().soffit), { y: eY, mat: 'soffit', ...ro, noShadow: true });
    return { W, D, eaveY: eY, ridgeY: eY + rd * 0.36, y0 };
  }
  let R = null;
  const RR = () => (R ||= chineseRoof({ w: rw, d: rd, rise, type: hipRoof ? 'xieshan' : roof === 'xuanshan' ? 'xuanshan' : 'gable', shou, juanpeng: !zheng, tile, rows, seed: Math.round(rw * 7 + rd * 13) }));
  // 檐口比檐檩低：出檐一米多，按屋面的坡度落下去
  // 柱头以上：垫板和檐檩（红），檐椽从檐檩往外挑、往下斜，檐口差不多和柱头一样高 —— 额枋彩画露在檐下
  const eaveY = yTop + 0.55 + (dougong ? 0.3 : 0) - over * 0.33; // 有斗栱的殿出檐更深、檐口抬高一些，斗栱露在檐下
  if (dougong) {
    // 斗栱背后的垫拱板退到柱子中线上，一直顶到瓦底；斗栱从它前头一层层挑出来，托着挑檐桁
    slab(W - 0.04, eaveSeal(eaveY - yBr, rise, rd, over + 0.02, !zheng), D - 0.04, { y: yBr, mat: 'wood', plain: true, ...opt, order: 0.65, noShadow: true });
    bracketRows(b, G, opt, { rows: hallRows(xs, zs, gap), y: yBr, top: eaveY + soffitAt(over - BR_OUT - 0.1, rise, rd, !zheng) });
  } else slab(W + colR * 0.8, eaveSeal(eaveY - yTop, rise, rd, over - colR * 0.4, !zheng), D + colR * 0.8, { y: yTop, mat: 'wood', plain: true, ...opt, order: 0.65, noShadow: true });
  const ropt = { ...opt, group: (o.group || 'jz') + '-roof' };
  // roofMat / ridgeMat：琉璃瓦顶（比如镂月开云的蓝琉璃）；缺省是灰筒瓦
  const seen = (g) => (o.under ? dropUnder(g, o.under) : g);
  b.add(G(rkey + '-t', () => seen(RR().tiles)), { y: eaveY, mat: o.roofMat || 'tileGreyRoof', ...ropt });
  b.add(G(rkey + '-r', () => seen(RR().ridges)), { y: eaveY, mat: o.ridgeMat || 'tileGrey', ...ropt });
  b.add(G(rkey + '-s', () => RR().soffit), { y: eaveY, mat: 'soffit', ...ropt, noShadow: true });
  const g = Math.min(shou, rd * 0.4); // 收山（同 chineseRoof）
  const noGable = roof === 'yingshan' || (o.under && rw / 2 - g < o.under[0] && rd / 2 - g < o.under[1]); // 腰檐的山花整个在楼身里
  if (!noGable) b.add(G(rkey + '-g', () => RR().gable), { y: eaveY, mat: 'wood', ...ropt });
  if (!noGable) b.add(G(rkey + '-au', () => RR().gold), { y: eaveY, mat: 'gold', ...ropt, noShadow: true }); // 梅花钉、绶带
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
    // 山墙四边的青砖：两头的墀头从台基一直砌到檐口，沿着屋面底下一道博缝砖，博缝底下再出两层拔檐；当中才是抹白灰的墙心
    const gb = G(rkey + '-bofeng', () => {
      const r = RR();
      const hd = rd / 2;
      const zb = D / 2 + 0.28;
      const top = (z) => eaveY - y0 + r.H((hd - Math.abs(z)) / hd) - 0.05;
      const n = 16;
      const band = (up, lo, t) => {
        const a = [];
        const c = [];
        for (let i = 0; i <= n; i++) {
          const z = -zb + (2 * zb * i) / n;
          a.push(new THREE.Vector2(z, top(z) - up));
          c.unshift(new THREE.Vector2(z, top(z) - lo));
        }
        return new THREE.ExtrudeGeometry(new THREE.Shape([...a, ...c]), { depth: t, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-t / 2, 0, 0);
      };
      const g = merge([band(0, 0.4, 0.5), band(0.4, 0.46, 0.6), band(0.46, 0.52, 0.54)]);
      g.deleteAttribute('uv');
      g.userData.whole = true;
      return g;
    });
    const hEnd = eaveY - y0 + 0.02; // 檐口下的墙高
    for (const s of [-1, 1]) {
      b.add(gw, { x: s * (W / 2), y: y0, mat: wall, ...opt });
      b.box(0.46, 1.2, D + 0.56, { x: s * (W / 2), y: y0, mat: 'brick', plain: true, ...opt });
      b.add(gb, { x: s * (W / 2), y: y0, mat: 'brick', ...opt });
      for (const e of [-1, 1]) b.box(0.48, hEnd - 1.2, 0.5, { x: s * (W / 2), y: y0 + 1.2, z: e * (D / 2 + 0.03), mat: 'brick', plain: true, ...opt });
    }
  }
  return { W, D, eaveY, ridgeY: eaveY + rise, y0 };
}

/**
 * 檐檩连同上面的垫板有多高：一直顶到瓦底下。瓦面只有朝外的一面，砌矮了，从低处斜看会从檐檩和檐底之间的缝里看穿屋顶，漏出一条天。
 * 顶要留在瓦沟底下：进深大的楼，腰檐坡缓，砌高了几厘米就从瓦沟里冒出一排红点。
 * up 檐口比檐檩底高多少，rise、rd 屋面的高和进深，inset 檐檩外皮离檐口多远
 */
const eaveSeal = (up, rise, rd, inset, juan = true) => Math.max(0.2, up + roofCurve(rise, juan)(Math.min(1, inset / (rd / 2))) - 0.09);

/** 檐底在离檐口 inset 米处比檐口高多少（和 croof.js 里檐底那张斜板对得上：外沿 -0.27，里口贴着屋面底） */
const soffitAt = (inset, rise, rd, juan) => {
  const o = Math.min(rd / 4, 1.5);
  return -0.27 + (roofCurve(rise, juan)(o / (rd / 2)) + 0.07) * Math.min(1, inset / o);
};
const BR_OUT = 0.45; // 斗栱挑出多远（挑檐桁的中线）
const QING = new THREE.Color(0.07, 0.15, 0.42);

/** 一座殿四面的斗栱排布：[柱位（沿这一面）, 这一面在哪儿, 朝向, 空出当中多宽] */
const hallRows = (xs, zs, gap) => {
  const [x1, z1] = [xs[xs.length - 1], zs[zs.length - 1]];
  return [[xs, z1, 0, 0], [xs, zs[0], Math.PI, gap], [zs, x1, Math.PI / 2, 0], [zs, xs[0], -Math.PI / 2, 0]];
};

/**
 * 檐下一圈斗栱：额枋上一道平板枋（青），柱头、柱间一攒攒排开（相邻两攒青绿对调），转角多一攒斜着的，
 * 外头托一道挑檐枋（青）和圆的挑檐桁（绿），顶到檐底。y 是额枋顶，top 是挑檐桁顶（檐底）的高度 —— 斗栱按这个空当定高矮。
 */
function bracketRows(b, G, opt, { rows, y, top, corners = true }) {
  const g = [G('jz-dougong-0', () => dougongGeo(false)), G('jz-dougong-1', () => dougongGeo(true))];
  const heng = G('jz-heng-unit', () => new THREE.CylinderGeometry(1, 1, 1, 8, 1).rotateZ(Math.PI / 2).deleteAttribute('uv'));
  const o = { ...opt, order: 0.7, noShadow: true };
  const y1 = y + 0.09;
  const sy = Math.max(0.55, (top - 0.3 - y1) / 0.6); // 上头留二十厘米给桁、十厘米给枋
  const yF = y1 + 0.6 * sy;
  let n = 0;
  for (const [cuts, at, ry, gap] of rows) {
    const flat = Math.abs(ry % Math.PI) < 0.01;
    const put = (geo, t, out, q) => b.add(geo, { ...(flat ? { x: t, z: at + (ry === 0 ? out : -out) } : { x: at + (ry > 0 ? out : -out), z: t }), ry, ...o, ...q });
    // 沿这一面的长条：平板枋、挑檐枋、挑檐桁（当中留空的分成两截）
    const [a, e] = [cuts[0], cuts[cuts.length - 1]];
    for (const [t0, t1] of gap ? [[a, -gap], [gap, e]] : [[a, e]]) {
      const ext = (t, d) => (t === a ? t - d : t === e ? t + d : t);
      const bar = (h, d, yy, out, more, tint) => {
        const [p, q] = [ext(t0, more), ext(t1, more)];
        const at2 = flat ? { x: (p + q) / 2, z: at + (ry === 0 ? out : -out) } : { x: at + (ry > 0 ? out : -out), z: (p + q) / 2 };
        b.box(q - p, h, d, { ...at2, y: yy, ry, mat: 'dougong', tint, plain: true, ...o });
      };
      bar(0.09, 0.3, y, 0, 0.15, QING);
      bar(0.1, 0.08, yF, BR_OUT, BR_OUT + 0.12, QING);
      const [p, q] = [ext(t0, BR_OUT + 0.18), ext(t1, BR_OUT + 0.18)];
      put(heng, (p + q) / 2, BR_OUT, { y: yF + 0.2, sx: q - p, sy: 0.1, sz: 0.1, mat: 'dougong', tint: LV });
    }
    for (let i = 0; i < cuts.length; i++) {
      const w = i ? cuts[i] - cuts[i - 1] : 0;
      const m = i ? Math.max(1, Math.round(w / 0.83)) : 1; // 攒当：十一斗口上下，柱头正对一攒
      for (let k = 1; k <= m; k++) {
        const t = i ? cuts[i - 1] + (w * k) / m : cuts[0];
        if (Math.abs(t) < gap) continue;
        put(g[n++ % 2], t, 0, { y: y1, sy, mat: 'dougongC' });
      }
    }
  }
  if (!corners) return;
  const [xs, zs] = [rows[0][0], rows[2][0]];
  for (const sx of [0, 1]) for (const sz of [0, 1]) b.add(g[0], { x: sx ? xs[xs.length - 1] : xs[0], y: y1, z: sz ? zs[zs.length - 1] : zs[0], ry: Math.atan2(sx ? 1 : -1, sz ? 1 : -1), sy, sz: 1.41, mat: 'dougongC', ...o });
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
  bayBand(b, G, xs, [z1, z0], beamH, colR * 0.62, { y: yBeam, mat: 'caihua', ...opt, order: 0.6 }, (run) => run === 0);
  const slab = (e, h, y, order) => {
    const t = ring + 0.17 + e;
    b.box((R + e) * 2, h, t, { y, z: z1 - e + t / 2, mat: 'wood', plain: true, ...opt, order, noShadow: true });
    for (const s of [-1, 1]) b.box(R - w1 - 0.18 + e, h, d - t + e, { x: s * (w1 + 0.18 + (R - w1 - 0.18 + e) / 2), y, z: (z0 + z1 - e + t) / 2, mat: 'wood', plain: true, ...opt, order, noShadow: true });
  };
  slab(0.1, beamH, yBeam, 0.6);
  const yBr = yBeam + beamH;
  const y = yBr + 0.36;
  // 小歇山顶：北坡的檐口和大殿齐平，南坡钻进大殿的瓦面底下
  const rw = (R + over) * 2;
  const zE = z1 - over;
  const zF = z0 + 1.1;
  const rd = zF - zE;
  const rise = rd * 0.5 * 0.62;
  const eaveY = y + 0.55 + 0.3 - over * 0.33;
  slab(-0.02, eaveSeal(eaveY - yBr, rise, rd, over + 0.02), yBr, 0.65);
  bracketRows(b, G, opt, { y: yBr, top: eaveY + soffitAt(over - BR_OUT - 0.1, rise, rd, true), corners: false, rows: [[xs, z1, Math.PI, 0], [[z1, z0 - 0.6], R, Math.PI / 2, 0], [[z1, z0 - 0.6], -R, -Math.PI / 2, 0]] });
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
 * 额枋彩画：一个开间一幅，正对着柱子分间（相邻两间一青一绿交替：贴图横向两半各一幅）。每幅一块单位面片，按开间的宽缩放。
 * xs、zs 是柱网；off 是彩画面离柱中线往外的距离；at 是标高、材质这些；
 * skip(第几面, 这一段的中点) 返回真就空着不画（面：0 南 1 东 2 北 3 西）
 */
function bayBand(b, G, xs, zs, h, off, at, skip) {
  const [x0, x1] = [xs[0] - off, xs[xs.length - 1] + off];
  const [z0, z1] = [zs[0] - off, zs[zs.length - 1] + off];
  // 四面各沿柱网分段：[面片的朝向, 这一段的中点放在哪儿, 每一段的分界]
  const runs = [
    [0, (t) => ({ x: t, z: z1 }), [x0, ...xs.slice(1, -1), x1]], // 南面，由西往东
    [Math.PI / 2, (t) => ({ x: x1, z: t }), [z1, ...zs.slice(1, -1).reverse(), z0]], // 东面，由南往北
    [Math.PI, (t) => ({ x: t, z: z0 }), [x1, ...xs.slice(1, -1).reverse(), x0]], // 北面，由东往西
    [-Math.PI / 2, (t) => ({ x: x0, z: t }), [z0, ...zs.slice(1, -1), z1]], // 西面，由北往南
  ];
  for (const [r, [ry, pos, cuts]] of runs.entries()) {
    for (let k = 0; k < cuts.length - 1; k++) {
      const mid = (cuts[k] + cuts[k + 1]) / 2;
      if (skip?.(r, mid)) continue;
      const quad = G(`jz-band-${k % 2}`, () => {
        const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + (k % 2)) * 0.5);
        return g;
      });
      b.add(quad, { ...pos(mid), ry, sx: Math.abs(cuts[k + 1] - cuts[k]), sy: h, ...at });
    }
  }
}

/** 单独一根画了彩画的枋子（牌楼上的）：前后两面各画满一间的彩画（贴图横向半幅）；alt 换另一种地色 */
export function paintedBeam(w, h, d, alt = false) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, h / 2, 0);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + (alt ? 0.5 : 0));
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
        for (const s of [-1, 1]) c.box(0.34, 0.2, Math.hypot(n * run, h), { x: s * (st.w / 2 + 0.17), y: h / 2 - 0.14, z: (n * run) / 2, rx: Math.atan2(h, n * run), mat: 'stone', plain: true, ...opt, order: 0.03 });
      });
    });
  }
}

/** 柱础：按柱子的半径缩放 */
/** 单位柱子：下头半径 1、高 1、略收分。远处换成六边的：真差在柱粗上（粗二十厘米、差不到两厘米），可判断远近用的是最长的一边（柱高四米），所以误差照高折算 */
export const colUnit = (pieces) => pieces.geo('jz-col-unit', () => {
  const g = new THREE.CylinderGeometry(0.94, 1, 1, 14, 1, true).translate(0, 0.5, 0);
  const far = new THREE.CylinderGeometry(0.99, 1.05, 1, 6, 1, true); // 登记时会移到自身中心，这一份直接就是居中的
  const p = far.attributes.position;
  far.setAttribute('aH', new THREE.BufferAttribute(Float32Array.from({ length: p.count }, (_, i) => p.getY(i) + 0.5), 1));
  g.userData.far = { geo: [far], errs: [0, 0.0046] };
  return g;
});
export const colBase = (pieces) => pieces.geo('jz-colbase-unit', () => lathe([[1.9, 0], [1.9, 0.05], [1.25, 0.14], [0.95, 0.17]], 14));

/**
 * 腰檐：整个落在 |x| < x1、|z| < z1 里的三角形去掉（上头那层楼的平坐压着，看不见；原来一座楼的下檐有七成瓦是白画的）。
 * 顺着楼身穿进去的正脊，跨在边上的那一段收到边上为止 —— 敞着的楼层（上下天光）里不露脊头
 */
function dropUnder(g, [x1, z1]) {
  const P = g.attributes.position;
  const inside = (i) => Math.abs(P.getX(i)) < x1 && Math.abs(P.getZ(i)) < z1;
  const from = g.index.array;
  const keep = [];
  for (let i = 0; i < from.length; i += 3) if (!(inside(from[i]) && inside(from[i + 1]) && inside(from[i + 2]))) keep.push(from[i], from[i + 1], from[i + 2]);
  for (let i = 0; i < keep.length; i += 3) {
    const t = keep.slice(i, i + 3);
    if (!t.every((k) => Math.abs(P.getZ(k)) < z1)) continue;
    for (const k of t) if (inside(k)) P.setX(k, Math.sign(P.getX(t.find((q) => !inside(q)) ?? k)) * x1);
  }
  g.setIndex(new THREE.BufferAttribute(new from.constructor(keep), 1));
  return g;
}

/** 两座一样的屋顶转九十度十字相交：瓦面上埋在另一座肚子里的三角形去掉（看不见，却占了一小半） */
function dropBuried({ tiles, surf }, { w, d }) {
  const P = tiles.attributes.position;
  const under = (i) => Math.abs(P.getZ(i)) < w / 2 && Math.abs(P.getX(i)) < d / 2 && P.getY(i) < surf(P.getZ(i), P.getX(i)).y - 0.15;
  const from = tiles.index.array;
  const keep = [];
  for (let i = 0; i < from.length; i += 3) if (!(under(from[i]) && under(from[i + 1]) && under(from[i + 2]))) keep.push(from[i], from[i + 1], from[i + 2]);
  tiles.setIndex(new THREE.BufferAttribute(new from.constructor(keep), 1));
  return tiles;
}

/** 摆一座歇山小屋顶：spec 给 chineseRoof；at 是檐口正中的位置；mat 瓦、ridgeMat 脊；cross 是十字脊里的一座 */
export function roofOn(b, pieces, spec, { mat = 'tileYellow', ridgeMat = 'glazeYellow', group = 'jz', cross = false, ...at }) {
  const key = 'jz-roofon-' + Object.values(spec).join('-') + (cross ? '-x' : '');
  let R = null;
  const G = (k) => pieces.geo(`${key}-${k[0]}`, () => {
    R ||= chineseRoof({ type: 'xieshan', juanpeng: false, seed: 9, ...spec });
    return cross && k === 'tiles' ? dropBuried(R, spec) : R[k];
  });
  const o = { ...at, group: group + '-roof' };
  b.add(G('tiles'), { ...o, mat });
  b.add(G('ridges'), { ...o, mat: ridgeMat });
  b.add(G('soffit'), { ...o, mat: 'soffit', noShadow: true });
  b.add(G('gable'), { ...o, mat: 'wood' });
}

/** 一段院墙：沿 (x0,z0)-(x1,z1)，高 h；白粉墙身、青砖下碱、灰瓦墙帽。mat 可换成虎皮石；y 给了就从那么高起（门洞上头的一段，没有下碱） */
export function yardWall(b, pieces, x0, z0, x1, z1, { h = 2.6, mat = 'whitewash', group = 'jz', t = 0.42, fate = 'rise', capMat = 'tileGrey', y = 0 } = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 0.2) return;
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  const opt = { group, fate };
  b.at({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry }, (c) => {
    if (y) c.box(len, h - y, t, { y, mat, plain: true, ...opt, order: 0.3 });
    else if (mat === 'brick' || mat === 'rubbleWall') {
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
    if (capMat !== 'tileYellow') {
      c.add(cap, { y: h, sx: len, sz: Math.max(1, t / 0.42), mat: capMat, ...opt, order: 0.9 });
      return;
    }
    // 宫墙的黄琉璃墙帽：两坡瓦垄，三米上下一段接起来；底下一道檐砖，瓦里头是实的
    const d = t + 0.56;
    let R = null;
    const G = (k) => pieces.geo(`jz-wallcap-${t}-${k[0]}`, () => (R ||= chineseRoof({ w: 3, d, rise: 0.4, type: 'gable', ends: false, tile: 0.3, rows: 2, lip: 0.05, seed: 5 }))[k]);
    const n = Math.max(1, Math.round(len / 3));
    for (let i = 0; i < n; i++) {
      const at = { x: -len / 2 + ((i + 0.5) * len) / n, y: h + 0.14, sx: len / n / 3, ...opt, order: 0.9 };
      c.add(G('tiles'), { ...at, mat: capMat });
      c.add(G('ridges'), { ...at, mat: 'glazeYellow' });
    }
    c.box(len, 0.13, t + 0.3, { y: h, mat: 'glazeBrick', plain: true, ...opt, order: 0.85 });
    c.add(cap, { y: h + 0.12, sx: len - 0.02, sy: 1.02, sz: (d - 0.08) / 0.727, mat: 'paintYellow', ...opt, order: 0.88 });
  });
}

/** 不出斗栱的檐枋、牌楼斗栱层用的绿（dougong 这个材质本身是白的，颜色由每件给） */
export const LV = new THREE.Color(0.06, 0.3, 0.2);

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
      // 檐枋：一间一幅苏式彩画
      for (let i = 0; i < n; i++) c.add(pieces.geo(`jz-lang-fang-${i % 2}`, () => paintedBeam(1, 0.28, 0.12, i % 2 === 1)), { x: -len / 2 + (i + 0.5) * L, y: 0.3 + colH - 0.34, z: (s * w) / 2, sx: L, mat: 'caihuaSu', ...opt, noShadow: true });
      c.box(len, 0.06, 0.07, { y: 0.3 + 0.5, z: (s * w) / 2, mat: 'wood', plain: true, ...opt, noShadow: true }); // 坐凳
    }
    const ey = 0.3 + colH + 0.1 - 0.3;
    // 两头：一道随着坡的红博风板，上面压一溜灰瓦收边，板上钉梅花钉
    const band = (y0, y1, d) => () => {
      const { H } = RR();
      const hd = (w + 1.5) / 2;
      const up = [];
      const low = [];
      for (let k = 0; k <= 16; k++) {
        const z = -hd + (k / 16) * hd * 2;
        const y = H(1 - Math.abs(z) / hd);
        up.push([z, y + y1]);
        low.unshift([z, y + y0]);
      }
      const g = new THREE.ExtrudeGeometry(new THREE.Shape([...up, ...low].map((q) => new THREE.Vector2(...q))), { depth: d, bevelEnabled: false });
      g.rotateY(Math.PI / 2); // 轮廓的 x → -z：前后对称，无妨
      g.deleteAttribute('uv');
      return g;
    };
    const wk = w.toFixed(1); // 廊子有宽有窄，板跟着屋面的进深走
    const gEnd = pieces.geo(`jz-lang-end-${wk}`, band(-0.21, 0.01, 0.06));
    const gCap = pieces.geo(`jz-lang-cap-${wk}`, band(0.01, 0.1, 0.13));
    const gNail = pieces.geo(`jz-lang-nail-${wk}`, () => {
      const { H } = RR();
      const hd = (w + 1.5) / 2;
      const parts = [];
      for (const t of [-0.72, -0.28, 0.28, 0.72]) for (const [i, j] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const s = new THREE.SphereGeometry(0.017, 6, 4);
        s.translate(0, H(1 - Math.abs(t)) - 0.1 + i * 0.042, t * hd + j * 0.042);
        parts.push(s);
      }
      return merge(parts);
    });
    for (const s of [-1, 1]) {
      c.add(gEnd, { x: (s * len) / 2 - (s < 0 ? 0.06 : 0), y: ey, mat: 'wood', ...ropt, noShadow: true });
      c.add(gCap, { x: (s * len) / 2 - (s < 0 ? 0.1 : 0.03), y: ey, mat: 'tileGrey', ...ropt, noShadow: true });
      c.add(gNail, { x: (s * len) / 2 + s * 0.062, y: ey, mat: 'gold', ...ropt, noShadow: true });
    }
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
