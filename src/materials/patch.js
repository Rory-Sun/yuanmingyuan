import * as THREE from 'three';
import { shared } from '../core/shared.js';
import { RELIEF_GRAD_K, RELIEF_SIZE } from './relief.js';

export { shared };

/**
 * 旧条石：遗址上的石块不是刀切出来的盒子 —— 棱磨圆了，崩掉几个角，面也不平。u 是单位方块上的点（见 pieces.js 的 wornBox），
 * 返回离石块中心几米；n 是那里的法线，edge 在棱角上是 1、面上是 0。每块按自己的种子崩得不一样。
 * 磨损多少跟着 uWeather 走：复原以后是 0，又是一块方正的新石头。loose：倒在地上的，两头也断得不齐
 */
const WORN = /* glsl */ `
vec3 yWorn( vec3 u, vec3 sc, float seed, float loose, out vec3 n, out float edge ) {
  vec3 h = 0.5 * sc;
  vec3 au = abs( u );
  vec3 sg = sign( u );
  vec3 q = u * sc * vec3( 5.3, 6.1, 4.7 ) + seed * vec3( 13.7, 7.3, 19.1 );
  float n1 = sin( q.x + 1.7 * sin( q.z * 0.7 ) ) * sin( q.y + 1.3 * sin( q.x * 0.8 ) ) * sin( q.z + 1.9 * sin( q.y * 0.6 ) );
  float n2 = sin( q.x * 2.3 + q.y * 1.9 + 1.0 ) * sin( q.z * 2.7 - q.y * 1.3 + 2.0 );
  float low = min( h.x, min( h.y, h.z ) );
  float luck = fract( sin( dot( sg, vec3( 3.1, 7.7, 5.3 ) ) + seed * 9.7 ) * 437.5 ); // 八个角各抽一签
  float chip = smoothstep( 0.22, 0.75, abs( n1 ) + n2 * 0.18 + loose * 0.08 );
  float r = max( 1e-4, uWeather * min( 0.02 + 0.012 * n2 + 0.16 * chip, 0.45 * low ) );
  vec3 p = u * sc;
  // 靠边的那一圈点挪到圆角开始的地方，圆角才只占窄窄一条
  p = mix( p, sg * ( h - r ), step( 0.35, au ) * step( au, vec3( 0.45 ) ) );
  vec3 c = h - r;
  vec3 d = max( abs( p ) - c, 0.0 );
  float l = max( length( d ), 1e-6 );
  p = sg * ( min( abs( p ), c ) + d * ( r / l ) );
  n = sg * d / l;
  edge = step( 1e-5, d.x ) + step( 1e-5, d.y ) + step( 1e-5, d.z ) > 1.5 ? 0.45 + 0.55 * chip : 0.0;
  // 崩掉的角：斜着一刀切平，刀口外面的点都落到刀口上（只推角尖那一个点的话，角上会凹成一个尖坑）
  vec3 L = max( vec3( 1e-4 ), min( h * 0.7, vec3( 0.42 ) ) * uWeather * smoothstep( 0.62 - 0.17 * loose, 1.0, luck ) * vec3( 1.0, 0.75, 0.9 ) );
  float t = max( 0.0, 1.0 - dot( ( h - abs( p ) ) / L, vec3( 1.0 ) ) );
  p -= sg * L * t / 3.0;
  n = normalize( mix( n, sg * normalize( 1.0 / L ), 0.85 * step( 1e-4, t ) * step( 2e-4, L.x ) ) );
  // 不平的面、断得不齐的两头。两头是整块石头按比例往里收，端面和它周围的棱一起走（只推端面的话，会陷下去成个敞口的盒子）
  p -= sg * step( 0.49, au ) * uWeather * min( 0.014, low * 0.06 ) * ( 0.5 + 0.5 * sin( q.x * 0.9 + 2.0 * sin( q.y * 0.7 + q.z * 0.5 ) ) );
  vec2 cut = ( vec2( fract( seed * 3.33 ), fract( seed * 6.17 ) ) - 0.5 ) * loose * uWeather;
  float bite = min( 0.5 * h.x, 0.3 );
  p.x -= sg.x * min( 1.0, au.x / 0.36 ) * min( 0.6 * h.x, bite * ( abs( cut.x ) + abs( cut.y ) + 2.0 * dot( cut, u.yz ) ) );
  n = normalize( n + abs( n.x ) * 2.0 * bite * vec3( 0.0, cut / sc.yz ) );
  return p;
}
`;

const VERT_PARS = /* glsl */ `
attribute vec4 aFx; // x: 流光强度  y: 隐藏量(0=完全显现)  z: 随机种子  w: 额外污损(倒地的石头更脏)
attribute float aH; // 构件自身高度归一化 0..1，用于"自下而上显现"
varying vec3 vYLocalPos;
varying vec3 vYLocalNrm;
varying vec3 vYWorldNrm;
varying vec3 vYWorldPos;
varying vec4 vYFx;
varying float vYH;
#ifdef Y_LIVED
uniform float uWeather;
varying float vYEdge; // 旧条石的棱角
${WORN}
#endif
#ifdef Y_UV
varying vec2 vYUv2; // 屋瓦、檐底、彩画用的 uv
#endif
#ifdef Y_BRONZE
attribute vec2 aBake; // x: 凹处  y: 棱角（0.5 为平）
varying vec2 vYBake;
#endif
#ifdef Y_RELIEF
attribute vec4 aTile; // 这个面在浮雕图集里占的格子（原点 + 尺寸）
varying vec4 vYTile;
varying vec2 vYUv;
#endif
`;

// 排在算法线之前：旧条石的形状要先算出来
const VERT_SHAPE = /* glsl */ `
vec3 ySc = vec3( 1.0 );
vec3 yPos = position;
vec3 yNrm = normal;
#ifdef USE_INSTANCING
  ySc = vec3( length( instanceMatrix[0].xyz ), length( instanceMatrix[1].xyz ), length( instanceMatrix[2].xyz ) );
#endif
#ifdef Y_LIVED
vYEdge = 0.0;
if ( aFx.w > 39.9 ) {
  yPos = yWorn( position, ySc, aFx.z, step( 79.9, aFx.w ), yNrm, vYEdge ) / ySc;
  yNrm *= ySc;
  objectNormal = yNrm;
}
#endif
`;

const VERT_MAIN = /* glsl */ `
transformed = yPos;
vYFx = aFx;
vYH = aH;
vec3 yNw = yNrm;
vec4 yWp = vec4( yPos, 1.0 );
#ifdef USE_INSTANCING
  yWp = instanceMatrix * yWp;
  yNw = mat3( instanceMatrix ) * ( yNrm / ( ySc * ySc ) );
#endif
vYLocalPos = yPos * ySc + aFx.z * vec3( 13.7, 7.3, 19.1 );
vYLocalNrm = normalize( yNrm / ySc );
vYWorldNrm = normalize( mat3( modelMatrix ) * yNw );
vYWorldPos = ( modelMatrix * yWp ).xyz;
#ifdef Y_BRONZE
  vYBake = aBake;
#endif
#ifdef Y_UV
  vYUv2 = uv;
#endif
#ifdef Y_LATTICE
  // 门窗：式样记在 z 向的缩放里（见 croof.js 的 latticeAt）。换算成 u：一格一扇、百位是棂心；v：米，槛窗加 10。高取到四分之一米，横棂的格数才整
  float yLc = floor( ySc.z * 1000.0 + 0.5 );
  vYUv2 = vec2( floor( yLc / 100.0 ) * 100.0 + uv.x * mod( yLc, 10.0 ), mod( floor( yLc / 10.0 ), 10.0 ) * 10.0 + uv.y * max( 0.5, floor( ySc.y * 4.0 + 0.5 ) * 0.25 ) );
#endif
#ifdef Y_RELIEF
  vYTile = aTile;
  vYUv = uv;
#endif
`;

