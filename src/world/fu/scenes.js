import { eastX } from '../northwall.js';
import * as THREE from 'three';
import { buildCompound, houseRect, polyPavilion, flatBridge, twoStorey } from '../jz/compound.js';
import { hall } from '../jz/hall.js';
import { TYPES } from '../jz/jiuzhou.js';

/**
 * 福海沿岸的几处：从湖上、岛上望出去，岸上不该是空的。
 * 【文】方位、主殿间数照《日下旧闻考》卷八十二：平湖秋月在西北隅，正宇三楹，倚山面湖；澡身浴德在西岸（即澄虚榭，正宇三楹，东向），
 *   北面过桥是望瀛洲（临岸的四方亭，乾隆每年端午在这里看龙舟竞渡），再北是深柳读书堂；夹镜鸣琴取李白"两水夹明镜"诗意，
 *   "架虹橋一道，上構傑閣"；湖山在望在它西面；接秀山房在东隅，正宇三楹，西向，南面的观澜堂是嘉庆年间改建的三卷五间殿；
 *   涵虚朗鉴在福海东（即雷峰夕照）。四宜书屋在福海西北（后改名安澜园）；别有洞天在东南隅；
 *   三潭印月"由此過橋為天宇空明，後為澄景堂，東為清曠樓，西為華照樓"。
 * 【画】《四十景图》各页（平湖秋月、澡身浴德、接秀山房、涵虚朗鉴、四宜书屋、别有洞天）：沿湖各处都是一串小殿，
 *   一道道白粉院墙、游廊连着，临水有带栏杆的石台、水边叠石，两层的楼、方亭夹在中间；四宜书屋、别有洞天是一大片小院子。
 * 【遗址】位置照开放街道地图上的地名点（±20 米）和量出来的湖岸。
 * 【推定】每座房子的确切位置、开间、朝向，院墙、游廊怎么走，都是照画面的格局推定的（没有平面图）；房型借用中轴那边的几种；
 *   天宇空明一组连位置都是照文字的方位推定的（三潭印月西北、隔一道山）。
 */
