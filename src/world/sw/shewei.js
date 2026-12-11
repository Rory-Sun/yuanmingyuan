import * as THREE from 'three';
import { hall } from '../jz/hall.js';
import { twoStorey } from '../jz/compound.js';
import { rammedMound } from '../haiyantang.js';
import { W, grid, SW_THEN, SW_NOW } from './layout.js';
import { yard, quad } from '../xb/kit.js';

/**
 * 舍卫城：园子里一座带城墙、城门、城楼的小城，里面是佛殿，藏历年进献的佛像（"藏佛像数十万尊"只见于转述）。
 * 【文】《日下旧闻考》卷八十二：「（買賣街）街北度雙橋為舍衛城，前樹坊楔三，城南面為多寶閣，内為山門，正殿為壽國壽民，
 *   後為仁慈殿，又後為普福宫，城北為最勝閣」；按语：三座牌坊北曰"花界""香城"、东曰"𨔷涌""金池"、西曰"曇霏""珠林"，
 *   多宝阁祀关帝，最胜阁也有一座牌坊。
 * 【遗址】北、东、西三面三合土夯的墙心今天还立着（Esri 冬季影像上量的，±2 米）：北墙东西长约 88 米；
 *   东、西两道墙的中线相距约 84 米，各断成两三截，南头到 z ≈ 350；南墙和城门已经没有了。城圈比正南北偏约 7°。
 *   照北墙和东西墙的位置，南墙若和开放地图上"舍卫城"的标点（z ≈ 375）对齐，城圈南北约 150 米、东西约 88 米
 *   —— 公园说明牌写的是南北 150 米、东西 110 米（转引，没有见到实测报告），东西向和我量的对不上，这里照影像。
 *   2019 年发掘南城门（北京市文物研究所，500 平方米；《北京日报》2020-01-08、张敏航《圆明园舍卫城初探》）：城台宽 15.4 米、进深 12.6 米，
 *   残高 1–1.25 米，三合土芯、外包砖墙、0.7 米宽的包边石条；门道当中一条石盖的暗沟；城里一侧有马道；城外门两边各一座值房。
 *   同一批报道：城的北、东、西三面有护城河；城砖是 1921–1922 年被驻军拆走的；北墙 1960 年代被加高成打靶的靶挡，高近十米；
 *   1882 年前后的照片上南门和石匾还在（多宝阁已经没有），1900 年的照片上门也没有了。
 * 【图】《四十景图·坐石临流》（乾隆九年）远处画着它的南门：灰砖城墙带垛口，当中一个门洞，城台上一座红柱灰瓦的单层城楼。
 * 【推定】城墙的高和厚、垛口（各家都没有数字；残墙厚四米多）；城里各殿的开间、位置、配殿和两厢的排房（文字只给了中轴上的名字和先后）；
 *   瓦一律用灰瓦（2019 年出过一块嘉庆款的琉璃瓦，哪座殿的不清楚）；最胜阁做成立在北面城台上的两层小阁；北面城台的大小照南门；
 *   护城河北、西两面的位置（贴着城墙外几米）是我定的，今天已经填平；东门或马面（发掘探沟里有疑似的基础）没有做。
 *   今天南门城台的残基是不是露着我没有核实（2019 年发掘，其后做过保护展示方案），模型里做成露着的。
 */
const O = { x: -1188, z: 305 };
const at = (u, v) => grid(O.x, O.z, u, v);
// 城墙中线的半宽、半长；墙厚、墙高
const HW = 42;
const HL = 73.5;
const T = 4.6;
const H = 6;
const GATE = 4.2; // 城门洞宽
W.boxes.swsc = { x0: -1252, x1: -1133, z0: 220, z1: 392 };
SW_THEN.push(quad(at, -HW - 16, -HL - 20, HW + 6, HL + 12));
// 今天：城圈里是空地，残墙两侧各让开几米（影像上残墙是露着的）
SW_NOW.push(quad(at, -HW - 7, -HL - 7, HW + 7, HL + 4));

