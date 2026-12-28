import { RNG } from '../lib/rng.js';
import { createNoise2D } from '../lib/noise.js';

/**
 * 林子底下、坡脚、水边的灌木。各景区的 plants.js 种完树以后调一次。
 *
 * 【依据】《四十景图》里土山的坡脚、叠石旁边都点着一丛丛矮树，《日下旧闻考》《养吉斋丛录》提到园里种丁香、玉兰、牡丹、棣棠一类；
 *        今天遗址公园的林子底下是成片的荆条、构树苗。
 * 【推定】哪一丛在哪里、多高、是什么：没有记录。跟着树走 —— 树底下、林子边上多，平地上几乎没有；院子、甬路、打过的草坪上不长。
 */
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** put、grove 是这个景区种树用的那两样（避让房子、水面和镜头都在 put 里）；P 是范围 */
export function undergrowth(put, ground, grove, P, seed) {
  const rng = new RNG(seed);
  const nz = createNoise2D(seed + 1);
  const patch = (x, z) => nz.fbm(x * 0.05 + 3, z * 0.05 + 8, 256, 2, 0.5) + 0.3 * nz.noise(x * 0.21 + 5, z * 0.21 + 2);
  const cells = new Set();
  let n = 0;
  for (let i = ((P.x1 - P.x0) * (P.z1 - P.z0)) / 7; i > 0; i--) {
    const x = rng.range(P.x0 + 4, P.x1 - 4);
    const z = rng.range(P.z0 + 4, P.z1 - 4);
    const roll = rng.next();
    if (roll > 0.53) continue;
    const hill = smooth(0.4, 1.4, ground.groundY(x, z));
    const f = Math.max(0.5 * hill, smooth(-0.28, 0.15, patch(x, z))); // 一片片的：几十米一片，片里再分疏密；土山上总有一些
    if (roll > 0.03 + 0.5 * f) continue;
    const wood = !grove.room(x, z, 4); // 四米以内有树
    if (wood && roll > 0.04 + 0.32 * f) continue; // 林子里头本来就看不清，少栽些
    const land = ground.landAt(x, z);
    if (land < 0.985) continue;
    const shore = Math.min(ground.landAt(x + 5, z), ground.landAt(x - 5, z), ground.landAt(x, z + 5), ground.landAt(x, z - 5)) < 0.5;
    const p = wood ? 0.15 + 0.85 * hill : shore ? 0.5 : 0.9 * hill;
    const then = rng.next() < p;
    const now = rng.next() < (wood ? 0.8 : 0.3 + 0.4 * hill);
    if (!then && !now) continue;
    // 铺地、院子、草坪上不长（四面一米多都要空）
    if (ground.pavedAt(x, z) || ground.pavedAt(x + 1.3, z) || ground.pavedAt(x - 1.3, z) || ground.pavedAt(x, z + 1.3) || ground.pavedAt(x, z - 1.3)) continue;
    const cell = `${Math.floor(x / 1.5)},${Math.floor(z / 1.5)}`;
    if (cells.has(cell)) continue;
    cells.add(cell);
    const big = rng.next();
    if (put('shrub', x, z, 0.8 + 1.9 * big * big + (wood ? 0 : 0.3 * hill), [now ? 1 : 0, then ? 1 : 0], rng, rng.range(0.3, 1))) n++;
  }
  return n;
}
