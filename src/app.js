import * as THREE from 'three';
import './core/atmosphere.js'; // 改的是 three.js 的着色器片段，要在任何材质编译之前
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Roam } from './core/roam.js';
import { floorsAt, hallFov, hallNear, inHall } from './core/halls.js';
import { zdEye } from './materials/zdroom.js';
// 整个应用。由 main.js 在首屏画出来之后载入
import { Pipeline, QUALITY } from './core/pipeline.js';
import { PlanarReflection } from './core/reflection.js';
import { Environment, ENV_KEYS } from './core/environment.js';
import { Director } from './core/director.js';
import { Ambience } from './core/audio.js';
import { shared } from './core/shared.js';
import { createTextures } from './materials/textures.js';
import { createMaterials } from './materials/library.js';
import { getRelief } from './materials/relief.js';
import { createGround } from './world/ground.js';
import { L } from './world/layout.js';
import { Pieces } from './world/pieces.js';
import { buildDashuifa } from './world/dashuifa.js';
import { buildTerrace } from './world/terrace.js';
import { buildYuanyingguan } from './world/yuanyingguan.js';
import { buildWaterworks } from './world/waterworks.js';
import { buildGuanshuifa } from './world/guanshuifa.js';
import { buildGarden } from './world/garden.js';
import { buildEnclosure } from './world/enclosure.js';
import { buildHaiyantang } from './world/haiyantang.js';
import { buildWestGardens } from './world/fangwaiguan.js';
import { buildXieqiqu } from './world/xieqiqu.js';
import { buildXianfa } from './world/xianfa.js';
import { Fountain, setupFountain } from './world/fountain.js';
import { createVegetation } from './world/vegetation.js';
import { createWestHills } from './world/westhills.js';
import { buildJz } from './world/jz/index.js';
import { warmMaskWorker, prefetchLand } from './world/jz/ground.js';
import { J, inBox } from './world/jz/layout.js';
import { buildFu } from './world/fu/index.js';
import { F } from './world/fu/layout.js';
import { buildCy } from './world/cy/index.js';
import { C as CY } from './world/cy/layout.js';
import { buildXb } from './world/xb/index.js';
import { X as XB } from './world/xb/layout.js';
import { buildXn } from './world/xn/index.js';
import { N as XN } from './world/xn/layout.js';
import { buildSw } from './world/sw/index.js';
import { W as SWL } from './world/sw/layout.js';
import { buildQc } from './world/qc/index.js';
import { Q as QCL } from './world/qc/layout.js';
import { VIEWS } from './core/director.js';
import { createUI, SPOT_FLIGHTS } from './ui.js';
import { lods } from './core/lod.js';
import { installDebug, installShot, installFlightTest } from './debug.js';

// 启动各阶段的耗时（毫秒）：控制台里看 __app.boot
const boot = { t0: performance.now(), last: performance.now(), stages: {} };
const stage = (name) => {
  const now = performance.now();
  boot.stages[name] = Math.round(now - boot.last);
  boot.last = now;
};

// 调试开关：?cold 让着色器绕开浏览器的磁盘缓存（模拟第一次打开）；?sync 改回逐个同步编译，用来对比
const FLAGS = new URLSearchParams(location.search);
if (FLAGS.has('cold')) THREE.ShaderChunk.common += `\n// ${Math.random()}\n`;

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
// 场景基本静止：阴影只在太阳或构件移动时重画，平时零开销
renderer.shadowMap.autoUpdate = false;
// AgX：亮部像胶片那样慢慢收，不会死白，暗部的草木也不会被压成墨绿。它本身偏灰，对比和饱和在调色那一道补回来（见 environment.js 的 con / sat）
renderer.toneMapping = THREE.AgXToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
// 逐个检查着色器的编译日志会让每个程序都同步等一次，正式版里不查（开发时照查）
renderer.debug.checkShaderErrors = import.meta.env.DEV;
// 地面（userData.late）排在房子、树后面画：它铺满画面、着色器又重，被挡住的那些像素就不用算了。其余照 three 的老规矩：同材质的挨着画，由近及远。
// （试过所有东西一律由近及远：来回换着色器，倒影那一道反而慢了一倍）
const late = (o) => o.material.userData.late || 0;
renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || late(a) - late(b) || a.material.id - b.material.id || a.z - b.z || a.id - b.id);

const scene = new THREE.Scene();
const FOV = 42;
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.4, 2600);
camera.position.set(-17, 2.4, 25);

// 画质：上次手动选过的就照旧；否则从"均衡"起步 —— 带不动时运行中的帧率看护会自动降档，带得动的稍后会升到"精细"。
// （原先是启动那一刻测几帧来定档，可那时着色器刚编译完、贴图还在上传，量出来偏慢，好机器也常被判到最低一档）
let savedQ = null;
try {
  savedQ = localStorage.getItem('ymy-quality');
} catch (e) {
  savedQ = null;
}
if (!QUALITY[savedQ]) savedQ = null;
const initialQ = savedQ || 'medium';

// 片头上的进度提示。每换一句就让出主线程一次，让浏览器把字画出来
const loadEl = document.getElementById('load');
const nextPaint = () =>
  new Promise((resolve) => {
    let done = false;
    const go = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };
    requestAnimationFrame(() => setTimeout(go, 0));
    setTimeout(go, 60); // 页面在后台时浏览器不给画帧的机会
  });
const say = async (text) => {
  if (loadEl) loadEl.textContent = text;
  await nextPaint();
};

stage('上下文');
const pipeline = new Pipeline(renderer, scene, camera, initialQ);
stage('管线');
const env = new Environment(renderer, scene, pipeline);
const reflection = new PlanarReflection(renderer, scene);
const applyReflectionQuality = () => {
  reflection.scale = pipeline.q.reflect;
  reflection.every = pipeline.q.reflectEvery;
};
applyReflectionQuality();
stage('环境');
// 石材、地面、水波三张贴图在后台线程里算（textures.ready），主线程同时往下走
const textures = createTextures(renderer);
shared.uDetail.value = textures.stone;
shared.uPaintTex.value = textures.paint;
stage('彩画与贴图启动');
await say('雕刻石纹');
const relief = getRelief();
stage('浮雕图集');
shared.uRelief.value = relief.texture;
console.info(`[圆明园] 浮雕图集绘制 ${relief.ms}ms`);
const materials = createMaterials();

