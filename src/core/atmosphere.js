import * as THREE from 'three';

/**
 * 全场共用的三样光照补丁，直接改 three.js 的着色器片段，所有内置材质一次生效（必须在第一个材质编译之前载入）：
 *
 *  1. 大气透视：雾随高度变薄（贴着地面最浓），颜色按视线方向取 —— 朝着太阳的一侧亮而暖，背着太阳的一侧偏蓝，
 *     两头的颜色都从天空实际量来（见 environment.js 的 _probeHorizon）；蓝光散得比红光多，越远越偏蓝。
 *  2. 两级阴影：第 0 盏平行光是太阳，阴影图精细但只罩镜头附近；第 1 盏不发光，只借它的阴影图罩住整个景区。
 *     近处那张罩不到的地方查远处那张。两张都是静态的，太阳或构件不动就不重画。
 *  3. 云影：地上大片慢慢移动的明暗。位置用第 1 盏光的阴影坐标算（它就是顺着太阳方向投下来的平面坐标），不用另传世界坐标。
 *     在顶点上算好，存进这个坐标用不着的 w 分量里带给像素（树叶一层叠一层，逐像素算是白费）；
 *     只有地面和湖面这种三角形很大的材质定义 YMY_CLOUD_PIXEL，逐像素算。
 */

// 各材质共用的参数。用类型化数组：three.js 给每个材质复制 uniforms 时数组对象按引用传，改一处全场都变
export const air = {
  sun: new Float32Array([0, 0, 1]), // 太阳的水平方向
  glow: new Float32Array([0.5, 0.5, 0.5]), // 朝太阳一侧地平线的颜色
  anti: new Float32Array([0.5, 0.5, 0.5]), // 背太阳一侧
  cloud: new Float32Array([0, 0, 1]), // 云影：漂移 xy，坐标的放大倍数
};

const C = THREE.ShaderChunk;

for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical']) {
  Object.assign(THREE.ShaderLib[k].uniforms, { uAirSun: { value: air.sun }, uAirGlow: { value: air.glow }, uAirAnti: { value: air.anti }, uAirCloud: { value: air.cloud } });
}

// 高光封顶：远处的小构件缩到不足一个像素时，偶尔有一个像素撞上极强的反光，经泛光一放大就是一团刺眼的白点
C.opaque_fragment = C.opaque_fragment.replace(
  'gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'gl_FragColor = vec4( min( outgoingLight, vec3( 8.0 ) ), diffuseColor.a );',
);

// ---------- 1. 大气透视 ----------
C.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogRay;
#endif
`;
C.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogRay = mvPosition.xyz * mat3( viewMatrix ); // 从镜头到这一点的世界方向（带长度）
#endif
`;
C.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  uniform float fogDensity;
  uniform vec3 uAirSun;
  uniform vec3 uAirGlow;
  uniform vec3 uAirAnti;
  varying float vFogDepth;
  varying vec3 vFogRay;
#endif
`;
C.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  float fLen = length( vFogRay );
  float fY0 = max( cameraPosition.y, 0.0 );
  float fY1 = max( cameraPosition.y + vFogRay.y, 0.0 );
  // 霾的浓度随高度按指数变薄（五十米降到三分之一强），沿视线取平均；高空也留一点底子
  float fDy = fY1 - fY0;
  float fMean = abs( fDy ) < 0.5 ? exp( - fY0 / 50.0 ) : 50.0 * ( exp( - fY0 / 50.0 ) - exp( - fY1 / 50.0 ) ) / fDy;
  float fOpt = fogDensity * fLen * mix( 0.08, 1.0, fMean );
  vec3 fogFactor = 1.0 - exp( - fOpt * fOpt * vec3( 0.9, 1.0, 1.14 ) );
  float fSide = dot( normalize( vFogRay.xz + vec2( 1e-4 ) ), uAirSun.xz ) * 0.5 + 0.5;
  fSide *= fSide * fSide;
  vec3 fogTint = mix( uAirAnti, uAirGlow, fSide );
  // 雾还薄的那一段看到的是空气散射的蓝光，厚到把后面全盖住时才是地平线的颜色。
  // 朝着太阳看，薄霾是被太阳照亮的，偏暖不偏蓝；三四百米内的树还压得住它 —— 照背光那边一样浓，逆光的林子就糊成一片发灰的奶白
  vec3 fThin = mix( vec3( 0.72, 0.9, 1.12 ), vec3( 0.86, 0.8, 0.7 ), fSide );
  fogFactor *= mix( vec3( 1.0 ), 0.5 + 0.5 * fogFactor, fSide );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogTint * mix( fThin, vec3( 1.0 ), fogFactor * fogFactor ), fogFactor );
#endif
`;

