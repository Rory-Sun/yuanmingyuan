import * as THREE from 'three';
import { patchSurface } from './patch.js';
import { shared } from '../core/shared.js';
import { L } from '../world/layout.js';
import { makeChecker, makeDamask, makeInteriorArt, makeParquet } from './interiortex.js';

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
  M.stoneAshlar = patchSurface(new THREE.MeshStandardMaterial({ color: 0xd4d0c4, roughness: 0.68 }), {
    detailScale: 0.8, bump: 0.4, mottle: 0.2, ageTint: [0.66, 0.64, 0.58], lived: livedStone, ashlar: [0.6, 1.5],
  });

  // 太湖石、笋石：青灰色，孔窍多、表面糙。不套"青白石"的成色（那会把它们复原成一色的白）
  M.taihu = patchSurface(new THREE.MeshStandardMaterial({ color: 0x858987, roughness: 0.93 }), {
    detailScale: 1.3, bump: 0.75, mottle: 0.32, weather: 0,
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
  // edge：剪边的颜色（檐口几垄换成另一色琉璃，方壶胜境一带的楼阁、亭子画上是绿瓦黄边、蓝瓦黄边）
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
  M.tileBlue = tiles(0x1f4f9a);
  M.tileYellow = tiles(0xd99a1a);
  M.tileGreen = tiles(0x2f7a4c);
  M.tileGreenJ = tiles(0x2f7a4c, 0xd99a1a);
  M.tileBlueJ = tiles(0x1f4f9a, 0xd99a1a);
  M.glazeBlue = glaze(0x1f4f9a);
  M.glazeYellow = glaze(0xd99a1a);
  M.glazeGreen = glaze(0x2f7a4c);

  // 园墙：红墙身、青灰瓦顶
  M.redwall = patchSurface(new THREE.MeshStandardMaterial({ color: 0x8e3626, roughness: 0.92 }), {
    detailScale: 0.5, bump: 0.25, mottle: 0.22, weather: 0.3, topDirt: 0,
  });
  M.tileGrey = patchSurface(new THREE.MeshStandardMaterial({ color: 0x4b4f52, roughness: 0.8 }), {
    detailScale: 2.0, bump: 0.6, mottle: 0.3, weather: 0.2,
  });

  // ---- 中式殿宇（圆明园中轴）----
  // 灰筒瓦：不上釉的布瓦，和西洋楼的琉璃瓦是两种东西
  M.tileGreyRoof = patchSurface(new THREE.MeshStandardMaterial({ color: 0x5d6163, roughness: 0.86, vertexColors: true }), {
    detailScale: 0.8, bump: 0.3, mottle: 0.26, weather: 0.3, streak: 0.5, topDirt: 0.2, uvMode: 'tile',
  });
  // 灰瓦绿剪边（月地云居：《四十景图》上屋面是灰的，檐口一道深绿）
  M.tileGreyGJ = patchSurface(new THREE.MeshStandardMaterial({ color: 0x5d6163, roughness: 0.86, vertexColors: true }), {
    detailScale: 0.8, bump: 0.3, mottle: 0.26, weather: 0.3, streak: 0.5, topDirt: 0.2, uvMode: 'tile', tileEdge: [0.36, 1.05, 0.62, 0.75],
  });
  // 黑琉璃瓦绿剪边（文源阁：仿天一阁，取"水克火"的意思）
  M.tileBlackGJ = patchSurface(new THREE.MeshStandardMaterial({ color: 0x2c2f33, roughness: 0.5, vertexColors: true }), {
    detailScale: 0.8, bump: 0.3, mottle: 0.2, weather: 0.25, streak: 0.4, topDirt: 0.15, uvMode: 'tile', tileEdge: [0.36, 1.05, 0.62, 0.75],
  });
  // 稻田：一块块灌着水的田，稻子抽了穗（盛时才有）
  M.paddy = patchSurface(new THREE.MeshStandardMaterial({ color: 0x5d7230, roughness: 0.95 }), {
    detailScale: 0.5, bump: 0.5, mottle: 0.7, weather: 0,
  });
  // 苏式彩画：中间一个"包袱"，两头箍头。贴图要到切去中轴时才画（见 world/jz/suhua.js）
  M.caihuaSu = patchSurface(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.66 }), {
    detailScale: 1.4, bump: 0.08, mottle: 0.1, weather: 0.3, topDirt: 0, streak: 0, uvMode: 'paint', paintTex: shared.uPaintSu,
  });
  // 隔扇门窗
  M.lattice = patchSurface(new THREE.MeshStandardMaterial({ color: 0x7a2318, roughness: 0.6 }), {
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
    detailScale: 0.5, bump: 0.12, mottle: 0.09, weather: 0.5, topDirt: 0.2, lived: { tone: 0.97, tint: [1, 1, 1], cloud: 0.04, grime: 1.2, block: 0, floors: [0, 0] },
  });
  // 青砖：槛墙、墙的下碱
  M.brick = patchSurface(new THREE.MeshStandardMaterial({ color: 0x6f7376, roughness: 0.9 }), {
    detailScale: 1.0, bump: 0.3, mottle: 0.2, weather: 0.4, topDirt: 0.3, ashlar: [0.075, 0.3],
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

  // 檐下木构：朱红油饰
  M.wood = patchSurface(new THREE.MeshStandardMaterial({ color: 0x7a2318, roughness: 0.6 }), {
    detailScale: 1.4, bump: 0.15, mottle: 0.12, weather: 0.4, topDirt: 0,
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
  // 从屋里看出去的窗：一片透亮的天光（自己发光 —— 屋里晒不到太阳，靠它和吊灯上的烛火提亮）。只用在室内（world/interior.js）
  M.daylight = patchSurface(new THREE.MeshStandardMaterial({ color: 0xfff3da, emissive: 0xffeecb, emissiveIntensity: 1.5, roughness: 1 }), {
    detailScale: 0.4, bump: 0.0, mottle: 0.03, weather: 0, topDirt: 0, streak: 0,
  });
  // ---- 室内（world/interior.js）。屋里晒不到太阳：照外头那套光照算，朝阳的一面墙亮、背阴的发灰发冷、天花板是黑的。
  // 所以室内另用一套材质，颜色八成半按"均匀的暖光"直接给（正对着镜头的面略亮一点，家具才有起伏），只留一成半真实光照
  const inside = (mat, opts = {}) => {
    patchSurface(mat, { detailScale: 1.2, bump: 0.06, mottle: 0.05, weather: 0, topDirt: 0, streak: 0, ...opts });
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      prev(shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight = mix( outgoingLight - totalEmissiveRadiance, diffuseColor.rgb * vec3( 1.0, 0.96, 0.9 ) * ( 0.64 + 0.36 * abs( normal.z ) ), 0.86 ) + totalEmissiveRadiance;\n#include <opaque_fragment>',
      );
    };
    const key = mat.customProgramCacheKey;
    mat.customProgramCacheKey = () => key() + '-inside';
    return mat;
  };
  const art = makeInteriorArt();
  M.inWhite = inside(new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.9 }));
  M.inWall = inside(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, map: makeDamask() }), { mottle: 0.02, bump: 0 });
  M.inParquet = inside(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, map: makeParquet() }), { mottle: 0.02, bump: 0 });
  M.inChecker = inside(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, map: makeChecker() }), { mottle: 0.02, bump: 0 });
  M.inArt = inside(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, map: art }), { mottle: 0, bump: 0 });
  M.inGlow = inside(new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 1, emissive: 0xffffff, emissiveMap: art, emissiveIntensity: 1.25 }), { mottle: 0, bump: 0 });
  M.inWood = inside(new THREE.MeshStandardMaterial({ color: 0x5b3422, roughness: 0.5 }), { detailScale: 1.6, mottle: 0.16 });
  M.inGold = inside(new THREE.MeshStandardMaterial({ color: 0xd8ae52, roughness: 0.34, metalness: 0.5 }), { mottle: 0.08 });
  M.inFabric = inside(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, side: THREE.DoubleSide }), { detailScale: 3, bump: 0.12, mottle: 0.1 });
  M.inMirror = inside(new THREE.MeshStandardMaterial({ color: 0xb9c9d0, roughness: 0.12 }), { mottle: 0.03, bump: 0 });
  M.inMarble = inside(new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.4 }), { detailScale: 0.9, mottle: 0.14 });
  // 今天福海上的脚踏船：玻璃钢船身刷的黄漆（不风化 —— 它本来就是今天的东西）
  M.paintYellow = patchSurface(new THREE.MeshStandardMaterial({ color: 0xe0b11e, roughness: 0.45 }), {
    detailScale: 0.5, bump: 0.02, mottle: 0.05, weather: 0, topDirt: 0.05, streak: 0,
  });
  // 琉璃面砖（法慧寺多宝琉璃塔的塔身：绿、蓝、紫、黄几色琉璃砖）和毡帐的白毡
  const glazePanel = (color) => patchSurface(new THREE.MeshStandardMaterial({ color, roughness: 0.32 }), {
    detailScale: 0.5, bump: 0.05, mottle: 0.12, weather: 0.05, topDirt: 0.05, streak: 0.05,
  });
  M.paintGreen = glazePanel(0x2b6e45);
  M.paintBlue = glazePanel(0x24488a);
  M.paintPurple = glazePanel(0x5a3768);
  M.felt = patchSurface(new THREE.MeshStandardMaterial({ color: 0xe6dfcd, roughness: 0.97 }), {
    detailScale: 1.2, bump: 0.15, mottle: 0.12, weather: 0.1, topDirt: 0.1, streak: 0.05,
  });

  return M;
}