export const SCENES = [
  {
    id: 'phqy', name: '平湖秋月', region: 'fuNW',
    houses: [
      ['D', -918, 181, 's', 1, {}, '平湖秋月'],
      ['B', -936, 186, 'e', 0, { roof: 'xuanshan' }],
      ['P', -896, 182, 's', 0, {}],
      ['B', -917, 162, 's', 2, { roof: 'xuanshan' }], // 院里的后殿
    ],
    // 主殿背后一个白粉墙的院子；主殿和东面的敞轩之间一道游廊
    walls: [[-929, 156, -905, 156], [-929, 156, -929, 175], [-905, 156, -905, 175]],
    lang: [[-912.3, 183.5, -898.6, 183.5]],
    rocks: [[-926, 193, 3.5, 6], [-884, 186, 3, 5], [-874, 177, 2.5, 4]],
    yards: [[-928, 157, -906, 175]],
    paths: [[-919, 165, -915, 177]],
    pines: [[-925, 167], [-909, 167]],
    extra(b, pieces, o) {
      // 西面一座两层的楼（画上平湖秋月左后方）
      twoStorey(b, pieces, -936, 167, { ...o, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.6, 1.2], colH: 3.4, lattice: 1, plinth: 0.5, stairs: [{ side: 's', at: 0, w: 3 }] });
      // 东面一座两层的方亭，坐在一座高台上（画上东头高起的那座）
      polyPavilion(b, pieces, -873, 168, { sides: 4, r: 2.6, colH: 3.4, group: o.group, region: o.region, plinth: 1.3, stories: 2, upper: 0.8, walls: 'lattice' });
    },
  },
  {
    id: 'zsyd', name: '澡身浴德', region: 'fuW',
    houses: [
      ['D', -986, 362, 'e', 2, {}, '澄虚榭'],
      ['B', -1000, 362, 'e', 0, { roof: 'xuanshan' }], // 澄虚榭后面
      ['A', -990, 283, 'e', 1, { roof: 'xuanshan' }, '深柳读书堂'],
      ['B', -977, 267, 's', 0, { roof: 'xuanshan' }], // 深柳读书堂院里的南北厢房
      ['B', -977, 299, 'n', 0, { roof: 'xuanshan' }],
    ],
    walls: [
      [-1006, 350, -1006, 392], [-1006, 350, -993, 350], [-1006, 392, -995, 392], // 澄虚榭后院
      [-997, 261, -997, 305], [-997, 261, -983, 261], [-997, 305, -983, 305], // 深柳读书堂的院子
    ],
    // 望瀛洲往西、再往南接到澄虚榭的一道游廊（画上临水方亭有廊连着后面的一组）
    lang: [[-977.2, 318, -988, 318], [-988, 319, -988, 355.6]],
    rocks: [[-970, 331, 3, 5], [-970, 305, 3, 4], [-971, 376, 3, 5]],
    yards: [[-1005, 351, -990, 391], [-996, 262, -973, 304]],
    extra(b, pieces, o) {
      // 澄虚榭前一座临水的石台，三面栏杆
      terrace(b, -982, 355, -972.5, 369, 0.55, o, 'w');
      // 南头一座两层的楼（画上最近处临水的楼）
      twoStorey(b, pieces, -990, 382, { ...o, ry: Math.PI / 2, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.4, lattice: 2, plinth: 0.5, stairs: [{ side: 's', at: 0, w: 3 }] });
    },
  },
  {
    id: 'hszw', name: '湖山在望', region: 'fuS',
    houses: [
      ['F', -628, 757, 'n', 1, {}, '湖山在望'],
      ['B', -650, 759, 'n', 0, { roof: 'xuanshan' }],
      ['B', -606, 759, 'n', 0, { roof: 'xuanshan' }],
    ],
    walls: [[-660, 769, -596, 769], [-660, 752, -660, 769], [-596, 752, -596, 769]],
    lang: [[-644.6, 758, -637.2, 758], [-618.8, 758, -611.4, 758]],
    rocks: [[-640, 745, 3, 5], [-612, 746, 2.5, 4]],
    yards: [],
  },
  {
    id: 'jxsf', name: '接秀山房', region: 'fuE',
    houses: [
      ['D', -446, 548, 'w', 1, {}, '接秀山房'],
      [{ bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [1.3, 4.6, 4.6, 4.6, 1.3], colH: 3.7, roof: 'xieshan', porch: 'sn', doors: [1, 2, 3], backDoors: [2], over: 1.2 }, -451, 582, 'w', 1, {}, '观澜堂'],
    ],
    // 背后（东面）一道院墙、一道游廊把一串房子连起来
    walls: [[-436, 524, -436, 598]],
    lang: [[-440, 533, -440, 595]],
    rocks: [[-463.5, 606, 4.5, 8], [-461, 563, 3, 4]],
    yards: [[-443, 526, -437, 596]],
    extra(b, pieces, o) {
      // 北头一座两层的方亭；南头水边叠石上一座六角亭（画上两头各一座）
      polyPavilion(b, pieces, -450, 530, { sides: 4, r: 2.6, colH: 3.4, group: o.group, region: o.region, plinth: 0.8, stories: 2, upper: 0.8, walls: 'lattice' });
      polyPavilion(b, pieces, -464, 606, { sides: 6, r: 2.0, colH: 3.0, group: o.group, region: o.region, plinth: 0.9, y: -0.3 });
    },
  },
  {
    id: 'hxlj', name: '涵虚朗鉴', region: 'fuE',
    houses: [
      ['F', -476, 250, 'w', 1, {}, '涵虚朗鉴'],
      ['B', -474, 226, 'w', 0, { roof: 'xuanshan' }],
    ],
    lang: [[-474, 231.9, -474, 240.8], [-476, 259.2, -480, 270]],
    rocks: [[-495, 236, 3, 5], [-491, 287, 3, 4]],
    yards: [],
    extra(b, pieces, o) {
      // 殿前临水一道石台（画上一长溜白栏杆的平台），南头一座两层的楼
      terrace(b, -497, 242, -484, 258, 0.55, o, 'e');
      twoStorey(b, pieces, -482, 276, { ...o, ry: -Math.PI / 2, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.4, lattice: 1, plinth: 0.5, stairs: [{ side: 's', at: 0, w: 3 }] });
      // 东面土坡上一座小方亭
      polyPavilion(b, pieces, -456, 236, { sides: 4, r: 2.0, colH: 3.0, group: o.group, region: o.region, plinth: 0.7 });
    },
  },
  {
    // 四宜书屋（乾隆二十七年仿海宁陈氏隅园改建，改名安澜园）：画上山坳里一大片小院子
    id: 'syss', name: '四宜书屋', region: 'fuSiyi',
    houses: [
      ['G', -857, 32, 's', 3, {}],
      ['F', -857, 14, 's', 1, {}, '四宜书屋'],
      ['A', -857, -6, 's', 2, { roof: 'xuanshan' }],
      ['B', -872, 22, 'e', 0, { roof: 'xuanshan' }],
      ['B', -842, 22, 'w', 0, { roof: 'xuanshan' }],
      ['D', -889, 6, 's', 1, {}],
      ['B', -889, 24, 'n', 0, { roof: 'xuanshan' }],
      ['B', -825, -6, 's', 0, { roof: 'xuanshan' }],
    ],
    walls: [
      [-900, -15, -814, -15], [-900, -15, -900, 32], [-814, -15, -814, 32], [-900, 32, -862.2, 32], [-851.8, 32, -814, 32],
      [-878, -15, -878, 32], [-836, -15, -836, 32],
    ],
    lang: [[-848.4, 14, -845, 14], [-865.6, 14, -869, 14]],
    rocks: [[-891, 17, 2.5, 5], [-821, 22, 2.5, 4], [-868, -12, 2, 3]],
    yards: [[-899, -14, -815, 31]],
    paths: [[-859, 17, -855, 30], [-859, -3, -855, 10.5], [-891, 9, -887, 21], [-827, 15, -823, 24], [-876, 12, -869, 16], [-845, 12, -838, 16]],
    pines: [[-868, 1], [-846, 1], [-893, -9], [-884, -9], [-820, -10], [-868, 27], [-846, 27], [-830, 27]],
    extra(b, pieces, o) {
      // 东院一座两层的楼、一座六角亭
      twoStorey(b, pieces, -825, 12, { ...o, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.4, lattice: 1, plinth: 0.5, stairs: [{ side: 's', at: 0, w: 3 }] });
      polyPavilion(b, pieces, -826, 25.5, { sides: 6, r: 2.0, colH: 3.0, group: o.group, region: o.region, plinth: 0.5 });
    },
  },
  {
    // 天宇空明：三潭印月西北、隔着一道山，前殿天宇空明、后殿澄景堂，东清旷楼、西华照楼（位置推定）
    id: 'tykm', name: '天宇空明', region: 'fuTykm',
    houses: [
      ['D', -678, -10, 's', 1, {}, '天宇空明'],
      ['F', -678, -36, 's', 2, {}, '澄景堂'],
    ],
    walls: [[-704, -62, -652, -62], [-704, -62, -704, 2], [-652, -62, -652, -22], [-704, 2, -684, 2], [-672, 2, -660, 2]],
    lang: [[-673.3, -12, -664, -12], [-682.7, -12, -692, -12]],
    rocks: [[-662, -2, 2.5, 4], [-695, -4, 2.5, 4]],
    yards: [[-703, -61, -653, 1]],
    paths: [[-680, -7, -676, 2], [-680, -32, -676, -13.5]],
    pines: [[-690, -24], [-666, -24], [-688, 0], [-668, 0]],
    extra(b, pieces, o) {
      twoStorey(b, pieces, -660, -48, { ...o, ry: -Math.PI / 2, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.4, lattice: 1, plinth: 0.5, stairs: [{ side: 's', at: 0, w: 3 }] }); // 清旷楼
      twoStorey(b, pieces, -696, -48, { ...o, ry: Math.PI / 2, bays: [3.0, 3.4, 3.0], deep: [1.2, 4.4, 1.2], colH: 3.4, lattice: 2, plinth: 0.5, stairs: [{ side: 's', at: 0, w: 3 }] }); // 华照楼
    },
  },
  {
    // 别有洞天：东南隅，四面土山围着的一片院子（画上后面一溜长房、前面几座小殿、两层的阁和方亭）
    id: 'bydt', name: '别有洞天', region: 'fuBydt',
    houses: [
      ['C', -456, 709, 's', 1, { roof: 'xuanshan' }],
      ['D', -473, 728, 's', 2, {}, '别有洞天'],
      ['B', -446, 730, 's', 0, { roof: 'xuanshan' }],
    ],
    walls: [[-496, 700, -424, 700], [-496, 700, -496, 754], [-424, 700, -424, 754], [-496, 754, -478, 754], [-468, 754, -424, 754]],
    lang: [[-468.3, 728, -451.6, 729]],
    rocks: [[-489, 733, 3, 5], [-432, 718, 2.5, 4]],
    yards: [[-495, 701, -425, 753]],
    paths: [[-475, 731, -471, 740], [-458, 712.5, -454, 727]],
    pines: [[-491, 727], [-440, 716], [-452, 746], [-490, 706]],
    extra(b, pieces, o) {
      polyPavilion(b, pieces, -488, 716, { sides: 4, r: 2.4, colH: 3.3, group: o.group, region: o.region, plinth: 0.6, stories: 2, upper: 0.8, walls: 'lattice' });
      polyPavilion(b, pieces, -433, 744, { sides: 4, r: 2.1, colH: 3.0, group: o.group, region: o.region, plinth: 0.5 });
      // 院当中的小池：一圈条石驳岸，南门进来的甬路上一座平板石桥过池（画上有池有桥；大小、样子推定）
      const k = { group: o.group, fate: 'rise', plain: true, mat: 'stone' };
      b.box(26.4, 0.5, 0.6, { x: -473.5, y: -0.35, z: 740.7, ...k });
      b.box(26.4, 0.5, 0.6, { x: -473.5, y: -0.35, z: 750.3, ...k });
      for (const x of [-486.4, -460.6]) b.box(0.6, 0.5, 9.6, { x, y: -0.35, z: 745.5, ...k });
      flatBridge(b, -473, 745.5, { ry: -Math.PI / 2, len: 12, w: 2.6, kind: 'stone', group: o.group, region: o.region });
    },
  },
];