const controls = new OrbitControls(camera, canvas);
controls.target.set(1.5, 5.2, -3);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI * 0.497;
controls.minDistance = 2;
controls.maxDistance = 760;
controls.zoomSpeed = 0.7;
const director = new Director(camera, controls);
const ambience = new Ambience();

// ---------- 搭建世界 ----------
stage('材质');
await say('垒石筑台');
const westhills = createWestHills();
scene.add(westhills);
const baseChildren = new Set(scene.children); // 天空、太阳这些两个景区共用的东西
const ground = createGround(scene, textures);
const pieces = new Pieces({ groundY: ground.groundY, seed: 20241, settle: true });
pieces.zone('default', { cx: 0, cz: 10, rx: 30, rz: 20 });
const niche = buildDashuifa(pieces, scene, materials);
buildTerrace(pieces);
buildYuanyingguan(pieces);
const water = buildWaterworks(pieces);
buildGuanshuifa(pieces);
buildGarden(pieces);
buildEnclosure(pieces);
const hyt = buildHaiyantang(pieces, scene, materials);
const gardens = buildWestGardens(pieces);
{
  const far = buildXieqiqu(pieces);
  gardens.waters.push(...far.waters);
  gardens.pool.push(...far.pool);
  const xf = buildXianfa(pieces);
  gardens.waters.push(...xf.waters);
  gardens.pool.push(...xf.pool);
}
stage('搭建几何');
const stats = pieces.build(scene, materials);
relief.release();
stage('合批');
await say('栽树引水');
const fountain = new Fountain(scene, textures, camera, reflection);
const drops = setupFountain(fountain, water, niche, hyt, gardens);
const vegetation = createVegetation(scene, ground, ground.uniforms);
stage('喷泉与植被');
// 倒影里不画：天空（水面那里用环境贴图）、水面自己、贴在水面上的涟漪，
// 以及栏杆瓶柱之类不到一米的小构件 —— 它们占了全场四分之一的三角形，在晃动的倒影里却根本分辨不出
reflection.hide(env.sky, fountain.rings, vegetation.blades, ...fountain.surfaces.map((s) => s.mesh));
reflection.watch(camera, ...fountain.surfaces.map((s) => s.mesh));
pieces.noMirror(pieces.batches.filter((b) => Math.max(b.ref.half.x, b.ref.half.y, b.ref.half.z) < 0.5).map((b) => b.mesh));
// 西洋楼这一片的所有东西收进一个组：镜头去了另一个景区（一公里多以外）时整个组不画
const zoneA = new THREE.Group();
zoneA.name = 'xyl';
for (const o of [...scene.children]) if (!baseChildren.has(o)) zoneA.add(o);
scene.add(zoneA);
let zone = 'xyl';
let jz = null; // 中轴景区：第一次切过去时才搭
let fu = null; // 福海景区：同上
let cy = null; // 长春园景区：同上
let xb = null; // 圆明园西部景区：同上
let xn = null; // 圆明园北部景区：同上
let sw = null; // 舍卫城一带：同上
let qc = null; // 绮春园：同上
console.info('[圆明园] 构件', JSON.stringify(stats), '喷泉', JSON.stringify(drops), '植被', JSON.stringify(vegetation.counts));

// 屋里看出去的窗景：镜头头一回走近一座楼，在楼心朝六面各拍一张外景（近处 26 米以内不拍 —— 那是这座楼自己），存成立方体贴图给窗玻璃用。
// 复原进度变了再走近，重拍一次
const outlook = new Map();
pieces.onInsideShow = (region, c) => {
  const mat = materials['inWin_' + region];
  if (!mat || Math.abs((outlook.get(region) ?? -9) - progress) < 0.02) return;
  outlook.set(region, progress);
  const cam = new THREE.CubeCamera(26, 6000, mat.userData.cube);
  cam.position.copy(c);
  cam.updateMatrixWorld(true);
  arrange(cam, mat.userData.cube.height);
  westhills.userData.face(null);
  cam.update(renderer, scene);
};

// ---------- 这一帧要画的清单 ----------
const zoneNow = () => ({ jz, fu, cy, xb, xn, sw, qc })[zone];
/** 眼下这个景区里做了室内的那一套构件（没有就是 undefined） */
const indoorPieces = () => (zone === 'xyl' ? pieces : zone === 'jz' ? jz?.pieces : undefined);
const listsNow = () => [zone === 'xyl' ? pieces.lists : zoneNow()?.pieces.lists, vegetation.lists[zone]].filter(Boolean);
/** 按这台相机把构件、树逐个挑一遍（见 core/drawlist.js）。倒影在晃，精简得可以早一些、小东西可以不画 */
function arrange(cam, height, mirror = false) {
  for (const l of listsNow()) {
    l.use(mirror);
    (mirror ? l.mirror : l.main).fit(cam, height, mirror ? 1.2 : l.life ? 0.75 : pipeline.q.lod, mirror ? 3 : 1);
  }
  if (cam.projectionMatrix) zoneNow()?.ground.detail((0.5 * height * cam.projectionMatrix.elements[5]) / Math.max(2, Math.abs(cam.position.y)));
}
reflection.before = (cam, height) => arrange(cam, height, true);

function zoneLod() {
  vegetation.update(camera);
  if (zone === 'jz' && jz) jz.update(camera);
  if (zone === 'fu' && fu) fu.update(camera);
  if (zone === 'cy' && cy) cy.update(camera);
  if (zone === 'xb' && xb) xb.update(camera);
  if (zone === 'xn' && xn) xn.update(camera);
  if (zone === 'sw' && sw) sw.update(camera);
  if (zone === 'qc' && qc) qc.update(camera);
}