// ---------- 2. 两级阴影 + 3. 云影 ----------
const CLOUD_SHADE = /* glsl */ `
  uniform vec3 uAirCloud;
  float ymyHash( vec2 p ) {
    vec3 q = fract( p.xyx * vec3( 0.1031, 0.1030, 0.0973 ) );
    q += dot( q, q.yzx + 33.33 );
    return fract( ( q.x + q.y ) * q.z );
  }
  float ymyNoise( vec2 p ) {
    vec2 i = floor( p );
    vec2 f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( ymyHash( i ), ymyHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( ymyHash( i + vec2( 0.0, 1.0 ) ), ymyHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
  }
  // 云影：1 = 晒着，最暗降到四成八（云底下仍有散射光漏进来）
  float ymyCloudAt( vec2 p ) {
    vec2 q = ( p - 0.5 ) * uAirCloud.z + uAirCloud.xy;
    return 1.0 - 0.52 * smoothstep( 0.52, 0.68, ymyNoise( q ) * 0.68 + ymyNoise( q * 2.3 + 17.0 ) * 0.32 );
  }
`;
C.shadowmap_pars_vertex += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && ! defined( YMY_CLOUD_PIXEL )
${CLOUD_SHADE}
#endif
`;
C.shadowmap_vertex += /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && ! defined( YMY_CLOUD_PIXEL )
  vDirectionalShadowCoord[ 1 ].w = ymyCloudAt( vDirectionalShadowCoord[ 1 ].xy );
#endif
`;
C.shadowmap_pars_fragment += /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
#ifdef YMY_CLOUD_PIXEL
${CLOUD_SHADE}
#ifdef YMY_CLOUD_SOFT
  float ymyCloudShade() { return mix( 1.0, ymyCloudAt( vDirectionalShadowCoord[ 1 ].xy ), 0.5 ); } // 水面的亮多半是映着天，云影落在上面本来就淡
#else
  float ymyCloudShade() { return ymyCloudAt( vDirectionalShadowCoord[ 1 ].xy ); }
#endif
#else
  float ymyCloudShade() { return vDirectionalShadowCoord[ 1 ].w; }
#endif
  // 和 three.js 自带的取样同一套（五个点、每像素转一个角度），只是换成 textureLod：
  // texture() 要算导数，放在 if 里 D3D 的着色器编译器可能把分支压平，两张阴影图每个像素都各查一遍
  float ymyTaps( sampler2DShadow map, DirectionalLightShadow s, vec3 c ) {
    if ( c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0 ) return 1.0;
    vec2 r = s.shadowRadius / s.shadowMapSize;
    float z = c.z + s.shadowBias;
    float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
    return 0.2 * (
      textureLod( map, vec3( c.xy + vogelDiskSample( 0, 5, phi ) * r, z ), 0.0 ) +
      textureLod( map, vec3( c.xy + vogelDiskSample( 1, 5, phi ) * r, z ), 0.0 ) +
      textureLod( map, vec3( c.xy + vogelDiskSample( 2, 5, phi ) * r, z ), 0.0 ) +
      textureLod( map, vec3( c.xy + vogelDiskSample( 3, 5, phi ) * r, z ), 0.0 ) +
      textureLod( map, vec3( c.xy + vogelDiskSample( 4, 5, phi ) * r, z ), 0.0 )
    );
  }
  float ymySunShadow() {
    vec3 c = vDirectionalShadowCoord[ 0 ].xyz;
    vec2 e = abs( c.xy - 0.5 ) * 2.0;
    float far = smoothstep( 0.9, 0.985, max( e.x, e.y ) );
    // 太阳低的时候光线几乎贴着地走：平面上罩得到、深度却早就出了近处那张图的范围，也改查远处那张（不然那里一律当成没有影子）
    far = max( far, smoothstep( 0.94, 0.99, abs( c.z - 0.5 ) * 2.0 ) );
    float s = 1.0;
    if ( far < 1.0 ) s = ymyTaps( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ], c );
    if ( far > 0.0 ) s = mix( s, ymyTaps( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ], vDirectionalShadowCoord[ 1 ].xyz ), far );
#ifdef YMY_CLOUD_SOFT
    s = mix( 1.0, s, 0.6 ); // 水是半浑的，光在水里散开，影子里也有从旁边漏过来的光：照地面那样黑，树影落在水上是一块墨蓝的洞
#endif
    return s * ymyCloudShade();
  }
#endif
`;
{
  // 平行光那一段：只算第 0 盏的光照
  const src = C.lights_fragment_begin;
  const a = src.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
  const b = src.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  if (a < 0 || b < a) throw new Error('three.js 的平行光片段变了，补丁没打上');
  C.lights_fragment_begin = `${src.slice(0, a)}
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  getDirectionalLightInfo( directionalLights[ 0 ], directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
    directLight.color *= receiveShadow ? ymySunShadow() : ymyCloudShade();
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
${src.slice(b)}`;
}
