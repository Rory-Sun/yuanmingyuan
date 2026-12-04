import * as THREE from 'three';
import { Pieces } from '../pieces.js';
import { J } from './layout.js';
import { createJzGround, createJzWater } from './ground.js';
import { plantJz } from './plants.js';
import { zhengda } from './zhengda.js';
import { jiuzhou } from './jiuzhou.js';

/**
 * 中轴景区（正大光明、九州清晏）。第一次切过来时才搭：平时不占启动时间。
 * 所有东西都挂在一个组底下 —— 镜头在西洋楼那边时整个组不画。
 */
export function buildJz({ textures, materials, mainGround, vegetation, fountain }) {
  const group = new THREE.Group();
  group.name = 'jz';
  const builders = [zhengda, jiuzhou];
  const ground = createJzGround(group, textures, mainGround.uniforms, (g) => {
    for (const b of builders) b.pave?.(g);
  });
  const water = createJzWater(group, fountain.makeWater(0x1d3d38, 0.9, true));
  const pieces = new Pieces({ groundY: ground.groundY, seed: 31007 });
  pieces.zone('default', { cx: J.x, cz: 1150, rx: 30, rz: 20 });
  for (const b of builders) b.build?.(pieces, ground);
  const stats = pieces.build(group, materials);
  const trees = vegetation.plantZone((add) => plantJz(add, ground), group, 'jz');
  return {
    group,
    ground,
    water,
    pieces,
    stats: { ...stats, trees: trees.length },
    setProgress(p) {
      pieces.setProgress(p);
    },
  };
}