// 画一帧：池里有水之后先画水面的倒影，再画主画面
function renderFrame(t, force = false) {
  for (const l of listsNow()) l.casters.visible = renderer.shadowMap.needsUpdate; // 只投影子的网格：要重画阴影的那一帧才露出来
  const indoor = (indoorPieces()?.cullInside(camera) ?? 0) * Math.max(0, progress * 5 - 4); // 1 = 镜头在屋里（遗址状态没有屋）
  westhills.userData.face(camera);
  zoneLod(); // 按距离显隐的小构件也在这里算：逐帧刷新被节流（后台标签页、截图）时，镜头瞬移后柱子和槅扇不能还停在上一个位置的显隐状态
  scene.fog.density = env.state.fogDensity * (zone === 'xyl' ? 1 : 0.55); // 中轴、福海隔着两三百米的湖面对望：雾再淡一档。随高度变薄在着色器里算（见 atmosphere.js）
  // 升到高空，画面里全是深色的林子和水，天出了画：像相机重新测光那样把曝光抬一点（抬多了，晒着的红墙发橘、青砖发白）
  const up = Math.min(1, Math.max(0, (camera.position.y - 60) / 240));
  renderer.toneMappingExposure = env.state.exposure * (1 + 0.15 * up * up * (3 - 2 * up)) * (1 + (zone === 'jz' ? 1 : -0.3) * indoor); // 西洋楼的屋子四面有窗，往下压；正大光明殿只有一面透光，人进去瞳孔要放大
  env.setIndoor(indoor, zone === 'jz' ? -0.14 : 0.08);
  zdEye.value = 0.45 + 0.55 * indoor;
  if (pipeline.gtao) pipeline.gtao.blendIntensity = 0.92 - (zone === 'jz' ? 0.5 * indoor : 0); // 正大光明殿的明暗在材质里已经算过，再叠一层，摆件背后的墙上会起一圈噪点
  // 高空俯瞰时画面最重：离地三百米以上，环境光遮蔽到处都已收成零，整道工序省掉；湖面倒影只剩一点色块，隔帧数加倍
  if (pipeline.gtao) pipeline.gtao.enabled = camera.position.y < 300;
  reflection.every = pipeline.q.reflectEvery * (camera.position.y > 120 ? 2 : 1);
  // 罩住整个景区的那张阴影：画一遍就是把整片景区再画一遍，复原途中隔十几帧才画一次
  if (farDirty && (!anim || frameNo % 14 === 0)) {
    env.sunFar.shadow.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
    farDirty = false;
  }
  if (zone === 'jz') reflection.render(camera, J.waterY, force); // 湖水今天也在
  else if (zone === 'fu') reflection.render(camera, F.waterY, force);
  else if (zone === 'cy') reflection.render(camera, CY.waterY, force);
  else if (zone === 'xb') reflection.render(camera, XB.waterY, force);
  else if (zone === 'xn') reflection.render(camera, XN.waterY, force);
  else if (zone === 'sw') reflection.render(camera, SWL.waterY, force);
  else if (zone === 'qc') reflection.render(camera, QCL.waterY, force);
  else if (fountain.fill > 0.001) reflection.render(camera, fountain.waterY, force);
  else reflection.off();
  arrange(camera, pipeline.sceneRT.height);
  pipeline.render(t);
}

// ---------- 复原进度：整个世界唯一的"时间"变量 ----------
let progress = -1;
let shadowDirty = true;
let farDirty = true;
function setProgress(p) {
  p = Math.max(0, Math.min(1, p));
  if (p === progress) return;
  progress = p;
  shared.uRestore.value = p;
  shared.uWeather.value = 1 - Math.min(1, p * 1.25);
  env.setProgress(p);
  ground.setProgress(p);
  pieces.setProgress(p);
  fountain.setProgress(p);
  vegetation.setProgress(p);
  if (jz) jz.setProgress(p);
  if (fu) fu.setProgress(p);
  if (cy) cy.setProgress(p);
  if (xb) xb.setProgress(p);
  if (xn) xn.setProgress(p);
  if (sw) sw.setProgress(p);
  if (qc) qc.setProgress(p);
  shadowDirty = true;
  farDirty = true;
}
const refresh = (rebake = false) => {
  if (rebake) env.prebake();
  const p = progress;
  progress = -1;
  setProgress(p);
};

// 播放：让进度匀滑地走到目标值（seconds 为走完全程所需时间）
let anim = null;
function play(target = 1, seconds = 22) {
  if (Math.abs(target - progress) < 1e-4) return;
  anim = { from: progress, to: target, t: 0, dur: Math.max(0.5, seconds * Math.abs(target - progress)) };
}

// 运行时的帧率看护：启动测速只是估计（在后台标签页里还会偏快），真实帧率持续偏低就自动降一档
const guard = { n: 0, sum: 0, downs: 0, manual: false, hold: 0 };

// 显卡画一帧的真实耗时：连画几帧再强制同步（读回一个像素）。不受浏览器给页面限速的影响
const syncPixel = new Uint8Array(4);
function gpuFrameMs(frames = 4, rounds = 2) {
  const gl = renderer.getContext();
  let ms = Infinity;
  for (let round = 0; round < rounds; round++) {
    const t0 = performance.now();
    for (let i = 0; i < frames; i++) renderFrame(i * 0.016);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, syncPixel);
    ms = Math.min(ms, (performance.now() - t0) / frames);
  }
  return ms;
}

function setQuality(name, remember = false) {
  if (!QUALITY[name]) return;
  if (remember) guard.manual = true;
  pipeline.setQuality(name);
  applyReflectionQuality();
  vegetation.setDetail(pipeline.qualityName);
  env.setShadowSize(pipeline.q.shadow);
  refresh();
  ui.setQualityLabel(name);
  if (remember) {
    try {
      localStorage.setItem('ymy-quality', name);
    } catch (e) {
      /* 隐私模式下存不了，无妨 */
    }
  }
}

// 镜头正看着哪一带：东院（大水法）、西院（海晏堂）、再往西（方外观、五竹亭、养雀笼）
function regionOf() {
  if (zone === 'jz') return jzRegion(controls.target.x, controls.target.z);
  if (zone === 'fu') return fuRegion(controls.target.x, controls.target.z);
  if (zone === 'cy') return cyRegion(controls.target.x, controls.target.z);
  if (zone === 'xb') return xbRegion(controls.target.x, controls.target.z);
  if (zone === 'xn') return xnRegion(controls.target.x, controls.target.z);
  if (zone === 'sw') return swRegion(controls.target.x, controls.target.z);
  if (zone === 'qc') return qcRegion(controls.target.x, controls.target.z);
  const x = controls.target.x;
  return x > 70 ? 'xf' : x < L.court.x0 - 5 ? 'far' : x < L.hytWest ? 'mid' : x < -58 ? 'west' : 'east';
}