const FRAG_PARS = /* glsl */ `
uniform sampler2D uDetail;
uniform float uWeather;
uniform float uTime;
uniform vec3 uGlowColor;
uniform vec4 uYDetail;   // x: 细节密度  y: 宏观密度  z: 凹凸强度  w: 斑驳强度
uniform vec4 uYWeatherP; // x: 风化总量  y: 顶面苔土  z: 垂直水渍  w: 粗糙度增量
uniform vec3 uYAgeTint;
varying vec3 vYLocalPos;
varying vec3 vYLocalNrm;
varying vec3 vYWorldNrm;
varying vec3 vYWorldPos;
varying vec4 vYFx;
varying float vYH;
#ifdef Y_LIVED
varying float vYEdge;
#endif
#ifdef Y_LEAFY
uniform sampler2D uHedgeTex; // 满铺的小叶，可无缝平铺：R 明暗  GB 叶面朝向
uniform float uYLeaf;        // 每米平铺几次
vec3 yLeafG;
#endif
#ifdef Y_RELIEF
uniform sampler2D uRelief; // R: 高度  GB: 梯度  A: 遮蔽
uniform vec2 uYReliefP;    // x: 梯度换算成"米/单位 uv"的系数  y: 凹处压暗的强度
varying vec4 vYTile;
varying vec2 vYUv;
#endif

#ifdef Y_UV
varying vec2 vYUv2;
#endif
#ifdef Y_PAINT
uniform sampler2D uPaintTex; // 额枋彩画（一个开间一幅，可左右相接）
#endif
float yGloss; // 屋瓦：每块瓦釉面的光亮略有不同；彩画：贴金的地方发亮
#ifdef Y_BRONZE
uniform vec4 uYBronze; // x: 铜绿的多少  y: 包浆的深浅  z: 红铜（生肖兽首）  w: 錾刻的毛发细纹
varying vec2 vYBake;
float yBrM;
float yBrR;
vec3 yFurG; // 毛发细纹的高度梯度（给法线用）
#endif
#ifdef Y_LIVED
uniform vec4 uYLived;     // x: 整体深浅  y: 云纹强度  z: 使用痕迹强度  w: 块间色差
uniform vec3 uYLivedTint; // 石料的本色偏向
uniform vec2 uYFloor;     // 两层地面的标高：广场、高台 —— 墙脚的潮气从这里往上
#endif
#ifdef Y_RICE
uniform float uRiceNear; // 镜头四周这么远以内换成真的稻丛（world/rice.js），薄片让开
#endif
#ifdef Y_WALL
uniform vec3 uYWallA; // 旧了的一遍浆：颜色（对本色的倍数）
uniform vec3 uYWallB; // 浆皮底下的灰
#endif
#ifdef Y_ASHLAR
uniform vec2 uYAshlar;    // x: 一皮石的高度  y: 一块石的长度（米）
#endif
#ifdef Y_TILE_EDGE
uniform vec4 uYTileEdge;  // rgb: 剪边色 / 本色  w: 剪边沿坡的宽（米）
#endif
// 一组平行的细线：t 每过一个整数一道，线宽 hw（以一格为 1）；远了线细过一个像素时由调用处换成平均色
float yLine( float t, float hw ) {
  float w = fwidth( t );
  return smoothstep( 0.5 - hw - w, 0.5 - hw, abs( fract( t ) - 0.5 ) );
}
// 三向投影里某一个方向的取样：这个面几乎不朝那边的就不取（墙、台面、柱子多半只朝一个方向，另外两次是白取）。导数由外面算好传进来，才能真的跳过
vec4 yTri( vec2 uv, vec2 dx, vec2 dy, float w ) {
  if ( w < 0.003 ) return vec4( 0.5 );
  return textureGrad( uDetail, uv, dx, dy );
}
float yHash( vec2 p ) {
  vec3 q = fract( p.xyx * vec3( 0.1031, 0.1030, 0.0973 ) );
  q += dot( q, q.yzx + 33.33 );
  return fract( ( q.x + q.y ) * q.z );
}

// Mikkelsen 表面梯度法：不需要切线空间，位移与距离无关
vec3 yPerturb( vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir ) {
  vec3 sx = dFdx( surfPos );
  vec3 sy = dFdy( surfPos );
  vec3 r1 = cross( sy, surfNorm );
  vec3 r2 = cross( surfNorm, sx );
  float det = dot( sx, r1 ) * faceDir;
  vec3 grad = sign( det ) * ( dHdxy.x * r1 + dHdxy.y * r2 );
  return normalize( abs( det ) * surfNorm - grad );
}
`;

