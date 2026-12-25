import * as THREE from 'three';
import { shared } from '../core/shared.js';
import { flatShape } from '../geo/kit.js';
import { L } from './layout.js';
import { RNG } from '../lib/rng.js';

const G = 9.8;
const RIBBON_SEG = 18;

// 海晏堂的十二生肖按时辰轮流喷水：每个喷口带一个"时辰"编号（子 0、丑 1 …… 亥 11；-1 = 一直喷）。
// uHour 是当前的时辰（0..12 的小数）；午时（6）十二个一齐喷。每个时辰的头尾各有一小段渐起渐收
const GATE_GLSL = /* glsl */ `
uniform float uHour;
float yGate( float g ) {
  if ( g < -0.5 ) return 1.0;
  float cur = floor( uHour );
  float on = max( 1.0 - step( 0.5, abs( cur - 6.0 ) ), 1.0 - step( 0.5, abs( cur - g ) ) );
  float f = fract( uHour );
  return on * smoothstep( 0.0, 0.1, f ) * ( 1.0 - smoothstep( 0.88, 1.0, f ) );
}
`;
/** 一个时辰演多少秒（真的一个时辰是两小时；这里把一昼夜压成一分钟上下） */
export const HOUR_SECONDS = 5;

/**
 * 水：池面与喷泉。
 *   水面 —— 物理材质 + 三层流动的涟漪法线，反射天空，并按菲涅耳混入建筑的倒影；浅水透出池底。
 *           复原后期水位从池底涨起。
 *   水柱 —— 一道水柱由三部分组成：
 *           "水带"是连成一体的主干，一条始终侧对镜头的带子贴着抛物线，表面有顺水流滚动的条纹；
 *           "水珠"是水柱散开的部分（升到顶散开的水花、斜射到后半程碎成的水滴）；
 *           "水雾"是几颗又大又淡的珠子，给水柱罩一层柔光。
 *           三者的位置都由"喷口、初速、相位"在着色器里直接算出抛物线，不逐帧更新缓冲，几乎不占 CPU。
 *   落水 —— 水柱落到水面的地方溅起一小圈水花，水面上一圈圈荡开的涟漪和一团白沫。
 *   水帘 —— 石台立面上挂下来的薄水幕。
 */
