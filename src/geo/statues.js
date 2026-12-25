import * as THREE from 'three';
import deerData from '../assets/deer.bin?inline';
import hound0 from '../assets/hound0.bin?inline';
import hound1 from '../assets/hound1.bin?inline';
import hound2 from '../assets/hound2.bin?inline';
import lionData from '../assets/lion.bin?inline';
import gooseData from '../assets/fountain_goose.bin?inline';
import ramData from '../assets/fountain_ram.bin?inline';
import fishData from '../assets/fountain_fish.bin?inline';
import rimDragonData from '../assets/fountain_dragon.bin?inline';
import seat0 from '../assets/zodiac_seat_0.bin?inline';
import seat1 from '../assets/zodiac_seat_1.bin?inline';
import seat2 from '../assets/zodiac_seat_2.bin?inline';
import seat3 from '../assets/zodiac_seat_3.bin?inline';
import seat4 from '../assets/zodiac_seat_4.bin?inline';
import seat5 from '../assets/zodiac_seat_5.bin?inline';
import zodiac0 from '../assets/zodiac_0.bin?inline';
import zodiac1 from '../assets/zodiac_1.bin?inline';
import zodiac2 from '../assets/zodiac_2.bin?inline';
import zodiac3 from '../assets/zodiac_3.bin?inline';
import zodiac4 from '../assets/zodiac_4.bin?inline';
import zodiac5 from '../assets/zodiac_5.bin?inline';
import zodiac6 from '../assets/zodiac_6.bin?inline';
import zodiac7 from '../assets/zodiac_7.bin?inline';
import zodiac8 from '../assets/zodiac_8.bin?inline';
import zodiac9 from '../assets/zodiac_9.bin?inline';
import zodiac10 from '../assets/zodiac_10.bin?inline';
import zodiac11 from '../assets/zodiac_11.bin?inline';

/**
 * 铜鹿、铜犬、吐水的狮首，和海晏堂的十二生肖。
 * 都是在 Blender 里雕塑出来的（tools/blender/make_statues.py、make_zodiac.py、make_zodiac_seats.py、make_fountain.py），导出成很紧凑的二进制，
 * 构建时以 base64 内联进页面 —— 所以仍然是"一个 html 文件，双击就能看"。
 *
 * 数据格式（小端）：
 *   "YMY2" | 顶点数 u32 | 索引数 u32 | 包围盒最小角 3×f32 | 包围盒尺寸 3×f32
 *   （十二生肖的兽首和喷泉池的几件兽左右对称，只存 x ≥ 0 的半边，解码时镜像；正中缝上的顶点 x 量化后恰为 0）
 *   位置：每顶点 3×u16（在包围盒内归一化） | 法线：每顶点 3×i8 | 凹处：每顶点 u8 | 棱角：每顶点 u8 | 顶点数为奇数时补 1 字节 | 索引 u16
 * "凹处"和"棱角"是在 Blender 里对着形体算好的：铜绿长在凹处，鼓出来的棱被磨得发亮（见 materials/patch.js 的 bronze）。
 * 坐标已是 three.js 的习惯：y 朝上，鹿和犬头朝 +x、脚踩在 y = 0，狮首的脸朝 +z、原点在脸的正中。
 */
