import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { interiorKit } from '../interior.js';
import { CARVE, carveUv, TEXTS } from '../../materials/zdroom.js';

/**
 * 正大光明殿的室内。圆明园中式殿宇里，室内记得最清楚的一座：
 *
 *  【文献】《日下旧闻考》卷八十："正大光明殿七楹"；内聯"心天之心而宵衣旰食，樂民之樂以和性怡情"（雍正御书）、
 *         "遹求寧觀成，無遠弗屆；以對時育物，有那其居"（乾隆御书）；"東壁懸御書《周書·無逸》篇，西壁懸《豳風圖》"；"正大光明"额雍正御题
 *  【目击】1793 年马戛尔尼使团在殿里摆礼品：
 *         Barrow《Travels in China》：长 110 尺、宽 42 尺、高 20 尺（英尺）；灰色大理石地面方格相间；天花画着圆、方和多边形，颜色很多；
 *           宝座在凹进去的一间里，全是木头，像桃花心木，雕工极细，不华丽；"正大光明"匾，底下一个菱形的"福"字；宝座两旁一对乌木杆的雉羽扇；
 *           窗糊大张的油纸；殿里仅有的家具：一对铜鼓、两幅大画、两对古青花瓶、几册写本、一端桌上一架伦敦 George Clarke 造的老音乐钟（镶水晶和彩石）
 *         Barrow 的平面（Staunton 书图册第 21 图，带英尺比例尺）：厅中间没有柱子；后墙凸出三间，宝座的地平在正中，宽五米一、伸出来五米多；
 *           东西两山墙根各一条 0.8 × 8.7 米的长条
 *         Alexander 的版画（同书卷二 129 页）：屏风中间高、两翼一级级矮下来往前围；地平正面三道台阶带栏板；一高一矮两对几，矮几上是带盖的炉；
 *           "福"字坐在屏风帽顶上、额又压在"福"字上头；额是黑地金字（他自己记的）；地平左右各一段矮栏板；羽扇是蛋形的一大蓬
 *  【推定】宝座本身的样子（1793 年罩着布）；地平高（六级台阶，九十公分）；墙面裱白纸；天花的具体图案和梁枋彩画；山墙根的长条当长案；
 *         坐褥；殿里没有画出来的地方有没有铺毡（版画上地平、台阶都是光木头，所以不铺）；哪副对联在里、哪副在外；《无逸》《豳风图》的尺寸；《豳风图》画的什么（自拟）；铜鼓、花瓶、写本、钟各摆在哪儿；字是楷体排的，不是御笔的摹本
 *  没做：1793 年才摆进来的天文仪器、玻璃吊灯、地球仪那一批；殿里原有的灯（没查到）；地平两侧的台阶
 */
export const ZD_FLOOR = 1.53; // 殿内地面的标高
const F = ZD_FLOOR;
const HX = 16.42; // 里墙面
const ZS = 6.24;
const ZN = -6.19;
const AX = 5.99; // 后面凸出去的三间
const ZB = -9.39;
const TOP = 6.1; // 天花离地（Barrow：二十英尺）
const ATOP = 5.5;
const COLS = [-16.625, -12.225, -7.425, -2.625, 2.625, 7.425, 12.225, 16.625];
const DAIS = 0.9;
const C = (r, g, b) => new THREE.Color(r, g, b);
const mg = (list) => mergeGeometries(list.some((g) => !g.index) ? list.map((g) => (g.index ? g.toNonIndexed() : g)) : list, false);
const lathe = (pts, seg = 24) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(p[0], p[1]))).getPoints(40).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y)), seg);
const bare = (g) => {
  g.deleteAttribute('uv');
  return g;
};

