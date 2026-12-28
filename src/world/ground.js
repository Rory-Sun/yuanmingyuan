import * as THREE from 'three';
import { createNoise2D } from '../lib/noise.js';
import { L, distToAxis, poolOutline, moundRuinHeight, hillHeight } from './layout.js';
import { markOutside } from './extent.js';
import { farWater } from './farwater.js';
import { shared } from '../core/shared.js';

// 地面遮罩覆盖的世界范围（正方形）
// 每米 5 个像素
const MASK = { x0: -430, z0: -140, w: 890, h: 300, k: 4 };

const smooth = (a, b, t) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/**
 * 地面遮罩：R = 条石铺地，G = 打理过的地（0.5 = 素土的院子，1 = 草坪），B = 今日遗址上被踩实的裸土。
 * 用 2D 画布把总平面直接"画"出来，着色器按遮罩混合材质。
 */
function drawMask() {
  const rw = MASK.w * MASK.k;
  const rh = MASK.h * MASK.k;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = rw;
    c.height = rh;
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, rw, rh);
    g.fillStyle = '#fff';
    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    return [c, g];
  };
  const k = MASK.k;
  const X = (x) => (x - MASK.x0) * k;
  const Z = (z) => (z - MASK.z0) * k;
  const rect = (g, x0, z0, x1, z1) => g.fillRect(X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * k);
  const poly = (g, pts) => {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1]))));
    g.closePath();
    g.fill();
  };
  const disc = (g, x, z, r) => {
    g.beginPath();
    g.arc(X(x), Z(z), r * k, 0, Math.PI * 2);
    g.fill();
  };
  const line = (g, x0, z0, x1, z1, w) => {
    g.lineWidth = w * k;
    g.beginPath();
    g.moveTo(X(x0), Z(z0));
    g.lineTo(X(x1), Z(z1));
    g.stroke();
  };

  const P = L.plaza;
  const [cR, gR] = mk();
  const [cG, gG] = mk();
  const [cB, gB] = mk();

  // ---- R：铺地 ----
  poly(gR, poolOutline(120, 3.4, 0)); // 池畔（外缘取平滑的椭圆，不跟着菊花瓣起伏）
  rect(gR, -14.5, L.niche.baseZ0, 14.5, 4.2); // 石龛前
  rect(gR, -2.7, 17, 2.7, 50); // 中轴御路
  const TZ = L.towers[0].z; // 两座喷水塔和水池在一条东西线上（遗址），广场的东西横路就走这条线，往东一直通到线法山
  rect(gR, P.x0 + 2, TZ - 2, P.x1 - 2, TZ + 2); // 东西横路
  for (const t of L.towers) {
    disc(gR, t.x, t.z, L.towerPoolR + 3.4); // 喷水塔环路
  }
  rect(gR, P.x0 + 1.5, 3, P.x0 + 5, P.z1 - 3); // 东西两条边路
  rect(gR, P.x1 - 5, 3, P.x1 - 1.5, P.z1 - 3);
  rect(gR, P.x0 + 1.5, P.z1 - 6.5, P.x1 - 1.5, P.z1 - 3); // 南边路
  disc(gR, L.guan.x, L.guan.z - 3.5, 11); // 观水法前月台
  rect(gR, -14, L.guan.z - 3, 14, L.guan.z + 3);
  for (const s of [-1, 1]) rect(gR, s * 27 - 4.5, -1, s * 27 + 4.5, 6); // 大台阶落脚处
  // 西院（海晏堂）：从门洞向西的甬路，绕楼一圈的散水，楼前的大月台
  const H = L.hyt;
  const C = L.court;
  rect(gR, H.x + 6.5, H.z - 5.3, H.x + 25.6, H.z + 5.3); // 正楼与蓄水楼之间的小院
  rect(gR, H.x + 77.5, H.z - 12.5, H.x + 86, H.z + 12.5); // 蓄水楼东头大台阶落脚处
  rect(gR, H.x + 84, H.z - 2, P.x0 + 5, H.z + 2); // 从台阶脚下往东一条甬路，接上大水法这一院的边路（两院之间隔着二十多米，遗址上这一段今天是树和现代的路，原来怎么接的不清楚）
  rect(gR, H.x - 10, H.z - H.w / 2 - 6, H.x + 12, H.z - H.w / 2 - 2); // 楼北的路
  rect(gR, H.x + 8, H.z - H.w / 2 - 6, H.x + 12, H.z - 12); // 拐向蓄水楼北的花园
  rect(gR, H.x + 8, H.z - 15.2, P.x0 + 5, H.z - 12); // 花园里贴着蓄水楼北面的一条路，往东通到东院
  for (const [gx, gz, gr] of [[30.45, -24.5, 6.2], [50.55, -30, 8.4], [70.25, -25.7, 6.2]]) disc(gR, H.x + gx, H.z + gz, gr); // 花园三个喷泉池的池畔（位置同 haiyantang.js）
  rect(gR, H.x - 10, H.z + H.w / 2 + 2, P.x0 + 5, H.z + H.w / 2 + 6); // 楼南的路，一直通到东院的横路
  rect(gR, H.x - 46, H.z - 30, H.x - 6, H.z + 30); // 楼前月台
  disc(gR, H.x - 46, H.z, 30);
  for (const s of [-1, 1]) disc(gR, H.x, H.z + s * 36, 7.6); // 楼南楼北两个小喷泉池的池畔
  // 方外观一带：东西向的甬路从海晏堂的月台一直通到养雀笼，路上两座八角亭各有一圈月台；
  // 方外观门前到水沟之间是墁地，过桥往南一条直路穿过两块花池、绕过小喷泉池到五竹亭
  const F = L.fwg;
  const ZH = L.zhu;
  const Y = L.yql;
  rect(gR, C.x0, H.z - 2, L.hytWest + 9, H.z + 2);
  for (const s of [-1, 1]) disc(gR, F.x + s * 19, H.z, 6.6);
  rect(gR, F.x - 15.5, F.z - 0.5, F.x + 15.5, F.z + 5.2);
  rect(gR, F.x - 1.7, H.z + 2, F.x + 1.7, ZH.z - 3);
  disc(gR, ZH.x, ZH.z - 11, 5.4);
  rect(gR, ZH.x - 30, ZH.z - 6.6, ZH.x + 30, ZH.z - 3.4); // 五竹亭廊前的一条横路
  rect(gR, Y.x, Y.z - 7, Y.x + 9.5, Y.z + 7); // 养雀笼东面门前
  rect(gR, L.apronX, Y.z - 3.2, Y.x - 5, Y.z + 3.2); // 西面门前的路
  disc(gR, Y.x - 13, Y.z, 8.5);
  // 最西头一院：甬路往西接到谐奇趣楼北的圆池，再往北过花园门到黄花阵；谐奇趣楼前是一块月台，一直铺到湖边
  const Q = L.xqq;
  const MZ = L.maze;
  const gateZ = MZ.z + MZ.south + 10;
  rect(gR, MZ.x - 2, Y.z - 3.2, L.apronX + 1, Y.z + 3.2);
  disc(gR, Q.x, Q.fountainZ, 9.2);
  rect(gR, Q.x - 2.2, Q.fountainZ, Q.x + 2.2, Q.z - 5); // 圆池到楼北台阶
  rect(gR, Q.x - 14, Q.z - 10.5, Q.x + 14, Q.z - 5); // 楼北台阶落脚处
  rect(gR, Q.x - 32.6, Q.z - 20.1, Q.x - 2, Q.z - 16.9); // 蓄水楼门前朝东的甬路
  rect(gR, Q.x - 33.2, Q.z - 22.5, Q.x - 30, Q.z - 14.5);
  rect(gR, MZ.x - 2, gateZ, MZ.x + 2, Y.z); // 往北到花园门
  rect(gR, MZ.x - 9, gateZ, MZ.x + 9, gateZ + 5);
  rect(gR, MZ.x - MZ.hw - 1, MZ.z - MZ.north - 1, MZ.x + MZ.hw + 1, MZ.z + MZ.south + 1); // 阵里整个墁地
  rect(gR, Q.x - 30, Q.z + 5, Q.x + 30, Q.z + 30); // 楼前月台
  disc(gR, Q.x, Q.z + 30, 7.5);
  // 东段：横路出东墙，穿过线法山门，绕山一圈，出东门到方河；方河四岸一圈墁地，东岸是线法画的"戏台"
  const XF = L.xf;
  const E = L.east;
  rect(gR, P.x1 - 2, XF.z - 2, XF.hillX - XF.hillR - 3, XF.z + 2);
  rect(gR, XF.gateX - 4, XF.z - 9, XF.gateX + 4, XF.z + 9);
  gR.lineWidth = 3.2 * k;
  gR.beginPath();
  gR.arc(X(XF.hillX), Z(XF.z), (XF.hillR + 3.4) * k, 0, Math.PI * 2);
  gR.stroke();
  const spiral = (g, w) => {
    const pitch = (XF.hillR - XF.hillTop) / XF.turns;
    g.lineWidth = w * k;
    g.beginPath();
    for (let i = 0; i <= 240; i++) {
      const t = (i / 240) * XF.turns;
      const r = XF.hillR - pitch * t - XF.pathW / 2;
      const a = Math.PI + t * Math.PI * 2;
      const px = X(XF.hillX + Math.cos(a) * r);
      const pz = Z(XF.z + Math.sin(a) * r);
      if (i) g.lineTo(px, pz);
      else g.moveTo(px, pz);
    }
    g.stroke();
  };
  spiral(gR, XF.pathW - 0.5);
  disc(gR, XF.hillX, XF.z, XF.hillTop - 0.3);
  rect(gR, XF.hillX + XF.hillR + 3, XF.z - 2, XF.lakeX0 - 2, XF.z + 2);
  rect(gR, XF.egateX - 4, XF.z - 9, XF.egateX + 4, XF.z + 9);
  rect(gR, XF.lakeX0 - 7, XF.z - XF.lakeHW - 5, XF.lakeX1 + 5, XF.z + XF.lakeHW + 5);
  rect(gR, XF.lakeX1, XF.z - XF.lakeHW - 16, XF.backX, XF.z + XF.lakeHW + 16);

  // ---- G：楼前楼后甬路以外的地 = 素土（0.5），只有绿篱围着的花坛里是种了草的（1）；再往外、墙根树底下是野草地（0） ----
  // 【图】铜版画《大水法正面》《观水法正面》《海晏堂南面》《方外观正面》：甬路之间都是光地，零星几丛草；没有一幅画着大片草坪
  gG.fillStyle = '#808080';
  gG.filter = 'blur(6px)';
  rect(gG, P.x0, P.z0, P.x1, P.z1);
  rect(gG, C.x0 + 6, C.z0 + 6, C.x1, C.z1 - 14);
  rect(gG, L.apronX - 4, Y.z - 24, C.x0 + 8, Y.z + 24);
  rect(gG, Q.x - 38, Q.z - 48, Q.x + 38, Q.z + 38);
  rect(gG, MZ.x - 14, gateZ - 6, MZ.x + 14, Y.z);
  rect(gG, XF.gateX - 14, XF.z - 14, XF.gateX + 10, XF.z + 14);
  gG.filter = 'none';
  gG.fillStyle = '#fff';
  for (const s of [-1, 1]) {
    const bx = [s * 4.4, s * (P.x1 - 6.2)].sort((a, b) => a - b);
    rect(gG, bx[0], 38.8, bx[1], P.z1 - 7.8); // 大水法前两块花坛（同 garden.js）
    const hz = [H.z + s * 32.5, H.z + s * 44].sort((a, b) => a - b);
    rect(gG, H.x - 38, hz[0], H.x - 12, hz[1]); // 海晏堂月台两侧的花坛（同 haiyantang.js）
  }
  // ---- 甬路两边的石子路边：【图】《大水法正面》《观水法正面》上，石板路两边各镶一道细石子 ----
  // 每条路先画宽出半米的一条，再把路心挖掉，剩下两道边；路口处自然连通
  const [, gP] = mk();
  const EDGE = 0.55;
  const lanes = [
    [-2.7, 17, 2.7, 50], [P.x0 + 2, TZ - 2, P.x1 - 2, TZ + 2],
    [P.x0 + 1.5, 3, P.x0 + 5, P.z1 - 3], [P.x1 - 5, 3, P.x1 - 1.5, P.z1 - 3], [P.x0 + 1.5, P.z1 - 6.5, P.x1 - 1.5, P.z1 - 3],
  ];
  const rounds = [...L.towers.map((t) => [t.x, t.z, L.towerPoolR + 3.4]), [L.guan.x, L.guan.z - 3.5, 11]];
  for (const [x0, z0, x1, z1] of lanes) rect(gP, x0, z0, x1, z1);
  for (const [x, z, r] of rounds) disc(gP, x, z, r);
  gP.fillStyle = '#000';
  for (const [x0, z0, x1, z1] of lanes) rect(gP, x0 + EDGE, z0 + EDGE, x1 - EDGE, z1 - EDGE);
  for (const [x, z, r] of rounds) disc(gP, x, z, r - EDGE);
  poly(gP, poolOutline(120, 3.4, 0));
  rect(gP, -14.5, L.niche.baseZ0, 14.5, 4.2);

  // ---- B：遗址上的裸土 ----
  gB.filter = 'blur(10px)';
  rect(gB, -70, TZ + 3, 70, TZ + 12); // 游人走出来的东西向土路（池南到树荫之间）
  poly(gB, poolOutline(60, 1.5)); // 干涸的水池
  rect(gB, -16, -3, 16, 5);
  line(gB, 0, 30, 0, 56, 9);
  disc(gB, L.guan.x, L.guan.z, 10);
  for (const t of L.towers) disc(gB, t.x, t.z, 6.5);
  // 海晏堂遗址：楼前的大蚌壳一带被游人踩实，蓄水楼的土台四周也是裸土
  rect(gB, H.x - 40, H.z - 18, H.x - 4, H.z + 18);
  rect(gB, H.x + 20, H.z - 14, P.x0 + 2, H.z + 14);
  for (const [gx, gz] of [[30.45, -24.5], [70.25, -25.7]]) disc(gB, H.x + gx, H.z + gz, 5.5); // 花园里两个还认得出的池子
  line(gB, C.x1 + 6, TZ + 8, H.x - 30, H.z + 22, 7); // 从东院过来的游人道
  // 方外观遗址：石柱四周和门前的桥一带是清理出来的裸土；水沟是考古清出来的一道浅槽；养雀笼原址今天是露天堆放石构件的场地
  rect(gB, F.x - 16, F.z - 13, F.x + 16, F.z + 9);
  rect(gB, F.x - 6, F.z + 9, F.x + 24, F.z + 22);
  disc(gB, F.x + 19, H.z, 7);
  line(gB, H.x - 36, H.z + 6, F.x + 22, H.z + 2, 6); // 从海晏堂走过来的游人道
  rect(gB, Y.x - 15, Y.z - 19, Y.x + 15, Y.z + 19);
  line(gB, F.x - 16, H.z + 14, Y.x + 15, H.z + 16, 6);
  // 谐奇趣遗址：一片清理出来的残石场，北边一条东西向的游人道，楼北的圆池四周，往北到迷宫南口的路
  rect(gB, Q.x - 15, Q.z - 8, Q.x + 17, Q.z + 12);
  rect(gB, Q.x - 9, Q.z + 12, Q.x + 8, Q.z + 27);
  line(gB, Y.x - 15, Q.z - 20, Q.x - 34, Q.z - 18, 6);
  disc(gB, Q.x, Q.fountainZ, 7.5);
  line(gB, Q.x + 4, Q.fountainZ - 6, MZ.x + 2, gateZ - 6, 5);
  rect(gB, MZ.x - MZ.hw - 4, MZ.z + MZ.south, MZ.x + MZ.hw + 4, MZ.z + MZ.south + 5);
  // 东段今天：林间一条往东的土路到线法山门遗址为止；山上的盘道还走得出来；方河四岸是踩实的土岸，西岸一小块空场
  line(gB, 60, XF.z - 3, XF.gateX + 6, XF.z, 6);
  spiral(gB, XF.pathW);
  disc(gB, XF.hillX, XF.z, XF.hillTop);
  line(gB, XF.hillX + XF.hillR, XF.z, XF.lakeX0 - 6, XF.z, 5);
  disc(gB, XF.egateX, XF.z, 7);
  rect(gB, XF.lakeX0 - 13, XF.z - 9, XF.lakeX0, XF.z + 9);
  for (const s of [-1, 1]) rect(gB, XF.lakeX0 - 3, XF.z + s * (XF.lakeHW + 3) - 2, XF.lakeX1 + 4, XF.z + s * (XF.lakeHW + 3) + 2);
  rect(gB, XF.lakeX1, XF.z - XF.lakeHW - 4, XF.lakeX1 + 5, XF.z + XF.lakeHW + 4);

  const dR = gR.getImageData(0, 0, rw, rh).data;
  const dG = gG.getImageData(0, 0, rw, rh).data;
  const dB = gB.getImageData(0, 0, rw, rh).data;
  const dP = gP.getImageData(0, 0, rw, rh).data;
  const out = new Uint8Array(rw * rh * 4);
  for (let i = 0; i < rw * rh; i++) {
    out[i * 4] = dR[i * 4];
    // 铺地上的 G 另有用处：1 = 石子路边
    out[i * 4 + 1] = dR[i * 4] > 127 ? dP[i * 4] : dG[i * 4];
    out[i * 4 + 2] = dB[i * 4];
    out[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(out, rw, rh, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const FRAG_PARS = /* glsl */ `
uniform sampler2D uGDetail;
uniform sampler2D uGMask;
uniform float uGroundP;
uniform vec4 uGRect; // 遮罩覆盖的范围：左上角 xy，宽高的倒数 zw
uniform float uGFore; // 世界 x 小于它的铺地是海晏堂的前庭
uniform float uGAxis; // 海晏堂中轴线的世界 z
uniform vec4 uGTrack; // 一条踩出来的土道（山高水长的马道）：两头的世界 xz；两头重合 = 没有
uniform vec3 uGPave; // 铺地的底色
uniform vec3 uGSun; // 太阳的方向
uniform sampler2D uGLake; // 隔壁景区的水面（farwater.js）：R 盛时、G 今天
uniform vec4 uGLakeR; // 它覆盖的范围，写法同 uGRect
uniform float uGLakeOn; // 1 = 照它涂成水（远处的粗地面；本景区的细地面另有真的水面）
uniform float uGWater; // 1 = 这片地的遮罩 A 通道记着湖床；-1 = 外圈的粗网格，不看遮罩，只有压到水面以下的部分算湖床
varying vec3 vGW;
varying float vGOut; // 离园墙多远（米），园内是负的
float gHash( vec2 p ) {
  vec3 q = fract( p.xyx * vec3( 0.1031, 0.1030, 0.0973 ) );
  q += dot( q, q.yzx + 33.33 );
  return fract( ( q.x + q.y ) * q.z );
}
// 格子编号先折回 0–255 再取随机数：离原点一两公里的地方编号上万，同一个格点从左右两格算出来差着舍入误差，被放大成一条条黑线
float gVal( vec2 p ) {
  vec2 i = mod( floor( p ), 256.0 );
  vec2 j = mod( i + 1.0, 256.0 );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( gHash( i ), gHash( vec2( j.x, i.y ) ), f.x ), mix( gHash( vec2( i.x, j.y ) ), gHash( j ), f.x ), f.y );
}
vec3 gPerturb( vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir ) {
  vec3 sx = dFdx( surfPos );
  vec3 sy = dFdy( surfPos );
  vec3 r1 = cross( sy, surfNorm );
  vec3 r2 = cross( surfNorm, sx );
  float det = dot( sx, r1 ) * faceDir;
  vec3 grad = sign( det ) * ( dHdxy.x * r1 + dHdxy.y * r2 );
  return normalize( abs( det ) * surfNorm - grad );
}
`;

// 西洋楼这一片地的两条距离：离"栽了树的范围"多远、离中轴多远
const MAIN_WOOD = `float gAx = min( min( length( gp - vec2( clamp( gp.x, ${(L.apronX + 10).toFixed(1)}, 0.0 ), ${L.hyt.z.toFixed(1)} ) ), length( gp - vec2( ${L.xqq.x.toFixed(1)}, clamp( gp.y, ${(L.maze.z - 35).toFixed(1)}, ${(L.xqq.z + 38).toFixed(1)} ) ) ) ), length( gp - vec2( clamp( gp.x, 0.0, 440.0 ), ${L.xf.z.toFixed(1)} ) ) );`;
const MAIN_DIST = `float gDist = min( min( length( gp - vec2( clamp( gp.x, ${L.yql.x.toFixed(1)}, 0.0 ), ${(L.hyt.z - 4).toFixed(1)} ) ), length( gp - vec2( ${(L.xqq.x - 2).toFixed(1)}, clamp( gp.y, ${L.maze.z.toFixed(1)}, ${(L.xqq.z + 4).toFixed(1)} ) ) ) ), length( gp - vec2( clamp( gp.x, 0.0, 420.0 ), ${L.xf.z.toFixed(1)} ) ) ); // 从大水法到养雀笼的整条中轴，加上谐奇趣到黄花阵的那一段`;

const fragColor = ({ wood, dist }) => /* glsl */ `
vec2 gp = vGW.xz;
vec4 g1 = texture2D( uGDetail, gp * 0.37 );
vec4 g2 = texture2D( uGDetail, gp * 0.047 + vec2( 0.37, 0.11 ) );
vec4 g3 = texture2D( uGDetail, gp * 0.0083 + vec2( 0.71, 0.53 ) );
vec4 g0 = texture2D( uGDetail, gp * 2.3 + vec2( 0.13, 0.57 ) ); // 草叶尺度的细颗粒
vec2 gmuv = ( gp - uGRect.xy ) * uGRect.zw;
vec4 gm = vec4( 0.0 );
float gIn = 0.0;
if ( gmuv.x > 0.0 && gmuv.x < 1.0 && gmuv.y > 0.0 && gmuv.y < 1.0 ) { gm = texture2D( uGMask, gmuv ); gIn = 1.0; }
float gPatch = g2.b * 0.6 + g3.b * 0.4;

vec2 gFp = fwidth( gp ); // 一个像素盖住地上多少米。导数都在这里先取好：放进 if 里，D3D 的着色器编译器会把分支压平，等于没有分支
float gPix = max( gFp.x, gFp.y );
vec2 gPx = dFdx( gp );
vec2 gPy = dFdy( gp );

// 复原像潮水一样从中轴向四周漫开
${dist}
// 到最后一口气漫到天边：否则三百米以外永远是深秋的枯草，升到高处一眼就看到园子外面一圈黄地
float gRad = uGroundP * 330.0 + pow( uGroundP, 7.0 ) * 1900.0;
float gL = clamp( ( gRad - gDist ) / ( 46.0 + gDist * 0.12 ), 0.0, 1.0 );
gL = gL * gL * ( 3.0 - 2.0 * gL );

// 栽了树的范围以外：不是一马平川的草地，而是成片的林子 —— 用几十米见方的深色块来暗示树冠连成的一片
${wood}
float gWood = smoothstep( 0.36, 0.66, g3.b * 0.5 + g2.b * 0.3 + g1.b * 0.2 ) * smoothstep( 84.0, 170.0, gAx ) * 0.8;

// 水底（只有带水面的那一片地用得上）：遮罩的 A 通道 = 0 的地方是湖床，一色的深泥
// 外圈粗网格压到水面以下的部分也算（不然区块边上的水底露出一条草色的硬边）
float gBed = max( max( uGWater, 0.0 ) * ( 1.0 - gm.a ) * gIn, abs( uGWater ) * ( 1.0 - smoothstep( -1.4, -0.9, vGW.y ) ) );
// 岸坡：草长到离水一两尺的地方就断断续续，露出土；贴着水的一截常年湿着发黑；水底越深越暗
float gBankK = 0.0;
float gBankW = 0.0;
if ( uGWater > 0.5 && gBed > 0.01 ) {
  float gBn = vGW.y + ( g1.b - 0.5 ) * 0.36 + ( g2.b - 0.5 ) * 0.3;
  gBankK = 1.0 - smoothstep( -0.34, -0.06, gBn );
  gBankW = 1.0 - smoothstep( -0.5, -0.3, vGW.y + ( g1.b - 0.5 ) * 0.14 );
  gBed = 1.0 - smoothstep( -1.55, -0.65, vGW.y );
}
vec3 gBankC = mix( vec3( 0.112, 0.094, 0.06 ), vec3( 0.178, 0.15, 0.098 ), g1.b * 0.6 + g0.b * 0.4 ) * ( 1.0 - 0.4 * gBankW );
float gGraze = pow( 1.0 - abs( dot( normalize( vViewPosition ), viewMatrix[1].xyz ) ), 3.0 );
float gLawnK = smoothstep( 0.6, 0.85, gm.g );
float gYard = smoothstep( 0.2, 0.42, gm.g + ( g2.b - 0.5 ) * 0.3 * step( 0.02, gm.g ) ) * ( 1.0 - gLawnK );
// 铺地的边收紧：遮罩是模糊过的，照它线性地混，浅色的铺地会在深色草地上晕出一两米宽的白边
float gPr = smoothstep( 0.3, 0.7, gm.r );
float gCrumb = 0.0; // 近处土面的细碎起伏（米）
float gBare = 0.0;
vec3 gRuin = vec3( 0.0 );
vec3 gRest = vec3( 0.0 );
vec4 g4 = texture2D( uGDetail, gp * 0.019 + vec2( 0.23, 0.61 ) );
vec4 g5 = texture2D( uGDetail, gp.yx * 0.0047 + vec2( 0.57, 0.19 ) );
// 今天、盛时两套颜色都不便宜：停在哪一头就只算哪一头，复原途中交界的那一圈才两套都算
if ( gL < 1.0 ) {
// 遗址：深秋的枯草，杂着还没黄透的草和灌丛（草色压得比直觉更暗，低角度阳光下才不会发荧光）
float gBlade = g1.a * 0.55 + g0.a * 0.45;
vec3 gDry = mix( vec3( 0.125, 0.108, 0.048 ), vec3( 0.285, 0.24, 0.108 ), gBlade );
float gGreen = smoothstep( 0.42, 0.62, g4.b * 0.45 + g5.b * 0.3 + g2.b * 0.25 ); // 几十米一片还没黄透的草
gDry = mix( gDry, mix( vec3( 0.058, 0.072, 0.028 ), vec3( 0.15, 0.17, 0.068 ), gBlade ), gGreen * 0.72 );
float gBush = smoothstep( 0.54, 0.7, g1.b * 0.45 + g2.b * 0.3 + ( 1.0 - g4.b ) * 0.25 ); // 一两米一丛的蒿草、灌木，颜色发深
gDry = mix( gDry, vec3( 0.075, 0.066, 0.032 ), gBush * 0.6 );
vec3 gEarth = mix( vec3( 0.15, 0.126, 0.077 ), vec3( 0.265, 0.228, 0.147 ), g1.b * 0.6 + g2.b * 0.4 );
gBare = clamp( gm.b * 1.15 + ( g2.b - 0.5 ) * 0.9 * gm.b + smoothstep( 0.7, 0.82, g2.b ) * 0.16, 0.0, 1.0 );
gRuin = mix( gDry, gEarth, gBare );
if ( uGroundP < 0.99 ) {
  // 深秋的落叶：一片一片撒在地上，成片林子底下厚、空地上稀；远到一片叶子不足一个像素时换成平均色
  float gLd = 0.08 + 0.6 * smoothstep( 0.42, 0.62, g2.b * 0.4 + g1.b * 0.3 + g3.b * 0.3 );
  vec2 gLc = gp * 9.0;
  vec2 gLi = floor( gLc );
  float gLh = gHash( gLi );
  vec2 gLo = gLc - gLi - 0.5 - ( vec2( gHash( gLi + 7.3 ), gHash( gLi + 13.7 ) ) - 0.5 ) * 0.5;
  float gLa = gLh * 43.0;
  gLo = mat2( cos( gLa ), - sin( gLa ), sin( gLa ), cos( gLa ) ) * gLo;
  float gLf = clamp( gPix * 9.0, 0.0, 1.0 );
  float gLk = mix( step( gLh, gLd ) * ( 1.0 - smoothstep( 0.2, 0.3, length( gLo * vec2( 1.0, 1.7 ) ) ) ), gLd * 0.46, smoothstep( 0.22, 0.7, gLf ) );
  vec3 gLcol = mix( vec3( 0.2, 0.108, 0.04 ), vec3( 0.37, 0.25, 0.08 ), fract( gLh * 91.7 ) );
  gRuin = mix( gRuin, gLcol, gLk );
}
gRuin = mix( gRuin, vec3( 0.13, 0.102, 0.047 ) * ( 0.6 + 0.8 * g1.b ), gWood );
gRuin = mix( mix( gRuin, gBankC * 1.8, gBankK ), vec3( 0.045, 0.05, 0.035 ), gBed );
}

if ( gL > 0.0 ) {
// 盛世：修剪齐整的草坪与条石铺地
// 草坪不是一块绿塑料，但也没有一条深一条浅的剪草条纹 —— 那是十九世纪有了滚筒剪草机以后的事，乾隆年间是用镰刀打草：
//   几米见方的地方长势不匀，有深有浅、有偏黄的；
//   凑近了是一粒粒草叶的明暗；压低了看，远处的草面泛白（看到的多是草尖）。
float gGrow = smoothstep( 0.28, 0.72, g2.b * 0.55 + g1.b * 0.45 );
vec3 gLawn = mix( vec3( 0.06, 0.097, 0.031 ), vec3( 0.097, 0.14, 0.045 ), gGrow );
gLawn *= 0.56 + 0.52 * g0.a + 0.36 * g1.a;
gLawn = mix( gLawn, vec3( 0.135, 0.15, 0.05 ), smoothstep( 0.58, 0.85, g3.b ) * 0.3 );
gLawn = mix( gLawn, vec3( 0.048, 0.082, 0.03 ), smoothstep( 0.6, 0.9, 1.0 - g3.b ) * 0.3 );
gLawn = mix( gLawn, gLawn * 1.5 + vec3( 0.012, 0.014, 0.004 ), gGraze * 0.7 );
// 院外的地是野草地，不是草坪：几十米一片地有深有浅 —— 偏干发黄的、低洼深绿的，夹着踩秃了长不出草的素土
float gDryK = smoothstep( 0.44, 0.68, g4.b * 0.6 + g5.b * 0.4 );
float gWetK = smoothstep( 0.46, 0.7, ( 1.0 - g5.b ) * 0.6 + g2.b * 0.4 );
float gSoil = smoothstep( 0.5, 0.74, ( 1.0 - g4.b ) * 0.5 + g3.b * 0.3 + g2.b * 0.2 ) * ( 0.5 + 0.5 * g1.b );
// 土道：马踩出来的，不是修出来的 —— 边不齐（拿噪声把边推来推去），两头渐渐收进草里，中间踩得最实
vec2 gTd = uGTrack.zw - uGTrack.xy;
float gTl = dot( gTd, gTd );
if ( gTl > 1.0 ) {
  float gTt = clamp( dot( gp - uGTrack.xy, gTd ) / gTl, 0.0, 1.0 );
  float gTr = length( gp - uGTrack.xy - gTd * gTt );
  float gTw = 3.6 * smoothstep( 0.0, 0.12, gTt ) * smoothstep( 1.0, 0.88, gTt ) + ( g2.b - 0.5 ) * 2.6 + ( g1.b - 0.5 ) * 1.2;
  gSoil = max( gSoil, ( 1.0 - smoothstep( gTw - 1.6, gTw + 1.4, gTr ) ) * ( 0.7 + 0.3 * g1.b ) * 1.3 );
}
gSoil = min( gSoil, 1.25 );
vec3 gMeadow = mix( vec3( 0.046, 0.068, 0.027 ), vec3( 0.092, 0.108, 0.044 ), gPatch );
gMeadow = mix( gMeadow, vec3( 0.14, 0.132, 0.054 ), gDryK * 0.45 );
gMeadow = mix( gMeadow, vec3( 0.034, 0.058, 0.026 ), gWetK * 0.5 );
gMeadow *= 0.62 + 0.46 * g0.a + 0.3 * g1.a;
{
  // 一两米到三五米一片的高草、蒿子：比四周高、比四周深，朝太阳的一边亮、背面有影子。远得看不清时贴图自己化成平均色。
  // 真草叶在同样的地方长得高（见 meadow.js）
  mat2 gHm = mat2( 0.8, 0.6, - 0.6, 0.8 ) * 0.105;
  vec2 gHu = gHm * gp + vec2( 0.19, 0.83 );
  float gHb = texture2D( uGDetail, gHu ).b;
  float gHn = gHb * 0.62 + g2.b * 0.22 + g4.b * 0.16;
  float gHerb = smoothstep( 0.49, 0.6, gHn );
  float gHs = 0.0; // 朝太阳走一尺，地势是低下去（向阳）还是高起来（背阴）。从高空看，一个像素就盖住一尺多，不必查
  float gHk = 1.0 - smoothstep( 0.09, 0.36, min( dot( gPx, gPx ), dot( gPy, gPy ) ) );
  if ( gHk > 0.0 ) gHs = gHk * ( gHb - textureGrad( uGDetail, gHu + gHm * normalize( uGSun.xz + 1e-4 ) * 0.35, gHm * gPx, gHm * gPy ).b );
  gMeadow = mix( gMeadow, vec3( 0.038, 0.06, 0.021 ) * ( 0.62 + 0.5 * g0.a + 0.3 * g1.a ), gHerb * 0.42 );
  gMeadow *= 1.0 + clamp( gHs * 3.0, - 0.26, 0.3 ) * smoothstep( 0.4, 0.54, gHn );
}
// 土山上存不住水：坡上的草矮、发黄，山头上露土的地方多（颜色深浅是推定的）
float gHill = smoothstep( 0.4, 2.6, vGW.y ) * step( vGOut, 1.0 );
gMeadow = mix( gMeadow, mix( vec3( 0.088, 0.096, 0.036 ), vec3( 0.142, 0.138, 0.056 ), g2.b * 0.6 + g1.b * 0.4 ) * ( 0.7 + 0.45 * g0.a ), gHill * 0.42 );
  // 坡上一丛丛矮灌木、蒿草：深一块浅一块，两三米一丛
  gMeadow *= mix( 1.0, mix( 0.5, 1.12, smoothstep( 0.4, 0.62, g1.b * 0.62 + g0.b * 0.2 + g2.b * 0.18 ) ), gHill * 0.75 );
gSoil = min( 1.25, gSoil + gHill * 0.3 * smoothstep( 0.5, 0.7, g2.b * 0.6 + g4.b * 0.4 ) );
vec3 gSoilC = mix( vec3( 0.12, 0.1, 0.062 ), vec3( 0.185, 0.155, 0.098 ), g1.b * 0.6 + g2.a * 0.4 );
{
  // 一两尺一簇的草墩子：高的发亮、低的压暗。隔着二十来米、一簇缩到不足一个像素时化开（真草叶按同一张起伏长得高高低低，见 meadow.js）
  float gTf = 1.0 - smoothstep( 0.25, 1.0, gPix * 2.4 );
  if ( gTf > 0.0 ) {
    float gTu = gVal( gp * 2.1 + 17.0 ) * 0.5 + gVal( gp * 5.9 ) * 0.5;
    gMeadow *= mix( 1.0, 0.72 + 0.56 * gTu, gTf );
    gLawn *= mix( 1.0, 0.84 + 0.32 * gTu, gTf );
  }
}
gMeadow = mix( gMeadow, gSoilC, gSoil * 0.7 );
gMeadow *= 1.4;
gMeadow = mix( gMeadow, gMeadow * 1.32 + vec3( 0.008, 0.009, 0.003 ), gGraze * 0.55 );
// 草地（打过的草）也跟着这几张大图有干有湿，只是轻一些；不露土
gLawn = mix( gLawn, vec3( 0.125, 0.128, 0.05 ) * ( 0.7 + 0.6 * g0.a ), gDryK * 0.38 );
gLawn = mix( gLawn, gLawn * vec3( 0.72, 0.8, 0.8 ), gWetK * 0.5 );
vec3 gPaveC = vec3( 0.0 );
if ( gPr > 0.0 ) {
vec2 gsp = gp / vec2( 1.25, 0.62 );
gsp.x += floor( gsp.y ) * 0.5;
vec2 gjw = vec2( 0.025, 0.05 );
float gDia = step( gp.x, uGFore ) * step( uGFore - 81.0, gp.x );
if ( gDia > 0.5 ) {
  // 海晏堂的前庭（铜版画《海晏堂西面》）：长方的石板斜着错缝墁，长边指向楼的正中，以中轴为界左右对称成"人"字；
  // 正中一条直墁的甬路，每块石板横贯路面。石板的大小是按画上与石台的比例估的
  float gAx = gp.y - uGAxis;
  if ( abs( gAx ) < 1.55 ) {
    gsp = vec2( gAx / 3.1 + 0.5, gp.x / 1.05 );
    gjw = vec2( 0.012, 0.035 );
  } else {
    vec2 gd = vec2( gp.x, abs( gAx ) );
    gsp = vec2( ( gd.x - gd.y ) * 0.7071 / 1.3, ( gd.x + gd.y ) * 0.7071 / 0.65 );
    gsp.x += floor( gsp.y ) * 0.5;
    gjw = vec2( 0.022, 0.044 );
  }
}
vec2 gsf = fract( gsp );
// 一块石板缩到不足一个像素以后，砖缝和每块的深浅就不再画（换成它们的平均值）：否则远处的铺地上会干涉出一圈圈弧纹
// 砖缝比一个像素还细时，摊成一个像素宽、同时按比例变淡：否则远处每隔几行冒出一条黑线
vec2 gFs = gPix / vec2( 1.25, 0.62 );
vec2 gjx = max( gjw, gFs );
vec2 gdm = min( gsf, 1.0 - gsf );
vec2 gjk = ( 1.0 - smoothstep( vec2( 0.0 ), gjx, gdm ) ) * gjw / gjx;
float gJoint = ( 1.0 - gjk.x ) * ( 1.0 - gjk.y );
float gKeep = 1.0 - smoothstep( 0.3, 0.8, max( gFp.x / 1.25, gFp.y / 0.62 ) );
gPaveC = uGPave * mix( 0.97, 0.84 + 0.26 * gHash( floor( gsp ) ), gKeep ) * ( 0.82 + 0.36 * g1.b );
gPaveC *= mix( 0.95, mix( 0.5, 1.0, gJoint ), gKeep );
gPaveC *= mix( vec3( 0.87, 0.88, 0.86 ), vec3( 1.06, 1.05, 1.03 ), smoothstep( 0.28, 0.72, g2.b * 0.55 + g4.b * 0.45 ) );
if ( uGFore > - 1e5 && gm.g > 0.4 && gm.r > 0.3 ) {
  // 西洋楼甬路的石子边：一粒粒七八厘米的卵石嵌在灰里；远了换成平均色
  vec2 gCc = mat2( 0.91, 0.42, - 0.42, 0.91 ) * gp * 14.0 + ( vec2( gVal( gp * 1.7 ), gVal( gp * 1.7 + 17.0 ) ) - 0.5 ) * 2.6; // 格子转个角、搅歪，不然一行行像冲孔板
  vec2 gCi = floor( gCc );
  float gCh = gHash( gCi );
  vec2 gCo = gCc - gCi - 0.5 - ( vec2( gHash( gCi + 3.1 ), gHash( gCi + 9.7 ) ) - 0.5 ) * 0.46;
  float gCd = length( gCo * vec2( 0.85 + 0.3 * gHash( gCi + 21.0 ), 0.8 + 0.5 * gCh ) );
  float gCr = mix( 0.24, 0.5, gHash( gCi + 33.0 ) ); // 有大有小，几粒特别小的留出灰缝
  float gCs = 1.0 - smoothstep( gCr * 0.62, gCr, gCd );
  vec3 gCob = mix( vec3( 0.15, 0.14, 0.12 ), mix( vec3( 0.2, 0.2, 0.19 ), vec3( 0.42, 0.4, 0.35 ), gCh ), gCs );
  gCob = mix( gCob, vec3( 0.235, 0.226, 0.2 ), smoothstep( 0.35, 0.9, gPix * 13.0 ) );
  gPaveC = mix( gPaveC, gCob, smoothstep( 0.45, 0.7, gm.g ) );
}
}
float gSand = 1.0; // 近处一粒粒的明暗
{
  // 踩实的土面：蹲下来看是几毫米的砂粒和土疙瘩
  float gNear = 1.0 - smoothstep( 5.0, 16.0, length( vViewPosition ) );
  if ( gNear > 0.0 ) {
    vec2 gq = mat2( 0.81, 0.59, - 0.59, 0.81 ) * gp;
    float gn1 = gVal( gq * 17.0 );
    float gn2 = mix( gVal( gq * 53.0 + 9.0 ), 0.5, clamp( gPix * 53.0, 0.0, 1.0 ) );
    float gn3 = mix( gVal( gp * 160.0 + 3.0 ), 0.5, clamp( gPix * 160.0, 0.0, 1.0 ) );
    float gn = gn1 * 0.4 + gn2 * 0.35 + gn3 * 0.25;
    gSand = 1.0 + ( gn - 0.5 ) * 0.62 * gNear;
    // 草地也一样：近处是一簇簇草叶的明暗，不是一块糊的绿
    gMeadow *= 1.0 + ( gn - 0.5 ) * 0.9 * gNear;
    gLawn *= 1.0 + ( gn - 0.5 ) * 0.7 * gNear;
    gCrumb = ( gn1 * 0.006 + gn2 * 0.0034 + gn3 * 0.0009 ) * gNear;
  }
}
gRest = mix( gMeadow, gLawn, gLawnK );
if ( gYard > 0.0 ) {
// 素土的院子：《四十景图》和西洋楼铜版画上，甬路以外的院子都画成光地，不长草也不铺砖。踩白了的、返潮发暗的、少有人走冒出草芽的（深浅和草芽是推定的）
// 两张转过角度的噪声叠着用，免得近看是一格一格重复的布纹
mat2 gM1 = mat2( 0.8, 0.6, - 0.6, 0.8 ) * 0.83;
mat2 gM2 = mat2( 0.28, - 0.96, 0.96, 0.28 ) * 0.17;
vec4 gy1 = textureGrad( uGDetail, gM1 * gp, gM1 * gPx, gM1 * gPy );
vec4 gy2 = textureGrad( uGDetail, gM2 * gp + 0.41, gM2 * gPx, gM2 * gPy );
vec3 gYardC = mix( vec3( 0.185, 0.148, 0.096 ), vec3( 0.27, 0.22, 0.148 ), gy2.b * 0.5 + g2.b * 0.5 ) * ( 0.8 + 0.26 * gy1.b + 0.14 * g0.a );
gYardC *= gSand;
float gKf = 1.0 - smoothstep( 0.2, 0.6, gPix * 30.0 );
if ( gKf > 0.0 ) {
  // 散着的砂粒、小石子：两三厘米一粒，远到看不清时化成平均色
  vec2 gKc = vec2( gp.x * 0.8 - gp.y * 0.6, gp.x * 0.6 + gp.y * 0.8 ) * 30.0 + ( vec2( gVal( gp * 2.7 ), gVal( gp * 2.7 + 31.0 ) ) - 0.5 ) * 16.0; // 格子搅歪，不然砂粒排成一行行
  vec2 gKi = floor( gKc );
  float gKh = gHash( gKi );
  vec2 gKo = gKc - gKi - 0.5 - ( vec2( gHash( gKi + 5.3 ), gHash( gKi + 11.9 ) ) - 0.5 ) * 0.44;
  float gKs = step( 1.0 - 0.16 * smoothstep( 0.3, 0.7, gy1.b ) - 0.03, gKh ) * ( 1.0 - smoothstep( 0.1, 0.24, length( gKo ) ) ) * gKf;
  gYardC = mix( gYardC, mix( vec3( 0.13, 0.115, 0.09 ), vec3( 0.42, 0.38, 0.3 ), fract( gKh * 57.3 ) ), gKs * 0.8 );
  gYardC *= 1.0 - 0.3 * gKf * step( 0.88, gKh ) * smoothstep( 0.14, 0.2, length( gKo ) ) * ( 1.0 - smoothstep( 0.2, 0.28, length( gKo ) ) );
}
gYardC = mix( gYardC, vec3( 0.335, 0.28, 0.195 ), smoothstep( 0.44, 0.66, g4.b * 0.6 + gy2.b * 0.4 ) * 0.5 ); // 走得多的地方踩白了
gYardC *= mix( 0.72, 1.0, smoothstep( 0.3, 0.52, g5.b * 0.5 + g2.b * 0.5 ) ); // 低处返潮
gYardC = mix( gYardC, gMeadow, smoothstep( 0.52, 0.7, g2.b * 0.5 + ( 1.0 - g4.b ) * 0.5 ) * 0.62 );
{
  // 零星一丛丛的草（铜版画《海晏堂南面》地上点着的就是这个）。脚边的真草叶按同一套算法长在同样的地方，见 vegetation.js
  vec2 gTi = floor( gp * YMY_TUFT );
  float gTh = gHash( gTi + 31.0 );
  float gTk = 0.0;
  if ( gTh < 0.42 * gHash( floor( gTi / 5.0 ) + 3.0 ) ) {
    vec2 gTo = ( gp * YMY_TUFT - gTi - 0.5 - ( vec2( gHash( gTi + 5.0 ), gHash( gTi + 13.0 ) ) - 0.5 ) * 0.6 ) / YMY_TUFT;
    float gTr = mix( 0.09, 0.27, gHash( gTi + 23.0 ) );
    // 一丛是大小不一的三小撮挤在一起，不是一个圆
    for ( int k = 0; k < 3; k ++ ) {
      vec2 gTc = ( vec2( gHash( gTi + 41.0 + float( k ) * 7.0 ), gHash( gTi + 47.0 + float( k ) * 7.0 ) ) - 0.5 ) * 2.4 * gTr;
      float gTs = gTr * ( 0.8 - 0.22 * float( k ) );
      gTk = max( gTk, 1.0 - smoothstep( gTs * 0.2, gTs, length( gTo - gTc ) + ( gy1.b - 0.5 ) * 0.2 + ( g0.b - 0.5 ) * 0.1 ) );
    }
  }
  // 草根下是压暗的土色掺着草，远处看只是地面上的一点深浅，不是一个个绿圆点
  gYardC = mix( gYardC, mix( vec3( 0.082, 0.082, 0.038 ), vec3( 0.16, 0.152, 0.07 ), g0.a ), gTk * mix( 0.62, 0.34, smoothstep( 9.0, 40.0, length( vViewPosition ) ) ) );
}
gRest = mix( gRest, gYardC, gYard );
}
gRest = mix( gRest, gPaveC, gPr );
// 草坪与铺地交界处一道深色的土边
gRest *= 1.0 - 0.4 * smoothstep( 0.04, 0.3, gm.r ) * ( 1.0 - smoothstep( 0.3, 0.8, gm.r ) ) * gLawnK;

gRest = mix( gRest, vec3( 0.062, 0.092, 0.036 ) * ( 0.6 + 0.8 * g1.b ), gWood );

// 园墙外面是村子和田（海淀一带的平野；一块块怎么分、种的什么是推定的）：百来米一大块，里面再横着或竖着分成一条条，垄沟远了就化成平均色。
// 南面不是田，是一片赐园（见 extent.js 的 southGardens）
if ( vGOut > 1.0 && uGroundP > 0.01 ) {
  float gSouth = smoothstep( 1170.0, 1290.0, gp.y - max( 0.0, gp.x - 140.0 ) * 0.6 ) * smoothstep( -1980.0, -1850.0, gp.x );
  vec2 gFq = vec2( gp.x * 0.9955 + gp.y * 0.0945, gp.y * 0.9955 - gp.x * 0.0945 ) + vec2( sin( gp.y * 0.023 + gp.x * 0.009 ), sin( gp.x * 0.019 - gp.y * 0.007 ) ) * 4.5; // 田埂不是尺子画的
  gFq.x += gHash( vec2( floor( gFq.y / 96.0 ), 3.5 ) ) * 124.0;
  vec2 gFb = floor( gFq / vec2( 124.0, 96.0 ) );
  vec2 gFi = gFq - gFb * vec2( 124.0, 96.0 );
  float gFh = gHash( gFb + 0.5 );
  vec2 gFt = gFh < 0.6 ? gFi : gFi.yx;
  float gFn = gFh < 0.6 ? 124.0 : 96.0;
  float gFw2 = gFn / floor( mix( 4.0, 10.0, gHash( gFb + 7.5 ) ) );
  float gFs2 = floor( gFt.x / gFw2 );
  float gFk = gHash( vec2( gFb.x * 7.0 + gFs2, gFb.y + 1.5 ) );
  vec3 gFc = gFk < 0.32 ? vec3( 0.068, 0.09, 0.035 ) : gFk < 0.54 ? vec3( 0.058, 0.08, 0.033 ) : gFk < 0.78 ? vec3( 0.094, 0.105, 0.042 ) : gFk < 0.9 ? vec3( 0.128, 0.12, 0.053 ) : vec3( 0.115, 0.1, 0.06 );
  gFc *= ( 0.86 + 0.28 * g2.b ) * ( 0.7 + 0.35 * g0.a + 0.25 * g1.a );
  float gFpx = gPix;
  gFc *= 1.0 + 0.2 * sin( gFt.x * 7.4 ) * ( 1.0 - smoothstep( 0.12, 0.4, gFpx ) ); // 垄
  float gFe = min( gFt.x - gFs2 * gFw2, ( gFs2 + 1.0 ) * gFw2 - gFt.x );
  gFc = mix( gFc, vec3( 0.075, 0.085, 0.036 ), ( 1.0 - smoothstep( 0.3, 0.9 + gFpx, gFe ) ) * min( 1.0, 0.9 / ( gFpx + 0.6 ) ) ); // 田埂上的草
  vec2 gFm = min( gFi, vec2( 124.0, 96.0 ) - gFi );
  gFc = mix( gFc, vec3( 0.155, 0.13, 0.085 ), ( 1.0 - smoothstep( 0.9, 1.7 + gFpx, min( gFm.x, gFm.y ) ) ) * min( 1.0, 1.8 / ( gFpx + 1.2 ) ) * step( gHash( gFb + 21.5 ), 0.7 ) ); // 大块之间的土道
  gRest = mix( gRest, gFc * 1.4, smoothstep( 9.0, 20.0, vGOut + ( g2.b - 0.5 ) * 9.0 ) * ( 1.0 - 0.45 * gSoil ) * ( 1.0 - gSouth ) );
  // 贴着墙外一条踩出来的土路（巡更、走车的；推定）
  float gRd = abs( vGOut - 6.5 + ( g3.r - 0.5 ) * 2.4 );
  gRest = mix( gRest, vec3( 0.2, 0.165, 0.112 ) * ( 0.8 + 0.4 * g1.a ), ( 1.0 - smoothstep( 1.7, 2.9 + 0.5 * gFpx, gRd ) ) * min( 1.0, 4.6 / ( gFpx + 3.4 ) ) );
}

gRest = mix( mix( gRest, gBankC * 1.35, gBankK ), vec3( 0.04, 0.05, 0.036 ), gBed );
}
diffuseColor.rgb = mix( gRuin, gRest, gL );
float gPave = gPr * gL;
// 长着草的地方（遗址上是没被踩秃的地，盛世是铺地以外）：给法线加上草叶尺度的细碎起伏
float gGrassK = mix( 1.0 - gBare, ( 1.0 - gPr ) * ( 1.0 - 0.75 * gYard ), gL );
float gLake = 0.0;
vec3 gLakeC = vec3( 0.0 );
if ( uGLakeOn > 0.5 ) {
  vec2 gLu = ( gp - uGLakeR.xy ) * uGLakeR.zw;
  vec2 gLs = textureLod( uGLake, gLu, 3.0 ).rg; // 四周二十来米里水占几成；一点没有就不细查了
  if ( gLs.r > 0.0 ) {
    vec2 gLk = textureGrad( uGLake, gLu, gPx * uGLakeR.zw, gPy * uGLakeR.zw ).rg;
    gLake = smoothstep( 0.3, 0.7, mix( gLk.g, gLk.r, gL ) );
    // 水色一大片深、一大片浅（云影、深浅），靠岸一二十米浅
    gLakeC = mix( vec3( 0.035, 0.065, 0.038 ), vec3( 0.06, 0.1, 0.056 ), smoothstep( 0.36, 0.64, g5.b * 0.6 + g3.b * 0.4 ) );
    gLakeC = mix( vec3( 0.084, 0.106, 0.06 ), gLakeC, smoothstep( 0.45, 0.95, mix( gLs.g, gLs.r, gL ) ) );
  }
}
`;

// 隔壁的水面：不算光照，深水的颜色加上照出来的天色，越贴着水面看天色越重
const FRAG_LAKE = /* glsl */ `
#ifdef USE_FOG
if ( gLake > 0.0 ) {
  float gLc = clamp( dot( normalize( vViewPosition ), viewMatrix[1].xyz ), 0.0, 1.0 );
  outgoingLight = mix( outgoingLight, mix( gLakeC, uAirAnti * 0.8, 0.03 + 0.97 * pow( 1.0 - gLc, 5.0 ) ), gLake );
}
#endif
`;

const FRAG_ROUGH = /* glsl */ `
roughnessFactor = mix( 1.0, 0.74, gPave );
`;

const FRAG_NORMAL = /* glsl */ `
{
  vec3 gGrad = vec3( g1.r * 2.0 - 1.0, 0.0, g1.g * 2.0 - 1.0 ) * mix( mix( 0.32, 0.17, gL ), 0.16, gPave ) + vec3( g2.r * 2.0 - 1.0, 0.0, g2.g * 2.0 - 1.0 ) * mix( 0.3, 0.2, gL ) * ( 1.0 - gPave );
  gGrad *= mix( 1.0, 1.0 - 0.65 * smoothstep( 8.0, 40.0, length( vViewPosition ) ), gL * ( 1.0 - gPave ) ); // 远处的草地收平，不然像一块起了褶的布
  gGrad *= mix( 1.0, 0.3, gYard ); // 院子是踩平夯实的，起伏大了低处看是一道道横纹
  gGrad *= mix( 0.26, 1.0, gL ); // 遗址上是踩实的地：起伏大了，低角度的太阳一照像沙漠的波纹
  gGrad += vec3( g0.r * 2.0 - 1.0, 0.0, g0.g * 2.0 - 1.0 ) * 0.5 * gGrassK * mix( 1.0, 1.0 - 0.8 * smoothstep( 4.0, 26.0, length( vViewPosition ) ), gL ); // 草叶的细碎起伏：远了收掉，不然低太阳下整片草地是一道道沙纹
  vec2 gDH = vec2( dot( gGrad, dFdx( vGW ) ), dot( gGrad, dFdy( vGW ) ) );
  gDH += vec2( dFdx( gCrumb ), dFdy( gCrumb ) ) * gL * ( 1.0 - gPr );
  normal = gPerturb( - vViewPosition, normal, gDH, faceDirection );
}
`;

/** 院子里零星的草丛：每 1/TUFT 米见方的格子里最多一丛（地面画的草影和 vegetation.js 的真草叶共用） */
export const TUFT = 0.6;

/**
 * 地面材质。uniforms 由调用方给（遮罩、范围、进度）；wood / dist 是两段 GLSL：
 * 各算出 gAx（离栽了树的范围多远，更远处画成成片的林子）和 gDist（离中轴多远，复原从中轴往外漫开）
 */
/** 地面排在房子、树后面画（见 app.js 的 setOpaqueSort）：它的着色器最重，被挡住的那些像素不必算 */
export function groundMaterial(uniforms, { wood, dist, key }) {
  // 草和土几乎没有镜面反射：把高光压低，否则掠射角下整片地面会泛出天空的蓝光
  const material = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, metalness: 0, specularIntensity: 0.12 });
  material.userData.late = 1;
  material.defines.YMY_TUFT = TUFT.toFixed(2);
  material.defines.YMY_CLOUD_PIXEL = ''; // 三角形很大：云影逐像素算（见 atmosphere.js）
  const frag = fragColor({ wood, dist });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uGSun: shared.uSunDir });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aOut;\nvarying vec3 vGW;\nvarying float vGOut;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGW = ( modelMatrix * vec4( position, 1.0 ) ).xyz;\nvGOut = aOut;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${frag}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${FRAG_ROUGH}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAG_NORMAL}`)
      .replace('#include <opaque_fragment>', `${FRAG_LAKE}\n#include <opaque_fragment>`)
      // 远处的地面化进地平线的颜色里：升到高空以后雾调淡了（见 app.js 的 renderFrame），一两公里外的地面不再被雾盖住，
      // 大地的边和镜头远裁剪面在天上切出一条硬线。雾色本来就是从地平线量来的，照它收掉
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n#ifdef USE_FOG\ngl_FragColor.rgb = mix( gl_FragColor.rgb, fogTint, smoothstep( 800.0, 2300.0, vFogDepth ) );\n#endif');
  };
  material.customProgramCacheKey = () => key;
  return material;
}

