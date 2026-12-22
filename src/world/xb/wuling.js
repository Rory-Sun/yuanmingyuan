import { Builder } from '../pieces.js';
import { flatBridge } from '../jz/compound.js';
import { taihuStone } from '../jz/jiuzhou.js';
import { X, grid } from './layout.js';
import { XB_THEN, XB_NOW } from './yards.js';
import { yard, ringWall, quad } from './kit.js';

/**
 * 武陵春色（《四十景图》第十四景，旧名"桃花坞"，康熙五十八年胤禛的诗里已经有了）：万方安和北面山坳里几组散开的小院，
 * 取《桃花源记》的意思。雍正四年弘历在这里的乐善堂读书，后来移居长春仙馆。
 * 【文】《日下旧闻考》卷八十一：「萬方安和後度橋，折而東，稍北，石洞之南為武陵春色。池北軒為壺中日月長……武陵春色之西為全璧堂，
 *   東南亭為小隠棲遲。堂後由山口入，東為清秀亭，西為清會亭，北為桃花塢。塢之西室為清水濯纓，又西稍北為桃源深處。塢東為綰春軒，軒東北為品詩堂」；
 *   乾隆九年诗序「循溪流而北，複谷環抱，山桃萬株」。各座房子都没有记间数。
 *   谭虎、张凤梧、张志国《山桃万株，落英缤纷》（据样式雷图）：从南到北三段 —— 石洞南面围着水池的一段、山间平地上的居住段、北头的"村"；
 *   全璧堂北面的天君泰然一院是乾隆三十四年（1769 年）添的；恒春堂和戏台是嘉庆十六年（1811 年）添的，1783 年还没有。
 *   全璧堂、天君泰然五间，桃花坞、桃源深处、品诗堂三间 —— 出自转述园志的文章，没有核对。
 * 【遗址】卫星影像（2026 年 12 月量）：西面一条河（x≈-1740），东面一条溪（x≈-1648）；两河之间北头露着一片折线形的台基
 *   （x -1720…-1686，z 486…553；开放地图在 -1703, 541 标着"恒春堂"），往南是树林和土山。桃花洞据说还比较完整，在本景区范围以东。
 * 【图】《四十景图》：一圈一圈的矮山，满山桃花和松树；疏疏几组灰瓦卷棚的小院，没有楼；当中两山之间溪上一座红栏木桥。
 * 【推定】全璧堂一院放在两河之间偏南（原点 -1702, 640），往北过山口是桃花坞一村（原点 -1700, 566），壶中日月长放在东南临水处 ——
 *   相互的方位照《日下旧闻考》，具体位置、开间、两座土山都是我定的。北头露着的台基按恒春堂处理：只在"今天"出现，盛时那里不立房子
 *   （那片台基是不是恒春堂，只有开放地图的标注，没有核实）。本景区东到 x = -1615，石洞、水池以东没有做。
 */
const Q = { x: -1702, z: 640 }; // 全璧堂
const T = { x: -1700, z: 566 }; // 桃花坞
const atQ = (u, v) => grid(Q.x, Q.z, u, v);
const atT = (u, v) => grid(T.x, T.z, u, v);
X.boxes.xbwl = { x0: -1728, x1: -1615, z0: 462, z1: 688 };
XB_THEN.push(quad(atQ, -21, -34, 21, 14), quad(atT, -24, -16, 26, 16), [-1680, 660, -1656, 680]);
XB_NOW.push([-1722, 484, -1684, 555]);
// 山口两旁的土山
X.hills.push({ x: -1719, z: 594, rx: 9, rz: 8, h: 4.2 }, { x: -1681, z: 595, rx: 10, rz: 8, h: 4.6 });

// 今天露着的折线形台基（世界坐标，偏 4.5°的格子里量的）
const HENGCHUN = [[-17, -34, 17, -10], [-12, -10, 17, 12], [-17, 12, 10, 33]];

