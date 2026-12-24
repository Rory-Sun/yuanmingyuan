import { Builder } from '../pieces.js';
import { hall, yardWall } from '../jz/hall.js';
import { twoStorey, polyPavilion } from '../jz/compound.js';
import { withMats } from '../xb/kit.js';
import { Q, grid, QC_BOTH, QC_OLD } from './layout.js';

/**
 * 正觉寺：绮春园西南角单独开门的一座喇嘛庙，三园里唯一一组今天还成院落立着的老建筑。
 * 【文】乾隆三十八年（1773 年）建（《北京日报》2011 年报道、《藏传佛教与圆明园正觉寺》，都是转引）。中轴上由南往北：山门、钟鼓楼、天王殿、
 *   东西五佛殿、三圣殿、文殊亭、东西配殿、最上楼；东侧一个独立的僧房小院。山门三间筒瓦歇山；天王殿五间单檐歇山，"南距山门基座 26.7 米"（2004 年发掘）；
 *   三圣殿七间、前后廊、后接三间抱厦，"历史上……是单檐庑殿顶"，2010 年复建成了重檐歇山；五佛殿各五间歇山；文殊亭八方重檐；最上楼七间两层。
 *   1860 年没有烧掉。民国以后做过私宅、清华的教职员宿舍、工厂，殿座拆了不少；2001 年收回时只剩山门、文殊亭、四座配殿和 26 株古树。
 *   2001–2003 年修缮原物，2009–2011 年在原址上复建天王殿、三圣殿、最上楼等；2023 年挂牌圆明园博物馆。
 * 【遗址】各殿的位置、外廓照开放街道地图（OpenStreetMap）上的建筑轮廓：三圣殿约 30 × 14 米，最上楼约 31 × 12 米，
 *   天王殿约 19 × 10 米，文殊亭八角、对径约 13 米；院墙东西约 78 米、南北约 150 米（文字说"南北长约 150 米，东西宽约 80 米"），轴线比正南北偏约 10°
 *   （发掘报告写"方向 357°"，差的这几度可能是磁偏角，没有核实）。和 Google 影像核对过。
 * 【推定】院子的砖墁地：没有找到清代的材料。同类的皇家喇嘛庙颐和园四大部洲修复时用的是大城样砖细墁，这座庙今天三圣殿前也是硬铺地，照这个意思做（2026 年 12 月查）。
 * 【推定】各殿的开间尺寸、柱高；钟鼓楼的大小；最上楼前配殿和东跨院僧房的间数、样子。复建的三圣殿是重檐，模型"今天"只做了单檐歇山。
 *   其余几座复建的殿和原来差多少我没有查到，今天和盛时做成一个样子。
 */
export const ZJ = { x: -279, z: 1429, tilt: 0.175 }; // 三圣殿的中心
const at = (u, v) => grid(ZJ.x, ZJ.z, u, v, ZJ.tilt);
const AX = 0.5; // 中轴在格子里的位置
const WALL = { u0: -32.5, u1: 45, v0: -70, v1: 81 };

Q.boxes.qczj = { x0: -345, x1: -205, z0: 1340, z1: 1530 };
QC_BOTH.push([at(WALL.u0 - 2, WALL.v0 - 2), at(WALL.u1 + 2, WALL.v0 - 2), at(WALL.u1 + 2, WALL.v1 + 14), at(WALL.u0 - 2, WALL.v1 + 14)]);
// 院里的古树（影像上三圣殿前、天王殿前各有几株大树；位置是照影像估的）
for (const [u, v, k] of [[-9, 22, 'cypress'], [10, 22, 'cypress'], [-10, 58, 'pine'], [11, 58, 'pine'], [-12, -14, 'cypress'], [13, -14, 'cypress'], [-22, 68, 'broadleaf'], [24, 70, 'broadleaf']]) QC_OLD.push([...at(u, v), k]);

const RED = { whitewash: 'redwall' };

