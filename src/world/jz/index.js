import * as THREE from 'three';
import { Pieces } from '../pieces.js';
import { J } from './layout.js';
import { createJzGround, createJzWater } from './ground.js';
import { plantJz } from './plants.js';
import { zhengda, ZD } from './zhengda.js';
import { zdMaterials } from '../../materials/zdroom.js';
import { ZD_FLOOR } from './zdroom.js';
import { jiuzhou } from './jiuzhou.js';
import { changchun } from './changchun.js';
import { qinzheng } from './qinzheng.js';
import { houhu } from './houhu.js';
import { dongtian } from './dongtian.js';
import { dagong } from './dagong.js';
import { makeSuhua } from './suhua.js';
import { shared } from '../../core/shared.js';
import { parkWallPart } from '../northwall.js';
import { hillRocksPart } from '../hillrocks.js';
import { shoreRocksPart } from '../shorerocks.js';

/**
 * 中轴景区（正大光明、九州清晏）。第一次切过来时才搭：平时不占启动时间。
 * 所有东西都挂在一个组底下 —— 镜头在西洋楼那边时整个组不画。
 */
export async function buildJz({ textures, materials, mainGround, vegetation, fountain, hooks = {} }) {
  const T = { t: performance.now() };
  const lap = (k) => {
    const n = performance.now();
    T[k] = Math.round(n - T.t);
    T.t = n;
  };
  if (!shared.uPaintSu.value) shared.uPaintSu.value = makeSuhua(textures.paint?.anisotropy || 4);
  zdMaterials(materials, [ZD.hall.x, ZD_FLOOR, ZD.hall.z]);
  const group = new THREE.Group();
  group.name = 'jz';
  const builders = [zhengda, jiuzhou, changchun, qinzheng, houhu, dongtian, dagong, parkWallPart('jz', ['gate', 'ft']), hillRocksPart('jz', J.patch), shoreRocksPart('jz', J)];
  const ground = createJzGround(group, textures, mainGround.uniforms, (g) => {
    for (const b of builders) b.pave?.(g);
  });
  lap('地面');
  T.地面细分 = ground.ms;
  const water = createJzWater(group, fountain.makeWater(0x35463a, 0.9, true, ground.uniforms));
  hooks.ground?.(group); // 地面、水面的着色器先开始编译（和下面搭房子同时进行，见 app.js 的 ensureZone）
  // 每搭完一步让出一下主线程（hooks.breathe）：转场的黑幕、"正在搭建"几个字才有机会画出来，不靠浏览器另开线程做动画
  await hooks.breathe?.();
  const pieces = new Pieces({ groundY: ground.groundY, seed: 31007 });
  pieces.zone('default', { cx: J.x, cz: 1150, rx: 30, rz: 20 });
  const bt = {};
  for (const b of builders) {
    const t = performance.now();
    b.build?.(pieces, ground);
    bt[b.name || builders.indexOf(b)] = Math.round(performance.now() - t);
    await hooks.breathe?.();
  }
  T.各组 = bt;
  lap('搭建');
  const stats = pieces.build(group, materials);
  // 正大光明殿里的陈设：自动算的包围球被几根通长的梁撑大了一倍，四五十米外还在白画。换成贴着屋子的（半对角线 19 米），
  // 加上 cullInside 的 15 米，正好是门洞那层幕全黑的地方（见 zdroom.js 的 zdDusk）
  pieces.inside[0].boundingSphere.set(new THREE.Vector3(ZD.hall.x, ZD_FLOOR + 3.1, ZD.hall.z - 1.5), 19.2);
  for (const b of builders) b.attach?.(group, ground);
  lap('合批');
  hooks.batches?.(group); // 剩下的着色器（荷塘之类）也先开始编译，和下面种树同时进行
  lap('交编译');
  await hooks.breathe?.();
  const trees = vegetation.plantZone((add) => plantJz(add, ground), group, 'jz');
  lap('树');
  await hooks.breathe?.();
  delete T.t;
  const lod = zoneLod(pieces, materials);
  // 倒影里也不画不到一米的小构件（和西洋楼那边一样）；勤政亲贤四周没有做出来的水面，整组都不进倒影
  const small = pieces.batches.filter((b) => Math.max(b.ref.half.x, b.ref.half.y, b.ref.half.z) < 0.5 || /^(qz|zdIn$)/.test(b.mesh.userData.region)).map((b) => b.mesh);
  return {
    group,
    ground,
    // 地面遮罩在后台线程里拼，拼好了这个景区才算搭完
    ready: ground.ready,
    water,
    pieces,
    small,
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

/**
 * 远处不画的细部：一组院子离镜头一百多米以外，棂格、金钉、斗栱和栏杆柱础这类小构件在画面上不到几个像素，
 * 却占了这一片一半以上的绘制批次。按"镜头到这一组包围球的距离"整批开关。返回 [[mesh, 距离], ...]
 */
export function zoneLod(pieces, materials) {
  const lod = [];
  for (const b of pieces.batches) {
    const m = b.mesh.material;
    const h = Math.max(b.ref.half.x, b.ref.half.y, b.ref.half.z);
    const k = b.ref.key;
    const r = k === 'cy-pagoda-niche' ? 220
      : m === materials.lattice ? 140
      : m === materials.dougongC ? 130
      : m === materials.gold || m === materials.dougong || h < 0.35 ? 90
      : m === materials.soffit ? 120
      : m === materials.caihua || m === materials.caihuaSu ? 180
      : k === 'jz-colbase-unit' ? 150
      : m === materials.taihu ? 200
      : m === materials.paving ? 250
      : m === materials.glass ? 300
      : k === 'jz-col-unit' ? 320 // 三百多米外一根柱子不到一个像素
      : /^(xb-flower|xb-ding|cy-paifang-face|jz-(polybase|guaguo|lang-end|lang-cap|baoding))/.test(k) ? 260
      : /^jz-(roofon|pavtop|pavlow|wallcap)-.*-[rg]$/.test(k) ? 340 // 小屋顶、亭子、墙帽的脊和山花：三十来厘米厚，三百多米外一个像素
      : 0;
    if (r) lod.push([b.mesh, r]);
  }
  pieces.noMirror(pieces.batches.filter((b) => b.ref.key.endsWith('-au')).map((b) => b.mesh)); // 山花上的贴金只有几厘米粗，倒影里不到半个像素
  return lod;
}

export function lodUpdate(lod, camera) {
  const p = camera.position;
  for (const [mesh, r] of lod) {
    const s = mesh.boundingSphere;
    mesh.visible = p.distanceTo(s.center) - s.radius < r;
  }
}
