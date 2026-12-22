/**
 * 景区地面遮罩的纯计算部分（不碰 DOM、不碰 three）：岸线图的模糊、铺地三张图的模糊、水陆透明通道的拼合。
 * 后两样只是给地面着色器用的，搭房子、种树都用不着 —— 放到后台线程里，和主线程上搭房子、种树同时算；
 * 岸线图在打开页面以后、空闲的时候就先在后台线程里算好（见 ground.js 的 prefetchLand）。
 *
 * 全部包在 maskKernel 这一个函数里：后台线程的代码就是把这个函数的源码原样拿过去（见 ground.js），
 * 主线程（后台线程用不了时照算）和后台线程用的是同一份，打包出来也只有一份。所以函数里不能引用外面的任何东西
 */
export function maskKernel() {
  /**
   * 单通道快速模糊：三遍盒式模糊近似高斯（σ 以像素计）。每遍的开销和半径无关。
   * 画布自带的 blur 滤镜是每画一个形状模糊一次、还在 CPU 上算，几十个形状下来要好几秒
   */
  function blurChannel(src, w, h, sigma) {
    if (sigma < 0.5) return src;
    const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
    const a = new Float32Array(src);
    const b = new Float32Array(w * h);
    const inv = 1 / (2 * r + 1);
    const col = new Float32Array(w);
    for (let pass = 0; pass < 3; pass++) {
      // 横向：a → b
      for (let y = 0; y < h; y++) {
        const o = y * w;
        let acc = a[o] * (r + 1);
        for (let x = 1; x <= r; x++) acc += a[o + Math.min(x, w - 1)];
        for (let x = 0; x < w; x++) {
          b[o + x] = acc * inv;
          acc += a[o + Math.min(x + r + 1, w - 1)] - a[o + Math.max(x - r, 0)];
        }
      }
      // 纵向：b → a。一整行一起往下推（每列一个累加器），内存是顺着读的
      for (let x = 0; x < w; x++) col[x] = b[x] * (r + 1);
      for (let y = 1; y <= r; y++) {
        const o = Math.min(y, h - 1) * w;
        for (let x = 0; x < w; x++) col[x] += b[o + x];
      }
      for (let y = 0; y < h; y++) {
        const o = y * w;
        const add = Math.min(y + r + 1, h - 1) * w;
        const sub = Math.max(y - r, 0) * w;
        for (let x = 0; x < w; x++) {
          a[o + x] = col[x] * inv;
          col[x] += b[add + x] - b[sub + x];
        }
      }
    }
    const out = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) out[i] = a[i] + 0.5;
    return out;
  }

  /** 各块往外扩 m，挨得近的（隔不到 m）并成一块：分开模糊时互相影响不到 */
  function mergeBoxes(list, m) {
    let bs = list.map((b) => [b[0] - m, b[1] - m, b[2] + m, b[3] + m]);
    for (let changed = true; changed; ) {
      changed = false;
      const out = [];
      for (const b of bs) {
        const o = out.find((a) => a[0] <= b[2] + m && b[0] <= a[2] + m && a[1] <= b[3] + m && b[1] <= a[3] + m);
        if (o) {
          o[0] = Math.min(o[0], b[0]);
          o[1] = Math.min(o[1], b[1]);
          o[2] = Math.max(o[2], b[2]);
          o[3] = Math.max(o[3], b[3]);
          changed = true;
        } else out.push([...b]);
      }
      bs = out;
    }
    return bs;
  }

  /**
   * 拼出地面遮罩（rw × rh 的 RGBA）：RGB = 三张铺地图各自模糊（R 砖石墁地、G 草地、B 今天的土路），A = 水陆。
   *   px     铺地画布的像素（RGBA）
   *   chans  [{ c: 通道 0/1/2, list: 画过的每一块的范围（像素）, s: 模糊 σ（像素）}]
   *   land   半分辨率（lw × lh）的岸线图，已经模糊过：0 = 水，255 = 岸
   * 返回 { out, ms, area }：ms 是两步各用了多少毫秒，area 是每个通道实际模糊了多大一片（百万像素）
   */
  function composeMask({ px, rw, rh, land, lw, lh, chans }) {
    let t0 = performance.now();
    const ms = {};
    const area = {};
    const out = new Uint8Array(rw * rh * 4);
    for (const { c, list, s } of chans) {
      // 只在画过的范围（加上模糊能扩散到的边）里模糊；范围以外本来就是 0
      const m = Math.ceil(s * 3) + 3;
      let a = 0;
      for (const b of mergeBoxes(list, m)) {
        const x0 = Math.max(0, Math.floor(b[0]));
        const y0 = Math.max(0, Math.floor(b[1]));
        const x1 = Math.min(rw, Math.ceil(b[2]));
        const y1 = Math.min(rh, Math.ceil(b[3]));
        const sw = x1 - x0;
        const sh = y1 - y0;
        if (sw <= 0 || sh <= 0) continue;
        a += sw * sh;
        if (s < 0.5) {
          // 不模糊的通道：照抄
          for (let y = 0; y < sh; y++) {
            const o = ((y + y0) * rw + x0) * 4 + c;
            for (let x = 0; x < sw; x++) out[o + x * 4] = px[o + x * 4];
          }
          continue;
        }
        const sub = new Float32Array(sw * sh);
        for (let y = 0; y < sh; y++) {
          const o = ((y + y0) * rw + x0) * 4 + c;
          for (let x = 0; x < sw; x++) sub[y * sw + x] = px[o + x * 4];
        }
        const d = blurChannel(sub, sw, sh, s);
        for (let y = 0; y < sh; y++) {
          const o = ((y + y0) * rw + x0) * 4 + c;
          for (let x = 0; x < sw; x++) out[o + x * 4] = d[y * sw + x];
        }
      }
      area['RGB'[c]] = [s, list.length, +(a / 1e6).toFixed(2)];
    }
    ms.铺地模糊 = Math.round(performance.now() - t0);
    t0 = performance.now();
    // 房子、甬路四周几米天天有人走，长不住草，是素土：铺地图缩到每米一个像素、模糊开四米多，写进 G（0.5 = 素土，见 ../ground.js）。
    // 几座房子围起来的院子当中也就连成了一片土；离房子远的地方还是野草地
    const Q = 4;
    const qw = Math.ceil(rw / Q);
    const qh = Math.ceil(rh / Q);
    const sm = new Float32Array(qw * qh);
    for (let y = 1; y < rh; y += 2) {
      const o = y * rw * 4;
      const p = (y >> 2) * qw;
      for (let x = 1; x < rw; x += 2) sm[p + (x >> 2)] += out[o + x * 4] * 0.25;
    }
    const near = blurChannel(sm, qw, qh, 4.5);
    for (let y = 0; y < rh; y++) {
      const fy = Math.min(qh - 1.001, Math.max(0, (y + 0.5) / Q - 0.5));
      const iy = Math.floor(fy);
      const ty = fy - iy;
      const o = y * rw * 4 + 1;
      for (let qx = 0; qx < qw - 1; qx++) {
        const a = near[iy * qw + qx] * (1 - ty) + near[(iy + 1) * qw + qx] * ty;
        const b = near[iy * qw + qx + 1] * (1 - ty) + near[(iy + 1) * qw + qx + 1] * ty;
        if (a < 18 && b < 18) continue;
        for (let k = 0; k < Q; k++) {
          const x = qx * Q + 2 + k;
          if (x >= rw) break;
          const v = Math.min(128, (a + ((b - a) * (k + 0.5)) / Q - 18) * 3.4);
          if (v > out[o + x * 4]) out[o + x * 4] = v;
        }
      }
    }
    ms.素土 = Math.round(performance.now() - t0);
    t0 = performance.now();
    // 透明通道 = 水陆：从半分辨率的岸线图双线性插上来（先按行混合上下两行，再按列插值；水陆到透明度查表）
    const alphaLut = new Uint8Array(256);
    for (let v = 0; v < 256; v++) alphaLut[v] = v > 150 ? 255 : v < 90 ? 0 : Math.round(((v - 90) / 60) * 255);
    const colIx = new Int32Array(rw);
    const colTx = new Float32Array(rw);
    for (let x = 0; x < rw; x++) {
      const fx = Math.min(lw - 1.001, Math.max(0, (x + 0.5) * 0.5 - 0.5));
      colIx[x] = Math.floor(fx);
      colTx[x] = fx - colIx[x];
    }
    const rowMix = new Float32Array(lw);
    for (let y = 0; y < rh; y++) {
      const fz = Math.min(lh - 1.001, Math.max(0, (y + 0.5) * 0.5 - 0.5));
      const iz = Math.floor(fz);
      const tz = fz - iz;
      const oa = iz * lw;
      const ob = oa + lw;
      for (let i = 0; i < lw; i++) rowMix[i] = land[oa + i] + (land[ob + i] - land[oa + i]) * tz;
      const o = y * rw * 4 + 3;
      for (let x = 0; x < rw; x++) {
        const ix = colIx[x];
        out[o + x * 4] = alphaLut[(rowMix[ix] + (rowMix[ix + 1] - rowMix[ix]) * colTx[x] + 0.5) | 0];
      }
    }
    ms.拼图 = Math.round(performance.now() - t0);
    return { out, ms, area };
  }

  /** 取 RGBA 里的一个通道 */
  function channel(rgba, n) {
    const out = new Uint8Array(n);
    for (let i = 0; i < n; i++) out[i] = rgba[i * 4];
    return out;
  }

  /** 岸线图：画布上画好的水陆（RGBA，lw × lh）取一个通道再模糊 */
  function landBlur({ rgba, lw, lh, sigma }) {
    return blurChannel(channel(rgba, lw * lh), lw, lh, sigma);
  }

  return { blurChannel, composeMask, channel, landBlur };
}

export const { blurChannel, composeMask, channel, landBlur } = maskKernel();
