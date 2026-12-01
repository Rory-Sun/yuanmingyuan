// 入口：只做一件事 —— 先让浏览器把"圆明园"的片头画出来，再去载入整个应用。
// 搭建场景要占住主线程好几秒；不这样先让一步，打开页面时会对着一片白等上这几秒。
let started = false;
function start() {
  if (started) return;
  started = true;
  import('./app.js').catch((err) => {
    console.error(err);
    const sub = document.querySelector('#veil .sub');
    if (sub) sub.textContent = '载入失败：这台设备或浏览器可能不支持 WebGL 2';
  });
}
// 等片头画完一帧再开始；页面在后台标签页里时浏览器不给画帧的机会，所以再设一个保底的定时
requestAnimationFrame(() => setTimeout(start, 30));
setTimeout(start, 400);