/** 中轴景区里的四组：正大光明、九州清晏，两侧的勤政亲贤、长春仙馆 */
function jzRegion(x, z) {
  if (inBox(J.cc, x, z)) return 'jzcc';
  if (inBox(J.qz, x, z)) return 'jzqz';
  if (inBox(J.dtBox, x, z)) return 'jzdt';
  if (inBox(J.dg, x, z)) return 'jzdg';
  // 后湖一圈：湖面和八座岛（九州清晏岛本身除外）
  const I = J.island;
  if (inBox(J.hh, x, z) && !(x > I.x0 - 15 && x < I.x1 + 15 && z > I.z0 - 2)) return 'jzhh';
  return z > 1085 ? 'jz1' : 'jz2';
}

/** 福海景区：湖心的蓬岛瑶台、东北角的方壶胜境，其余算福海 */
function fuRegion(x, z) {
  if (inBox(F.pd, x, z)) return 'fupd';
  if (inBox(F.fh, x, z)) return 'fufh';
  return 'fu';
}

/** 长春园景区：含经堂、海岳开襟、宫门澹怀堂、法慧寺，其余算长春园 */
function cyRegion(x, z) {
  if (inBox(CY.hj, x, z)) return 'cyhj';
  if (inBox(CY.hy, x, z)) return 'cyhy';
  if (inBox(CY.gm, x, z)) return 'cygm';
  if (inBox(CY.fh, x, z)) return 'cyfh';
  return 'cy';
}

// 西部各处的阴影范围：照各自的框算（框的中心、半个对角线再放宽一点）
env.addShadowFocus(Object.fromEntries(Object.entries(XB.boxes).map(([k, b]) => [k, [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, Math.max(70, Math.hypot(b.x1 - b.x0, b.z1 - b.z0) * 0.55)]])));
/** 圆明园西部景区：镜头注视点落在哪一处的框里（XB.boxes），都不在就算"西部" */
function xbRegion(x, z) {
  for (const [key, b] of Object.entries(XB.boxes)) if (inBox(b, x, z)) return key;
  return 'xb';
}
env.addShadowFocus(Object.fromEntries(Object.entries(XN.boxes).map(([k, b]) => [k, [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, Math.max(70, Math.hypot(b.x1 - b.x0, b.z1 - b.z0) * 0.55)]])));
/** 圆明园北部景区：同上（XN.boxes），都不在就算"北部" */
function xnRegion(x, z) {
  for (const [key, b] of Object.entries(XN.boxes)) if (inBox(b, x, z)) return key;
  return 'xn';
}
env.addShadowFocus(Object.fromEntries(Object.entries(SWL.boxes).map(([k, b]) => [k, [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, Math.max(70, Math.hypot(b.x1 - b.x0, b.z1 - b.z0) * 0.55)]])));
/** 舍卫城一带：同上（SWL.boxes），都不在就算"舍卫城一带" */
function swRegion(x, z) {
  for (const [key, b] of Object.entries(SWL.boxes)) if (inBox(b, x, z)) return key;
  return 'sw';
}
env.addShadowFocus(Object.fromEntries(Object.entries(QCL.boxes).map(([k, b]) => [k, [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, Math.max(70, Math.hypot(b.x1 - b.x0, b.z1 - b.z0) * 0.55)]])));
/** 绮春园：同上（QCL.boxes），都不在就算"绮春园" */
function qcRegion(x, z) {
  for (const [key, b] of Object.entries(QCL.boxes)) if (inBox(b, x, z)) return key;
  return 'qc';
}

// ---------- 景区之间：不飞，转场 ----------
// 各景区地面的范围（罩住整个景区的阴影图照它对准）
const PATCHES = { xyl: { x0: -430, x1: 470, z0: -140, z1: 160 }, jz: J.patch, fu: F.patch, cy: CY.patch, xb: XB.patch, xn: XN.patch, sw: SWL.patch, qc: QCL.patch };
const elCut = document.getElementById('cut');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function setZone(z) {
  zone = z;
  zoneA.visible = z === 'xyl';
  if (jz) jz.group.visible = z === 'jz';
  if (fu) fu.group.visible = z === 'fu';
  if (cy) cy.group.visible = z === 'cy';
  if (xb) xb.group.visible = z === 'xb';
  if (xn) xn.group.visible = z === 'xn';
  if (sw) sw.group.visible = z === 'sw';
  if (qc) qc.group.visible = z === 'qc';
  env.focusFar(PATCHES[z] || PATCHES.xyl);
  shadowDirty = true;
  farDirty = true;
}
// ---------- 中式景区：着色器提前准备 ----------
// 第一次切到一个中式景区，除了搭建，还要编译这一片用到的着色器（第一次打开、没有缓存时要一秒上下）。尽量挪到用户看不见、
// 或者主线程正忙着别的时候去：
//   · 页面空闲时，先把构件系统的每种材质编译好（prewarmShaders）—— 三个中式景区共用
//   · 搭建途中，地面、水面一搭好就开始编译它们的着色器；构件合批完，剩下的（荷塘之类）也开始编译，和种树同时进行

/** 编译 group 里各物体的着色器（并行，不等）：按它们将来所在的主场景的灯光、往场景渲染目标上画的设置编译 */
function compileGroup(group) {
  renderer.setRenderTarget(pipeline.sceneRT);
  const job = renderer.compileAsync(group, camera, scene).catch(() => {});
  renderer.setRenderTarget(null);
  return job;
}
/**
 * 等显卡上所有着色器程序都编译完，再把各程序的变量位置先问好：每个程序头一次用时要向显卡进程同步问一次，
 * 同步就得等前面排着的活都干完 —— 趁现在队列空着问，别夹在头一帧几千个缓冲区的上传当中一问一等
 */
async function programsReady(limitMs = 15000) {
  const t0 = performance.now();
  while (renderer.info.programs.some((p) => !p.isReady()) && performance.now() - t0 < limitMs) await wait(10);
  for (const p of renderer.info.programs) if (p.isReady()) p.getUniforms();
}
/** group 里有没有物体的材质还没编译过（那就得整组再编译一遍） */
function uncompiled(group) {
  let miss = false;
  group.traverse((o) => {
    if (!miss && o.isMesh && o.material && !renderer.properties.get(o.material).currentProgram) miss = true;
  });
  return miss;
}

const shaderWarm = { started: false, done: false, ms: 0 };
/**
 * 页面空闲时编译构件系统每种材质的着色器：每种材质一个最小的实例化网格（和构件系统里的一批一样：实例化、带每实例颜色、
 * 接收阴影），几种一批交给显卡并行编译，编完一批再交下一批（不和西洋楼这边的画面抢显卡）。都编完以后把各程序的变量位置问好
 * —— 切到中式景区时这些就都不用再等了。西洋楼已经用着的材质不会重编（实测第一次切到长春园时要现编的着色器程序从九个减到五个，剩下的是地面、水面、荷塘这些各景区自己的）
 */