/** 一座临水的石台：台面、条石台帮，靠水的三面一圈汉白玉栏杆（land = 靠岸的一边 'w' | 'e'，那一边不围） */
function terrace(b, x0, z0, x1, z1, h, o, land) {
  const w = x1 - x0;
  const d = z1 - z0;
  const ro = { group: o.group, fate: 'rise', plain: true, mat: 'marble' };
  b.box(w, h + 1.2, d, { x: (x0 + x1) / 2, y: -1.2, z: (z0 + z1) / 2, mat: 'stone', group: o.group, fate: 'rise', plain: true });
  const rail = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 1.8));
    b.at({ x: (ax + bx) / 2, y: h, z: (az + bz) / 2, ry: -Math.atan2(bz - az, bx - ax) }, (c) => {
      for (let i = 0; i <= n; i++) c.box(0.2, 1.0, 0.2, { x: -len / 2 + (i / n) * len, ...ro });
      c.box(len, 0.55, 0.1, { y: 0.1, ...ro });
      c.box(len, 0.09, 0.14, { y: 0.76, ...ro, noShadow: true });
    });
  };
  const q = 0.2;
  rail(x0 + q, z0 + q, x1 - q, z0 + q);
  rail(x0 + q, z1 - q, x1 - q, z1 - q);
  if (land === 'e') rail(x0 + q, z0 + q, x0 + q, z1 - q);
  else rail(x1 - q, z0 + q, x1 - q, z1 - q);
}

