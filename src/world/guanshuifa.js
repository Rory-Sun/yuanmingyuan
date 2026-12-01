import * as THREE from 'three';
import { Builder } from './pieces.js';
import { L } from './layout.js';
import { extrudeOutline, lathe, merge, spiralBand, xf } from '../geo/kit.js';
import { archHalf, baseProfile, corniceProfile, mirrorX, obelisk, ringMolding, shellFan, urn } from '../geo/classical.js';
import { carvedScreen } from '../geo/carved.js';

/**
 * 观水法 —— 乾隆皇帝观赏大水法喷泉的地方（乾隆二十四年，1759），坐南朝北，正对石龛。
 *
 * 现状依据：五扇石雕屏风（刻西洋军旗、甲胄、刀剑、枪炮）与两座汉白玉方塔今天仍立在原处 ——
 *           它们清末曾被运往朗润园，1977 年运回复位。
 * 复原依据：铜版画《观水法正面》：屏风前设宝座，下承扇形台阶，两侧为巴洛克式石门。
 */
export function buildGuanshuifa(pieces) {
  const C = L.guan;
  const R = 15; // 屏风所在圆弧的半径：五扇屏风微微内弧，环抱宝座
  const backZ = C.z + 2.4;
  const arcZ = backZ - R;

  pieces.zone('guan', { cx: C.x, cz: C.z - 1, rx: 15, rz: 6, piles: [[-7, C.z - 2, 3, 0.6], [8, C.z - 1, 3, 0.7]] });
  pieces.phase('guan', 0.36, 0.62);
  pieces.phase('guan-top', 0.6, 0.78);
  for (const g of ['guan', 'guan-top']) pieces.patina(g, 0.2); // 与大水法同年（1759）

  const b = new Builder(pieces, { mat: 'marble', group: 'guan', zone: 'guan', seed: 613, lostAs: 'pop' });
  const G = (key, f) => pieces.geo(key, f);

  const PANEL_W = 2.35;
  const PANEL_H = 2.75;
  const PLINTH_H = 0.95;
  const gPlinth = G('guan-plinth', () => {
    const core = new THREE.BoxGeometry(PANEL_W, PLINTH_H, 0.6);
    core.translate(0, PLINTH_H / 2, 0);
    return merge([core, ringMolding(baseProfile(0.34, 0.12), PANEL_W, 0.6), xf(ringMolding(corniceProfile(0.26, 0.12), PANEL_W, 0.6), { y: PLINTH_H - 0.26 })]);
  });
  const gPanelCap = G('guan-panel-cap', () => {
    const core = new THREE.BoxGeometry(PANEL_W + 0.1, 0.3, 0.5);
    core.translate(0, 0.15, 0);
    return merge([core, ringMolding(corniceProfile(0.3, 0.16), PANEL_W + 0.1, 0.5)]);
  });
  const POST_H = PLINTH_H + PANEL_H + 0.42;
  const gPost = G('guan-post', () => {
    const shaft = new THREE.BoxGeometry(0.52, POST_H, 0.62);
    shaft.translate(0, POST_H / 2, 0);
    return merge([shaft, ringMolding(baseProfile(0.4, 0.1), 0.52, 0.62), xf(ringMolding(corniceProfile(0.32, 0.14), 0.52, 0.62), { y: POST_H - 0.32 })]);
  });
  const gUrn = G('urn-s', () => urn(0.78, 0.26));
  const gCrest = G('guan-crest', () => {
    const scroll = extrudeOutline(spiralBand(0, 0, 0.36, 0.03, 1.4, 0.1, Math.PI, -1, 24), 0.3);
    return merge([xf(shellFan(0.7, 0.26, 7), { y: 0.05 }), xf(scroll, { x: 0.86, y: 0.36 }), xf(mirrorX(scroll), { x: -0.86, y: 0.36 })]);
  });

  const dTheta = (PANEL_W + 0.56) / R;
  const place = (theta, fn) => {
    const x = C.x + Math.sin(theta) * R;
    const z = arcZ + Math.cos(theta) * R;
    b.at({ x, z, ry: theta + Math.PI }, fn); // 屏风面朝圆心（北）
  };

  // ---------- 五扇石雕屏风 ----------
  for (let i = -2; i <= 2; i++) {
    place(i * dTheta, (bb) => {
      bb.add(gPlinth, { fate: 'survive', lean: 0.006 });
      // 三种构图按 甲 乙 丙 乙 甲 排开，两侧的左右相反，五扇合起来是对称的
      const kind = [0, 1, 2, 1, 0][i + 2];
      const gScreen = G(`guan-screen-${kind}-${i > 0 ? 'm' : 'n'}`, () => carvedScreen(PANEL_W, PANEL_H, kind, i > 0));
      bb.add(gScreen, { y: PLINTH_H, mat: 'marbleRelief', fate: 'survive', lean: 0.006 });
      bb.add(gPanelCap, { y: PLINTH_H + PANEL_H, fate: i === 0 ? 'survive' : [0.5, 0.3] });
      if (i === 0) bb.add(gCrest, { y: PLINTH_H + PANEL_H + 0.3, fate: 'pop', group: 'guan-top' });
    });
  }
  for (let i = -3; i <= 2; i++) {
    place((i + 0.5) * dTheta, (bb) => {
      bb.add(gPost, { fate: [0.55, 0.25], lean: 0.01 });
      bb.add(gUrn, { y: POST_H, fate: 'pop', group: 'guan-top' });
    });
  }

  // ---------- 两座汉白玉方塔 ----------
  const gTower = G('guan-tower', () => {
    const ped = new THREE.BoxGeometry(1.7, 1.25, 1.7);
    ped.translate(0, 0.625, 0);
    return merge([ped, ringMolding(baseProfile(0.4, 0.14), 1.7, 1.7), xf(ringMolding(corniceProfile(0.3, 0.16), 1.7, 1.7), { y: 0.95 }), xf(obelisk(1.5, 4.3), { y: 1.25 })]);
  });
  for (const s of [-1, 1]) b.add(gTower, { x: C.x + s * 11.5, z: C.z + 0.4, fate: 'survive', lean: 0.008 });

  // ---------- 宝座台：扇形台阶 ----------
  const tier = (r, h) => {
    const g = new THREE.CylinderGeometry(r, r, h, 36, 1, false, Math.PI / 2, Math.PI);
    g.translate(0, h / 2, 0);
    return g;
  };
  [5.6, 4.9, 4.2].forEach((r, k) => {
    b.add(G(`guan-step-${k}`, () => tier(r, 0.19)), { x: C.x, y: k * 0.18, z: C.z + 1.5, mat: 'stone', fate: k === 0 ? 'survive' : [0.3, 0.3], lean: 0.004 });
  });

  // ---------- 宝座、香炉、两侧石门（今皆无存） ----------
  const gThrone = G('guan-throne', () => {
    const base = new THREE.BoxGeometry(2.3, 0.5, 1.5);
    base.translate(0, 0.25, 0);
    const seat = new THREE.BoxGeometry(1.9, 0.26, 1.2);
    seat.translate(0, 0.63, 0.05);
    const back = extrudeOutline([[-1.0, 0], [1.0, 0], [1.05, 1.0], [0.7, 1.45], [0.25, 1.4], [0, 1.75], [-0.25, 1.4], [-0.7, 1.45], [-1.05, 1.0]], 0.16, { bevel: 0.03 });
    back.translate(0, 0.76, 0.62);
    const parts = [base, seat, back];
    for (const s of [-1, 1]) {
      const arm = extrudeOutline([[0, 0], [1.1, 0], [1.1, 0.34], [0.8, 0.5], [0.3, 0.5], [0, 0.82]], 0.14, { bevel: 0.02 });
      arm.rotateY(Math.PI / 2);
      arm.translate(s * 0.92, 0.76, 0.66);
      parts.push(arm);
    }
    return merge(parts);
  });
  const gCushion = G('guan-cushion', () => {
    const g = new THREE.BoxGeometry(1.6, 0.16, 1.0);
    g.translate(0, 0.84, 0.02);
    return g;
  });
  // 宝座背靠屏风、面朝北：几何体的靠背在 +z（南），无需旋转
  b.at({ x: C.x, y: 0.56, z: C.z + 0.9, group: 'guan-top' }, (bb) => {
    bb.add(gThrone, { mat: 'gold', fate: 'pop' });
    bb.add(gCushion, { mat: 'silk', fate: 'pop' });
  });
  const gCenser = G('guan-censer', () => {
    const bowl = lathe([[0, 0.5], [0.2, 0.5], [0.42, 0.7], [0.5, 0.95], [0.44, 1.12], [0.5, 1.2], [0.5, 1.26], [0.3, 1.34], [0.36, 1.5], [0.18, 1.75], [0.06, 1.8], [0.1, 1.95], [0, 2.0]], 14);
    const parts = [bowl];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const leg = new THREE.CylinderGeometry(0.05, 0.08, 0.6, 6);
      leg.translate(Math.cos(a) * 0.3, 0.3, Math.sin(a) * 0.3);
      parts.push(leg);
    }
    return merge(parts);
  });
  const gPed = G('guan-pedestal', () => {
    const core = new THREE.CylinderGeometry(0.6, 0.7, 1.1, 8);
    core.translate(0, 0.55, 0);
    const top = new THREE.CylinderGeometry(0.76, 0.66, 0.16, 8);
    top.translate(0, 1.18, 0);
    return merge([core, top]);
  });
  for (const s of [-1, 1]) {
    b.add(gPed, { x: C.x + s * 6.6, z: C.z - 2.2, fate: 'pop' });
    b.add(gCenser, { x: C.x + s * 6.6, y: 1.26, z: C.z - 2.2, mat: 'brass', fate: 'pop', group: 'guan-top' });
  }
  // 两侧的巴洛克式石门
  const gGateR = G('guan-gate-r', () => archHalf(1.0, 0.5, 2.0, 1.0, 0.8, 0.42));
  const gGateL = G('guan-gate-l', () => mirrorX(archHalf(1.0, 0.5, 2.0, 1.0, 0.8, 0.42)));
  for (const s of [-1, 1]) {
    b.at({ x: C.x + s * 17, z: C.z + 1.2 }, (bb) => {
      for (const side of [-1, 1]) bb.wall(0.95, 3.0, 0.8, { x: side * 1.5, course: 0.75, block: 0.95, fate: [0.0, 0.4] });
      bb.add(gGateR, { y: 3.0, fate: 'pop' });
      bb.add(gGateL, { y: 3.0, fate: 'pop' });
      bb.add(gUrn, { y: 4.0, fate: 'pop', group: 'guan-top' });
    });
  }

  pieces.rubble(22, 'guan', { seed: 6131, max: 1.0 });
}
