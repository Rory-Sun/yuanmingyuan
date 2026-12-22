import { createNoise2D } from '../lib/noise.js';
import { outsideBy, southGardens, nearParkWall } from './extent.js';

/**
 * 树怎么成片。各景区的 plants.js 都用这一套：先问这里"这一点该不该有树、该是什么树"，再去避让房子、水面和镜头。
 *
 * 【依据】《四十景图》上的树是一组一组的：土山上松和杂树成林，水边几株柳一组、隔一段空一段，院前、岛上的平地大多空着；
 *        《日下旧闻考》写"山桃萬株，參錯林麓間"（武陵春色），也是长在山脚林子里。
 *        今天的卫星影像上是连成片的林子，当中夹着一块块草地。
 * 【推定】哪一片有、哪一片空：没有记录，是噪声定的。
 */
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createGrove(seed, ground) {
  const nz = createNoise2D(seed);
  /** 一块块的：k = 频率（一块大约半个波长），o = 挪开多少；大块的边上再咬出缺口 */
  const field = (k, o) => (x, z) => nz.fbm(x * k + o, z * k + o * 1.7, 256, 2, 0.5) + 0.32 * nz.noise(x * k * 5 + o + 9, z * k * 5 + o + 4);
  /** 有树的一片占 share（0…1）：门槛从噪声自己的分布里取，边上的过渡很窄 */
  const patches = (k, o, share, soft = 0.07) => {
    const f = field(k, o);
    const s = new Float32Array(3000);
    for (let i = 0; i < s.length; i++) s[i] = f(((i * 0.7549) % 1) * (40 / k), ((i * 0.5698) % 1) * (40 / k));
    s.sort();
    const t = s[Math.floor((1 - share) * (s.length - 1))];
    return (x, z) => smooth(t - soft, t + soft, f(x, z));
  };
  const pNow = patches(0.011, 3.3, 0.74); // 今天：林子当中夹着草地
  const pHill = patches(0.016, 7.1, 0.86); // 盛时的土山上：大半有树，露出几处草坡
  const pFlat = patches(0.017, 12.9, 0.1); // 盛时的平地上：零星几丛
  const pShoreThen = patches(0.021, 17.3, 0.46); // 盛时水边：一组一组
  const pShoreNow = patches(0.014, 23.9, 0.82);
  const pOut = patches(0.0075, 29.5, 0.15, 0.04); // 园外：村子、坟地、路口上才有成片的树，其余是田
  const pRest = patches(0.0085, 35.1, 0.5); // 园内别的景区（这时不显示）：林子和空地各半
  const pPine = patches(0.02, 41.7, 0.36, 0.2); // 松柏成林的地方

  // 树和树之间留一点距离：成片了以后不至于几棵叠在一个坑里
  const cells = new Map();
  const C = 4;
  const room = (x, z, r) => {
    const i = Math.floor(x / C);
    const j = Math.floor(z / C);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [px, pz] of cells.get(`${i + a},${j + b}`) || []) if ((px - x) ** 2 + (pz - z) ** 2 < r * r) return false;
    return true;
  };
  const take = (x, z) => {
    const k = `${Math.floor(x / C)},${Math.floor(z / C)}`;
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push([x, z]);
  };
  const hill = (x, z) => smooth(0.5, 1.6, ground.groundY(x, z));

  return {
    room,
    take,
    /** 岸上，每 12 平方米撒一次时的机会 [今天, 盛时] */
    land(x, z) {
      if (nearParkWall(x, z)) return [0, 0];
      const h = hill(x, z);
      return [0.17 * pNow(x, z), h * 0.3 * pHill(x, z) + (1 - h) * (0.16 * pFlat(x, z) + 0.003)];
    },
    /** 水边十几米以内 [今天, 盛时] */
    shore(x, z) {
      if (nearParkWall(x, z)) return [0, 0];
      return [0.88 * pShoreNow(x, z), 0.8 * pShoreThen(x, z) + 0.03];
    },
    /** 这一片以外（d = 离这一片的边多远，最外面渐渐散掉）：园内的地方照别的景区的样子，园墙外面只剩村边路口的几丛 */
    outside(x, z, d) {
      if (nearParkWall(x, z)) return 0;
      const o = outsideBy(x, z);
      if (o > 0 && o < 10) return 0; // 墙外那条路
      const garden = 0.85 * pRest(x, z) + 0.02;
      const t = o > 0 ? Math.max(pOut(x, z) + 0.006, southGardens(x, z) * garden) : garden;
      return t * (1 - smooth(200, 380, d));
    },
    /** 什么树：松柏聚在一处，山上多一些，不是一棵隔一棵地掺 */
    kind(x, z, rng) {
      const pine = 0.1 + 0.55 * pPine(x, z) + 0.14 * hill(x, z);
      const q = rng.next();
      return q < pine ? 'pine' : q < pine + 0.1 ? 'cypress' : 'broadleaf';
    },
  };
}
