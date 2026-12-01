import * as THREE from 'three';
import { sunDirection } from './core/environment.js';

// 调试与校准工具：用数字而不是凭感觉调光。只在控制台 / 自动化测试里调用。
export function installDebug(app) {
  const { renderer, env, pipeline } = app;
  const probeRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType, depthBuffer: false });
  const probeCam = new THREE.PerspectiveCamera(4, 1, 1, 20000);
  const buf = new Float32Array(4 * 4 * 4);
  const dir = new THREE.Vector3();

  // 天空某个方向的线性亮度（已含环境贴图封顶；传入 clamp 可临时改封顶值）
  app.skyRadiance = (az, el, clamp = 1e6) => {
    const prevClamp = env.envUniforms.envClamp.value;
    env.envUniforms.envClamp.value = clamp;
    sunDirection(az, el, dir);
    probeCam.position.set(0, 2, 0);
    probeCam.lookAt(dir.x * 100, 2 + dir.y * 100, dir.z * 100);
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(probeRT);
    renderer.render(env.envScene, probeCam);
    renderer.readRenderTargetPixels(probeRT, 0, 0, 4, 4, buf);
    renderer.setRenderTarget(prev);
    env.envUniforms.envClamp.value = prevClamp;
    let r = 0;
    let g = 0;
    let b = 0;
    for (let i = 0; i < 16; i++) {
      r += buf[i * 4];
      g += buf[i * 4 + 1];
      b += buf[i * 4 + 2];
    }
    return [r / 16, g / 16, b / 16].map((v) => +v.toFixed(3));
  };

  // 场景 HDR 缓冲里某个屏幕区域的平均线性亮度（x、y、w、h 为 0..1 的比例，原点在左下）
  app.measure = (x = 0.4, y = 0.4, w = 0.2, h = 0.2) => {
    const rt = pipeline.sceneRT;
    const px = Math.floor(x * rt.width);
    const py = Math.floor(y * rt.height);
    const pw = Math.max(1, Math.min(64, Math.floor(w * rt.width)));
    const ph = Math.max(1, Math.min(64, Math.floor(h * rt.height)));
    const data = new Uint16Array(pw * ph * 4);
    renderer.readRenderTargetPixels(rt, px, py, pw, ph, data);
    let r = 0;
    let g = 0;
    let b = 0;
    const n = pw * ph;
    for (let i = 0; i < n; i++) {
      r += THREE.DataUtils.fromHalfFloat(data[i * 4]);
      g += THREE.DataUtils.fromHalfFloat(data[i * 4 + 1]);
      b += THREE.DataUtils.fromHalfFloat(data[i * 4 + 2]);
    }
    const lin = [r / n, g / n, b / n];
    const lum = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    return { lin: lin.map((v) => +v.toFixed(3)), lum: +lum.toFixed(3), exposed: +(lum * renderer.toneMappingExposure).toFixed(3) };
  };

  // 真实 GPU 耗时（不受浏览器 30/60 帧上限影响）：连续渲染 n 帧后强制同步
  app.bench = (n = 8) => {
    const gl = renderer.getContext();
    const px = new Uint8Array(4);
    app.renderFrame(0);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t0 = performance.now();
    for (let i = 0; i < n; i++) app.renderFrame(i * 0.016);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return +((performance.now() - t0) / n).toFixed(1);
  };

  // 实测帧率：连续采样若干帧
  app.fps = (frames = 60) =>
    new Promise((resolve) => {
      const times = [];
      let last = performance.now();
      const tick = () => {
        const now = performance.now();
        times.push(now - last);
        last = now;
        if (times.length >= frames) {
          times.sort((a, b) => a - b);
          const avg = times.reduce((a, b) => a + b, 0) / times.length;
          resolve({ avgMs: +avg.toFixed(1), fps: +(1000 / avg).toFixed(1), p90Ms: +times[Math.floor(times.length * 0.9)].toFixed(1), calls: renderer.info.render.calls, tris: renderer.info.render.triangles });
        } else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
}

/**
 * 全分辨率出图（仅开发服务器下可用）：按指定尺寸、指定画质离屏渲染一帧，存到 shots/<name>.png。
 * 用法：await __app.shot('ruin', 1920, 1080)
 */
export function installShot(app) {
  const { renderer, pipeline, env } = app;
  // 把浮雕高度图存成 PNG，直接看画得像不像
  app.reliefShot = async (name = 'relief-atlas') => {
    const blob = await new Promise((resolve) => app.relief.canvas.toBlob(resolve, 'image/png'));
    const res = await fetch(`/__shot?name=${encodeURIComponent(name)}`, { method: 'POST', body: blob });
    return res.json();
  };
  app.shot = async (name = 'shot', w = 1920, h = 1080, quality = 'high') => {
    const prevQ = pipeline.qualityName;
    const prevW = pipeline.width;
    const prevH = pipeline.height;
    const prevBudget = { ...pipeline.q };
    app.setQuality(quality);
    // 出图不受像素预算限制：按 1:1 精确输出
    // 记住是哪一档的预算被临时改了：等存盘的那一会儿主循环还在跑，帧率看护可能正好换档，
    // 那时再写 pipeline.q 就会把出图用的预算错写进另一档
    const qObj = pipeline.q;
    const saved = qObj.maxPixels;
    qObj.maxPixels = w * h * 1.001;
    const dprProp = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
    pipeline.setSize(w, h);
    app.refresh();
    renderer.shadowMap.needsUpdate = true;
    app.fountain.update(h);
    app.vegetation.update(app.camera);
    for (let i = 0; i < 3; i++) app.renderFrame(app.shared.uTime.value, true);
    const blob = await new Promise((resolve) => renderer.domElement.toBlob(resolve, 'image/png'));
    qObj.maxPixels = saved;
    if (dprProp) Object.defineProperty(window, 'devicePixelRatio', dprProp);
    else delete window.devicePixelRatio;
    app.setQuality(prevQ);
    pipeline.setSize(prevW, prevH);
    void prevBudget;
    const res = await fetch(`/__shot?name=${encodeURIComponent(name)}`, { method: 'POST', body: blob });
    return res.json();
  };
}