export const wuling = {
  name: 'wuling',
  pave({ R, S }) {
    S.blur(3); // 《四十景图》上院子画成素土（见 ../ground.js 的 gYard），只有甬路是砖
    R.blur(1.2);
    S.poly(quad(atQ, -19, -32, 19, 12));
    R.poly(quad(atQ, -1.3, -20, 1.3, 14));
    S.poly(quad(atT, -9, -6, 9, 12));
    R.blur(0);
  },
  build(pieces) {
    // ---- 全璧堂、天君泰然一院 ----
    yard(pieces, {
      name: 'xbwl', seed: 7601, origin: [Q.x, Q.z], region: 'xbWl', phase: [0.25, 0.62],
      houses: [
        ['F', 0, 2, 's', 1], // 全璧堂：五间，前后廊
        ['A', 0, -22, 's', 0], // 天君泰然：五间
        [{ bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [4.6, 1.3], colH: 3.2, roof: 'yingshan', porch: 's', doors: [2] }, -14.5, -10, 'e', 0],
        [{ bays: [3.2, 3.4, 3.6, 3.4, 3.2], deep: [4.6, 1.3], colH: 3.2, roof: 'yingshan', porch: 's', doors: [2] }, 14.5, -10, 'w', 0],
      ],
      walls: ringWall(-19, -31, 19, 11, [['s', 0, 20], ['n', 0, 3]]),
    });
    // ---- 桃花坞一村 ----
    const b = yard(pieces, {
      name: 'xbwl', seed: 7602, origin: [T.x, T.z], region: 'xbWlN', phase: [0.25, 0.62],
      houses: [
        ['B', 0, 0, 's', 1], // 桃花坞：三间，前廊
        ['B', -12, 2, 'e', 0], // 清水濯缨（西室）
        ['D', -20, -8, 's', 1], // 桃源深处：三间，前后廊
        ['B', 13, 1, 's', 0], // 绾春轩
        ['B', 21, -10, 's', 0], // 品诗堂
        // 山口两旁：清会亭（西）、清秀亭（东）
        ['P', -9, 21, 's', 0], ['P', 10, 21, 's', 0],
      ],
      extra(c) {
        // 村口一道篱笆（画上是花格的矮篱）
        for (const s of [-1, 1]) for (let i = 0; i < 6; i++) c.box(2.4, 1.1, 0.08, { x: s * (3.2 + i * 2.5), z: 13, mat: 'wood', group: 'xbwll', plain: true, noShadow: true });
      },
    });
    // ---- 壶中日月长：池北一座三间的轩；东南高处的小亭（小隐栖迟）----
    yard(pieces, {
      name: 'xbwl', seed: 7603, origin: [-1668, 670], region: 'xbWl', phase: [0.25, 0.62],
      houses: [['D', 0, 0, 's', 2], ['P', 12, -10, 's', 0]],
    });
    // 溪上的红栏木桥
    flatBridge(b, -1648, 602, { ry: 0.1, len: 15, w: 2.6, kind: 'wood', group: 'xbwl', region: 'xbWlN' });

    // ---- 桃花洞：溪上一座叠石的水洞，船可以穿过去（高 3.5 米、宽 3 米、深 8 米，出自天津大学的激光扫描，转引）。
    // 今天还在（"survive"）。放在东边那条溪往南的尽头；洞南面通到池子的那一段水开放地图上没有，按最短的连法补上（layout.js 的 CANALS，走向推定）
    const stones = [0, 1, 2].map((k) => pieces.geo(`jz-taihu-${k}`, () => taihuStone(5 + k * 13)));
    const bc = new Builder(pieces, { mat: 'taihu', group: 'xbwl-base', fate: 'survive', region: 'xbWl', seed: 7605 });
    bc.at({ x: -1633.2, z: 647.4, ry: 0.356 }, (c) => {
      const rr = c.rng;
      const st = (x, y, z, sc) => c.add(stones[rr.int(0, 2)], { x, y, z, sx: sc * rr.range(0.9, 1.3), sy: sc * rr.range(0.8, 1.2), sz: sc * rr.range(0.9, 1.3), ry: rr.range(0, 6.28), mat: 'taihu' });
      c.box(3, 3.5, 7.4, { y: -0.4, mat: 'glass', plain: true, noShadow: true }); // 洞里（暗）
      for (const s of [-1, 1]) {
        for (let k = 0; k < 6; k++) for (let j = 0; j < 3; j++) st(s * (2.5 + rr.range(0, 0.9) + j * 0.25), -0.5 + j * 1.35, -4.2 + k * 1.7 + rr.range(-0.3, 0.3), rr.range(1.5, 2.1));
        for (let k = 0; k < 7; k++) st(s * (4.6 + rr.range(0, 2.2)), -0.6, -5 + k * 1.7, rr.range(1.2, 2.0)); // 两边的石脚
      }
      for (let k = 0; k < 6; k++) for (let i = -1; i <= 1; i++) st(i * 2.1 + rr.range(-0.4, 0.4), 3.2 + (i === 0 ? 0.7 : 0) + rr.range(0, 0.5), -4.2 + k * 1.7, rr.range(1.6, 2.3)); // 洞顶
      for (const z of [-4.1, 4.1]) {
        c.box(4.4, 0.4, 1.3, { y: 3.1, z, mat: 'stone', plain: true }); // 洞口的条石
        for (const x of [-1.5, 0, 1.5]) st(x, 3.35, z, 1.7); // 压在条石上的一排
      }
    });

    // ---- 今天：北头露着的一片台基（嘉庆年间的恒春堂？1783 年还没有 → 复原时沉下去）----
    pieces.phase('xbwl-now', 0.02, 0.2);
    const bn = new Builder(pieces, { mat: 'stone', group: 'xbwl-now', fate: 'rubble', region: 'xbWlN', seed: 7604 });
    bn.at({ x: -1703, z: 520, ry: X.tilt }, (c) => {
      for (const [u0, v0, u1, v1] of HENGCHUN) c.box(u1 - u0, 0.8, v1 - v0, { x: (u0 + u1) / 2, y: -0.48, z: (v0 + v1) / 2, mat: 'stone', plain: true });
    });
  },
};