// 颜色阶段：三向投影采样细节，叠加斑驳与风化；同时处理"自下而上显现"的裁切
const FRAG_COLOR = /* glsl */ `
#ifdef Y_RICE
float rLv = vYH; // 这一层有多高（0 贴水面，1 稻穗的尖）
#endif
float yReveal = 1.0 - vYFx.y;
float yEdge = 0.0;
vec3 yW = pow( abs( vYLocalNrm ), vec3( 6.0 ) );
yW /= ( yW.x + yW.y + yW.z + 1e-5 );
vec3 yDx = dFdx( vYLocalPos );
vec3 yDy = dFdy( vYLocalPos );
vec3 yP = vYLocalPos * uYDetail.x;
vec3 yGx = yDx * uYDetail.x;
vec3 yGy = yDy * uYDetail.x;
vec4 ySx = yTri( yP.zy, yGx.zy, yGy.zy, yW.x );
vec4 ySy = yTri( yP.xz, yGx.xz, yGy.xz, yW.y );
vec4 ySz = yTri( yP.xy, yGx.xy, yGy.xy, yW.z );
vec4 yDet = ySx * yW.x + ySy * yW.y + ySz * yW.z;
if ( vYFx.y > 0.001 ) {
  float yCut = yReveal * 1.12 - 0.06 + ( yDet.b - 0.5 ) * 0.07;
  if ( vYH > yCut ) discard;
  yEdge = smoothstep( yCut - 0.07, yCut, vYH );
}
// 浮雕：凹处的遮蔽与积垢、凸处的磨亮
float yRAO = 1.0;
float yRHt = 0.0;
#ifdef Y_RELIEF
  vec2 yRuv = vYTile.xy + fract( vYUv ) * vYTile.zw;
  vec4 yRel = textureGrad( uRelief, yRuv, dFdx( vYUv ) * vYTile.zw, dFdy( vYUv ) * vYTile.zw );
  yRAO = yRel.a;
  yRHt = yRel.r;
#endif
vec3 yPm = vYLocalPos * uYDetail.y;
yGx = yDx * uYDetail.y;
yGy = yDy * uYDetail.y;
float yMac = yTri( yPm.zy, yGx.zy, yGy.zy, yW.x ).b * yW.x + yTri( yPm.xz, yGx.xz, yGy.xz, yW.y ).b * yW.y + yTri( yPm.xy, yGx.xy, yGy.xy, yW.z ).b * yW.z;
vec3 yGrad = vec3( 0.0, ySx.g, ySx.r ) * yW.x + vec3( ySy.r, 0.0, ySy.g ) * yW.y + vec3( ySz.r, ySz.g, 0.0 ) * yW.z;
yGrad = yGrad * 2.0 - vec3( yW.y + yW.z, yW.x + yW.z, yW.x + yW.y );

float yUp = clamp( vYWorldNrm.y, 0.0, 1.0 );
// aFx.w 的整数部分：这件构件在乾隆四十八年已经立了多少年（十分之几的风化）；小数部分：倒地石头的额外污损
float yFl = mod( floor( vYFx.w ), 40.0 ); // 加了 40、80 的是旧条石（见 yWorn）
float yOld = step( 19.5, yFl ); // 加了 20：一直留在原地、露天一百多年的石头（遗址上的池沿之类）
float yKeep = ( yFl - 20.0 * yOld ) * 0.1;
float yDirt = clamp( ( fract( vYFx.w ) - 0.001 ) / 0.99, 0.0, 1.0 );
float yStain = smoothstep( 0.42 - yDirt * 0.14, 0.72, yMac * 0.75 + yDet.b * 0.25 );
float yStreakN = texture2D( uDetail, vec2( dot( vYWorldPos.xz, vec2( 0.71, 0.71 ) ) * 0.55, vYWorldPos.y * 0.045 ) ).b;
float yStreak = smoothstep( 0.5, 0.8, yStreakN ) * ( 1.0 - yUp ) * uYWeatherP.z;
float yTop = yUp * smoothstep( 0.3 - yDirt * 0.2, 0.65, yDet.b * 0.6 + yMac * 0.4 ) * uYWeatherP.y * ( 1.0 + yDirt );
float yAge = min( 1.0, max( uWeather, yKeep ) * uYWeatherP.x * ( 1.0 + yDirt * 0.5 ) );
#ifdef Y_ROCK
{
  // 山石的皴：雨水顺着石面往下淌，几百年冲出一道道竖沟；沟里积灰发黑，棱上发白；裂缝是细黑线；有的地方返铁锈，朝天的面落土长苔
  vec3 rP = vYLocalPos * vec3( 1.0, 0.3, 1.0 );
  vec2 rUv = yW.x > max( yW.y, yW.z ) ? rP.zy : ( yW.z > yW.y ? rP.xy : vYLocalPos.xz );
  float rFar = smoothstep( 40.0, 140.0, length( vViewPosition ) );
  vec4 r1 = texture2D( uDetail, rUv * 0.95 );
  vec4 r2 = texture2D( uDetail, rUv * 2.7 + 0.37 );
  vec4 r3 = texture2D( uDetail, rUv.yx * vec2( 2.1, 6.3 ) + 0.71 );
  float rH = r1.b * 0.46 + r2.b * 0.32 + r3.b * 0.22;
  float rW = fwidth( rH );
  float rCr = ( 1.0 - smoothstep( 0.0, 0.045 + rW, abs( r1.b * 0.6 + r2.b * 0.22 + r3.b * 0.18 - 0.47 ) ) ) * ( 1.0 - rFar ) / ( 1.0 + rW * 14.0 );
  diffuseColor.rgb *= mix( 0.6, 1.16, smoothstep( 0.28, 0.72, rH ) );
  diffuseColor.rgb *= 1.0 - 0.45 * rCr;
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.22, 1.0, 0.74 ), smoothstep( 0.5, 0.72, yMac ) * 0.55 );
  float rTop = clamp( vYWorldNrm.y, 0.0, 1.0 );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.115, 0.118, 0.064 ) * ( 0.7 + 0.7 * yDet.b ), smoothstep( 0.5, 1.0, rTop + ( yMac - 0.5 ) * 0.9 ) * 0.55 );
  // 水边的石头：贴着水的一截是湿的，发黑，沾着一道绿苔（各景区的水面都在 -0.55 米；别处的石头没有这么低的）
  float rWy = vYWorldPos.y + ( r1.b - 0.5 ) * 0.16;
  float rBy = 1.0 - smoothstep( -0.24, -0.04, rWy );
  diffuseColor.rgb *= 1.0 + 0.45 * rBy; // 常年泡着、晒着，比山上的石头白一些
  diffuseColor.rgb *= 1.0 - 0.45 * ( 1.0 - smoothstep( -0.5, -0.41, rWy ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.05, 0.062, 0.026 ), 0.5 * ( 1.0 - smoothstep( -0.56, -0.48, rWy ) ) );
  vec3 rG = vec3( ( r1.r - 0.5 ) * 2.2 + ( r2.r - 0.5 ) * 1.6, ( r1.g - 0.5 ) * 0.7 + ( r2.g - 0.5 ) * 0.5, 0.0 );
  yGrad += yW.x > max( yW.y, yW.z ) ? vec3( 0.0, rG.y, rG.x ) : ( yW.z > yW.y ? rG : vec3( rG.x, 0.0, rG.y ) );
}
#endif
vec3 yBase = diffuseColor.rgb;
vec3 yAged = yBase * uYAgeTint;
yGx *= 1.7;
yGy *= 1.7;
float yPatN = yTri( yPm.yx * 1.7 + 0.31, yGx.yx, yGy.yx, yW.z ).b * yW.z + yTri( yPm.zx * 1.7 + 0.31, yGx.zx, yGy.zx, yW.y ).b * yW.y + yTri( yPm.yz * 1.7 + 0.31, yGx.yz, yGy.yz, yW.x ).b * yW.x;
float yPatina = smoothstep( 0.4, 0.7, yPatN );
yAged = mix( yAged, yBase * vec3( 0.66, 0.55, 0.36 ), yPatina * 0.42 );
yAged = mix( yAged, yBase * vec3( 0.3, 0.29, 0.26 ), yStain * 0.78 );
yAged = mix( yAged, yBase * vec3( 0.26, 0.25, 0.23 ), yStreak * 0.65 );
// 两百多年的灰垢积在雕刻的凹处，凸起的地方反而被雨水冲得发白 —— 遗址上的石雕就是这样"自带勾线"
yAged = mix( yAged, yBase * vec3( 0.15, 0.145, 0.13 ), clamp( ( 1.0 - yRAO ) * 1.5, 0.0, 1.0 ) * 0.86 );
yAged *= 1.0 + yRHt * 0.2;
yAged = mix( yAged, vec3( 0.105, 0.11, 0.06 ), yTop * 0.55 );
if ( yOld > 0.5 ) {
  yAge = max( yAge, uWeather * 0.94 ); // 汉白玉平时只按一小部分做旧（复原后要白）；这一档不打折
  // 整体发灰发黄，石面上一块块的黑垢；贴地的一截溅着泥，顶面和背阴处生苔
  yAged = mix( yAged, yBase * vec3( 0.5, 0.47, 0.4 ), 0.5 + 0.3 * yMac );
  yAged = mix( yAged, yBase * vec3( 0.2, 0.19, 0.17 ), smoothstep( 0.45, 0.7, yPatN ) * 0.6 );
  yAged = mix( yAged, vec3( 0.2, 0.15, 0.1 ), smoothstep( 0.3, 0.0, vYLocalPos.y + ( yDet.b - 0.5 ) * 0.2 ) * 0.75 );
  yAged = mix( yAged, vec3( 0.1, 0.12, 0.05 ), yUp * smoothstep( 0.35, 0.6, yMac * 0.5 + yDet.b * 0.5 ) * 0.6 );
}
#ifdef Y_LIVED
if ( vYFx.w > 39.9 ) {
  // 野地里的条石一块一个样：有的还白，有的整块发灰发黑；面上一片片黑垢；碰掉的棱角露出里头浅色的石头
  float wS = fract( vYFx.z * 5.91 );
  float wT = fract( vYFx.z * 2.73 );
  yAged *= mix( 0.62, 1.14, wS ) * mix( vec3( 0.93, 0.98, 1.04 ), vec3( 1.05, 0.99, 0.88 ), wT );
  float wC = yPatN * 0.55 + yMac * 0.2 + yDet.b * 0.25;
  yAged = mix( yAged, yBase * vec3( 0.17, 0.166, 0.152 ), smoothstep( 0.6 - 0.14 * wT, 0.72 - 0.1 * wT, wC ) * 0.72 );
  yAged = mix( yAged, yBase * vec3( 0.66, 0.63, 0.56 ), vYEdge * smoothstep( 0.35, 0.62, yDet.b * 0.7 + yMac * 0.3 ) * 0.55 );
}
#endif
// 刚落成的石头也不是一块白塑料：石料自己有云纹和色差，用了几年就有雨痕、墙脚的潮气、顶面的浮尘
vec3 yFresh = yBase;
#ifdef Y_LIVED
{
  yFresh *= uYLivedTint * uYLived.x;
  // 每块石料出自不同的荒料：深浅、冷暖略有不同
  float yB1 = fract( vYFx.z * 7.31 ) - 0.5;
  float yB2 = fract( vYFx.z * 3.77 );
  yFresh *= ( 1.0 + yB1 * uYLived.w ) * mix( vec3( 1.0 ), vec3( 1.06, 1.0, 0.88 ), yB2 * uYLived.w * 3.0 );
  // 云纹：大片的深浅、细细的灰脉、局部泛黄
  float yVein = 1.0 - smoothstep( 0.0, 0.03, abs( yPatN - 0.5 + ( yDet.b - 0.5 ) * 0.07 ) );
  yFresh *= 1.0 + ( yMac - 0.5 ) * uYLived.y * 1.8;
  yFresh = mix( yFresh, yFresh * vec3( 0.76, 0.77, 0.8 ), min( 1.0, yVein * uYLived.y * 3.4 ) ); // 汉白玉的纹很淡，不是大花白
  yFresh = mix( yFresh, yFresh * vec3( 1.04, 0.97, 0.82 ), smoothstep( 0.52, 0.78, yPatN ) * uYLived.y * 3.2 );
  // 立面上的雨痕
  float yVert = 1.0 - abs( vYWorldNrm.y );
  float yRain2 = texture2D( uDetail, vec2( dot( vYWorldPos.xz, vec2( 0.71, 0.71 ) ) * 2.1 + 0.37, vYWorldPos.y * 0.12 ) ).b;
  yFresh *= 1.0 - ( smoothstep( 0.4, 0.8, yStreakN ) * 0.24 + smoothstep( 0.5, 0.85, yRain2 ) * 0.2 ) * yVert * uYLived.z;
  // 墙脚：潮气和雨水溅起的泥，贴地最重，往上半米渐渐没有
  // 第二层地面只有东院远瀛观的高台才有（x ±27、z < 0，连两侧的大台阶）；别处的高墙不能在这个标高上再"返潮"一次，否则墙腰上一道暗带
  bool yOnTerrace = vYWorldPos.y > uYFloor.y - 0.02 && abs( vYWorldPos.x ) < 33.0 && vYWorldPos.z < 1.0;
  float yGh = vYWorldPos.y - ( yOnTerrace ? uYFloor.y : uYFloor.x );
  float yDamp = ( 1.0 - smoothstep( 0.03, 0.2 + 0.5 * yMac, yGh ) ) * yVert;
  yFresh = mix( yFresh, yFresh * vec3( 0.58, 0.6, 0.52 ), yDamp * 0.8 * uYLived.z );
  // 朝天的面落灰
  yFresh *= 1.0 - yUp * 0.08 * uYLived.z;
}
#endif
diffuseColor.rgb = mix( yFresh, yAged, yAge );
#ifdef Y_WALL
if ( abs( vYWorldNrm.y ) < 0.6 ) {
  // 抹灰刷浆的墙：年年补刷，新旧几遍浆深一块浅一块；雨水从墙帽底下淌下来，一道道发暗；墙根返潮、返白碱、溅着泥；零星几处浆皮起翘脱落
  vec2 wU = yW.x > yW.z ? vYLocalPos.zy : vYLocalPos.xy;
  float wA = texture2D( uDetail, wU * vec2( 0.047, 0.1 ) + 0.13 ).b;
  float wB = texture2D( uDetail, wU * vec2( 0.19, 0.31 ) + 0.57 ).b;
  float wC = texture2D( uDetail, wU * 0.83 + 0.29 ).b;
  float wF = texture2D( uDetail, wU.yx * 2.9 + 0.71 ).b;
  float wE = texture2D( uDetail, vec2( wU.x * 0.0271 + 0.43, wU.y * 0.06 + 0.17 ) ).b; // 最大的一层：十几二十米一变，免得上面几层隔几米重复一次
  float wN = wA * 0.4 + wE * 0.2 + wB * 0.24 + wC * 0.1 + wF * 0.06;
  float wWh = step( uYWallA.x, 1.0 ); // 白墙：盛时常刷，雨痕比红墙浅，从墙帽、檐口底下淌到半墙
  diffuseColor.rgb *= mix( vec3( 1.0 ), uYWallA, smoothstep( 0.43, 0.56, wN ) );
  diffuseColor.rgb *= 1.0 - mix( 0.13, 0.055, wWh ) * smoothstep( 0.505, 0.525, wB * 0.6 + wA * 0.3 + wF * 0.1 ); // 后补的一块：边是齐的
  float wS1 = texture2D( uDetail, vec2( wU.x * 0.93 + 0.2, wU.y * 0.05 ) ).b;
  float wS2 = texture2D( uDetail, vec2( wU.x * 3.1 + 0.6, wU.y * 0.09 + 0.4 ) ).b;
  float wTop = smoothstep( mix( 0.1, 0.28, wWh ), 1.0, vYH );
  diffuseColor.rgb *= mix( vec3( 1.0 ), mix( vec3( 0.62, 0.61, 0.6 ), vec3( 0.66, 0.655, 0.635 ), wWh ), smoothstep( 0.5, 0.74, wS1 * 0.55 + wS2 * 0.45 + 0.1 * ( wTop - 0.5 ) ) * wTop * ( 0.35 + 0.75 * smoothstep( 0.38, 0.6, wE ) ) );
  diffuseColor.rgb *= 1.0 - mix( 0.22, 0.34, wWh ) * smoothstep( mix( 0.9, 0.8, wWh ), 1.0, vYH + ( wS2 - 0.5 ) * 0.16 );
  float wD = 1.0 - smoothstep( 0.0, 0.14 + 0.3 * wB, vYH );
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * mix( vec3( 0.72, 0.68, 0.61 ), vec3( 0.56, 0.56, 0.53 ), wWh ), wD * ( mix( 0.35, 0.55, wWh ) + 0.4 * wE ) );
  float wSalt = smoothstep( 0.46, 0.6, wE * 0.6 + wA * 0.4 ); // 返碱的只是有的墙段
  diffuseColor.rgb = mix( diffuseColor.rgb, uYWallB, wD * wSalt * smoothstep( 0.44, 0.66, wB * 0.35 + wC * 0.35 + wF * 0.3 ) * 0.34 );
  float wFl = wC * 0.5 + wB * 0.3 + wF * 0.2 - 0.1 * smoothstep( 0.0, 0.5, vYH ) - 0.07 * ( 1.0 - wSalt );
  float wFk = smoothstep( 0.615, 0.63, wFl );
  diffuseColor.rgb = mix( diffuseColor.rgb, uYWallB * ( 0.75 + 0.5 * wF ), wFk * 0.8 );
  diffuseColor.rgb *= 1.0 - 0.4 * smoothstep( 0.6, 0.615, wFl ) * ( 1.0 - wFk );
}
#endif
#ifdef Y_BRONZE
{
  // 露天二十多年的青铜不是金子：通体一层褐色的包浆，只有鼓出来的棱 —— 脊背、肩头、耳尖、角 —— 被水冲、被手摸得露出亮铜；
  // 凹处、朝天的面和水常年淌过的地方生出一层发乌的铜绿。凹处与棱角是在 Blender 里对着形体算好的
  float bCav = vYBake.x;
  float bEdge = vYBake.y * 2.0 - 1.0;
  // 生肖兽首用的是精炼的红铜：色更红更深，润而不贼亮
  vec3 bBright = mix( vec3( 0.56, 0.33, 0.13 ), vec3( 0.44, 0.19, 0.085 ), uYBronze.z );
  vec3 bDark = mix( vec3( 0.1, 0.064, 0.036 ), vec3( 0.066, 0.03, 0.019 ), uYBronze.z );
  // 錾刻的毛发：顺着毛的走向（从口鼻往后、略往下）一道道细线；棱上被磨平，离远了自己淡出，免得闪
  yFurG = vec3( 0.0 );
  float bFur = 0.0;
  if ( uYBronze.w > 0.0 ) {
    // 毛向后、略向下披。线 = 表面被一组平行平面切出来的交线：头顶和脸的正面用竖直的平面（x = 常数），
    // 两侧用另一组与毛向平行的平面；两组按表面朝向过渡。（位置要先减掉每件构件各自的随机偏移）
    vec3 fP = vYLocalPos - vYFx.z * vec3( 13.7, 7.3, 19.1 );
    vec3 fN = normalize( vYLocalNrm );
    vec3 fA = vec3( 0.0, -0.94, 0.33 );
    float fW = smoothstep( 0.25, 0.75, fN.x * fN.x );
    float fK = 1000.0;
    float fWob = yMac * 16.0; // 手錾的线不会笔直等距：让它微微弯
    float fU1 = fP.x * fK + fWob;
    float fU2 = dot( fP, fA ) * fK + fWob;
    float fAlong = abs( dot( fN, vec3( 0.0, -0.33, -0.94 ) ) ); // 表面正对着毛的走向（鼻尖、后脑勺）：没有线可刻
    float fPx = length( fwidth( fP ) ) * fK / 6.2832; // 一个像素跨过几分之几道纹：太密就淡出，免得闪
    float fOn = uYBronze.w * ( 1.0 - smoothstep( 0.8, 0.97, fAlong ) ) * ( 1.0 - smoothstep( 0.2, 0.5, fPx ) ) * ( 1.0 - smoothstep( 0.4, 0.95, max( bEdge, 0.0 ) ) );
    // 一刀一刀錾的：每道线沿着毛向时深时浅，隔一段断一下
    fOn *= 0.62 + 0.38 * sin( dot( fP, vec3( 0.0, -0.33, -0.94 ) ) * 150.0 + sin( mix( fU1, fU2, fW ) * 0.23 ) * 5.0 );
    bFur = mix( 0.5 - 0.5 * sin( fU1 ), 0.5 - 0.5 * sin( fU2 ), fW ) * fOn;
    yFurG = mix( vec3( 1.0, 0.0, 0.0 ) * cos( fU1 ), fA * cos( fU2 ), fW ) * fK * 0.0003 * fOn;
  }
  float bPat = clamp( uYBronze.y + bCav * 0.9 - max( bEdge, 0.0 ) * 1.5 + ( yMac - 0.5 ) * 0.7 + ( yDet.b - 0.5 ) * 0.25 + bFur * 0.4, 0.0, 1.0 );
  vec3 bMetal = mix( bBright, bDark, bPat ) * ( 1.0 - 0.3 * bFur * bFur );
  float bVerd = smoothstep( 0.2, 0.62, bCav ) * 0.75 + yUp * 0.22 + smoothstep( 0.5, 0.85, yStreakN ) * ( 1.0 - yUp ) * 0.45 + ( yPatN - 0.5 ) * 1.1 - 0.22 - max( bEdge, 0.0 ) * 0.6;
  bVerd = clamp( bVerd, 0.0, 1.0 ) * uYBronze.x;
  diffuseColor.rgb = mix( bMetal, vec3( 0.16, 0.33, 0.28 ) * ( 0.65 + 0.7 * yDet.b ), bVerd );
  diffuseColor.rgb *= 1.0 - 0.45 * smoothstep( 0.3, 0.9, bCav ); // 凹处本来就暗
  yBrM = ( 1.0 - bVerd * 0.9 ) * mix( 1.0, 0.7, bPat );
  yBrR = mix( mix( 0.26, 0.56, bPat ) + 0.1 * uYBronze.z, 0.92, bVerd );
}
#endif
yGloss = 0.0;
#ifdef Y_TILE
{
  // 琉璃瓦是一块一块烧出来、一块压一块铺上去的：每块的釉色深浅冷暖略有不同，搭接处一道暗线，垄沟里积着灰
  float tOn = step( 0.0, vYUv2.y );
  float tV = vYUv2.y / 0.3;
  float tF = fract( tV );
  float tA = fract( vYUv2.x );
  float tBar = 1.0 - smoothstep( 0.2, 0.26, abs( tA - 0.5 ) ); // 筒瓦：接缝是一道细线，一垄顺下来是连着的；板瓦一片压一片，才看得出一级一级
  vec2 tId = vec2( abs( tA - 0.5 ) < 0.23 ? floor( vYUv2.x ) : floor( vYUv2.x + 0.5 ) + 0.5, floor( tV ) );
  float tH = mix( yHash( tId ), 0.5, 0.45 * tBar );
  float tH2 = mix( yHash( tId + 31.7 ), 0.5, 0.45 * tBar );
  diffuseColor.rgb *= mix( 1.0, 0.83 + 0.34 * tH, tOn ) * mix( vec3( 0.9, 0.97, 1.1 ), vec3( 1.1, 1.03, 0.84 ), tH2 );
  float tW = fwidth( tV );
  float tJoint = ( 1.0 - smoothstep( 0.0, mix( 0.08, 0.035, tBar ) + tW, tF ) ) * tOn / ( 1.0 + tW * 5.0 );
  diffuseColor.rgb *= ( 1.0 - mix( 0.55, 0.36, tBar ) * tJoint ) * mix( 1.0, 0.88 + 0.24 * tF, tOn * mix( 1.0, 0.3, tBar ) );
  float tTrough = 1.0 - smoothstep( 0.02, 0.3, min( tA, 1.0 - tA ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.46, 0.44, 0.38 ), tTrough * ( 0.3 + 0.6 * yMac ) );
  yGloss = - ( tH - 0.5 ) * 0.3 - tTrough * 0.3;
#ifdef Y_TILE_EDGE
  // 剪边：檐口几垄换一种颜色的琉璃（绿瓦黄边、蓝瓦黄边）。uYTileEdge.rgb = 边色 / 本色，w = 沿坡多宽
  diffuseColor.rgb *= mix( vec3( 1.0 ), uYTileEdge.rgb, step( -0.5, vYUv2.y ) * ( 1.0 - step( uYTileEdge.w, vYUv2.y ) ) ); // 连檐口的滴水、瓦当（v < 0）
#endif
}
#endif
#ifdef Y_SCALES
{
  // 龙鳞：一排排错开半格的圆片，尖朝下，边上一道贴金的线（龙舟的船身和龙颈都是竖着的面，按局部的 x、y 铺）
  vec2 cQ = vYLocalPos.xy / vec2( 0.26, 0.13 );
  cQ.x += 0.5 * mod( floor( cQ.y ), 2.0 );
  float cL = length( vec2( ( fract( cQ.x ) - 0.5 ) * 2.0, 1.0 - fract( cQ.y ) ) );
  float cW = fwidth( cQ.y ) * 1.2;
  float cFar = smoothstep( 0.2, 0.7, cW );
  float cIn = 1.0 - smoothstep( 1.0 - cW, 1.0 + cW, cL );
  diffuseColor.rgb *= mix( mix( 0.55, 0.62 + 0.55 * cL * cL, cIn ), 0.82, cFar );
  float cRim = ( 1.0 - smoothstep( 0.05, 0.05 + cW, abs( cL - 0.94 ) ) ) * ( 1.0 - cFar );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.28, 0.07 ), cRim * 0.75 );
}
#endif
#ifdef Y_SOFFIT
{
  // 檐底：一根根椽子（外半截是方的飞椽，里半截是圆的檐椽），椽子之间是红色的望板
  float sF = fract( vYUv2.x / 0.23 ) * 2.0 - 1.0;
  float sV = vYUv2.y;
  float sW = fwidth( vYUv2.x / 0.23 ) * 2.0;
  float sFly = step( sV, 0.46 );
  float sHalf = mix( 0.5, 0.58, sFly );
  float sRaf = ( 1.0 - smoothstep( sHalf - sW, sHalf + sW, abs( sF ) ) );
  float sRound = mix( sqrt( max( 0.0, 1.0 - sF * sF / 0.3 ) ), 0.9, sFly );
  vec3 sCol = mix( vec3( 0.09, 0.34, 0.25 ), vec3( 0.09, 0.2, 0.5 ), sFly );
  sCol *= 1.0 - 0.45 * smoothstep( 0.4, 0.46, sV ) * ( 1.0 - smoothstep( 0.46, 0.56, sV ) ); // 飞椽压着檐椽的那道影
  vec3 sBoard = vec3( 0.36, 0.08, 0.05 );
  vec3 sPat = mix( sBoard, sCol * ( 0.45 + 0.65 * sRound ), sRaf );
  // 远了椽子细过一个像素：换成平均色，免得起摩尔纹
  sPat = mix( sPat, mix( sBoard, sCol, 0.55 ), smoothstep( 0.5, 1.6, sW ) );
  if ( sV < -0.5 ) {
    // 檐口朝外的一条（v 从 -2 到 -1）：下面一排飞椽头，绿地、金边、当中一朵贴金的花；上面压着一道红的连檐；椽头之间是暗的
    float sT = sV + 2.0;
    float sTw = fwidth( sV );
    vec2 sQ = vec2( abs( sF ) / 0.56, abs( sT / 0.31 - 1.0 ) ); // 椽头里 0（正中）→ 1（边）
    float sIn = ( 1.0 - smoothstep( 1.0 - sW, 1.0 + sW, sQ.x ) ) * ( 1.0 - smoothstep( 1.0 - sTw * 3.0, 1.0 + sTw * 3.0, sQ.y ) );
    float sRim = smoothstep( 0.7, 0.8, max( sQ.x, sQ.y ) );
    float sDot = 1.0 - smoothstep( 0.26, 0.36, length( sQ ) );
    vec3 sEnd = mix( vec3( 0.05, 0.24, 0.15 ), vec3( 0.44, 0.3, 0.07 ), max( sRim, sDot ) );
    vec3 sGap = mix( vec3( 0.05, 0.016, 0.012 ), vec3( 0.27, 0.05, 0.035 ), smoothstep( 0.6, 0.66, sT ) );
    sPat = mix( mix( sGap, sEnd, sIn ), vec3( 0.13, 0.12, 0.06 ), smoothstep( 0.35, 1.1, sW ) );
  }
  diffuseColor.rgb = sPat * ( 0.75 + 0.5 * yDet.b );
}
#endif
#ifdef Y_PAINT
{
  vec4 pT = texture2D( uPaintTex, vYUv2 );
  diffuseColor.rgb = pT.rgb * ( 0.78 + 0.44 * yDet.b ) * ( 0.9 + 0.2 * yMac );
  yGloss = smoothstep( 0.3, 0.45, pT.g ) * smoothstep( 0.25, 0.45, pT.r - pT.b ); // 沥粉贴金的线
}
#endif
#ifdef Y_LATTICE
{
  // 隔扇门窗：u 一格是一扇，v 是离地的米数（槛窗的 v 加了 10：整扇都是棂格，没有裙板）。
  // 边梃、抹头是木头本色；棂心是横竖的细棂，后面糊纸；门的下段是裙板和绦环板
  // u 的百位数是棂心的式样：0 方格、1 步步锦、2 菱花（斜方格，交点一朵小花）、3 码三箭
  float lK = floor( vYUv2.x / 100.0 + 0.001 );
  float lWin = step( 5.0, vYUv2.y );
  float lV = vYUv2.y - 10.0 * lWin;
  float lA = fract( vYUv2.x );
  float lE = min( lA, 1.0 - lA );
  float lWu = fwidth( vYUv2.x );
  float lWv = fwidth( vYUv2.y );
  float lFrame = 1.0 - smoothstep( 0.06, 0.06 + lWu, lE );
  float lSkirtTop = mix( 0.98, 0.0, lWin );
  float lLatBot = mix( 1.34, 0.08, lWin );
  // 横向的抹头
  float lRail = 1.0 - smoothstep( 0.07, 0.07 + lWv, lV );
  lRail = max( lRail, ( 1.0 - lWin ) * ( smoothstep( lSkirtTop - lWv, lSkirtTop, lV ) * ( 1.0 - smoothstep( 1.06, 1.06 + lWv, lV ) ) + smoothstep( 1.26 - lWv, 1.26, lV ) * ( 1.0 - smoothstep( lLatBot, lLatBot + lWv, lV ) ) ) );
  float lInLat = step( lLatBot, lV );
  float lU = ( lA - 0.06 ) / 0.88; // 棂心里横向 0..1
  float lBar;
  float lAvg;
  vec2 lC;
  if ( lK < 0.5 ) {
    lC = vec2( lU * 4.0, lV / 0.2 );
    lBar = max( yLine( lC.x, 0.1 ), yLine( lC.y, 0.1 ) );
    lAvg = 0.36;
  } else if ( lK < 1.5 ) {
    // 步步锦：一格横、一格竖，交错着咬在一起
    lC = vec2( lU * 3.0, lV / 0.3 );
    float lPar = mod( floor( lC.x ) + floor( lC.y ), 2.0 );
    float lH = max( yLine( lC.x, 0.08 ), yLine( lC.y + 0.5, 0.08 ) );
    float lVv = max( yLine( lC.y, 0.08 ), yLine( lC.x + 0.5, 0.08 ) );
    lBar = mix( lH, lVv, lPar );
    lAvg = 0.3;
  } else if ( lK < 2.5 || lK > 3.5 ) {
    // 菱花：斜着的方格，每个交点一朵小花。4 是细一倍的（正大光明殿）
    lC = vec2( lU * 3.0, lV / 0.26 ) * ( lK > 3.5 ? 2.0 : 1.0 );
    vec2 lD = vec2( lC.x + lC.y, lC.x - lC.y );
    vec2 lQ = abs( fract( lD ) - 0.5 );
    vec2 lDw = fwidth( lD );
    lBar = max( yLine( lD.x, 0.09 ), yLine( lD.y, 0.09 ) );
    float lNode = lK > 3.5 ? 0.33 : 0.27;
    lBar = max( lBar, smoothstep( lNode - lDw.x, lNode, min( lQ.x, lQ.y ) ) );
    lAvg = 0.45;
  } else {
    // 码三箭：密排的竖棂，隔一段一道横棂
    lC = vec2( lU * 7.0, lV / 0.55 );
    lBar = max( yLine( lC.x, 0.12 ), yLine( lC.y, 0.05 ) );
    lAvg = 0.32;
  }
  vec2 lCw = fwidth( lC );
  lBar = mix( lBar, lAvg, smoothstep( 0.35, 1.2, max( lCw.x, lCw.y ) * ( ( lK > 1.5 && lK < 2.5 ) || lK > 3.5 ? 2.0 : 1.0 ) ) ); // 远了棂条细过一个像素：换成平均
  vec3 lWood = diffuseColor.rgb;
  vec3 lPaper = vec3( 0.2, 0.185, 0.15 ) * ( 0.8 + 0.4 * yDet.b );
  // 裙板：四边起一道线
  vec2 lP = vec2( lE, min( lV - 0.07, lSkirtTop - lV ) * 0.9 );
  float lGroove = ( 1.0 - lInLat ) * ( 1.0 - lWin ) * step( lV, lSkirtTop ) * ( 1.0 - smoothstep( 0.0, 0.03, abs( min( lP.x - 0.13, lP.y - 0.1 ) ) ) );
  vec3 lCol = mix( lWood * ( 1.0 - 0.35 * lGroove ), mix( lPaper, lWood * 0.9, lBar ), lInLat );
  diffuseColor.rgb = mix( lCol, lWood, max( lFrame, lRail ) );
  yGloss = 0.0;
}
#endif
#ifdef Y_ASHLAR
{
  // 大件不是一整块石头凿出来的：按世界坐标划出一皮一皮错缝的石块，每块深浅不同，缝里是暗的
  vec3 yAn = abs( vYWorldNrm );
  vec2 yAuv = yAn.y > 0.7 ? vYWorldPos.xz / vec2( uYAshlar.y, uYAshlar.y * 0.62 ) : vec2( ( yAn.x > yAn.z ? vYWorldPos.z : vYWorldPos.x ) / uYAshlar.y, vYWorldPos.y / uYAshlar.x );
  vec2 yAw = fwidth( yAuv );
  yAuv.x += floor( yAuv.y ) * 0.5 + fract( vYFx.z * 1.37 );
  vec2 yAf = fract( yAuv );
  vec2 yAd = min( yAf, 1.0 - yAf );
  vec2 yAj = vec2( 0.007 / uYAshlar.y, 0.007 / uYAshlar.x );
  float yJoint = max( 1.0 - smoothstep( yAj.x, yAj.x + yAw.x * 1.5, yAd.x ), 1.0 - smoothstep( yAj.y, yAj.y + yAw.y * 1.5, yAd.y ) );
  yJoint /= 1.0 + max( yAw.x, yAw.y ) * 30.0; // 远了缝就看不清了
  float yAb = yHash( floor( yAuv ) + 17.0 );
  diffuseColor.rgb *= ( 0.9 + 0.2 * yAb ) * mix( vec3( 1.0 ), vec3( 1.05, 1.0, 0.9 ), fract( yAb * 7.0 ) * 0.6 ) * ( 1.0 - 0.55 * yJoint );
}
#endif
#ifdef Y_RICE
{
  // 一行行插的稻：行距八寸上下、株距六寸。每一层薄片只留下稻丛在这个高度的断面，叠起来看就是一丛丛的；远得分不出丛了，只留一层，换成平均色
  float rD = length( vViewPosition );
  vec3 rL = vYLocalPos - vYFx.z * vec3( 13.7, 7.3, 19.1 );
  vec2 rU = rL.xz;
  vec2 rC = rU / vec2( 0.2, 0.27 );
  vec2 rI = floor( rC );
  float rH1 = yHash( mod( rI, 256.0 ) + floor( vYFx.z * 37.0 ) );
  vec2 rO = ( rC - rI - 0.5 - ( vec2( rH1, fract( rH1 * 57.3 ) ) - 0.5 ) * 0.28 ) * vec2( 0.2, 0.27 );
  vec2 rFw = fwidth( rU );
  float rPx = max( rFw.x, rFw.y );
  float rFar = smoothstep( 0.05, 0.16, rPx );
  float rGrain = texture2D( uDetail, rU * 5.3 + rLv * 0.37 ).b * 0.6 + texture2D( uDetail, rU.yx * 11.7 + rLv ).b * 0.4;
  // 丛的粗细：根上一把，往上散开，尖上又稀了
  float rR = mix( 0.045, 0.15, smoothstep( 0.0, 0.75, rLv ) ) * ( 0.75 + 0.5 * fract( rH1 * 91.7 ) );
  float rIn = 1.0 - length( rO * vec2( 1.0, 0.85 ) ) / rR; // 1 丛心，0 丛边
  float rKeep = rIn + ( rGrain - 0.5 ) * 2.6 - smoothstep( 0.55, 1.0, rLv ) * 0.62;
  bool rBase = rLv > 0.55 && rLv < 0.7; // 远看只留这一层
  if ( rD < uRiceNear * ( 0.86 + 0.28 * yHash( floor( gl_FragCoord.xy ) ) ) ) discard;
  if ( abs( vYLocalNrm.y ) < 0.5 ) {
    // 四边立着的一圈：一根根稻秆，高低不齐
    float rAl = yW.x > yW.z ? rL.z : rL.x;
    float rSt = yHash( vec2( mod( floor( rAl * 52.0 ), 256.0 ), 3.0 + floor( vYFx.z * 37.0 ) ) );
    if ( rFar < 0.9 && rLv > 0.55 + 0.45 * rSt ) discard;
    if ( rFar < 0.25 && rSt < 0.1 + 0.2 * rLv ) discard;
    rGrain = rSt;
  } else if ( rFar > 0.98 ? ! rBase : ( rKeep < ( rBase ? mix( 0.0, -9.0, rFar ) : mix( 0.0, 0.35, rFar ) ) ) ) discard;
  // 颜色：底下暗，叶尖黄绿，穗子灌着浆、稻草黄；一块田里也有肥有瘦
  float rBig = texture2D( uDetail, rU * 0.043 + vYFx.z * 0.31 ).b;
  float rMid = texture2D( uDetail, rU * 0.21 + 0.4 ).b;
  float rRipe = clamp( 0.2 + 0.5 * fract( vYFx.z * 3.17 ) + ( rBig - 0.5 ) * 1.2, 0.0, 1.0 ); // 每块田黄熟的早晚不一样
  vec3 rLeaf = mix( vec3( 0.088, 0.142, 0.03 ), vec3( 0.2, 0.245, 0.062 ), rGrain * 0.6 + rMid * 0.4 );
  vec3 rEar = mix( vec3( 0.21, 0.255, 0.08 ), vec3( 0.29, 0.295, 0.1 ), rRipe );
  float rE = smoothstep( 0.6, 0.95, rLv ) * smoothstep( 0.4, 0.62, rGrain + 0.16 * rRipe );
  vec3 rNear = mix( rLeaf, rEar, rE * ( 0.35 + 0.6 * rRipe ) ) * mix( 0.34, 1.12, smoothstep( 0.0, 0.7, rLv ) );
  // 远看：行与行之间的暗沟还隐约分得出，再远化开
  float rRow = 0.5 + 0.5 * cos( rC.y * 6.28318 );
  vec3 rAvg = mix( rLeaf, rEar, 0.22 + 0.4 * rRipe ) * mix( 0.74 + 0.36 * rRow, 0.92, smoothstep( 0.35, 0.9, rFw.y / 0.27 ) );
  diffuseColor.rgb = mix( rNear, rAvg, rFar ) * ( 0.82 + 0.36 * rBig );
}
#endif
diffuseColor.rgb *= 1.0 + ( yDet.b - 0.5 ) * uYDetail.w + ( yMac - 0.5 ) * uYDetail.w * 0.8;
diffuseColor.rgb *= 1.0 - yDet.a * 0.12;
#ifdef Y_RELIEF
  diffuseColor.rgb *= mix( 1.0 - uYReliefP.y, 1.0, yRAO );
#endif
#ifdef Y_LEAFY
{
  // 绿篱：表面是一层密密的小叶。按朝向最正的那个轴把满铺小叶的贴图投上去
  vec3 yLp = vYLocalPos * uYLeaf;
  float yAx = step( max( yW.y, yW.z ), yW.x );
  float yAy = ( 1.0 - yAx ) * step( yW.z, yW.y );
  vec2 yLuv = yAx > 0.5 ? yLp.zy : ( yAy > 0.5 ? yLp.xz : yLp.xy );
  vec4 yLf = texture2D( uHedgeTex, yLuv );
  // 再用同一张图放大几倍取一个"长势"：一丛密一丛疏、一片深一片浅，盖住平铺的重复感
  float yLm = texture2D( uHedgeTex, yLuv.yx * 0.173 + 0.31 ).r;
  // 叶片有明有暗，亮的偏黄；叶隙里是篱内的暗处
  diffuseColor.rgb *= ( 0.5 + 0.85 * yLf.r ) * mix( vec3( 0.92, 0.99, 1.08 ), vec3( 1.12, 1.05, 0.78 ), yLf.r ) * ( 0.72 + 0.56 * yLm );
  // 每片叶子自己的朝向，换回这个面所在的三维方向
  vec2 yLn = ( yLf.gb * 2.0 - 1.0 ) * 1.1;
  yLeafG = yAx > 0.5 ? vec3( 0.0, yLn.y, yLn.x ) : ( yAy > 0.5 ? vec3( yLn.x, 0.0, yLn.y ) : vec3( yLn.x, yLn.y, 0.0 ) );
}
#endif
`;

