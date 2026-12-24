import { Builder } from '../pieces.js';
import { hall, yardWall, platform, corridor } from '../jz/hall.js';
import { flatBridge } from '../jz/compound.js';
import { rockSet, rockPile } from '../jz/jiuzhou.js';
import { yard } from '../xb/kit.js';
import { Q, PG, grid, QC_THEN, QC_BOTH, QC_PINES } from './layout.js';

/**
 * 绮春园宫门一路：影壁、大宫门、月牙河、二宫门、迎晖殿、中和堂、寿山，再往北是敷春堂大院。
 * 【文】王开玺《圆明园三百年祭》、圆明园管理处的景点介绍（都是转引）：
 *   宫门区"南起宫门前影壁，北至中和堂后边的寿山，南北长 200 米，东西宽 120 米"；新宫门嘉庆十四年（1809 年）建，"面阔五楹，卷棚歇山"，
 *   两侧朝房各五间，正南影壁长约 30 米；"进入新宫门，便是月牙河，河上建有一座汉白玉石桥"；二宫门也是五间的穿堂门殿；
 *   迎晖殿五间（嘉庆时叫勤政殿）；后殿中和堂七间，"与迎晖殿的东西两侧有长廊相连"。（另一说宫门三间，这里照五间。）
 *   敷春堂大院"南北长约 200 米，东西宽约 270 米"；中路：内宫门三间、集禧堂五间穿堂殿、敷春堂五间、问月楼五间两层（楼北有码头）；
 *   西路花园由南往北：重檐三间的淙玉轩、重檐方亭镜绿亭、假山上三间的蔚藻堂；东路是太妃们的四处住所。
 *   宫门、勤政殿是嘉庆十三年（1808 年）收回庆郡王永璘的园子以后新建的，"仿照长春园宫门前式样"（长春园宫门五间，可作五间说的旁证）。
 *   敷春堂主殿是"前后五间工字大殿……中连三间穿堂殿，前殿为歇山式"；"本景中西两路，南北长 190 米，东西宽 140 米"，东路"南北长 200 米，东西宽 130 米"。
 *   1860 年宫门一组是否幸免两说（同治重修时"大宫门已基本修建完工"），敷春堂只剩十几间值房；宫门一组 1927 年被香山慈幼院买去拆了木料砖石；
 *   1986 年在原址上重建大宫门、二宫门和宫墙，现在是遗址公园的正门；迎晖殿一带"遗址建筑台基仍在，今为一小型花园"。
 * 【遗址】大宫门、二宫门的位置和外廓（约 21 × 11 米、19 × 8 米）、两道门之间的院墙照开放街道地图，和卫星影像核对过；
 *   往北 75 米影像上是一块铺地的空场，正落在按文字排出来的迎晖殿的位置上。
 * 【推定】各殿沿轴线的间距（照"200 米"分的）、开间尺寸、屋顶样式；月牙河弯成什么样；敷春堂大院里每一座的位置和大小、院墙的走向。
 *   大院东边只做到今天那条河的西岸（那条河 1983–84 年改过道），东西只有 200 米上下，比文字说的 140 + 130 米窄；
 *   西北角让开今天的水面，斜着收进去 —— 盛时这一角的岸线什么样没有查到。寿山做成一道五米高的土冈。
 */
const at = (u, v) => grid(PG.x, PG.z, u, v, PG.tilt);
const quad = (u0, v0, u1, v1) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];

Q.boxes.qcgm = { x0: -100, x1: 62, z0: 1292, z1: 1522 };
Q.boxes.qcfc = { x0: -168, x1: 100, z0: 1096, z1: 1292 };
Q.hills.push({ x: at(0, -129.5)[0], z: at(0, -129.5)[1], rx: 30, rz: 9, h: 4.6 });
QC_BOTH.push(quad(-34, -40, 46, 6), quad(-40, 6, 44, 92));
QC_THEN.push(quad(-42, -118, 42, -40), quad(-97, -318, 108, -144));
for (const s of [-1, 1]) for (const v of [-52, -64, -92]) QC_PINES.push(at(s * 30, v));
for (const [u, v] of [[-80, -160], [-52, -200], [-84, -236], [-50, -246], [-70, -270], [20, -262], [-20, -262], [62, -215], [100, -215]]) QC_PINES.push([...at(u, v), u < -40 ? 'broadleaf' : 'pine']);