// 今天残存的夯土墙心（格子坐标 [u0, v0, u1, v1, 残高]）
// 三合土墙心的夯层薄（一二十厘米一层），壁面比海晏堂那座大台子直
const RM = { R: 1.0, lift: 0.16, tone: 0.2, shade: 0.9, batter: 0.4 };
const RAMMED = [
  [-HW - 2, -HL - 2.1, HW + 2, -HL + 2.1, 3.6], // 北墙
  [-HW - 2.1, -57, -HW + 2.1, -45, 3.0], [-HW - 2.1, -36, -HW + 2.1, 43, 3.4], // 西墙两截
  [HW - 2.1, -68, HW + 2.1, -54, 2.8], [HW - 2.1, -48, HW + 2.1, -26, 3.2], [HW - 2.1, -8, HW + 2.1, 12, 3.6], // 东墙三截（最南一截的南头 2021 年塌了，见下）
];

/** 这一带几组（舍卫城、买卖街、同乐园、坐石临流）共用的格子：原点在城圈当中，u 东、v 南 */
export const SC = { O, HW, HL, T, H, at };

const MAIN = { bays: [3.4, 3.8, 4.2, 3.8, 3.4], deep: [1.6, 5.8, 1.6], colH: 4.2, roof: 'xieshan', porch: 'sn', doors: [1, 2, 3], backDoors: [2], over: 1.3, plinth: 1.0, dougong: true };
// 城里各殿（由南往北）：[类型或参数, u, v, 朝向, 棂心, 另给]
const HOUSES = [
  ['G', 0, 54, 's', 0], // 山门
  [MAIN, 0, 28, 's', 2], // 寿国寿民殿
  ['B', -21, 43, 'e', 0], ['B', 21, 43, 'w', 0],
  ['F', 0, -8, 's', 2], // 仁慈殿
  ['B', -21, 8, 'e', 0], ['B', 21, 8, 'w', 0],
  ['F', 0, -44, 's', 1], // 普福宫
  ['B', -21, -27, 'e', 0], ['B', 21, -27, 'w', 0],
  ['B', -15.5, 80.2, 's', 0], ['B', 15.5, 80.2, 's', 0], // 城门外两边的值房（2019 年发掘）
  // 两厢贴着城墙的排房
  ...[-48, -17, 14, 45].flatMap((v) => [['C', -34, v, 'e', 0], ['C', 34, v, 'w', 0]]),
];

