import * as THREE from 'three';
import { Builder } from './pieces.js';
import { interiorKit } from './interior.js';
import { L } from './layout.js';
import { extrudeOutline, lathe, merge, spiralBand, sweep, xf } from '../geo/kit.js';
import { corniceProfile, mirrorX, pierCap, ringMolding, shellFan, urn } from '../geo/classical.js';
import { bracketGeo, paintedBand, tiledRoof, withColor } from '../geo/roof.js';
import { archGlassGeo, archSurroundGeo, balustrade, clockGeo, column, muntinGeo, yawOf } from './parts.js';
import { carvedFrieze, carvedPilaster } from '../geo/carved.js';

/**
 * 远瀛观 —— 大水法北侧高台上的西洋钟楼式大殿（乾隆四十六至四十八年，1781–1783 添建）。
 *
 * 现状依据：遗址照片。砖墙木构荡然无存，只剩正门一带的几根汉白玉石柱与石墩立在土台上，
 *           其中正门两侧的圆柱满刻下垂式葡萄纹。
 * 复原依据：铜版画《远瀛观正面》—— 中部三间拱券大门，上覆重檐琉璃顶，檐间嵌钟；
 *           两翼各一间前凸（平面呈倒"凹"字形），翼楼顶上各立一座小钟楼。
 */
