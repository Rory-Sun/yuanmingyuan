import * as THREE from 'three';
import { createNoise2D } from '../../lib/noise.js';
import { groundMaterial, skirtGeometry } from '../ground.js';
import { J } from './layout.js';
import { maskKernel, composeMask, landBlur } from './maskwork.js';
import { vertexNormals } from '../../geo/normals.js';
import { hillMap } from '../hillmap.js';
import { drawWater, farWater } from '../farwater.js';
import { createMeadow } from '../meadow.js';
import { markOutside } from '../extent.js';
import { thinTerrain } from '../../core/lod.js';
import hillData from '../../assets/hills/jz.bin?inline';

const K = 4; // 遮罩每米几个像素
const KL = K / 2; // 岸线图每米几个像素：岸线本来就要模糊开一米多，用一半的分辨率算就够了，模糊的开销少四分之三

const smooth = (a, b, t) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/**
 * 中轴这一片的地面：湖、岛、土岗都在这里。
 * 水岸是"画"出来的：把水面的轮廓画在画布上、模糊几个像素，这张图既是着色器里的湖床遮罩，也是地形的高度来源 ——
 * 岸线只有一份，地形和颜色不会对不上。
 * pave(draw)：各组建筑把自己的铺地画进来（draw 提供 rect / disc / line，R = 砖石墁地，G = 打理过的草地，S = 素土的院子，B = 今天踩出来的土路）
 */
export function createJzGround(parent, textures, mainUniforms, pave) {
  const S = J.shou;
  // 离中轴多远（远处的地形从三百米外起伏）；洞天深处在中轴以东三百多米，那一块另算成平地
  const axisDist = (x, z) => Math.min(Math.hypot(x - J.x, z - Math.min(1210, Math.max(640, z))), Math.hypot(x - J.dt.x, z - J.dt.z) + 170);
  const ax = `vec2( ${J.x.toFixed(1)}, clamp( gp.y, 900.0, 1380.0 ) )`; // 南到扇面湖
  const dt = `vec2( ${J.dt.x.toFixed(1)}, ${J.dt.z.toFixed(1)} )`;
  return createZoneGround(parent, textures, mainUniforms, pave, {
    patch: J.patch,
    waters: J.waters,
    hills: J.hills,
    hillData,
    bedY: J.bedY,
    waterY: J.waterY,
    // 远处的地形：离中轴三五百米以外起伏起来
    farDist: axisDist,
    farR: [300, 560],
    // 寿山：正大光明殿后的一道土石岗
    extra: (x, z, noise) => {
      const d = Math.hypot((x - S.x) / S.rx, (z - S.z) / S.rz);
      if (d >= 1) return 0;
      const k = 1 - d * d;
      return S.h * k * k * (0.78 + 0.22 * noise.fbm(x * 0.06 + 9, z * 0.06 + 3, 256, 3, 0.5));
    },
    wood: `float gAx = min( length( gp - ${ax} ), length( gp - ${dt} ) ) - 60.0;`,
    // 复原从中轴往外漫开；洞天深处那一组晚一点，从它自己的中心漫开
    dist: `float gDist = max( 0.0, min( length( ( gp - ${ax} ) * vec2( 0.55, 1.0 ) ) - 20.0, length( gp - ${dt} ) + 60.0 ) );`,
    key: 'ymy-ground-jz',
    coarse: [J.x, 1050],
  });
}