const FRAG_ROUGH = /* glsl */ `
roughnessFactor = clamp( roughnessFactor + yAge * uYWeatherP.w + ( yDet.b - 0.5 ) * 0.12, 0.04, 1.0 );
#ifdef Y_LIVED
  roughnessFactor = clamp( roughnessFactor + ( yMac - 0.5 ) * 0.3 * ( 1.0 - yAge ), 0.04, 1.0 );
#endif
#ifdef Y_BRONZE
  roughnessFactor = clamp( yBrR + ( yDet.b - 0.5 ) * 0.14, 0.06, 1.0 );
#endif
#ifdef Y_TILE
  roughnessFactor = clamp( roughnessFactor - yGloss, 0.06, 1.0 );
#endif
#ifdef Y_PAINT
  roughnessFactor = mix( roughnessFactor, 0.34, yGloss );
#endif
`;

const FRAG_NORMAL = /* glsl */ `
{
  vec2 yDH = vec2( dot( yGrad, dFdx( vYLocalPos ) ), dot( yGrad, dFdy( vYLocalPos ) ) ) * uYDetail.z * ( 1.0 + yAge * 1.4 );
#ifdef Y_LIVED
  yDH *= 1.0 - 0.85 * clamp( vYEdge * 1.6, 0.0, 1.0 ); // 磨圆的棱只有窄窄一条，坑洼的纹理在上面会拉成一串黑道
#endif
  normal = yPerturb( - vViewPosition, normal, yDH, faceDirection );
}
#ifdef Y_RICE
normal = normalize( viewMatrix[ 1 ].xyz ); // 叶子朝哪边的都有，合起来按朝天算；不然背阴那一边的田沿是一道黑墙
#endif
#ifdef Y_BRONZE
{
  vec2 yFH = vec2( dot( yFurG, dFdx( vYLocalPos ) ), dot( yFurG, dFdy( vYLocalPos ) ) );
  normal = yPerturb( - vViewPosition, normal, yFH, faceDirection );
}
#endif
#ifdef Y_LEAFY
{
  // 叶面朝向各异：篱面在阳光下是碎闪的，不是一块平整的毡子
  vec2 yLH = vec2( dot( yLeafG, dFdx( vYLocalPos ) ), dot( yLeafG, dFdy( vYLocalPos ) ) ) * 0.7;
  normal = yPerturb( - vViewPosition, normal, yLH, faceDirection );
}
#endif
#ifdef Y_RELIEF
{
  vec2 yRg = ( yRel.gb * 2.0 - 1.0 ) * uYReliefP.x * vYTile.zw;
  vec2 yRH = vec2( dot( yRg, dFdx( vYUv ) ), dot( yRg, dFdy( vYUv ) ) );
  normal = yPerturb( - vViewPosition, normal, yRH, faceDirection );
}
#endif
`;