export function buildYuanyingguan(pieces) {
  const T = L.terrace;
  const ST = 0.5; // 台明
  const PL = 0.7; // 勒脚
  const FIELD = 5.5; // 墙身
  const ENT = 1.8; // 檐部（额枋 + 檐壁 + 檐口）
  const WALL = PL + FIELD + ENT;
  const CW = 8.5; // 中部半面阔
  const CD = 5.5; // 中部半进深
  const WX = 18.5; // 两翼外缘
  const WZ0 = -0.5;
  const WZ1 = 9.5; // 两翼前凸到的位置
  const WCX = (CW + WX) / 2; // 翼楼中心 x
  const WCZ = (WZ0 + WZ1) / 2;

  pieces.zone('yyg', {
    cx: L.yyg.x, cz: L.yyg.z + 5, rx: 23, rz: 13,
    piles: [[-7, -17, 4.5, 1.1], [8, -18.5, 4.5, 1.3], [0.5, -15, 4, 0.9], [15, -14, 4, 0.8], [-15, -20, 4, 0.8]],
  });
  pieces.phase('yyg-base', 0.2, 0.38);
  pieces.phase('yyg-wall', 0.3, 0.6);
  pieces.phase('yyg-order', 0.32, 0.6);
  pieces.phase('yyg-roof', 0.56, 0.78);
  pieces.phase('yyg-top', 0.72, 0.88);
  pieces.phase('yyg-rubble', 0.01, 0.15);

  const G = (key, f) => pieces.geo(key, f);
  const root = new Builder(pieces, { mat: 'marble', group: 'yyg-order', zone: 'yyg', seed: 902, lostAs: 'pop' });

  root.at({ x: L.yyg.x, y: T.top, z: L.yyg.z }, (b) => {
    // ---------- 台明与踏跺 ----------
    const slab = (x0, x1, z0, z1, nx, nz) => {
      const sw = (x1 - x0) / nx;
      const sd = (z1 - z0) / nz;
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < nz; j++) {
          b.box(sw - 0.014, ST, sd - 0.014, { x: x0 + (i + 0.5) * sw, z: z0 + (j + 0.5) * sd, mat: 'stone', group: 'yyg-base', fate: [0.05, 0] });
        }
      }
    };
    slab(-CW - 0.5, CW + 0.5, -CD - 0.5, CD + 0.5, 6, 4);
    for (const s of [-1, 1]) slab(s > 0 ? CW + 0.5 : -WX - 0.5, s > 0 ? WX + 0.5 : -CW - 0.5, WZ0 - 0.5, WZ1 + 0.5, 4, 4);
    const doorsX = [0, -5.6, 5.6];
    for (const dx of doorsX) {
      for (let k = 0; k < 3; k++) {
        b.box(4.2 + k * 0.4, 0.168, 0.4, { x: dx, y: ST - (k + 1) * 0.166, z: CD + 0.5 + (k + 0.5) * 0.36, mat: 'stone', group: 'yyg-base', fate: [0.3, 0.2] });
      }
    }

    // ---------- 外墙轮廓（每段墙的局部 +z 朝外） ----------
    const OUT = [
      [-CW, CD], [CW, CD], [CW, WZ1], [WX, WZ1], [WX, WZ0], [CW, WZ0],
      [CW, -CD], [-CW, -CD], [-CW, WZ0], [-WX, WZ0], [-WX, WZ1], [-CW, WZ1],
    ];
    const along = (i, fn) => {
      const a = OUT[i];
      const c = OUT[(i + 1) % OUT.length];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      b.at({ x: a[0], y: ST, z: a[1], ry: yawOf(c[0] - a[0], c[1] - a[1]) }, (bb) => fn(bb, len));
    };

    // 墙身：砖墙抹灰
    for (let i = 0; i < OUT.length; i++) {
      along(i, (bb, len) => bb.box(len, WALL - 0.02, 0.5, { x: len / 2, z: -0.25, mat: 'plaster', group: 'yyg-wall', fate: 'rise' }));
    }
    // 勒脚与檐部：沿整圈外墙放样
    const gPlinth = G('yyg-plinth', () => sweep([[0, 0], [0.14, 0], [0.14, 0.5], [0.1, 0.58], [0.04, 0.64], [0, 0.7]], OUT, { closed: true }));
    b.add(gPlinth, { y: ST, mat: 'stone', group: 'yyg-wall', fate: 'rise' });
    const ENT_PROFILE = [
      [0, 0], [0.06, 0], [0.06, 0.18], [0.1, 0.18], [0.1, 0.4], [0.14, 0.45], [0.14, 0.5], [0.04, 0.52], [0.04, 1.05],
      [0.1, 1.1], [0.16, 1.2], [0.16, 1.28], [0.3, 1.4], [0.42, 1.48], [0.42, 1.6], [0.5, 1.68], [0.5, 1.8], [0, 1.8],
    ];
    const gEnt = G('yyg-entab', () => sweep(ENT_PROFILE, OUT, { closed: true }));
    b.add(gEnt, { y: ST + PL + FIELD, mat: 'marble', group: 'yyg-wall', fate: 'rise', order: 0.95 });

    // ---------- 壁柱与石墩 ----------
    const PH = PL + FIELD;
    // 柱面上各刻一长串垂饰
    const gPil = G('yyg-pilaster', () => carvedPilaster(0.8, 0.22, PH));
    const gPier = G('yyg-pier', () => carvedPilaster(0.9, 0.62, PH)); // 正面的厚石墩：墙倒之后它们独自立着
    const orderR = { mat: 'marbleRelief', group: 'yyg-order' };
    const gPierCap = G('yyg-pier-entab', () => {
      const body = new THREE.BoxGeometry(1.3, ENT, 1.3);
      body.translate(0, ENT / 2, 0);
      return merge([body, ringMolding(ENT_PROFILE, 1.3, 1.3)]);
    });
    const order = { mat: 'marble', group: 'yyg-order' };
    // 中部正面
    along(0, (bb, len) => {
      for (const x of [0.45, len - 0.45]) bb.add(gPier, { ...orderR, x, z: -0.3, fate: x < 1 ? 'survive' : 'debris', lean: 0.02 });
      for (const x of [len / 2 - 2.85, len / 2 + 2.85]) bb.add(gPier, { ...orderR, x, z: -0.3, fate: [0, 0.6] });
    });
    // 两翼正面
    for (const i of [2, 10]) {
      along(i, (bb, len) => {
        for (const x of [0.45, 2.4, len - 2.4, len - 0.45]) bb.add(gPil, { ...orderR, x, fate: [0, 0.25] });
      });
    }
    // 两翼外侧、内侧与背面
    for (const i of [3, 9]) along(i, (bb, len) => [0.45, len / 2, len - 0.45].forEach((x) => bb.add(gPil, { ...orderR, x, fate: [0, 0.15] })));
    for (const i of [1, 11]) along(i, (bb, len) => bb.add(gPil, { ...orderR, x: i === 1 ? len - 0.45 : 0.45, fate: [0, 0.15] }));
    for (const i of [4, 5, 6, 7, 8]) along(i, (bb, len) => [0.45, len - 0.45].forEach((x) => bb.add(gPil, { ...orderR, x, fate: [0, 0.1] })));

    // ---------- 正门两侧的葡萄纹巨柱（遗址上最著名的那两根） ----------
    const colZ = CD + 1.3;
    const colH = PH;
    // 残柱下的基础石：今天它们立在这些石头上，复原后被台明盖住
    for (const fx of [-2.85, 2.85, -1.95, 1.95, -CW + 0.45]) {
      b.box(1.9, 1.3, 1.9, { x: fx, y: -1.3, z: fx === -CW + 0.45 ? CD + 0.1 : Math.abs(fx) > 2 ? colZ : CD + 0.2, mat: 'stone', group: 'yyg-base', fate: 'survive' });
    }
    column(b, { x: -2.85, y: ST, z: colZ, r: 0.44, pedestal: 0.9, shaft: colH - 0.9 - 0.4 - 0.8, capH: 0.8, grape: true, ...order, fate: 'survive', fates: { lean: 0.012 } });
    column(b, { x: 2.85, y: ST, z: colZ, r: 0.44, pedestal: 0.9, shaft: colH - 0.9 - 0.4 - 0.8, capH: 0.8, grape: true, ...order, fate: 'survive', fates: { cap: 'debris', lean: 0.02 } });
    b.add(gPierCap, { ...order, x: -2.85, y: ST + colH, z: colZ, fate: 'survive', lean: 0.03 }); // 西柱头上还顶着一块檐部石
    b.add(gPierCap, { ...order, x: 2.85, y: ST + colH, z: colZ, fate: 'debris' });
    // 柱顶檐部与墙之间的过梁石
    for (const s of [-1, 1]) b.box(1.1, ENT * 0.5, 0.9, { ...order, x: s * 2.85, y: ST + colH, z: CD + 0.42, fate: [0, 0.6] });

    // ---------- 拱券门窗 ----------
    const door = (w, h, isDoor) => ({
      sur: G(`yyg-sur-${w}-${h}`, () => archSurroundGeo(w, h, 0.42, 0.4)),
      glass: G(`yyg-glass-${w}-${h}`, () => archGlassGeo(w, h)),
      mun: G(`yyg-mun-${w}-${h}-${isDoor}`, () => muntinGeo(w, h, 0.46, isDoor)),
    });
    const opening = (bb, d, x, y, surFate = [0, 0.3]) => {
      bb.add(d.glass, { x, y, z: 0.06, mat: 'glass', group: 'yyg-wall', fate: 'rise' });
      bb.add(d.mun, { x, y, z: 0.12, mat: 'marble', group: 'yyg-wall', fate: 'rise' });
      bb.add(d.sur, { x, y, z: 0, mat: 'marble', group: 'yyg-order', fate: surFate });
    };
    const dMain = door(2.7, 5.3, true);
    const dSide = door(2.5, 5.0, true);
    const dWin = door(2.3, 4.5, false);
    along(0, (bb, len) => {
      opening(bb, dMain, len / 2, 0, 'pop');
      opening(bb, dSide, len / 2 - 5.6, 0);
      opening(bb, dSide, len / 2 + 5.6, 0);
      // 正门的两根门框石墩：今天仍立着
      for (const s of [-1, 1]) {
        bb.box(0.62, 5.0, 0.8, { x: len / 2 + s * 1.95, y: 0, z: 0.2, mat: 'marble', group: 'yyg-order', fate: 'survive', lean: 0.015 });
        bb.add(G('yyg-jamb-cap', () => pierCap(0.62, 0.8, 0.55, 0.16)), { x: len / 2 + s * 1.95, y: 5.0, z: 0.2, mat: 'marble', group: 'yyg-order', fate: s < 0 ? 'survive' : 'debris' });
      }
    });
    for (const i of [2, 10]) along(i, (bb, len) => opening(bb, dWin, len / 2, PL + 0.25));
    for (const i of [3, 9]) along(i, (bb, len) => [len * 0.27, len * 0.73].forEach((x) => opening(bb, dWin, x, PL + 0.25)));
    along(6, (bb, len) => [len * 0.2, len * 0.5, len * 0.8].forEach((x) => opening(bb, dWin, x, PL + 0.25, [0, 0.2])));

    // 正门门头的冠饰
    const gDoorCrest = G('yyg-door-crest', () => {
      const scroll = extrudeOutline(spiralBand(0, 0, 0.42, 0.04, 1.5, 0.12, Math.PI, -1, 28), 0.36);
      return merge([xf(shellFan(0.85, 0.34, 7), { y: 0.1 }), xf(scroll, { x: 1.1, y: 0.5 }), xf(mirrorX(scroll), { x: -1.1, y: 0.5 }), xf(urn(0.7, 0.24), { y: 0.95 })]);
    });
    b.add(gDoorCrest, { x: 0, y: ST + 5.3 + 0.75, z: CD + 0.3, ...order, group: 'yyg-top', fate: 'pop' });

    // ---------- 细部：檐下托石、壁柱垂饰、窗头冠饰（巴洛克立面靠这些小构件的光影才"站得住"） ----------
    const detail = { mat: 'marble', group: 'yyg-top', fate: 'pop' };
    for (let i = 0; i < OUT.length; i++) {
      along(i, (bb, len) => {
        const n = Math.max(2, Math.round(len / 0.62));
        for (let k = 0; k < n; k++) bb.box(0.24, 0.2, 0.3, { ...detail, x: ((k + 0.5) / n) * len, y: PH + 1.2, z: 0.31 });
      });
    }
    for (let i = 0; i < OUT.length; i++) {
      along(i, (bb, len) =>
        bb.add(G(`yyg-frieze-${len.toFixed(2)}`, () => carvedFrieze(len - 0.12, 0.5)), { x: 0.06, y: PH + 0.53, z: 0.045, mat: 'marbleRelief', group: 'yyg-wall', fate: 'rise', order: 0.96 }),
      );
    }
    const crestAt = (bb, x, y) => bb.add(gDoorCrest, { ...detail, x, y, z: 0.3, s: 0.7 });
    along(0, (bb, len) => [len / 2 - 5.6, len / 2 + 5.6].forEach((x) => crestAt(bb, x, 5.0 + 0.6)));
    for (const i of [2, 10]) along(i, (bb, len) => crestAt(bb, len / 2, PL + 0.25 + 4.5 + 0.55));
    for (const i of [3, 9]) along(i, (bb, len) => [len * 0.27, len * 0.73].forEach((x) => crestAt(bb, x, PL + 0.25 + 4.5 + 0.55)));

    // ---------- 室内（构件见 interior.js） ----------
    // 【文献】晁俊秀（Bourgeois）1786 年致 Delatour 的信（Delatour《Essais sur l'architecture des Chinois》1803，165 页）：
    //   皇帝新建了一座厅，陈放 1767 年法国宫廷送来的挂毯；厅长 70 法尺（约 22.7 米），"处处是华丽的窗间镜"，
    //   厅里摆满了机械珍玩，"中间只剩一条小路"；每座西洋楼里都有宝座 —— 几级台阶的大平台，铺黄色绣花的坐褥。
    //   挂毯是路易十五送的，共六幅，布歇设计、博韦厂织的第二套《中国组画》（MIT Visualizing Cultures；HKU 2017）。
    //   Delatour 解说铜版画：此楼只有一层。
    // 照这些做的：六幅挂毯、窗间墙上的镜子、满厅的珍玩小几只留中间一条路、带台阶的宝座和黄坐褥、整座楼一层通高。
    // 没有记载、我定的：六幅各挂在哪面墙、宝座朝南摆在正厅后墙、珍玩是哪几样、地面和天花的做法。
    // 一说（未采用）：这里是容妃的寝宫，有西洋镀金铜床 —— 容妃 1788 年去世，此楼 1783 年才成，存疑。
    {
      const I = interiorKit(pieces, 'yyg-wall', 'yygIn');
      const HH = WALL - 0.3;
      const win = { w: 2.3, h: 4.5, sill: PL + 0.25 };
      const GREEN = I.C(0.84, 1.0, 0.9);
      I.room(b, {
        x0: -CW, x1: CW, z0: -CD + 0.5, z1: CD - 0.5, y: ST, h: HH, wall: GREEN, open: 'ew',
        lights: [{ side: 's', at: 0, w: 2.7, h: 5.3 }, { side: 's', at: -5.6, w: 2.5, h: 5.0 }, { side: 's', at: 5.6, w: 2.5, h: 5.0 }, ...[-5.1, 5.1].map((at) => ({ side: 'n', at, ...win }))],
      });
      I.throne(b, { x: 0, y: ST, z: -CD + 2.4 });
      I.carpet(b, { x: 0, y: ST, z: 2.0, w: 2.4, d: 5.0 });
      for (const s of [-1, 1]) {
        I.chandelier(b, { x: s * 4.6, y: ST + HH, z: 0, s: 1.6, drop: 1.7 });
        // 正厅后墙：宝座两旁各一幅挂毯；南墙门与门之间是窗间镜
        I.tapestry(b, { x: s * 2.62, y: ST + 1.4, z: -CD + 0.56, w: 1.8, h: 3.9 });
        I.mirror(b, { x: s * 7.5, y: ST + 1.15, z: -CD + 0.56, w: 1.1, h: 3.4 });
        I.mirror(b, { x: s * 2.8, y: ST + 1.15, z: CD - 0.56, ry: Math.PI, w: 1.2, h: 3.6 });
        I.mirror(b, { x: s * 7.7, y: ST + 1.15, z: CD - 0.56, ry: Math.PI, w: 0.9, h: 3.4 });
        // 两翼各一间：东西两头的外墙上开窗，北墙上挂毯
        const x0 = s > 0 ? CW : -WX + 0.5;
        const x1 = s > 0 ? WX - 0.5 : -CW;
        I.room(b, {
          x0, x1, z0: WZ0 + 0.5, z1: WZ1 - 0.5, y: ST, h: HH, wall: GREEN, open: s > 0 ? 'w' : 'e',
          lights: [{ side: 's', at: s * WCX, ...win }, { side: s > 0 ? 'e' : 'w', at: 6.8, ...win }, { side: s > 0 ? 'e' : 'w', at: 2.2, ...win }],
        });
        // 正厅和翼楼错开的两小段：正厅后半的侧墙、翼楼前半的内侧墙
        I.panel(b, { x: s * (CW - 0.5), y: ST, z: s > 0 ? -CD + 0.5 : WZ0 + 0.5, ry: (-s * Math.PI) / 2, len: CD + WZ0, h: HH, wall: GREEN });
        I.panel(b, { x: s * (CW + 0.5), y: ST, z: s > 0 ? WZ1 - 0.5 : CD + 0.5, ry: (s * Math.PI) / 2, len: WZ1 - CD - 1, h: HH, wall: GREEN });
        I.tapestry(b, { x: s * 11.3, y: ST + 1.4, z: WZ0 + 0.56, w: 2.7, h: 3.9 });
        I.tapestry(b, { x: s * 15.6, y: ST + 1.4, z: WZ0 + 0.56, w: 2.7, h: 3.9 });
        I.mirror(b, { x: s * 13.45, y: ST + 1.15, z: WZ0 + 0.56, w: 0.8, h: 3.4 });
        I.mirror(b, { x: s * (WX - 0.56), y: ST + 1.15, z: 4.5, ry: (-s * Math.PI) / 2, w: 1.1, h: 3.4 });
        for (const dx of [-3.6, 3.6]) I.mirror(b, { x: s * WCX + dx, y: ST + 1.15, z: WZ1 - 0.56, ry: Math.PI, w: 1.2, h: 3.4 });
        I.mirror(b, { x: s * (CW + 0.56), y: ST + 1.15, z: 7.5, ry: (s * Math.PI) / 2, w: 1.4, h: 3.2 });
        I.chandelier(b, { x: s * WCX, y: ST + HH, z: WCZ, s: 1.3, drop: 1.9 });
        // 珍玩：翼楼里排三行，当中一行让出一条东西向的小路；正厅两侧各两行，让出正中到宝座的路
        let k = s > 0 ? 0 : 2;
        // 靠墙两排摆满，里头两排疏一些、错开，当中留一条走道（信里说"中间只剩一条小路"）
        for (const z of [1.4, 3.3, 5.9, 7.8]) { const inner = z > 2 && z < 7; for (let i = 0; i < (inner ? 3 : 5); i++) I.curio(b, { x: s * (CW + 1.5 + (inner ? 1.0 + i * 2.7 : [0, 1.1, 3.1, 4.2, 6.4][i])), y: ST, z, ry: z < 4.6 ? 0 : Math.PI, kind: k++ }); }
        for (const x of [3.2, 5.6]) for (const z of [-0.6, 1.3, 3.2]) I.curio(b, { x: s * x, y: ST, z, ry: (-s * Math.PI) / 2, kind: k++ });
        I.clock(b, { x: s * (CW - 0.9), y: ST, z: -CD + 1.0 });
        I.vase(b, { x: s * 5.2, y: ST, z: -CD + 1.0 });
      }
    }
    // ---------- 两翼：女儿墙栏杆 + 小钟楼 ----------
    const roofY = ST + WALL;
    const gClock = { face: G('clock-face', () => clockGeo(1.0).face), gilt: G('clock-gilt', () => clockGeo(1.0).gilt) };
    const wingRoof = tiledRoof({ w: 5.6, d: 5.6, rise: 2.3, tile: 0.3, rows: 7, seed: 3 });
    const gWT = G('yyg-wing-tiles', () => wingRoof.tiles);
    const gWH = G('yyg-wing-hips', () => wingRoof.hips);
    const gWF = G('yyg-wing-finial', () => wingRoof.ridge);
    const gWS = G('yyg-wing-soffit', () => wingRoof.soffit);
    const gTowerCornice = G('yyg-tower-cornice', () => ringMolding(corniceProfile(0.55, 0.3), 3.8, 3.8));
    for (const s of [-1, 1]) {
      const x0 = s > 0 ? CW : -WX;
      const x1 = s > 0 ? WX : -CW;
      balustrade(b, [[x0 + 0.3, WZ1 - 0.3], [x1 - 0.3, WZ1 - 0.3], [x1 - 0.3, WZ0 + 0.3], [x0 + 0.3, WZ0 + 0.3]], { y: roofY, closed: true, bay: 2.3, group: 'yyg-roof', fate: [0, 0.02] });
      b.at({ x: s * WCX, y: roofY, z: WCZ, group: 'yyg-roof' }, (bb) => {
        bb.box(3.8, 3.0, 3.8, { mat: 'plaster', fate: 'rise' });
        for (const cx of [-1, 1]) for (const cz of [-1, 1]) bb.box(0.46, 3.0, 0.46, { x: cx * 1.75, z: cz * 1.75, mat: 'marble', fate: 'pop' });
        bb.add(gTowerCornice, { y: 3.0, mat: 'marble', fate: 'rise' });
        bb.box(4.3, 0.12, 4.3, { y: 3.5, mat: 'marble', fate: 'rise' });
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          bb.add(gClock.face, { x: Math.sin(a) * 1.92, y: 1.6, z: Math.cos(a) * 1.92, ry: a, mat: 'marble', fate: 'pop', group: 'yyg-top' });
          bb.add(gClock.gilt, { x: Math.sin(a) * 1.97, y: 1.6, z: Math.cos(a) * 1.97, ry: a, mat: 'gold', fate: 'pop', group: 'yyg-top' });
        }
        bb.add(gWS, { y: 3.74, mat: 'soffit', fate: 'rise' });
        bb.add(gWT, { y: 3.74, mat: 'tileBlue', fate: 'rise' });
        bb.add(gWH, { y: 3.74, mat: 'glazeYellow', fate: 'rise' });
        bb.add(gWF, { y: 3.74, mat: 'gold', fate: 'pop', group: 'yyg-top' });
      });
    }

    // ---------- 中部重檐琉璃顶 ----------
    const lower = tiledRoof({ w: 15.6, d: 13.4, topW: 11.2, topD: 9.0, rise: 1.7, tile: 0.34, rows: 6, seed: 5 });
    const upper = tiledRoof({ w: 13.4, d: 11.2, topW: 5.0, topD: 0, rise: 3.1, tile: 0.34, rows: 10, seed: 7 });
    b.at({ y: roofY + 0.56, group: 'yyg-roof' }, (bb) => {
      // 下檐之外、靠两翼的平顶部分做一圈压顶
      bb.box(CW * 2, 0.2, CD * 2, { y: -0.54, mat: 'stone', fate: 'rise' });
      // 石檐口与琉璃瓦之间：朱红额枋，上托一圈青绿斗栱 —— 西洋石墙戴上中式屋顶的交接处
      const bx = 6.8;
      const bz = 5.7;
      bb.box(bx * 2, 0.5, bz * 2, { y: -0.5, mat: 'wood', fate: 'rise' });
      // 额枋上画旋子彩画；枋上一圈斗栱，一攒青一攒绿
      const gBracket = G('dougong', bracketGeo);
      const QING = new THREE.Color(0.07, 0.15, 0.42);
      const LV = new THREE.Color(0.06, 0.3, 0.2);
      const ringOfBrackets = (hx, hz, y, nx, nz) => {
        for (let k = 0; k < nx; k++) {
          const x = -hx + ((k + 0.5) * 2 * hx) / nx;
          for (const sz of [-1, 1]) bb.add(gBracket, { x, y, z: sz * hz, ry: sz > 0 ? 0 : Math.PI, sy: 0.55, mat: 'dougong', tint: k % 2 ? QING : LV, fate: 'pop' });
        }
        for (let k = 0; k < nz; k++) {
          const z = -hz + ((k + 0.5) * 2 * hz) / nz;
          for (const sx of [-1, 1]) bb.add(gBracket, { x: sx * hx, y, z, ry: (sx * Math.PI) / 2, sy: 0.55, mat: 'dougong', tint: k % 2 ? LV : QING, fate: 'pop' });
        }
      };
      bb.add(G('yyg-band-low', () => paintedBand(bx * 2 + 0.04, bz * 2 + 0.04, 0.4)), { y: -0.5, mat: 'caihua', fate: 'rise', order: 0.5 });
      ringOfBrackets(bx, bz, -0.1, 25, 21);
      bb.add(G('yyg-low-soffit', () => lower.soffit), { y: 0.3, mat: 'soffit', fate: 'rise' });
      bb.add(G('yyg-low-tiles', () => lower.tiles), { y: 0.3, mat: 'tileYellow', fate: 'rise' });
      bb.add(G('yyg-low-hips', () => lower.hips), { y: 0.3, mat: 'glazeGreen', fate: 'rise' });
      // 上层檐下的一圈矮墙（朱红）与檐柱
      bb.box(10.8, 2.25, 8.6, { y: 1.5, mat: 'wood', fate: 'rise' });
      for (let i = 0; i < 6; i++) {
        for (const sz of [-1, 1]) bb.box(0.3, 2.25, 0.3, { x: -5.4 + (i / 5) * 10.8, y: 1.5, z: sz * 4.32, mat: 'marble', fate: 'pop' });
      }
      // 上檐之下同样一圈彩画额枋和斗栱
      bb.add(G('yyg-band-up', () => paintedBand(10.84, 8.64, 0.42)), { y: 2.88, mat: 'caihua', fate: 'rise', order: 0.6 });
      ringOfBrackets(5.4, 4.3, 3.3, 17, 13);
      bb.add(G('yyg-up-soffit', () => upper.soffit), { y: 3.72, mat: 'soffit', fate: 'rise' });
      bb.add(G('yyg-up-tiles', () => upper.tiles), { y: 3.72, mat: 'tileBlue', fate: 'rise', order: 0.8 });
      bb.add(G('yyg-up-hips', () => upper.hips), { y: 3.72, mat: 'glazeYellow', fate: 'rise', order: 0.9 });
      bb.add(G('yyg-up-ridge', () => upper.ridge), { y: 3.72, mat: 'glazeYellow', fate: 'rise', order: 1 });
    });

    // 檐间的大钟：巴洛克式山花，破檐而出
    const gGable = G('yyg-gable', () => {
      const pts = [[-2.3, 0], [2.3, 0], [2.3, 0.5], [1.9, 0.9], [1.75, 1.9]];
      for (let i = 0; i <= 10; i++) {
        const a = -0.25 + (i / 10) * (Math.PI + 0.5);
        pts.push([Math.cos(a) * 1.75, 2.3 + Math.sin(a) * 1.75]);
      }
      pts.push([-1.75, 1.9], [-1.9, 0.9], [-2.3, 0.5]);
      const body = extrudeOutline(pts, 0.6, { bevel: 0.05 });
      const scroll = extrudeOutline(spiralBand(0, 0, 0.5, 0.05, 1.5, 0.14, 0, 1, 28), 0.7);
      return merge([body, xf(scroll, { x: 2.35, y: 0.75 }), xf(mirrorX(scroll), { x: -2.35, y: 0.75 }), xf(urn(0.8, 0.26), { y: 4.0 })]);
    });
    b.add(gGable, { y: roofY - 0.1, z: CD - 0.5, ...order, group: 'yyg-top', fate: 'rise' });
    const gBig = { face: G('clock-face-l', () => clockGeo(1.25).face), gilt: G('clock-gilt-l', () => clockGeo(1.25).gilt) };
    b.add(gBig.face, { y: roofY + 2.2, z: CD - 0.18, mat: 'marble', group: 'yyg-top', fate: 'pop' });
    b.add(gBig.gilt, { y: roofY + 2.2, z: CD - 0.12, mat: 'gold', group: 'yyg-top', fate: 'pop' });

    // 正脊中央的金色宝冠
    const gCrown = G('yyg-crown', () => {
      const body = lathe([[0, 0], [0.7, 0], [0.75, 0.18], [0.5, 0.3], [0.42, 0.55], [0.7, 0.9], [0.95, 1.35], [0.9, 1.75], [0.6, 2.05], [0.3, 2.2], [0.22, 2.45], [0.3, 2.6], [0.12, 2.85], [0, 2.95]], 14);
      const parts = [body];
      for (let k = 0; k < 6; k++) {
        const rib = extrudeOutline(spiralBand(0, 0, 0.34, 0.04, 1.2, 0.1, Math.PI / 2, 1, 20), 0.12);
        parts.push(xf(rib, { x: 0.95, y: 1.35, ry: (k / 6) * Math.PI * 2 }));
      }
      return withColor(merge(parts));
    });
    b.add(gCrown, { y: roofY + 0.56 + 3.72 + 3.1 + 0.25, mat: 'gold', group: 'yyg-top', fate: 'pop', order: 1 });
  });

  // 土台上散落的碎石
  pieces.rubble(55, 'yyg', { seed: 9021, group: 'yyg-rubble', max: 1.2 });
}
