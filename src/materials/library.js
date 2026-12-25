import * as THREE from 'three';
import { patchSurface } from './patch.js';
import { shared } from '../core/shared.js';
import { L } from '../world/layout.js';
import { makeCarpets, makeTapestries, makeChecker, makeDamask, makeInteriorArt, makeParquet } from './interiortex.js';

/**
 * 材质库。颜色取自实物与史料：
 *   汉白玉 —— 新料暖白，风化后灰黄并带黑色水渍（遗址现状照片）；
 *   琉璃瓦 —— 西洋楼出土有黄、蓝、绿、紫等色琉璃构件，远瀛观主顶按通行复原取孔雀蓝配黄剪边；
 *   灰墙  —— 砖墙抹灰，取略带粉调的暖白，与白石柱拉开层次。
 */
export function createMaterials() {
  const M = {};
  // 落成之后的样子（见 patch.js 的 lived）：墙脚的潮气从两层地面往上 —— 广场，和远瀛观的高台
  const floors = [0, L.terrace.top];
  const livedMarble = { tone: 0.9, tint: [1.0, 0.985, 0.95], cloud: 0.13, grime: 1.0, block: 0.1, floors };
  const livedStone = { tone: 0.8, tint: [0.96, 0.97, 0.94], cloud: 0.12, grime: 1.0, block: 0.14, floors };

  M.marble = patchSurface(new THREE.MeshStandardMaterial({ color: 0xece8de, roughness: 0.46 }), {
    detailScale: 0.9, bump: 0.17, mottle: 0.14, lived: livedMarble,
  });
  // 石像（生肖的人身）：同一种汉白玉，但颗粒按雕像的尺度来，不像砌墙的石块那样粗
  M.marbleFine = patchSurface(new THREE.MeshStandardMaterial({ color: 0xece8de, roughness: 0.5 }), {
    detailScale: 2.8, bump: 0.06, mottle: 0.12, lived: livedMarble,
  });
  // 整件的大构件（喷水塔的塔身）：划出错缝的石块
  M.marbleAshlar = patchSurface(new THREE.MeshStandardMaterial({ color: 0xece8de, roughness: 0.46 }), {
    detailScale: 0.9, bump: 0.17, mottle: 0.14, lived: livedMarble, ashlar: [100, 1.15],
  });

  // 带雕刻的汉白玉：同一种石头，多一层浮雕（最高处凸起约 5 厘米）
  M.marbleRelief = patchSurface(new THREE.MeshStandardMaterial({ color: 0xece8de, roughness: 0.46 }), {
    detailScale: 0.9, bump: 0.17, mottle: 0.14, relief: 0.05, reliefShade: 0.4, lived: livedMarble,
  });

  // 基座、台帮用的青白石：比汉白玉略灰
  M.stone = patchSurface(new THREE.MeshStandardMaterial({ color: 0xd4d0c4, roughness: 0.68 }), {
    detailScale: 0.8, bump: 0.4, mottle: 0.2, ageTint: [0.66, 0.64, 0.58], lived: livedStone,
  });
  // 整件的大构件（台阶的垂带）：划出错缝的石块
  const ashlar = (roughness) => patchSurface(new THREE.MeshStandardMaterial({ color: 0xd4d0c4, roughness }), {
    detailScale: 0.8, bump: 0.4, mottle: 0.2, ageTint: [0.66, 0.64, 0.58], lived: livedStone, ashlar: [0.6, 1.5],
  });
  M.stoneAshlar = ashlar(0.68);
  M.stoneAshlarIn = ashlar(1); // 桥洞里的石壁：照不到天，斜着看也不该反出天光

  // 太湖石、笋石：青灰色，孔窍多、表面糙。不套"青白石"的成色（那会把它们复原成一色的白）
  M.taihu = patchSurface(new THREE.MeshStandardMaterial({ color: 0x7d7f79, roughness: 0.95 }), {
    detailScale: 1.3, bump: 0.75, mottle: 0.5, weather: 0, rock: true,
  });

  // 铺地条石
  M.paving = patchSurface(new THREE.MeshStandardMaterial({ color: 0xbdb8aa, roughness: 0.78 }), {
    detailScale: 0.7, bump: 0.35, mottle: 0.22, streak: 0, topDirt: 1.4, lived: { tone: 0.9, tint: [0.98, 0.98, 0.96], cloud: 0.12, grime: 0.9, block: 0.16, floors },
  });

  // 夯土：台基与基座的内芯，石料被拆走后裸露出来
  M.earth = patchSurface(new THREE.MeshStandardMaterial({ color: 0x5a4c3b, roughness: 1 }), {
    detailScale: 0.6, bump: 0.6, mottle: 0.4, weather: 0,
  });
  // 填平的旧河道上长的枯草：颜色照着今天的草地配，盖在水面上（复原时沉下去）
  M.meadow = patchSurface(new THREE.MeshStandardMaterial({ color: 0x7c6c45, roughness: 1 }), {
    detailScale: 0.25, bump: 0.3, mottle: 0.9, weather: 0,
  });

  // 三合土（石灰、黄土、砂石）夯的高台：比素土浅，灰黄色；层理和顶上的草色写在顶点色里
  M.rammed = patchSurface(new THREE.MeshStandardMaterial({ color: 0x9c8c70, roughness: 1, vertexColors: true }), {
    detailScale: 0.6, bump: 0.6, mottle: 0.4, weather: 0,
  });

  // 遗址展示区里清理过的台基面：夯土上铺一层浅色的碎石（九州清晏岛上三座殿址）
  M.siteFill = patchSurface(new THREE.MeshStandardMaterial({ color: 0x8e846c, roughness: 1 }), {
    detailScale: 1.6, bump: 0.5, mottle: 0.35, weather: 0,
  });

  M.plaster = patchSurface(new THREE.MeshStandardMaterial({ color: 0xe3c5b4, roughness: 0.86 }), {
    detailScale: 0.5, bump: 0.12, mottle: 0.08, weather: 0.5, topDirt: 0.2, lived: { tone: 0.97, tint: [1, 1, 1], cloud: 0.035, grime: 1.3, block: 0, floors },
  });

  // 琉璃瓦：釉面清漆层的粗糙度不能太低，否则曲面屋顶上总有一小片把太阳反射成过曝的白针
  const glaze = (color) =>
    patchSurface(
      new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.32, vertexColors: true }),
      { detailScale: 0.6, bump: 0.1, mottle: 0.22, weather: 0.35, streak: 0.6, topDirt: 0 },
    );
  // 瓦面：同样的釉，另按 uv 分出一块块瓦（见 patch.js 的 tile）。脊件、吻兽没有 uv，仍用上面的素釉
  // edge：剪边的颜色（檐口几垄换成另一色琉璃）
  const tiles = (color, edge = null) => {
    let tileEdge = null;
    if (edge !== null) {
      const a = new THREE.Color(color);
      const e = new THREE.Color(edge);
      tileEdge = [e.r / a.r, e.g / a.g, e.b / a.b, 0.75];
    }
    return patchSurface(
      new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.32, vertexColors: true }),
      { detailScale: 0.6, bump: 0.1, mottle: 0.22, weather: 0.35, streak: 0.6, topDirt: 0, uvMode: 'tile', tileEdge },
    );
  };
  M.tileBlue = tiles(0x1a4080);
  M.tileYellow = tiles(0xd99a1a);
  M.tileGreen = tiles(0x27643f);
  M.tileGreenJ = tiles(0x27643f, 0xd99a1a);
  M.tileBlueJ = tiles(0x1a4080, 0xd99a1a);
  // 方壶胜境（《四十景图》）：黄心绿边、黄心蓝边、紫心黄边、紫心绿边、绿心紫边
  M.tileYellowGJ = tiles(0xd99a1a, 0x27643f);
  M.tileYellowBJ = tiles(0xd99a1a, 0x1a4080);
  M.tilePurpleYJ = tiles(0x553a4c, 0xd99a1a);
  M.tilePurpleGJ = tiles(0x553a4c, 0x27643f);
  M.tileGreenPJ = tiles(0x27643f, 0x553a4c);
  M.glazePurple = glaze(0x553a4c);
  M.glazeBlue = glaze(0x1a4080);
  M.glazeYellow = glaze(0xd99a1a);
  M.glazeGreen = glaze(0x27643f);

  // 园墙：红墙身、青灰瓦顶
  // 红土子刷的浆，不是油漆：发粉、发旧，新刷的一块深、旧的一块浅（新旧怎么分布是推定的）
  M.redwall = patchSurface(new THREE.MeshStandardMaterial({ color: 0x79382c, roughness: 0.95 }), {
    detailScale: 0.5, bump: 0.07, mottle: 0.1, weather: 0.3, topDirt: 0, wall: { old: [1.2, 1.62, 1.72], base: [0.3, 0.22, 0.17] },
  });
  M.tileGrey = patchSurface(new THREE.MeshStandardMaterial({ color: 0x4b4f52, roughness: 0.8 }), {
    detailScale: 2.0, bump: 0.16, mottle: 0.3, weather: 0.2,
  });

  // ---- 中式殿宇（圆明园中轴）----
  // 灰筒瓦：不上釉的布瓦，和西洋楼的琉璃瓦是两种东西
  M.tileGreyRoof = patchSurface(new THREE.MeshStandardMaterial({ color: 0x5d6163, roughness: 0.86, vertexColors: true }), {
    detailScale: 0.8, bump: 0.14, mottle: 0.26, weather: 0.3, streak: 0.5, topDirt: 0.2, uvMode: 'tile',
  });
  // 灰瓦绿剪边（月地云居：《四十景图》上屋面是灰的，檐口一道深绿）
  M.tileGreyGJ = patchSurface(new THREE.MeshStandardMaterial({ color: 0x5d6163, roughness: 0.86, vertexColors: true }), {
    detailScale: 0.8, bump: 0.14, mottle: 0.26, weather: 0.3, streak: 0.5, topDirt: 0.2, uvMode: 'tile', tileEdge: [0.36, 1.05, 0.62, 0.75],
  });
  // 黑琉璃瓦绿剪边（文源阁：仿天一阁，取"水克火"的意思）
  M.tileBlackGJ = patchSurface(new THREE.MeshStandardMaterial({ color: 0x2c2f33, roughness: 0.5, vertexColors: true }), {
    detailScale: 0.8, bump: 0.3, mottle: 0.2, weather: 0.25, streak: 0.4, topDirt: 0.15, uvMode: 'tile', tileEdge: [0.36, 1.05, 0.62, 0.75],
  });
  // 稻子（盛时才有）：一层层叠起来的薄片，每片上只留下稻丛的断面，见 patch.js 的 Y_RICE 和 world/rice.js。颜色全在着色器里，这一层有多高看构件自己的归一化高度
  M.rice = patchSurface(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), {
    detailScale: 0.5, bump: 0, mottle: 0, weather: 0, topDirt: 0, streak: 0, rice: true,
  });
  M.paddyWater = patchSurface(new THREE.MeshStandardMaterial({ color: 0x2a2f20, roughness: 0.14 }), {
    detailScale: 0.3, bump: 0.02, mottle: 0.2, weather: 0, topDirt: 0, streak: 0,
  });
  // 打过的草坪（绮春园今天的几块运动场地）
  M.paddy = patchSurface(new THREE.MeshStandardMaterial({ color: 0x5d7230, roughness: 0.95 }), {
    detailScale: 0.5, bump: 0.5, mottle: 0.7, weather: 0,
  });
  // 苏式彩画：中间一个"包袱"，两头箍头。贴图要到切去中轴时才画（见 world/jz/suhua.js）
  M.caihuaSu = patchSurface(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.66 }), {
    detailScale: 1.4, bump: 0.08, mottle: 0.1, weather: 0.3, topDirt: 0, streak: 0, uvMode: 'paint', paintTex: shared.uPaintSu,
  });
  // 隔扇门窗
  M.lattice = patchSurface(new THREE.MeshStandardMaterial({ color: 0x5e2019, roughness: 0.6 }), {
    detailScale: 1.4, bump: 0.1, mottle: 0.1, weather: 0.4, topDirt: 0, streak: 0, uvMode: 'lattice',
  });
  // 不上油彩的木构（山高水长楼：昭梿说"不加丹垩"）：柱子、枋子、门窗都是本色的旧木头
  M.woodBare = patchSurface(new THREE.MeshStandardMaterial({ color: 0x7b6348, roughness: 0.78 }), {
    detailScale: 1.4, bump: 0.18, mottle: 0.2, weather: 0.5, topDirt: 0,
  });
  M.latticeBare = patchSurface(new THREE.MeshStandardMaterial({ color: 0x7b6348, roughness: 0.78 }), {
    detailScale: 1.4, bump: 0.1, mottle: 0.14, weather: 0.5, topDirt: 0, streak: 0, uvMode: 'lattice',
  });
  // 白粉墙（《四十景图》上山墙、院墙都是白的）
  M.whitewash = patchSurface(new THREE.MeshStandardMaterial({ color: 0xd9d5c8, roughness: 0.9 }), {
    detailScale: 0.5, bump: 0.07, mottle: 0.07, weather: 0.5, topDirt: 0.2, lived: { tone: 0.97, tint: [1, 1, 1], cloud: 0, grime: 0.7, block: 0, floors: [0, 0] }, wall: { old: [0.955, 0.945, 0.91], base: [0.4, 0.36, 0.29] },
  });
  // 青砖：槛墙、墙的下碱
  M.brick = patchSurface(new THREE.MeshStandardMaterial({ color: 0x6f7376, roughness: 0.9 }), {
    detailScale: 1.0, bump: 0.3, mottle: 0.2, weather: 0.4, topDirt: 0.3, ashlar: [0.075, 0.3],
  });
  // 大城砖：比院墙的青砖大、灰浆厚，露天的城墙上泛着白碱，整体浅一档
  M.cityBrick = patchSurface(new THREE.MeshStandardMaterial({ color: 0x8d8f8c, roughness: 0.92 }), {
    detailScale: 0.8, bump: 0.35, mottle: 0.26, weather: 0.45, topDirt: 0.35, ashlar: [0.13, 0.46], lived: { tone: 0.95, tint: [1, 0.985, 0.95], cloud: 0.16, grime: 0.7, block: 0.14, floors: [0, 0] },
  });
  // 台基面上墁的方砖（一尺七寸上下，错缝；尺寸推定）
  M.floorBrick = patchSurface(new THREE.MeshStandardMaterial({ color: 0x8b8a82, roughness: 0.88 }), {
    detailScale: 0.9, bump: 0.22, mottle: 0.24, streak: 0, weather: 0.3, topDirt: 0.4, ashlar: [0.3, 0.55],
  });
  // 虎皮石墙：大小不一的毛石，灰缝勾得很宽
  M.rubbleWall = patchSurface(new THREE.MeshStandardMaterial({ color: 0x9a8f7c, roughness: 0.95 }), {
    detailScale: 0.5, bump: 0.7, mottle: 0.5, weather: 0.4, topDirt: 0.4, ashlar: [0.34, 0.5],
  });

  // 修剪的绿篱与盆栽柏：靠很强的凹凸读出枝叶的碎影
  M.hedge = patchSurface(new THREE.MeshStandardMaterial({ color: 0x3d5a2c, roughness: 0.9 }), {
    detailScale: 1.4, bump: 0.5, mottle: 0.5, weather: 0, leafy: 1.9,
  });

  // 檐底彩画：青绿为主
  M.soffit = patchSurface(new THREE.MeshStandardMaterial({ color: 0x2c6a5c, roughness: 0.7, side: THREE.DoubleSide }), {
    detailScale: 1.2, bump: 0.1, mottle: 0.2, weather: 0.3, topDirt: 0, uvMode: 'soffit',
  });
  // 额枋彩画：青绿地、金线的旋子彩画
  M.caihua = patchSurface(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 }), {
    detailScale: 1.4, bump: 0.08, mottle: 0.1, weather: 0.3, topDirt: 0, streak: 0, uvMode: 'paint',
  });
  // 斗栱：一攒青、一攒绿（颜色由每件的 tint 给）
  M.dougong = patchSurface(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.66 }), {
    detailScale: 1.6, bump: 0.1, mottle: 0.18, weather: 0.3, topDirt: 0, streak: 0,
  });

  // 斗栱：青绿两色和里外的明暗写在顶点色里（geo/roof.js 的 dougongGeo）
  M.dougongC = patchSurface(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.66, vertexColors: true }), {
    detailScale: 1.6, bump: 0.04, mottle: 0.14, weather: 0.25, topDirt: 0, streak: 0,
  });

  // 竞渡小龙舟的船身：各船一色（tint），画龙鳞
  M.boatScale = patchSurface(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }), {
    detailScale: 1.6, bump: 0.05, mottle: 0.2, weather: 0.35, topDirt: 0, streak: 0, scales: true,
  });

  // 檐下木构：朱红油饰。木头外面包着地仗、刷着油，是平的，不能像抹灰那样起伏
  M.wood = patchSurface(new THREE.MeshStandardMaterial({ color: 0x5a2019, roughness: 0.6 }), {
    detailScale: 1.4, bump: 0.04, mottle: 0.12, weather: 0.4, topDirt: 0,
  });

  // 竹构：五竹亭的柱子、花格（竹子上了清漆的黄褐色；颜色是我定的，没有彩色的图像依据）
  M.bamboo = patchSurface(new THREE.MeshStandardMaterial({ color: 0xb08d4a, roughness: 0.5 }), {
    detailScale: 1.6, bump: 0.12, mottle: 0.2, weather: 0.4, topDirt: 0,
  });

  // 宝座上的明黄缎垫
  M.silk = patchSurface(new THREE.MeshStandardMaterial({ color: 0xd9a420, roughness: 0.55 }), {
    detailScale: 3, bump: 0.1, mottle: 0.1, weather: 0,
  });

  // 铜像：褐色包浆的青铜，凹处生铜绿、棱上露亮铜。只能用在带 aBake 的 Blender 雕像上
  M.bronze = patchSurface(new THREE.MeshStandardMaterial({ color: 0x8a5a2a, roughness: 0.4, metalness: 1 }), {
    detailScale: 2.0, bump: 0.16, mottle: 0.2, weather: 0, topDirt: 0, streak: 0, bronze: { verdigris: 1.0, patina: 0.58 },
  });
  // 池边的铜鹅、铜羊：同一种青铜，常年淋着水，包浆更深更暗
  M.bronzeOld = patchSurface(new THREE.MeshStandardMaterial({ color: 0x6f4722, roughness: 0.52, metalness: 1 }), {
    detailScale: 2.0, bump: 0.12, mottle: 0.25, weather: 0, topDirt: 0, streak: 0, bronze: { verdigris: 0.5, patina: 0.95 },
  });
  // 养雀笼大门的铁条：黑漆，有点反光
  M.iron = patchSurface(new THREE.MeshStandardMaterial({ color: 0x1f1d1b, roughness: 0.5, metalness: 0.55 }), {
    detailScale: 2.0, bump: 0.08, mottle: 0.2, weather: 0.3, topDirt: 0, streak: 0,
  });
  // 十二生肖的兽首：精炼红铜，色深而润、不大生锈；毛发是一丝丝錾出来的（蛇和龙没有毛，用不带细纹的那个）。
  // 与上面的青铜是同一个着色器，只是参数不同，不多编译一份
  const zodiacBronze = (fur) =>
    patchSurface(new THREE.MeshStandardMaterial({ color: 0x8a5a2a, roughness: 0.4, metalness: 1 }), {
      detailScale: 2.0, bump: 0.12, mottle: 0.2, weather: 0, topDirt: 0, streak: 0, bronze: { verdigris: 0.22, patina: 0.5, red: 1, fur },
    });
  M.bronzeFur = zodiacBronze(1);
  M.bronzeRed = zodiacBronze(0);
  // 喷嘴之类的小铜件：没有烘焙数据，就是一色的深铜
  M.brass = patchSurface(new THREE.MeshStandardMaterial({ color: 0x6b4520, roughness: 0.42, metalness: 1 }), {
    detailScale: 2.0, bump: 0.1, mottle: 0.25, weather: 0.3, topDirt: 0, streak: 0,
  });

  M.gold = patchSurface(new THREE.MeshStandardMaterial({ color: 0xe2b34a, roughness: 0.28, metalness: 1 }), {
    detailScale: 2.0, bump: 0.05, mottle: 0.1, weather: 0.2, topDirt: 0, streak: 0,
  });

  // 蓄水楼顶的"锡海"：一池静水，从上面看映着天光
  M.tankWater = patchSurface(new THREE.MeshStandardMaterial({ color: 0x4a7178, roughness: 0.1, metalness: 0.65 }), {
    detailScale: 0.4, bump: 0.0, mottle: 0.05, weather: 0, topDirt: 0, streak: 0,
  });

  M.glass = patchSurface(new THREE.MeshStandardMaterial({ color: 0x1b2a33, roughness: 0.08, metalness: 0.2 }), {
    detailScale: 0.4, bump: 0.0, mottle: 0.05, weather: 0.2, topDirt: 0, streak: 0,
  });
  // 五竹亭的彩色玻璃：一块块的颜色写在顶点色里（geo/infill.js）
  M.glassColor = patchSurface(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0.25, vertexColors: true, side: THREE.DoubleSide }), {
    detailScale: 0.4, bump: 0.0, mottle: 0.05, weather: 0.1, topDirt: 0, streak: 0,
  });
  // 从屋里看出去的窗：一片透亮的天光（自己发光 —— 屋里晒不到太阳，靠它和吊灯上的烛火提亮）。只用在室内（world/interior.js）
  M.daylight = patchSurface(new THREE.MeshStandardMaterial({ color: 0xfff3da, emissive: 0xffeecb, emissiveIntensity: 1.5, roughness: 1 }), {
    detailScale: 0.4, bump: 0.0, mottle: 0.03, weather: 0, topDirt: 0, streak: 0,
  });
  // ---- 室内（world/interior.js）。屋里晒不到太阳：照外头那套光照算，朝阳的一面墙亮、背阴的发灰发冷、天花板是黑的。
  // 所以室内另用一套材质：漫射光按"从窗子漫进来的天光"给 —— 朝上的面（地面、桌面）最亮，立面次之，朝下的（天花）最暗，
  // 方向是固定在世界里的（不跟着镜头变）；高光和反射照常用环境贴图算，金属、镜子、打蜡的地板才有反光。
  // 墙角、家具脚下的暗和窗前地上的亮，靠 interior.js 里铺的半透明贴片（inShade / inPool）
  // 镜子里照出来的"屋子"：顺着反射的视线去撞一间假想的房间 —— 脚下是暗的地板，头上是天花，七米外一圈墙，
  // 墙上隔一段一扇亮的窗、底下一道墙裙。不是真的倒影（真的要把屋子再画一遍），但有窗的亮、墙的暗，一看就是镜子
  const MIRROR_ROOM = `{
    float tF = yR.y < -0.001 ? 1.7 / -yR.y : 1e5;
    float tC = yR.y > 0.001 ? 2.6 / yR.y : 1e5;
    float tW = 7.0 / max( length( yR.xz ), 0.001 );
    float tM = min( tW, min( tF, tC ) );
    float hy = yR.y * tW;
    float az = atan( yR.z, yR.x ) * 5.5 + vYWorldPos.x * 0.11 + vYWorldPos.z * 0.07;
    float win = smoothstep( 0.22, 0.27, abs( fract( az ) - 0.5 ) ) * 0.0 + ( 1.0 - smoothstep( 0.27, 0.31, abs( fract( az ) - 0.5 ) ) ) * smoothstep( -0.95, -0.85, hy ) * ( 1.0 - smoothstep( 1.7, 1.85, hy ) );
    float bar = 1.0 - 0.75 * max( 1.0 - smoothstep( 0.0, 0.012, abs( abs( fract( az ) - 0.5 ) - 0.1 ) ), 1.0 - smoothstep( 0.0, 0.05, abs( fract( hy * 1.3 ) - 0.5 ) ) );
    vec3 wall = mix( vec3( 0.5, 0.47, 0.4 ), vec3( 0.2, 0.25, 0.2 ) * ( 1.0 - 0.3 * smoothstep( 0.5, 2.4, hy ) ), smoothstep( -0.75, -0.7, hy ) );
    // 窗里是外头：上半蓝天带几片云，下半一线树，最底下一点亮地；窗棂是深色的细线；窗两边各一条红帘
    float fz = abs( fract( az ) - 0.5 );
    vec3 sky = mix( vec3( 1.9, 2.1, 2.3 ), vec3( 0.5, 0.95, 2.1 ), smoothstep( 0.1, 1.75, hy ) );
    sky = mix( sky, vec3( 2.4, 2.4, 2.35 ), 0.55 * smoothstep( 0.35, 0.8, sin( az * 3.1 + hy * 0.6 ) * sin( hy * 9.0 + az * 1.3 ) ) * smoothstep( 0.5, 0.9, hy ) );
    float tr = hy - 0.16 - 0.1 * sin( az * 5.0 + 0.4 ) - 0.07 * sin( az * 11.0 + 1.3 ) - 0.04 * sin( az * 23.0 );
    vec3 outv = mix( mix( vec3( 0.13, 0.22, 0.1 ), vec3( 0.36, 0.5, 0.27 ), clamp( smoothstep( -0.45, 0.0, tr ) + 0.25 * sin( az * 53.0 ) * sin( hy * 31.0 ) + 0.15 * sin( az * 131.0 + hy * 17.0 ), 0.0, 1.0 ) ), sky, smoothstep( -0.06, 0.1, tr ) );
    outv = mix( vec3( 0.9, 0.86, 0.7 ), outv, smoothstep( -0.7, -0.5, hy ) );
    outv *= mix( 0.1, 1.0, bar > 0.6 ? 1.0 : 0.0 );
    wall = mix( wall, outv, win );
    float drp = smoothstep( 0.285, 0.3, fz ) * ( 1.0 - smoothstep( 0.4, 0.415, fz ) ) * smoothstep( -1.0, -0.95, hy ) * ( 1.0 - smoothstep( 2.0, 2.1, hy ) );
    wall = mix( wall, vec3( 0.42, 0.05, 0.05 ) * ( 0.7 + 0.3 * sin( az * 110.0 ) ), drp );
    vec3 flo = vec3( 0.3, 0.17, 0.09 ) * ( 1.0 + 1.6 * exp( -tF * 0.25 ) * step( tF, tW ) );
    vec3 cei = vec3( 0.2, 0.19, 0.17 );
    yEnv = tM == tW ? wall : ( tM == tF ? flo : cei );
    yEnv *= 0.92 - 0.25 * smoothstep( 0.0, 1.0, yFr );
  }`;  const inside = (mat, opts = {}, spec = 0.85) => {
    patchSurface(mat, { detailScale: 1.2, bump: 0.06, mottle: 0.05, weather: 0, topDirt: 0, streak: 0, ...opts });
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      prev(shader, renderer);
      // 反射的不是外头的天，是一间"假想的屋子"：上头是暖灰的天花、下头是暗褐的地、四周几道亮的窗 ——
      // 金属的圆面上才有一亮一暗的高光带，打蜡的地板斜着看才有窗子的反光
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `{
  vec3 yWn = inverseTransformDirection( normal, viewMatrix );
  float yIrr = 0.5 + 0.34 * max( yWn.y, 0.0 ) - 0.06 * max( -yWn.y, 0.0 ) + 0.2 * dot( yWn.xz, vec2( 0.55, 0.83 ) ) + 0.04 * abs( normal.z );
  vec3 yV = normalize( cameraPosition - vYWorldPos );
  ${mat.metalness > 0.5 && mat.roughness >= 0.1 ? "vec3 yQ = vYWorldPos * 250.0; vec3 yQw = fwidth( yQ ); float yQa = 0.045 * smoothstep( 13.0, 3.5, distance( cameraPosition, vYWorldPos ) ) * smoothstep( 0.9, 0.3, max( yQw.x, max( yQw.y, yQw.z ) ) ); vec3 yQs = sin( yQ + 0.7 ); vec3 yQc = cos( yQ + 0.7 ); yWn = normalize( yWn + yQa * 0.8 * vec3( yQc.x * yQs.y * yQs.z, yQs.x * yQc.y * yQs.z, yQs.x * yQs.y * yQc.z ) );" : ""}
        vec3 yR = reflect( -yV, yWn );
  float yRough = ${mat.roughness.toFixed(3)}; // 不用 material.roughness：那上头叠着外景用的风化花纹，反光里会映出一层云纹
  float yWin = smoothstep( 0.45 - 0.5 * yRough, 0.95, sin( atan( yR.z, yR.x ) * 3.0 + 0.7 ) ) * smoothstep( 0.6 + 0.3 * yRough, 0.08, abs( yR.y - 0.12 ) );
  vec3 yEnv = mix( vec3( 0.03, 0.02, 0.012 ), vec3( 0.62, 0.58, 0.5 ), smoothstep( -0.35, 0.7, yR.y ) ) + yWin * vec3( 5.0, 4.8, 4.2 ) * ${mat.metalness > 0.5 ? "1.0" : "0.35"} * ( 1.0 - 0.6 * yRough );
  float yFr = pow( 1.0 - max( dot( yV, yWn ), 0.0 ), 5.0 ) * ( 1.0 - yRough ) * 0.4; // 贴着面看时别反成一片白
  yEnv *= 0.8 + 0.2 * sin( yR.x * 5.0 + yR.y * 3.0 ) * sin( yR.z * 4.0 - yR.y * 3.0 );
        // r187：material.diffuseColor 对金属不再清零，金属的反射色在 specularColorBlended 里。镜子（和水晶坠子）照真金属算：没有漫射，全是反射；
        // 别的材质维持原样（金件一直按"带一点底色的亮漆"出的图，已经定了稿，不动）
        vec3 yF0 = ${mat.roughness < 0.1 ? "material.specularColorBlended" : "material.specularColor"};
        vec3 yF = yF0 + ( vec3( 1.0 ) - yF0 ) * yFr;
  ${mat.roughness < 0.1 ? MIRROR_ROOM : ''}
  outgoingLight = ${mat.roughness < 0.1 ? "material.diffuseContribution" : "material.diffuseColor"} * vec3( 1.0, 0.95, 0.87 ) * yIrr + yEnv * yF * ${spec.toFixed(2)} + totalEmissiveRadiance;
}
#include <opaque_fragment>`,
      );
    };
    const key = mat.customProgramCacheKey;
    mat.customProgramCacheKey = () => key() + '-inside12-${mat.metalness > 0.5 ? 1 : 0}-' + spec + '-' + mat.roughness;
    return mat;
  };
  const art = makeInteriorArt();
  const flat = { mottle: 0, bump: 0, detailScale: 0, macroScale: 0 }; // detailScale 0：连那层细裂纹也不要（外景石头用的）
  // 各样材质各是各的：灰泥只留一点点深浅，漆木、金、镜子是光净的（不套那层通用的云纹）
  M.inWhite = inside(new THREE.MeshStandardMaterial({ color: 0xd6cdba, roughness: 0.85 }), flat, 0.5);
  M.inWall = inside(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, map: makeDamask() }), flat, 0.9);
  M.inParquet = inside(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, map: makeParquet() }), flat, 1.0);
  M.inChecker = inside(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, map: makeChecker() }), flat, 1.0);
  M.inArt = inside(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, map: art }), flat, 0.3);
  M.inTap = inside(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, map: makeTapestries() }), { detailScale: 0, macroScale: 0, bump: 0, mottle: 0 }, 0.12);
  M.inCarpet = inside(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, map: makeCarpets() }), { detailScale: 3, bump: 0.1, mottle: 0.06 }, 0.12);
  M.inGlow = inside(new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 1, emissive: 0xffffff, emissiveMap: art, emissiveIntensity: 1.5 }), flat, 0);
  M.inFlame = inside(new THREE.MeshStandardMaterial({ color: 0x221a10, roughness: 1, emissive: 0xffb44e, emissiveMap: art, emissiveIntensity: 2.2 }), flat, 0); // 烛火：暖黄
  M.inWood = inside(new THREE.MeshStandardMaterial({ color: 0x3a2318, roughness: 0.25 }), flat, 1.0);
  M.inGold = inside(new THREE.MeshStandardMaterial({ color: 0xcfa954, roughness: 0.24, metalness: 0.9 }), flat, 1.0);
  M.inFabric = inside(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide }), { detailScale: 3, bump: 0.16, mottle: 0.1 }, 0.3);
  M.inMirror = inside(new THREE.MeshStandardMaterial({ color: 0xc4c9c6, roughness: 0.03, metalness: 1 }), flat, 0.9);
  M.inMarble = inside(new THREE.MeshStandardMaterial({ color: 0xd9d3c6, roughness: 0.25 }), { detailScale: 0.9, mottle: 0.16 }, 1.0);
  // 半透明贴片：暗的（墙角、家具脚下的阴影）和亮的（窗前地上的天光）。都不写深度，贴在面上
  M.inShade = inside(new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 1, alphaMap: art, transparent: true, opacity: 0.74, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), flat, 0);
  const poolMat = (intensity) => new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 1, emissive: 0xfff0d8, emissiveMap: art, emissiveIntensity: intensity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  M.inPool = inside(poolMat(1.5), flat, 0);
  // 太阳从窗子照进来落在地上的那一块：贴片就是窗子本身那个长方形，顶点着色器里顺着太阳光把它"投"到地上
  //（aPool 是每个顶点离地多高）。太阳不在这面墙外头的窗子，整片收掉
  M.inSun = inside(poolMat(3.4), flat, 0);
  {
    const prev = M.inSun.onBeforeCompile;
    M.inSun.onBeforeCompile = (shader, renderer) => {
      prev(shader, renderer);
      shader.uniforms.uSunDirW = shared.uSunDir;
      const i = shader.vertexShader.lastIndexOf('}');
      shader.vertexShader =
        'uniform vec3 uSunDirW;\nattribute float aPool;\nvarying vec2 vYSun;\n' +
        shader.vertexShader.slice(0, i) +
        `{
  mat4 yM = modelMatrix * instanceMatrix;
  vec4 yW = yM * vec4( position, 1.0 );
  vec3 yIn = normalize( ( yM * vec4( 0.0, 0.0, 1.0, 0.0 ) ).xyz );
  float yFace = dot( -uSunDirW, yIn );
  float yT = aPool / max( uSunDirW.y, 0.2 );
  yW.xyz -= uSunDirW * yT;
  yW.y += 0.062;
  vYSun = vec2( smoothstep( 0.06, 0.4, yFace ), yT * length( uSunDirW.xz ) );
  gl_Position = yFace < 0.05 ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * viewMatrix * yW;
}
}`;
      shader.fragmentShader = 'varying vec2 vYSun;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= vYSun.x * ( 1.0 - smoothstep( 4.2, 7.0, vYSun.y ) );\n#include <opaque_fragment>');
    };
    const key = M.inSun.customProgramCacheKey;
    M.inSun.customProgramCacheKey = () => key() + '-sun';
  }
  // 窗玻璃：屋里看出去就是外头那个世界。每座楼一张立方体贴图（镜头头一回走近这座楼时，在楼心朝六面各拍一张，见 app.js），
  // 顺着视线去取 —— 远处的天、树、别的楼方向都是对的；紧贴着楼的东西（二十几米以内）拍不进去。颜色乘 1.5：屋里看窗外是过曝的
  for (const r of ['yygIn', 'hytIn', 'fwgIn', 'xqqIn']) {
    const rt = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    rt.texture.mapping = THREE.CubeRefractionMapping;
    const m = new THREE.MeshBasicMaterial({ envMap: rt.texture, color: new THREE.Color(2.1, 2.1, 2.1), refractionRatio: 1, fog: false });
    m.customProgramCacheKey = () => 'inwin-clamp15';
    // 取小一级的那层（略微失焦，树叶的锯齿边就化开了），再褪掉两成颜色：隔着玻璃看亮处，本来就是发白的
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_fragment>', THREE.ShaderChunk.envmap_fragment.replace('textureCube( envMap, envMapRotation * reflectVec )', '( textureCube( envMap, envMapRotation * vec3( reflectVec.x, max( reflectVec.y, -0.2 * length( reflectVec.xz ) ), reflectVec.z ), ( 2.0 + 2.2 * smoothstep( 0.15, 0.215, -reflectVec.y / max( length( reflectVec.xz ), 0.001 ) ) ) ) * 0.4 + ( textureCube( envMap, envMapRotation * ( vec3( reflectVec.x, max( reflectVec.y, -0.2 * length( reflectVec.xz ) ), reflectVec.z ) + vec3( 0.003, 0.0005, -0.003 ) ), ( 2.0 + 2.2 * smoothstep( 0.15, 0.215, -reflectVec.y / max( length( reflectVec.xz ), 0.001 ) ) ) ) + textureCube( envMap, envMapRotation * ( vec3( reflectVec.x, max( reflectVec.y, -0.2 * length( reflectVec.xz ) ), reflectVec.z ) + vec3( -0.003, 0.0005, 0.003 ) ), ( 2.0 + 2.2 * smoothstep( 0.15, 0.215, -reflectVec.y / max( length( reflectVec.xz ), 0.001 ) ) ) ) + textureCube( envMap, envMapRotation * ( vec3( reflectVec.x, max( reflectVec.y, -0.2 * length( reflectVec.xz ) ), reflectVec.z ) + vec3( 0.0005, -0.0005, 0.003 ) ), ( 2.0 + 2.2 * smoothstep( 0.15, 0.215, -reflectVec.y / max( length( reflectVec.xz ), 0.001 ) ) ) ) + textureCube( envMap, envMapRotation * ( vec3( reflectVec.x, max( reflectVec.y, -0.2 * length( reflectVec.xz ) ), reflectVec.z ) + vec3( -0.0005, -0.0005, -0.003 ) ), ( 2.0 + 2.2 * smoothstep( 0.15, 0.215, -reflectVec.y / max( length( reflectVec.xz ), 0.001 ) ) ) ) ) * 0.15 )') + '\noutgoingLight = mix( vec3( dot( outgoingLight, vec3( 0.3, 0.55, 0.15 ) ) ), outgoingLight, 0.78 );\n// 朝下看的那一段（贴图里近处地面被裁掉、是空的）：换成一片匀的底色 —— 取压平方向上很糊的一级，再把被空洞冲淡的颜色拉回来、压暗一点\n{ float kD = smoothstep( 0.15, 0.215, -reflectVec.y / max( length( reflectVec.xz ), 0.001 ) ); if ( kD > 0.0 ) { vec3 cF = textureCube( envMap, envMapRotation * vec3( reflectVec.x, max( reflectVec.y, -0.11 * length( reflectVec.xz ) ), reflectVec.z ), 6.0 ).rgb; float lF = dot( cF, vec3( 0.3, 0.55, 0.15 ) ); cF = max( mix( vec3( lF ), cF, 1.45 ), 0.0 ) * 0.82; outgoingLight = mix( outgoingLight, cF, kD ); } }\n// 逆光那一面的水面反光在贴图里是成片的极亮点，隔着窗会糊成一片白雾：把亮度压在天空那一档\n{ float yL = max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) ); float yK = reflectVec.y < -0.02 ? 1.5 : 9.0; if ( yL > yK ) { outgoingLight *= ( yK + ( reflectVec.y < -0.02 ? 0.3 * log( 1.0 + ( yL - yK ) * 2.0 ) : 0.04 * ( yL - yK ) ) ) / yL; if ( reflectVec.y < -0.02 ) outgoingLight = mix( outgoingLight, vec3( 0.62, 0.72, 0.84 ) * yK, 0.4 ); } }');
    };
    m.userData.cube = rt;
    M['inWin_' + r] = m;
  }  // 今天福海上的脚踏船：玻璃钢船身刷的黄漆（不风化 —— 它本来就是今天的东西）
  M.paintYellow = patchSurface(new THREE.MeshStandardMaterial({ color: 0xe0b11e, roughness: 0.45 }), {
    detailScale: 0.5, bump: 0.02, mottle: 0.05, weather: 0, topDirt: 0.05, streak: 0,
  });
  // 琉璃面砖（法慧寺多宝琉璃塔的塔身：绿、蓝、紫、黄几色琉璃砖）和毡帐的白毡
  const glazePanel = (color) => patchSurface(new THREE.MeshStandardMaterial({ color, roughness: 0.32 }), {
    detailScale: 0.5, bump: 0.05, mottle: 0.12, weather: 0.05, topDirt: 0.05, streak: 0.05,
  });
  M.paintGreen = glazePanel(0x2b6e45);
  // 绿琉璃砖砌的墙面（安佑宫的槛墙、琉璃门的上身）：看得出一块块砖缝
  M.glazeBrick = patchSurface(new THREE.MeshPhysicalMaterial({ color: 0x35604a, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.25 }), {
    detailScale: 0.5, bump: 0.12, mottle: 0.5, weather: 0.25, topDirt: 0.05, streak: 0.3, ashlar: [0.19, 0.38],
  });
  M.paintBlue = glazePanel(0x24488a);
  M.paintPurple = glazePanel(0x4a3350);
  M.felt = patchSurface(new THREE.MeshStandardMaterial({ color: 0xe6dfcd, roughness: 0.97 }), {
    detailScale: 1.2, bump: 0.15, mottle: 0.12, weather: 0.1, topDirt: 0.1, streak: 0.05,
  });

  return M;
}
