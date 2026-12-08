import * as THREE from 'three';
import { buildCompound, houseRect, polyPavilion, flatBridge } from '../jz/compound.js';
import { hall } from '../jz/hall.js';
import { TYPES } from '../jz/jiuzhou.js';

/**
 * 福海沿岸的几处（简化）：从湖上、岛上望出去，岸上不该是空的。
 * 【文】方位、主殿间数照《日下旧闻考》卷八十二：平湖秋月在西北隅，正宇三楹，倚山面湖；澡身浴德在西岸（即澄虚榭，正宇三楹，东向），
 *   北面过桥是望瀛洲（临岸的四方亭，乾隆每年端午在这里看龙舟竞渡），再北是深柳读书堂；夹镜鸣琴取李白"两水夹明镜"诗意，
 *   "架虹橋一道，上構傑閣"；湖山在望在它西面；接秀山房在东隅，正宇三楹，西向，南面的观澜堂是嘉庆年间改建的三卷五间殿；
 *   涵虚朗鉴在福海东（即雷峰夕照）。
 * 【遗址】位置照开放街道地图上的地名点（±20 米）和量出来的湖岸。
 * 【推定】每处只做了主殿和一两座配房（院落、游廊、山上的小亭都没做）；房型借用中轴那边的几种；每座的确切位置、朝向细节都是推定的。
 */
export const SCENES = [
  {
    id: 'phqy', name: '平湖秋月', region: 'fuNW',
    houses: [
      ['D', -918, 181, 's', 1, {}, '平湖秋月'],
      ['B', -936, 186, 'e', 0, { roof: 'xuanshan' }],
      ['P', -896, 182, 's', 0, {}],
    ],
  },
  {
    id: 'zsyd', name: '澡身浴德', region: 'fuW',
    houses: [
      ['D', -986, 362, 'e', 2, {}, '澄虚榭'],
      ['B', -991, 384, 'e', 0, { roof: 'xuanshan' }],
      ['A', -990, 283, 'e', 1, { roof: 'xuanshan' }, '深柳读书堂'],
    ],
  },
  {
    id: 'hszw', name: '湖山在望', region: 'fuS',
    houses: [
      ['F', -628, 757, 'n', 1, {}, '湖山在望'],
      ['B', -650, 759, 'n', 0, { roof: 'xuanshan' }],
    ],
  },
  {
    id: 'jxsf', name: '接秀山房', region: 'fuE',
    houses: [
      ['D', -446, 548, 'w', 1, {}, '接秀山房'],
      [{ bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [1.3, 4.6, 4.6, 4.6, 1.3], colH: 3.7, roof: 'xieshan', porch: 'sn', doors: [1, 2, 3], backDoors: [2], over: 1.2 }, -451, 582, 'w', 1, {}, '观澜堂'],
    ],
  },
  {
    id: 'hxlj', name: '涵虚朗鉴', region: 'fuE',
    houses: [
      ['F', -455, 246, 'w', 1, {}, '涵虚朗鉴'],
      ['B', -452, 222, 'w', 0, { roof: 'xuanshan' }],
    ],
  },
];

export const scenes = {
  name: 'scenes',
  pave({ R }) {
    R.blur(1.2);
    for (const S of SCENES) for (const h of S.houses) {
      const [x0, z0, x1, z1] = houseRect(h, 1.2);
      R.rect(x0, z0, x1, z1);
    }
    R.blur(0);
  },
  build(pieces) {
    for (const S of SCENES) {
      const { b } = buildCompound(pieces, { name: 'fs' + S.id, seed: 4500 + S.id.length, houses: S.houses, region: S.region, phase: [0.3, 0.68] });
      S.b = b;
    }
    const o = { group: 'fshszw', region: 'fuS' };
    // ---- 望瀛洲：临岸的四方亭（端午看龙舟的地方），台基探进水里 ----
    const bw = SCENES[1].b;
    polyPavilion(bw, pieces, -973.5, 318, { sides: 4, r: 3.0, colH: 3.4, group: 'fszsyd', region: 'fuW', plinth: 1.0, y: -0.4 });
    // ---- 夹镜鸣琴：东南出水口上一道虹桥（石拱桥），桥上起一座两层的阁 ----
    const bs = SCENES[2].b;
    const L = 24;
    const w = 5.2;
    const top = 3.0;
    const arch = pieces.geo('fu-archbridge', () => {
      const sh = new THREE.Shape();
      sh.moveTo(-L / 2, -2.2);
      sh.lineTo(-L / 2, 0.05);
      sh.lineTo(-3.6, top);
      sh.lineTo(3.6, top);
      sh.lineTo(L / 2, 0.05);
      sh.lineTo(L / 2, -2.2);
      sh.lineTo(3.6, -2.2);
      sh.absarc(0, -2.2, 3.6, 0, Math.PI, false);
      sh.lineTo(-L / 2, -2.2);
      const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 16 });
      g.translate(0, 0, -w / 2);
      g.deleteAttribute('uv');
      g.computeVertexNormals();
      return g;
    });
    bs.at({ x: -548, z: 729, region: 'fuS' }, (c) => {
      c.add(arch, { mat: 'marble', ...o });
      const run = L / 2 - 3.6;
      const ang = Math.atan2(top - 0.05, run);
      const slope = Math.hypot(run, top - 0.05);
      for (const s of [-1, 1]) for (const e of [-1, 1]) c.box(slope, 0.6, 0.22, { x: e * (3.6 + run / 2), y: (top + 0.05) / 2 - 0.05, z: s * (w / 2 - 0.11), rz: -e * ang, mat: 'marble', plain: true, ...o });
    });
    polyPavilion(bs, pieces, -548, 729, { sides: 4, r: 3.2, colH: 3.6, group: 'fshszw', region: 'fuS', plinth: 0.2, y: top, stories: 2, upper: 0.8 });
    // 广育宫：东边山上的庙（画上山顶一座殿，门前两根旗杆）
    bs.at({ x: -516, z: 752, region: 'fuS' }, (c) => {
      const y = pieces.groundY(-516, 752) - 0.3;
      c.at({ y, ry: Math.PI }, (q) => hall(q, pieces, { ...TYPES.B, group: 'fshszw', plinth: 0.6, out: 0.7, rows: 5, tile: 0.46, paint: 'su', roofMat: 'tileYellow', ridgeMat: 'glazeGreen', stairs: [{ side: 's', at: 0, w: 3 }] }));
      for (const s of [-1, 1]) c.box(0.3, 13, 0.3, { x: s * 4, y, z: -8, mat: 'wood', plain: true, ...o });
    });
    // 今天：出水口上一座公园路的便桥（卫星影像上有）
    pieces.phase('fs-now', 0.02, 0.2);
    flatBridge(bs, -548, 722, { ry: 0, len: 15, w: 3.2, kind: 'stone', group: 'fs-now', region: 'fuS', fate: 'rubble' });
    // 平湖秋月西面的河上一座桥（画上有）
    flatBridge(SCENES[0].b, -952, 168, { ry: 0, len: 18, kind: 'stone', group: 'fsphqy', region: 'fuNW' });
  },
};