function prewarmShaders() {
  if (shaderWarm.started) return;
  shaderWarm.started = true;
  const t0 = performance.now();
  const geo = new THREE.BoxGeometry(0.01, 0.01, 0.01);
  geo.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count), 1));
  geo.setAttribute('aFx', new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
  const group = new THREE.Group();
  const meshes = Object.values(materials)
    .filter((m) => m && m.isMaterial)
    .map((m) => {
      const im = new THREE.InstancedMesh(geo, m, 1);
      im.setColorAt(0, new THREE.Color(1, 1, 1));
      im.receiveShadow = true;
      group.add(im);
      return im;
    });
  const chunks = [];
  for (let k = 0; k < meshes.length; k += 6) chunks.push(meshes.slice(k, k + 6));
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 100));
  const next = () => {
    const part = chunks.shift();
    if (!part) {
      for (const m of meshes) renderer.properties.get(m.material).currentProgram?.getUniforms();
      geo.dispose();
      shaderWarm.done = true;
      shaderWarm.ms = Math.round(performance.now() - t0);
      return;
    }
    const sub = new THREE.Group();
    for (const m of part) sub.add(m);
    compileGroup(sub).then(() => {
      for (const m of part) group.add(m);
      idle(next, { timeout: 1500 });
    });
  };
  idle(next, { timeout: 1500 });
}

// 三个中式景区第一次切过去时才搭。搭的时候地面遮罩在后台线程里同时拼（见 world/jz/maskwork.js），
// 拼好了才把整组放进场景；同一个景区同时被要了两次（比如转场途中又点了一下），等的是同一份
const building = {};
/** 让出一下主线程（搭景区时每搭完一步调一次）：浏览器趁这个空当把黑幕画出来、把后台线程的回话收下。用消息通道，页面在后台时也不会被限速 */
const breathe = () =>
  new Promise((r) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = () => r();
    ch.port2.postMessage(0);
  });
function ensureZone(key, label, build, hide) {
  if (building[key]) return building[key];
  building[key] = (async () => {
    const t0 = performance.now();
    // 搭建途中的两个节点（见各景区的 index.js）：地面、水面搭好 → 先编译它们；构件合批完 → 剩下的也先编译（和种树同时进行）
    const hooks = { ground: compileGroup, batches: compileGroup, breathe };
    const z = await build({ textures, materials, mainGround: ground, vegetation, fountain, hooks });
    const tw = performance.now();
    z.stats.ms.搭建合计 = Math.round(tw - t0);
    await z.ready;
    z.stats.ms.等地面 = Math.round(performance.now() - tw);
    renderer.initTexture(z.ground.uniforms.uGMask.value); // 地面遮罩先交给显卡（等编译的这一会儿它在后台上传、做 mipmap）
    scene.add(z.group);
    reflection.hide(z.water, z.ground.meadow, ...(z.follow || []));
    reflection.watch(camera, z.water);
    z.pieces.noMirror([...z.small, ...(z.inland || [])]);
    z.setProgress(progress);
    zoneA.visible = false;
    for (const other of hide()) if (other) other.group.visible = false;
    const tc = performance.now();
    // 只编译这一组（以前是整个场景再过一遍，西洋楼那几千个物体每次都要重新算一遍参数）
    if (uncompiled(z.group)) compileGroup(z.group);
    await programsReady();
    z.setProgress(progress); // 编译的这一会儿复原进度可能动过
    z.stats.ms.着色器预热 = shaderWarm.done ? shaderWarm.ms : '未完';
    console.info(`[圆明园] ${label}`, JSON.stringify(z.stats), '编译', Math.round(performance.now() - tc), 'ms 合计', Math.round(performance.now() - t0), 'ms');
    return z;
  })();
  return building[key];
}
const others = () => [jz, fu, cy, xb, xn, sw, qc]; // 新搭好的一片出场时，别的几片都藏起来
async function ensureFu() {
  if (!fu) fu = await ensureZone('fu', '福海景区', buildFu, others);
}
async function ensureCy() {
  if (!cy) cy = await ensureZone('cy', '长春园景区', buildCy, others);
}
async function ensureJz() {
  if (!jz) jz = await ensureZone('jz', '中轴景区', buildJz, others);
}
async function ensureXb() {
  if (!xb) xb = await ensureZone('xb', '圆明园西部景区', buildXb, others);
}
async function ensureXn() {
  if (!xn) xn = await ensureZone('xn', '圆明园北部景区', buildXn, others);
}
async function ensureSw() {
  if (!sw) sw = await ensureZone('sw', '舍卫城一带', buildSw, others);
}
async function ensureQc() {
  if (!qc) qc = await ensureZone('qc', '绮春园', buildQc, others);
}
let cutting = false;
// 转场的黑幕全盖住画面时不画（见 frame）：画了也看不见，省下来的工夫给搭景区、编译着色器
let cutHide = false;
// 等下一帧画完；页面在后台时浏览器不给帧，最多等四分之一秒
const nextFrame = () => new Promise((r) => {
  requestAnimationFrame(() => r());
  setTimeout(r, 250);
});
async function goView(id) {
  const v = VIEWS.find((x) => x.id === id);
  if (!v || cutting) return;
  entering = null;
  const vz = v.zone || 'xyl';
  if (vz === zone) return director.goView(id, progress);
  cutting = true;
  const fresh = (vz === 'jz' && !jz) || (vz === 'fu' && !fu) || (vz === 'cy' && !cy) || (vz === 'xb' && !xb) || (vz === 'xn' && !xn) || (vz === 'sw' && !sw) || (vz === 'qc' && !qc); // 这一片还没搭过
  if (elCut) {
    elCut.textContent = vz === 'jz' && !jz ? '正在搭建 · 九州清晏' : vz === 'fu' && !fu ? '正在搭建 · 福海' : vz === 'cy' && !cy ? '正在搭建 · 长春园' : vz === 'xb' && !xb ? '正在搭建 · 圆明园西部' : vz === 'xn' && !xn ? '正在搭建 · 圆明园北部' : vz === 'sw' && !sw ? '正在搭建 · 舍卫城一带' : vz === 'qc' && !qc ? '正在搭建 · 绮春园' : '';
    elCut.classList.add('on');
    // 要现搭的景区：黑幕的淡入一开始就动手搭（淡入是浏览器合成线程上的动画，主线程忙着它照样走完）；已经搭好的照常等黑幕盖严
    if (elCut.textContent) {
      await nextFrame();
      await nextFrame();
    } else await wait(380);
    cutHide = true;
  }
  if (vz === 'jz') await ensureJz();
  if (vz === 'fu') await ensureFu();
  if (vz === 'cy') await ensureCy();
  if (vz === 'xb') await ensureXb();
  if (vz === 'xn') await ensureXn();
  if (vz === 'sw') await ensureSw();
  if (vz === 'qc') await ensureQc();
  setZone(vz);
  director.goView(id, progress);
  director.finish();
  controls.update();
  renderer.shadowMap.needsUpdate = true;
  cutHide = false;
  if (fresh && elCut) {
    // 黑幕撤掉之前先在幕后画一帧，并等显卡画完：新景区的头一帧显卡那边还要上传几百批几何体、地面遮罩，头一回画阴影
    // （这台机器上零点几秒）。不等浏览器给帧 —— 页面被遮住时浏览器给帧给得很慢，那一卡会漏到黑幕撤掉以后。搭过的景区不用
    step();
    const gl = renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, syncPixel);
  }
  if (elCut) elCut.classList.remove('on');
  cutting = false;
}

