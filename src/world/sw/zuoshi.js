import { Builder } from '../pieces.js';
import { flatBridge, polyPavilion } from '../jz/compound.js';
import { rockSet } from '../jz/jiuzhou.js';
import { W, grid, LOST, SW_THEN, SW_PINES } from './layout.js';
import { yard, quad } from '../xb/kit.js';

/**
 * 坐石临流（《四十景图》第三十八景）：仿绍兴兰亭"曲水流觞"的一处，溪水绕着一座亭子。
 * 【文】《日下旧闻考》卷八十二：「坐石臨流在水木明瑟東南、澹泊寧静之東，溪水周環，軒宇三楹，西向」；乾隆九年诗序：
 *   「仄澗中潨泉奔匯，奇石峭列，為坻為碕，為嶼為奧，激波分注，潺潺鳴籟，可以漱齒，可以泛觴，作亭據勝處」。
 *   早先是一座重檐三间的敞亭（文字里的"轩宇三楹，西向"说的大概就是它）；乾隆四十四年（1779 年）集成兰亭八柱帖，亭子改成八角重檐，
 *   换了八根石柱，每根刻一种帖（改亭的年份各家都这么写，我没有查到原档）。兰亭碑 1917 年以前移到今天的中山公园，八根石柱后来也到了那里
 *   （经过各家说法不一），今天都在公园的"景自天成"亭里。
 * 【遗址】今天这里是草地和树林；西面那条南北向的河还在。溪道和溪边的叠石"轮廓依稀可辨"（《圆明园水利文物遗迹研究》，转引），
 *   亭子的基址有没有露着，两种说法都有，没有查到发掘报告。
 * 【图】《四十景图·坐石临流》（1744 年，早于改建）：画面左下角水边一座小亭，旁边几间小房；北面一带土山，山上一座亭子，山前一座红栏木桥。
 * 【推定】亭子的位置取开放地图上"坐石临流"的标点（±15 米）；绕亭的溪是我照"溪水周环"和画画的（西面那条河分出两道溪：北面一道从土山脚下的石头间下来，贴着亭子的西、南两面绕过去；南面一道直着往东；东头都接舍卫城的护城河，
 *   今天是干沟）；亭子的大小、旁边一座小房（照画）、溪边叠石的位置、北面土山和山上的亭子都是照画和文字配的。
 */
const Z = { x: -1244, z: 442 };
const at = (u, v) => grid(Z.x, Z.z, u, v);
W.boxes.swzs = { x0: -1310, x1: -1192, z0: 372, z1: 580 };
SW_THEN.push([[-1262, 480], [-1240, 468], [-1218, 454], [-1216, 424], [-1232, 418], [-1250, 415], [-1270, 426]]);
// 北面的土山（画上有）
const HILL = { x: -1266, z: 390, rx: 20, rz: 12, h: 4.5 };
W.hills.push(HILL);
for (const [dx, dz] of [[-9, 4], [8, 5], [-3, -6], [12, -3]]) SW_PINES.push([HILL.x + dx, HILL.z + dz]);

export const zuoshi = {
  name: 'zuoshi',
  pave({ R, S }) {
    S.blur(3); // 《四十景图》上院子画成素土（见 ../ground.js 的 gYard），只有甬路是砖
    R.blur(0.5);
    S.poly(quad(at, -15.5, -7, -5.5, 7));
    S.poly(quad(at, 3.5, -5.5, 12.5, 3.5));
    R.blur(0);
  },
  build(pieces) {
    const b = yard(pieces, {
      name: 'swzs', seed: 9301, origin: [Z.x, Z.z], region: 'swZs', tilt: W.tilt, phase: [0.3, 0.66],
      houses: [
        ['B', -10.5, 0, 'w', 1], // 亭西的一座小房（照画），隔着溪
      ],
      // 兰亭：八角重檐，八根石柱
      pavs: [[8, -1, { sides: 8, r: 3.3, colH: 3.6, stories: 2, upper: 0.4, plinth: 0.6, colMat: 'marble' }]],
    });
    // 过溪的红栏木桥（往买卖街去）
    flatBridge(b, -1224.5, 440, { ry: W.tilt * 0 + 0.1, len: 14, w: 2.2, kind: 'wood', group: 'swzs', region: 'swZs' });
    // 溪上一块石板（小房到亭子）
    b.box(6, 0.24, 1.5, { x: -1242.3, y: -0.02, z: 438.5, mat: 'stone', group: 'swzs', region: 'swZs', plain: true });
    // 土山上的亭子
    polyPavilion(b, pieces, HILL.x, HILL.z, { sides: 6, r: 2.0, colH: 2.9, y: pieces.groundY(HILL.x, HILL.z) - 0.25, group: 'swzs', region: 'swZs' });
    // 溪边的叠石（"奇石峭列，为坻为碕"）
    const stones = rockSet(pieces);
    // 一半今天还在（溪道和叠石的轮廓还认得出），一半只在盛时
    const br = new Builder(pieces, { mat: 'taihu', group: 'swzs', fate: 'rise', region: 'swZs', seed: 9302 });
    const bs = new Builder(pieces, { mat: 'taihu', group: 'swzs-base', fate: 'survive', region: 'swZs', seed: 9303 });
    const rr = br.rng;
    for (const line of [LOST[2].line, LOST[3].line]) for (let i = 0; i < line.length - 1; i++) {
      const [ax, az] = line[i];
      const [bx, bz] = line[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;
      for (let j = 0; j < len / 1.5; j++) {
        const t = rr.next();
        const side = rr.chance(0.5) ? 1 : -1;
        const off = side * rr.range(2.0, 3.6);
        const sc = rr.range(0.6, 1.5);
        (rr.chance(0.5) ? bs : br).add(stones[rr.int(0, 6)], { x: ax + (bx - ax) * t + nx * off, y: -0.5, z: az + (bz - az) * t + nz * off, sx: sc * rr.range(0.9, 1.3), sy: sc * rr.range(0.7, 1.2), sz: sc * rr.range(0.9, 1.3), ry: rr.range(0, 6.28), rz: rr.range(-0.25, 0.25) });
      }
    }
  },
};