/** 岸线图（模糊之前）：水画成黑、陆地（含湖里的岛）画成白，每米 KL 个像素。返回 { rgba, lw, lh } */
function drawLand(Z) {
  const P = Z.patch;
  const lw = Math.round((P.x1 - P.x0) * KL);
  const lh = Math.round((P.z1 - P.z0) * KL);
  const cA = document.createElement('canvas');
  cA.width = lw;
  cA.height = lh;
  const gA = cA.getContext('2d', { willReadFrequently: true });
  gA.fillStyle = '#fff';
  gA.fillRect(0, 0, lw, lh);
  gA.fillStyle = '#000';
  gA.strokeStyle = '#000';
  gA.lineCap = 'round';
  gA.lineJoin = 'round';
  const LX = (x) => (x - P.x0) * KL;
  const LZ = (z) => (z - P.z0) * KL;
  const shape = (wt) => drawWater(gA, wt, LX, LZ, KL);
  for (const wt of Z.waters) shape(wt);
  // 湖里的岛：在水上再画回陆地
  gA.fillStyle = '#fff';
  gA.strokeStyle = '#fff';
  for (const wt of Z.lands || []) shape(wt);
  return { rgba: gA.getImageData(0, 0, lw, lh).data, lw, lh };
}

// 预先算好的岸线图：按 waters 数组认（同一个景区每次传进来的都是 layout.js 里同一个数组），patch、lands 也得是同一份才算数
const landPre = new Map();
/**
 * 打开页面以后、空闲的时候先把一个景区的岸线图交给后台线程算好：切过去时主线程上省掉这一步（长春园三百毫秒上下）。
 * Z 只用 { patch, waters, lands }，和传给 createZoneGround 的是同一份
 */
export function prefetchLand(Z) {
  if (landPre.has(Z.waters)) return;
  const entry = { patch: Z.patch, lands: Z.lands, land: null, lw: 0, lh: 0 };
  landPre.set(Z.waters, entry);
  const d = drawLand(Z);
  const job = { kind: 'land', rgba: d.rgba, lw: d.lw, lh: d.lh, sigma: 1.6 * KL };
  inWorker(job, [d.rgba.buffer], (sent) => landBlur(sent ? { ...job, rgba: drawLand(Z).rgba } : job)).then((land) => {
    Object.assign(entry, { land, lw: d.lw, lh: d.lh });
  });
}

/**
 * 一个景区的地面（中轴、福海各一份）。Z：
 *   patch  细网格和遮罩覆盖的范围 { x0, x1, z0, z1 }
 *   waters 水面：[x0, z0, x1, z1, 圆角] 圆角矩形 | { w, line } 一条河 | { poly } 多边形
 *   lands  画回陆地的形状（湖里的岛），格式同 waters
 *   hills  土山 [{ x, z, rx, rz, h }]；extra(x, z, noise) 另加的地形高度；hillData 隔开各景的土山（高度图，见 world/hillmap.js）
 *   farDist(x, z) 离景区中心多远，farR = [起, 满]：远处的地形从这个距离开始起伏
 *   wood / dist / key  地面着色器的两段 GLSL（见 ground.js 的 groundMaterial）和程序缓存键
 *   coarse 远处粗网格的中心 [x, z]
 *   cobble 路边有碎石带（铺地和草坪两个通道都涂满的地方）
 *   track  一条踩出来的土道 [x0, z0, x1, z1]（画在地面上，只在盛时）
 */