export const scenes = {
  name: 'scenes',
  pave({ R }) {
    R.blur(1.2);
    for (const S of SCENES) {
      for (const h of S.houses) {
        const [x0, z0, x1, z1] = houseRect(h, 1.2);
        R.rect(x0, z0, x1, z1);
      }
      for (const [x0, z0, x1, z1] of S.paths || []) R.rect(x0, z0, x1, z1);
    }
    // 湖边通东墙上几座门的路（走法推定）：明春门、隨墻門、蕊珠宫门
    R.line(-466, 325, eastX(330) + 5, 330, 3);
    R.line(-466, 230, eastX(225) + 4, 225, 2.2);
    R.line(-461, -11, eastX(-12) + 4, -12, 2.2);
    R.blur(0);
  },
  build(pieces) {
    for (const S of SCENES) {
      const { b } = buildCompound(pieces, { name: 'fs' + S.id, seed: 4500 + S.id.length + S.id.charCodeAt(0), houses: S.houses, walls: S.walls, lang: S.lang, rocks: S.rocks, region: S.region, phase: [0.3, 0.68] });
      S.b = b;
      S.extra?.(b, pieces, { group: 'fs' + S.id, region: S.region });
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
    polyPavilion(bs, pieces, -548, 729, { sides: 4, r: 3.2, colH: 3.6, group: 'fshszw', region: 'fuS', plinth: 0.2, y: top, stories: 2, upper: 0.8, walls: 'lattice' });
    // 广育宫：东边山上的庙（画上山顶一座殿，门前两根旗杆）
    bs.at({ x: -516, z: 752, region: 'fuS' }, (c) => {
      const y = pieces.groundY(-516, 752) - 0.3;
      c.at({ y, ry: Math.PI }, (q) => hall(q, pieces, { ...TYPES.B, group: 'fshszw', plinth: 0.6, out: 0.7, rows: 5, tile: 0.46, paint: 'xuan', roofMat: 'tileYellow', ridgeMat: 'glazeGreen', stairs: [{ side: 's', at: 0, w: 3 }] }));
      for (const s of [-1, 1]) c.box(0.3, 13, 0.3, { x: s * 4, y, z: -8, mat: 'wood', plain: true, ...o });
    });
    // 今天：出水口上一座公园路的便桥（卫星影像上有）
    pieces.phase('fs-now', 0.02, 0.2);
    flatBridge(bs, -548, 722, { ry: 0, len: 15, w: 3.2, kind: 'stone', group: 'fs-now', region: 'fuS', fate: 'rubble' });
    // 平湖秋月西面的河上一座桥（画上有）
    flatBridge(SCENES[0].b, -952, 168, { ry: 0, len: 18, kind: 'stone', group: 'fsphqy', region: 'fuNW' });
  },
  // 别有洞天院里的小池：今天没有，盖一层和四周一样的地面，复原时沉下去（同中轴天然图画岛南的池子）
  attach(group, ground) {
    const g = new THREE.PlaneGeometry(29, 13).rotateX(-Math.PI / 2);
    this.fill = new THREE.Mesh(g, ground.fillMaterial());
    this.fill.position.set(-473.5, 0.03, 745.5);
    this.fill.receiveShadow = true;
    group.add(this.fill);
  },
  setProgress(p) {
    if (!this.fill) return;
    const k = Math.min(1, Math.max(0, (p - 0.12) / 0.16));
    this.fill.position.y = 0.03 - k * k * (3 - 2 * k) * 2.6;
    this.fill.visible = k < 1;
  },
};
