import * as THREE from 'three';
import deerData from '../assets/deer.bin?inline';
import hound0 from '../assets/hound0.bin?inline';
import hound1 from '../assets/hound1.bin?inline';
import hound2 from '../assets/hound2.bin?inline';
import lionData from '../assets/lion.bin?inline';

/**
 * 铜鹿、铜犬与吐水的狮首。
 * 这三件是在 Blender 里雕塑出来的（tools/blender/make_statues.py），导出成很紧凑的二进制，
 * 构建时以 base64 内联进页面 —— 所以仍然是"一个 html 文件，双击就能看"。
 *
 * 数据格式（小端）：
 *   "YMY2" | 顶点数 u32 | 索引数 u32 | 包围盒最小角 3×f32 | 包围盒尺寸 3×f32
 *   位置：每顶点 3×u16（在包围盒内归一化） | 法线：每顶点 3×i8 | 凹处：每顶点 u8 | 棱角：每顶点 u8 | 顶点数为奇数时补 1 字节 | 索引 u16
 * "凹处"和"棱角"是在 Blender 里对着形体算好的：铜绿长在凹处，鼓出来的棱被磨得发亮（见 materials/patch.js 的 bronze）。
 * 坐标已是 three.js 的习惯：y 朝上，鹿和犬头朝 +x、脚踩在 y = 0，狮首的脸朝 +z、原点在脸的正中。
 */
function decode(dataUrl) {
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
    const l = Math.hypot(x, y, z) || 1;
    nor[i * 3] = x / l;
    nor[i * 3 + 1] = y / l;
    nor[i * 3 + 2] = z / l;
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
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aBake', new THREE.BufferAttribute(bake, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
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
