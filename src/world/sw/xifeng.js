import { Builder } from '../pieces.js';
import { flatBridge } from '../jz/compound.js';
import { taihuStone } from '../jz/jiuzhou.js';
import { W, grid, SW_THEN, SW_NOW, SW_PINES } from './layout.js';
import { yard, quad } from '../xb/kit.js';

/**
 * 西峰秀色（《四十景图》第二十七景）：一座朝西敞开、对着西山的轩，河对岸叠了一座石山"小匡庐"。雍正最爱住的地方之一。
 * 【文】《日下旧闻考》卷八十二：「北遠山村西南有室臨河，西向，為西峰秀色，河西松巒峻峙，為小匡廬，後有龍王廟。西峰秀色之東為含韻齋，
 *   又東為一堂和氣，又東南為自得軒，後垣東為嵐鏡舫，西為花港觀魚」；乾隆九年诗序：「軒楹洞達，面臨翠巘，西山爽氣在我襟袖。
 *   後宇為含韻齋，周植玉蘭十餘本」，诗：「嵦地高軒架木為……不雕不斵太古意」，注：「是地軒爽明敞，户對西山，皇考最愛居此」。
 * 【后人的考证】（郭黛姮《重拾瑰宝圆明园》，读书笔记转引）含韵斋是正殿兼寝宫：面阔五间、进深三间，周围廊，三卷勾连搭；
 *   一堂和气三间带前抱厦，东西厢各两间；整组在一个东西约 120 米、南北约 88 米的岛上，四面是溪。雍正六年（1728 年）建。
 *   小匡庐的叠石今天"保存比较完好"，瀑布（雍正七年装过柏木水法）没有恢复（《圆明园水利文物遗迹研究》，转引）。
 * 【遗址】今天清理展示出两块基址（Esri 影像上量的，±3 米）：西面一块约 18 × 20 米，东面一块约 20 × 10 米、上面看得见一格格的柱网；
 *   开放地图在两块之间标着"含韵斋"。河道在西北绕出一个小岛。
 * 【图】《四十景图》：一组密集的灰瓦房，西头水边一座大敞厅；隔水一座石山，山上有瀑布；前面一座红栏桥。
 * 【推定】西面那块基址当作含韵斋和它的院子，东面那块当作一堂和气；西峰秀色放在含韵斋西面的河边（朝西，五间，素木不施彩画，
 *   照"不雕不斫"一句）；含韵斋做成前后三卷；自得轩、岚镜舫、花港观鱼照文字的方位摆，大小是我定的。小匡庐做成河西岸的一座土石山，
 *   叠石两个时代都在（照"保存比较完好"一句；石头的形状和范围是示意，我没有在影像上逐块对）；瀑布没有做。龙王庙放在山的西北脚下。
 *   岛南面那道溪和舍卫城北面的护城河当作同一道水（今天已经填平）。
 */
const F = { x: -1231, z: 158 };
const at = (u, v) => grid(F.x, F.z, u, v);
W.boxes.swxf = { x0: -1320, x1: -1165, z0: 62, z1: 220 };
SW_THEN.push(quad(at, -36, -34, 50, 34));
SW_NOW.push(quad(at, -12, -13, 40, 15));
// 小匡庐上盛时只种松（下面按位置种），不长杂树
SW_THEN.push([-1314, 142, -1286, 190]);
SW_NOW.push([-1304, 144, -1283, 188]); // 朝河的一面今天也没有树挡着，叠石看得见
// 小匡庐
const HILL = { x: -1300, z: 166, rx: 13, rz: 23, h: 9 };
W.hills.push(HILL);
for (const [dx, dz] of [[-6, -14], [-2, -7], [-7, 1], [-3, 9], [-6, 16], [-9, -5], [-10, 8]]) SW_PINES.push([HILL.x + dx, HILL.z + dz]);
// 含韵斋四周的玉兰
for (const [u, v] of [[-12, -8], [-12, 8], [12, -8], [12, 8], [-6, 12], [6, 12]]) SW_PINES.push([...at(u, v), 'broadleaf']);