/**
 * 大地外面再接一圈裙边：大地只有 2600 米见方，升到高空朝角上看，方角直接露在天上。
 * 一圈 130 米一格的粗格子接到 3500 米外（镜头远裁剪面 2600 米，远处的地面在着色器里已经化进地平线色）；
 * 落在大地范围里面的顶点压到地下，边上那一排和大地的边对齐。
 */
export function skirtGeometry(cx, cz, heightAt) {
  const HALF = 1300;
  const CELL = 130;
  const N = 54; // 2600 / 130 = 20 格盖住大地，外面每边再接 17 格
  const x0 = cx - (N / 2) * CELL;
  const z0 = cz - (N / 2) * CELL;
  const pos = new Float32Array((N + 1) * (N + 1) * 3);
  const inside = new Uint8Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i <= N; i++) {
      const x = x0 + i * CELL;
      const z = z0 + j * CELL;
      const o = j * (N + 1) + i;
      const d = Math.max(Math.abs(x - cx), Math.abs(z - cz));
      inside[o] = d < HALF - 1 ? 1 : 0;
      pos[o * 3] = x;
      pos[o * 3 + 1] = inside[o] ? -30 : heightAt(x, z) - 0.8;
      pos[o * 3 + 2] = z;
    }
  }
  const idx = [];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i;
      const b = a + 1;
      const c = a + N + 1;
      const d = c + 1;
      if (inside[a] && inside[b] && inside[c] && inside[d]) continue;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return markOutside(g);
}

