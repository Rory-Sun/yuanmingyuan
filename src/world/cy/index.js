import * as THREE from 'three';
import { Pieces } from '../pieces.js';
import { C } from './layout.js';
import { createZoneGround, createJzWater } from '../jz/ground.js';
import { zoneLod, lodUpdate } from '../jz/index.js';
import { makeSuhua } from '../jz/suhua.js';
import { shared } from '../../core/shared.js';
import { plantCy } from './plants.js';
import { shoreCy } from './shore.js';
import { hanjing } from './hanjing.js';
import { haiyue } from './haiyue.js';
import { gate } from './gate.js';
import { scenesCy } from './scenes.js';
import { lotusCy } from './lotus.js';
import { parkWallPart } from '../northwall.js';
import { hillRocksPart } from '../hillrocks.js';
import { shoreRocksPart } from '../shorerocks.js';
import { footprints } from '../footprints.js';
import { edges } from './edges.js';
import hillData from '../../assets/hills/cy.bin?inline';

/**
 * 长春园景区（西洋楼以南的中式部分：含经堂、海岳开襟、宫门澹怀堂和湖边各处）。和福海一样，第一次切过来时才搭，所有东西挂在一个组底下。
 */
export async function buildCy({ textures, materials, mainGround, vegetation, fountain, hooks = {} }) {
  const T = { t: performance.now() };
  const lap = (k) => {
    const n = performance.now();
    T[k] = Math.round(n - T.t);
    T.t = n;
  };
  if (!shared.uPaintSu.value) shared.uPaintSu.value = makeSuhua(textures.paint?.anisotropy || 4);
  const group = new THREE.Group();
  group.name = 'cy';
  const builders = [shoreCy, hanjing, haiyue, gate, scenesCy, lotusCy, edges, parkWallPart('cy', ['e', 'cs', 'ce']), hillRocksPart('cy', C.patch), shoreRocksPart('cy', C)];
  // 离长春园这一片多远：远处的地形从这里往外起伏，地面画成成片的林子
  const BX = { x: 62.5, z: 460, hx: 477.5, hz: 350 }; // 西边到西墙外（x -415）
  const outside = (x, z) => Math.hypot(Math.max(0, Math.abs(x - BX.x) - BX.hx), Math.max(0, Math.abs(z - BX.z) - BX.hz));
  const glslBox = `vec2( ${BX.x.toFixed(1)}, ${BX.z.toFixed(1)} )`;
  const ground = createZoneGround(group, textures, mainGround.uniforms, (g) => {
    for (const b of builders) b.pave?.(g);
  }, {
    patch: C.patch,
    waters: C.waters,
    lands: C.lands,
    hills: C.hills,
    hillData,
    bedY: C.bedY,
    waterY: C.waterY,
    farDist: outside,
    farR: [60, 300],
    wood: `float gAx = length( max( abs( gp - ${glslBox} ) - vec2( ${BX.hx.toFixed(1)}, ${BX.hz.toFixed(1)} ), 0.0 ) ) + 40.0;`,
    // 复原从含经堂往四周漫开
    dist: `float gDist = max( 0.0, length( gp - vec2( ${C.cx.toFixed(1)}, ${C.cz.toFixed(1)} ) ) - 60.0 );`,
    key: 'ymy-ground-cy',
    coarse: [BX.x, BX.z],
  });
  lap('地面');
  T.地面细分 = ground.ms;
  const water = createJzWater(group, fountain.makeWater(0x35463a, 0.9, true, ground.uniforms), C);
  hooks.ground?.(group); // 地面、水面的着色器先开始编译（和下面搭房子同时进行，见 app.js 的 ensureZone）
  // 每搭完一步让出一下主线程（hooks.breathe）：转场的黑幕、"正在搭建"几个字才有机会画出来，不靠浏览器另开线程做动画
  await hooks.breathe?.();
  const pieces = new Pieces({ groundY: ground.groundY, seed: 52013 });
  pieces.zone('default', { cx: C.cx, cz: C.cz, rx: 30, rz: 30 });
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
  const trees = vegetation.plantZone((add) => plantCy(add, ground), group, 'cy');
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
