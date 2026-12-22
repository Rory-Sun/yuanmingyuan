import { Builder } from '../pieces.js';
import { hall, yardWall, platform } from '../jz/hall.js';
import { polyPavilion } from '../jz/compound.js';
import { C, grid } from './layout.js';
import { CY_THEN, CY_BOTH, CY_PINES } from './yards.js';

/**
 * 长春园宫门、澹怀堂：南面的正门和门内的正殿，再往北是湖边的众乐亭、隔水的云容水态和长桥。
 * 【文】《日下旧闻考》卷八十三："長春園宫門五楹，東西朝房各五楹，正殿為澹懷堂，後為衆樂亭，亭後河北敞宇為雲容水態，其西稍南為長橋"。
 *   同治十二年（1873 年）内务府查勘，长春园里只剩宫门、海岳开襟、法慧寺琉璃塔三处 —— 宫门 1860 年没有烧掉。
 *   宫门 2001–2004 年发掘，2008 年起在原址上重建，2016 年开放（门面宽约 17.3 米）。
 * 【遗址】卫星影像：重建的宫门、门内一片草地，草地上画着澹怀堂的殿基（约 32 × 18 米）、殿前月台和西侧一座配殿的轮廓；
 *   宫门正在殿基中线往南约 88 米，轴线和含经堂一样比正南北偏约 4.5°。
 * 【推定】澹怀堂七间、前后廊的做法；东西配殿对称（影像上只看得清西边一座）；朝房在门外两侧；众乐亭、云容水态、长桥的样子和大小。
 */
export const GM = { x: 199, z: 699 }; // 澹怀堂殿基中心（轴线原点）
const at = (u, v) => grid(GM.x, GM.z, u, v);

// 两个时代都不长树：院子（今天是一片草地，影像上只东头几株）、宫门前后（今天的广场）
CY_BOTH.push([at(-46, -16), at(46, -16), at(46, 128), at(-46, 128)]);
CY_THEN.push([160, 578, 240, 596], [158, 592, 172, 664]); // 云容水态、长桥
CY_PINES.push(at(-16, 40), at(16, 40), at(-16, 64), at(16, 64));

