// 能进去的五座楼逐座：飞到机位 → 点「进屋」→ 记状态 → 点「出来」→ 比对镜头回没回到原处
// 开发页面里：const m = await import('/tools/check/rooms.mjs'); const stop = m.drive(); const r = await m.run(m.ROOMS); stop(); r
// 每座要 inOk、outOk、back 都是 true；before 是 null 说明没出现进屋按钮，也算不过
export const ROOMS = ['hall', 'hyt', 'fwg', 'xqq', 'zd'];
const a = window.__app;
const b = document.getElementById('btn-enter');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 20000) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) return false; await sleep(80); } return true; };
const arr = (v) => v.toArray().map((x) => +x.toFixed(2));
const label = () => (b.classList.contains('show') ? b.textContent : null);
const cut = () => document.getElementById('cut').classList.contains('on');
export async function run(views, shot = false) {
  const out = {};
  for (const v of views) {
    const r = (out[v] = {});
    await a.goView(v);
    await until(() => !a.director.tween && !cut());
    await sleep(500);
    r.before = label();
    if (!r.before) continue;
    r.p0 = arr(a.camera.position); r.t0 = arr(a.controls.target); r.w0 = a.roam.walk;
    const t = performance.now();
    b.click();
    r.wait = (await sleep(120), label());
    r.inOk = await until(() => label() === '出来' && !cut(), 40000);
    r.ms = Math.round(performance.now() - t);
    await sleep(700);
    r.pin = arr(a.camera.position); r.walk = a.roam.walk; r.indoor = +a.pieces.cullInside(a.camera).toFixed(2); r.inLabel = label();
    r.spots = document.querySelectorAll('.spot:not(.hidden)').length;
    if (shot) await a.shot((shot === true ? 'en_' : shot) + v, innerWidth < innerHeight ? 480 : 1280, innerWidth < innerHeight ? 1040 : 720);
    b.click();
    r.outOk = await until(() => label() !== '出来' && !cut());
    await sleep(600);
    r.p1 = arr(a.camera.position); r.t1 = arr(a.controls.target); r.w1 = a.roam.walk; r.after = label();
    r.back = Math.hypot(...r.p1.map((x, i) => x - r.p0[i])) < 0.05 && Math.hypot(...r.t1.map((x, i) => x - r.t0[i])) < 0.05 && r.w0 === r.w1;
  }
  return out;
}


// 面板收起来时浏览器只给每秒两帧：自己推着页面走
export function drive() {
  let on = true;
  const ch = new MessageChannel();
  ch.port1.onmessage = () => { if (!on) return; if (!document.getElementById('cut').classList.contains('hold')) a.step(); setTimeout(() => ch.port2.postMessage(0), 10); };
  ch.port2.postMessage(0);
  return () => { on = false; };
}
