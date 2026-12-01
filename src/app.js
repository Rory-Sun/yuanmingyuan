import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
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
import { Pieces } from './world/pieces.js';
import { buildDashuifa } from './world/dashuifa.js';
import { buildTerrace } from './world/terrace.js';
import { buildYuanyingguan } from './world/yuanyingguan.js';
import { buildWaterworks } from './world/waterworks.js';
import { buildGuanshuifa } from './world/guanshuifa.js';
import { buildGarden } from './world/garden.js';
import { buildEnclosure } from './world/enclosure.js';
import { Fountain, setupFountain } from './world/fountain.js';
import { createVegetation } from './world/vegetation.js';
import { createUI } from './ui.js';
import { installDebug, installShot } from './debug.js';

// 启动各阶段的耗时（毫秒）：控制台里看 __app.boot
const boot = { t0: performance.now(), last: performance.now(), stages: {} };
const stage = (name) => {
  const now = performance.now();
  boot.stages[name] = Math.round(now - boot.last);
  boot.last = now;
};

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
// 场景基本静止：阴影只在太阳或构件移动时重画，平时零开销
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.4, 2600);
camera.position.set(-17, 2.4, 25);

stage('上下文');
const pipeline = new Pipeline(renderer, scene, camera, 'medium');
stage('管线');
const env = new Environment(renderer, scene, pipeline);
const reflection = new PlanarReflection(renderer, scene);
const applyReflectionQuality = () => {
  reflection.scale = pipeline.q.reflect;
  reflection.every = pipeline.q.reflectEvery;
};
applyReflectionQuality();
stage('环境');
const textures = createTextures(renderer);
shared.uDetail.value = textures.stone;
shared.uPaintTex.value = textures.paint;
stage('渲染器');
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
controls.minDistance = 3;
controls.maxDistance = 260;
controls.zoomSpeed = 0.7;
const director = new Director(camera, controls);
const ambience = new Ambience();

// ---------- 搭建世界 ----------
stage('材质');
const ground = createGround(scene, textures);
const pieces = new Pieces({ groundY: ground.groundY, seed: 20241 });
pieces.zone('default', { cx: 0, cz: 10, rx: 30, rz: 20 });
const niche = buildDashuifa(pieces, scene, materials);
buildTerrace(pieces);
buildYuanyingguan(pieces);
const water = buildWaterworks(pieces);
buildGuanshuifa(pieces);
buildGarden(pieces);
buildEnclosure(pieces);
stage('搭建几何');
const stats = pieces.build(scene, materials);
relief.release();
stage('合批');
const fountain = new Fountain(scene, textures, camera, reflection);
const drops = setupFountain(fountain, water, niche);
const vegetation = createVegetation(scene, ground, ground.uniforms);
stage('喷泉与植被');
// 倒影里不画：天空（水面那里用环境贴图）、水面自己、贴在水面上的涟漪，
// 以及栏杆瓶柱之类不到一米的小构件 —— 它们占了全场四分之一的三角形，在晃动的倒影里却根本分辨不出
reflection.hide(env.sky, fountain.rings, vegetation.blades, ...fountain.surfaces.map((s) => s.mesh));
reflection.hide(...pieces.batches.filter((b) => Math.max(b.ref.half.x, b.ref.half.y, b.ref.half.z) < 0.5).map((b) => b.mesh));
console.info('[圆明园] 构件', JSON.stringify(stats), '喷泉', JSON.stringify(drops), '植被', JSON.stringify(vegetation.counts));

// 画一帧：池里有水之后先画水面的倒影，再画主画面
function renderFrame(t, force = false) {
  if (fountain.fill > 0.001) reflection.render(camera, fountain.waterY, force);
  else reflection.off();
  pipeline.render(t);
}

// ---------- 复原进度：整个世界唯一的"时间"变量 ----------
let progress = -1;
let shadowDirty = true;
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
  shadowDirty = true;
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

const ui = createUI({
  progress: () => progress,
  playing: () => (anim ? Math.sign(anim.to - anim.from) : 0),
  toggle() {
    director.takeOver();
    if (anim ? anim.to > anim.from : progress >= 0.5) play(0, 14);
    else play(1, 22);
  },
  scrub(p) {
    anim = null;
    env.timeWarp = 0;
    setProgress(p);
  },
  goView: (id) => director.goView(id, progress),
  flyTo: (pos, tgt) => director.flyTo(pos, tgt),
  setQuality,
  toggleSound: () => ambience.toggle(),
});