export const zhengjue = {
  name: 'zhengjue',
  pave({ R, B }) {
    // 院子砖墁地：盛时画在地面上，今天是一层砖地（见 build 里的 qczjn），山门外一块空场
    R.blur(1.0);
    R.poly([at(WALL.u0, WALL.v0), at(WALL.u1, WALL.v0), at(WALL.u1, WALL.v1), at(WALL.u0, WALL.v1)]);
    for (const g of [R, B]) g.poly([at(-14, WALL.v1), at(16, WALL.v1), at(16, WALL.v1 + 12), at(-14, WALL.v1 + 12)]);
    R.blur(0);
  },
  build(pieces) {
    pieces.phase('qczj', 0, 1);
    pieces.phase('qczj-roof', 0, 1);
    pieces.phase('qczjn', 0.02, 0.2);
    pieces.phase('qczjn-roof', 0.02, 0.2);
    pieces.phase('qczjh', 0.28, 0.58);
    pieces.phase('qczjh-roof', 0.42, 0.72);
    const b = new Builder(pieces, { mat: 'stone', group: 'qczj', fate: 'survive', region: 'qcZj', seed: 8101 });
    const S = { group: 'qczj', fate: 'survive', rows: 6, tile: 0.44 }; // 寺庙：额枋用旋子彩画（缺省的那一种），不用苏式
    b.at({ x: ZJ.x, z: ZJ.z, ry: ZJ.tilt }, (c) => {
      withMats(c, RED, () => {
        // ---- 山门：三间，当中一间穿堂，两梢间砌实 ----
        c.at({ x: AX, z: 80 }, (q) => {
          const bays = [3.4, 4.2, 3.4];
          hall(q, pieces, { ...S, bays, deep: [3.2, 3.2], colH: 4.2, roof: 'xieshan', plinth: 0.8, out: 0.9, doors: [1], backDoors: [1], open: true, over: 1.2,
            stairs: [{ side: 's', at: 0, w: 4 }, { side: 'n', at: 0, w: 4 }] });
          for (const s of [-1, 1]) for (const t of [-1, 1]) q.box(3.2, 3.6, 0.5, { x: s * 3.8, y: 0.8, z: t * 3.2, mat: 'redwall', plain: true, group: 'qczj', fate: 'survive' });
        });
        // ---- 钟楼、鼓楼：两层的方楼 ----
        for (const s of [-1, 1]) polyPavilion(c, pieces, AX + s * 16, 62, { sides: 4, r: 3.4, colH: 3.6, group: 'qczj', plinth: 0.8, stories: 2, upper: 0.8, walls: true, paint: 'xuan', fate: 'survive' });
        // ---- 天王殿：五间，当中穿堂 ----
        c.at({ x: AX, z: 44.7 }, (q) => hall(q, pieces, { ...S, bays: [3.4, 3.6, 4.0, 3.6, 3.4], deep: [1.5, 6.0, 1.5], colH: 4.4, roof: 'xieshan', porch: 'sn', plinth: 0.9, out: 1.0,
          doors: [2], backDoors: [2], open: true, over: 1.25, lattice: 2, stairs: [{ side: 's', at: 0, w: 4.4 }, { side: 'n', at: 0, w: 4.4 }] }));
        // ---- 三圣殿：七间，前后廊，正殿。盛时是单檐庑殿顶，2010 年复建成了歇山顶（复建的是重檐，这里只做了单檐） ----
        const SS = { bays: [3.7, 3.9, 4.2, 4.6, 4.2, 3.9, 3.7], deep: [1.9, 4.5, 4.5, 1.9], colH: 5.2, porch: 'sn', plinth: 1.3, out: 1.3, rows: 8, tile: 0.44,
          doors: [1, 2, 3], backDoors: [2], over: 1.35, dougong: true, lattice: 2, stairs: [{ side: 's', at: 0, w: 6 }, { side: 'n', at: 0, w: 4 }] };
        c.at({ x: AX, z: 0 }, (q) => {
          hall(q, pieces, { ...SS, group: 'qczjn', fate: 'rubble', roof: 'xieshan' });
          hall(q, pieces, { ...SS, group: 'qczjh', fate: 'rise', roof: 'wudian' });
        });
        // ---- 最上楼：七间两层 ----
        twoStorey(c, pieces, AX, -54.7, { group: 'qczj', fate: 'survive', paint: 'xuan', bays: [3.8, 4.0, 4.2, 4.6, 4.2, 4.0, 3.8], deep: [1.6, 6.4, 1.6], colH: 4.0, plinth: 1.0, lattice: 2, stairs: [{ side: 's', at: 0, w: 5 }] });
        // ---- 配殿：三圣殿前一对，文殊亭、最上楼两侧各两座，都是五间前廊，朝着中轴 ----
        for (const s of [-1, 1]) {
          for (const [u, v] of [[28, 23], [24, -24], [24, -47]]) {
            // 三圣殿前的一对是五佛殿（歇山），后面两对做硬山
            const xs = v === 23 ? { roof: 'xieshan', deep: [1.3, 5.0, 1.3], porch: 'sn', backDoors: [2], over: 1.2 } : { roof: 'yingshan', deep: [5.4, 1.5], porch: 's' };
            c.at({ x: AX + s * u, z: v, ry: (s * -Math.PI) / 2 }, (q) => hall(q, pieces, { ...S, rows: 5, bays: [3.4, 3.6, 3.8, 3.6, 3.4], colH: 3.8, plinth: 0.6, out: 0.8,
              doors: [2], lattice: 2, stairs: [{ side: 's', at: 0, w: 3.4 }], ...xs }));
          }
        }
        // ---- 东跨院的僧房：三座三间的小房，朝西（影像上这一条里有几座小房子，间数是估的） ----
        for (const v of [-50, -22, 8]) {
          c.at({ x: 40, z: v, ry: -Math.PI / 2 }, (q) => hall(q, pieces, { ...S, rows: 5, bays: [3.3, 3.6, 3.3], deep: [4.6, 1.3], colH: 3.2, roof: 'yingshan', porch: 's', plinth: 0.45, out: 0.7,
            doors: [1], stairs: [{ side: 's', at: 0, w: 3 }] }));
        }
      });
      // ---- 文殊亭：八角重檐攒尖，四面开门 ----
      polyPavilion(c, pieces, AX + 1, -31.2, { sides: 8, r: 6.0, colH: 4.6, group: 'qczj', plinth: 1.3, stories: 2, upper: 0.42, walls: 'lattice', wallBays: 1, doors: 'all', paint: 'xuan', fate: 'survive' });
      // ---- 院墙：红墙一圈，山门两边接上；天王殿两边一道隔墙，东跨院一道南北隔墙 ----
      const wo = { group: 'qczj', h: 3.6, mat: 'redwall', fate: 'survive' };
      const { u0, u1, v0, v1 } = WALL;
      yardWall(c, pieces, u0, v0, u1, v0, wo);
      yardWall(c, pieces, u0, v0, u0, v1, wo);
      yardWall(c, pieces, u1, v0, u1, v1, wo);
      yardWall(c, pieces, u0, v1, AX - 6, v1, wo);
      yardWall(c, pieces, AX + 6, v1, u1, v1, wo);
      yardWall(c, pieces, u0, 44.7, AX - 10.5, 44.7, { ...wo, h: 3.0 });
      yardWall(c, pieces, AX + 10.5, 44.7, 34, 44.7, { ...wo, h: 3.0 });
      yardWall(c, pieces, 34, v0, 34, 30, { ...wo, h: 3.0 });
      yardWall(c, pieces, 34, 36, 34, v1, { ...wo, h: 3.0 });
      // 今天的院子：砖墁地（复建时铺的）。盛时的院子画在地面上
      c.box(u1 - u0, 0.3, v1 - v0, { x: (u0 + u1) / 2, y: -0.14, z: (v0 + v1) / 2, mat: 'paving', group: 'qczjn', fate: 'rubble', plain: true, noShadow: true });
    });
  },
};
