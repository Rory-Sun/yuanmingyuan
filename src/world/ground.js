import * as THREE from 'three';
import { createNoise2D } from '../lib/noise.js';
import { L, distToAxis, poolOutline, moundRuinHeight, hillHeight } from './layout.js';

// 地面遮罩覆盖的世界范围（正方形）
// 每米 5 个像素
const MASK = { x0: -430, z0: -140, w: 890, h: 300, k: 4 };

const smooth = (a, b, t) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/**
 * 地面遮罩：R = 条石铺地，G = 草坪，B = 今日遗址上被踩实的裸土。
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
  rect(gR, Q.x - 30, Q.z + 5, Q.x + 30, Q.z + 30); // 楼前月台
  disc(gR, Q.x, Q.z + 30, 7.5);
  rect(gR, MZ.x - 4, MZ.z - MZ.north - 5, MZ.x + 4, MZ.z - MZ.north); // 迷宫北口外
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

  // ---- G：草坪（广场内除铺地以外的部分；着色器里铺地优先） ----
  rect(gG, P.x0, P.z0, P.x1, P.z1);
  rect(gG, L.site.x0, L.site.z0, L.site.x1, L.site.z1);
  rect(gG, C.x0, C.z0, C.x1, C.z1);
  rect(gG, L.apronX, Y.z - 30, C.x0, Y.z + 30);
  rect(gG, L.west2.x0, L.west2.z0, L.west2.x1, L.west2.z1);
  rect(gG, E.x0, E.z0, E.x1, E.z1);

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
  const out = new Uint8Array(rw * rh * 4);
  for (let i = 0; i < rw * rh; i++) {
    out[i * 4] = dR[i * 4];
    out[i * 4 + 1] = dG[i * 4];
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
uniform vec3 uGPave; // 铺地的底色
uniform float uGWater; // 1 = 这片地的遮罩 A 通道记着湖床
varying vec3 vGW;
float gHash( vec2 p ) {
  vec3 q = fract( p.xyx * vec3( 0.1031, 0.1030, 0.0973 ) );
  q += dot( q, q.yzx + 33.33 );
  return fract( ( q.x + q.y ) * q.z );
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

// 遗址：深秋的枯草与裸土（草色压得比直觉更暗，低角度阳光下才不会发荧光）
vec3 gDry = mix( vec3( 0.15, 0.118, 0.056 ), vec3( 0.32, 0.25, 0.118 ), g1.a * 0.55 + g0.a * 0.45 );
gDry = mix( gDry, vec3( 0.095, 0.10, 0.05 ), smoothstep( 0.5, 0.78, gPatch ) );
gDry = mix( gDry, vec3( 0.29, 0.25, 0.14 ), smoothstep( 0.6, 0.9, g3.b ) * 0.5 );
vec3 gEarth = mix( vec3( 0.16, 0.122, 0.08 ), vec3( 0.285, 0.228, 0.155 ), g1.b );
float gBare = clamp( gm.b * 1.15 + ( g2.b - 0.5 ) * 0.9 * gm.b + smoothstep( 0.68, 0.8, g2.b ) * 0.22, 0.0, 1.0 );
vec3 gRuin = mix( gDry, gEarth, gBare );

// 盛世：修剪齐整的草坪与条石铺地
// 草坪不是一块绿塑料，但也没有一条深一条浅的剪草条纹 —— 那是十九世纪有了滚筒剪草机以后的事，乾隆年间是用镰刀打草：
//   几米见方的地方长势不匀，有深有浅、有偏黄的；
//   凑近了是一粒粒草叶的明暗；压低了看，远处的草面泛白（看到的多是草尖）。
float gGrow = smoothstep( 0.28, 0.72, g2.b * 0.55 + g1.b * 0.45 );
vec3 gLawn = mix( vec3( 0.06, 0.097, 0.031 ), vec3( 0.097, 0.14, 0.045 ), gGrow );
gLawn *= 0.56 + 0.52 * g0.a + 0.36 * g1.a;
gLawn = mix( gLawn, vec3( 0.135, 0.15, 0.05 ), smoothstep( 0.58, 0.85, g3.b ) * 0.3 );
gLawn = mix( gLawn, vec3( 0.048, 0.082, 0.03 ), smoothstep( 0.6, 0.9, 1.0 - g3.b ) * 0.3 );
float gGraze = pow( 1.0 - abs( dot( normalize( vViewPosition ), viewMatrix[1].xyz ) ), 3.0 );
gLawn = mix( gLawn, gLawn * 1.5 + vec3( 0.012, 0.014, 0.004 ), gGraze * 0.7 );
vec3 gMeadow = mix( vec3( 0.048, 0.07, 0.028 ), vec3( 0.095, 0.105, 0.046 ), gPatch );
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
float gJoint = smoothstep( 0.0, gjw.x, gsf.x ) * smoothstep( 1.0, 1.0 - gjw.x, gsf.x ) * smoothstep( 0.0, gjw.y, gsf.y ) * smoothstep( 1.0, 1.0 - gjw.y, gsf.y );
// 一块石板缩到不足一个像素以后，砖缝和每块的深浅就不再画（换成它们的平均值）：否则远处的铺地上会干涉出一圈圈弧纹
vec2 gFp = fwidth( gp );
float gKeep = 1.0 - smoothstep( 0.3, 0.8, max( gFp.x / 1.25, gFp.y / 0.62 ) );
vec3 gPaveC = uGPave * mix( 0.97, 0.84 + 0.26 * gHash( floor( gsp ) ), gKeep ) * ( 0.82 + 0.36 * g1.b );
gPaveC *= mix( 0.95, mix( 0.5, 1.0, gJoint ), gKeep );
vec3 gRest = mix( gMeadow, gLawn, gm.g );
// 铺地的边收紧：遮罩是模糊过的，照它线性地混，浅色的铺地会在深色草地上晕出一两米宽的白边
float gPr = smoothstep( 0.3, 0.7, gm.r );
gRest = mix( gRest, gPaveC, gPr );
// 草坪与铺地交界处一道深色的土边
gRest *= 1.0 - 0.4 * smoothstep( 0.04, 0.3, gm.r ) * ( 1.0 - smoothstep( 0.3, 0.8, gm.r ) ) * gm.g;
float gLawnK = gm.g * ( 1.0 - gm.r );

// 栽了树的范围以外：不是一马平川的草地，而是成片的林子 —— 用几十米见方的深色块来暗示树冠连成的一片
${wood}
float gWood = smoothstep( 0.4, 0.58, g3.b * 0.55 + g2.b * 0.45 ) * smoothstep( 84.0, 170.0, gAx ) * 0.85;
gRuin = mix( gRuin, vec3( 0.075, 0.062, 0.03 ) * ( 0.6 + 0.8 * g1.b ), gWood );
gRest = mix( gRest, vec3( 0.036, 0.062, 0.024 ) * ( 0.6 + 0.8 * g1.b ), gWood );

// 复原像潮水一样从中轴向四周漫开
${dist}
// 到最后一口气漫到天边：否则三百米以外永远是深秋的枯草，升到高处一眼就看到园子外面一圈黄地
float gRad = uGroundP * 330.0 + pow( uGroundP, 7.0 ) * 1900.0;
float gL = clamp( ( gRad - gDist ) / ( 46.0 + gDist * 0.12 ), 0.0, 1.0 );
gL = gL * gL * ( 3.0 - 2.0 * gL );
// 水底（只有带水面的那一片地用得上）：遮罩的 A 通道 = 0 的地方是湖床，一色的深泥
float gBed = uGWater * ( 1.0 - gm.a ) * gIn;
gRuin = mix( gRuin, vec3( 0.045, 0.05, 0.035 ), gBed );
gRest = mix( gRest, vec3( 0.04, 0.05, 0.036 ), gBed );
diffuseColor.rgb = mix( gRuin, gRest, gL );
float gPave = gPr * gL;
gLawnK *= gL;
// 长着草的地方（遗址上是没被踩秃的地，盛世是铺地以外）：给法线加上草叶尺度的细碎起伏
float gGrassK = mix( 1.0 - gBare, 1.0 - gPr, gL );
`;

const FRAG_ROUGH = /* glsl */ `
roughnessFactor = mix( 1.0, 0.74, gPave );
`;