export function createZoneGround(parent, textures, mainUniforms, pave, Z) {
  const P = Z.patch;
  const ms = {};
  let t0 = performance.now();
  const lap = (k) => {
    const n = performance.now();
    ms[k] = Math.round(n - t0);
    t0 = n;
  };
  const w = P.x1 - P.x0;
  const h = P.z1 - P.z0;
  const rw = Math.round(w * K);
  const rh = Math.round(h * K);
  const mk = (fill = '#000') => {
    const c = document.createElement('canvas');
    c.width = rw;
    c.height = rh;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = fill;
    g.fillRect(0, 0, rw, rh);
    g.fillStyle = '#fff';
    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    return [c, g];
  };
  const PX = (x) => (x - P.x0) * K;
  const PZ = (z) => (z - P.z0) * K;
  // 每张图要的模糊半径（取最大的那个，画完统一模糊一次），和画过的每一块的范围（像素；只在这些范围里模糊 ——
  // 福海那样铺地散在一大片地上的，按一个总外框模糊等于把整片地面模糊一遍）
  const sig = new Map();
  const box = new Map();
  const grow = (key, x0, y0, x1, y1) => {
    if (!box.has(key)) box.set(key, []);
    box.get(key).push([Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)]);
  };
  const tools = (g, key = g, color = '#fff') => ({
    rect: (x0, z0, x1, z1) => {
      g.fillStyle = color;
      g.fillRect(PX(x0), PZ(z0), (x1 - x0) * K, (z1 - z0) * K);
      grow(key, PX(x0), PZ(z0), PX(x1), PZ(z1));
    },
    disc: (x, z, r) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(PX(x), PZ(z), r * K, 0, Math.PI * 2);
      g.fill();
      grow(key, PX(x - r), PZ(z - r), PX(x + r), PZ(z + r));
    },
    line: (x0, z0, x1, z1, lw) => {
      g.strokeStyle = color;
      g.lineWidth = lw * K;
      g.beginPath();
      g.moveTo(PX(x0), PZ(z0));
      g.lineTo(PX(x1), PZ(z1));
      g.stroke();
      grow(key, PX(Math.min(x0, x1) - lw), PZ(Math.min(z0, z1) - lw), PX(Math.max(x0, x1) + lw), PZ(Math.max(z0, z1) + lw));
    },
    poly: (pts) => {
      g.fillStyle = color;
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(PX(p[0]), PZ(p[1])) : g.moveTo(PX(p[0]), PZ(p[1]))));
      g.closePath();
      g.fill();
      const xs = pts.map((p) => PX(p[0]));
      const zs = pts.map((p) => PZ(p[1]));
      grow(key, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
    },
    blur: (px) => {
      sig.set(key, Math.max(sig.get(key) || 0, px));
    },
  });

  // ---- 陆地（白）/ 水（黑） ----
  // 打开页面以后空闲时已经在后台线程里算好的（见 prefetchLand），直接拿来用；还没算好就当场算
  const pre = landPre.get(Z.waters);
  let land;
  let lw;
  let lh;
  if (pre && pre.land && pre.patch === Z.patch && pre.lands === Z.lands) {
    ({ land, lw, lh } = pre);
    ms.岸线预算 = 1;
  } else {
    const d = drawLand(Z);
    lw = d.lw;
    lh = d.lh;
    lap('水面');
    land = landBlur({ rgba: d.rgba, lw, lh, sigma: 1.6 * KL });
  }
  lap('水岸模糊');
  /** 0 = 水里，1 = 岸上；岸线附近三四米内平滑过渡 */
  const landAt = (x, z) => {
    const fx = (x - P.x0) * KL - 0.5;
    const fz = (z - P.z0) * KL - 0.5;
    if (fx < 0 || fz < 0 || fx >= lw - 1 || fz >= lh - 1) return 1;
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const o = iz * lw + ix;
    return ((land[o] * (1 - tx) + land[o + 1] * tx) * (1 - tz) + (land[o + lw] * (1 - tx) + land[o + lw + 1] * tx) * tz) / 255;
  };

  // 三张铺地图画在同一张画布的红、绿、蓝三个通道里（"lighten"：每个通道各取大的，互不覆盖），只读一次像素
  const [, gP] = mk();
  gP.globalCompositeOperation = 'lighten';
  if (pave) pave({ R: tools(gP, 'R', '#f00'), G: tools(gP, 'G', '#0f0'), S: tools(gP, 'G', '#008000'), B: tools(gP, 'B', '#00f') });
  lap('铺地');
  // 铺地三张图的模糊、和水陆透明通道的拼合交给后台线程（见 maskwork.js）：主线程接着搭房子、种树，景区搭完时等它一下
  const chans = [];
  ['R', 'G', 'B'].forEach((key, c) => {
    if (box.has(key)) chans.push({ c, list: box.get(key), s: sig.get(key) || 0 });
  });
  // 哪里铺了地、是院子、草坪或踩出来的路：一米一格，种灌木时避让（见 world/shrubs.js）
  const gpx = gP.getImageData(0, 0, rw, rh).data;
  const nw = Math.floor(w);
  const nh = Math.floor(h);
  const busy = new Uint8Array(nw * nh);
  for (let j = 0; j < nh; j++) {
    for (let i = 0; i < nw; i++) {
      const o = ((j * K + 1) * rw + i * K + 1) * 4;
      const q = o + (2 * rw + 2) * 4;
      if (Math.max(gpx[o], gpx[o + 1], gpx[o + 2], gpx[q], gpx[q + 1], gpx[q + 2]) > 60) busy[j * nw + i] = 1;
    }
  }
  const pavedAt = (x, z) => {
    const i = Math.floor(x - P.x0);
    const j = Math.floor(z - P.z0);
    return i >= 0 && j >= 0 && i < nw && j < nh && busy[j * nw + i] === 1;
  };
  const mask = new THREE.DataTexture(null, rw, rh, THREE.RGBAFormat);
  mask.magFilter = THREE.LinearFilter;
  mask.minFilter = THREE.LinearMipmapLinearFilter;
  mask.generateMipmaps = true;
  mask.anisotropy = 4;
  const tw = performance.now();
  const job = { px: gpx, land: land.slice(), rw, rh, lw, lh, chans };
  // 交出去的像素缓冲区转交给了后台线程；后台线程半路出错时要在主线程上照算，就得从画布上重新取一份
  const ready = inWorker(job, [job.px.buffer, job.land.buffer], (sent) => composeMask(sent ? { ...job, px: gP.getImageData(0, 0, rw, rh).data, land: land.slice() } : job)).then((res) => {
    mask.image.data = res.out;
    mask.needsUpdate = true;
    const t0 = performance.timeOrigin + tw;
    // 后台：交出去到主线程拿到结果；后台起、后台完：后台线程收到、算完的时刻（主线程忙着的时候结果要等它空下来才拿得到）
    Object.assign(ms, res.ms, { 后台: Math.round(performance.now() - tw), 区: res.area }, res.at && { 后台起: Math.round(res.at[0] - t0), 后台完: Math.round(res.at[1] - t0) });
  });
  lap('交后台');

  // ---- 地形 ----
  const hillNoise = createNoise2D(23);
  const lake = farWater();
  const far = (x, z) => {
    const f = smooth(Z.farR[0], Z.farR[1], Z.farDist(x, z));
    if (f <= 0) return 0;
    // 隔壁景区的湖面放平；出了这一片六十米以内慢慢过渡，不在边界上切出一道坎
    const out = smooth(0, 60, Math.max(P.x0 - x, x - P.x1, P.z0 - z, z - P.z1));
    return f * (hillNoise.fbm(x * 0.004 + 1.7, z * 0.004 + 4.2, 256, 4, 0.5) * 0.5 + 0.5) * 15 * (out > 0 ? 1 - out * (1 - lake.flat(x, z)) : 1);
  };
  const shou = Z.extra ? (x, z) => Z.extra(x, z, hillNoise) : () => 0;
  const map = Z.hillData ? hillMap(Z.hillData, P) : null;
  const hills = (x, z) => {
    let y = map ? map(x, z) : 0;
    if (y > 0.3) y *= 0.92 + 0.16 * (hillNoise.fbm(x * 0.11 + 5, z * 0.11 + 2, 256, 3, 0.5) * 0.5 + 0.5); // 坡面上的小起伏
    for (const H of Z.hills) {
      const d = Math.hypot((x - H.x) / H.rx, (z - H.z) / H.rz);
      if (d >= 1) continue;
      const k = 1 - d * d;
      y = Math.max(y, H.h * k * k * (0.8 + 0.2 * hillNoise.fbm(x * 0.05 + 3, z * 0.05 + 11, 256, 3, 0.5)));
    }
    return y;
  };
  const groundY = (x, z) => {
    const a = landAt(x, z);
    if (a < 0.999) return Math.min(0, Z.bedY * (1 - smooth(0.12, 0.62, a)));
    return Math.max(shou(x, z), hills(x, z), far(x, z));
  };

  const uniforms = {
    uGDetail: { value: textures.ground },
    uGMask: { value: mask },
    uGroundP: mainUniforms.uGroundP,
    uGRect: { value: new THREE.Vector4(P.x0, P.z0, 1 / w, 1 / h) },
    uGFore: { value: Z.cobble ? 1e6 : -1e6 }, // 有碎石边的路（买卖街）：打开那一段着色，前庭的斜墁石板仍然用不上
    uGAxis: { value: 0 },
    uGTrack: { value: new THREE.Vector4(...(Z.track || [0, 0, 0, 0])) },
    uGPave: { value: new THREE.Vector3(0.254, 0.25, 0.231) }, // 城砖墁地：青砖是中灰，再亮从高处看就成了水泥地
    uGWater: { value: 1 },
    uGLake: { value: lake.texture },
    uGLakeR: { value: lake.rect },
    uGLakeOn: { value: 0 },
  };
  const shaderOpts = { wood: Z.wood, dist: Z.dist, key: Z.key };
  const material = groundMaterial(uniforms, shaderOpts);

  // 远处：粗网格，中间那一块让给细网格（压低一点，免得两层打架）
  const [cx, cz] = Z.coarse;
  const coarse = gridGeometry(cx - 1300, cz - 1300, 2600, 2600, 150, 150, (x, z) => {
    const inside = x > P.x0 && x < P.x1 && z > P.z0 && z < P.z1;
    const deep = x > P.x0 + 20 && x < P.x1 - 20 && z > P.z0 + 20 && z < P.z1 - 20;
    // 边上那一圈落在水里的顶点也压到湖床底下：只压 0.4 米的话它比湖床高，水面下会垫着一块浅色的面，贴着边界的地方还会冒出水面
    return deep ? -6 : inside ? (landAt(x, z) < 0.5 ? -6 : -0.4) : far(x, z);
  }, [P.x0, P.x1], [P.z0, P.z1]); // 格线对齐区块边界：跨在边界上的一格会从地面斜插到 -6，水面只铺到边界，外面就露出一个干坑
  // 粗网格不按遮罩画湖床：它在细网格边上那一圈只压低 0.4 米，比水面高，水面伸到细网格边界的地方（池塘被景区边界切开）会露出一条湖床色的黑板
  const ground = new THREE.Mesh(coarse, groundMaterial({ ...uniforms, uGWater: { value: -1 }, uGLakeOn: { value: 1 } }, shaderOpts));
  ground.receiveShadow = true;
  ground.matrixAutoUpdate = false;
  parent.add(ground);
  const skirt = new THREE.Mesh(skirtGeometry(cx, cz, far), ground.material); // 大地外面的裙边（见 ground.js）
  skirt.matrixAutoUpdate = false;
  parent.add(skirt);

  const STEP = 2;
  const nx = Math.round(w / STEP);
  const nz = Math.round(h / STEP);
  // 最外一圈顶点往下压 0.6 米，扎到粗网格底下：粗网格在边界上比细网格低一点（见上），两层之间那道缝里会露出一线被细网格遮了阴影的地面
  // 两米一格的网格切不出弯弯的水边（岸线成了锯齿）：离水线不到一米的顶点挪到水线上，岸线就是一段段顺着弯的折线
  const aW = 0.12 + 0.5 * (0.5 - Math.sin(Math.asin((2 * Z.waterY) / Z.bedY - 1) / 3)); // 地面正好落到水面那么低的地方，遮罩是多少（把 groundY 反过来解）
  const nudge = (x, z) => {
    if (x < P.x0 + 3 || x > P.x1 - 3 || z < P.z0 + 3 || z > P.z1 - 3) return null;
    let a = landAt(x, z);
    if (a < 0.03 || a > 0.97) return null;
    let px = x;
    let pz = z;
    for (let k = 0; k < 2; k++) {
      const gx = (landAt(px + 0.6, pz) - landAt(px - 0.6, pz)) / 1.2;
      const gz = (landAt(px, pz + 0.6) - landAt(px, pz - 0.6)) / 1.2;
      const g2 = gx * gx + gz * gz;
      if (g2 < 0.0025) return null;
      // 窄溪：水里的顶点不挪 —— 两岸各挪一个，中间就没有顶点沉到河底，溪上会横出一道道坎
      if (k === 0 && a < aW) {
        const s = 2.4 / Math.sqrt(g2);
        if (landAt(x - gx * s, z - gz * s) > a) return null;
      }
      px += ((aW - a) * gx) / g2;
      pz += ((aW - a) * gz) / g2;
      if (Math.abs(px - x) > STEP * 0.49 || Math.abs(pz - z) > STEP * 0.49) return null;
      a = landAt(px, pz);
    }
    return [px, pz];
  };
  const fine = gridGeometry(P.x0, P.z0, w, h, nx, nz, (x, z) => groundY(x, z) - (x < P.x0 + 0.5 || x > P.x1 - 0.5 || z < P.z0 + 0.5 || z > P.z1 - 0.5 ? 0.6 : 0), [], [], nudge);
  lap('地形');
  const patch = new THREE.Mesh(fine, material);
  patch.receiveShadow = true;
  patch.castShadow = true;
  patch.matrixAutoUpdate = false;
  parent.add(patch);
  // 平的地方收成大三角形：贴着看也分不出的一份、从高处看分不出的一份，画的时候按一米占几个像素挑
  let parts = null;
  thinTerrain(fine, nx, nz, [0.03, 0.16], (p) => (parts = p));
  const detail = (pxPerM) => parts && fine.setDrawRange(...parts[pxPerM * 0.16 < 0.9 ? 1 : 0]);
  const meadow = createMeadow(parent, { fine, nx, nz, uniforms, dist: Z.dist, key: Z.key }); // 脚下的真草
  lap('草');

  // 同一种地面、但不画湖床：盖在今天已经填平的河道上（月牙河），颜色和四周的地连成一片
  const fillMaterial = () => groundMaterial({ ...uniforms, uGWater: { value: 0 } }, shaderOpts);
  return { ground, patch, detail, meadow, material, uniforms, groundY, baseY: groundY, landAt, pavedAt, fillMaterial, ms, ready };
}

