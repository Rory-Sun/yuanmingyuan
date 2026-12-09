import { composeMask } from './maskwork.js';

// 后台线程：收到铺地画布的像素和岸线图，拼好遮罩送回去（结果的缓冲区直接转交，不复制）。
// 线程是常驻的：开线程、载代码要一会儿，放在打开页面以后先开好
self.onmessage = (e) => {
  const { id, job } = e.data;
  const t0 = performance.timeOrigin + performance.now();
  const res = composeMask(job);
  // 收到和算完的时刻（绝对时间）：主线程拿来看后台线程是不是被耽搁了
  res.at = [t0, performance.timeOrigin + performance.now()];
  self.postMessage({ id, ...res }, [res.out.buffer]);
};
