import * as THREE from 'three';
import { Builder } from './pieces.js';
import { L } from './layout.js';
import { extrudeOutline, flatShape, lathe, merge } from '../geo/kit.js';
import { urn } from '../geo/classical.js';
import { gablePediment, octPanel } from '../geo/hytorder.js';
import { balustrade, column, yawOf } from './parts.js';
import { polyRoof } from './fangwaiguan.js';
import { archHead } from './xieqiqu.js';
import { crag, rockSet } from './jz/jiuzhou.js';

/**
 * 东段：线法山门、线法山、线法山东门、方河、线法画（线法墙）。西洋楼最东头的一组，是一出"透视布景戏"：
 * 人站在线法山上往东看，隔着一百四十米长的方河，对岸一道道画着西洋街景的断墙由近及远排开，像戏台上的布景。
 *
 * 依据分三等，代码里逐处注明：
 *   【遗址】卫星图上相对真实的大水法量的（±2 米）：方河今天还在 —— 西头、东头的位置和水面的宽度；
 *           往东的游人道到头的地方（取作线法山门）；林间一小块浅色（取作东门）。线法山整个在树冠下面，量不到。
 *   【铜版画】《线法山门正面》《线法山正面》《线法山东门》《湖东线法画》：两座门的样子（正中一个券洞、两边各一个方门洞，门头上贝壳花；
 *           西门檐口是平的，东门檐口随着券洞拱起来、两边顶上各一座两折的方尖顶小楼）、门前成行成列的三层塔形修剪树、
 *           圆山顶上的八角石亭（四面开门，斜着的四面是八角花匾，每面顶上一个三角楣，瓦顶上收成一圈小檐再起尖顶；画上没有栏杆）、
 *           满山成排的树、当中一条露着的山脊、山脚的矮墙和门柱、方河东岸的半圆踏步和抹角、两座券门小楼、楼后画着街景的布景墙和尽头的远山。
 *   【图与测绘】线法墙南北两边各五道八字状断墙，前后距离渐次增大 —— 铜版画《湖东线法画》和 1934 年的测绘图都是每边五道，
 *           圆明园管理处《圆明园研究》第 65 期也作"十面砖墙、南北分立、五列平行"（另有一篇园方文章作"七道"，没有采用）；
 *           线法山在同治年间的样式雷图上标作"转马台"，有盘道上山。
 *   【推定】所有高度和进深；山心的位置（取两座门正中）、底径、高（通常说约 8 米）、盘道几圈；南北院墙；
 *           布景墙上画的房子（照铜版画的意思画的西洋街屋，不是原画）；今天两座门还剩多少（我没有核对到照片）。
 */