// ---------- 进屋 / 出来 ----------
// 做了室内的几座楼（见 core/halls.js）：黑一下就站到正厅里，再点一下回到进屋之前的地方。楼还没复原就先复原，播完自己进去
let room = null; // 点按钮进来的：{ hall, back: 进屋之前的镜头 }
let entering = null; // 等复原播完要进的那座楼
async function behindCut(text, move) {
  cutting = true;
  if (elCut) {
    elCut.textContent = text;
    elCut.classList.add('on');
    await wait(380);
  }
  move();
  // 幕后先画一帧等显卡画完：头一回进一座楼，要拍窗外的景、编译室内的着色器。
  // 不能先单独调 controls.update()：步行的距离限制要等这一帧里 roam.update 才换上，早一步就按俯瞰的把镜头推到两米外、穿出墙去
  step();
  const gl = renderer.getContext();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, syncPixel);
  if (elCut) elCut.classList.remove('on');
  cutting = false;
}
function goIn(hall) {
  entering = null;
  if (cutting) return;
  behindCut(hall.name, () => {
    room = { hall, back: roam.pose() };
    roam.stand(hall.pos, hall.tgt);
  });
}
function toggleRoom() {
  if (cutting || entering) return;
  if (room) {
    behindCut('', () => {
      roam.restore(room.back);
      room = null;
    });
    return;
  }
  const hall = indoorPieces() && hallNear(camera, controls.target, indoorPieces().rooms);
  if (!hall) return;
  if (progress >= 1) goIn(hall);
  else {
    entering = hall;
    play(1, 9);
  }
}
/** 按钮该是什么样：null = 这里没有能进的楼 */
function door() {
  if (room) return 'out';
  if (entering) return 'wait';
  if (!indoorPieces() || anim || director.tween) return null;
  return hallNear(camera, controls.target, indoorPieces().rooms)?.name ?? null;
}
/** 上楼 / 下楼（键盘上是 E / Q；手机没有键盘，靠这两个按钮）：现在能不能上、能不能下 */
const floors = () => (roam.walk && progress >= 1 && !anim ? floorsAt(camera, indoorPieces()?.halls ?? []) : null);
function changeFloor(dir) {
  const pos = !cutting && floors()?.[dir];
  if (!pos) return;
  const look = controls.target.clone().sub(camera.position);
  behindCut('', () => roam.stand(pos, new THREE.Vector3(...pos).add(look).toArray()));
}

const ui = createUI({
  door,
  toggleRoom,
  floors,
  changeFloor,
  progress: () => progress,
  playing: () => (anim ? Math.sign(anim.to - anim.from) : 0),
  toggle() {
    entering = null;
    // 人在哪个院子，镜头就走哪个院子的复原运镜
    // 步行中不接管：人站在哪儿，就在哪儿看着它复原
    if (!roam.walk) director.takeOver(regionOf());
    if (anim ? anim.to > anim.from : progress >= 0.5) play(0, 14);
    else play(1, 22);
  },
  scrub(p) {
    entering = null;
    anim = null;
    env.timeWarp = 0;
    setProgress(p);
  },
  goView,
  zone: () => zone,
  region: regionOf,
  high: () => camera.position.y > 120,
  flyTo: (pos, tgt) => {
    entering = null;
    director.flyTo(pos, tgt);
  },
  flying: () => !!director.tween || cutting,
  target: () => controls.target,
  setQuality,
  toggleSound: () => ambience.toggle(),
  toggleWalk: () => roam.toggle(),
});
// 自由漫游：点哪去哪、步行、键盘平移（见 core/roam.js）
const zoneGround = () => (zone === 'jz' ? jz : zone === 'fu' ? fu : zone === 'cy' ? cy : zone === 'xb' ? xb : zone === 'xn' ? xn : zone === 'sw' ? sw : zone === 'qc' ? qc : null)?.ground || ground;
const roam = new Roam({ camera, controls, director, renderer, pipeline, canvas, groundY: (x, z) => zoneGround().groundY(x, z), onMode: (walk) => ui.setWalk(walk) });

