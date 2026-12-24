import * as THREE from 'three';
import { Pieces } from '../pieces.js';
import { F } from './layout.js';
import { L } from '../layout.js';
import { createZoneGround, createJzWater } from '../jz/ground.js';
import { zoneLod, lodUpdate } from '../jz/index.js';
import { makeSuhua } from '../jz/suhua.js';
import { shared } from '../../core/shared.js';
import { plantFu } from './plants.js';
import { shore } from './shore.js';
import { penglai } from './penglai.js';
import { fanghu } from './fanghu.js';
import { lotus } from './lotus.js';
import { scenes } from './scenes.js';
import { boats } from './boats.js';
import { northWallPart, eastWallPart, parkWallPart, northEnd, xylOuterWall, NE_CORNER, NORTH_X1 } from '../northwall.js';
import { hillRocksPart } from '../hillrocks.js';
import { shoreRocksPart } from '../shorerocks.js';
import hillData from '../../assets/hills/fu.bin?inline';

// 东墙外面：西洋楼最西一院（谐奇趣、黄花阵）的红墙，从福海这边越过园墙望得见；院里的房子不在这一景区里，没有搭
const xylOutside = {
  name: 'xyl-outside',
  build(pieces) {
    northEnd(pieces, { group: 'fune', region: 'fuNe', seed: 4813 });
    const { x0, x1, z0, z1 } = L.west2;
    xylOuterWall(pieces, [[x1, z0, x0, z0], [x0, z0, x0, z1], [x0, z1, x1, z1], [x1, z1, x1, z0]], { group: 'fuxy', region: 'fuNe', seed: 4814 });
  },
};

/**
 * 福海景区（福海、蓬岛瑶台、方壶胜境和湖岸一圈）。和中轴一样，第一次切过来时才搭，所有东西挂在一个组底下。
 */
export async function buildFu({ textures, materials, mainGround, vegetation, fountain, hooks = {} }) {
  const T = { t: performance.now() };
  const lap = (k) => {
    const n = performance.now();
    T[k] = Math.round(n - T.t);
    T.t = n;
  };
  if (!shared.uPaintSu.value) shared.uPaintSu.value = makeSuhua(textures.paint?.anisotropy || 4);
  const group = new THREE.Group();
  group.name = 'fu';
  const builders = [
    shore, penglai, fanghu, scenes, boats, lotus,
    // 园墙：北墙一直到东北角，东墙从东北角到福海南头（northwall.js）
    northWallPart('northwall', -1038, NORTH_X1 + 0.35, { group: 'funw', region: 'fuNw', seed: 4811 }),
    eastWallPart('eastwall', NE_CORNER[1] - 0.35, 822.3, { group: 'fuew', region: 'fuEw', seed: 4812 }),
    xylOutside,
    parkWallPart('fu', ['e'], [-1038, NORTH_X1]), hillRocksPart('fu', F.patch), shoreRocksPart('fu', F),
  ];
  // 离湖心这一片（连湖岸各景）多远：远处的地形从这里往外起伏，地面画成成片的林子
  const BX = { x: F.cx, z: 330, hx: 300, hz: 440 };
  const outside = (x, z) => Math.hypot(Math.max(0, Math.abs(x - BX.x) - BX.hx), Math.max(0, Math.abs(z - BX.z) - BX.hz));
  const glslBox = `vec2( ${BX.x.toFixed(1)}, ${BX.z.toFixed(1)} )`;
  const ground = createZoneGround(group, textures, mainGround.uniforms, (g) => {
    for (const b of builders) b.pave?.(g);
  }, {
    patch: F.patch,
    waters: F.waters,
    lands: F.lands,
    hills: F.hills,
    hillData,
    bedY: F.bedY,
    waterY: F.waterY,
    farDist: outside,
    farR: [120, 380],
    wood: `float gAx = length( max( abs( gp - ${glslBox} ) - vec2( ${BX.hx.toFixed(1)}, ${BX.hz.toFixed(1)} ), 0.0 ) ) + 40.0;`,
    // 复原从湖心往四周漫开
    dist: `float gDist = max( 0.0, length( gp - vec2( ${F.cx.toFixed(1)}, ${F.cz.toFixed(1)} ) ) - 40.0 );`,
    key: 'ymy-ground-fu',
    coarse: [BX.x, BX.z],
  });
  lap('地面');
  T.地面细分 = ground.ms;
  const water = createJzWater(group, fountain.makeWater(0x35463a, 0.9, true, ground.uniforms), F);
  hooks.ground?.(group); // 地面、水面的着色器先开始编译（和下面搭房子同时进行，见 app.js 的 ensureZone）
  // 每搭完一步让出一下主线程（hooks.breathe）：转场的黑幕、"正在搭建"几个字才有机会画出来，不靠浏览器另开线程做动画
  await hooks.breathe?.();
  const pieces = new Pieces({ groundY: ground.groundY, seed: 41009 });
  pieces.zone('default', { cx: F.cx, cz: F.cz, rx: 30, rz: 30 });
  const bt = {};
  for (const b of builders) {
    const t = performance.now();
    b.build?.(pieces, ground);
    bt[b.name] = Math.round(performance.now() - t);
    await hooks.breathe?.();
  }
  T.各组 = bt;
  lap('搭建');
  const stats = pieces.build(group, materials);
  for (const b of builders) b.attach?.(group, ground);
  lap('合批');
  hooks.batches?.(group); // 剩下的着色器（荷塘之类）也先开始编译，和下面种树同时进行
  lap('交编译');
  await hooks.breathe?.();
  const trees = vegetation.plantZone((add) => plantFu(add, ground), group, 'fu');
  lap('树');
  await hooks.breathe?.();
  delete T.t;
  const lod = zoneLod(pieces, materials);
  const small = pieces.batches.filter((b) => Math.max(b.ref.half.x, b.ref.half.y, b.ref.half.z) < 0.5).map((b) => b.mesh);
  // 离湖远、隔着树林的几片院子：湖面上映不出来，倒影那一遍不画（省一半的绘制批次）
  const inland = pieces.batches.filter((b) => ['fuSiyi', 'fuTykm', 'fuBydt'].includes(b.mesh.userData.region)).map((b) => b.mesh);
  return {
    group,
    ground,
    // 地面遮罩在后台线程里拼，拼好了这个景区才算搭完
    ready: ground.ready,
    water,
    pieces,
    small,
    inland,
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