function decode(dataUrl, mirror = false) {
  const g = unzip(dataUrl, mirror);
  g.userData.errs = [0, 0.014, 0.035, 0.08, 0.2, 0.5]; // 几千个三角形只有一人大小：十几米外就换精简的（见 core/lod.js）
  return g;
}
function unzip(dataUrl, mirror) {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (bin.slice(0, 4) !== 'YMY2') throw new Error('雕塑数据格式不对');
  const dv = new DataView(bytes.buffer);
  const nv = dv.getUint32(4, true);
  const ni = dv.getUint32(8, true);
  const min = [0, 1, 2].map((k) => dv.getFloat32(12 + k * 4, true));
  const size = [0, 1, 2].map((k) => dv.getFloat32(24 + k * 4, true));
  let o = 36;
  const pos = new Float32Array(nv * 3);
  for (let i = 0; i < nv * 3; i++) pos[i] = min[i % 3] + (dv.getUint16(o + i * 2, true) / 65535) * size[i % 3];
  o += nv * 6;
  const nor = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) {
    const x = dv.getInt8(o + i * 3);
    const y = dv.getInt8(o + i * 3 + 1);
    const z = dv.getInt8(o + i * 3 + 2);
    const l = Math.hypot(x, y, z);
    if (l > 0) {
      nor[i * 3] = x / l;
      nor[i * 3 + 1] = y / l;
      nor[i * 3 + 2] = z / l;
    } else {
      // 零法线进了着色器会算出无效值（一块黑，还会被泛光扩开）：换成从形体中心朝外的方向
      const ox = pos[i * 3] - (min[0] + size[0] / 2);
      const oy = pos[i * 3 + 1] - (min[1] + size[1] / 2);
      const oz = pos[i * 3 + 2] - (min[2] + size[2] / 2);
      const ol = Math.hypot(ox, oy, oz);
      nor[i * 3] = ol > 0 ? ox / ol : 0;
      nor[i * 3 + 1] = ol > 0 ? oy / ol : 1;
      nor[i * 3 + 2] = ol > 0 ? oz / ol : 0;
    }
  }
  o += nv * 3;
  const bake = new Float32Array(nv * 2);
  for (let i = 0; i < nv; i++) {
    bake[i * 2] = bytes[o + i] / 255;
    bake[i * 2 + 1] = bytes[o + nv + i] / 255;
  }
  o += nv * 2 + (nv % 2);
  const idx = new Uint16Array(ni);
  for (let i = 0; i < ni; i++) idx[i] = dv.getUint16(o + i * 2, true);
  const g = new THREE.BufferGeometry();
  if (!mirror) {
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aBake', new THREE.BufferAttribute(bake, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    return g;
  }
  // 只存了右半边（x ≥ 0）：左半边镜像出来。x 量化后为 0 的顶点在正中的缝上，两半共用
  const map = new Uint32Array(nv);
  let extra = 0;
  for (let i = 0; i < nv; i++) map[i] = dv.getUint16(36 + i * 6, true) === 0 ? i : nv + extra++;
  const n2 = nv + extra;
  const pos2 = new Float32Array(n2 * 3);
  const nor2 = new Float32Array(n2 * 3);
  const bake2 = new Float32Array(n2 * 2);
  pos2.set(pos);
  nor2.set(nor);
  bake2.set(bake);
  for (let i = 0; i < nv; i++) {
    const j = map[i];
    if (j === i) {
      pos2[i * 3] = 0;
      continue;
    }
    pos2[j * 3] = -pos[i * 3];
    pos2[j * 3 + 1] = pos[i * 3 + 1];
    pos2[j * 3 + 2] = pos[i * 3 + 2];
    nor2[j * 3] = -nor[i * 3];
    nor2[j * 3 + 1] = nor[i * 3 + 1];
    nor2[j * 3 + 2] = nor[i * 3 + 2];
    bake2[j * 2] = bake[i * 2];
    bake2[j * 2 + 1] = bake[i * 2 + 1];
  }
  const idx2 = new Uint16Array(ni * 2);
  idx2.set(idx);
  for (let t = 0; t < ni; t += 3) {
    // 镜像后三角形的绕向反了：换两个顶点的次序
    idx2[ni + t] = map[idx[t]];
    idx2[ni + t + 1] = map[idx[t + 2]];
    idx2[ni + t + 2] = map[idx[t + 1]];
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos2, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor2, 3));
  g.setAttribute('aBake', new THREE.BufferAttribute(bake2, 2));
  g.setIndex(new THREE.BufferAttribute(idx2, 1));
  return g;
}

/** 昂首伫立的梅花鹿，肩高约 1.5 米，角尖约 3.1 米 */
export const deerStatue = () => decode(deerData);
/** 猎犬，身长约 2.2 米。三种姿态：0 伏身前扑，1 收拢腾跃，2 立定昂首而吠 */
export const houndStatue = (pose = 0) => decode([hound0, hound1, hound2][pose]);
/** 各姿态下犬口的位置：[向前, 离脚底的高度]（米）—— 水柱从这里射出 */
export const HOUND_MOUTH = [[1.1, 0.98], [1.12, 0.89], [1.06, 1.08]];
/** 张口吐水的狮首，连鬃毛宽约 1.5 米 */
export const lionMask = () => decode(lionData);