const FRAG_EMISSIVE = /* glsl */ `
totalEmissiveRadiance += uGlowColor * ( vYFx.x * 1.4 + yEdge * 5.0 );
`;

/**
 * 给标准 PBR 材质加上：无 UV 的三向细节、风化、流光与显现裁切。
 * 所有程序化构件（石、灰泥、木、瓦）都走这一套，保证质感一致。
 * relief > 0 时再叠一层浮雕（数值为浮雕最高处的凸起，单位米）：几何体需带 uv 与 aTile。
 */
export function patchSurface(mat, opts = {}) {
  const o = {
    detailScale: 1.0, // 每米平铺次数
    macroScale: 0.13,
    bump: 0.35,
    mottle: 0.16,
    weather: 1.0,
    topDirt: 1.0,
    streak: 1.0,
    roughAge: 0.22,
    ageTint: [0.72, 0.7, 0.64],
    relief: 0,
    reliefShade: 0.42,
    leafy: 0, // > 0：表面贴一层小叶（绿篱、整形树），数值为每米平铺次数
    lived: null, // 落成之后的样子：{ tone 整体深浅, tint 本色, cloud 云纹, grime 使用痕迹, block 块间色差, floors 两层地面标高 }
    rice: false, // 稻田里叠着的薄片（world/rice.js）
    wall: null, // 抹灰刷浆的墙：{ old 旧浆的颜色（对本色的倍数）, base 底灰的颜色（线性） }
    rock: false, // 山石：竖向的雨水沟、裂纹、锈斑、顶面的苔
    ashlar: null, // [一皮石高, 一块石长]：给整件的大构件划出错缝的石块
    bronze: null, // { verdigris 铜绿的多少, patina 包浆的深浅, red 红铜, fur 錾刻的毛发细纹 }：几何体需带 aBake（Blender 雕像才有）
    tileEdge: null, // [r, g, b, 宽]：瓦面的剪边（边色 / 本色，线性空间），只配 uvMode 'tile'
    uvMode: null, // 'tile' 屋瓦 | 'soffit' 檐底的椽子 | 'paint' 额枋彩画：几何体需带 uv（见 geo/roof.js）
    ...opts,
  };
  const uniforms = {
    uYDetail: { value: new THREE.Vector4(o.detailScale, o.macroScale, o.bump, o.mottle) },
    uYWeatherP: { value: new THREE.Vector4(o.weather, o.topDirt, o.streak, o.roughAge) },
    uYAgeTint: { value: new THREE.Vector3(...o.ageTint) },
  };
  if (o.relief > 0) {
    mat.defines = { ...(mat.defines || {}), Y_RELIEF: 1 };
    // 贴图里存的是"每像素高度差 × K"；乘上图集边长、除以 K、再乘真实凸起高度，得到"米 / 单位图集 uv"
    uniforms.uYReliefP = { value: new THREE.Vector2((o.relief * RELIEF_SIZE) / RELIEF_GRAD_K, o.reliefShade) };
  }
  if (o.leafy > 0) {
    mat.defines = { ...(mat.defines || {}), Y_LEAFY: 1 };
    uniforms.uYLeaf = { value: o.leafy };
  }
  if (o.lived) {
    const l = { tone: 1, tint: [1, 1, 1], cloud: 0.1, grime: 1, block: 0.08, floors: [0, 0], ...o.lived };
    mat.defines = { ...(mat.defines || {}), Y_LIVED: 1 };
    uniforms.uYLived = { value: new THREE.Vector4(l.tone, l.cloud, l.grime, l.block) };
    uniforms.uYLivedTint = { value: new THREE.Vector3(...l.tint) };
    uniforms.uYFloor = { value: new THREE.Vector2(...l.floors) };
  }
  if (o.uvMode) {
    mat.defines = { ...(mat.defines || {}), Y_UV: 1, [{ tile: 'Y_TILE', soffit: 'Y_SOFFIT', paint: 'Y_PAINT', lattice: 'Y_LATTICE' }[o.uvMode]]: 1 };
  }
  if (o.bronze) {
    const br = { verdigris: 0.7, patina: 0.6, ...o.bronze };
    mat.defines = { ...(mat.defines || {}), Y_BRONZE: 1 };
    uniforms.uYBronze = { value: new THREE.Vector4(br.verdigris, br.patina, br.red || 0, br.fur || 0) };
  }
  if (o.tileEdge) {
    mat.defines = { ...(mat.defines || {}), Y_TILE_EDGE: 1 };
    uniforms.uYTileEdge = { value: new THREE.Vector4(...o.tileEdge) };
  }
  if (o.rice) {
    mat.defines = { ...(mat.defines || {}), Y_RICE: 1 };
    uniforms.uRiceNear = shared.uRiceNear;
  }
  if (o.wall) {
    mat.defines = { ...(mat.defines || {}), Y_WALL: 1 };
    uniforms.uYWallA = { value: new THREE.Vector3(...o.wall.old) };
    uniforms.uYWallB = { value: new THREE.Vector3(...o.wall.base) };
  }
  if (o.rock) mat.defines = { ...(mat.defines || {}), Y_ROCK: 1 };
  if (o.scales) mat.defines = { ...(mat.defines || {}), Y_SCALES: 1 };
  if (o.ashlar) {
    mat.defines = { ...(mat.defines || {}), Y_ASHLAR: 1 };
    uniforms.uYAshlar = { value: new THREE.Vector2(...o.ashlar) };
  }
  mat.userData.yUniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDetail = shared.uDetail;
    shader.uniforms.uWeather = shared.uWeather;
    shader.uniforms.uTime = shared.uTime;
    shader.uniforms.uGlowColor = shared.uGlowColor;
    if (o.relief > 0) shader.uniforms.uRelief = shared.uRelief;
    if (o.leafy > 0) shader.uniforms.uHedgeTex = shared.uHedgeTex;
    if (o.uvMode === 'paint') shader.uniforms.uPaintTex = o.paintTex || shared.uPaintTex;
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${VERT_SHAPE}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_MAIN}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${FRAG_COLOR}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${FRAG_ROUGH}`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n#ifdef Y_BRONZE\n  metalnessFactor *= yBrM;\n#endif\n#ifdef Y_PAINT\n  metalnessFactor = mix( metalnessFactor, 1.0, yGloss );\n#endif')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAG_NORMAL}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${FRAG_EMISSIVE}`);
  };
  mat.customProgramCacheKey = () => 'ymy-surface-5' + (o.wall ? '-wall' : '') + (o.rice ? '-rice' : '') + (o.relief > 0 ? '-relief' : '') + (o.leafy > 0 ? '-leafy' : '') + (o.lived ? '-lived' : '') + (o.ashlar ? '-ashlar' : '') + (o.rock ? '-rock' : '') + (o.scales ? '-scales' : '') + (o.bronze ? '-bronze' : '') + (o.uvMode ? '-' + o.uvMode : '') + (o.tileEdge ? '-edge' : '');
  return mat;
}

// 阴影也要跟着"显现"裁切，否则还没出现的墙会先投下影子
let revealDepth = null;
export function getRevealDepthMaterial() {
  if (revealDepth) return revealDepth;
  revealDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  revealDepth.onBeforeCompile = (shader) => {
    shader.uniforms.uWeather = shared.uWeather;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 aFx;\nattribute float aH;\nvarying float vYHide;\nvarying float vYH;\nuniform float uWeather;\n${WORN}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vYHide = aFx.y;
vYH = aH;
#ifdef USE_INSTANCING
if ( aFx.w > 39.9 ) {
  vec3 yS = vec3( length( instanceMatrix[0].xyz ), length( instanceMatrix[1].xyz ), length( instanceMatrix[2].xyz ) );
  vec3 yN;
  float yE;
  transformed = yWorn( position, yS, aFx.z, step( 79.9, aFx.w ), yN, yE ) / yS;
}
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vYHide;\nvarying float vYH;')
      .replace('void main() {', 'void main() {\n  if ( vYHide > 0.001 && vYH > ( 1.0 - vYHide ) * 1.12 - 0.06 ) discard;');
  };
  revealDepth.customProgramCacheKey = () => 'ymy-reveal-depth-2';
  return revealDepth;
}