export function buildXianfa(pieces) {
  const G = (key, f) => pieces.geo(key, f);
  const WATER = L.pool.water;
  const out = { waters: [], pool: [] };
  const need = (k) =>
    pieces.geo(k, () => {
      throw new Error('几何体 ' + k + ' 应当已由前面的搭建步骤建好');
    });
  const gCrest = need('yyg-door-crest');
  const rocks = rockSet(pieces);
  const X = L.xf;
  const E = L.east;
  const EZ = X.z;

  for (const g of ['xf-base', 'xf-wall', 'xf-order', 'xf-roof', 'xf-top']) pieces.patina(g, 0.2);
  pieces.phase('xf-base', 0.2, 0.4);
  pieces.phase('xf-wall', 0.3, 0.6);
  pieces.phase('xf-order', 0.34, 0.64);
  pieces.phase('xf-roof', 0.56, 0.78);
  pieces.phase('xf-top', 0.68, 0.88);
  pieces.phase('xf-paint', 0.62, 0.92);
  pieces.phase('xf-rubble', 0.01, 0.15);

  const gUrn = G('xf-urn', () => urn(1.1, 0.34));
  const gArchHead = G('xf-arch-head', archHead);
  // 【铜版画】门前、山前的树都修剪成三层的塔形，一棵棵排成方阵
  // 画上的样子：下面两层是扁扁的圆盘，最上一层像一枚尖头朝上的桃子，层和层之间露着一截树干
  const gTopiary = G('xf-topiary', () => {
    const trunk = new THREE.CylinderGeometry(0.07, 0.11, 2.6, 6);
    trunk.translate(0, 1.3, 0);
    const disc = (r, y, h) => lathe([[0, y], [r * 0.62, y + h * 0.02], [r * 0.95, y + h * 0.22], [r, y + h * 0.45], [r * 0.86, y + h * 0.74], [r * 0.5, y + h * 0.95], [0, y + h]], 14);
    const bud = lathe([[0, 2.26], [0.46, 2.29], [0.76, 2.5], [0.85, 2.8], [0.76, 3.12], [0.5, 3.45], [0.2, 3.74], [0, 3.92]], 14);
    const g = merge([trunk, disc(1.16, 0.56, 0.92), disc(1.02, 1.44, 0.86), bud]);
    g.deleteAttribute('uv');
    return g;
  });
  const green = { mat: 'hedge', group: 'garden', fate: 'rise' };
  // 【铜版画·线法山东门】门两旁的叠石：靠门的一座最高，往外、往前一座座低下来
  const rockery = (b, cx, cz, s, list) => {
    for (const [dx, dz, w, h] of list) crag(b, rocks, cx + dx, cz + s * dz, w, h, () => 0, { mat: 'taihu', group: 'xf-base', fate: 'rise' });
  };

  // 门两边一间一块凹心的墙（同花园门那道墙的做法），沿世界 z 方向从 z0 排到 z1
  const panelWall = (b, x, z0, z1, region) => {
    const n = Math.max(1, Math.round(Math.abs(z1 - z0) / 4.2));
    const bl = (z1 - z0) / n;
    for (let k = 0; k < n; k++) {
      const o = { x, z: z0 + (k + 0.5) * bl, ry: Math.PI / 2, fate: 'rise', region, plain: true, group: 'xf-wall' };
      const w = Math.abs(bl);
      b.box(w + 0.01, 0.5, 0.7, { ...o, mat: 'stone' });
      b.box(w + 0.01, 2.6, 0.5, { ...o, y: 0.5, mat: 'plaster' });
      b.box(w - 1.0, 1.7, 0.56, { ...o, y: 0.95, mat: 'marble' });
      b.box(0.5, 2.8, 0.66, { ...o, z: z0 + k * bl, y: 0.5, mat: 'marble' });
      b.box(w + 0.01, 0.22, 0.8, { ...o, y: 3.1, mat: 'marble', group: 'xf-top' });
    }
  };

  /**
   * 一座牌楼式的西洋门：正中一个券洞，两边各一个方门洞。局部坐标：面阔沿 x，厚沿 z。
   * turret：东门的做法 —— 檐口随券洞拱起来、两侧开间顶上起小楼、墙前立圆柱；西门是平檐口、方壁柱
   */
  const gate = (b, { turret, zone }) => {
    const ruin = { h: 0.3, vary: 0.4, debris: 0.25 };
    const CWd = 5.0; // 正中一间的宽
    const SW = 3.6; // 两侧各一间
    const GM = 1.35; // 正中一间和侧间之间隔着的那垛墙（成对的柱子立在它前面）
    const TH = 1.5;
    const PH = 3.5; // 券脚高
    const AH = 0.72 * 4; // 券洞上那块墙高
    const top = PH + AH;
    const top0 = top;
    // 正中：两垛夹一个券洞
    for (const s of [-1, 1]) {
      b.wall(0.5, PH, TH, { x: s * (CWd / 2 - 0.25), mat: 'stone', group: 'xf-wall', course: PH / 7, block: 0.9, ruin, zone });
      b.wall(GM, top0, TH - 0.1, { x: s * (CWd / 2 + GM / 2), mat: 'stone', group: 'xf-wall', course: top0 / 12, block: 0.9, ruin, zone });
    }
    b.add(gArchHead, { y: PH, sx: CWd, sy: 4, sz: TH / 0.4, mat: 'stone', group: 'xf-wall', fate: 'rise' });
    // 一根方壁柱：柱座、刻花的柱身、柱头
    const pilaster = (x, z, h, w = 0.62) => {
      const o = { x, z, group: 'xf-order', fate: [0, 0.3], zone };
      b.box(w + 0.16, 1.0, 0.42, o);
      b.box(w, h - 1.5, 0.3, { ...o, y: 1.0 });
      b.box(w - 0.26, h - 2.1, 0.36, { ...o, y: 1.3, mat: 'marbleRelief' });
      b.box(w + 0.2, 0.5, 0.44, { ...o, y: h - 0.5 });
    };
    for (const s of [-1, 1]) {
      const px = s * (CWd / 2 + GM / 2);
      for (const q of [-1, 1]) {
        if (turret) column(b, { x: px, z: q * (TH / 2 + 0.42), r: 0.3, pedestal: 1.0, shaft: 4.1, capH: 0.55, group: 'xf-order', zone });
        else pilaster(px, q * (TH / 2 + 0.06), top, 0.82);
      }
    }
    if (turret) {
      // 檐口：从两边平着过来，到券洞上头缓缓拱起一米一
      const HWc = CWd / 2 + GM + 0.4;
      const rise = (x) => 1.1 * Math.max(0, Math.cos((Math.min(1, Math.abs(x) / 2.9) * Math.PI) / 2)) ** 1.6;
      const N = 28;
      const line = (hw, y) => Array.from({ length: N + 1 }, (_, i) => { const x = -hw + (2 * hw * i) / N; return [x, y + rise(x)]; });
      const band = (hw, y0, y1, d) => extrudeOutline([...line(hw, y0), ...line(hw, y1).reverse()], d);
      b.add(G('xf-wave-wall', () => extrudeOutline([[-2.9, 0], [2.9, 0], ...line(2.9, 0.02).reverse()], TH - 0.1)), { y: top, mat: 'stone', group: 'xf-wall', fate: 'rise', order: 0.85 });
      b.add(G('xf-wave-band', () => merge([band(HWc, 0, 0.2, TH + 0.9), band(HWc, 0.2, 0.42, TH + 0.6), band(HWc + 0.1, 0.42, 0.62, TH + 1.3), band(HWc + 0.2, 0.62, 0.82, TH + 1.8)])), { y: top, group: 'xf-wall', fate: 'rise', order: 0.9 });
      // 券顶的石座：两头卷着的一只扁座，上头一组冠饰
      b.box(2.3, 0.75, TH - 0.2, { y: top + 1.72, mat: 'marbleRelief', group: 'xf-top', fate: 'rise' });
      b.box(2.6, 0.16, TH + 0.1, { y: top + 2.47, group: 'xf-top', fate: 'rise' });
      for (const z of [0.3, -0.3]) b.add(gCrest, { y: top + 2.62, z, ry: z < 0 ? Math.PI : 0, s: 1.35, group: 'xf-top', fate: 'pop' });
      for (const s of [-1, 1]) {
        b.box(0.8, 0.42, 0.8, { x: s * (CWd / 2 + GM / 2), y: top + 0.82, group: 'xf-top', fate: 'rise' });
        b.add(gUrn, { x: s * (CWd / 2 + GM / 2), y: top + 1.24, s: 1.1, group: 'xf-top', fate: 'pop' });
      }
    } else {
      b.box(CWd + 2 * GM + 0.8, 0.62, TH + 0.9, { y: top, group: 'xf-wall', fate: 'rise', order: 0.9 });
      b.box(CWd + 2 * GM + 1.2, 0.2, TH + 1.4, { y: top + 0.62, group: 'xf-wall', fate: 'rise', order: 0.95 });
      b.box(CWd - 0.6, 0.8, TH - 0.3, { y: top + 0.82, group: 'xf-top', fate: 'rise' });
      for (const z of [0.3, -0.3]) b.add(gCrest, { y: top + 1.6, z, ry: z < 0 ? Math.PI : 0, s: 1.7, group: 'xf-top', fate: 'pop' });
      for (const s of [-1, 1]) b.add(gUrn, { x: s * (CWd / 2 + GM / 2), y: top + 0.82, s: 0.9, group: 'xf-top', fate: 'pop' });
    }
    // 两侧
    const SH = turret ? 5.3 : top; // 西门画上檐口是一条直线，两侧和正中一样高
    for (const s of [-1, 1]) {
      const cx = s * (CWd / 2 + GM + SW / 2);
      // 侧门：方门洞，宽 1.5、高 2.9 米，石门套，门头上一朵贝壳花
      const DW = 1.5;
      const DH = 2.9;
      const PW = (SW - DW) / 2;
      for (const d of [-1, 1]) b.wall(PW, DH, TH - 0.2, { x: cx + d * (SW / 2 - PW / 2), mat: 'stone', group: 'xf-wall', course: DH / 6, block: 0.9, ruin, zone });
      b.box(SW, SH - DH, TH - 0.2, { x: cx, y: DH, mat: 'stone', group: 'xf-wall', fate: 'rise', plain: true });
      for (const z of [(TH - 0.2) / 2, -(TH - 0.2) / 2]) {
        for (const d of [-1, 1]) b.box(0.26, DH + 0.1, 0.18, { x: cx + d * (DW / 2 + 0.11), z, group: 'xf-order', fate: 'rise', plain: true });
        b.box(DW + 0.5, 0.3, 0.2, { x: cx, y: DH, z, group: 'xf-order', fate: 'rise', plain: true });
        b.box(DW + 0.9, 0.16, 0.4, { x: cx, y: DH + 0.3, z, group: 'xf-order', fate: 'rise', plain: true });
        b.add(gCrest, { x: cx, y: DH + 0.46, z: z + Math.sign(z) * 0.08, ry: z < 0 ? Math.PI : 0, s: 0.72, group: 'xf-top', fate: 'pop' });
        if (!turret) pilaster(s * (CWd / 2 + GM + SW - 0.36), z + Math.sign(z) * 0.1, SH, 0.6);
      }
      b.box(0.56, SH, TH + 0.2, { x: s * (CWd / 2 + GM + SW + 0.1), group: 'xf-order', fate: [0.12, 0.3], zone });
      b.box(SW + 1.0, 0.5, TH + 0.5, { x: cx + s * 0.2, y: SH, group: 'xf-wall', fate: 'rise', order: 0.9 });
      b.box(SW + 1.3, 0.18, TH + 0.8, { x: cx + s * 0.2, y: SH + 0.5, group: 'xf-wall', fate: 'rise', order: 0.95 });
      if (turret) {
        // 【铜版画·东门】两侧开间顶上各一座方尖顶：两折，下折陡、往里凹，当中一圈檐线，上折也往里凹，平顶上立宝瓶
        b.add(G('xf-turret', () => {
          const k = Math.SQRT2;
          const g = lathe([[1.5, 0], [1.5, 0.22], [1.38, 0.3], [1.16, 0.75], [1.02, 1.3], [0.96, 1.62], [1.14, 1.7], [1.18, 1.9], [1.02, 1.98], [0.76, 2.2], [0.56, 2.62], [0.48, 2.95], [0.64, 3.0], [0.64, 3.14], [0, 3.14]].map(([r, y]) => [r * k, y]), 4).toNonIndexed();
          g.rotateY(Math.PI / 4);
          g.scale(1, 1, 0.72);
          g.computeVertexNormals();
          return g;
        }), { x: cx, y: SH + 0.68, group: 'xf-top', fate: 'rise' });
        for (const z of [0.99, -0.99]) b.add(gCrest, { x: cx, y: SH + 1.0, z: z * 0.9, ry: z < 0 ? Math.PI : 0, s: 0.62, group: 'xf-top', fate: 'pop' });
        b.add(gUrn, { x: cx, y: SH + 3.82, s: 0.95, group: 'xf-top', fate: 'pop' });
      } else {
        for (const z of [0.3, -0.3]) b.add(gCrest, { x: cx, y: SH + 0.68, z, ry: z < 0 ? Math.PI : 0, s: 1.05, group: 'xf-top', fate: 'pop' });
      }
      b.add(gUrn, { x: s * (CWd / 2 + GM + SW + 0.1), y: SH + 0.68, group: 'xf-top', fate: 'pop' });
    }
    return CWd / 2 + GM + SW + 0.4; // 半面阔
  };

  // ====================================================================== 大水法东墙的豁口、线法山门和门前的树阵
  {
    pieces.zone('xfg', { cx: X.gateX, cz: EZ, rx: 4, rz: 9, piles: [{ x: X.gateX - 1, z: EZ - 5, r: 3 }, { x: X.gateX + 1, z: EZ + 5, r: 3 }] });
    const root = new Builder(pieces, { mat: 'marble', group: 'xf-order', seed: 1759, lostAs: 'pop', region: 'xfGate' });
    // 东墙豁口两边的门垛（我定的）
    for (const s of [-1, 1]) {
      root.box(1.3, 4.0, 1.3, { x: E.x0, z: EZ + s * 4.5, mat: 'stone', group: 'xf-wall', fate: 'rise', region: 'xfFore' });
      root.box(1.6, 0.25, 1.6, { x: E.x0, y: 4.0, z: EZ + s * 4.5, group: 'xf-wall', fate: 'rise', region: 'xfFore' });
      root.add(gUrn, { x: E.x0, y: 4.25, z: EZ + s * 4.5, group: 'xf-top', fate: 'pop', region: 'xfFore' });
    }
    // 【铜版画·线法山门正面】门前一条墁道，两边各一方三层塔形的修剪树
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 7; j++) {
        for (const s of [-1, 1]) root.add(gTopiary, { x: E.x0 + 5 + i * 4.5, z: EZ + s * (5 + j * 4.3), s: 1 + ((i * 7 + j * 3) % 5) * 0.03, ...green, region: 'xfFore' });
      }
    }
    let half = 0;
    root.at({ x: X.gateX, z: EZ, ry: Math.PI / 2 }, (b) => {
      half = gate(b, { turret: false, zone: 'xfg' });
    });
    panelWall(root, X.gateX, EZ - half, E.z0, 'xfGate');
    panelWall(root, X.gateX, EZ + half, E.z1, 'xfGate');
    pieces.rubble(26, 'xfg', { seed: 1761, group: 'xf-rubble', min: 0.4, max: 1.4, region: 'xfGate' });
  }

  // ====================================================================== 线法山
  {
    const root = new Builder(pieces, { mat: 'marble', group: 'xf-order', seed: 1760, lostAs: 'pop', region: 'xfHill' });
    root.at({ x: X.hillX, z: EZ }, (b) => {
      // 【铜版画·线法山正面】山脚一道矮墙，正对山门处开口、立一对门柱；墙前又是两方修剪树
      const WR = X.hillR + 1.6;
      const NSEG = 56;
      for (let k = 0; k < NSEG; k++) {
        const a = ((k + 0.5) / NSEG) * Math.PI * 2;
        // 西、东两面开口
        if (Math.abs(Math.sin(a)) * WR < 2.4) continue;
        const len = (2 * Math.PI * WR) / NSEG + 0.03;
        const o = { x: Math.cos(a) * WR, z: Math.sin(a) * WR, ry: Math.PI / 2 - a, fate: 'rise', plain: true, region: Math.cos(a) < 0 ? 'xfHillW' : 'xfHillE' };
        b.box(len, 1.5, 0.5, { ...o, mat: 'plaster', group: 'xf-wall' });
        b.box(len + 0.02, 0.18, 0.66, { ...o, y: 1.5, group: 'xf-top' });
      }
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const o = { x: sx * (WR - 0.1), z: sz * 2.7, region: sx < 0 ? 'xfHillW' : 'xfHillE' };
          b.box(0.9, 2.6, 0.9, { ...o, group: 'xf-order', fate: 'rise' });
          b.box(1.15, 0.2, 1.15, { ...o, y: 2.6, group: 'xf-order', fate: 'rise' });
          b.add(gUrn, { ...o, y: 2.8, group: 'xf-top', fate: 'pop' });
        }
      }
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 6; j++) {
          for (const s of [-1, 1]) b.add(gTopiary, { x: -WR - 4.5 - i * 4.6, z: s * (5.5 + j * 4.5), ...green, region: 'xfHillW' });
        }
      }

      // 山顶：【铜版画】一座八角的石亭。四面开方门，斜着的四面是八角花匾；转角立壁柱；每面顶上一个三角楣，里头一块盾；
      // 瓦顶不高，八条脊头上各卷起一只涡兽，往上收成一圈小檐，再起一个凹身的尖顶。三级八角踏步，外面是一圈平地，没有栏杆
      b.at({ y: X.hillH, region: 'xfTop' }, (p) => {
        const R = 3.7;
        const H1 = 3.3;
        const ST = 0.6;
        const oct = (key, r0, r1, h) => G(key, () => {
          const g = new THREE.CylinderGeometry(r0, r1, h, 8);
          g.rotateY(Math.PI / 8);
          g.translate(0, h / 2, 0);
          return g.toNonIndexed();
        });
        for (let i = 0; i < 3; i++) p.add(oct(`xf-pav-step-${i}`, R + 1.25 - i * 0.36, R + 1.27 - i * 0.36, 0.2), { y: i * 0.2, mat: 'stone', group: 'xf-base', fate: 'survive', old: true, sink: 0.2, dirt: 0.85 });
        const ap = R * Math.cos(Math.PI / 8);
        const side = 2 * R * Math.sin(Math.PI / 8);
        const DW = 1.3;
        const DH = 2.45;
        const gPed = G('xf-pav-ped', () => gablePediment(2.5));
        const gOct = G('xf-pav-oct', () => octPanel(1.5, 2.5));
        const w = { group: 'xf-wall', fate: 'rise', plain: true };
        for (let j = 0; j < 8; j++) {
          const a = (j / 8) * Math.PI * 2;
          p.at({ x: Math.cos(a) * ap, z: Math.sin(a) * ap, y: ST, ry: Math.PI / 2 - a }, (f) => {
            if (j % 2 === 0) {
              const jw = (side - DW) / 2;
              for (const s of [-1, 1]) {
                f.box(jw, H1, 0.36, { x: s * (side / 2 - jw / 2), ...w });
                f.box(0.2, DH + 0.1, 0.46, { x: s * (DW / 2 + 0.1), ...w });
              }
              f.box(DW + 0.02, H1 - DH, 0.36, { y: DH, ...w });
              f.box(DW + 0.6, 0.22, 0.5, { y: DH, ...w });
            } else {
              f.box(side, H1, 0.36, w);
              f.add(gOct, { y: H1 / 2, z: 0.17, group: 'xf-order', fate: 'rise' });
            }
            f.box(side + 0.24, 0.3, 0.62, { y: H1, ...w, order: 0.95 });
            f.add(gPed, { y: H1 + 0.02, z: 0.16, sx: 1.06, sy: 0.98, group: 'xf-top', fate: 'rise' });
          });
          // 转角的壁柱
          const q = Math.PI / 8 + a;
          p.at({ x: Math.cos(q) * R, z: Math.sin(q) * R, y: ST, ry: Math.PI / 2 - q }, (c) => {
            c.box(0.66, 0.5, 0.5, { group: 'xf-order', fate: [0, 0.3] });
            c.box(0.5, H1 - 0.85, 0.42, { y: 0.5, group: 'xf-order', fate: [0, 0.3] });
            c.box(0.66, 0.35, 0.52, { y: H1 - 0.35, group: 'xf-order', fate: 'rise' });
          });
        }
        // 三角楣后面的一圈素墙，顶着檐口
        p.add(oct('xf-pav-attic', R + 0.06, R + 0.06, 1.02), { y: ST + H1 + 0.3, mat: 'marble', group: 'xf-wall', fate: 'rise', order: 0.95 });
        const y1 = ST + H1 + 1.3;
        p.add(oct('xf-pav-cornice', R + 0.62, R + 0.3, 0.3), { y: y1 - 0.12, group: 'xf-wall', fate: 'rise', order: 1 });
        const roof = { group: 'xf-roof', fate: 'rise' };
        const lower = () => polyRoof({ n: 8, r: R + 0.85, topR: 1.05, rise: 1.75, tile: 0.27, sag: 0.24 });
        p.add(G('xf-pav-l-soffit', () => lower().soffit), { y: y1 + 0.24, mat: 'stone', ...roof });
        p.add(G('xf-pav-l-tiles', () => lower().tiles), { y: y1 + 0.16, mat: 'glazeBlue', ...roof, order: 0.8 });
        p.add(G('xf-pav-l-hips', () => lower().hips), { y: y1 + 0.16, mat: 'glazeYellow', ...roof, order: 0.9 });
        // 脊头的涡兽：画上是一只卷尾的水兽，这里做成一朵翻卷的涡花
        const glazed = (g) => g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
        const gCurl = G('xf-pav-curl', () => glazed(extrudeOutline([[0, 0], [0.62, 0.05], [0.86, 0.2], [0.9, 0.46], [0.72, 0.62], [0.52, 0.52], [0.56, 0.36], [0.68, 0.38], [0.66, 0.26], [0.5, 0.24], [0.36, 0.42], [0.34, 0.66], [0.2, 0.5], [0.06, 0.4], [-0.3, 0.44]], 0.17, { bevel: 0.03 })));
        for (let j = 0; j < 8; j++) {
          const q = Math.PI / 8 + (j / 8) * Math.PI * 2;
          p.add(gCurl, { x: Math.cos(q) * (R - 0.02), y: y1 + 0.26, z: Math.sin(q) * (R - 0.02), ry: -q, s: 0.92, mat: 'glazeYellow', group: 'xf-top', fate: 'pop' });
        }
        // 小檐、凹身尖顶、顶上的瓶花
        const y2 = y1 + 1.78;
        p.add(oct('xf-pav-neck', 0.98, 1.06, 0.3), { y: y2 - 0.05, group: 'xf-roof', fate: 'rise' });
        p.add(oct('xf-pav-crown', 1.24, 1.02, 0.42), { y: y2 + 0.22, group: 'xf-roof', fate: 'rise' });
        p.add(G('xf-pav-cone', () => {
          const g = lathe([[1.16, 0], [0.86, 0.2], [0.6, 0.55], [0.42, 1.0], [0.36, 1.3], [0, 1.3]], 8).toNonIndexed();
          g.rotateY(Math.PI / 8);
          g.computeVertexNormals();
          return glazed(g);
        }), { y: y2 + 0.64, mat: 'glazeBlue', group: 'xf-roof', fate: 'rise' });
        p.add(G('xf-pav-finial', () => lathe([[0.36, 0], [0.4, 0.1], [0.3, 0.2], [0.3, 0.55], [0.56, 0.72], [0.6, 0.84], [0.3, 0.9], [0.2, 1.0], [0.3, 1.2], [0.24, 1.42], [0.12, 1.5], [0.2, 1.62], [0.22, 1.76], [0.12, 1.9], [0, 1.94]], 12)), { y: y2 + 1.92, mat: 'marble', group: 'xf-top', fate: 'pop', order: 1 });
      });
    });
  }

  // ====================================================================== 线法山东门
  {
    pieces.zone('xfe', { cx: X.egateX, cz: EZ, rx: 4, rz: 9, piles: [{ x: X.egateX + 1, z: EZ - 4, r: 3 }, { x: X.egateX - 1, z: EZ + 5, r: 3 }] });
    const root = new Builder(pieces, { mat: 'marble', group: 'xf-order', seed: 1762, lostAs: 'pop', region: 'xfEgate' });
    let half = 0;
    root.at({ x: X.egateX, z: EZ, ry: Math.PI / 2 }, (b) => {
      half = gate(b, { turret: true, zone: 'xfe' });
    });
    panelWall(root, X.egateX, EZ - half, E.z0, 'xfEgate');
    panelWall(root, X.egateX, EZ + half, E.z1, 'xfEgate');
    // 【铜版画·线法山东门】门外（东面）一条墁道，两边散着几棵修剪树，再外是叠石
    for (const s of [-1, 1]) {
      for (const [dx, dz] of [[5, 5.5], [9.5, 7.5], [14, 6], [6.5, 11.5], [12, 12.5], [17.5, 10.5]]) root.add(gTopiary, { x: X.egateX + dx, z: EZ + s * dz, s: 0.92, ...green });
      rockery(root, X.egateX, EZ, s, [[4.5, 14, 6.4, 4.6], [5.5, 21, 7, 3.6], [11, 24, 6, 2.8], [18.5, 21.5, 5.2, 2.6], [22, 16.5, 4, 1.8]]);
    }
    pieces.rubble(30, 'xfe', { seed: 1763, group: 'xf-rubble', min: 0.4, max: 1.5, region: 'xfEgate' });
  }

  // ====================================================================== 方河
  {
    const x0 = X.lakeX0;
    const x1 = X.lakeX1;
    const hw = X.lakeHW;
    const CH = 5; // 【铜版画·湖东线法画】东头两个角是抹去的
    const SR = 7.5; // 东岸正中半圆踏步伸进水里的半径
    const regionOfX = (x) => (x < x0 + (x1 - x0) / 3 ? 'fhW' : x < x0 + ((x1 - x0) * 2) / 3 ? 'fhM' : 'fhE');
    const root = new Builder(pieces, { mat: 'stone', group: 'xf-base', seed: 1764, region: 'fhM', fate: 'survive', old: true, dirt: 0.5, sink: 0.12 });
    const outline = [[x0, EZ - hw], [x1 - CH, EZ - hw], [x1, EZ - hw + CH], [x1, EZ + hw - CH], [x1 - CH, EZ + hw], [x0, EZ + hw]];
    // 【遗址】方河今天还蓄着水，四岸是条石驳岸
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i];
      const c = outline[(i + 1) % outline.length];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const n = Math.max(1, Math.round(len / 1.6));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const x = a[0] + (c[0] - a[0]) * t;
        const z = a[1] + (c[1] - a[1]) * t;
        // 东岸正中让出踏步
        if (a[0] === x1 && c[0] === x1 && Math.abs(z - EZ) < SR + 0.4) continue;
        root.box(len / n + 0.02, 0.62, 0.7, { x, z, ry: yawOf(c[0] - a[0], c[1] - a[1]), plain: true, region: regionOfX(x) });
      }
    }
    // 河底和水面：盛时是会动的水面，今天是一池暗绿的静水
    const inner = [[x0 + 0.3, EZ - hw + 0.3], [x1 - CH - 0.1, EZ - hw + 0.3], [x1 - 0.3, EZ - hw + CH + 0.1], [x1 - 0.3, EZ + hw - CH - 0.1], [x1 - CH - 0.1, EZ + hw - 0.3], [x0 + 0.3, EZ + hw - 0.3]];
    out.waters.push({ outline: inner, level: WATER, floor: 0.06, lake: true });
    const thirds = [x0 + 0.3, x0 + (x1 - x0) / 3, x0 + ((x1 - x0) * 2) / 3, x1 - 0.3];
    for (let j = 0; j < 3; j++) {
      const xa = thirds[j];
      const xb = thirds[j + 1];
      const reg = ['fhW', 'fhM', 'fhE'][j];
      root.box(xb - xa, 0.05, 2 * hw - 0.6, { x: (xa + xb) / 2, z: EZ, y: 0, mat: 'paving', group: 'xf-base', fate: 'rise', old: false, dirt: 0, sink: 0, noShadow: true, tint: new THREE.Color(0.3, 0.38, 0.36), region: reg, plain: true });
      root.box(xb - xa, 0.07, 2 * hw - 0.6, { x: (xa + xb) / 2, z: EZ, y: 0.01, mat: 'glass', group: 'xf-rubble', fate: 'rubble', old: false, dirt: 0, sink: 0, noShadow: true, tint: new THREE.Color(1.5, 2.3, 1.2), region: reg, plain: true });
    }
    // 东岸正中：【铜版画】一组半圆的踏步一级级落进水里
    root.at({ x: x1, z: EZ, region: 'fhE' }, (b) => {
      for (let st = 0; st < 5; st++) {
        b.add(G(`xf-steps-${st}`, () => {
          const r = SR - st * 0.75;
          const pts = [];
          for (let i = 0; i <= 24; i++) {
            const a = Math.PI / 2 + (i / 24) * Math.PI;
            pts.push([Math.cos(a) * r, Math.sin(a) * r]);
          }
          const g = extrudeOutline(pts, 0.14);
          g.rotateX(Math.PI / 2);
          return g;
        }), { y: 0.1 + st * 0.13, mat: 'stone', fate: [0.5, 0], sink: 0.05 });
      }
    });
    // 西岸正中一块临水的平台，两边栏杆（【推定】从东门出来走到水边）
    root.at({ x: x0, z: EZ, region: 'fhW', fate: 'rise', mat: 'marble', old: false, dirt: 0, sink: 0, group: 'xf-top' }, (b) => {
      balustrade(b, [[-0.2, -hw + 1], [-0.2, -3.2]], { y: 0.62, bay: 2.4, lod: true, group: 'xf-top', fate: [0, 0.03] });
      balustrade(b, [[-0.2, 3.2], [-0.2, hw - 1]], { y: 0.62, bay: 2.4, lod: true, group: 'xf-top', fate: [0, 0.03] });
      for (const s of [-1, 1]) {
        b.box(0.8, 1.5, 0.8, { x: -0.2, z: s * 3.2, y: 0.62 });
        b.add(gUrn, { x: -0.2, y: 2.12, z: s * 3.2, fate: 'pop' });
      }
    });
  }

  // ====================================================================== 线法画
  {
    const root = new Builder(pieces, { mat: 'dougong', group: 'xf-paint', seed: 1765, region: 'xfhN', fate: 'rise', lostAs: 'pop' });
    const rr = root.rng;
    const dark = new THREE.Color(0.13, 0.14, 0.17);
    // 画上的一栋房子：墙、屋顶的一条深色、几排窗、一扇门。全是贴在墙面上的薄片 —— 它本来就是画
    const gGable = G('xf-gable', () => extrudeOutline([[-0.5, 0], [0.5, 0], [0, 0.34]], 0.5));
    const house = (b, x0, w, h, body, roofC, far, gable) => {
      if (gable) b.add(gGable, { x: x0 + w / 2, y: h - 0.02, z: -0.25, sx: w, sy: w * 0.95, tint: roofC });
      const floors = h > 5.6 ? 3 : 2;
      const rh = Math.min(1.5, h * 0.2);
      b.box(w, h, 0.5, { x: x0 + w / 2, z: -0.25, tint: body, plain: true });
      b.box(w + 0.3, rh, 0.08, { x: x0 + w / 2, y: h - rh, z: 0.03, tint: roofC, plain: true, noShadow: true });
      const cols = Math.max(2, Math.round(w / 1.5));
      const fh = (h - rh - 0.3) / floors;
      for (let f = 0; f < floors; f++) {
        for (let c = 0; c < cols; c++) {
          const cx = x0 + ((c + 0.5) * w) / cols;
          const door = f === 0 && c === Math.floor(cols / 2);
          b.box(door ? 0.8 : 0.56, door ? fh * 0.82 : fh * 0.5, 0.05, { x: cx, y: f * fh + (door ? 0 : fh * 0.3), z: 0.02, tint: far ? dark.clone().lerp(body, 0.35) : dark, plain: true, noShadow: true });
        }
      }
    };
    // 【图与测绘】每边五道"八"字断墙，前后距离渐次增大；【推定】每道墙多长、多高、斜多少
    // 越往后墙越矮、两墙之间越窄、颜色越淡 —— 透视是做出来的，不只是看出来的
    let fx = X.flatX0;
    for (let k = 0; k < 5; k++) {
      const len = 13 - k * 0.7;
      const h0 = 7.4 - k * 0.73;
      const inner = X.lakeHW + 2 - k * 4.9; // 头一道的开口比河面略宽，一道比一道窄
      const ang = (28 * Math.PI) / 180;
      const fade = k / 4;
      for (const s of [-1, 1]) {
        // 内端（靠中轴、偏东）到外端（偏西）
        const ix = fx;
        const iz = EZ + s * inner;
        const ox = fx - Math.sin(ang) * len;
        const oz = EZ + s * (inner + Math.cos(ang) * len);
        // 走向取"面朝西"的那个方向：北边从外端走到内端，南边从内端走到外端
        const [ax, az, bx, bz] = s < 0 ? [ox, oz, ix, iz] : [ix, iz, ox, oz];
        root.at({ x: ax, z: az, ry: yawOf(bx - ax, bz - az), region: s < 0 ? 'xfhN' : 'xfhS' }, (b) => {
          let x = 0;
          let n = 0;
          while (x < len - 0.5) {
            const w = Math.min(len - x, rr.range(3.2, 5.2));
            const hh = h0 * rr.range(0.72, 1.0);
            const warm = rr.range(0, 1);
            const body = new THREE.Color(0.86 - warm * 0.12, 0.78 - warm * 0.16, 0.62 - warm * 0.2).lerp(new THREE.Color(0.72, 0.78, 0.84), fade * 0.55);
            const roofC = (n % 2 ? new THREE.Color(0.42, 0.24, 0.18) : new THREE.Color(0.3, 0.33, 0.4)).lerp(new THREE.Color(0.6, 0.66, 0.74), fade * 0.5);
            house(b, x, w, hh, body, roofC, k > 2, n % 2 === 0);
            x += w;
            n++;
          }
          // 墙背后的砖垛（从侧面看得到它只是一道墙）
          for (const t of [0.15, 0.5, 0.85]) b.box(0.6, h0 * 0.6, 1.2, { x: len * t, z: -1.0, mat: 'stone', tint: new THREE.Color(0.5, 0.5, 0.52), plain: true });
        });
      }
      fx += 8 + k * 2.5; // 四道间距合起来和原先差不多（约 47 米），一道比一道宽
    }
    // 尽头：一道画着远山和天的大墙
    root.at({ x: X.backX, z: EZ, ry: -Math.PI / 2, region: 'xfhBack' }, (b) => {
      b.box(22, 7.4, 0.5, { z: -0.25, tint: new THREE.Color(0.5, 0.68, 0.95), plain: true });
      const ridge = (seed, amp, base) => {
        const pts = [[-11, 0]];
        for (let i = 0; i <= 22; i++) {
          const t = i / 22;
          pts.push([-11 + t * 22, base + amp * (0.55 + 0.45 * Math.sin(t * 9.4 + seed) * Math.cos(t * 4.1 + seed * 2)) * (0.6 + 0.4 * Math.sin(t * Math.PI))]);
        }
        pts.push([11, 0]);
        return extrudeOutline(pts, 0.06);
      };
      b.add(G('xf-back-far', () => ridge(1.3, 3.4, 2.6)), { z: 0.04, tint: new THREE.Color(0.4, 0.5, 0.72), noShadow: true });
      b.add(G('xf-back-near', () => ridge(4.1, 2.2, 1.5)), { z: 0.1, tint: new THREE.Color(0.3, 0.44, 0.36), noShadow: true });
      b.box(22.6, 0.3, 0.8, { y: 7.4, z: -0.25, mat: 'stone', plain: true });
    });

    // 【铜版画·湖东线法画】布景两侧、临河各一座券门小楼：一格格的石墙，大券洞，四坡尖顶上立宝珠
    for (const s of [-1, 1]) {
      root.at({ x: X.lakeX1 + 13, z: EZ + s * (X.lakeHW + 5), ry: -Math.PI / 2, region: s < 0 ? 'xfhN' : 'xfhS', mat: 'stone', group: 'xf-wall' }, (b) => {
        const W = 7.6;
        const D = 5.6;
        const PHt = 4.4;
        for (const d of [-1, 1]) b.wall(2.0, PHt, D, { x: d * (W / 2 - 1.0), course: PHt / 8, block: 1.0 });
        b.add(gArchHead, { y: PHt, sx: W, sy: 3.4, sz: D / 0.4, fate: 'rise' });
        const top = PHt + 0.72 * 3.4;
        b.box(W + 0.5, 0.5, D + 0.5, { y: top, mat: 'marble', fate: 'rise' });
        const rf = () => polyRoof({ n: 4, r: 5.6, topR: 0, rise: 2.7, tile: 0.34, a0: Math.PI / 4 });
        b.at({ y: top + 0.5, sz: (D + 1.4) / (W + 1.4) }, (r) => {
          r.add(G('xf-lodge-soffit', () => rf().soffit), { y: 0.1, mat: 'wood', group: 'xf-roof', fate: 'rise' });
          r.add(G('xf-lodge-tiles', () => rf().tiles), { mat: 'tileBlue', group: 'xf-roof', fate: 'rise', order: 0.8 });
          r.add(G('xf-lodge-hips', () => rf().hips), { mat: 'glazeYellow', group: 'xf-roof', fate: 'rise', order: 0.9 });
        });
        b.add(G('xf-lodge-ball', () => lathe([[0, 0], [0.3, 0], [0.32, 0.12], [0.16, 0.24], [0.14, 0.4], [0.4, 0.62], [0.46, 0.9], [0.36, 1.14], [0.12, 1.3], [0, 1.36]], 12)), { y: top + 3.1, mat: 'gold', group: 'xf-top', fate: 'pop' });
        // 券洞两边的壁柱和小石瓶
        for (const d of [-1, 1]) {
          b.box(0.6, top, 0.3, { x: d * (W / 2 - 0.3), z: D / 2 + 0.1, mat: 'marble', group: 'xf-order', fate: 'rise', plain: true });
          b.add(gUrn, { x: d * (W / 2 - 0.3), y: top + 0.5, z: D / 2 - 0.2, s: 0.8, mat: 'marble', group: 'xf-top', fate: 'pop' });
        }
      });
    }
  }

  return out;
}