export class Fountain {
  constructor(scene, textures, camera, reflection = null) {
    this.scene = scene;
    this.camera = camera;
    this.rng = new RNG(4242);
    this.flow = 0;
    this.fill = 0;
    this.waterY = 0;
    this.surfaces = [];
    this.buf = { origin: [], vel: [], param: [], gate: [] };
    this.rib = { origin: [], vel: [], param: [], life: [], gate: [] };
    this.ring = { center: [], param: [], gate: [] };
    this.veil = { pos: [], uv: [] };

    // ---------- 水面材质 ----------
    this.waterUniforms = {
      uWaterTex: { value: textures.water },
      uTime: shared.uTime,
      uRipple: { value: 0.5 },
      uRefl: reflection ? reflection.uniforms.uRefl : { value: null },
      uReflMatrix: reflection ? reflection.uniforms.uReflMatrix : { value: new THREE.Matrix4() },
      uReflOn: reflection ? reflection.uniforms.uReflOn : { value: 0 },
    };
    // 水面材质可以再要一份（湖面用：颜色、透明度另给，着色器是同一个）
    // shore：这片水所在的地面的参数（遮罩里有岸线）—— 近岸的水浅、看得见底，颜色发黄
    this.makeWater = (color = 0x173f47, opacity = 0.84, lake = false, shore = null) => {
    const mat = new THREE.MeshPhysicalMaterial({ color, roughness: lake ? 0.15 : 0.06, metalness: 0, ior: 1.33, transparent: true, opacity, envMapIntensity: 1.25 });
    mat.defines.YMY_CLOUD_PIXEL = ''; // 三角形很大：云影逐像素算（见 atmosphere.js）
    mat.defines.YMY_CLOUD_SOFT = '';
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.waterUniforms, shore && { uWMask: shore.uGMask, uWRect: shore.uGRect });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWW = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uWaterTex;
          uniform float uTime;
          uniform float uRipple;
          uniform sampler2D uRefl;
          uniform mat4 uReflMatrix;
          uniform float uReflOn;
          varying vec3 vWW;
          ${shore ? 'uniform sampler2D uWMask;\nuniform vec4 uWRect;' : ''}
          vec3 wGrad;
          vec2 wWide; // 湖面：x 水色的浓淡，y 起不起风（都是几十到上百米一片，0..1）
          vec2 wSlope;
          vec3 wFlat;
          vec3 wPerturb( vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir ) {
            vec3 sx = dFdx( surfPos );
            vec3 sy = dFdy( surfPos );
            vec3 r1 = cross( sy, surfNorm );
            vec3 r2 = cross( surfNorm, sx );
            float det = dot( sx, r1 ) * faceDir;
            vec3 grad = sign( det ) * ( dHdxy.x * r1 + dHdxy.y * r2 );
            return normalize( abs( det ) * surfNorm - grad );
          }`,
        )
        .replace(
          '#include <map_fragment>',
          shore ? `#include <map_fragment>
          {
            // 一大片水不会是一个颜色：这里浑一点、藻多一点，发黄绿；那里清一点、深一点，发青。
            // 风也是一阵一阵的：吹到的地方起细纹，没吹到的平得像镜子
            vec2 wq = vWW.xz;
            float wc = texture2D( uWaterTex, wq * 0.0027 + 0.13 ).b * 0.62 + texture2D( uWaterTex, mat2( 0.8, 0.6, -0.6, 0.8 ) * wq * 0.0083 ).b * 0.38;
            float wd = texture2D( uWaterTex, mat2( 0.6, -0.8, 0.8, 0.6 ) * wq * vec2( 0.0052, 0.0034 ) + uTime * vec2( 0.0007, 0.0004 ) ).b;
            wWide = vec2( smoothstep( 0.22, 0.78, wc ), smoothstep( 0.38, 0.62, wd ) );
            diffuseColor.rgb *= mix( vec3( 0.7, 0.74, 0.78 ), vec3( 1.5, 1.36, 1.08 ), wWide.x );
            // 水有多深：和地形同一条式子（jz/ground.js 的 groundY，湖床两米上下、水面低于地面 0.55 米）
            float wS = smoothstep( 0.12, 0.62, texture2D( uWMask, ( vWW.xz - uWRect.xy ) * uWRect.zw ).a );
            float wDeep = 1.0 - exp( - 2.3 * max( 0.0, 2.0 * ( 1.0 - wS ) - 0.55 ) );
            diffuseColor.rgb = mix( vec3( 0.115, 0.112, 0.062 ), diffuseColor.rgb, wDeep );
            diffuseColor.a *= mix( 0.2, 1.0, wDeep );
          }` : '#include <map_fragment>',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          {
            vec2 wp = vWW.xz;
            ${lake ? `// 湖面：几百米见方的一片水，波纹要大得多、缓得多；远处的细纹收掉（不然缩成一片看得出贴图在重复的麻点）
            float wD = length( vViewPosition );
            float wNear = 1.0 / ( 1.0 + wD * 0.02 );
            vec2 w1 = texture2D( uWaterTex, wp * 0.031 + uTime * vec2( 0.006, 0.004 ) ).rg * 2.0 - 1.0;
            vec2 w2 = texture2D( uWaterTex, wp.yx * 0.083 - uTime * vec2( 0.007, 0.011 ) ).rg * 2.0 - 1.0;
            vec2 w3 = ( texture2D( uWaterTex, wp * 0.37 + uTime * vec2( 0.03, -0.022 ) ).rg * 2.0 - 1.0 ) * wNear;
            ${shore ? 'roughnessFactor = mix( 0.1, 0.24, wWide.y );' : 'wWide = vec2( 0.5 );'}
            float wAmp = 0.055 * ( 0.45 + 0.55 * wNear ) * mix( 0.55, 1.35, wWide.y );
            wGrad = vec3( w1.x + w2.x * 0.7 + w3.x * 0.4, 0.0, w1.y + w2.y * 0.7 + w3.y * 0.4 ) * wAmp;
            wSlope = ( w1 + w2 * 0.25 ) * wAmp;` : `vec2 w1 = texture2D( uWaterTex, wp * 0.19 + uTime * vec2( 0.021, 0.013 ) ).rg * 2.0 - 1.0;
            vec2 w2 = texture2D( uWaterTex, wp * 0.47 - uTime * vec2( 0.017, 0.031 ) ).rg * 2.0 - 1.0;
            vec2 w3 = texture2D( uWaterTex, wp * 1.31 + uTime * vec2( 0.052, -0.041 ) ).rg * 2.0 - 1.0;
            wGrad = vec3( w1.x + w2.x * 0.7 + w3.x * 0.45, 0.0, w1.y + w2.y * 0.7 + w3.y * 0.45 ) * uRipple;
            wSlope = ( w1 + w2 * 0.25 ) * uRipple; // 推动倒影主要靠最大的一层波纹，细碎的留给高光`}
            wFlat = normal;
            vec2 wDH = vec2( dot( wGrad, dFdx( vWW ) ), dot( wGrad, dFdy( vWW ) ) );
            normal = wPerturb( - vViewPosition, normal, wDH, faceDirection );
          }`,
        )
        .replace(
          '#include <opaque_fragment>',
          `// 建筑与树木的倒影：贴图里没有东西的地方（透明度 0）保持原样，那里映的是环境贴图里的天空
          if ( uReflOn > 0.5 ) {
            vec4 wRc = uReflMatrix * vec4( vWW, 1.0 );
            vec2 wRuv = wRc.xy / wRc.w + wSlope * vec2( 0.006, 0.02 ); // 涟漪让倒影轻轻晃动，竖向拉得更长
            vec4 wRefl = texture2D( uRefl, clamp( wRuv, 0.002, 0.998 ) );
            ${lake ? `// 湖面：倒影贴图分辨率只有画面的一半上下，远处树叶的镂空在里面是一个个方块，单点取样在水面上碎成一片方格。
            // 取五点平均（横向窄、竖向宽，越远越宽）：水里的倒影本来就是被波纹竖向拉糊的
            {
              float wFar = 1.0 - 1.0 / ( 1.0 + length( vViewPosition ) * 0.01 );
              vec2 wB = vec2( 0.0012, 0.0035 ) * ( 0.35 + 0.65 * wFar );
              vec4 wS = texture2D( uRefl, clamp( wRuv + vec2( wB.x, 0.0 ), 0.002, 0.998 ) ) + texture2D( uRefl, clamp( wRuv - vec2( wB.x, 0.0 ), 0.002, 0.998 ) )
                + texture2D( uRefl, clamp( wRuv + vec2( 0.0, wB.y ), 0.002, 0.998 ) ) + texture2D( uRefl, clamp( wRuv - vec2( 0.0, wB.y ), 0.002, 0.998 ) );
              wRefl = wRefl * 0.32 + wS * 0.17;
            }` : ''}
            // 菲涅耳按近乎平整的水面算：用带涟漪的法线会让反射率逐像素乱跳，倒影碎成一片白点
            float wCos = saturate( dot( normalize( mix( wFlat, normal, 0.2 ) ), normalize( vViewPosition ) ) );
            float wF = 0.02 + 0.98 * pow( 1.0 - wCos, 5.0 );
            // 有东西挡着的地方映不到天：先把天光的反射扣掉，不然树影是叠在天光上的，比天还亮，湖里浮着一个个浅色的圆斑
            outgoingLight = max( outgoingLight - reflectedLight.indirectSpecular * wRefl.a, vec3( 0.0 ) ) * ( 1.0 - wRefl.a * wF ) + wRefl.rgb * wF;
            diffuseColor.a = mix( diffuseColor.a, 1.0, wRefl.a * wF );
          }
          ${shore ? `// 浅水看得见底，但贴着水面看过去照样映着天：反光不跟着变透明
          diffuseColor.a = mix( diffuseColor.a, 1.0, 0.02 + 0.98 * pow( 1.0 - saturate( dot( wFlat, normalize( vViewPosition ) ) ), 5.0 ) );` : ''}
          #include <opaque_fragment>`,
        );
    };
    mat.customProgramCacheKey = () => (lake ? 'ymy-water-lake-6' : 'ymy-water-5') + (shore ? '-shore' : '');
    return mat;
    };
    this.waterMat = this.makeWater();
    this.pondMat = this.makeWater(0x35463a, 0.9, true); // 方河：蓄着的是河湖水，和各处的湖一个颜色

    // ---------- 水珠、水带、涟漪共用的参数 ----------
    this.dropUniforms = {
      uTime: shared.uTime,
      uFlow: { value: 0 },
      uTint: { value: new THREE.Color(1, 1, 1) },
      uWaterTex: this.waterUniforms.uWaterTex,
      uHour: { value: 0 }, // 当前的时辰（0..12）
      uPx: { value: 0.001 }, // 一米远处一个像素有多宽（米）：用来保证远处的水带不细于一个像素
      uSunDirV: { value: new THREE.Vector3(0, 1, 0) }, // 太阳方向（视空间）：水柱的明暗、高光、逆光发亮都靠它
      uSunCol: shared.uSunColor,
      uAmb: shared.uAmbient,
    };
    this._sunV = new THREE.Vector3();

    // ---------- 水珠 ----------
    this.dropMat = new THREE.ShaderMaterial({
      uniforms: this.dropUniforms,
      transparent: true,
      premultipliedAlpha: true, // 颜色已乘过透明度：闪光可以叠加在水珠之上，比水珠本身更亮
      depthWrite: false,
      side: THREE.DoubleSide, // 面片在视空间里随速度方向翻转，正反面都要画
      vertexShader: /* glsl */ `
        attribute vec3 aOrigin;
        attribute vec3 aVel;
        attribute vec4 aParam; // x: 相位  y: 飞行时间  z: 水珠大小（负值为水雾）  w: 落点高度
        attribute float aGate;
        ${GATE_GLSL}
        uniform float uTime;
        uniform float uFlow;
        uniform vec3 uSunDirV;
        varying float vAlpha;
        varying vec2 vQ;
        varying vec3 vK; // x: 随机数  y: 逆光程度  z: 是否水雾
        void main() {
          float life = aParam.y;
          float k = fract( uTime / life + aParam.x );
          float t = k * life;
          // 开闸时水柱由低到高升起
          vec3 v0 = aVel * mix( 0.3, 1.0, uFlow );
          vec3 p = aOrigin + v0 * t + vec3( 0.0, -4.9 * t * t, 0.0 );
          vec3 vel = v0 + vec3( 0.0, -9.8 * t, 0.0 );
          float alive = step( aParam.w, p.y ) * smoothstep( 0.0, 0.08, uFlow );
          float isMist = step( aParam.z, 0.0 );
          vec4 mv = modelViewMatrix * vec4( p, 1.0 );
          // 在视空间里沿速度方向拉长：速度越快，水丝越长
          vec3 vv = ( modelViewMatrix * vec4( vel, 0.0 ) ).xyz;
          float sp = length( vv.xy );
          vec2 dir = sp > 1e-3 ? vv.xy / sp : vec2( 0.0, 1.0 );
          float w = abs( aParam.z ) * mix( 0.085 + 0.14 * k, 0.7 + 1.1 * k, isMist ) * 0.5;
          float len = w + sp * 0.035 * ( 1.0 - isMist );
          // 迎着太阳看，水珠和水雾被照得发亮
          float back = pow( max( dot( normalize( - mv.xyz ), - uSunDirV ), 0.0 ), 3.0 );
          mv.xy += dir * position.y * len + vec2( - dir.y, dir.x ) * position.x * w;
          gl_Position = projectionMatrix * mv;
          vQ = position.xy;
          vK = vec3( fract( aParam.x * 7.13 + aVel.x * 3.7 ), back, isMist );
          // 水柱的前半程由水带表现，水珠主要出现在散开之后
          float body = mix( 0.3, 0.8, smoothstep( 0.18, 0.5, k ) );
          vAlpha = alive * smoothstep( 0.0, 0.04, k ) * ( 1.0 - smoothstep( 0.78, 1.0, k ) ) * mix( body, 0.05 * ( 1.0 + 1.6 * back ), isMist );
          vAlpha *= yGate( aGate );
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunCol;
        uniform vec3 uAmb;
        uniform float uTime;
        varying float vAlpha;
        varying vec2 vQ;
        varying vec3 vK;
        void main() {
          float d = dot( vQ, vQ );
          float core = exp( - d * mix( 4.5, 3.0, vK.z ) ) * ( 1.0 - smoothstep( 0.8, 1.0, d ) );
          float a = core * vAlpha;
          if ( a < 0.004 ) discard;
          vec3 white = uAmb * 0.55 + uSunCol * 0.105 * ( 0.75 + 0.8 * vK.y ) + 0.07;
          // 水珠翻滚着偶尔把太阳反射进眼睛：一闪一闪
          float tw = pow( max( 0.0, sin( uTime * ( 5.0 + 16.0 * vK.x ) + vK.x * 97.0 ) ), 22.0 ) * ( 1.0 - vK.z );
          gl_FragColor = vec4( white * a + uSunCol * ( tw * 0.3 * a * exp( - d * 9.0 ) ), a );
        }`,
    });

    // ---------- 水带 ----------
    // 水柱是一根圆柱，不是一条白带子：带子的横向按圆柱的弧面算出法线，
    // 于是向阳的一侧亮、背阳的一侧暗，侧面有一道随水流抖动的高光；刚出喷口的一小段是透明的，往上掺进空气才发白。
    this.ribbonMat = new THREE.ShaderMaterial({
      uniforms: this.dropUniforms,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec3 aOrigin;
        attribute vec3 aVel;
        attribute vec4 aParam; // x: 随机数  y: 画到飞行时间的几成  z: 喷口处的半宽  w: 落点高度
        attribute float aLife; // 飞行时间上限（射向目标的水柱到目标为止）
        attribute float aBreak; // 沿程多远处被别的水柱撞上（2 = 没有）
        attribute float aGate;
        ${GATE_GLSL}
        varying float vGate;
        uniform float uTime;
        uniform float uFlow;
        uniform float uPx;
        varying float vBrk;
        varying vec3 vUv; // x: 横向 -1..1  y: 沿程 0..1  z: 随机数
        varying float vDist; // 沿程走过的大致距离（米）
        varying float vThin; // 远处被加宽的倍数：加宽多少，透明度就降多少
        varying float vAimed; // 1 = 射向某个目标的水柱
        varying float vGlass; // 离得够近（水柱在屏幕上够宽）才看得出喷口处那段透明的水
        varying vec3 vS; // 视空间里带子的横向
        varying vec3 vF; // 视空间里带子朝向镜头的方向
        varying vec3 vVp;
        void main() {
          vec3 v0 = aVel * mix( 0.3, 1.0, uFlow );
          float drop = max( 0.0, aOrigin.y - aParam.w );
          float life = min( aLife, ( v0.y + sqrt( v0.y * v0.y + 19.6 * drop ) ) / 9.8 );
          float s = position.y;
          float t = s * life * aParam.y;
          vec3 p = aOrigin + v0 * t + vec3( 0.0, -4.9 * t * t, 0.0 );
          vec3 vel = v0 + vec3( 0.0, -9.8 * t, 0.0 );
          vec4 mv = modelViewMatrix * vec4( p, 1.0 );
          vec3 tv = ( modelViewMatrix * vec4( vel, 0.0 ) ).xyz;
          // 带子的横向：既垂直于水流方向，又垂直于视线 —— 所以它始终把宽面对着镜头
          vec3 side = cross( tv, mv.xyz );
          float sl = length( side );
          side = sl > 1e-5 ? side / sl : vec3( 1.0, 0.0, 0.0 );
          float tl = length( tv );
          vec3 fwd = cross( side, tl > 1e-5 ? tv / tl : vec3( 0.0, 1.0, 0.0 ) );
          if ( dot( fwd, mv.xyz ) > 0.0 ) fwd = - fwd;
          // 射向目标（铜犬射鹿）的水柱一路不怎么散，到目标前就淡出：否则几道水柱的末端在鹿身上叠成一片白
          vAimed = step( aLife, 100.0 );
          float w = aParam.z * ( 0.7 + mix( 1.8, 0.8, vAimed ) * s );
          // 笔直向上的水柱越往上越慢，水就越堆越粗，到顶散成一朵
          w *= 1.0 + step( aParam.y, 0.999 ) * 1.2 * smoothstep( 0.5, 1.0, s );
          // 被别的水柱撞上之后：散开、变粗、变淡
          vBrk = smoothstep( aBreak, aBreak + 0.1, s );
          w *= 1.0 + 0.9 * vBrk;
          // 水柱不是匀匀的一根：粗细一鼓一鼓地往上传，整根还微微左右摆
          float ph = s * 20.0 - uTime * 9.0 + aParam.x * 40.0;
          float live = smoothstep( 0.06, 0.4, s );
          w *= 1.0 + 0.17 * sin( ph ) * live;
          float sway = sin( ph * 0.43 + aParam.x * 9.0 ) * 0.55 * w * smoothstep( 0.15, 0.8, s );
          float wMin = - mv.z * uPx * 0.7;
          vThin = min( 1.0, w / max( wMin, 1e-5 ) );
          vGlass = smoothstep( 2.5, 8.0, w / max( - mv.z * uPx, 1e-5 ) );
          mv.xyz += side * ( position.x * max( w, wMin ) + sway );
          gl_Position = projectionMatrix * mv;
          vUv = vec3( position.x, s, aParam.x );
          vGate = yGate( aGate );
          vDist = t * length( v0 );
          vS = side;
          vF = fwd;
          vVp = mv.xyz;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uWaterTex;
        uniform vec3 uSunDirV;
        uniform vec3 uSunCol;
        uniform vec3 uAmb;
        uniform float uTime;
        uniform float uFlow;
        varying vec3 vUv;
        varying float vDist;
        varying float vThin;
        varying float vAimed;
        varying float vGlass;
        varying float vBrk;
        varying float vGate;
        varying vec3 vS;
        varying vec3 vF;
        varying vec3 vVp;
        void main() {
          float x = vUv.x;
          float s = vUv.y;
          float inside = max( 0.0, 1.0 - abs( x ) );
          float z = sqrt( max( 0.0, 1.0 - x * x ) ); // 圆柱弧面朝向镜头的分量（夹住：负数开方得到非法值，经辉光扩散成全屏漆黑）
          vec3 n = normalize( vS * x + vF * z );
          vec3 V = normalize( - vVp );
          // 顺着水流滚动的条纹：粗细两层，速度不同
          float n1 = texture2D( uWaterTex, vec2( x * 0.16 + vUv.z * 7.31, vDist * 0.55 - uTime * 2.6 + vUv.z * 3.0 ) ).b;
          float n2 = texture2D( uWaterTex, vec2( x * 0.37 + vUv.z * 3.17, vDist * 1.7 - uTime * 6.1 ) ).b;
          float streak = smoothstep( 0.22, 0.8, n1 * 0.62 + n2 * 0.38 );
          // 越往后水柱越散：边缘被撕成毛边，后段中间也出现空隙
          float er = ( 1.0 - streak ) * min( 1.0, 0.12 + 0.88 * s + vBrk * 0.8 ) * 0.8;
          float body = smoothstep( er, er + 0.22, inside );
          // 掺气：刚出喷口是透明的水，往上很快发白。离远了看不出透明的那一段，整根都按白的算
          float aer = mix( 1.0, smoothstep( 0.02, 0.24, s ), vGlass );
          float aA = body * mix( 0.45, 1.0, z ) * mix( 0.94, 0.44, s ) * aer * mix( 1.0, 0.62, vBrk );
          // 白水的明暗：向阳亮、背阳暗；迎着太阳看整根被照透
          float wrap = clamp( dot( n, uSunDirV ) * 0.6 + 0.4, 0.0, 1.0 );
          float back = pow( max( dot( V, - uSunDirV ), 0.0 ), 3.0 );
          vec3 white = ( uAmb * 0.55 + uSunCol * 0.105 * ( 0.28 + 1.0 * wrap + 0.6 * back ) + 0.07 ) * ( 0.86 + 0.22 * streak );
          // 透明的那一段：中间几乎看穿，两侧映着天光
          float fres = ( 1.0 - z ) * ( 1.0 - z );
          float cA = ( 1.0 - aer ) * body * ( 0.1 + 0.62 * fres );
          vec3 sky = uAmb * 1.7 + 0.05;
          // 太阳在圆柱侧面留下一道高光，被水流搅得一闪一闪
          float sp = pow( max( dot( n, normalize( uSunDirV + V ) ), 0.0 ), 80.0 ) * ( 0.35 + 0.65 * streak ) * body * mix( 1.0, 0.45, aer * s );
          vec3 rgb = white * aA + sky * cA + uSunCol * ( sp * 0.2 );
          float a = clamp( aA + cA, 0.0, 1.0 );
          float fade = smoothstep( 0.0, 0.03, s ) * ( 1.0 - smoothstep( mix( 0.86, 0.62, vAimed ), 1.0, s ) ) * smoothstep( 0.0, 0.08, uFlow ) * vThin;
          fade *= vGate;
          rgb *= fade;
          a *= fade;
          if ( a < 0.004 && rgb.r + rgb.g + rgb.b < 0.02 ) discard;
          gl_FragColor = vec4( rgb, a );
        }`,
    });

    // ---------- 落水处的涟漪与白沫 ----------
    this.ringMat = new THREE.ShaderMaterial({
      uniforms: this.dropUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 aCenter;
        attribute vec3 aRing; // x: 半径  y: 相位  z: 每秒荡开几圈
        attribute float aGate;
        ${GATE_GLSL}
        varying float vGate;
        varying vec2 vQ;
        varying vec3 vR;
        void main() {
          vQ = position.xy;
          vR = aRing;
          vGate = yGate( aGate );
          vec3 p = aCenter + vec3( position.x, 0.0, position.y ) * aRing.x;
          gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uWaterTex;
        uniform vec3 uTint;
        uniform float uTime;
        uniform float uFlow;
        varying vec2 vQ;
        varying vec3 vR;
        varying float vGate;
        void main() {
          float r = length( vQ );
          if ( r > 1.0 ) discard;
          // 两圈错开半拍的涟漪：越荡越大、越宽、越淡
          float a = 0.0;
          for ( int i = 0; i < 2; i ++ ) {
            float k = fract( uTime * vR.z + vR.y + float( i ) * 0.5 );
            float d = ( r - 0.14 - k * 0.8 ) / ( 0.03 + 0.05 * k );
            a += exp( - d * d ) * ( 1.0 - k ) * ( 1.0 - k );
          }
          // 落点正中一团翻滚的白沫
          float n = texture2D( uWaterTex, vQ * 0.8 + vR.y * 7.0 + uTime * vec2( 0.07, -0.05 ) ).b;
          float froth = smoothstep( 0.4, 0.0, r ) * ( 0.35 + 0.65 * smoothstep( 0.3, 0.7, n ) );
          float alpha = ( a * 0.3 + froth * 0.5 ) * smoothstep( 0.3, 0.9, uFlow ) * vGate;
          if ( alpha < 0.004 ) discard;
          gl_FragColor = vec4( uTint, alpha );
        }`,
    });
  }

  /**
   * 水帘的一片：四个角点 a(上左) b(上右) c(下右) d(下左)。u 按实际宽度（米）取，条纹疏密才均匀。
   * 大水法的"七层水帘"和喷水塔逐层跌落的水幕都由它拼成。
   */
  veilQuad(a, b, c, d) {
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const u0 = this.veil.pos.length * 0.013;
    const P = this.veil.pos;
    const U = this.veil.uv;
    P.push(...a, ...d, ...c, ...a, ...c, ...b);
    U.push(u0, 0, u0, 1, u0 + w, 1, u0, 0, u0 + w, 1, u0 + w, 0);
  }

  /** 登记一片水面（轮廓为 [x, z]），level 为蓄满后的水位；lake：大片的河湖水（方河），不是喷泉池里的清水 */
  addSurface({ outline, level, floor = 0.05, lake = false }) {
    const mesh = new THREE.Mesh(flatShape(outline, 0), lake ? this.pondMat : this.waterMat);
    mesh.renderOrder = 2;
    mesh.receiveShadow = true;
    mesh.visible = false;
    this.scene.add(mesh);
    this.surfaces.push({ mesh, level, floor });
  }

  /**
   * 一道水柱：从 (x, y, z) 以初速 (vx, vy, vz) 喷出，落到高度 land 为止。
   *   n       水珠数，沿整条抛物线均匀排布；spread 为水珠的横向散开速度
   *   mist    水雾的大小倍数（0 = 不要）
   *   ribbon  水带在喷口处的半宽（米，0 = 不要）
   *   ring    落点处涟漪的半径（米，0 = 落在石头上，不要）
   *   splash  落点溅起的水花颗数
   *   life    飞行时间上限：射向某个目标的水柱，到目标为止
   */
  jet(x, y, z, vx, vy, vz, { n = 30, size = 0.16, spread = 0.12, land = 0.3, mist = 0, ribbon = 0, ring = 0, splash = 0, gate = -1, life: maxLife = Infinity } = {}) {
    const disc = vy * vy + 2 * G * Math.max(0, y - land);
    const life = Math.min(maxLife, (vy + Math.sqrt(disc)) / G);
    const r = this.rng;
    for (let i = 0; i < n; i++) {
      this.buf.origin.push(x, y, z);
      this.buf.vel.push(vx + r.gauss() * spread, vy * (1 + r.gauss() * 0.025), vz + r.gauss() * spread);
      this.buf.param.push((i + r.next()) / n, life, size * r.range(0.75, 1.25), land);
    }
    // 水雾：少量又大又淡的水珠，跟着水柱走，给水柱一层柔光（大小取负值表示"雾"）
    if (mist > 0) {
      const m = Math.max(3, Math.round(n * 0.2));
      for (let i = 0; i < m; i++) {
        this.buf.origin.push(x, y, z);
        this.buf.vel.push(vx + r.gauss() * spread * 1.6, vy * r.range(0.8, 1), vz + r.gauss() * spread * 1.6);
        this.buf.param.push((i + r.next()) / m, life, -size * mist * r.range(0.7, 1.1), land);
      }
    }
    if (ribbon > 0) {
      // 笔直向上的水柱，落下来的水是散在四周的水花，不是另一根柱子：水带只画上升的一段。
      // 斜射或向下淌的水是一整条弧线：画到底。
      const whole = Math.hypot(vx, vz) >= 0.5 || vy < 1;
      const part = whole ? 1 : Math.min(1, (vy / G / life) * 0.97);
      this.rib.origin.push(x, y, z);
      this.rib.vel.push(vx, vy, vz);
      this.rib.param.push(r.next(), part, ribbon, land);
      this.rib.life.push(Number.isFinite(maxLife) ? maxLife : 1e3);
    }
    const lx = x + vx * life;
    const lz = z + vz * life;
    if (ring > 0) {
      this.ring.center.push(lx, land + 0.02, lz);
      this.ring.param.push(ring, r.next(), r.range(0.5, 0.8));
    }
    if (splash > 0) this.burst(lx, land + 0.03, lz, splash, 1.9, size * 0.7);
    // 这道水柱的水珠、水带、涟漪、水花都记上同一个时辰
    while (this.buf.gate.length < this.buf.param.length / 4) this.buf.gate.push(gate);
    while (this.rib.gate.length < this.rib.life.length) this.rib.gate.push(gate);
    while (this.ring.gate.length < this.ring.param.length / 3) this.ring.gate.push(gate);
  }

  /** 一小簇向四周溅开的水花（落水处、水柱打在铜像上的地方） */
  burst(x, y, z, n = 5, up = 1.9, size = 0.2) {
    const r = this.rng;
    for (let i = 0; i < n; i++) {
      const vy = up * r.range(0.6, 1.25);
      this.buf.origin.push(x, y, z);
      this.buf.vel.push(r.gauss() * 0.75, vy, r.gauss() * 0.75);
      this.buf.param.push(r.next(), (2 * vy) / G + 0.05, size * r.range(0.7, 1.2), y - 0.06);
    }
  }

  /** 从 from 射向 to 的水柱（给定出射仰角），打到目标为止，并在目标处溅开 */
  jetTo(from, to, elevation = 0.6, opts = {}) {
    const dx = to[0] - from[0];
    const dz = to[2] - from[2];
    const d = Math.hypot(dx, dz);
    const dy = to[1] - from[1];
    const c = Math.cos(elevation);
    const denom = 2 * c * c * (d * Math.tan(elevation) - dy);
    if (denom <= 0) return;
    const v = Math.sqrt((G * d * d) / denom);
    const { hit = 0, ...o } = opts;
    this.jet(from[0], from[1], from[2], (dx / d) * v * c, v * Math.sin(elevation), (dz / d) * v * c, { land: Math.min(to[1], from[1]) - 0.4, life: d / (v * c), ...o });
    if (hit > 0) this.burst(to[0] - (dx / d) * 0.25, to[1], to[2] - (dz / d) * 0.25, hit, 1.4, (o.size || 0.2) * 0.7);
  }

  /**
   * 找出在空中相交的水柱。水柱是稳定的抛物线，哪两道会撞上在启动时就能算出来：
   * 把每道水柱取成一串线段，两两求最近距离。返回每道水柱最早被撞到的位置（沿程 0..1，2 = 没有）和各个交点。
   */
  _crossings() {
    const R = this.rib;
    const n = R.life.length;
    const N = 16;
    const curves = [];
    for (let i = 0; i < n; i++) {
      const ox = R.origin[i * 3];
      const oy = R.origin[i * 3 + 1];
      const oz = R.origin[i * 3 + 2];
      const vx = R.vel[i * 3];
      const vy = R.vel[i * 3 + 1];
      const vz = R.vel[i * 3 + 2];
      const land = R.param[i * 4 + 3];
      const life = Math.min(R.life[i], (vy + Math.sqrt(vy * vy + 2 * G * Math.max(0, oy - land))) / G) * R.param[i * 4 + 1];
      const p = new Float32Array((N + 1) * 3);
      const lo = [1e9, 1e9, 1e9];
      const hi = [-1e9, -1e9, -1e9];
      for (let k = 0; k <= N; k++) {
        const t = (life * k) / N;
        const q = [ox + vx * t, oy + vy * t - 0.5 * G * t * t, oz + vz * t];
        p.set(q, k * 3);
        for (let c = 0; c < 3; c++) {
          lo[c] = Math.min(lo[c], q[c]);
          hi[c] = Math.max(hi[c], q[c]);
        }
      }
      curves.push({ p, lo, hi, o: [ox, oy, oz] });
    }
    // 两条线段之间的最近距离，以及各自线段上的位置
    const segSeg = (P, a, Q, b) => {
      const d1x = P[a + 3] - P[a];
      const d1y = P[a + 4] - P[a + 1];
      const d1z = P[a + 5] - P[a + 2];
      const d2x = Q[b + 3] - Q[b];
      const d2y = Q[b + 4] - Q[b + 1];
      const d2z = Q[b + 5] - Q[b + 2];
      const rx = P[a] - Q[b];
      const ry = P[a + 1] - Q[b + 1];
      const rz = P[a + 2] - Q[b + 2];
      const A = d1x * d1x + d1y * d1y + d1z * d1z;
      const E = d2x * d2x + d2y * d2y + d2z * d2z;
      const F = d2x * rx + d2y * ry + d2z * rz;
      const C = d1x * rx + d1y * ry + d1z * rz;
      const B = d1x * d2x + d1y * d2y + d1z * d2z;
      const den = A * E - B * B;
      let sA = den > 1e-9 ? Math.min(1, Math.max(0, (B * F - C * E) / den)) : 0;
      let sB = (B * sA + F) / Math.max(E, 1e-9);
      if (sB < 0) {
        sB = 0;
        sA = Math.min(1, Math.max(0, -C / Math.max(A, 1e-9)));
      } else if (sB > 1) {
        sB = 1;
        sA = Math.min(1, Math.max(0, (B - C) / Math.max(A, 1e-9)));
      }
      const x = rx + d1x * sA - d2x * sB;
      const y = ry + d1y * sA - d2y * sB;
      const z = rz + d1z * sA - d2z * sB;
      return [Math.hypot(x, y, z), sA, sB];
    };
    const brk = new Float32Array(n).fill(2);
    const hits = [];
    const NEAR = 0.085;
    for (let i = 0; i < n; i++) {
      const a = curves[i];
      for (let j = i + 1; j < n; j++) {
        const b = curves[j];
        if (a.lo[0] > b.hi[0] + NEAR || b.lo[0] > a.hi[0] + NEAR || a.lo[1] > b.hi[1] + NEAR || b.lo[1] > a.hi[1] + NEAR || a.lo[2] > b.hi[2] + NEAR || b.lo[2] > a.hi[2] + NEAR) continue;
        if (Math.hypot(a.o[0] - b.o[0], a.o[1] - b.o[1], a.o[2] - b.o[2]) < 0.5) continue; // 同一个喷口出来的两股不算
        if ((R.gate[i] ?? -1) >= 0 || (R.gate[j] ?? -1) >= 0) continue;
        let found = false;
        // 刚出喷口的一小段不算：那里水柱还是紧的
        for (let ka = 2; ka < N && !found; ka++) {
          for (let kb = 2; kb < N && !found; kb++) {
            const [d, sA, sB] = segSeg(a.p, ka * 3, b.p, kb * 3);
            if (d < NEAR) {
              found = true;
              brk[i] = Math.min(brk[i], (ka + sA) / N);
              brk[j] = Math.min(brk[j], (kb + sB) / N);
              const o = ka * 3;
              hits.push([a.p[o] + (a.p[o + 3] - a.p[o]) * sA, a.p[o + 1] + (a.p[o + 4] - a.p[o + 1]) * sA, a.p[o + 2] + (a.p[o + 5] - a.p[o + 2]) * sA]);
            }
          }
        }
      }
    }
    return { brk, hits };
  }

  build() {
    // 水柱相撞的地方：溅出一小簇水花，两道水柱从那里起散开
    const cross = this._crossings();
    for (const h of cross.hits) this.burst(h[0], h[1], h[2], 5, 1.1, 0.17);
    this.crossings = cross.hits.length;
    const n = this.buf.param.length / 4;
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(new Float32Array(this.buf.origin), 3));
    geo.setAttribute('aVel', new THREE.InstancedBufferAttribute(new Float32Array(this.buf.vel), 3));
    geo.setAttribute('aParam', new THREE.InstancedBufferAttribute(new Float32Array(this.buf.param), 4));
    geo.setAttribute('aGate', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => this.buf.gate[i] ?? -1), 1));
    geo.instanceCount = n;
    this.points = new THREE.Mesh(geo, this.dropMat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    this.points.visible = false;
    this.scene.add(this.points);
    this.count = n;
    this.buf = null;

    // 水带：一条沿程分成若干段的带子，每道水柱一个实例
    const nr = this.rib.life.length;
    if (nr) {
      const pos = [];
      const idx = [];
      for (let i = 0; i <= RIBBON_SEG; i++) {
        const s = i / RIBBON_SEG;
        pos.push(-1, s, 0, 1, s, 0);
        if (i < RIBBON_SEG) idx.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
      }
      const rg = new THREE.InstancedBufferGeometry();
      rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      rg.setIndex(idx);
      rg.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(new Float32Array(this.rib.origin), 3));
      rg.setAttribute('aVel', new THREE.InstancedBufferAttribute(new Float32Array(this.rib.vel), 3));
      rg.setAttribute('aParam', new THREE.InstancedBufferAttribute(new Float32Array(this.rib.param), 4));
      rg.setAttribute('aLife', new THREE.InstancedBufferAttribute(new Float32Array(this.rib.life), 1));
      rg.setAttribute('aBreak', new THREE.InstancedBufferAttribute(cross.brk, 1));
      rg.setAttribute('aGate', new THREE.InstancedBufferAttribute(Float32Array.from({ length: nr }, (_, i) => this.rib.gate[i] ?? -1), 1));
      rg.instanceCount = nr;
      this.ribbons = new THREE.Mesh(rg, this.ribbonMat);
      this.ribbons.frustumCulled = false;
      this.ribbons.renderOrder = 3;
      this.ribbons.visible = false;
      this.scene.add(this.ribbons);
    }
    this.ribbonCount = nr;
    this.rib = null;

    // 涟漪
    const ng = this.ring.param.length / 3;
    if (ng) {
      const qg = new THREE.InstancedBufferGeometry();
      qg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, -1, 1, 0, 1, 1, 0, 1, -1, 0], 3));
      qg.setIndex([0, 1, 2, 0, 2, 3]);
      qg.setAttribute('aCenter', new THREE.InstancedBufferAttribute(new Float32Array(this.ring.center), 3));
      qg.setAttribute('aRing', new THREE.InstancedBufferAttribute(new Float32Array(this.ring.param), 3));
      qg.setAttribute('aGate', new THREE.InstancedBufferAttribute(Float32Array.from({ length: ng }, (_, i) => this.ring.gate[i] ?? -1), 1));
      qg.instanceCount = ng;
      this.rings = new THREE.Mesh(qg, this.ringMat);
      this.rings.frustumCulled = false;
      this.rings.renderOrder = 2.5;
      this.rings.visible = false;
      this.scene.add(this.rings);
    }
    this.ringCount = ng;
    this.ring = null;

    // 水帘
    if (this.veil.pos.length) {
      const vg = new THREE.BufferGeometry();
      vg.setAttribute('position', new THREE.Float32BufferAttribute(this.veil.pos, 3));
      vg.setAttribute('uv', new THREE.Float32BufferAttribute(this.veil.uv, 2));
      this.veilUniforms = { uTime: shared.uTime, uFlow: this.dropUniforms.uFlow, uTint: this.dropUniforms.uTint, uWaterTex: this.waterUniforms.uWaterTex };
      const vm = new THREE.ShaderMaterial({
        uniforms: this.veilUniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uWaterTex;
          uniform float uTime;
          uniform float uFlow;
          uniform vec3 uTint;
          varying vec2 vUv;
          void main() {
            // 竖向拉长、向下流动的水纹
            float n1 = texture2D( uWaterTex, vec2( vUv.x * 0.9, vUv.y * 0.16 - uTime * 0.55 ) ).b;
            float n2 = texture2D( uWaterTex, vec2( vUv.x * 2.3 + 0.37, vUv.y * 0.3 - uTime * 0.9 ) ).b;
            float a = smoothstep( 0.3, 0.72, n1 * 0.6 + n2 * 0.4 ) * 0.6 + 0.22;
            a *= smoothstep( 0.0, 0.1, vUv.y ) * smoothstep( 0.0, 0.2, uFlow );
            gl_FragColor = vec4( uTint * 0.92, a );
          }`,
      });
      this.veilMesh = new THREE.Mesh(vg, vm);
      this.veilMesh.renderOrder = 2;
      this.veilMesh.frustumCulled = false;
      this.veilMesh.visible = false;
      this.scene.add(this.veilMesh);
      this.veil = null;
    }
    return { drops: n, ribbons: nr, rings: ng, crossings: this.crossings };
  }

  // p: 复原进度。水在殿宇落成之后才来：先蓄水，再开闸
  setProgress(p) {
    const fill = THREE.MathUtils.smoothstep(p, 0.76, 0.9);
    const flow = THREE.MathUtils.smoothstep(p, 0.86, 1.0);
    this.fill = fill;
    this.flow = flow;
    for (const s of this.surfaces) {
      s.mesh.visible = fill > 0.001;
      s.mesh.position.y = s.floor + (s.level - s.floor) * fill;
    }
    if (this.surfaces.length) this.waterY = this.surfaces[0].mesh.position.y;
    this.waterMat.opacity = 0.84 * Math.min(1, fill * 3);
    this.pondMat.opacity = 0.9 * Math.min(1, fill * 3);
    this.waterUniforms.uRipple.value = 0.22 + 0.5 * flow;
    this.dropUniforms.uFlow.value = flow;
    const on = flow > 0.001;
    if (this.points) this.points.visible = on;
    if (this.ribbons) this.ribbons.visible = on;
    if (this.rings) this.rings.visible = on;
    if (this.veilMesh) this.veilMesh.visible = on;
  }

  /** viewportHeight：画面的像素高度（用来算远处一个像素有多宽） */
  update(viewportHeight) {
    // 时辰往前走：子时从 0 起，一圈十二个时辰
    this.hour = (shared.uTime.value / HOUR_SECONDS) % 12;
    this.dropUniforms.uHour.value = this.hour;
    // 水珠的亮度跟着日光走
    const sun = shared.uSunColor.value;
    const amb = shared.uAmbient.value;
    this.dropUniforms.uTint.value.setRGB(amb.r * 0.5 + sun.r * 0.105 + 0.1, amb.g * 0.42 + sun.g * 0.105 + 0.1, amb.b * 0.34 + sun.b * 0.105 + 0.1);
    if (viewportHeight > 0) this.dropUniforms.uPx.value = (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2)) / viewportHeight;
    this.dropUniforms.uSunDirV.value.copy(this._sunV.copy(shared.uSunDir.value).transformDirection(this.camera.matrixWorldInverse));
  }
}

/** 按史料布置全部喷口 */
export function setupFountain(fountain, water, niche, hyt = null, gardens = null) {
  const { jets, waters } = water;
  for (const w of waters) fountain.addSurface(w);
  const W = L.pool.water;

  // 沿池岸一圈小水柱
  for (const p of jets.rim) fountain.jet(p[0], p[1], p[2], 0, 6.8, 0, { n: 24, size: 0.3, spread: 0.2, land: W, mist: 5, ribbon: 0.06, ring: 0.85, splash: 4 });

  // 鹿角喷水八道：每个角尖一道
  for (const a of jets.antlers) fountain.jet(a.from[0], a.from[1], a.from[2], a.vel[0], a.vel[1], a.vel[2], { n: 22, size: 0.22, spread: 0.07, land: W, mist: 4, ribbon: 0.028, ring: 0.5, splash: 3 });
  // 十只铜犬口吐水柱，直射鹿身
  for (const h of jets.hounds) fountain.jetTo(h.from, h.to, 0.62, { n: 30, size: 0.26, spread: 0.05, ribbon: 0.042, hit: 4 });

  // 狮首吐水，七层水帘
  const N = L.niche;
  const YP = N.baseTop + 0.3;
  // 狮口吐出的一股水，落在最高一层水帘台上
  fountain.jet(niche.mouth[0], niche.mouth[1], niche.mouth[2], 0, 0.2, 0.45, { n: 22, size: 0.3, spread: 0.04, land: YP + 2.25, ribbon: 0.075, splash: 4 });
  const sheet = (cz, r, yTop, yLand, count) => {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + ((i + 0.5) / count) * Math.PI;
      fountain.jet(Math.sin(a) * r, yTop, cz + Math.cos(a) * r, Math.sin(a) * 0.5, 0.15, Math.cos(a) * 0.5, { n: 8, size: 0.3, spread: 0.05, land: yLand });
    }
  };
  // 每层石台的立面上挂一道水帘，台沿再洒落一排水珠
  const curtain = (cz, r, yTop, yLand, count) => {
    sheet(cz, r, yTop, yLand, count);
    const seg = 18;
    for (let i = 0; i < seg; i++) {
      const a0 = -Math.PI / 2 + (i / seg) * Math.PI;
      const a1 = -Math.PI / 2 + ((i + 1) / seg) * Math.PI;
      const rr = r + 0.05;
      fountain.veilQuad(
        [Math.sin(a0) * rr, yTop, cz + Math.cos(a0) * rr],
        [Math.sin(a1) * rr, yTop, cz + Math.cos(a1) * rr],
        [Math.sin(a1) * (rr + 0.06), yLand, cz + Math.cos(a1) * (rr + 0.06)],
        [Math.sin(a0) * (rr + 0.06), yLand, cz + Math.cos(a0) * (rr + 0.06)],
      );
    }
  };
  [0.5, 0.72, 0.94, 1.16].forEach((r, i) => curtain(niche.cascadeZ, r + 0.04, YP + (3 - i) * 0.55 + 0.6, YP + (2 - i) * 0.55 + 0.6, 8 + i * 3));
  [1.9, 2.6, 3.3].forEach((r, i) => curtain(N.baseZ1 - 0.02, r + 0.04, N.baseTop - i * 0.7 + 0.04, i === 2 ? W : N.baseTop - (i + 1) * 0.7 + 0.04, 22 + i * 8));
  // 池岸内侧再加一圈向池心斜射的水柱，交织成水网
  jets.rim.forEach((p, i) => {
    if (i % 2) return;
    const dx = L.pool.cx - p[0];
    const dz = L.pool.cz + 0.6 - p[2];
    const d = Math.hypot(dx, dz) || 1;
    fountain.jet(p[0], p[1], p[2], (dx / d) * 2.8, 7.6, (dz / d) * 2.8, { n: 26, size: 0.28, spread: 0.06, land: W, mist: 4, ribbon: 0.05, ring: 0.7, splash: 4 });
  });
  // 基座前角两座叠水盘
  for (const s of [-1, 1]) fountain.jet(s * 8.2, 0.8, 3.9, 0, 7.6, 0, { n: 34, size: 0.34, spread: 0.2, land: 0.72, mist: 5, ribbon: 0.065 });

  // 喷水塔：塔顶一道大水柱 + 逐层的八十八根铜管 + 池中一圈水柱
  for (const t of jets.towers) {
    // 塔顶的水落回塔身，再顺着各层水幕淌下去
    fountain.jet(t.x, t.top, t.z, 0, 10, 0, { n: 90, size: 0.38, spread: 0.3, land: t.top - 1.4, mist: 4, ribbon: 0.11 });
    // 塔身逐层跌落的水幕
    t.tiers.forEach((tier, k) => {
      const yTop = tier.y;
      const yLow = k === 0 ? 0.5 : t.tiers[k - 1].y;
      const h = tier.s / 2 + 0.03;
      for (let side = 0; side < 4; side++) {
        const ca = Math.cos((side * Math.PI) / 2);
        const sa = Math.sin((side * Math.PI) / 2);
        const corner = (u, out) => [t.x + ca * (h + out) - sa * u, 0, t.z + sa * (h + out) + ca * u];
        const a = corner(-h, 0);
        const b2 = corner(h, 0);
        const c = corner(h, 0.05);
        const d = corner(-h, 0.05);
        a[1] = b2[1] = yTop;
        c[1] = d[1] = yLow;
        fountain.veilQuad(a, b2, c, d);
      }
    });
    let pipes = 0;
    t.tiers.forEach((tier, k) => {
      if (k % 2 || pipes >= 88) return;
      const perSide = k === 0 ? 4 : 3;
      for (let side = 0; side < 4; side++) {
        for (let j = 0; j < perSide && pipes < 88; j++) {
          const u = ((j + 0.5) / perSide - 0.5) * tier.s * 0.8;
          const ca = Math.cos((side * Math.PI) / 2);
          const sa = Math.sin((side * Math.PI) / 2);
          const ox = ca * (tier.s / 2) - sa * u;
          const oz = sa * (tier.s / 2) + ca * u;
          fountain.jet(t.x + ox, tier.y, t.z + oz, ca * 2.0, 3.4, sa * 2.0, { n: 10, size: 0.18, spread: 0.04, land: W, ribbon: 0.026, ring: 0.42 });
          pipes++;
        }
      }
    });
  }
  for (const tp of jets.towerPools) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.39;
      fountain.jet(tp.x + Math.cos(a) * (tp.r - 2.0), W, tp.z + Math.sin(a) * (tp.r - 2.0), 0, 9, 0, { n: 44, size: 0.4, spread: 0.24, land: W, mist: 5, ribbon: 0.08, ring: 1.0, splash: 5 });
    }
  }
  if (hyt) setupHaiyantang(fountain, hyt);
  if (gardens) {
    // 方外观、五竹亭、养雀笼一带的水面和小喷泉
    for (const w of gardens.waters) fountain.addSurface(w);
    for (const j of gardens.pool) {
      if (j.to) fountain.jetTo(j.at, j.to, j.e, { n: j.n || 16, size: 0.2, spread: 0.06, ribbon: j.r, ring: 0.5, splash: 3, land: W });
      else if (j.small) fountain.jet(j.at[0], j.at[1], j.at[2], 0, j.v, 0, { n: 9, size: 0.15, spread: 0.1, land: j.land, ribbon: j.r, splash: 2 });
      else fountain.jet(j.at[0], j.at[1], j.at[2], 0, j.v, 0, { n: 30, size: 0.32, spread: 0.2, land: W, mist: 5, ribbon: j.r, ring: 0.9, splash: 4 });
    }
  }
  return fountain.build();
}

/** 海晏堂：蚌壳涌水落进池前的水盆、挡墙上的叠落流水和小喷头，和按时辰轮流向水盆喷水的十二生肖 */
function setupHaiyantang(fountain, hyt) {
  const W = L.pool.water;
  for (const w of hyt.waters) fountain.addSurface(w);
  // 从 from 沿一道抛物线落到 to（e：出射仰角）
  const arc = (from, to, e, opts) => {
    const dx = to[0] - from[0];
    const dz = to[2] - from[2];
    const d = Math.hypot(dx, dz);
    const c = Math.cos(e);
    const v = Math.sqrt((G * d * d) / (2 * c * c * (d * Math.tan(e) - (to[1] - from[1]))));
    fountain.jet(from[0], from[1], from[2], (dx / d) * v * c, v * Math.sin(e), (dz / d) * v * c, { land: to[1], ...opts });
  };
  // 蚌壳里涌出的水：落在脚下的叠石上，顺着石头淌进池里。
  // （以前让它一直射进水盆 —— 那时把水盆摆在蚌壳前四米；按遗址，水盆在十二米开外，蚌壳口涌出来的水到不了那里）
  for (const off of [-0.2, 0, 0.2]) {
    arc([hyt.shell[0], hyt.shell[1], hyt.shell[2] + off], [hyt.shellTo[0], hyt.shellTo[1], hyt.shellTo[2] + off * 1.6], 0.2, { n: 14, size: 0.3, spread: 0.09, ribbon: 0.13, splash: 3 });
  }
  // 水盆正中往上喷的一股：铜版画上盆顶有一根竖线，我读作盆里自己的喷头（文字里它叫"喷水塔"）；多高画上看不出
  fountain.jet(hyt.basin[0], hyt.basin[1] + 0.25, hyt.basin[2], 0, 6.2, 0, { n: 22, size: 0.3, spread: 0.16, land: hyt.basin[1], ribbon: 0.05, splash: 3 });
  // 挡墙水槽里的小石瓶：每只冒一小股水，落回槽里
  for (const p of hyt.spouts) fountain.jet(p[0], p[1], p[2], 0, 2.7, 0, { n: 5, size: 0.13, spread: 0.1, land: p[1] - 0.38, ribbon: 0.016 });
  for (const v of hyt.veils) {
    fountain.veilQuad([v.a[0], v.yTop, v.a[1]], [v.b[0], v.yTop, v.b[1]], [v.b[0] - 0.06, v.yBot, v.b[1]], [v.a[0] - 0.06, v.yBot, v.a[1]]);
  }
  for (const q of hyt.sheets) fountain.veilQuad(q[0], q[1], q[2], q[3]);
  for (const f of hyt.falls) fountain.jet(f.at[0], f.at[1], f.at[2], f.v ? f.v[0] : -0.75, 0.15, f.v ? f.v[1] : 0, { n: 9, size: 0.26, spread: 0.12, land: f.land, ribbon: 0.11, splash: 2, ring: f.land <= W + 0.01 ? 0.5 : 0 });
  for (const j of hyt.pool) fountain.jet(j.at[0], j.at[1], j.at[2], 0, j.v, 0, { n: 30, size: 0.32, spread: 0.2, land: W, mist: 5, ribbon: j.r, ring: 0.9, splash: 4 });
  // 十二生肖：水从口中射向池心的水盆（铜版画上午时的马正喷着，水线一直落进盆里）。仰角画上看不出，取 34°。
  // 按遗址的尺寸，这一道水要射出去十到十二米
  for (const z of hyt.zodiac) arc(z.at, z.to, 0.6, { n: 44, size: 0.24, spread: 0.05, ribbon: 0.036, ring: 0.4, splash: 3, gate: z.slot });
}