// 敷春堂大院的院墙（格子坐标的折线）
const RING = [[-6, -148], [-95, -148], [-95, -262], [-25, -300], [-25, -312], [-5, -311], null, [5, -309], [106, -287], [106, -148], [6, -148]];

export const palace = {
  name: 'palace',
  pave({ R, S, B }) {
    S.blur(3); // 《四十景图》上院子画成素土（见 ../ground.js 的 gYard），只有甬路是砖
    R.blur(1.2);
    S.poly(quad(-40, -118, 40, -36)); // 二宫门里的院子
    R.poly(quad(-5, -118, 5, 78)); // 中轴御路，一直到影壁
    R.poly(quad(-33, -36, 29, 0));
    S.poly(quad(-36, 0, 36, 84)); // 宫门外到影壁
    S.poly(quad(-28, -300, 28, -150)); // 敷春堂中路
    R.poly(quad(-3, -300, 3, -150));
    // 出中和堂后门，从西头绕过寿山到内宫门（怎么绕是推定）
    R.poly(quad(-35, -119.6, 3, -117));
    R.poly(quad(-35, -142.6, -32.4, -117));
    R.poly(quad(-35, -142.6, 3, -140));
    R.poly(quad(-3, -150, 3, -140));
    for (const [u, v] of [[50, -178], [86, -178], [50, -250], [86, -250]]) S.poly(quad(u - 16, v - 8, u + 16, v + 21)); // 东路四处住所的院子
    R.blur(0);
    B.blur(1.5);
    B.poly(quad(-33, -36, 29, 0));
    B.poly(quad(-16, -88, 14, -60)); // 影像上迎晖殿位置的那块空场
    B.poly(quad(-2.5, -62, 2.5, -40));
    B.blur(0);
  },
  build(pieces) {
    // ---- 今天还在的：大宫门、二宫门和两道门之间的院墙（原址重建） ----
    pieces.phase('qcgate', 0, 1);
    pieces.phase('qcgate-roof', 0, 1);
    const bs = new Builder(pieces, { mat: 'stone', group: 'qcgate', fate: 'survive', region: 'qcGm', seed: 8201 });
    bs.at({ x: PG.x, z: PG.z, ry: PG.tilt }, (c) => {
      const S = { group: 'qcgate', fate: 'survive', paint: 'su', tile: 0.44 };
      hall(c, pieces, { ...S, bays: [3.6, 3.8, 4.2, 3.8, 3.6], deep: [3.4, 3.4], colH: 4.7, roof: 'xieshan', plinth: 1.0, out: 1.1, rows: 6,
        doors: [1, 2, 3], backDoors: [1, 2, 3], open: true, over: 1.3, dougong: true, stairs: [{ side: 's', at: 0, w: 6 }, { side: 'n', at: 0, w: 6 }] });
      c.at({ z: -36 }, (q) => hall(q, pieces, { ...S, bays: [3.2, 3.5, 3.9, 3.5, 3.2], deep: [2.9, 2.9], colH: 4.2, roof: 'xieshan', plinth: 0.8, out: 0.9, rows: 5,
        doors: [1, 2, 3], backDoors: [1, 2, 3], open: true, over: 1.2, stairs: [{ side: 's', at: 0, w: 5 }, { side: 'n', at: 0, w: 5 }] }));
      const wo = { group: 'qcgate', h: 4.0, mat: 'redwall', fate: 'survive' };
      // 宫门两边的墙，各开一道旁门（左门、右门）
      for (const s of [-1, 1]) {
        yardWall(c, pieces, s * 10.6, 0, s * 15, 0, wo);
        yardWall(c, pieces, s * 18.4, 0, s * (s < 0 ? 35 : 45), 0, wo);
        // 旁门：随墙门，门洞上面的墙照样砌过去、墙帽连着（原先是一块悬着的灰板，远看像没有门洞的门楣）
        c.box(3.4, 1.0, 0.42, { x: s * 16.7, y: 3.0, mat: 'redwall', plain: true, group: 'qcgate', fate: 'survive', order: 0.3 });
        c.box(3.5, 0.16, 0.5, { x: s * 16.7, y: 2.84, mat: 'stone', plain: true, group: 'qcgate', fate: 'survive' }); // 过梁
        c.add(pieces.geo('jz-wallcap', () => { throw new Error('jz-wallcap 应已由 yardWall 建好'); }), { x: s * 16.7, y: 4.0, sx: 3.4, mat: 'tileGrey', group: 'qcgate', fate: 'survive', order: 0.9 });
      }
      yardWall(c, pieces, -33, 0, -33, -36, wo);
      yardWall(c, pieces, 29, 0, 29, -36, wo);
      yardWall(c, pieces, -33, -36, -9.6, -36, wo);
      yardWall(c, pieces, 9.6, -36, 29, -36, wo);
    });

    // ---- 盛时：影壁、朝房、月牙河上的石桥、迎晖殿、中和堂 ----
    pieces.phase('qcgm', 0.22, 0.6);
    pieces.phase('qcgm-roof', 0.48, 0.8);
    const b = new Builder(pieces, { mat: 'stone', group: 'qcgm', fate: 'rise', region: 'qcGm', seed: 8202 });
    b.at({ x: PG.x, z: PG.z, ry: PG.tilt }, (c) => {
      const S = { group: 'qcgm', paint: 'su', tile: 0.44 };
      // 影壁：长约 30 米
      yardWall(c, pieces, -15, 80, 15, 80, { group: 'qcgm', h: 5.4, t: 1.1, mat: 'redwall' });
      c.box(30.6, 0.9, 1.5, { z: 80, mat: 'stone', plain: true, group: 'qcgm' });
      // 东西朝房，各五间
      for (const s of [-1, 1]) {
        c.at({ x: s * 27, z: 34, ry: (s * -Math.PI) / 2 }, (q) => hall(q, pieces, { ...S, rows: 5, bays: [3.2, 3.3, 3.4, 3.3, 3.2], deep: [4.6, 1.4], colH: 3.4, roof: 'yingshan', porch: 's',
          plinth: 0.5, out: 0.7, doors: [2], stairs: [{ side: 's', at: 0, w: 3 }] }));
      }
      // 月牙河两岸的条石驳岸（推定：宫门里的月牙河照例是砌岸的；没有它，窄窄一道水贴在砖地上像一块污迹）
      {
        const pts = [];
        const ctl = [[-25, -25], [-15, -17], [0, -13.5], [15, -17], [25, -25]];
        for (let i = 0; i < ctl.length - 1; i++) for (let k = 0; k < 8; k++) pts.push([ctl[i][0] + ((ctl[i + 1][0] - ctl[i][0]) * k) / 8, ctl[i][1] + ((ctl[i + 1][1] - ctl[i][1]) * k) / 8]);
        pts.push(ctl[ctl.length - 1]);
        // 折线抹圆一点：每个点取前后两点的平均
        let sm = pts;
        for (let n = 0; n < 6; n++) sm = sm.map((p, i) => (i === 0 || i === sm.length - 1 ? p : [(sm[i - 1][0] + 2 * p[0] + sm[i + 1][0]) / 4, (sm[i - 1][1] + 2 * p[1] + sm[i + 1][1]) / 4]));
        for (let i = 0; i < sm.length - 1; i++) {
          const [x0, z0] = sm[i];
          const [x1, z1] = sm[i + 1];
          const len = Math.hypot(x1 - x0, z1 - z0);
          const nx = -(z1 - z0) / len;
          const nz = (x1 - x0) / len;
          const mid = [(x0 + x1) / 2, (z0 + z1) / 2];
          if (Math.abs(mid[0]) < 2.6) continue; // 桥下不砌
          for (const s of [-1, 1]) c.at({ x: mid[0] + nx * s * 2.45, z: mid[1] + nz * s * 2.45, ry: -Math.atan2(z1 - z0, x1 - x0) }, (q) => q.box(len + 0.3, 0.75, 0.7, { y: -0.45, mat: 'stone', plain: true, group: 'qcgm' }));
        }
      }
      // 月牙河上的汉白玉石桥
      flatBridge(c, 0, -13.5, { ry: Math.PI / 2, len: 8.5, w: 4.6, kind: 'stone', group: 'qcgm' });
      // 迎晖殿：五间，周围廊，前面一座月台
      c.at({ z: -76 }, (q) => {
        hall(q, pieces, { ...S, bays: [2.2, 3.9, 4.1, 4.5, 4.1, 3.9, 2.2], deep: [2.2, 4.4, 4.4, 2.2], colH: 4.9, roof: 'xieshan', ring: true, plinth: 1.2, out: 1.2, rows: 8,
          doors: [1, 2, 3], backDoors: [2], over: 1.35, dougong: true, lattice: 2, stairs: [{ side: 'n', at: 0, w: 4 }] });
        q.at({ z: 12.4 }, (m) => platform(m, pieces, { w: 17, d: 8.6, h: 1.0, stairs: [{ side: 's', at: 0, w: 5 }, { side: 'e', at: 0, w: 3 }, { side: 'w', at: 0, w: 3 }], group: 'qcgm' }));
      });
      // 中和堂：七间，前后廊
      c.at({ z: -108 }, (q) => hall(q, pieces, { ...S, bays: [3.5, 3.7, 3.9, 4.3, 3.9, 3.7, 3.5], deep: [1.6, 5.4, 1.6], colH: 4.4, roof: 'xieshan', porch: 'sn', plinth: 0.9, out: 1.0, rows: 7,
        doors: [2, 3, 4], backDoors: [3], over: 1.3, lattice: 1, stairs: [{ side: 's', at: 0, w: 4.4 }, { side: 'n', at: 0, w: 3.6 }] }));
      // 两殿之间东西两道长廊
      for (const s of [-1, 1]) corridor(c, pieces, s * 16.4, -68, s * 16.4, -108, { group: 'qcgm' });
      // 院墙：从二宫门两边往北，到寿山脚下合上（中和堂后留一道门）
      const wo = { group: 'qcgm', h: 3.6, mat: 'redwall' };
      yardWall(c, pieces, -40, -36, -33, -36, wo);
      yardWall(c, pieces, 29, -36, 40, -36, wo);
      yardWall(c, pieces, -40, -36, -40, -117, wo);
      yardWall(c, pieces, 40, -36, 40, -117, wo);
      yardWall(c, pieces, -40, -117, -3, -117, wo);
      yardWall(c, pieces, 3, -117, 40, -117, wo);
    });
    // 今天：迎晖殿的台基还在（"今为一小型花园"），露出地面的一圈矮石台；多高、多大是示意
    bs.at({ x: PG.x, z: PG.z, ry: PG.tilt }, (c) => {
      c.box(31, 0.5, 20, { y: -0.2, z: -76, mat: 'stone', plain: true, group: 'qcgate', fate: 'survive' });
      c.box(17, 0.4, 8.6, { y: -0.2, z: -63.6, mat: 'stone', plain: true, group: 'qcgate', fate: 'survive' });
    });

    // ---- 敷春堂大院 ----
    const stones = rockSet(pieces);
    const HOME = (u, v) => [['A', u, v, 's', 1], ['B', u - 12.5, v + 11, 'e', 0], ['B', u + 12.5, v + 11, 'w', 0]];
    const walls = [];
    for (let i = 0; i < RING.length - 1; i++) if (RING[i] && RING[i + 1]) walls.push([...RING[i], ...RING[i + 1]]);
    // 中路的院子和东路之间一道南北的墙；四处住所各一圈矮墙
    walls.push([32, -148, 32, -300]);
    for (const [u, v] of [[50, -178], [86, -178], [50, -250], [86, -250]]) walls.push([u - 17, v + 22, u - 3, v + 22], [u + 3, v + 22, u + 17, v + 22]);
    yard(pieces, {
      name: 'qcfc', seed: 8203, origin: [PG.x, PG.z], region: 'qcFc', tilt: PG.tilt, phase: [0.3, 0.66],
      wall: { h: 3.4, mat: 'redwall' },
      houses: [
        ['G', 0, -148, 's', 0], // 内宫门
        ['F', 0, -184, 's', 1], // 集禧堂（穿堂殿）
        ['B', -16.5, -184, 's', 0, { porch: 's' }], ['B', 16.5, -184, 's', 0], // 东西穿堂房
        // 敷春堂：前后各五间、当中三间穿堂连成的工字殿，前殿歇山
        [{ bays: [3.8, 4.0, 4.4, 4.0, 3.8], deep: [1.6, 5.2, 1.6], colH: 4.6, roof: 'xieshan', porch: 'sn', doors: [1, 2, 3], backDoors: [], over: 1.3 }, 0, -222, 's', 2, { plinth: 0.9, out: 1.1, rows: 7, stairs: [{ side: 's', at: 0, w: 4.4 }] }],
        [{ bays: [3.8, 4.0, 4.4, 4.0, 3.8], deep: [1.6, 5.2, 1.6], colH: 4.4, roof: 'xuanshan', porch: 'sn', doors: [], backDoors: [2] }, 0, -240, 's', 2, { plinth: 0.9, out: 1.1, rows: 7, stairs: [{ side: 'n', at: 0, w: 4 }] }],
        [{ bays: [4.0, 4.4, 4.0], deep: [4.2], colH: 4.0, roof: 'xuanshan', doors: [], backDoors: [] }, 0, -231, 'e', 0, { stairs: [], plinth: 0.9 }],
        ['F', 0, -288, 's', 1, { two: true }], // 问月楼
        ['D', -72, -178, 's', 1, { two: true, colH: 3.0 }], // 淙玉轩（重檐三间：做成上下两重檐）
        ['D', -62, -252, 's', 2, { plinth: 2.3 }], // 蔚藻堂（假山上）
        ...HOME(50, -178), ...HOME(86, -178), ...HOME(50, -250), ...HOME(86, -250),
      ],
      walls,
      lang: [[-13.5, -222, -28, -222], [13.5, -222, 28, -222], [-28, -196, -28, -272], [28, -196, 28, -272]],
      pavs: [[-70, -216, { sides: 4, r: 3.3, colH: 3.4, plinth: 0.6, stories: 2, upper: 0.4 }]], // 镜绿亭
      extra(c, bb) {
        // 蔚藻堂底下的假山
        const br = new Builder(pieces, { mat: 'taihu', group: 'qcfc', fate: 'rise', region: 'qcFc', seed: 8204 });
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const [x, z] = at(-62 + Math.cos(a) * (8.5 + (k % 3)), -252 + Math.sin(a) * (6 + (k % 2) * 1.2));
          rockPile(br, stones, x, z, 2.2 + (k % 3) * 0.5, pieces.groundY(x, z) + (k % 2) * 0.5);
        }
        // 问月楼北的码头：伸进湖里的一道石台
        c.box(7, 0.5, 9, { x: 0, y: -0.2, z: -314, mat: 'stone', plain: true, group: 'qcfc' });
        void bb;
      },
    });
  },
};