/**
 * 谐奇趣楼前水池的兽和海晏堂池沿上的鱼龙（tools/blender/make_fountain.py，依据和哪些是我定的写在那里）。
 * 都左右对称、脸朝 +z、原点在底面；嘴的位置是 [向前, 离底面的高度]（米）
 */
export const fountainGoose = () => decode(gooseData, true);
export const GOOSE_MOUTH = [1.22, 1.06];
export const fountainRam = () => decode(ramData, true);
export const RAM_MOUTH = [0.71, 0.76];
export const fountainFish = () => decode(fishData, true);
export const FISH_MOUTH = [1.05, 1.34];
export const rimDragon = () => decode(rimDragonData, true);

/** 十二生肖，按地支排：子鼠 丑牛 寅虎 卯兔 辰龙 巳蛇 午马 未羊 申猴 酉鸡 戌狗 亥猪 */
export const ZODIAC = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
const ZODIAC_HEADS = [zodiac0, zodiac1, zodiac2, zodiac3, zodiac4, zodiac5, zodiac6, zodiac7, zodiac8, zodiac9, zodiac10, zodiac11];

/**
 * 生肖的人身：穿袍而坐的石像，六种坐姿（tools/blender/make_zodiac_seats.py，逐尊的依据写在那里）——
 * 0 一膝支起、两手搭膝，1 盘腿、手举在胸前，2 两膝收拢、合掌，3 一腿垂下踏出来，4 披斗篷、一膝支起一腿垂下，5 一膝支起、另一腿往旁边撇。
 * 面朝 +z，坐在 y = 0 上，到领口高约 0.74 米（"与真人相仿"）。支起的那条腿在 +x 一侧；flip 是左右镜像的一份。
 */
export function zodiacBody(pose, flip) {
  const g = decode([seat0, seat1, seat2, seat3, seat4, seat5][pose]);
  if (!flip) return g;
  for (const name of ['position', 'normal']) {
    const a = g.attributes[name];
    for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
  }
  const idx = g.index.array;
  for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
  return g;
}
/**
 * 第 i 尊（按地支）的 [坐姿, 要不要镜像]，照铜版画《海晏堂西面》一尊一尊对的：多数是靠里（靠蚌壳）的一条腿支起来，两岸互为镜像；
 * 猪是靠外的一条。虎那一尊的腿画上看不清，借用牛的坐姿
 */
export const ZODIAC_SEAT = [[1, true], [3, false], [3, true], [1, false], [4, true], [2, false], [0, true], [0, false], [5, true], [0, false], [3, false], [5, true]];
/** 有一条腿要踏到低一级石台上的两种坐姿，身子往前挪多少（米） */
export const SEAT_FORWARD = [0, 0, 0, 0.2, 0.2, 0];
/** 手里拿的东西 [哪一件, 要不要镜像]，画上看得清的五件：子鼠、未羊、午马各一根短棍，卯兔一把打开的折扇，申猴扛一根长杖。其余的看不清，空着手 */
export const ZODIAC_PROP = [['stick', true], null, null, ['fan', false], null, null, ['baton', true], ['baton', false], ['staff', false], null, null, null];
/** 第 i 个生肖的铜兽首：与人身同一坐标，脖子插在石身的领口里。兽首左右对称，文件里只存了半边 */
export const zodiacHead = (i) => decode(ZODIAC_HEADS[i], true);
/** 各兽首口的位置：[向前, 离石座面的高度]（米）—— 水从这里喷出。make_zodiac.py 跑完会打印这一组数 */
export const ZODIAC_MOUTH = [
  [0.349, 0.912], [0.3, 0.84], [0.255, 0.87], [0.273, 0.895], [0.393, 0.907], [0.424, 0.97],
  [0.43, 0.797], [0.335, 0.847], [0.225, 0.892], [0.28, 0.937], [0.333, 0.905], [0.328, 0.897],
];