const J3 = { bays: [3.2, 3.4, 3.6, 3.4, 3.2], colH: 3.5, roof: 'yingshan', doors: [2] };
const XF = { bays: [3.4, 3.8, 4.2, 3.8, 3.4], deep: [1.5, 5.2, 1.5], colH: 3.7, roof: 'xieshan', porch: 'sn', doors: [1, 2, 3], backDoors: [1, 2, 3], over: 1.2, plinth: 0.6 };

export const xifeng = {
  name: 'xifeng',
  pave({ R }) {
    R.blur(0.5);
    R.poly(quad(at, -22, -11, 14, 11));
    R.poly(quad(at, 14, 0, 38, 21));
    R.poly(quad(at, 34, 18, 50, 31));
    R.blur(0);
  },
  build(pieces) {
    const b = yard(pieces, {
      name: 'swxf', seed: 9401, origin: [F.x, F.z], region: 'swXf', tilt: W.tilt, phase: [0.26, 0.62], foundLean: 1e-6,
      houses: [
        [XF, -27, 0, 'w', 0, { mats: { wood: 'woodBare', lattice: 'latticeBare' } }], // 西峰秀色：朝西临河
        // 含韵斋：五间，前后三卷勾连搭
        [{ ...J3, deep: [4.2, 1.3], porch: 's' }, 0, 2.0, 's', 1, { plinth: 0.47 }],
        [{ ...J3, deep: [4.2], porch: undefined, doors: [], backDoors: [] }, 0, -2.9, 's', 1, { plinth: 0.46, stairs: [] }],
        [{ ...J3, deep: [4.2, 1.3], porch: 's' }, 0, -7.8, 'n', 1, { plinth: 0.45 }],
        // 一堂和气：三间带前抱厦，东西厢各两间
        ['B', 26, 5.5, 's', 1], ['P', 26, 11.4, 's', 0, { plinth: 0.44 }],
        [{ bays: [3.0, 3.0], deep: [4.0], colH: 3.0, roof: 'yingshan', doors: [0] }, 17, 15, 'e', 0], [{ bays: [3.0, 3.0], deep: [4.0], colH: 3.0, roof: 'yingshan', doors: [0] }, 35, 15, 'w', 0],
        ['B', 42, 25, 's', 0], // 自得轩
        ['D', 24, -30, 'n', 0], // 岚镜舫（后垣东，临北面的河）
        ['P', -18, -13, 'n', 0], // 花港观鱼（后垣西，水边）
      ],
      walls: [[-9, -15, 46, -15], [46, -15, 46, 12]],
      lang: [[-21.5, 0, -9.5, 0]],
      // 今天展示的基址：西面一块做成一圈（正房、后房和两厢的台基），东面一块是一座殿的台基
      found: [[-9, -8, 9, 1], [-9, 4.5, 9, 10], [-9, 1, -4.5, 4.5], [4.5, 1, 9, 4.5], [16, 2, 36, 12]],
    });
    // 北面河上的红栏木桥（通到河湾里的小岛）
    flatBridge(b, -1225, 126.5, { ry: -0.735, len: 16, w: 2.4, kind: 'wood', group: 'swxf', region: 'swXf' });
    // 龙王庙：小匡庐后面
    yard(pieces, { name: 'swxf', seed: 9403, origin: [-1303, 136], region: 'swXf', tilt: W.tilt, phase: [0.26, 0.62], houses: [['B', 0, 0, 'e', 0]] });
    // 小匡庐的叠石：朝河的一面堆得密（今天还在）
    const stones = [0, 1, 2].map((k) => pieces.geo(`jz-taihu-${k}`, () => taihuStone(5 + k * 13)));
    const br = new Builder(pieces, { mat: 'taihu', group: 'swxf-base', fate: 'survive', region: 'swXf', seed: 9402 });
    const rr = br.rng;
    for (let i = 0; i < 90; i++) {
      const x = HILL.x + rr.range(-4, 12.5);
      const z = HILL.z + rr.range(-20, 20);
      if (Math.hypot((x - HILL.x) / HILL.rx, (z - HILL.z) / HILL.rz) > 0.98) continue;
      const sc = rr.range(1.4, 3.0);
      br.add(stones[rr.int(0, 2)], { x, y: pieces.groundY(x, z) - 0.6, z, sx: sc * rr.range(0.9, 1.3), sy: sc * rr.range(0.8, 1.3), sz: sc * rr.range(0.9, 1.3), ry: rr.range(0, 6.28) });
    }
  },
};
