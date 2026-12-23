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

/**
 * 景区的飞行测试（仅开发服务器下可用）：各个视角、各处介绍卡的机位两两互飞，今昔两种样子各一遍，
 * 一路查有没有穿过树（树冠按一根圆柱算）、地面和房子。用法：await __app.flightTest('jz') / await __app.flightTest('fu')
 * 返回 { flights, hits: [[今0/盛1, 从, 到, 撞到什么, x, y, z], ...], maxLift, vertical（直上直下的趟数） }
 */
export function installFlightTest(app, { VIEWS, SPOT_FLIGHTS, zones, inBox }) {
  // zone：'xyl' 西洋楼 | 'jz' 中轴 | 'fu' 福海 | 'cy' | 'xb' | 'xn' | 'sw' | 'qc'
  app.flightTest = async (zone = 'jz') => {
    const Z = zones[zone];
    await Z.ensure();
    app.setZone(zone);
    const jz = Z.get();
    const ids = VIEWS.filter((v) => (v.zone || 'xyl') === zone).map((v) => v.id);
    // 长春园和西洋楼挨着：标了 zone 的卡只算本景区的，长春园里也不算别处的
    const spots = SPOT_FLIGHTS.filter((s) => inBox(Z.patch, s.pos[0], s.pos[2]) && (s.zone ? s.zone === zone : zone === 'xyl' || ((zone === 'jz' || zone === 'fu') && !inBox(zones.xyl.patch, s.pos[0], s.pos[2]))));
    const all = [...ids.map((id) => ({ id, view: true })), ...spots.map((s) => ({ id: s.name, ...s }))];
    const cam = new THREE.PerspectiveCamera(42, 1.6, 0.4, 2600);
    const ctl = { target: new THREE.Vector3(), addEventListener() {} };
    const D = new app.director.constructor(cam, ctl);
    const out = { flights: 0, hits: [], maxLift: 0, vertical: 0 };
    const ray = new THREE.Raycaster();
    const m4 = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const prevP = app.progress;
    // 构件上万个，路径一小步一小步地走：先按 16 米一格登记每个构件的包围球，每一步只和路边那几个逐三角形求交
    const CELL = 16;
    const cellKey = (i, j) => (i + 4096) * 8192 + j + 4096;
    const one = new THREE.Mesh();
    const sph = new THREE.Sphere();
    const broad = (solids) => {
      const cells = new Map();
      const items = [];
      for (const o of solids) {
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m4);
          m4.premultiply(o.matrixWorld);
          sph.copy(o.geometry.boundingSphere).applyMatrix4(m4);
          const it = { o, i, x: sph.center.x, y: sph.center.y, z: sph.center.z, r: sph.radius, seen: 0 };
          items.push(it);
          const i1 = Math.floor((it.x + it.r) / CELL);
          const j1 = Math.floor((it.z + it.r) / CELL);
          for (let a = Math.floor((it.x - it.r) / CELL); a <= i1; a++) {
            for (let b = Math.floor((it.z - it.r) / CELL); b <= j1; b++) {
              const k = cellKey(a, b);
              if (!cells.has(k)) cells.set(k, []);
              cells.get(k).push(it);
            }
          }
        }
      }
      let stamp = 0;
      return (from, dir, len) => {
        stamp++;
        const ex = from.x + dir.x * len;
        const ez = from.z + dir.z * len;
        const hits = [];
        const i1 = Math.floor(Math.max(from.x, ex) / CELL);
        const j1 = Math.floor(Math.max(from.z, ez) / CELL);
        for (let a = Math.floor(Math.min(from.x, ex) / CELL); a <= i1; a++) {
          for (let b = Math.floor(Math.min(from.z, ez) / CELL); b <= j1; b++) {
            for (const it of cells.get(cellKey(a, b)) || []) {
              if (it.seen === stamp) continue;
              it.seen = stamp;
              const dx = it.x - from.x;
              const dy = it.y - from.y;
              const dz = it.z - from.z;
              const t = Math.min(len, Math.max(0, dx * dir.x + dy * dir.y + dz * dir.z));
              if ((dx - dir.x * t) ** 2 + (dy - dir.y * t) ** 2 + (dz - dir.z * t) ** 2 > it.r * it.r) continue;
              it.o.getMatrixAt(it.i, m4);
              one.geometry = it.o.geometry;
              one.material = it.o.material;
              one.matrixWorld.multiplyMatrices(it.o.matrixWorld, m4);
              one.raycast(ray, hits);
            }
          }
        }
        return hits.sort((a, b) => a.distance - b.distance);
      };
    };
    for (const P of [0, 1]) {
      app.setProgress(P);
      app.scene.updateMatrixWorld(true);
      const solids = [];
      const grid = new Map();
      jz.group.traverse((o) => {
        if (!o.isInstancedMesh || !o.visible || o.userData.view) return; // view：按镜头挑出来的那一份（见 core/drawlist.js），这里要全的
        const life = o.geometry.attributes.aLife;
        if (!life) {
          if (!(o.material && o.material.transparent)) solids.push(o);
          return;
        }
        for (let i = 0; i < o.count; i++) {
          if ((P ? life.getY(i) : life.getX(i)) <= 0) continue; // 各片的实例数据在一个共用缓冲区里（见 vegetation.js 的 emit），按属性取
          o.getMatrixAt(i, m4);
          m4.decompose(p, q, s);
          const k = Math.floor(p.x / 20) + ',' + Math.floor(p.z / 20);
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push([p.x, p.y, p.z, s.x]);
        }
      });
      const near = broad(solids);
      const treeHit = (x, y, z) => {
        const gx = Math.floor(x / 20);
        const gz = Math.floor(z / 20);
        for (let i = -1; i <= 1; i++) {
          for (let j = -1; j <= 1; j++) {
            for (const t of grid.get(gx + i + ',' + (gz + j)) || []) if (y < t[1] + 10.5 * t[3] && Math.hypot(x - t[0], z - t[2]) < 3.2 * t[3]) return true;
          }
        }
        return false;
      };
      for (const a of all) {
        for (const b of all) {
          if (a === b) continue;
          if (a.view) {
            D.goView(a.id, P);
            if (D.tween) {
              cam.position.copy(D.tween.p1);
              ctl.target.copy(D.tween.t1);
            } else D.poseAt(P, cam.position, ctl.target);
          } else {
            cam.position.set(...a.pos);
            ctl.target.set(...a.tgt);
          }
          D.tween = null;
          D.auto = false;
          if (b.view) D.goView(b.id, P);
          else D.flyTo(b.pos, b.tgt);
          if (!D.tween) continue;
          out.flights++;
          out.maxLift = Math.max(out.maxLift, D.tween.lift);
          if (D.tween.up0 || D.tween.down1) out.vertical++;
          let hit = null;
          for (let n = 0; D.tween && n < 200 && !hit; n++) {
            const prev = cam.position.clone();
            D.update(0.1, P);
            const dir = cam.position.clone().sub(prev);
            const len = dir.length();
            if (len < 1e-4) continue;
            dir.normalize();
            for (let d = 0; d <= len && !hit; d += 1) {
              const x = prev.x + dir.x * d;
              const y = prev.y + dir.y * d;
              const z = prev.z + dir.z * d;
              if (treeHit(x, y, z)) hit = ['tree', x, y, z];
              else if (y < jz.ground.baseY(x, z) + 0.8) hit = ['ground', x, y, z];
            }
            if (hit) break;
            ray.set(prev, dir);
            ray.far = len;
            const h = near(prev, dir, len);
            if (h.length) hit = ['solid', h[0].point.x, h[0].point.y, h[0].point.z];
          }
          if (hit) out.hits.push([P, a.id, b.id, hit[0], ...hit.slice(1).map((v) => Math.round(v))]);
        }
        // 让出一下主线程。不用 setTimeout：页面藏在后台时浏览器把定时器压到一分钟一次，测试就停住了
        await new Promise((r) => {
          const ch = new MessageChannel();
          ch.port1.onmessage = () => (ch.port1.close(), r());
          ch.port2.postMessage(0);
        });
      }
    }
    app.setProgress(prevP);
    out.maxLift = Math.round(out.maxLift);
    return out;
  };
}