// 常驻的后台线程：代码就是 maskKernel 的源码（见 maskwork.js），外加收发消息的几行。
// 开不了（浏览器不让，比如某些本地打开方式）或者出过错，就一直在主线程上算
const WORKER_MAIN = `
const K = (${maskKernel})();
self.onmessage = (e) => {
  const { id, job } = e.data;
  if (job.kind === 'land') {
    const land = K.landBlur(job);
    self.postMessage({ id, res: land }, [land.buffer]);
    return;
  }
  const t0 = performance.timeOrigin + performance.now();
  const res = K.composeMask(job);
  // 收到和算完的时刻（绝对时间）：主线程拿来看后台线程是不是被耽搁了
  res.at = [t0, performance.timeOrigin + performance.now()];
  self.postMessage({ id, res }, [res.out.buffer]);
};
`;
const pool = { w: null, failed: false, next: 1, wait: new Map() };
function maskWorker() {
  if (pool.w || pool.failed) return pool.w;
  try {
    try {
      pool.w = new Worker(URL.createObjectURL(new Blob([WORKER_MAIN], { type: 'text/javascript' })));
    } catch {
      pool.w = new Worker('data:text/javascript;charset=utf-8,' + encodeURIComponent(WORKER_MAIN));
    }
  } catch {
    pool.failed = true;
    return null;
  }
  pool.w.onmessage = (e) => {
    const cb = pool.wait.get(e.data.id);
    pool.wait.delete(e.data.id);
    cb?.ok(e.data.res);
  };
  const broken = (e) => {
    e?.preventDefault?.();
    pool.failed = true;
    pool.w?.terminate();
    pool.w = null;
    for (const cb of pool.wait.values()) cb.fail();
    pool.wait.clear();
  };
  pool.w.onerror = broken;
  pool.w.onmessageerror = broken;
  return pool.w;
}
/** 页面打开、西洋楼搭好以后先把后台线程开好：第一次切景区时不用再等它起来 */
export function warmMaskWorker() {
  maskWorker();
}