function resize() {
  pipeline.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

// ---------- 启动：先把今天的遗址画出来 ----------
// 复原之后才用得上的东西 —— 其余几档天色、水面与喷泉的着色器 —— 不在这里准备，
// 等画面出来以后趁片头淡出的那一会儿在后台补上（见下面的 warmUp）。这样能早一秒多看到画面。
stage('界面');
await say('点亮天光');
await textures.ready;
stage('等贴图');
setQuality(initialQ);
director.update(0, 0);
controls.update();
// 着色器：全场几十个程序一次交给显卡驱动并行编译，编译期间主线程空着（片头的进度条照常走）。
// 逐个同步编译的话，第一次打开要在这里卡上好几秒到十几秒 —— 这是整个启动里最慢的一步。
// 编译的是"画到离屏缓冲"的那一套，所以先把渲染目标切过去，程序的参数才对得上。
if (!FLAGS.has('sync')) {
  try {
    const quad = new THREE.Scene();
    const plane = new THREE.PlaneGeometry(2, 2);
    for (const m of pipeline.passMaterials()) quad.add(new THREE.Mesh(plane, m));
    renderer.setRenderTarget(pipeline.sceneRT);
    const a = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(pipeline.composer.renderTarget1);
    const b = renderer.compileAsync(quad, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
    renderer.setRenderTarget(null);
    await Promise.all([a, b]);
    plane.dispose();
  } catch (e) {
    console.warn('[圆明园] 并行编译着色器失败，改为逐个编译', e);
    renderer.setRenderTarget(null);
  }
}
stage('编译着色器');
renderer.shadowMap.needsUpdate = true;
renderFrame(0, true);
renderer.getContext().readPixels(0, 0, 1, 1, renderer.getContext().RGBA, renderer.getContext().UNSIGNED_BYTE, syncPixel);
stage('第一帧');
boot.total = Math.round(performance.now() - boot.t0);
boot.threadedTextures = textures.threaded;
console.info('[圆明园] 启动耗时', JSON.stringify(boot.stages), '合计', boot.total, 'ms');
// 中式景区地面遮罩的后台线程先开好（第一次切景区时用）
warmMaskWorker();

// 西洋楼的天色、着色器都预热好以后，空闲时先把三个中式景区的岸线图交给后台线程算好（主线程上每片只是画一张画布）：
// 第一次切过去时省掉这一步。用户已经切过去的景区不用再算
function prefetchZones() {
  const zones = [[J, () => jz], [F, () => fu], [CY, () => cy], [XB, () => xb], [XN, () => xn], [SWL, () => sw], [QCL, () => qc]];
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
  const next = () => {
    const z = zones.shift();
    if (!z) return;
    const [Z, built] = z;
    if (!built()) prefetchLand({ patch: Z.patch, waters: Z.waters, lands: Z.lands });
    idle(next, { timeout: 2000 });
  };
  idle(next, { timeout: 2000 });
}

// 后台预热：每帧补烘一档天色；都烘完后，把盛世状态离屏画一帧，让水面、喷泉的着色器提前编译好，复原途中就不会卡。
// 顺便量一下这台机器画一帧盛世要多久：够快就升到"精细"。
const warm = { done: false, frameMs: 0 };
function warmUp() {
  if (env.bakeNext()) {
    env.setProgress(progress);
    return;
  }
  const t0 = performance.now();
  const p = progress;
  setProgress(1);
  renderer.shadowMap.needsUpdate = true;
  renderFrame(0, true);
  renderer.getContext().readPixels(0, 0, 1, 1, renderer.getContext().RGBA, renderer.getContext().UNSIGNED_BYTE, syncPixel);
  let upgrade = false;
  if (!savedQ && !guard.manual && pipeline.qualityName === 'medium') {
    warm.frameMs = gpuFrameMs(3, 1);
    upgrade = warm.frameMs < 10;
  }
  setProgress(p);
  warm.done = true;
  prefetchZones();
  prewarmShaders();
  boot.warm = Math.round(performance.now() - t0);
  if (upgrade) {
    console.info(`[圆明园] 盛世每帧 ${warm.frameMs.toFixed(1)}ms，画质升为：${QUALITY.high.label}`);
    setQuality('high');
  }
}

let lastT = performance.now();
let elapsed = 0;
let frameNo = 0;
let shadowMode = 'east';
const sharp = { n: 0, sum: 0 };
function frame() {
  if (cutHide) lastT = performance.now();
  else step();
  requestAnimationFrame(frame);
}
/** 阴影对准镜头正在看的院子；升到高处俯瞰时放宽到两院 */
function aimShadow() {
  const tx = controls.target.x;
  const high = camera.position.y > 34;
  const mode = zone === 'jz'
    ? camera.position.y > 60 ? 'jzAll' : jzRegion(controls.target.x, controls.target.z)
    : zone === 'fu'
    ? camera.position.y > 60 ? 'fuAll' : fuRegion(controls.target.x, controls.target.z)
    : zone === 'cy'
    ? camera.position.y > 60 ? 'cyAll' : cyRegion(controls.target.x, controls.target.z)
    : zone === 'xb'
    ? camera.position.y > 60 ? 'xbAll' : xbRegion(controls.target.x, controls.target.z)
    : zone === 'xn'
    ? camera.position.y > 60 ? 'xnAll' : xnRegion(controls.target.x, controls.target.z)
    : zone === 'sw'
    ? camera.position.y > 60 ? 'swAll' : swRegion(controls.target.x, controls.target.z)
    : zone === 'qc'
    ? camera.position.y > 60 ? 'qcAll' : qcRegion(controls.target.x, controls.target.z)
    : camera.position.y > 120
    ? 'all'
    : high
    ? tx > 90 ? 'wideE' : tx < -176 ? 'wideW' : tx > -146 ? 'wide' : shadowMode.startsWith('wide') ? shadowMode : tx < -161 ? 'wideW' : 'wide'
    : tx > 205 ? 'fh' : tx > 80 ? 'xfs' : tx < -337 ? (controls.target.z < 2.5 ? 'mz' : 'xq') : tx < -238 && tx > -329 ? 'mid' : tx > -226 && tx < -72 ? 'west' : tx > -56 && tx < 70 ? 'east' : shadowMode === 'fh' || shadowMode === 'xfs' ? (tx > 75 ? shadowMode : 'east') : shadowMode.startsWith('wide') || shadowMode === 'all' ? (tx < -232 ? 'mid' : tx < -64 ? 'west' : 'east') : shadowMode === 'xq' || shadowMode === 'mz' ? (tx < -329 ? shadowMode : 'mid') : shadowMode;
  if (mode !== shadowMode) {
    shadowMode = mode;
    if (env.focusShadow(mode)) shadowDirty = true;
  }
}
/** 一帧：推进时间、运镜、阴影，画一帧 */
function step() {
  const now = performance.now();
  const rawMs = now - lastT;
  const dt = Math.min(rawMs / 1000, 0.1);
  lastT = now;
  elapsed += dt;
  frameNo++;
  if (!warm.done && frameNo > 4 && !anim) warmUp();
  // 精细画质的像素预算在高分屏上铺不满屏幕（画面是放大出来的，略软）。显卡有余力 —— 稳在每秒六十帧 —— 就一步步往原生分辨率上提；
  // 掉到三十帧以下再退回来。核显带不动精细画质的，这一段不会起作用
  if (pipeline.qualityName === 'high' && frameNo > 90 && rawMs < 250 && !document.hidden && !anim) {
    sharp.n++;
    sharp.sum += rawMs;
    if (sharp.n >= 90) {
      const avg = sharp.sum / sharp.n;
      sharp.n = 0;
      sharp.sum = 0;
      const native = pipeline.width * pipeline.height * (window.devicePixelRatio || 1) ** 2;
      if (avg < 20 && pipeline.q.maxPixels * pipeline.boost < native && pipeline.boost < 2.2) {
        pipeline.boost = Math.min(2.2, pipeline.boost * 1.3);
        resize();
      } else if (avg > 34 && pipeline.boost > 1) {
        pipeline.boost = Math.max(1, pipeline.boost / 1.3);
        resize();
      }
    }
  }
  // 超过 250ms 的帧是浏览器在后台限速，不算数
  if (guard.hold > 0) guard.hold--;
  else if (frameNo > 40 && rawMs < 250 && !document.hidden && !guard.manual && guard.downs < 2) {
    guard.n++;
    guard.sum += rawMs;
    if (guard.n >= 50) {
      const avg = guard.sum / guard.n;
      guard.n = 0;
      guard.sum = 0;
      const next = pipeline.qualityName === 'high' ? 'medium' : pipeline.qualityName === 'medium' ? 'low' : null;
      if (avg > 55 && next) {
        // 帧与帧隔得久，不一定是显卡慢：窗口被别的窗口遮住时，浏览器也会主动给页面限速。
        // 所以降档之前真画几帧量一量 —— 确实慢才降，否则过一阵再看
        const ms = gpuFrameMs(3, 2); // 两轮取快的：单独一轮里可能正好赶上重画阴影
        if (ms > 48) {
          guard.downs++;
          console.info(`[圆明园] 实际每帧 ${ms.toFixed(0)}ms，画质自动降为：${QUALITY[next].label}`);
          setQuality(next);
        } else {
          guard.hold = 600;
        }
      }
    }
  }
  shared.uTime.value = elapsed;
  if (anim) {
    anim.t += dt;
    const k = Math.min(1, anim.t / anim.dur);
    setProgress(anim.from + (anim.to - anim.from) * (k * k * (3 - 2 * k)));
    // 时光倒流时云飞快地退行
    env.timeWarp = (anim.to > anim.from ? -1 : 1) * 40 * Math.sin(Math.PI * k);
    if (k >= 1) {
      anim = null;
      env.timeWarp = 0;
      shadowDirty = true;
      if (entering) goIn(entering);
    }
  }
  director.update(dt, progress);
  roam.update(dt);
  if (room && (!roam.walk || !indoorPieces() || !inHall(room.hall, camera, indoorPieces().rooms))) room = null; // 自己走出去、升空、飞走了
  const fov = room ? hallFov(room.hall, camera.aspect, FOV) : FOV;
  if (camera.fov !== fov) {
    camera.fov = cutting || Math.abs(camera.fov - fov) < 0.05 ? fov : camera.fov + (fov - camera.fov) * Math.min(1, dt * 4); // 黑幕后面直接换，自己走出门的慢慢收回来
    camera.updateProjectionMatrix();
  }
  controls.update();
  env.update(dt);
  fountain.update(pipeline.height * pipeline.dpr);
  ambience.update(progress, zone === 'xyl' ? fountain.flow : 0);
  // 1860 年前后：画面泛起火光
  const fire = Math.exp(-Math.pow((progress - 0.53) / 0.075, 2));
  pipeline.gradeUniforms.uFlash.value.set(1.0, 0.4, 0.1, fire * 0.34);
  aimShadow();
  // 阴影贴图重画很贵：播放途中每三帧画一次，停下后补一次精确的
  if (shadowDirty && (!anim || frameNo % 3 === 0)) {
    renderer.shadowMap.needsUpdate = true;
    shadowDirty = false;
  }
  renderFrame(elapsed);
  ui.update(camera, pipeline.width, pipeline.height);
  if (frameNo === 3) ui.ready();
}
frame();

// 调试入口
window.__app = {
  goView, ensureJz, ensureFu, ensureCy, ensureXb, ensureXn, ensureSw, ensureQc, setZone, prefetchZones, prewarmShaders, shaderWarm,
  get jz() {
    return jz;
  },
  get fu() {
    return fu;
  },
  get cy() {
    return cy;
  },
  get xb() {
    return xb;
  },
  get xn() {
    return xn;
  },
  get sw() {
    return sw;
  },
  get qc() {
    return qc;
  },
  get zone() {
    return zone;
  },
  boot, lods, THREE, renderer, scene, camera, controls, pipeline, env, reflection, renderFrame, relief, shared, pieces, ground, materials, fountain, vegetation, director, roam, ui, setProgress, play, setQuality, refresh, aimShadow, step, ENV_KEYS,
  get progress() {
    return progress;
  },
  // 把相机摆到指定机位（调试 / 截图用）
  view(px, py, pz, tx, ty, tz) {
    director.auto = false;
    director.tween = null;
    camera.position.set(px, py, pz);
    controls.target.set(tx, ty, tz);
    controls.update();
  },
  // 预览面板截图有时只截到左上角四分之一：把画面缩到一半即可截到全貌
  half(on = true) {
    document.body.style.transformOrigin = '0 0';
    document.body.style.transform = on ? 'scale(0.5)' : '';
  },
};
installDebug(window.__app);
if (import.meta.env.DEV) {
  installShot(window.__app);
  installFlightTest(window.__app, {
    VIEWS,
    SPOT_FLIGHTS,
    inBox,
    zones: { xyl: { patch: PATCHES.xyl, ensure: async () => {}, get: () => ({ group: zoneA, ground }) }, jz: { patch: J.patch, ensure: ensureJz, get: () => jz }, fu: { patch: F.patch, ensure: ensureFu, get: () => fu }, cy: { patch: CY.patch, ensure: ensureCy, get: () => cy }, xb: { patch: XB.patch, ensure: ensureXb, get: () => xb }, xn: { patch: XN.patch, ensure: ensureXn, get: () => xn }, sw: { patch: SWL.patch, ensure: ensureSw, get: () => sw }, qc: { patch: QCL.patch, ensure: ensureQc, get: () => qc } },
  });
}