export function createGround(scene, textures) {
  const hillNoise = createNoise2D(7);
  const moundNoise2D = createNoise2D(71);
  const lake = farWater();
  const moundNoise = (x, z) => moundNoise2D.fbm(x * 0.09 + 3.3, z * 0.09 + 8.1, 256, 3, 0.5);

  // 场地本身是平的；远处是长春园北部的土山，把地平线遮住
  const terrainHeight = (x, z) => {
    const r = distToAxis(x, z);
    const far = smooth(105, 330, r);
    if (far <= 0) return 0;
    const hills = hillNoise.fbm(x * 0.0042 + 3.1, z * 0.0042 + 7.7, 256, 4, 0.5) * 0.5 + 0.5;
    const north = 0.35 + 0.65 * smooth(-30, -240, z);
    return far * hills * 17 * north * lake.flat(x, z);
  };
  // 线法山今天、盛时都在：两态的树都要落在山面上
  const baseY = (x, z) => Math.max(terrainHeight(x, z), hillHeight(x, z));
  const groundY = (x, z) => Math.max(baseY(x, z), moundRuinHeight(x, z, moundNoise));

  const uniforms = {
    uGDetail: { value: textures.ground },
    uGMask: { value: drawMask() },
    uGroundP: { value: 0 },
    uGRect: { value: new THREE.Vector4(MASK.x0, MASK.z0, 1 / MASK.w, 1 / MASK.h) },
    uGFore: { value: L.hyt.x - 6 }, // 整个前庭（与楼南楼北的路相接处正好换纹样）
    uGAxis: { value: L.hyt.z },
    uGTrack: { value: new THREE.Vector4(0, 0, 0, 0) },
    uGPave: { value: new THREE.Vector3(0.5, 0.468, 0.41) },
    uGWater: { value: 0 },
    uGLake: { value: lake.texture },
    uGLakeR: { value: lake.rect },
    uGLakeOn: { value: 1 },
  };
  const material = groundMaterial(uniforms, { wood: MAIN_WOOD, dist: MAIN_DIST, key: 'ymy-ground' });

  // 大地
  const geo = new THREE.PlaneGeometry(2600, 2600, 170, 170).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  markOutside(geo);
  const ground = new THREE.Mesh(geo, material);
  ground.receiveShadow = true;
  ground.matrixAutoUpdate = false;
  scene.add(ground);
  const skirt = new THREE.Mesh(skirtGeometry(0, 0, terrainHeight), material);
  skirt.matrixAutoUpdate = false;
  ground.add(skirt); // 跟着大地一起显隐

  // 远瀛观高台的土丘：遗址状态是坍塌的夯土缓坡；复原时收拢进包砌的石台里
  const t = L.terrace;
  const mx0 = t.x0 - 10;
  const mx1 = t.x1 + 10;
  const mz0 = t.z0 - 10;
  const mz1 = t.z1 + 9;
  const nx = Math.round(mx1 - mx0);
  const nz = Math.round(mz1 - mz0);
  const mgeo = new THREE.PlaneGeometry(mx1 - mx0, mz1 - mz0, nx, nz).rotateX(-Math.PI / 2);
  mgeo.translate((mx0 + mx1) / 2, 0, (mz0 + mz1) / 2);
  const mp = mgeo.attributes.position;
  const hRuin = new Float32Array(mp.count);
  const hRest = new Float32Array(mp.count);
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i);
    const z = mp.getZ(i);
    hRuin[i] = moundRuinHeight(x, z, moundNoise) - 0.02;
    const inside = x > t.x0 + 1.7 && x < t.x1 - 1.7 && z > t.z0 + 1.7 && z < t.z1 - 1.7;
    hRest[i] = inside ? t.top - 0.5 : -0.6;
  }
  const mound = new THREE.Mesh(mgeo, material);
  mound.receiveShadow = true;
  mound.castShadow = true;
  mound.matrixAutoUpdate = false;
  scene.add(mound);

  // 线法山：一圈圈的极坐标网格，盘道是从山坡上切出来的一条平台
  {
    const XF = L.xf;
    const NR = 84;
    const NA = 144;
    const posH = [];
    const idx = [];
    for (let i = 0; i <= NR; i++) {
      const r = ((XF.hillR + 1.5) * i) / NR;
      for (let j = 0; j <= NA; j++) {
        const a = (j / NA) * Math.PI * 2;
        const x = XF.hillX + Math.cos(a) * r;
        const z = XF.z + Math.sin(a) * r;
        posH.push(x, hillHeight(x, z) + (i === NR ? -0.3 : 0.015), z);
      }
    }
    for (let i = 0; i < NR; i++) {
      for (let j = 0; j < NA; j++) {
        const a = i * (NA + 1) + j;
        const b2 = a + NA + 1;
        idx.push(a, a + 1, b2, a + 1, b2 + 1, b2);
      }
    }
    const hgeo = new THREE.BufferGeometry();
    hgeo.setAttribute('position', new THREE.Float32BufferAttribute(posH, 3));
    hgeo.setIndex(idx);
    hgeo.computeVertexNormals();
    hgeo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((posH.length / 3) * 2), 2));
    const hill = new THREE.Mesh(hgeo, material);
    hill.receiveShadow = true;
    hill.castShadow = true;
    hill.matrixAutoUpdate = false;
    scene.add(hill);
  }

  let lastMound = -1;
  const setProgress = (p) => {
    uniforms.uGroundP.value = smooth(0.04, 0.8, p);
    const k = Math.round(smooth(0.03, 0.26, p) * 60) / 60;
    if (k === lastMound) return;
    lastMound = k;
    for (let i = 0; i < mp.count; i++) mp.setY(i, hRuin[i] + (hRest[i] - hRuin[i]) * k);
    mp.needsUpdate = true;
    mgeo.computeVertexNormals();
  };
  setProgress(0);

  return { ground, mound, material, uniforms, groundY, baseY, terrainHeight, setProgress };
}