/**
 * 交给后台线程算一件事（transfer：转交过去、不复制的缓冲区）。后台线程用不了、或者中途出了错，就在主线程上照算：
 * local(sent) —— sent 为 true 时缓冲区已经转交出去了，要重新取一份
 */
function inWorker(job, transfer, local) {
  const w = maskWorker();
  if (!w) return Promise.resolve(local(false));
  return new Promise((resolve) => {
    const id = pool.next++;
    let settled = false;
    let timer = 0;
    const settle = (res) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      pool.wait.delete(id);
      resolve(res);
    };
    const fallback = () => {
      if (!settled) settle(local(true));
    };
    pool.wait.set(id, { ok: settle, fail: fallback });
    timer = setTimeout(fallback, 30000); // 后台线程迟迟不回话（不该发生）：别让景区一直搭不完
    try {
      w.postMessage({ id, job }, transfer);
    } catch {
      fallback();
    }
  });
}

/**
 * 一张规则网格的地面：左上角 (x0, z0)，w × h 米，分成 nx × nz 格；heightAt(x, z) 给每个顶点的高度。
 * 顶点、三角形的排法和 uv 都和 three 的 PlaneGeometry 转平（rotateX(-π/2)）以后一样，法线同 computeVertexNormals。
 * 直接写进类型化数组：PlaneGeometry 先建平面、再转平、再平移、再算法线，十几万个顶点光这几步就要三百毫秒
 */