export const gate = {
  name: 'gate',
  pave({ R, S, B }) {
    // 盛时：长春园没有画传下来，照同是宫门正殿的正大光明（《四十景图》）推定：素土的院子，当中一条砖石御路；今天是草地
    S.blur(3);
    S.poly([at(-43, -13), at(43, -13), at(43, 86), at(-43, 86)]);
    S.poly([at(-48, 86), at(48, 86), at(48, 126), at(-48, 126)]); // 门外的广场
    R.blur(1.2);
    R.poly([at(-18, -11), at(18, -11), at(18, 26), at(-18, 26)]); // 殿和月台四周的散水
    R.poly([at(-5, 24), at(5, 24), at(5, 126), at(-5, 126)]); // 御路
    R.poly([at(-28, 34.4), at(28, 34.4), at(28, 37.6), at(-28, 37.6)]); // 通向两座配殿
    R.poly([at(-13, 82), at(13, 82), at(13, 94), at(-13, 94)]); // 宫门的散水
    R.poly([at(-2.5, -30), at(2.5, -30), at(2.5, -9), at(-2.5, -9)]); // 殿后到众乐亭
    R.blur(0);
    // 今天：门内外的广场、草地中间一条路
    B.blur(1.5);
    B.poly([at(-40, 60), at(46, 60), at(46, 128), at(-40, 128)]);
    B.poly([at(-2, -24), at(2, -24), at(2, 60), at(-2, 60)]);
    B.blur(0);
  },
  build(pieces) {
    pieces.phase('cygm', 0.26, 0.62);
    pieces.phase('cygm-roof', 0.5, 0.8);
    pieces.phase('cygm-now', 0.02, 0.2);
    const b = new Builder(pieces, { mat: 'stone', group: 'cygm', fate: 'rise', region: 'cyGm', seed: 6201 });
    const o = { group: 'cygm' };
    b.at({ x: GM.x, z: GM.z, ry: C.tilt }, (c) => {
      // ---- 澹怀堂：七间，前后廊，卷棚歇山 ----
      hall(c, pieces, {
        group: 'cygm', bays: [3.6, 3.8, 4.0, 4.4, 4.0, 3.8, 3.6], deep: [1.8, 5.4, 5.4, 1.8], colH: 4.6, roof: 'xieshan', porch: 'sn',
        plinth: 1.0, out: 1.2, rows: 7, tile: 0.44, paint: 'su', lattice: 1, doors: [2, 3, 4], backDoors: [3], over: 1.3,
        stairs: [{ side: 'n', at: 0, w: 4 }],
      });
      // 殿前月台（影像上殿基南面一块方的）
      c.at({ z: 16.5 }, (q) => platform(q, pieces, { w: 22, d: 15, h: 0.9, stairs: [{ side: 's', at: 0, w: 5 }, { side: 'e', at: 0, w: 3 }, { side: 'w', at: 0, w: 3 }], group: 'cygm' }));
      // 东西配殿（各五间，前廊）
      for (const s of [-1, 1]) {
        c.at({ x: s * 30, z: 36, ry: (s * -Math.PI) / 2 }, (q) => hall(q, pieces, {
          group: 'cygm', bays: [3.3, 3.4, 3.6, 3.4, 3.3], deep: [5.0, 1.5], colH: 3.7, roof: 'yingshan', porch: 's', plinth: 0.6, out: 0.8,
          rows: 5, tile: 0.46, paint: 'su', lattice: 0, doors: [2], stairs: [{ side: 's', at: 0, w: 3.2 }],
        }));
      }
      // 院墙：东西两道、北面一道（殿后开一道门通众乐亭）
      const wo = { group: 'cygm', h: 3.4, mat: 'redwall' };
      yardWall(c, pieces, -44, -14, -44, 86, wo);
      yardWall(c, pieces, 44, -14, 44, 86, wo);
      yardWall(c, pieces, -44, -14, -3, -14, wo);
      yardWall(c, pieces, 3, -14, 44, -14, wo);
      // 门外东西朝房（各五间，面朝门前广场）
      for (const s of [-1, 1]) {
        c.at({ x: s * 24, z: 108, ry: (s * -Math.PI) / 2 }, (q) => hall(q, pieces, {
          group: 'cygm', bays: [3.2, 3.3, 3.4, 3.3, 3.2], deep: [4.6, 1.4], colH: 3.4, roof: 'yingshan', porch: 's', plinth: 0.5, out: 0.7,
          rows: 5, tile: 0.46, paint: 'su', lattice: 0, doors: [2], stairs: [{ side: 's', at: 0, w: 3 }],
        }));
      }
    });
    // ---- 宫门：五间，1860 年没有烧掉，今天是原址重建的（两个时代都在） ----
    const bs = new Builder(pieces, { mat: 'stone', group: 'cygm-gate', fate: 'survive', region: 'cyGm', seed: 6202 });
    pieces.phase('cygm-gate', 0, 1);
    bs.at({ x: GM.x, z: GM.z, ry: C.tilt }, (c) => {
      c.at({ z: 88 }, (q) => hall(q, pieces, {
        group: 'cygm-gate', bays: [3.3, 3.4, 3.6, 3.4, 3.3], deep: [2.9, 2.9], colH: 4.6, roof: 'xieshan', plinth: 1.0, out: 1.1,
        rows: 6, tile: 0.44, paint: 'su', doors: [1, 2, 3], backDoors: [1, 2, 3], open: true, over: 1.3, dougong: true,
        stairs: [{ side: 's', at: 0, w: 5.5 }, { side: 'n', at: 0, w: 5.5 }], fate: 'survive',
      }));
      const wo = { group: 'cygm-gate', h: 4.0, mat: 'redwall', fate: 'survive' };
      yardWall(c, pieces, -44, 88, -10, 88, wo);
      yardWall(c, pieces, 10, 88, 44, 88, wo);
    });
    // ---- 众乐亭：澹怀堂后、南湖岸上 ----
    const [zx, zz] = at(0, -32);
    polyPavilion(b, pieces, zx, zz, { sides: 4, r: 3.6, colH: 3.6, group: 'cygm', region: 'cyGm', plinth: 0.7, stories: 2, upper: 0.4 });
    // ---- 云容水态：隔湖北岸（含经堂那座大岛的南岸）一座敞宇，五间 ----
    b.at({ x: 200, z: 584, ry: C.tilt }, (c) => hall(c, pieces, {
      group: 'cygm', bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [1.3, 5.4, 1.3], colH: 3.6, roof: 'xieshan', porch: 'sn', plinth: 0.7, out: 0.9,
      rows: 5, tile: 0.46, paint: 'su', open: true, sideWalls: false, doors: [0, 1, 2, 3, 4], backDoors: [0, 1, 2, 3, 4],
      stairs: [{ side: 's', at: 0, w: 4 }, { side: 'n', at: 0, w: 4 }],
    }));
    // ---- 长桥：云容水态西稍南，跨南湖西头（一道平直的石桥，桥墩立在水里） ----
    b.at({ x: 165, z: 627, ry: C.tilt }, (c) => {
      const L = 74;
      c.box(4.2, 0.45, L, { y: 0.35, mat: 'stone', ...o, plain: true });
      for (let k = 0; k <= 12; k++) c.box(4.6, 2.6, 1.2, { y: -2.3, z: -L / 2 + (k / 12) * L, mat: 'stone', ...o, plain: true });
      for (const s of [-1, 1]) {
        c.box(0.22, 0.85, L, { x: s * 1.98, y: 0.8, mat: 'marble', ...o, plain: true });
        for (let k = 0; k <= 30; k++) c.box(0.26, 1.15, 0.26, { x: s * 1.98, y: 0.8, z: -L / 2 + (k / 30) * L, mat: 'marble', ...o, plain: true });
      }
    });
    // ---- 今天：草地上画着的殿基轮廓（白线） ----
    const bn = new Builder(pieces, { mat: 'paving', group: 'cygm-now', fate: 'rubble', region: 'cyGm', seed: 6203 });
    bn.at({ x: GM.x, z: GM.z, ry: C.tilt }, (c) => {
      const line = (x0, z0, x1, z1) => {
        const w = Math.abs(x1 - x0);
        const d = Math.abs(z1 - z0);
        const no = { mat: 'paving', group: 'cygm-now', fate: 'rubble', plain: true, noShadow: true };
        c.box(w, 0.06, 0.35, { x: (x0 + x1) / 2, z: z0, ...no });
        c.box(w, 0.06, 0.35, { x: (x0 + x1) / 2, z: z1, ...no });
        c.box(0.35, 0.06, d, { x: x0, z: (z0 + z1) / 2, ...no });
        c.box(0.35, 0.06, d, { x: x1, z: (z0 + z1) / 2, ...no });
      };
      line(-15.5, -9, 15.5, 9); // 澹怀堂
      line(-11, 9, 11, 25); // 月台
      line(-34, 25, -22, 48); // 西配殿
    });
  },
};
