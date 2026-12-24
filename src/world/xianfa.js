import * as THREE from 'three';
import { Builder } from './pieces.js';
import { L } from './layout.js';
import { extrudeOutline, flatShape, lathe, merge } from '../geo/kit.js';
import { urn } from '../geo/classical.js';
import { balustrade, column, yawOf } from './parts.js';
import { polyRoof, ringOf } from './fangwaiguan.js';
import { archHead } from './xieqiqu.js';

/**
 * 东段：线法山门、线法山、线法山东门、方河、线法画（线法墙）。西洋楼最东头的一组，是一出"透视布景戏"：
 * 人站在线法山上往东看，隔着一百四十米长的方河，对岸一道道画着西洋街景的断墙由近及远排开，像戏台上的布景。
 *
 * 依据分三等，代码里逐处注明：
 *   【遗址】卫星图上相对真实的大水法量的（±2 米）：方河今天还在 —— 西头、东头的位置和水面的宽度；
 *           往东的游人道到头的地方（取作线法山门）；林间一小块浅色（取作东门）。线法山整个在树冠下面，量不到。
 *   【铜版画】《线法山门正面》《线法山正面》《线法山东门》《湖东线法画》：两座门的样子、门前成行成列的三层塔形修剪树、
 *           圆山顶上的八角亭、山脚的矮墙和门柱、方河东岸的半圆踏步和抹角、两座券门小楼、楼后画着街景的布景墙和尽头的远山。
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
  const rocks = [0, 1, 2].map((k) => need(`bank-rock-${k}`));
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
  const gTopiary = G('xf-topiary', () => {
    const parts = [];
    const trunk = new THREE.CylinderGeometry(0.09, 0.12, 0.9, 6);
    trunk.translate(0, 0.45, 0);
    parts.push(trunk);
    [[1.25, 1.35], [0.98, 2.35], [0.68, 3.2]].forEach(([r, y]) => {
      const s = new THREE.SphereGeometry(r, 12, 8);
      s.scale(1, 0.72, 1);
      s.translate(0, y, 0);
      parts.push(s);
    });
    const g = merge(parts);
    g.deleteAttribute('uv');
    return g;
  });
  const green = { mat: 'hedge', group: 'garden', fate: 'rise' };
  const rockery = (b, cx, cz, n, rr, o = {}) => {
    for (let k = 0; k < n; k++) {
      // 叠石：许多块半米到一米多的石头堆成一座小山，越靠中间堆得越高
      const a = rr.range(0, 6.28);
      const t = Math.sqrt(rr.next());
      const d = t * 3.4;
      const s = rr.range(0.9, 2.1);
      const g = rr.range(0.46, 0.6);
      b.add(rr.pick(rocks), { x: cx + Math.cos(a) * d, y: (1 - t) * rr.range(0.6, 2.3), z: cz + Math.sin(a) * d * 1.7, ry: rr.range(0, 6.28), rz: rr.range(-0.4, 0.4), sx: s * rr.range(0.7, 1.1), sy: s * rr.range(1.0, 1.9), sz: s * rr.range(0.7, 1.1), mat: 'stone', tint: new THREE.Color(g, g, g * 0.96), group: 'xf-base', fate: 'rise', ...o });
    }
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
   * 一座牌楼式的西洋门。局部坐标：面阔沿 x，厚沿 z。
   * three：两侧开间是不是也开门洞（东门三个门洞，西门只有正中一个、两边是假门）；turret：两侧开间顶上是不是起小楼
   */
  const gate = (b, { three, turret, zone }) => {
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
    for (const s of [-1, 1]) {
      for (const z of [-TH / 2 - 0.42, TH / 2 + 0.42]) for (const dx of [-0.38, 0.38]) column(b, { x: s * (CWd / 2 + GM / 2) + dx, z, r: 0.25, pedestal: 1.0, shaft: 4.1, capH: 0.55, group: 'xf-order', zone });
    }
    b.box(CWd + 2 * GM + 0.8, 0.62, TH + 1.5, { y: top, group: 'xf-wall', fate: 'rise', order: 0.9 });
    b.box(CWd + 2 * GM + 1.2, 0.2, TH + 1.9, { y: top + 0.62, group: 'xf-wall', fate: 'rise', order: 0.95 });
    b.box(CWd - 0.6, 1.0, TH - 0.3, { y: top + 0.82, group: 'xf-top', fate: 'rise' });
    for (const z of [0.3, -0.3]) b.add(gCrest, { y: top + 1.82, z, ry: z < 0 ? Math.PI : 0, s: 1.7, group: 'xf-top', fate: 'pop' });
    // 两侧
    const SH = 5.3;
    for (const s of [-1, 1]) {
      const cx = s * (CWd / 2 + GM + SW / 2);
      if (three) {
        // 侧门洞：宽 1.9 米的圆券
        const SP = 2.9;
        const AW = 2.4;
        const ASY = 2.0;
        const PW = (SW - AW * 0.8) / 2;
        for (const d of [-1, 1]) b.wall(PW, SP + 0.72 * ASY, TH - 0.2, { x: cx + d * (SW / 2 - PW / 2), mat: 'stone', group: 'xf-wall', course: (SP + 0.72 * ASY) / 8, block: 0.9, ruin, zone });
        b.add(gArchHead, { x: cx, y: SP, sx: AW, sy: ASY, sz: (TH - 0.2) / 0.4, mat: 'stone', group: 'xf-wall', fate: 'rise' });
        b.box(SW, SH - SP - 0.72 * ASY, TH - 0.2, { x: cx, y: SP + 0.72 * ASY, mat: 'stone', group: 'xf-wall', fate: 'rise', plain: true });
      } else {
        b.wall(SW, SH, TH - 0.2, { x: cx, mat: 'stone', group: 'xf-wall', course: SH / 10, block: 1.0, ruin, zone });
        // 假门：一块凹进去的石心，上头一朵小山花
        for (const z of [(TH - 0.2) / 2, -(TH - 0.2) / 2]) {
          b.box(1.7, 3.3, 0.14, { x: cx, y: 0.3, z, group: 'xf-order', fate: 'rise', plain: true });
          b.box(2.1, 0.22, 0.3, { x: cx, y: 3.6, z, group: 'xf-order', fate: 'rise', plain: true });
          b.add(gCrest, { x: cx, y: 3.82, z: z + Math.sign(z) * 0.1, ry: z < 0 ? Math.PI : 0, s: 0.62, group: 'xf-top', fate: 'pop' });
        }
      }
      b.box(0.56, SH, TH + 0.2, { x: s * (CWd / 2 + GM + SW + 0.1), group: 'xf-order', fate: [0.12, 0.3], zone });
      b.box(SW + 1.0, 0.5, TH + 0.5, { x: cx + s * 0.2, y: SH, group: 'xf-wall', fate: 'rise', order: 0.9 });
      b.box(SW + 1.3, 0.18, TH + 0.8, { x: cx + s * 0.2, y: SH + 0.5, group: 'xf-wall', fate: 'rise', order: 0.95 });
      if (turret) {
        // 【铜版画·东门】两侧开间顶上各起一座小楼，尖顶上立宝瓶
        b.box(1.9, 2.0, TH + 0.1, { x: cx, y: SH + 0.68, group: 'xf-top', fate: 'rise' });
        for (const d of [-1, 1]) b.box(0.3, 2.0, TH + 0.3, { x: cx + d * 0.95, y: SH + 0.68, group: 'xf-top', fate: 'rise', plain: true });
        for (const z of [(TH + 0.1) / 2, -(TH + 0.1) / 2]) b.box(0.9, 1.3, 0.1, { x: cx, y: SH + 1.0, z, mat: 'stone', tint: new THREE.Color(0.2, 0.2, 0.22), group: 'xf-top', fate: 'rise', plain: true, noShadow: true });
        b.box(2.6, 0.24, TH + 0.8, { x: cx, y: SH + 2.68, group: 'xf-top', fate: 'rise' });
        // 石砌的钟形小顶
        b.add(G('xf-turret-roof', () => {
          const g = lathe([[1.75, 0], [1.6, 0.25], [1.05, 0.6], [0.7, 1.05], [0.52, 1.5], [0.3, 1.8], [0, 1.9]], 4);
          g.rotateY(Math.PI / 4);
          g.scale(1, 1, 0.8);
          return g;
        }), { x: cx, y: SH + 2.92, group: 'xf-top', fate: 'rise' });
        b.add(gUrn, { x: cx, y: SH + 4.75, s: 0.8, group: 'xf-top', fate: 'pop' });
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
      half = gate(b, { three: false, turret: false, zone: 'xfg' });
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

      // 山顶：【铜版画】一座八角的西式亭子，每面一个券洞，重檐，顶上一根高高的宝顶
      b.at({ y: X.hillH, region: 'xfTop' }, (p) => {
        const R = 3.3;
        const ST = 0.5;
        const H1 = 4.0;
        p.add(G('xf-pav-base', () => {
          const g = new THREE.CylinderGeometry(R + 1.0, R + 1.25, ST, 8);
          g.rotateY(Math.PI / 8);
          g.translate(0, ST / 2, 0);
          return g;
        }), { mat: 'stone', group: 'xf-base', fate: 'survive', old: true, sink: 0.2, dirt: 0.85 });
        const ap = R * Math.cos(Math.PI / 8);
        const side = 2 * R * Math.sin(Math.PI / 8);
        const v = ringOf(R, 8, Math.PI / 8);
        const PHt = 2.5;
        for (let j = 0; j < 8; j++) {
          const a = Math.PI / 4 + (j / 8) * Math.PI * 2;
          p.add(gArchHead, { x: Math.cos(a) * ap, y: ST + PHt, z: Math.sin(a) * ap, ry: Math.PI / 2 - a, sx: side, sy: (H1 - PHt) / 0.72, group: 'xf-wall', fate: 'rise' });
          p.box(0.62, H1, 0.62, { x: v[j][0], y: ST, z: v[j][1], ry: -(Math.PI / 8 + (j / 8) * Math.PI * 2), group: 'xf-base', fate: [0, 0.3] });
        }
        const ring = (key, r0, r1, h) => G(key, () => {
          const g = new THREE.CylinderGeometry(r0, r1, h, 8);
          g.rotateY(Math.PI / 8);
          g.translate(0, h / 2, 0);
          return g;
        });
        p.add(ring('xf-pav-ring', R + 0.5, R + 0.25, 0.4), { y: ST + H1, group: 'xf-wall', fate: 'rise', order: 1 });
        const lower = () => polyRoof({ n: 8, r: R + 1.3, topR: 2.3, rise: 1.5, tile: 0.3 });
        const upper = () => polyRoof({ n: 8, r: 2.9, topR: 0, rise: 2.3, tile: 0.3 });
        const roof = { group: 'xf-roof', fate: 'rise' };
        const y1 = ST + H1 + 0.4;
        p.add(G('xf-pav-l-soffit', () => lower().soffit), { y: y1 + 0.1, mat: 'wood', ...roof });
        p.add(G('xf-pav-l-tiles', () => lower().tiles), { y: y1, mat: 'glazeBlue', ...roof, order: 0.8 });
        p.add(G('xf-pav-l-hips', () => lower().hips), { y: y1, mat: 'glazeYellow', ...roof, order: 0.9 });
        p.add(ring('xf-pav-drum', 2.25, 2.25, 1.5), { y: y1 + 1.3, mat: 'plaster', group: 'xf-roof', fate: 'rise' });
        const y2 = y1 + 2.8;
        p.add(G('xf-pav-u-soffit', () => upper().soffit), { y: y2 + 0.1, mat: 'wood', ...roof });
        p.add(G('xf-pav-u-tiles', () => upper().tiles), { y: y2, mat: 'glazeBlue', ...roof, order: 0.85 });
        p.add(G('xf-pav-u-hips', () => upper().hips), { y: y2, mat: 'glazeYellow', ...roof, order: 0.95 });
        p.add(G('xf-pav-finial', () => lathe([[0, 0], [0.42, 0], [0.45, 0.14], [0.22, 0.3], [0.18, 0.55], [0.4, 0.85], [0.46, 1.2], [0.3, 1.5], [0.12, 1.7], [0.09, 2.1], [0.2, 2.25], [0.08, 2.45], [0.05, 3.0], [0, 3.1]], 12)), { y: y2 + 2.2, mat: 'gold', group: 'xf-top', fate: 'pop', order: 1 });
        // 山顶平台边上一圈栏杆，盘道上来的地方（正东）断开
        const edge = ringOf(X.hillTop - 0.5, 28, Math.PI / 28).filter(([x, z]) => !(x > 0 && Math.abs(z) < 2.4));
        // filter 之后的点从正东偏北绕一整圈回到正东偏南，正好是一段不闭合的弧
        const start = edge.findIndex(([x, z]) => x > 0 && z > 0);
        const arc = [...edge.slice(start), ...edge.slice(0, start)];
        balustrade(p, arc, { y: 0.02, h: 0.95, bay: 1.5, group: 'xf-top', fate: [0, 0.03] });
      });
    });
  }

  // ====================================================================== 线法山东门
  {
    pieces.zone('xfe', { cx: X.egateX, cz: EZ, rx: 4, rz: 9, piles: [{ x: X.egateX + 1, z: EZ - 4, r: 3 }, { x: X.egateX - 1, z: EZ + 5, r: 3 }] });
    const root = new Builder(pieces, { mat: 'marble', group: 'xf-order', seed: 1762, lostAs: 'pop', region: 'xfEgate' });
    let half = 0;
    root.at({ x: X.egateX, z: EZ, ry: Math.PI / 2 }, (b) => {
      half = gate(b, { three: true, turret: true, zone: 'xfe' });
    });
    panelWall(root, X.egateX, EZ - half, E.z0, 'xfEgate');
    panelWall(root, X.egateX, EZ + half, E.z1, 'xfEgate');
    // 【铜版画·线法山东门】门外（东面）一条墁道，两边散着几棵修剪树，再外是叠石
    const rr = root.rng;
    for (const s of [-1, 1]) {
      for (const [dx, dz] of [[5, 5.5], [9.5, 7.5], [14, 6], [6.5, 11.5], [12, 12.5], [17.5, 10.5]]) root.add(gTopiary, { x: X.egateX + dx, z: EZ + s * dz, s: 0.92, ...green });
      rockery(root, X.egateX + 9, EZ + s * 22, 34, rr);
      rockery(root, X.egateX + 20, EZ + s * 19, 24, rr);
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
