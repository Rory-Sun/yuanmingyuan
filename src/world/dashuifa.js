import * as THREE from 'three';
import { Builder } from './pieces.js';
import { L } from './layout.js';
import { extrudeOutline, merge, spiralBand, surface, xf } from '../geo/kit.js';
import { mirrorX, obelisk, pierCap, shellFan, urn } from '../geo/classical.js';
import { lionMask } from '../geo/statues.js';
import { carvedArchHalf, carvedCartouche, carvedConsole, carvedPierShaft, carvedRamp } from '../geo/carved.js';
import { mirrorR } from '../geo/reliefgeo.js';

/**
 * 大水法 —— 石龛式喷泉主体（乾隆二十四年，1759）。
 *
 * 现状依据：遗址照片。中央两墩与卷耳券顶、东侧一墩、两翼涡卷坡、三层条石基座至今屹立，
 *           西侧石墩仅余涡卷座，其余构件或散落或无存。
 * 复原依据：铜版画《大水法正面》及通行复原图 —— 龛内狮首吐水成七层水帘，券顶有贝壳冠饰，两侧墩顶立石塔。
 */
export function buildDashuifa(pieces, scene, materials) {
  const N = L.niche;
  const Y0 = N.baseTop; // 基座顶面
  const YP = Y0 + 0.3; // 墩座顶面：涡卷座由此起
  const PZ = N.pierZ;
  const PD = N.pierD;
  const PW = N.pierW;
  const HX = N.span / 2;
  const HW = N.baseHalfW;
  const CON_H = 1.85;
  const SHAFT_H = 2.05;
  const CAP_H = 0.7;
  const PIER_H = CON_H + SHAFT_H + CAP_H;
  const SPRING = YP + PIER_H; // 起拱线

  pieces.zone('niche', {
    cx: 0, cz: 7.5, rx: 19, rz: 8,
    piles: [[-6.5, 3.0, 3.6, 1.1], [7.5, 3.2, 4.2, 1.3], [0.5, 4.5, 3.2, 0.9], [-12.5, 3.4, 3, 0.8], [13, 4, 3, 0.7]],
    avoid: (x, z) => z < N.baseZ1 + 0.5 && Math.abs(x) < HW + 0.5,
  });
  pieces.phase('niche-base', 0.04, 0.26);
  pieces.phase('niche', 0.12, 0.48);
  pieces.phase('niche-top', 0.44, 0.62);
  pieces.phase('cascade', 0.28, 0.46);
  pieces.phase('rubble', 0.0, 0.13);
  // 大水法建成于乾隆二十四年（1759），到远瀛观落成时已经风吹雨打二十四年：复原后仍带几分旧色
  for (const g of ['niche-base', 'niche', 'niche-top', 'cascade']) pieces.patina(g, 0.2);

  // 基座里的夯土芯：条石缺失处露出的是土，而不是空洞
  const core = new THREE.Mesh(new THREE.BoxGeometry(HW * 2 - 1.2, Y0 - 0.3, N.baseZ1 - N.baseZ0 - 1.0), materials.earth);
  core.position.set(0, (Y0 - 0.3) / 2, (N.baseZ0 + N.baseZ1) / 2 - 0.3);
  core.castShadow = core.receiveShadow = true;
  scene.add(core);

  const b = new Builder(pieces, { mat: 'stone', group: 'niche-base', zone: 'niche', seed: 501 });
  const G = (key, f) => pieces.geo(key, f);

  // ---------- 三层条石基座 ----------
  b.wall(HW * 2, Y0, 0.9, { z: N.baseZ1 - 0.45, course: 0.7, block: 1.6, fate: [0.74, 0.2] });
  for (const s of [-1, 1]) {
    b.at({ x: s * (HW - 0.45), z: (N.baseZ0 + N.baseZ1 - 0.9) / 2, ry: Math.PI / 2 }, (bb) =>
      bb.wall(N.baseZ1 - N.baseZ0 - 0.9, Y0, 0.9, { course: 0.7, block: 1.4, fate: [0.6, 0.3] }),
    );
  }
  {
    const x0 = -HW + 0.9;
    const x1 = HW - 0.9;
    const z0 = N.baseZ0;
    const z1 = N.baseZ1 - 0.9;
    const cols = 14;
    const rows = 2;
    const sw = (x1 - x0) / cols;
    const sd = (z1 - z0) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        b.box(sw - 0.012, 0.22, sd - 0.012, { x: x0 + (c + 0.5) * sw, y: Y0 - 0.224, z: z0 + (r + 0.5) * sd, mat: 'paving', fate: [0.5, 0.15] });
      }
    }
  }
  // 墩座：石墩下通长的一层垫石
  b.wall(24.6, 0.3, PD + 0.5, { y: Y0, z: PZ, course: 0.3, block: 2.3, fate: [0.72, 0.2] });

  // ---------- 石墩：涡卷座 + 墩身 + 柱帽 ----------
  // 雕刻面与石身合成一个构件：涡卷座满刻莨苕卷草，墩身嵌板里一挂葡萄垂饰
  const C = L.carve;
  const gCon = G('dsf-console', () => carvedConsole(C.console.tw, C.console.bw, C.console.H, PD));
  const gShaft = G('dsf-shaft', () => carvedPierShaft(PW, SHAFT_H, PD));
  const gCap = G('dsf-cap', () => pierCap(PW, PD, CAP_H, 0.26));
  const pier = (x, f) =>
    b.at({ x, y: YP, z: PZ, mat: 'marbleRelief', group: 'niche' }, (bb) => {
      bb.add(gCon, { fate: f.con, lean: f.lean || 0, sink: f.sink || 0 });
      bb.add(gShaft, { y: CON_H, fate: f.shaft, ruin: f.shaftRuin });
      // 墩身倒了的那一根：涡卷座上还留着一截残段（复原后被完整的墩身包在里面）
      if (f.shaft !== 'survive') bb.box(PW - 0.03, 0.62, PD - 0.03, { y: CON_H, mat: 'marble', fate: 'survive', lean: 0.02 });
      bb.add(gCap, { y: CON_H + SHAFT_H, mat: 'marble', fate: f.cap });
    });
  const alive = { con: 'survive', shaft: 'survive', cap: 'survive' };
  pier(-HX, alive);
  pier(HX, alive);
  pier(N.sideX, alive); // 东侧石墩：至今完好
  pier(-N.sideX, { con: 'survive', lean: 0.035, sink: 0.12, shaft: 'debris', cap: 'debris', shaftRuin: { x: -6.4, y: 0.36, z: 7.6, rx: -Math.PI / 2 + 0.07, ry: 0.6, rz: 0.03 } }); // 西侧：只剩涡卷座和一截残段，带雕刻的墩身倒在草里

  // ---------- 卷耳券顶 ----------
  const archArgs = [C.arch.a, C.arch.rise, C.arch.xout, C.arch.htop, PD, C.arch.rr];
  const gArchR = G('dsf-arch-r', () => carvedArchHalf(...archArgs));
  const gArchL = G('dsf-arch-l', () => mirrorR(carvedArchHalf(...archArgs)));
  b.add(gArchR, { y: SPRING, z: PZ, mat: 'marbleRelief', group: 'niche', fate: 'survive' });
  b.add(gArchL, { y: SPRING, z: PZ, mat: 'marbleRelief', group: 'niche', fate: 'survive' });

  // ---------- 两翼涡卷坡 ----------
  const gRampR = G('dsf-ramp-r', () => carvedRamp(C.ramp.len, C.ramp.h0, 1.3, C.ramp.er));
  const gRampL = G('dsf-ramp-l', () => mirrorR(carvedRamp(C.ramp.len, C.ramp.h0, 1.3, C.ramp.er)));
  const rampX = N.sideX + PW / 2 + 0.55;
  b.add(gRampR, { x: rampX, y: YP, z: PZ, mat: 'marbleRelief', group: 'niche', fate: 'survive', lean: 0.012 });
  b.add(gRampL, { x: -rampX, y: YP, z: PZ, mat: 'marbleRelief', group: 'niche', fate: 'survive', lean: 0.06, sink: 0.32 }); // 西侧的半埋在土里

  // ---------- 以下为今已无存、据铜版画复原的部分 ----------
  const top = { mat: 'marble', group: 'niche-top' };

  // 券顶冠饰：贝壳、双涡卷与宝瓶
  const gCrest = G('dsf-crest', () => {
    const plinth = new THREE.BoxGeometry(2.5, 0.3, PD * 0.86);
    plinth.translate(0, 0.15, 0);
    const scroll = extrudeOutline(spiralBand(0, 0, 0.52, 0.05, 1.5, 0.15, Math.PI, -1, 30), 0.5);
    return merge([
      plinth,
      xf(shellFan(1.05, 0.42, 9), { y: 0.3 }),
      xf(scroll, { x: 1.32, y: 0.82 }),
      xf(mirrorX(scroll), { x: -1.32, y: 0.82 }),
      xf(urn(1.0, 0.32), { y: 1.32 }),
    ]);
  });
  b.add(gCrest, { ...top, y: SPRING + 1.02, z: PZ, fate: 'rise' });

  // 两侧墩顶的石塔
  const gOb = G('obelisk-s', () => obelisk(0.86, 2.1));
  for (const s of [-1, 1]) b.add(gOb, { ...top, x: s * N.sideX, y: SPRING, z: PZ, fate: 'pop' });

  // 龛壁（半圆龛）、龛顶与吐水的狮首
  const AR = HX - PW / 2;
  const apseZ = PZ - PD / 2 + 0.06;
  // 龛壁是一圈有厚度的石壁：内外两层面。只有内层的话，从台上往回看能"透视"到龛里的狮首
  const WALL_T = 0.3;
  const gApse = G('dsf-apse', () =>
    merge([
      surface((u, v, p) => p.set(-Math.cos(Math.PI * u) * AR, v * PIER_H, -Math.sin(Math.PI * u) * AR * 0.92), 16, 6),
      surface((u, v, p) => p.set(Math.cos(Math.PI * u) * (AR + WALL_T), v * PIER_H, -Math.sin(Math.PI * u) * (AR + WALL_T) * 0.92), 16, 3),
    ]),
  );
  b.add(gApse, { ...top, group: 'niche', y: YP, z: apseZ, fate: 'rise' });
  const gDome = G('dsf-dome', () =>
    merge([
      surface(
        (u, v, p) => {
          const a = Math.PI * u;
          const f = (v * Math.PI) / 2;
          const r = AR * Math.cos(f) * (1 + 0.05 * Math.cos(18 * a) * Math.cos(f));
          p.set(-Math.cos(a) * r, Math.sin(f) * 0.62, -Math.sin(a) * r * 0.92);
        },
        36,
        5,
      ),
      // 外层：光面的半穹
      surface(
        (u, v, p) => {
          const a = Math.PI * u;
          const f = (v * Math.PI) / 2;
          const r = (AR + WALL_T) * Math.cos(f);
          p.set(Math.cos(a) * r, Math.sin(f) * (0.62 + WALL_T * 0.6), -Math.sin(a) * r * 0.92);
        },
        18,
        4,
      ),
    ]),
  );
  b.add(gDome, { ...top, y: SPRING, z: apseZ, fate: 'rise' });
  // 狮首（Blender 雕塑，见 geo/statues.js）嵌在龛壁正中：原点在脸的正中，背面贴墙，鬃毛的梢埋进壁里
  const lionY = YP + 3.35;
  const lionZ = apseZ - AR * 0.92 + 0.2;
  const gLion = G('lion-mask', lionMask);
  b.add(gLion, { ...top, group: 'cascade', y: lionY, z: lionZ, fate: 'pop' });
  // 上四层水帘台退进龛内，最高一层正在狮口下方
  const cascadeZ = lionZ + 0.15;

  // 中墩与边墩之间的矮墙，墙头宝瓶
  const gUrn = G('urn-l', () => urn(1.05, 0.34));
  const gCart = G('dsf-cartouche', () => carvedCartouche(1.5));
  for (const s of [-1, 1]) {
    const x0 = HX + PW / 2;
    const x1 = N.sideX - PW / 2;
    const cx = (s * (x0 + x1)) / 2;
    const w = x1 - x0 - 0.02;
    b.at({ x: cx, y: YP, z: PZ - 0.18, mat: 'marble', group: 'niche' }, (bb) => {
      bb.wall(w, 2.6, 0.5, { course: 0.65, block: 1.1, fate: [0.0, 0.45] });
      bb.box(w + 0.1, 0.22, 0.66, { y: 2.6, fate: [0.0, 0.5] });
      bb.add(gCart, { y: 0.52, z: 0.25, mat: 'marbleRelief', fate: 'pop' });
      bb.add(gUrn, { y: 2.82, fate: 'pop', group: 'niche-top' });
    });
  }
  // 涡卷坡上端的宝瓶
  for (const s of [-1, 1]) b.add(gUrn, { ...top, x: s * (rampX + 0.35), y: YP + 2.3, z: PZ, fate: 'pop' });

  // ---------- 七层水帘台 ----------
  const tier = (r, h) => {
    const g = new THREE.CylinderGeometry(r, r + 0.03, h, 30, 1, false, -Math.PI / 2, Math.PI);
    g.translate(0, h / 2, 0);
    const lip = new THREE.CylinderGeometry(r + 0.05, r + 0.05, 0.09, 30, 1, false, -Math.PI / 2, Math.PI);
    lip.translate(0, h - 0.045, 0);
    return merge([g, lip]);
  };
  const upper = [0.5, 0.72, 0.94, 1.16];
  upper.forEach((r, i) => {
    const g = G(`tier-u${i}`, () => tier(r, 0.6));
    b.add(g, { mat: 'marble', group: 'cascade', y: YP + (3 - i) * 0.55, z: cascadeZ, fate: 'pop' });
  });
  const lower = [1.9, 2.6, 3.3];
  lower.forEach((r, i) => {
    const g = G(`tier-l${i}`, () => tier(r, 0.74));
    b.add(g, { mat: 'stone', group: 'cascade', y: Y0 - (i + 1) * 0.7, z: N.baseZ1 - 0.02, fate: 'survive', lean: 0.01 + i * 0.006 });
  });
  // 基座前角的两座圆形叠水盘（遗址前景里的圆形石台）
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const r = 1.7 - k * 0.55;
      const g = G(`basin-${k}`, () => {
        const c = new THREE.CylinderGeometry(r, r + 0.04, 0.36, 28);
        c.translate(0, 0.18, 0);
        return c;
      });
      b.add(g, { mat: 'stone', group: 'cascade', x: s * 8.2, y: k * 0.36, z: 3.9, fate: 'survive', lean: 0.012 });
    }
  }

  // ---------- 今日遗址上散落的无名碎石 ----------
  pieces.rubble(60, 'niche', { seed: 5511, max: 1.25 });

  // 喷泉系统要知道狮口和水帘台的位置
  return { mouth: [0, lionY - 0.4, lionZ + 0.32], cascadeZ };
}
