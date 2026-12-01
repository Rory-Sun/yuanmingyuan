import * as THREE from 'three';
import { groundData, stoneData, waterData } from './texdata.js';
import TexWorker from './textures.worker.js?worker&inline';

// 所有贴图都在浏览器里现算，没有任何外部图片文件。
// 细节贴图统一格式：RG = 高度场梯度（用于凹凸），B = 斑驳度，A = 附加遮罩。

function toDataTexture(data, size, { srgb = false, aniso = 8 } = {}) {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = aniso;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 柔和圆点：喷泉水珠、尘埃、火星都用它
export function makeSoftSprite(size = 64) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.22)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/**
 * 额枋上的旋子彩画（简化）。一幅是一个开间：两端箍头，往里是找头（一朵朵旋花），正中是枋心。
 * 两幅青绿对调着排，贴图左右可以相接。金线画成金色，材质里会把它们当金属处理。
 */
function makeCaihua(aniso) {
  const W = 1024;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const BLUE = '#1c3f9c';
  const GREEN = '#178058';
  const GOLD = '#d8a02c';
  const WHITE = '#e9e4d2';
  const INK = '#101018';
  const ring = (x, y, r, fill, line = 2.2) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = line;
    g.strokeStyle = GOLD;
    g.stroke();
  };
  const flower = (x, y, r, a, b) => {
    // 旋花：一圈花瓣围着花心，外面一道白晕
    ring(x, y, r, a, 3);
    for (let k = 0; k < 8; k++) {
      const t = (k / 8) * Math.PI * 2;
      ring(x + Math.cos(t) * r * 0.62, y + Math.sin(t) * r * 0.62, r * 0.27, b, 1.6);
    }
    g.lineWidth = 2;
    g.strokeStyle = WHITE;
    g.beginPath();
    g.arc(x, y, r * 0.93, 0, Math.PI * 2);
    g.stroke();
    ring(x, y, r * 0.3, GREEN === a ? BLUE : GREEN, 2);
    ring(x, y, r * 0.13, GOLD, 0.5);
  };
  const bay = (x0, w, main, alt) => {
    g.save();
    g.beginPath();
    g.rect(x0, 0, w, H);
    g.clip();
    g.fillStyle = main;
    g.fillRect(x0, 0, w, H);
    // 找头：旋花一整两破
    for (const s of [0, 1]) {
      const m = (px) => (s ? x0 + w - px : x0 + px);
      flower(m(92), H / 2, 44, alt, main);
      for (const y of [0, H]) flower(m(160), y, 40, main, alt);
      flower(m(160) + (s ? -1 : 1) * 0, H / 2, 0.01, alt, main);
      // 箍头：一条竖带，里面一枚盒子
      g.fillStyle = alt;
      g.fillRect(Math.min(m(0), m(40)), 0, 40, H);
      g.strokeStyle = GOLD;
      g.lineWidth = 3;
      g.strokeRect(Math.min(m(4), m(36)), 14, 32, H - 28);
      g.strokeStyle = WHITE;
      g.lineWidth = 1.5;
      g.strokeRect(Math.min(m(9), m(31)), 20, 22, H - 40);
      ring(m(20), H / 2, 7, GOLD, 0.5);
      g.strokeStyle = INK;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(m(41), 0);
      g.lineTo(m(41), H);
      g.stroke();
    }
    // 枋心：两头尖的长框，里面一道金色的卷草
    const a = x0 + 206;
    const b = x0 + w - 206;
    g.beginPath();
    g.moveTo(a, H / 2);
    g.lineTo(a + 26, 22);
    g.lineTo(b - 26, 22);
    g.lineTo(b, H / 2);
    g.lineTo(b - 26, H - 22);
    g.lineTo(a + 26, H - 22);
    g.closePath();
    g.fillStyle = alt;
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = GOLD;
    g.stroke();
    g.lineWidth = 1.6;
    g.strokeStyle = WHITE;
    g.beginPath();
    g.moveTo(a + 12, H / 2);
    g.lineTo(a + 31, 29);
    g.lineTo(b - 31, 29);
    g.lineTo(b - 12, H / 2);
    g.lineTo(b - 31, H - 29);
    g.lineTo(a + 31, H - 29);
    g.closePath();
    g.stroke();
    g.strokeStyle = GOLD;
    g.lineWidth = 3;
    g.beginPath();
    for (let x = a + 34; x <= b - 34; x += 2) {
      const t = (x - a - 34) / (b - a - 68);
      const y = H / 2 + Math.sin(t * Math.PI * 5) * 13 * Math.sin(t * Math.PI);
      if (x === a + 34) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    for (let k = 1; k < 6; k++) ring(a + 34 + ((b - a - 68) * k) / 6, H / 2 + (k % 2 ? -17 : 17) * Math.sin((k / 6) * Math.PI), 4.5, GOLD, 0.5);
    g.restore();
  };
  bay(0, W / 2, BLUE, GREEN);
  bay(W / 2, W / 2, GREEN, BLUE);
  // 上下两道金边、墨线
  for (const y of [0, H - 9]) {
    g.fillStyle = GOLD;
    g.fillRect(0, y, W, 9);
    g.fillStyle = INK;
    g.fillRect(0, y === 0 ? 9 : y - 2, W, 2);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = aniso;
  return tex;
}

/**
 * 全部贴图。石材、地面、水波三张要算上千万次噪声，放到后台线程去算：
 * 这里先返回三张占位的贴图对象（各处照常引用），算好后把数据填进去；ready 兑现之后才能画第一帧。
 * 后台线程起不来（很老的浏览器、某些本地打开方式）就在主线程算，只是慢一点。
 */
export function createTextures(renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const blank = (a) => toDataTexture(new Uint8Array([128, 128, 128, 255]), 1, { aniso: a });
  const out = { stone: blank(aniso), ground: blank(aniso), water: blank(4), sprite: makeSoftSprite(64), paint: makeCaihua(aniso), threaded: false };
  const fill = (name, data, size) => {
    out[name].image = { data, width: size, height: size };
    out[name].needsUpdate = true;
  };
  out.ready = new Promise((resolve) => {
    let done = false;
    let worker = null;
    const finish = (threaded) => {
      if (done) return;
      done = true;
      out.threaded = threaded;
      if (worker) worker.terminate();
      resolve();
    };
    const local = () => {
      if (done) return;
      fill('stone', stoneData(512), 512);
      fill('ground', groundData(512), 512);
      fill('water', waterData(256), 256);
      finish(false);
    };
    try {
      worker = new TexWorker();
      worker.onmessage = (e) => {
        if (done) return;
        fill('stone', e.data.stone, 512);
        fill('ground', e.data.ground, 512);
        fill('water', e.data.water, 256);
        finish(true);
      };
      worker.onerror = local;
      worker.postMessage(0);
      setTimeout(local, 15000); // 保底：后台线程迟迟没有回音
    } catch (e) {
      local();
    }
  });
  return out;
}