const FRAG_NORMAL = /* glsl */ `
{
  vec3 gGrad = vec3( g1.r * 2.0 - 1.0, 0.0, g1.g * 2.0 - 1.0 ) * mix( 0.42, 0.16, gPave ) + vec3( g2.r * 2.0 - 1.0, 0.0, g2.g * 2.0 - 1.0 ) * 0.3 * ( 1.0 - gPave );
  gGrad += vec3( g0.r * 2.0 - 1.0, 0.0, g0.g * 2.0 - 1.0 ) * 0.5 * gGrassK; // 草叶的细碎起伏
  vec2 gDH = vec2( dot( gGrad, dFdx( vGW ) ), dot( gGrad, dFdy( vGW ) ) );
  normal = gPerturb( - vViewPosition, normal, gDH, faceDirection );
}
`;

/**
 * 地面材质。uniforms 由调用方给（遮罩、范围、进度）；wood / dist 是两段 GLSL：
 * 各算出 gAx（离栽了树的范围多远，更远处画成成片的林子）和 gDist（离中轴多远，复原从中轴往外漫开）
 */
export function groundMaterial(uniforms, { wood, dist, key }) {
  // 草和土几乎没有镜面反射：把高光压低，否则掠射角下整片地面会泛出天空的蓝光
  const material = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, metalness: 0, specularIntensity: 0.12 });
  const frag = fragColor({ wood, dist });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGW = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${frag}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${FRAG_ROUGH}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAG_NORMAL}`)
      // 远处的地面化进地平线的颜色里：升到高空以后雾调淡了（见 app.js 的 renderFrame），一两公里外的地面不再被雾盖住，
      // 大地的边和镜头远裁剪面在天上切出一条硬线。雾色本来就是从地平线量来的，照它收掉
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n#ifdef USE_FOG\ngl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, smoothstep( 1250.0, 2300.0, vFogDepth ) );\n#endif');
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
  return g;
}

export function createGround(scene, textures) {
  const hillNoise = createNoise2D(7);
  const moundNoise2D = createNoise2D(71);
  const moundNoise = (x, z) => moundNoise2D.fbm(x * 0.09 + 3.3, z * 0.09 + 8.1, 256, 3, 0.5);

  // 场地本身是平的；远处是长春园北部的土山，把地平线遮住
  const terrainHeight = (x, z) => {
    const r = distToAxis(x, z);
    const far = smooth(105, 330, r);
    if (far <= 0) return 0;
    const hills = hillNoise.fbm(x * 0.0042 + 3.1, z * 0.0042 + 7.7, 256, 4, 0.5) * 0.5 + 0.5;
    const north = 0.35 + 0.65 * smooth(-30, -240, z);
    return far * hills * 17 * north;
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
    uGPave: { value: new THREE.Vector3(0.5, 0.468, 0.41) },
    uGWater: { value: 0 },
  };
  const material = groundMaterial(uniforms, { wood: MAIN_WOOD, dist: MAIN_DIST, key: 'ymy-ground' });

  // 大地
  const geo = new THREE.PlaneGeometry(2600, 2600, 170, 170).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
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