function resize() {
  pipeline.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

// ---------- 启动：预热着色器，按实测耗时选画质 ----------
// 把盛世状态先离屏画两帧，让所有材质提前编译好，避免复原途中卡顿；顺便量一下这台机器画一帧要多久。
function warmUpAndCalibrate() {
  const gl = renderer.getContext();
  const px = new Uint8Array(4);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  setProgress(1);
  stage('天空预烘焙');
  director.update(0, 1);
  controls.update();
  renderer.shadowMap.needsUpdate = true;
  renderFrame(0, true);
  sync();
  stage('编译着色器');
  renderFrame(0, true);
  sync();
  stage('第二帧');
  let saved = null;
  try {
    saved = localStorage.getItem('ymy-quality');
  } catch (e) {
    saved = null;
  }
  if (saved && QUALITY[saved]) setQuality(saved);
  else {
    // 量两轮取较快的一次：头几帧还在上传缓冲、编译着色器，不能作数
    const ms = gpuFrameMs(3, 2);
    // 这种慢镜头的漫游有二十五帧就够看：优先保住倒影、抗锯齿与光影，只有明显带不动才用"流畅"。
    // 选高了也不要紧，下面的帧率看护会按实际情况再降
    const pick = ms > 40 ? 'low' : ms < 9 ? 'high' : 'medium';
    console.info(`[圆明园] 实测每帧 ${ms.toFixed(1)}ms → 画质：${QUALITY[pick].label}`);
    stage('测速');
    setQuality(pick);
    stage('定画质');
  }
  setProgress(0.55);
  renderFrame(0);
  setProgress(0);
  director.update(0, 0);
  controls.update();
  renderer.shadowMap.needsUpdate = true;
}
stage('界面');
warmUpAndCalibrate();
stage('回到遗址');
boot.total = Math.round(performance.now() - boot.t0);
console.info('[圆明园] 启动耗时', JSON.stringify(boot.stages), '合计', boot.total, 'ms');

let lastT = performance.now();
let elapsed = 0;
let frameNo = 0;
function frame() {
  const now = performance.now();
  const rawMs = now - lastT;
  const dt = Math.min(rawMs / 1000, 0.1);
  lastT = now;
  elapsed += dt;
  frameNo++;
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
      if (avg > 45 && next) {
        // 帧与帧隔得久，不一定是显卡慢：窗口被别的窗口遮住时，浏览器也会主动给页面限速。
        // 所以降档之前真画几帧量一量 —— 确实慢才降，否则过一阵再看
        const ms = gpuFrameMs(3, 2); // 两轮取快的：单独一轮里可能正好赶上重画阴影
        if (ms > 36) {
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
    }
  }
  director.update(dt, progress);
  controls.update();
  env.update(dt);
  fountain.update(pipeline.height * pipeline.dpr);
  vegetation.update(camera);
  ambience.update(progress, fountain.flow);
  // 1860 年前后：画面泛起火光
  const fire = Math.exp(-Math.pow((progress - 0.53) / 0.075, 2));
  pipeline.gradeUniforms.uFlash.value.set(1.0, 0.4, 0.1, fire * 0.34);
  // 阴影贴图重画很贵：播放途中每三帧画一次，停下后补一次精确的
  if (shadowDirty && (!anim || frameNo % 3 === 0)) {
    renderer.shadowMap.needsUpdate = true;
    shadowDirty = false;
  }
  renderFrame(elapsed);
  ui.update(camera, pipeline.width, pipeline.height);
  if (frameNo === 3) ui.ready();
  requestAnimationFrame(frame);
}
frame();

// 调试入口
window.__app = {
  boot, THREE, renderer, scene, camera, controls, pipeline, env, reflection, renderFrame, relief, shared, pieces, ground, materials, fountain, vegetation, director, setProgress, play, setQuality, refresh, ENV_KEYS,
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
if (import.meta.env.DEV) installShot(window.__app);