/** snapX / snapZ：离得最近的那条格线挪到这些坐标上；nudge(x, z)：把个别顶点挪到别处，返回新的 [x, z] 或 null */
function gridGeometry(x0, z0, w, h, nx, nz, heightAt, snapX = [], snapZ = [], nudge = null) {
  const gx = nx + 1;
  const gz = nz + 1;
  const n = gx * gz;
  const pos = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const sw = w / nx;
  const sh = h / nz;
  const xs = Array.from({ length: gx }, (_, i) => x0 + i * sw);
  const zs = Array.from({ length: gz }, (_, i) => z0 + i * sh);
  for (const v of snapX) xs[Math.round((v - x0) / sw)] = v;
  for (const v of snapZ) zs[Math.round((v - z0) / sh)] = v;
  for (let iz = 0, o = 0, u = 0; iz < gz; iz++) {
    const z = zs[iz];
    for (let ix = 0; ix < gx; ix++, o += 3, u += 2) {
      const x = xs[ix];
      const q = nudge && nudge(x, z);
      pos[o] = q ? q[0] : x;
      pos[o + 1] = q ? heightAt(q[0], q[1]) : heightAt(x, z);
      pos[o + 2] = q ? q[1] : z;
      uv[u] = ix / nx;
      uv[u + 1] = 1 - iz / nz;
    }
  }
  const idx = n > 65535 ? new Uint32Array(nx * nz * 6) : new Uint16Array(nx * nz * 6);
  for (let iz = 0, k = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = ix + gx * iz;
      const b = ix + gx * (iz + 1);
      const c = ix + 1 + gx * (iz + 1);
      const d = ix + 1 + gx * iz;
      idx[k++] = a;
      idx[k++] = b;
      idx[k++] = d;
      idx[k++] = b;
      idx[k++] = c;
      idx[k++] = d;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(vertexNormals(pos, idx), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return markOutside(g);
}

/** 水面：一整片平面，湖床以外的部分压在地面底下看不见 */
export function createJzWater(parent, waterMat, Z = J) {
  const P = Z.patch;
  const g = new THREE.PlaneGeometry(P.x1 - P.x0, P.z1 - P.z0, 1, 1).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, waterMat);
  mesh.position.set((P.x0 + P.x1) / 2, Z.waterY, (P.z0 + P.z1) / 2);
  mesh.renderOrder = 2;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