export const shewei = {
  name: 'shewei',
  pave({ R }) {
    R.blur(0.6);
    R.poly(quad(at, -15, -HL + T / 2, 15, HL - T / 2)); // 中轴一路的院子
    R.poly(quad(at, -HW + T / 2, -HL + T / 2, -29, HL - T / 2));
    R.poly(quad(at, 29, -HL + T / 2, HW - T / 2, HL - T / 2));
    R.blur(0);
  },
  build(pieces) {
    yard(pieces, {
      name: 'swsc', seed: 9101, origin: [O.x, O.z], region: 'swSc', tilt: W.tilt, phase: [0.2, 0.6],
      houses: HOUSES,
      extra(c) {
        const g = { group: 'swscl', plain: true };
        const brick = { mat: 'brick', ...g };
        // ---- 城墙：四面，南面当中开城门；南门、北面当中各出一座城台 ----
        c.box(2 * HW + T, H, T, { x: 0, z: -HL, ...brick });
        c.box(T, H, 2 * HL - T, { x: -HW, z: 0, ...brick });
        c.box(T, H, 2 * HL - T, { x: HW, z: 0, ...brick });
        const half = HW + T / 2 - GATE / 2;
        for (const s of [-1, 1]) c.box(half, H, T, { x: s * (GATE / 2 + half / 2), z: HL, ...brick });
        const TW = 15.4; // 城台宽、进深：2019 年发掘量的
        const TD = 12.6;
        for (const s of [-1, 1]) c.box((TW - GATE) / 2, H, TD, { x: s * (GATE / 2 + (TW - GATE) / 4), z: HL, ...brick });
        c.box(GATE, H - 4.4, TD, { x: 0, y: 4.4, z: HL, ...brick });
        c.box(TW, H, TD, { x: 0, z: -HL, ...brick });
        c.box(GATE - 0.2, 4.4, 0.3, { x: 0, z: HL - 2.4, mat: 'redwall', ...g }); // 城门（关着的两扇红门，示意）
        // 券门的石券脸（平的一圈，示意）
        for (const s of [-1, 1]) c.box(0.5, 4.4, TD + 0.3, { x: s * (GATE / 2 + 0.1), z: HL, mat: 'stone', ...g });
        c.box(GATE + 1.2, 0.5, TD + 0.3, { x: 0, y: 4.3, z: HL, mat: 'stone', ...g });
        // ---- 垛口（外沿）和女墙（内沿）----
        const edge = (ax, az, bx, bz, nx, nz) => {
          const len = Math.hypot(bx - ax, bz - az);
          const ry = -Math.atan2(bz - az, bx - ax);
          const n = Math.floor(len / 1.9);
          for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n;
            c.box(1.15, 0.8, 0.5, { x: ax + (bx - ax) * t + nx * (T / 2 - 0.25), y: H, z: az + (bz - az) * t + nz * (T / 2 - 0.25), ry, ...brick, noShadow: true });
          }
          c.box(len - T + 0.6, 0.55, 0.4, { x: (ax + bx) / 2 - nx * (T / 2 - 0.2), y: H, z: (az + bz) / 2 - nz * (T / 2 - 0.2), ry, ...brick, noShadow: true });
          // 外沿垛口底下一道通长的矮墙
          c.box(len + T, 0.45, 0.5, { x: (ax + bx) / 2 + nx * (T / 2 - 0.25), y: H - 0.02, z: (az + bz) / 2 + nz * (T / 2 - 0.25), ry, ...brick, noShadow: true });
        };
        edge(-HW, -HL, HW, -HL, 0, -1);
        edge(-HW, HL, HW, HL, 0, 1);
        edge(-HW, -HL, -HW, HL, -1, 0);
        edge(HW, -HL, HW, HL, 1, 0);
        // ---- 多宝阁：南门城台上的城楼，三间，红柱灰瓦（照画是单层）----
        c.at({ x: 0, y: H, z: HL }, (q) => hall(q, pieces, {
          group: 'swsc', bays: [3.4, 4.0, 3.4], deep: [1.4, 4.2, 1.4], colH: 3.4, roof: 'xieshan', porch: 'sn', doors: [1], backDoors: [1],
          plinth: 0.25, out: 0.5, rows: 5, tile: 0.46, paint: 'su', lattice: 1, over: 1.1, stairs: [],
        }));
        // ---- 最胜阁：北面城台上的两层小阁 ----
        c.at({ y: H, z: -HL }, (q) => twoStorey(q, pieces, 0, 0, { group: 'swsc', bays: [3.2, 3.8, 3.2], deep: [1.2, 4.0, 1.2], colH: 3.1, plinth: 0.2, lattice: 1, stairs: [] }));
        // 城门里上城的马道（贴着南墙里侧，东西各一道）
        for (const s of [-1, 1]) {
          for (let i = 0; i < 10; i++) c.box(1.9, (H / 10) * (i + 1), 2.2, { x: s * (27 - i * 1.9), z: HL - T / 2 - 1.1, ...brick, noShadow: i < 9 });
        }
        // 寿国寿民殿前的月台
        c.box(14, 0.8, 6, { x: 0, z: 28 + 4.5 + 3.6, mat: 'stone', group: 'swsc', plain: true });
        // ---- 今天：南门城台的残基（三合土芯，残高一米出头）；北墙顶上 1960 年代加筑的靶挡 ----
        // 城台残基：门道两边各一块矮土台（顶上长了草），外面一圈 0.7 米宽的包边石。盛时包在砖城台里面
        const rb = { group: 'swsc-base', fate: 'survive', lean: 1e-6, plain: true };
        // 土墩：四边塌成缓坡、轮廓不齐（单位尺寸 1×1×1，用的时候按长宽高缩放）；坡上是土色，顶上长草（配带顶点色的 rammed 材质）
        const core = [0, 1].map((k) => pieces.geo(`sw-gate-core-${k}`, () => {
          const NX = 16;
          const NZ = 26;
          const g = new THREE.PlaneGeometry(1.3, 1.3, NX, NZ);
          g.rotateX(-Math.PI / 2);
          const P = g.attributes.position;
          const col = new Float32Array(P.count * 3);
          const hs = (a, b) => {
            const v = Math.sin(a * 127.1 + b * 311.7 + k * 57.3) * 43758.5453;
            return v - Math.floor(v);
          };
          for (let i = 0; i < P.count; i++) {
            const x = P.getX(i);
            const z = P.getZ(i);
            // 离边多远（边线本身来回进出一点）；有一角塌得多
            const wob = 0.022 * Math.sin(z * 9 + k * 2) + 0.02 * Math.sin(x * 11 + 1.3 + k) + 0.012 * Math.sin((x + z) * 31);
            const sag = 0.12 * Math.max(0, 1 - Math.hypot(x - (k ? -0.5 : 0.5), z - 0.45) / 0.5);
            const e = 0.5 - Math.max(Math.abs(x), Math.abs(z)) + wob - sag;
            const t = Math.min(1, Math.max(0, e / 0.13));
            const top = t * t * (3 - 2 * t);
            const y = top * (0.88 + 0.1 * Math.sin(x * 6 + k * 3) * Math.sin(z * 5 + 0.6) + 0.05 * (hs(x * 40, z * 40) - 0.5)) - (e < 0 ? 0.06 : 0);
            P.setY(i, Math.max(-0.06, y));
            const kk = 0.9 + 0.12 * hs(x * 90, z * 90);
            const gr = Math.min(1, Math.max(0, (top - 0.55) / 0.3)); // 顶上长草，坡上露土
            col.set([(0.84 - 0.36 * gr) * kk, (0.8 - 0.22 * gr) * kk, (0.72 - 0.4 * gr) * kk], i * 3);
          }
          g.setAttribute('color', new THREE.BufferAttribute(col, 3));
          g.computeVertexNormals();
          return g;
        }));
        [-1, 1].forEach((s, k) => {
          const w = (TW - GATE) / 2 - 0.6;
          c.add(core[k], { x: s * (GATE / 2 + 0.2 + w / 2), y: -0.05, z: HL, sx: w, sy: 1.25, sz: TD - 1.0, mat: 'rammed', ...rb });
          // 包边石：只剩几段，不成圈
          const er = c.rng;
          const edge = (len, x0, z0, alongX) => {
            let t = -len / 2;
            while (t < len / 2 - 0.5) {
              const l = Math.min(len / 2 - t, er.range(0.9, 1.9));
              if (er.chance(0.62)) c.box(alongX ? l - 0.06 : 0.62, er.range(0.22, 0.42), alongX ? 0.62 : l - 0.06, { x: x0 + (alongX ? t + l / 2 : er.range(-0.06, 0.06)), y: -0.12, z: z0 + (alongX ? er.range(-0.06, 0.06) : t + l / 2), mat: 'stone', ...rb });
              t += l;
            }
          };
          edge(TD - 0.4, s * (TW / 2 - 0.4), HL, false);
          for (const t of [-1, 1]) edge((TW - GATE) / 2 - 0.2, s * (GATE / 2 + (TW - GATE) / 4 + 0.1), HL + t * (TD / 2 - 0.4), true);
        });
        const gb = pieces.geo('sw-rammed-ba', () => rammedMound(66, 3.4, 4.6, { seed: 7.7, ...RM }));
        c.add(gb, { x: 0, y: 3.2, z: -HL, mat: 'rammed', group: 'swsc-now', fate: 'rubble' });
        // ---- 今天还立着的夯土墙心：盛时包在砖墙里面 ----
        RAMMED.forEach(([u0, v0, u1, v1, h], i) => {
          // 夯土残体的几何体只能东西向长：南北向的墙先按东西向做，再转九十度
          const ns = v1 - v0 > u1 - u0;
          const geo = pieces.geo(`sw-rammed-${i}`, () => rammedMound(ns ? v1 - v0 : u1 - u0, ns ? u1 - u0 : v1 - v0, h, { seed: 1.7 + i * 2.3, ...RM }));
          c.add(geo, { x: (u0 + u1) / 2, y: -0.05, z: (v0 + v1) / 2, ry: ns ? Math.PI / 2 : 0, mat: 'rammed', group: 'swsc-base', fate: 'survive', lean: 1e-6 });
        });
        // 东墙南段：2021 年雨季塌了二十多米（海淀区 2022 年的通报），剩一道塌散的土垄。塌的是哪二十米通报没有说，放在最南一截的南头
        c.add(core[0], { x: HW, y: -0.05, z: 23.5, sx: 8, sy: 1.5, sz: 25, mat: 'rammed', group: 'swsc-base', fate: 'survive', lean: 1e-6 });
      },
    });
  },
};
