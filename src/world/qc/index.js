import * as THREE from 'three';
import { Pieces } from '../pieces.js';
import { Q } from './layout.js';
import { createZoneGround, createJzWater } from '../jz/ground.js';
import { zoneLod, lodUpdate } from '../jz/index.js';
import { makeSuhua } from '../jz/suhua.js';
import { shared } from '../../core/shared.js';
import { plantQc } from './plants.js';
import { shoreQc } from './shore.js';
import { palace } from './palace.js';
import { zhengjue } from './zhengjue.js';
import { isles } from './isles.js';
import { mid } from './mid.js';
import { west } from './west.js';
import { more } from './more.js';
import hillData from '../../assets/hills/qc.bin?inline';
import { parkWallPart } from '../northwall.js';
import { hillRocksPart } from '../hillrocks.js';
import { shoreRocksPart } from '../shorerocks.js';
import { footprints } from '../footprints.js';

/**
 * 绮春园（万春园）：宫门和敷春堂一路、正觉寺、鉴碧亭、涵秋馆、凤麟洲、展诗应律、春泽斋、生冬室、庄严法界，西半的清夏斋、含晖楼、四宜书屋。
 * 和福海、长春园一样，第一次切过来时才搭，所有东西挂在一个组底下。
 */
export async function buildQc({ textures, materials, mainGround, vegetation, fountain, hooks = {} }) {
  const T = { t: performance.now() };
  const lap = (k) => {
    const n = performance.now();
    T[k] = Math.round(n - T.t);
    T.t = n;
  };
  if (!shared.uPaintSu.value) shared.uPaintSu.value = makeSuhua(textures.paint?.anisotropy || 4);
  const group = new THREE.Group();
  group.name = 'qc';
  const builders = [shoreQc, palace, zhengjue, isles, mid, west, more, parkWallPart('qc', ['zj', 'qg']), hillRocksPart('qc', Q.patch), shoreRocksPart('qc', Q)];
  // 离这一片多远：远处的地形从这里往外起伏，地面画成成片的林子
  const P = Q.patch;
  const BX = { x: (P.x0 + P.x1) / 2, z: (P.z0 + P.z1) / 2, hx: (P.x1 - P.x0) / 2, hz: (P.z1 - P.z0) / 2 };
  const outside = (x, z) => Math.hypot(Math.max(0, Math.abs(x - BX.x) - BX.hx), Math.max(0, Math.abs(z - BX.z) - BX.hz));
  const glslBox = `vec2( ${BX.x.toFixed(1)}, ${BX.z.toFixed(1)} )`;
  const ground = createZoneGround(group, textures, mainGround.uniforms, (g) => {
    for (const b of builders) b.pave?.(g);
  }, {
    patch: Q.patch,
    waters: Q.waters,
    lands: Q.lands,
    hills: Q.hills,
    hillData,
    bedY: Q.bedY,
    waterY: Q.waterY,
    farDist: outside,
    farR: [60, 300],
    wood: `float gAx = length( max( abs( gp - ${glslBox} ) - vec2( ${BX.hx.toFixed(1)}, ${BX.hz.toFixed(1)} ), 0.0 ) ) + 40.0;`,
    // 复原从宫门里的正殿一带往四周漫开
    dist: `float gDist = max( 0.0, length( gp - vec2( ${Q.cx.toFixed(1)}, ${Q.cz.toFixed(1)} ) ) - 60.0 );`,
    key: 'ymy-ground-qc',
    coarse: [BX.x, BX.z],
  });
  lap('地面');
  T.地面细分 = ground.ms;
  const water = createJzWater(group, fountain.makeWater(0x35463a, 0.9, true, ground.uniforms), Q);
  hooks.ground?.(group); // 地面、水面的着色器先开始编译（和下面搭房子同时进行，见 app.js 的 ensureZone）
  // 每搭完一步让出一下主线程（hooks.breathe）：转场的黑幕、"正在搭建"几个字才有机会画出来
  await hooks.breathe?.();
  const pieces = new Pieces({ groundY: ground.groundY, seed: 81027 });
  pieces.zone('default', { cx: Q.cx, cz: Q.cz, rx: 30, rz: 30 });
  const bt = {};
  for (const b of builders) {
    const t = performance.now();
    b.build?.(pieces, ground);
    bt[b.name] = Math.round(performance.now() - t);
    await hooks.breathe?.();
  }
  T.各组 = bt;
  lap('搭建');
  // 院子里的土山上种树，要让开房子（见 grove.js 的 yardWood）。合批以后构件清单就清掉了，先登记好
  ground.built = footprints(pieces, (it) => it.fate !== 'rubble');
  ground.built(0, 0, 0);
  const stats = pieces.build(group, materials);
  for (const b of builders) b.attach?.(group, ground);
  lap('合批');
  hooks.batches?.(group); // 剩下的着色器（荷塘之类）也先开始编译，和下面种树同时进行
  lap('交编译');
  await hooks.breathe?.();
  // 这一片比别的景区大（一千一百米 × 七百八十米，外加一圈林子）：树按 130 米一格合批，不是缺省的 80 米，绘制批次少一半多
  const trees = vegetation.plantZone((add) => plantQc(add, ground), group, 'qc', 130);
  lap('树');
  await hooks.breathe?.();
  delete T.t;
  const lod = zoneLod(pieces, materials);
  const small = pieces.batches.filter((b) => Math.max(b.ref.half.x, b.ref.half.y, b.ref.half.z) < 0.5).map((b) => b.mesh);
  return {
    group,
    ground,
    // 地面遮罩在后台线程里拼，拼好了这个景区才算搭完
    ready: ground.ready,
    water,
    pieces,
    small,
    inland: [],
    stats: { ...stats, trees: trees.length, ms: T },
    setProgress(p) {
      pieces.setProgress(p);
      for (const b of builders) b.setProgress?.(p);
    },
    update(camera) {
      lodUpdate(lod, camera);
    },
  };
}