export function zhengdaRoom(b, pieces) {
  const G = (k, f) => pieces.geo('zdr-' + k, f);
  const base = { group: 'zdin', fate: 'rise', region: 'zdIn', inside: true, noShadow: true, plain: true, mat: 'zdRed' };
  const kit = interiorKit(pieces, 'zdin', 'zdIn');
  const blob = (bb, x, z, w, d, y = F) => bb.add(kit.blob, { ...kit.base, mat: 'inShade', x, y: y + 0.012, z, sx: w, sz: d });

  // 坐褥、靠枕：借西洋楼那几个形，贴图坐标按平面位置重铺（织锦的团花约十几公分一朵）
  const silk = (key, ref, k) =>
    G('silk-' + key, () => {
      const g = ref.geometry.clone().translate(ref.center.x, ref.center.y, ref.center.z);
      g.deleteAttribute('aH');
      const p = g.attributes.position;
      const uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) {
        uv[i * 2] = p.getX(i) * k[0];
        uv[i * 2 + 1] = (p.getZ(i) + p.getY(i) * 0.12) * k[1];
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      return g;
    });
  const gSeat = silk('seat', kit.pad, [2.4, 1.6]);
  const gCushion = silk('cushion', kit.pad, [1, 0.9]);
  const gBolster = G('bolster', () => {
    const g = new THREE.LatheGeometry([[0, -0.345], [0.05, -0.342], [0.08, -0.328], [0.09, -0.3], [0.09, 0.3], [0.08, 0.328], [0.05, 0.342], [0, 0.345]].map((p) => new THREE.Vector2(p[0], p[1])), 28);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) g.attributes.uv.setY(i, p.getY(i) * 1.7);
    return g.rotateX(Math.PI / 2);
  });
  // 竖着的一片（朝 +z，单位大小），uv 取贴图的 [u0, v0, u1, v1]
  const quad = (key, [u0, v0, u1, v1]) =>
    G('q-' + key, () => {
      const g = new THREE.PlaneGeometry(1, 1);
      const uv = g.attributes.uv;
      for (let i = 0; i < 4; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
      return g;
    });
  // 平铺一张循环贴图的大片：w × h 米，一个循环 su × sv 米；kind v 竖 | h 朝上 | c 朝下
  const sheet = (w, h, su, sv, kind = 'v', ou = 0, ov = 0) =>
    G(`s-${w.toFixed(2)}-${h.toFixed(2)}-${su}-${kind}-${ou}-${ov}`, () => {
      const g = new THREE.PlaneGeometry(w, h);
      const p = g.attributes.position;
      for (let i = 0; i < 4; i++) g.attributes.uv.setXY(i, p.getX(i) / su + ou, p.getY(i) / sv + ov);
      if (kind === 'h') g.rotateX(-Math.PI / 2);
      if (kind === 'c') g.rotateX(Math.PI / 2);
      g.userData.whole = true;
      return g;
    });

  pieces.hall(b.M, { x0: -HX, x1: HX, y: F, h: TOP, z0: ZN, z1: ZS });
  pieces.hall(b.M, { x0: -AX, x1: AX, y: F, h: ATOP, z0: ZB, z1: ZN });

  // ---------- 地面、天花 ----------
  const midZ = (ZS + ZN) / 2;
  b.add(sheet(HX * 2, ZS - ZN, 0.9, 0.9, 'h', 0.25, 0.1), { ...base, y: F, z: midZ, mat: 'zdFloor' });
  b.add(sheet(AX * 2, ZN - ZB, 0.9, 0.9, 'h', 0.25, 0.1 + (ZS - ZB) / 1.8), { ...base, y: F, z: (ZN + ZB) / 2, mat: 'zdFloor' });
  b.box(2.4, 0.03, 0.4, { ...base, y: F - 0.02, z: ZS + 0.12, mat: 'zdStone' });
  const ceil = (w, d, y, z) => {
    const nx = Math.round(w / 0.8);
    const nz = Math.round(d / 0.8);
    b.add(sheet(w, d, w / nx, d / nz, 'c', nx % 2 ? 0.5 : 0, nz % 2 ? 0.5 : 0), { ...base, y, z, mat: 'zdCeil' });
    // 支条：一格一格的木条，两边描金
    const o = { ...base, mat: 'zdPlain', tint: C(0.07, 0.135, 0.098) };
    for (let i = 0; i <= nx; i++) b.box(0.085, 0.07, d, { ...o, x: -w / 2 + (i / nx) * w, y: y - 0.07, z });
    for (let i = 0; i <= nz; i++) b.box(w, 0.07, 0.085, { ...o, y: y - 0.07, z: z - d / 2 + (i / nz) * d });
    for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) b.box(0.012, 0.008, d, { ...base, mat: 'zdGold', x: -w / 2 + (i / nx) * w + s * 0.036, y: y - 0.074, z });
  };
  ceil(HX * 2, ZS - ZN, F + TOP, midZ);
  ceil(AX * 2, ZN - ZB, F + ATOP, (ZN + ZB) / 2);

  // ---------- 墙：下面一道石脚，上面裱白纸 ----------
  const wall = (x0, z0, x1, z1, h) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    b.at({ x: (x0 + x1) / 2, y: F, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) }, (c) => {
      c.add(sheet(len, h, 1.1, 1.1), { ...base, y: h / 2, mat: 'zdWall' });
      c.box(len, 0.24, 0.07, { ...base, z: 0.035, mat: 'zdStone' });
      c.box(len, 0.05, 0.09, { ...base, y: 0.24, z: 0.045, mat: 'zdDark' });
    });
  };
  wall(-HX, ZN, -AX, ZN, TOP);
  wall(AX, ZN, HX, ZN, TOP);
  wall(-HX, ZS, -HX, ZN, TOP);
  wall(HX, ZN, HX, ZS, TOP);
  wall(-AX, ZB, AX, ZB, ATOP);
  wall(-AX, ZN, -AX, ZB, ATOP);
  wall(AX, ZB, AX, ZN, ATOP);
  b.add(sheet(HX * 2, TOP - 4.5, 1.1, 1.1), { ...base, y: F + (TOP + 4.5) / 2, z: ZS + 0.03, ry: Math.PI, mat: 'zdWall' }); // 南墙：只有门窗上头这一条

  // ---------- 柱：墙里露出半根，凹间口上四根整的 ----------
  const gHalf = G('half-col', () => bare(new THREE.CylinderGeometry(1, 1, 1, 18, 1, true, -Math.PI / 2, Math.PI).translate(0, 0.5, 0)));
  const gFull = G('col', () => bare(new THREE.CylinderGeometry(0.97, 1, 1, 28, 1, true).translate(0, 0.5, 0)));
  const prof = [[0, 0], [1.75, 0], [1.75, 0.04], [1.5, 0.07], [1.22, 0.13], [1.12, 0.17], [0, 0.17]].map((p) => new THREE.Vector2(p[0], p[1]));
  const gBaseH = G('half-base', () => bare(new THREE.LatheGeometry(prof, 18, -Math.PI / 2, Math.PI)));
  const gBaseF = G('base', () => bare(new THREE.LatheGeometry(prof, 28)));
  const R = 0.3;
  const half = (x, z, ry, h = TOP) => {
    b.add(gHalf, { ...base, x, y: F + 0.15, z, ry, sx: R, sz: R, sy: h - 0.15 });
    b.add(gBaseH, { ...base, x, y: F, z, ry, sx: R, sz: R, mat: 'zdStone' });
  };
  for (const x of COLS) {
    half(Math.max(-HX + 0.05, Math.min(HX - 0.05, x)), ZS + 0.12, Math.PI);
    if (Math.abs(x) > 7) half(Math.max(-HX + 0.05, Math.min(HX - 0.05, x)), ZN - 0.12, 0);
  }
  for (const s of [-1, 1]) for (const z of [-2.135, 2.135]) half(s * (HX + 0.12), z, -s * Math.PI / 2);
  const MOUTH = [-AX + 0.06, -2.92, 2.92, AX - 0.06];
  for (const x of MOUTH) {
    b.add(gFull, { ...base, x, y: F + 0.15, z: ZN - 0.12, sx: R, sz: R, sy: TOP - 0.15 });
    b.add(gBaseF, { ...base, x, y: F, z: ZN - 0.12, sx: R, sz: R, mat: 'zdStone' });
    blob(b, x, ZN - 0.1, 1.7, 1.6);
  }

  // ---------- 梁枋：贴着彩画。(x, z) 是这一段正中，朝 ry 的一面和底面看得见；both 两面都画 ----------
  const paint = [0, 1].map((k) => quad('paint' + k, [k * 0.5, 0, k * 0.5 + 0.5, 1]));
  let turn = 0;
  const beam = (x, z, ry, len, y, h, d, both = false) =>
    b.at({ x, y: F + y, z, ry }, (c) => {
      const k = turn++ % 2;
      c.add(paint[k], { ...base, y: h / 2, z: d / 2 + 0.002, sx: len, sy: h, mat: 'zdPaint' });
      if (both) {
        c.add(paint[k], { ...base, y: h / 2, z: -d / 2 - 0.002, ry: Math.PI, sx: len, sy: h, mat: 'zdPaint' });
        c.add(sheet(len, d - 0.05, len / Math.round(len / 0.6), d - 0.05, 'c', 0, 0.5), { ...base, y: -0.003, mat: 'zdBeam' });
      }
      c.box(len, h - 0.004, d, { ...base, y: 0.002, mat: 'zdPlain', tint: C(0.065, 0.13, 0.095) });
      for (const s of [-1, 1]) c.box(len, 0.014, 0.012, { ...base, y: 0, z: s * (d / 2 - 0.02), mat: 'zdGold' });
    });
  const spans = (list) => list.slice(0, -1).map((a, i) => [(a + list[i + 1]) / 2, list[i + 1] - a]);
  for (const [x, w] of spans(COLS)) {
    beam(x, ZS + 0.02, Math.PI, w, 4.52, 0.5, 0.3);
    beam(x, ZS + 0.02, Math.PI, w, 5.62, 0.48, 0.3);
    b.box(w, 0.62, 0.1, { ...base, x, y: F + 5.01, z: ZS + 0.02 });
    if (Math.abs(x) > 7) {
      beam(x, ZN - 0.02, 0, w, 5.62, 0.48, 0.3);
      beam(x, ZN - 0.02, 0, w, 4.72, 0.4, 0.26);
    }
  }
  for (const s of [-1, 1]) for (const [z, w] of spans([ZN, -2.135, 2.135, ZS])) {
    beam(s * (HX + 0.02), z, -s * Math.PI / 2, w, 5.62, 0.48, 0.3);
    beam(s * (HX + 0.02), z, -s * Math.PI / 2, w, 4.72, 0.4, 0.26);
  }
  for (const x of COLS.slice(1, -1)) for (const s of [-1, 1]) beam(x, midZ + (s * (ZS - ZN)) / 4, Math.PI / 2, (ZS - ZN) / 2, 5.66, 0.44, 0.34, true);
  for (const [x, w] of spans([-7.425, ...MOUTH.slice(1, 3), 7.425])) {
    beam(x, ZN - 0.12, 0, w, 5.62, 0.48, 0.34, true);
    b.box(w, 0.24, 0.14, { ...base, x, y: F + 5.38, z: ZN - 0.12 });
    beam(x, ZN - 0.12, 0, w, 4.86, 0.52, 0.32, true);
  }
  for (const [x, w] of spans([-AX, -2.92, 2.92, AX])) beam(x, ZB - 0.02, 0, w, 5.04, 0.42, 0.26);

  // ---------- 南面：七间隔扇，棂花衬着窗纸；当中一间当中两扇朝里敞着 ----------
  const LW = 1.2;
  const LH = 4.42;
  // 一扇：两根边梃、几道抹头、下面一块裙板、上面的棂花。原点在脚下正中，+z 朝看的人；two 两面都做
  const leaf = (c, w, two = false) => {
    const o = { ...base, plain: false };
    for (const s of [-1, 1]) c.box(0.075, LH, 0.07, { ...o, x: s * (w / 2 - 0.0375) });
    for (const [y, h] of [[0, 0.1], [0.96, 0.07], [1.24, 0.08], [3.62, 0.07], [LH - 0.09, 0.09]]) c.box(w - 0.15, h, 0.066, { ...o, y });
    for (const s of two ? [1, -1] : [1]) {
      const f = { ...base, z: s * 0.012, ry: s > 0 ? 0 : Math.PI };
      c.box(w - 0.15, 0.88, 0.024, { ...base, y: 0.09, z: 0 });
      c.box(w - 0.34, 0.66, 0.012, { ...base, y: 0.2, z: s * 0.018, plain: false }); // 裙板上一块起鼓的心
      c.box(w - 0.15, 0.24, 0.024, { ...base, y: 1.01 });
      const lat = (y0, y1) => c.add(sheet(w - 0.15, y1 - y0, (w - 0.15) / 6, 0.13, 'v', 0), { ...f, y: (y0 + y1) / 2, mat: 'zdPaper' });
      lat(1.3, 3.63);
      lat(3.68, LH - 0.08);
      // 边梃和裙板上的描金线
      for (const [yy, hh] of [[0.17, 0.72]]) {
        for (const q of [-1, 1]) c.box(0.008, hh, 0.006, { ...base, x: q * (w / 2 - 0.14), y: yy, z: s * 0.016, mat: 'zdGold' });
        for (const e of [yy, yy + hh]) c.box(w - 0.28, 0.008, 0.006, { ...base, y: e, z: s * 0.016, mat: 'zdGold' });
      }
    }
  };
  COLS.slice(0, -1).forEach((x0, i) => {
    const xc = (x0 + COLS[i + 1]) / 2;
    const w = COLS[i + 1] - x0 - 0.42;
    b.box(w, 0.1, 0.16, { ...base, x: xc, y: F, z: ZS + 0.06 });
    b.box(w, 0.12, 0.14, { ...base, x: xc, y: F + 4.42, z: ZS + 0.02 });
    for (let k = 0; k < 4; k++) {
      const x = xc + (k - 1.5) * (w / 4);
      if (i === 3 && (k === 1 || k === 2)) continue;
      b.at({ x, y: F + 0.02, z: ZS + 0.02, ry: Math.PI }, (c) => leaf(c, w / 4 - 0.015));
    }
  });
  for (const s of [-1, 1]) b.at({ x: s * LW, y: F + 0.05, z: ZS - LW / 2 - 0.03, ry: Math.PI / 2 }, (c) => leaf(c, LW - 0.02, true));
  // 从院子里远远看过来：门洞里只见一团暗（室内的构件离远了整批不画），走近了自己化开。比门洞宽一圈，斜着看也露不出墙芯。不算室内构件，一直都在
  b.box(LW * 2 + 1.4, 4.9, 0.02, { group: 'zdin', fate: 'rise', region: 'zd', noShadow: true, plain: true, mat: 'zdDusk', y: F, z: ZS - 0.25 });

  // ---------- 地平：九十公分高，正面三道六级的台阶，各夹着栏板 ----------
  const DW = 2.53;
  const ZF = -5.05; // 地平的前沿
  const carveQ = { A: quad('ca', carveUv(CARVE.A)), B: quad('cb', carveUv(CARVE.B)), C: quad('cc', carveUv(CARVE.C)), D: quad('cd', carveUv(CARVE.D)) };
  const cv = { ...base, mat: 'zdCarve' };
  const dk = { ...base, mat: 'zdDark' };
  b.box(DW * 2, DAIS - 0.05, ZF - ZB, { ...dk, y: F, z: (ZF + ZB) / 2 });
  b.box(DW * 2 + 0.08, 0.05, ZF - ZB + 0.04, { ...dk, y: F + DAIS - 0.05, z: (ZF + ZB) / 2 + 0.02, plain: false, tint: C(1.8, 1.8, 1.8) }); // 踩了几十年的板面，比屏风浅
  for (const s of [-1, 1]) {
    // 两侧的板：一溜横条花板
    for (let k = 0; k < 4; k++) b.add(carveQ.C, { ...cv, x: s * (DW + 0.003), y: F + 0.44, z: ZF - 0.55 - k * 1.06, ry: s * Math.PI / 2, sx: 1.0, sy: 0.4 });
  }
  const FLIGHTS = [[-1.72, 1.0], [0, 1.1], [1.72, 1.0]];
  const TREAD = 0.2;
  const RUN = TREAD * 6;
  const gRake = G('rake', () => {
    // 斜的栏板：后高前低，顺着台阶下来（版画上是整块的板）
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(RUN, 0);
    sh.lineTo(RUN, 0.62);
    sh.lineTo(0, DAIS + 0.5);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 });
    return bare(g.translate(0, 0, -0.025).rotateY(-Math.PI / 2));
  });
  const gRail = G('rake-rail', () => {
    const a = Math.atan2(DAIS + 0.5 - 0.62, RUN);
    return bare(new THREE.BoxGeometry(0.085, 0.05, RUN / Math.cos(a) + 0.03).rotateX(a).translate(0, (DAIS + 0.5 + 0.62) / 2 + 0.01, RUN / 2));
  });
  const gRakeC = G('rake-carve', () => {
    // 栏板上的花：平行四边形的一片，跟着板子斜下来
    const g = new THREE.PlaneGeometry(1, 1);
    const [u0, v0, u1, v1] = carveUv(CARVE.B);
    const p = g.attributes.position;
    for (let i = 0; i < 4; i++) {
      const t = p.getX(i) + 0.5;
      const q = p.getY(i) + 0.5;
      const z = 0.1 + t * (RUN - 0.2);
      const top = DAIS + 0.5 - (z / RUN) * (DAIS + 0.5 - 0.62) - 0.09;
      p.setXYZ(i, 0, top - (1 - q) * 0.44, z);
      g.attributes.uv.setXY(i, u0 + t * (u1 - u0), v0 + q * (v1 - v0));
    }
    g.setIndex([0, 1, 2, 2, 1, 3]);
    g.computeVertexNormals();
    return g;
  });
  const gKnob = G('knob', () => bare(new THREE.SphereGeometry(0.052, 14, 10).scale(1, 1.15, 1)));
  const gBud = G('bud', () => bare(lathe([[0, -0.05], [0.036, -0.05], [0.04, -0.035], [0.024, -0.022], [0.03, -0.01], [0.044, 0.012], [0.046, 0.036], [0.034, 0.066], [0.015, 0.088], [0.012, 0.096], [0, 0.104]], 16)));
  for (const [x, w] of FLIGHTS) {
    b.at({ x, y: F, z: ZF }, (c) => {
      for (let i = 0; i < 5; i++) {
        const h = (DAIS * (5 - i)) / 6;
        c.box(w - 0.1, h - 0.03, TREAD, { ...dk, z: TREAD * (i + 0.5) });
        c.box(w - 0.1, 0.03, TREAD + 0.03, { ...dk, y: h - 0.03, z: TREAD * (i + 0.5) + 0.015, plain: false, tint: C(1.5, 1.45, 1.4) });
      }
      for (const s of [-1, 1]) {
        const rx = s * (w / 2 - 0.02);
        c.add(gRake, { ...dk, x: rx });
        c.add(gRail, { ...dk, x: rx, tint: C(1.4, 1.35, 1.3) });
        for (const q of [-1, 1]) c.add(gRakeC, { ...cv, x: rx + q * 0.033, mat: 'zdCarve' });
        c.box(0.09, 0.72, 0.09, { ...dk, x: rx, z: RUN + 0.03, plain: false });
        c.add(gBud, { ...dk, x: rx, y: 0.77, z: RUN + 0.03 });
        c.box(0.09, DAIS + 0.58, 0.09, { ...dk, x: rx, z: -0.02, plain: false });
        c.add(gBud, { ...dk, x: rx, y: DAIS + 0.63, z: -0.02 });
      }
      blob(c, 0, RUN * 0.7, w + 0.9, RUN + 1.1, 0);
    });
  }
  for (const s of [-1, 1]) {
    b.at({ x: s * 2.42, y: F + DAIS, z: (ZF - 6.72) / 2, ry: s * (Math.PI / 2 - 0.12) }, (c) => {
      const w = 1.62;
      c.box(w, 0.05, 0.07, { ...dk, y: 0.5, plain: false });
      c.box(w, 0.05, 0.06, { ...dk, y: 0.02 });
      c.box(w, 0.46, 0.035, { ...dk, y: 0.04 });
      for (const k of [-1, 0, 1]) c.box(0.07, 0.56, 0.075, { ...dk, x: (k * (w - 0.07)) / 2, plain: false });
      for (const k of [-1, 1]) for (const q of [-1, 1]) c.add(carveQ.C, { ...cv, x: k * 0.4, y: 0.285, z: q * 0.021, ry: q > 0 ? 0 : Math.PI, sx: 0.68, sy: 0.38 });
    });
  }
  // 台阶之间露出来的地平前脸
  for (const x of [-0.89, 0.89]) b.add(carveQ.B, { ...cv, x, y: F + 0.44, z: ZF + 0.023, sx: 0.56, sy: 0.72 });
  blob(b, 0, ZF - 0.4, DW * 2 + 2.4, 3.6);

  // ---------- 屏风：不上彩的满雕硬木，中间三扇最高、顶上一道弧形的帽，两翼一级级矮下来往前围 ----------
  const Y0 = F + DAIS;
  // 一扇：w 宽，左右两头高 hl、hr；bump 是顶上那道曲线拱起多少
  const screen = (x, z, ry, w, hl, hr, bump) =>
    b.at({ x, y: Y0, z, ry }, (c) => {
      const key = `${w.toFixed(2)}-${hl.toFixed(2)}-${hr.toFixed(2)}-${bump}`;
      const top = (t) => {
        const s = t * t * (3 - 2 * t);
        return hl + (hr - hl) * s + bump * Math.sin(Math.PI * t) + 0.03 * Math.sin(Math.PI * 2 * t) * Math.sign(hr - hl || 1);
      };
      const N = 18;
      c.add(G('scr-' + key, () => {
        const sh = new THREE.Shape();
        sh.moveTo(-w / 2, 0);
        sh.lineTo(w / 2, 0);
        for (let i = N; i >= 0; i--) sh.lineTo(-w / 2 + (i / N) * w, top(i / N));
        sh.closePath();
        return bare(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }).translate(0, 0, -0.03));
      }), dk);
      c.add(G('cap-' + key, () => {
        const pts = Array.from({ length: N + 1 }, (_, i) => new THREE.Vector3(-w / 2 + (i / N) * w, top(i / N), 0));
        const curve = new THREE.CatmullRomCurve3(pts);
        return bare(mg([new THREE.TubeGeometry(curve, 26, 0.045, 8), new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => p.clone().add(new THREE.Vector3(0, -0.085, 0.028)))), 26, 0.014, 6)]));
      }), { ...dk, tint: C(1.3, 1.25, 1.2) });
      const h = Math.min(hl, hr);
      const iw = w - 0.12;
      for (const s of [-1, 1]) c.box(0.06, h - 0.04, 0.085, { ...dk, x: s * (w / 2 - 0.03), z: 0.012, plain: false });
      const low = h > 1.8 ? 0.52 : 0.34;
      for (const y of [0.02, low, h - 0.17]) c.box(iw, 0.055, 0.075, { ...dk, y, z: 0.01 });
      // 底下一块方板，上头一条高板：高的整幅用，矮的裁上半截
      c.add(carveQ.B, { ...cv, y: (0.075 + low) / 2, z: 0.024, sx: iw, sy: low - 0.075 });
      const a = low + 0.055;
      const e = h - 0.17;
      const [u0, v0, u1, v1] = carveUv(CARVE.A);
      const f = Math.min(1, ((e - a) / iw) * (0.6 / 1.9) * 1.02);
      const vm = (v0 + v1) / 2;
      c.add(quad(`ca-${f.toFixed(2)}`, [u0, vm - ((v1 - v0) / 2) * f, u1, vm + ((v1 - v0) / 2) * f]), { ...cv, y: (a + e) / 2, z: 0.024, sx: iw, sy: e - a });
    });
  screen(0, -8.98, 0, 0.72, 2.62, 2.62, 0);
  const PATH = [[0.36, -8.98], [0.98, -8.98], [1.46, -8.84], [1.9, -8.52], [2.2, -8.02], [2.36, -7.4], [2.4, -6.74]];
  const TOPS = [[2.56, 2.52, 0.0], [2.44, 2.4, 0.05], [2.36, 2.14, 0.08], [1.58, 1.46, 0.05], [1.38, 1.24, 0.04], [1.14, 0.86, 0.05]];
  for (const s of [-1, 1]) {
    PATH.slice(0, -1).forEach(([xa, za], i) => {
      const [xb, zb] = PATH[i + 1];
      const al = Math.atan2(zb - za, xb - xa);
      const [ha, hb, bump] = TOPS[i];
      screen((s * (xa + xb)) / 2, (za + zb) / 2, -s * al, Math.hypot(xb - xa, zb - za) + 0.02, s > 0 ? ha : hb, s > 0 ? hb : ha, bump);
    });
  }
  // 弧形的帽：横跨中间三扇
  b.at({ y: Y0 + 2.58, z: -8.95 }, (c) => {
    const w = 1.98;
    const arc = (t) => 0.1 + 0.36 * Math.sin(Math.PI * t) ** 0.75;
    c.add(G('crest', () => {
      const sh = new THREE.Shape();
      sh.moveTo(-w / 2, -0.06);
      sh.lineTo(w / 2, -0.06);
      for (let i = 24; i >= 0; i--) sh.lineTo(-w / 2 + (i / 24) * w, arc(i / 24));
      sh.closePath();
      return bare(new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false }).translate(0, 0, -0.035));
    }), dk);
    c.add(G('crest-carve', () => {
      const [u0, v0, u1, v1] = carveUv(CARVE.D);
      const sh = new THREE.Shape();
      const k = 0.93;
      sh.moveTo((-w / 2) * k, 0);
      sh.lineTo((w / 2) * k, 0);
      for (let i = 24; i >= 0; i--) sh.lineTo((-w / 2 + (i / 24) * w) * k, arc(i / 24) - 0.05);
      sh.closePath();
      const g = new THREE.ShapeGeometry(sh);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, u0 + (p.getX(i) / (w * k) + 0.5) * (u1 - u0), v0 + (p.getY(i) / 0.42) * (v1 - v0));
      return g;
    }), { ...cv, z: 0.038 });
    c.add(G('crest-cap', () => bare(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => new THREE.Vector3(-w / 2 + (i / 24) * w, arc(i / 24), 0))), 48, 0.05, 8))), { ...dk, tint: C(1.3, 1.25, 1.2) });
    c.box(w, 0.07, 0.11, { ...dk, y: -0.09, plain: false });
  });

  // ---------- 宝座（样子是推定的：1793 年罩着布，只知道约 1.65 × 1.3 米）----------
  b.at({ y: Y0 + 0.012, z: -7.98 }, (c) => {
    c.box(1.62, 0.07, 1.12, { ...dk, plain: false });
    c.box(1.48, 0.3, 0.98, { ...dk, y: 0.07 });
    c.add(carveQ.C, { ...cv, y: 0.22, z: 0.493, sx: 1.4, sy: 0.26 });
    for (const s of [-1, 1]) c.add(carveQ.C, { ...cv, x: s * 0.743, y: 0.22, ry: s * Math.PI / 2, sx: 0.9, sy: 0.26 });
    c.box(1.66, 0.1, 1.14, { ...dk, y: 0.37, plain: false });
    c.add(gSeat, { ...base, y: 0.47, z: 0.04, sx: 1.44, sy: 0.12, sz: 0.96, mat: 'zdSilk' });
    // 三屏式的靠背，围子一级级矮下来，板心都是满雕
    const board = (x, z, ry, w, h, tall) =>
      c.at({ x, y: 0.47, z, ry }, (q) => {
        q.box(w, h, 0.05, { ...dk, plain: false });
        for (const f of [1, -1]) q.add(tall ? quad('ca-0.42', [carveUv(CARVE.A)[0], 0.38, carveUv(CARVE.A)[2], 0.72]) : carveQ.B, { ...cv, y: h / 2, z: f * 0.0265, ry: f > 0 ? 0 : Math.PI, sx: w - 0.09, sy: h - 0.1 });
        q.box(w + 0.05, 0.05, 0.085, { ...dk, y: h, plain: false, tint: C(1.3, 1.25, 1.2) });
      });
    board(0, -0.5, 0, 0.62, 0.92, true);
    for (const s of [-1, 1]) {
      board(s * 0.54, -0.5, 0, 0.44, 0.74, false);
      board(s * 0.78, -0.25, s * Math.PI / 2, 0.46, 0.5, false);
      board(s * 0.78, 0.2, s * Math.PI / 2, 0.42, 0.34, false);
      c.add(gBolster, { ...base, x: s * 0.62, y: 0.68, z: 0.02, mat: 'zdSilk' });
    }
    c.add(gCushion, { ...base, y: 0.6, z: -0.4, rx: 1.42, sx: 0.6, sy: 0.12, sz: 0.52, mat: 'zdSilk' }); // 靠背垫
    // 脚踏
    c.box(0.8, 0.05, 0.36, { ...dk, y: 0.13, z: 0.86, plain: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.box(0.06, 0.13, 0.06, { ...dk, x: sx * 0.35, z: 0.86 + sz * 0.14, plain: false });
    blob(c, 0, 0.1, 2.5, 2.1, 0.004);
  });

  // ---------- 几：一对高的在地平上、一对矮的在台阶之间的地上，矮的上头是带盖的炉 ----------
  const gStand = G('stand', () => {
    const parts = [];
    const slab = (w, h, y) => parts.push(new THREE.BoxGeometry(w, h, w).translate(0, y + h / 2, 0));
    slab(0.44, 0.045, 0.955);
    slab(0.33, 0.045, 0.91);
    slab(0.385, 0.075, 0.835);
    slab(0.4, 0.03, 0);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        // 三弯腿：肩上鼓出去，往下收进来，脚尖又翻出去
        const cur = new THREE.CatmullRomCurve3([[0.162, 0.87], [0.182, 0.78], [0.181, 0.64], [0.166, 0.42], [0.156, 0.2], [0.162, 0.07], [0.18, 0.035]].map(([r, y]) => new THREE.Vector3(sx * r, y, sz * r)));
        parts.push(new THREE.TubeGeometry(cur, 22, 0.031, 8));
      }
    }
    return bare(mg(parts));
  });
  const gBurner = G('burner', () => {
    const parts = [
      lathe([[0, 0.06], [0.07, 0.06], [0.115, 0.1], [0.125, 0.16], [0.1, 0.2], [0.085, 0.215], [0.11, 0.23], [0.11, 0.24], [0, 0.24]]),
      lathe([[0.105, 0.24], [0.1, 0.27], [0.06, 0.31], [0.03, 0.325], [0.035, 0.34], [0.05, 0.365], [0.036, 0.4], [0, 0.43]]),
      ...[0, 1, 2].map((k) => new THREE.CylinderGeometry(0.018, 0.012, 0.09, 8).translate(0.075, 0.045, 0).rotateY(k * 2.094 + 0.5)),
      ...[-1, 1].map((s) => new THREE.TorusGeometry(0.034, 0.008, 8, 16).translate(s * 0.135, 0.215, 0)),
      ...Array.from({ length: 8 }, (_, k) => new THREE.SphereGeometry(0.022, 8, 6).scale(0.6, 1.5, 0.35).translate(0, 0.285, 0.088).rotateY(k * 0.785)),
    ];
    return bare(mg(parts));
  });
  for (const s of [-1, 1]) {
    b.add(gStand, { ...dk, x: s * 1.28, y: Y0 + 0.012, z: -6.62, tint: C(1.2, 1.15, 1.1) });
    b.box(0.22, 0.05, 0.22, { ...dk, x: s * 1.28, y: Y0 + 1.012, z: -6.62, plain: false }); // 版画上高几面上只有一块方座
    blob(b, s * 1.28, -6.62, 0.9, 0.9, Y0 + 0.004);
    b.add(gStand, { ...dk, x: s * 0.89, y: F, z: -4.42, sx: 0.92, sz: 0.92, sy: 0.8, tint: C(1.2, 1.15, 1.1) });
    b.add(gBurner, { ...base, x: s * 0.89, y: F + 0.8, z: -4.42, s: 1.12, mat: 'zdBronze' });
    blob(b, s * 0.89, -4.42, 1.0, 1.0);
  }

  // ---------- 雉羽扇：乌木长杆，梨形的羽扇头 ----------
  // 扇头：照版画是蛋形的一大蓬，高约九十公分、宽四十来公分。羽毛一层层从当中的杆上斜着往外长，根上露出一截浅色的绒
  const gFan = G('fan', () => {
    const N = 7;
    const pos = [];
    const uv = [];
    const idx = [];
    const put = (y0, yaw, lean, len, wide) => {
      const [cy, sy, cl, sl] = [Math.cos(yaw), Math.sin(yaw), Math.cos(lean), Math.sin(lean)];
      const o = pos.length / 3;
      for (let j = 0; j <= N; j++) {
        const v = j / N;
        const w = wide * (0.35 + 0.65 * Math.sin(Math.min(1, v * 1.2) * 1.5708)) * Math.sqrt(Math.max(0.0004, 1 - Math.max(0, (v - 0.8) / 0.2) ** 2));
        const out = v * len * sl + 0.012;
        const up = v * len * cl - 0.05 * v * v;
        for (let i = -1; i <= 1; i++) {
          const q = i * w;
          const r = out - Math.abs(i) * w * 0.3;
          pos.push(cy * r - sy * q, y0 + up, (sy * r + cy * q) * 0.6); // 前后压扁一点
          uv.push(0.5 + i * 0.49, 0.02 + v * 0.96);
        }
      }
      for (let j = 0; j < N; j++) for (let i = 0; i < 2; i++) {
        const k = o + j * 3 + i;
        idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3);
      }
    };
    const T = 11;
    for (let t = 0; t < T; t++) {
      const u = t / (T - 1);
      const n = 12 + Math.round(5 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.2)));
      for (let i = 0; i < n; i++) {
        const k = i * 12.9898 + t * 78.233;
        const jit = Math.sin(k * 3.1) * 0.5;
        put(0.03 + u * 0.52, ((i + (t % 2) * 0.5 + jit * 0.3) / n) * Math.PI * 2, (0.98 - 0.72 * u) * (1 + jit * 0.1), 0.3 + 0.06 * Math.sin(Math.PI * Math.min(1, u * 1.1)) + 0.025 * jit, 0.05);
      }
    }
    put(0.56, 0, 0.02, 0.34, 0.05);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
  const gPole = G('pole', () => bare(new THREE.CylinderGeometry(0.019, 0.022, 1, 14).translate(0, 0.5, 0)));
  const gCollar = G('collar', () => bare(lathe([[0, 0], [0.03, 0], [0.045, 0.03], [0.03, 0.06], [0.06, 0.1], [0.05, 0.14], [0.03, 0.17], [0, 0.17]], 18)));
  for (const s of [-1, 1]) {
    b.at({ x: s * 1.22, y: Y0 + 0.012, z: -7.35 }, (c) => {
      c.box(0.3, 0.07, 0.3, { ...dk, plain: false });
      c.box(0.2, 0.09, 0.2, { ...dk, y: 0.07, plain: false });
      c.add(gPole, { ...base, y: 0.12, sy: 2.36, mat: 'zdPlain', tint: C(0.022, 0.018, 0.016) });
      c.add(gCollar, { ...base, y: 2.42, mat: 'zdGold' });
      c.add(gFan, { ...base, y: 2.52, mat: 'zdFan' });
    });
  }

  // ---------- 匾、斗方、对联 ----------
  const uvOf = ([x, y, w, h]) => [(x + 2) / 2048, 1 - (y + h - 2) / 1024, (x + w - 2) / 2048, 1 - (y + 2) / 1024];
  b.at({ y: Y0 + 3.66, z: -8.93 }, (c) => {
    const w = 1.76;
    const h = 0.55;
    c.add(quad('plaque', uvOf(TEXTS.plaque)), { ...base, y: h / 2, z: 0.035, rx: 0.06, sx: w, sy: h, mat: 'zdText' });
    c.box(w + 0.02, h + 0.02, 0.05, { ...dk, y: -0.01, rx: 0.06 });
    for (const [bw, bh, x, y] of [[w + 0.15, 0.075, 0, -0.07], [w + 0.15, 0.075, 0, h - 0.005], [0.075, h + 0.08, -w / 2 - 0.037, -0.04], [0.075, h + 0.08, w / 2 + 0.037, -0.04]]) {
      c.box(bw, bh, 0.08, { ...base, x, y, z: 0.028 + (y + bh / 2 - h / 2) * 0.06, rx: 0.06, plain: false, mat: 'zdGold' });
    }
  });
  b.add(quad('fu', uvOf(TEXTS.fu)), { ...base, y: Y0 + 3.31, z: -8.9, rz: -Math.PI / 4, sx: 0.44, sy: 0.44, mat: 'zdText' });
  b.box(0.46, 0.46, 0.03, { ...dk, y: Y0 + 3.31 - 0.23, z: -8.92, rz: -Math.PI / 4 });
  // 对联：弯的，抱在凹间口上那四根柱子上。上联在东（面朝宝座的右手）
  const gCouplet = (k) =>
    G('couplet' + k, () => {
      const [w, h] = TEXTS.couplet;
      const [u0, v0, u1, v1] = uvOf([TEXTS.couplets + k * 250, 0, w, h]);
      const g = new THREE.CylinderGeometry(R + 0.03, R + 0.03, 3.1, 12, 1, true, -0.6, 1.2);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
      return g;
    });
  const gCoupletB = G('couplet-back', () => bare(new THREE.CylinderGeometry(R + 0.02, R + 0.02, 3.2, 12, 1, true, -0.66, 1.32)));
  // [第几条（0 1 雍正的一副，2 3 乾隆的一副）, 第几根柱（从西往东）]
  for (const [k, m] of [[0, 2], [1, 1], [2, 3], [3, 0]]) {
    b.add(gCouplet(k), { ...base, x: MOUTH[m], y: F + 2.95, z: ZN - 0.12, mat: 'zdText' });
    b.add(gCoupletB, { ...base, x: MOUTH[m], y: F + 2.95, z: ZN - 0.12, mat: 'zdGold' });
  }

  // ---------- 东壁《无逸》、西壁《豳风图》，各一条长案 ----------
  const art = (s, v0, v1) =>
    b.at({ x: s * (HX - 0.03), y: F + 1.85, ry: -s * Math.PI / 2 }, (c) => {
      const w = 3.16;
      const h = 1.85; // 贴落，正好嵌在当中一间的两根柱之间
      c.add(quad('art' + s, [0.002, v0, 0.998, v1]), { ...base, y: h / 2, z: 0.035, sx: w, sy: h, mat: 'zdPicture' });
      // 裱的绫边、外头一圈木框
      c.box(w + 0.28, h + 0.28, 0.03, { ...base, y: -0.14, z: 0.01, mat: 'zdPlain', tint: C(0.24, 0.31, 0.33) });
      for (const y of [-0.2, h + 0.14]) c.box(w + 0.4, 0.06, 0.07, { ...dk, y, z: 0.02, plain: false });
      for (const q of [-1, 1]) c.box(0.06, h + 0.4, 0.07, { ...dk, x: q * (w / 2 + 0.17), y: -0.2, z: 0.02, plain: false });
    });
  art(1, 0.502, 0.998);
  art(-1, 0.002, 0.498);
  for (const s of [-1, 1]) {
    b.at({ x: s * (HX - 0.5), y: F, ry: -s * Math.PI / 2 }, (c) => {
      for (let k = 0; k < 3; k++) {
        const x = (k - 1) * 2.9;
        c.box(2.9, 0.055, 0.74, { ...dk, x, y: 0.83, plain: false, tint: C(1.15, 1.1, 1.05) });
        c.box(2.82, 0.05, 0.62, { ...dk, x, y: 0.78 });
        c.box(2.8, 0.1, 0.6, { ...dk, x, y: 0.68 });
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          c.box(0.075, 0.8, 0.075, { ...dk, x: x + sx * 1.36, z: sz * 0.28, plain: false });
          c.box(0.095, 0.05, 0.1, { ...dk, x: x + sx * 1.36, z: sz * 0.28 + 0.012, plain: false });
        }
        c.box(2.66, 0.03, 0.04, { ...dk, x, y: 0.2, z: -0.28 });
      }
      blob(c, 0, 0.1, 10.4, 1.9, 0);
    });
  }
  const TB = F + 0.885;
  // 两对青花大瓶，一头一只
  for (const s of [-1, 1]) for (const z of [-3.55, 3.55]) {
    b.box(0.34, 0.03, 0.34, { ...dk, x: s * (HX - 0.48), y: TB, z, plain: false });
    b.box(0.28, 0.05, 0.28, { ...dk, x: s * (HX - 0.48), y: TB + 0.03, z });
    b.box(0.34, 0.025, 0.34, { ...dk, x: s * (HX - 0.48), y: TB + 0.08, z, plain: false });
    b.add(kit.vaseBody, { ...base, x: s * (HX - 0.48), y: TB + 0.105, z, s: 0.82, mat: 'zdPorcelain' });
  }
  // 几册写本：蓝布函套
  const book = (x, z, ry, n) => {
    for (let i = 0; i < n; i++) {
      const y = TB + i * 0.062;
      b.at({ x, y, z, ry: ry + (i % 2) * 0.06 }, (c) => {
        c.box(0.21, 0.058, 0.31, { ...base, mat: 'zdPlain', tint: C(0.05, 0.085, 0.17) });
        c.box(0.19, 0.048, 0.312, { ...base, y: 0.005, x: 0.004, mat: 'zdPlain', tint: C(0.72, 0.66, 0.5) });
        c.box(0.05, 0.002, 0.2, { ...base, y: 0.058, x: -0.05, z: -0.03, mat: 'zdPlain', tint: C(0.75, 0.7, 0.58) });
      });
    }
  };
  book(-HX + 0.46, -1.1, 0.1, 4);
  book(-HX + 0.44, -0.6, -0.08, 3);
  book(-HX + 0.47, 0.7, 0.04, 5);
  // 英国老音乐钟：在东头的案上（哪一头不知道）。乌木壳、铜花活、顶上一座小亭，四角镶水晶
  b.at({ x: HX - 0.5, y: TB, z: 0.1, ry: -Math.PI / 2 }, (c) => {
    c.box(0.5, 0.07, 0.36, { ...base, mat: 'zdGold', plain: false });
    c.box(0.44, 0.62, 0.3, { ...dk, y: 0.07, plain: false, tint: C(0.35, 0.3, 0.3) });
    c.box(0.36, 0.5, 0.01, { ...base, y: 0.13, z: 0.152, mat: 'zdGold' });
    c.add(kit.dial, { ...base, y: 0.4, z: 0.11, s: 0.8, mat: 'zdPorcelain' });
    c.add(kit.dialGilt, { ...base, y: 0.4, z: 0.158, s: 0.8, mat: 'zdGold' });
    c.add(kit.dialMarks, { ...base, y: 0.4, z: 0.114, s: 0.8, mat: 'zdPlain', tint: C(0.03, 0.03, 0.04) });
    c.box(0.5, 0.05, 0.36, { ...base, y: 0.69, mat: 'zdGold', plain: false });
    c.add(G('clock-dome', () => bare(lathe([[0, 0], [0.2, 0], [0.19, 0.05], [0.12, 0.13], [0.07, 0.17], [0.075, 0.2], [0.045, 0.25], [0.015, 0.3], [0, 0.34]], 4).rotateY(Math.PI / 4))), { ...dk, y: 0.74, tint: C(0.35, 0.3, 0.3) });
    c.add(gKnob, { ...base, y: 1.08, s: 0.8, mat: 'zdGold' });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      c.add(gCollar, { ...base, x: sx * 0.21, y: 0.74, z: sz * 0.14, s: 0.7, mat: 'zdGold' });
      c.add(gKnob, { ...base, x: sx * 0.21, y: 0.88, z: sz * 0.14, s: 0.42, mat: 'inMirror' });
      if (sz > 0) for (let k = 0; k < 4; k++) c.add(gKnob, { ...base, x: sx * 0.2, y: 0.15 + k * 0.15, z: 0.155, s: 0.24, mat: 'zdPlain', tint: [C(0.6, 0.05, 0.06), C(0.05, 0.35, 0.16), C(0.08, 0.16, 0.6), C(0.6, 0.05, 0.06)][k] });
    }
  });

  // ---------- 一对铜鼓（Barrow："brass kettle-drums"）：照字面做成锅形、蒙皮的，搁在红漆架上，摆在凹间口两边（样子和位置都是推定）----------
  const gDrum = G('drum', () => {
    const parts = [
      lathe([[0, 0], [0.1, 0.005], [0.2, 0.05], [0.29, 0.14], [0.34, 0.26], [0.355, 0.36], [0.36, 0.42]], 40),
      new THREE.TorusGeometry(0.363, 0.013, 8, 44).rotateX(Math.PI / 2).translate(0, 0.42, 0),
      new THREE.TorusGeometry(0.358, 0.008, 8, 44).rotateX(Math.PI / 2).translate(0, 0.35, 0),
      new THREE.CylinderGeometry(0.09, 0.14, 0.05, 24).translate(0, 0, 0),
      ...Array.from({ length: 28 }, (_, k) => new THREE.SphereGeometry(0.014, 8, 6).translate(0, 0.385, 0.365).rotateY((k / 28) * Math.PI * 2)),
      ...[0, 1, 2, 3].map((k) => new THREE.TorusGeometry(0.042, 0.008, 8, 16).translate(0, 0.25, 0.35).rotateY((k * Math.PI) / 2 + 0.785)),
    ];
    return bare(mg(parts));
  });
  const gSkin = G('drum-skin', () => bare(lathe([[0.366, 0.395], [0.367, 0.415], [0.35, 0.43], [0.3, 0.436], [0.15, 0.443], [0, 0.445]], 40)));
  for (const s of [-1, 1]) {
    b.at({ x: s * 4.55, y: F, z: -5.35 }, (c) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.box(0.06, 0.52, 0.06, { ...dk, x: sx * 0.29, z: sz * 0.29, plain: false });
      for (const y of [0.12, 0.44]) {
        for (const q of [-1, 1]) {
          c.box(0.58, 0.05, 0.04, { ...dk, y, z: q * 0.29 });
          c.box(0.04, 0.05, 0.58, { ...dk, y, x: q * 0.29 });
        }
      }
      c.add(G('drum-ring', () => bare(new THREE.TorusGeometry(0.3, 0.03, 10, 40).rotateX(Math.PI / 2))), { ...dk, y: 0.5 });
      for (const k of [0, 1]) c.box(0.58, 0.05, 0.05, { ...dk, y: 0.3, ry: Math.PI / 4 + (k * Math.PI) / 2 });
      c.add(gDrum, { ...base, y: 0.36, mat: 'zdBrass' });
      c.add(gSkin, { ...base, y: 0.36, mat: 'zdPlain', tint: C(0.5, 0.4, 0.26) });
      blob(c, 0, 0, 1.4, 1.4, 0);
    });
  }
}
