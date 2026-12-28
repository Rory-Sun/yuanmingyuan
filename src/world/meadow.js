import * as THREE from 'three';
import { RNG } from '../lib/rng.js';
import { shared } from '../core/shared.js';
import { TUFT } from './ground.js';

/**
 * 各景区脚下的真草。西洋楼那一片早有（vegetation.js 的 createBlades），别的景区地面是"画"的，走到跟前是一张平面。
 * 做法一样：草丛的位置固定在地上，镜头走到哪里就把哪一块画出来；这里再分三圈 —— 脚边九米见方最密，
 * 二十二米见方稀一些，五十米见方只有大丛 —— 每圈的边上渐渐矮下去，看不出边界。
 * 长不长、多高、什么颜色都照地面来：同一张遮罩（铺地、院子、草坪、湖床）、同几张噪声图（干的、湿的、秃的），
 * 高度取自地面网格本身，土山上的草也站在坡上。
 */
const RINGS = [[9, 9000], [24, 17000], [56, 18000]];
const N = RINGS.reduce((s, r) => s + r[1], 0);
/** 画质低时少画一些（vegetation.js 的 setDetail 改它） */
export const meadowDetail = { share: 1 };

let blade = null;
function bladeGeometry() {
  if (blade) return blade;
  const rng = new RNG(8129);
  // 一丛三根，每根两节、上尖下宽、向外弯
  const pos = [];
  const idx = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const lean = 0.2 + 0.24 * k;
    const hgt = 1 - 0.2 * k;
    const base = pos.length / 3;
    const P = (side, t) => {
      const w = 0.03 * (1 - t * 0.75) * side;
      const out = 0.05 + lean * t * t;
      pos.push(ca * out - sa * w, t * hgt, sa * out + ca * w);
    };
    P(-1, 0);
    P(1, 0);
    P(-1, 0.55);
    P(1, 0.55);
    pos.push(ca * (0.05 + lean), hgt, sa * (0.05 + lean));
    idx.push(base, base + 1, base + 3, base, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  // 三圈的草掺着排：少画的时候每一圈都匀匀地少
  const order = [];
  RINGS.forEach(([t, n]) => {
    for (let i = 0; i < n; i++) order.push([(i + rng.next()) / n, t]);
  });
  order.sort((p, q) => p[0] - q[0]);
  const seed = new Float32Array(N * 4);
  const tile = new Float32Array(N);
  order.forEach(([, t], i) => {
    seed.set([rng.next(), rng.next(), rng.next(), rng.next()], i * 4);
    tile[i] = t;
  });
  blade = { pos: new THREE.Float32BufferAttribute(pos, 3), nor: new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3), idx, seed: new THREE.InstancedBufferAttribute(seed, 4), tile: new THREE.InstancedBufferAttribute(tile, 1) };
  return blade;
}

/** 地面网格 → 高度图（红：高度，绿：离园墙多远），每个格点一个像素 */
function heightTexture(geo, nx, nz) {
  const p = geo.attributes.position.array;
  const o = geo.attributes.aOut.array;
  const n = (nx + 1) * (nz + 1);
  const d = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    d[i * 2] = p[i * 3 + 1];
    d[i * 2 + 1] = Math.max(0, o[i]);
  }
  const t = new THREE.DataTexture(d, nx + 1, nz + 1, THREE.RGFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}

/** ground：景区的地面 { fine, nx, nz, uniforms }；dist 是复原潮水那段 GLSL（和地面同一段） */
export function createMeadow(parent, { fine, nx, nz, uniforms: gu, dist, key }) {
  const B = bladeGeometry();
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', B.pos);
  geo.setAttribute('normal', B.nor);
  geo.setIndex(B.idx);
  geo.setAttribute('aSeed', B.seed);
  geo.setAttribute('aTile', B.tile);
  geo.instanceCount = N;
  const uniforms = {
    uGDetail: gu.uGDetail,
    uGMask: gu.uGMask,
    uGRect: gu.uGRect,
    uGroundP: gu.uGroundP,
    uGTrack: gu.uGTrack,
    uTime: shared.uTime,
    uMH: { value: heightTexture(fine, nx, nz) },
    uMN: { value: new THREE.Vector2(nx, nz) },
    uAmbient: shared.uAmbient,
  };
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aSeed; // xy：在方砖里的位置（0–1）  z、w：随机数
        attribute float aTile; // 属于哪一圈（方砖边长，米）
        uniform sampler2D uGDetail;
        uniform sampler2D uGMask;
        uniform sampler2D uMH;
        uniform vec2 uMN;
        uniform vec4 uGRect;
        uniform vec4 uGTrack;
        uniform float uGroundP;
        uniform float uTime;
        varying vec3 vBCol;
        float bHash( vec2 p ) { // 和地面的 gHash 是同一个
          vec3 q = fract( p.xyx * vec3( 0.1031, 0.1030, 0.0973 ) );
          q += dot( q, q.yzx + 33.33 );
          return fract( ( q.x + q.y ) * q.z );
        }
        float bVal( vec2 p ) { // 和地面的 gVal 是同一个
          vec2 i = mod( floor( p ), 256.0 );
          vec2 j = mod( i + 1.0, 256.0 );
          vec2 f = fract( p );
          f = f * f * ( 3.0 - 2.0 * f );
          return mix( mix( bHash( i ), bHash( vec2( j.x, i.y ) ), f.x ), mix( bHash( vec2( i.x, j.y ) ), bHash( j ), f.x ), f.y );
        }`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `
        vec2 gp = cameraPosition.xz + mod( aSeed.xy * aTile - cameraPosition.xz + aTile * 0.5, aTile ) - aTile * 0.5;
        float mD = length( gp - cameraPosition.xz );
        vec2 mUv = ( gp - uGRect.xy ) * uGRect.zw;
        float mH = step( 0.002, mUv.x ) * step( mUv.x, 0.998 ) * step( 0.002, mUv.y ) * step( mUv.y, 0.998 );
        float mY = 0.0;
        vec3 objectNormal = vec3( 0.0, 1.0, 0.0 );
        vBCol = vec3( 0.0 );
        mH *= 1.0 - smoothstep( aTile * 0.32, aTile * 0.48, mD );
        if ( mH > 0.002 ) {
          vec4 bM = textureLod( uGMask, mUv, 0.0 );
          ${dist}
          float gRad = uGroundP * 330.0 + pow( uGroundP, 7.0 ) * 1900.0;
          float bL = clamp( ( gRad - gDist ) / ( 46.0 + gDist * 0.12 ), 0.0, 1.0 );
          bL = bL * bL * ( 3.0 - 2.0 * bL );
          float bLawn = smoothstep( 0.6, 0.85, bM.g );
          float bYard = smoothstep( 0.2, 0.42, bM.g ) * ( 1.0 - bLawn );
          // 素土的院子里只有零星几丛（同 vegetation.js）
          float bTuft = 0.0;
          float bEdge = 0.0;
          if ( bYard * bL > 0.5 ) {
            const float bF = ${TUFT.toFixed(2)};
            vec2 bI = floor( gp * bF );
            bTuft = step( bHash( bI + 31.0 ), 0.42 * bHash( floor( bI / 5.0 ) + 3.0 ) );
            float bR = mix( 0.09, 0.27, bHash( bI + 23.0 ) );
            float bK = min( 2.0, floor( pow( fract( aSeed.z * 13.7 ), 1.4 ) * 3.0 ) );
            vec2 bQ = fract( aSeed.zw * 7.3 ) - 0.5;
            bEdge = dot( bQ, bQ ) * 4.0;
            gp = ( bI + 0.5 + ( vec2( bHash( bI + 5.0 ), bHash( bI + 13.0 ) ) - 0.5 ) * 0.6 ) / bF
              + ( vec2( bHash( bI + 41.0 + bK * 7.0 ), bHash( bI + 47.0 + bK * 7.0 ) ) - 0.5 ) * 2.4 * bR
              + bQ * ( 0.55 + 0.6 * bEdge ) * bR * ( 1.5 - 0.4 * bK );
          }
          // 站在地面网格上：同一格、同一个三角形里插值
          vec2 mF = clamp( ( gp - uGRect.xy ) * uGRect.zw * uMN, vec2( 0.0 ), uMN - 0.001 );
          ivec2 mI = ivec2( mF );
          vec2 mT = mF - vec2( mI );
          vec2 mA = texelFetch( uMH, mI, 0 ).rg;
          float mB = texelFetch( uMH, mI + ivec2( 0, 1 ), 0 ).r;
          float mC = texelFetch( uMH, mI + ivec2( 1, 1 ), 0 ).r;
          float mE = texelFetch( uMH, mI + ivec2( 1, 0 ), 0 ).r;
          vec2 mG = mT.x + mT.y < 1.0 ? vec2( mE - mA.r, mB - mA.r ) : vec2( mC - mB, mC - mE );
          mY = mT.x + mT.y < 1.0 ? mA.r + dot( mG, mT ) : mC - dot( mG, 1.0 - mT );
          objectNormal = normalize( vec3( - mG.x * uGRect.z * uMN.x, 1.0, - mG.y * uGRect.w * uMN.y ) );
          // 地面上的干湿、露土（和 ground.js 同几张图、同几条式子）
          vec4 g1 = textureLod( uGDetail, gp * 0.37, 2.0 );
          vec4 g2 = textureLod( uGDetail, gp * 0.047 + vec2( 0.37, 0.11 ), 0.0 );
          vec4 g3 = textureLod( uGDetail, gp * 0.0083 + vec2( 0.71, 0.53 ), 0.0 );
          vec4 g4 = textureLod( uGDetail, gp * 0.019 + vec2( 0.23, 0.61 ), 0.0 );
          vec4 g5 = textureLod( uGDetail, gp.yx * 0.0047 + vec2( 0.57, 0.19 ), 0.0 );
          float gDryK = smoothstep( 0.44, 0.68, g4.b * 0.6 + g5.b * 0.4 );
          float gWetK = smoothstep( 0.46, 0.7, ( 1.0 - g5.b ) * 0.6 + g2.b * 0.4 );
          float gSoil = smoothstep( 0.5, 0.74, ( 1.0 - g4.b ) * 0.5 + g3.b * 0.3 + g2.b * 0.2 ) * ( 0.5 + 0.5 * g1.b );
          vec2 gTd = uGTrack.zw - uGTrack.xy;
          float gTl = dot( gTd, gTd );
          if ( gTl > 1.0 ) gSoil = max( gSoil, 1.3 - smoothstep( 1.6, 4.6, length( gp - uGTrack.xy - gTd * clamp( dot( gp - uGTrack.xy, gTd ) / gTl, 0.0, 1.0 ) ) ) * 1.3 );
          float gHill = smoothstep( 0.4, 2.6, mY );
          vec3 bWild = mix( vec3( 0.046, 0.068, 0.027 ), vec3( 0.092, 0.108, 0.044 ), g2.b * 0.6 + g3.b * 0.4 );
          bWild = mix( bWild, vec3( 0.14, 0.132, 0.054 ), gDryK * 0.45 );
          bWild = mix( bWild, vec3( 0.034, 0.058, 0.026 ), gWetK * 0.5 );
          bWild = mix( bWild, vec3( 0.115, 0.117, 0.046 ), gHill * 0.42 ) * 1.5;
          vec3 bGreen = mix( vec3( 0.07, 0.112, 0.035 ), vec3( 0.12, 0.175, 0.055 ), fract( aSeed.z * 7.0 ) );
          bGreen = mix( bWild * mix( 0.72, 1.3, fract( aSeed.z * 7.0 ) ), bGreen, bLawn );
          bGreen = mix( bGreen, mix( vec3( 0.105, 0.115, 0.045 ), vec3( 0.25, 0.215, 0.1 ), step( 0.72, fract( aSeed.z * 3.1 ) ) ), bYard * 0.75 );
          // 抽了穗的：几丛里有一丛，高、细，穗头发白
          float bHead = step( 0.9, fract( aSeed.w * 17.3 ) ) * ( 1.0 - bLawn ) * ( 1.0 - bYard );
          bGreen = mix( bGreen, vec3( 0.21, 0.188, 0.09 ), bHead * position.y * 0.75 );
          float bTu = smoothstep( 0.25, 0.75, bVal( gp * 2.1 + 17.0 ) * 0.5 + bVal( gp * 5.9 ) * 0.5 );
          // 高草、蒿子长成的一片片（同 ground.js 的 gHerb）
          float bHerb = smoothstep( 0.49, 0.6, textureLod( uGDetail, mat2( 0.8, 0.6, - 0.6, 0.8 ) * 0.105 * gp + vec2( 0.19, 0.83 ), 0.0 ).b * 0.62 + g2.b * 0.22 + g4.b * 0.16 ) * ( 1.0 - bLawn ) * ( 1.0 - bYard );
          bGreen = mix( bGreen, vec3( 0.062, 0.092, 0.032 ) * mix( 0.8, 1.4, fract( aSeed.z * 7.0 ) ), bHerb * 0.6 );
          float bWildH = mix( 0.45, 1.5, bTu ) * mix( 0.09, 0.27, aSeed.z ) * mix( 0.75, 1.35, gWetK ) * ( 1.0 - 0.35 * gHill ) * ( 1.0 + 0.7 * bHead ) * ( 1.0 + 0.9 * bHerb ) * step( gSoil * 0.95, fract( aSeed.w * 5.7 ) );
          float bRest = mix( bWildH, mix( 0.05, 0.1, aSeed.z ), bLawn );
          bRest = mix( bRest, bTuft * mix( 0.04, 0.21, aSeed.z * aSeed.z ) * ( 1.0 - 0.55 * min( bEdge, 1.0 ) ), bYard );
          bRest *= 1.0 - smoothstep( 0.1, 0.4, bM.r );
          bRest *= 1.0 - smoothstep( 2.0, 6.0, mA.g ); // 园墙外是路和田
          // 今天：稀稀的荒草，高矮不齐，踩秃的地方没有
          float bRuin = mix( 0.12, 0.36, aSeed.z ) * step( fract( aSeed.w * 5.7 ), 0.35 + 0.4 * bTu ) * ( 1.0 - 0.92 * bM.b );
          vec3 bDry = mix( vec3( 0.19, 0.155, 0.066 ), vec3( 0.31, 0.25, 0.115 ), aSeed.z );
          float gGreen = smoothstep( 0.42, 0.62, g4.b * 0.45 + g5.b * 0.3 + g2.b * 0.25 );
          bDry = mix( bDry, vec3( 0.12, 0.145, 0.05 ), step( fract( aSeed.w * 9.1 ), 0.25 + 0.6 * gGreen ) * 0.8 );
          mH *= mix( bRuin, bRest, bL ) * smoothstep( 0.66, 0.82, bM.a );
          mH *= 1.0 - smoothstep( 9.0, 17.0, cameraPosition.y - mY );
          vBCol = mix( bDry * 0.82, bGreen, bL ) * ( 0.42 + 1.05 * position.y );
        }`,
      )
      .replace(
        '#include <begin_vertex>',
        `
        float bA = aSeed.w * 6.2832;
        float bCa = cos( bA );
        float bSa = sin( bA );
        vec3 bP = vec3( bCa * position.x - bSa * position.z, position.y, bSa * position.x + bCa * position.z );
        // 远处的一丛画宽一些：一根草叶细过一个像素就只剩闪烁
        float bW = ( 0.2 + 0.35 * mH ) * step( 0.004, mH ) * mix( 1.0, 2.8, smoothstep( 3.0, 22.0, mD ) );
        float bS = sin( uTime * 1.7 + gp.x * 0.9 + gp.y * 0.7 ) + 0.5 * sin( uTime * 3.1 + gp.x * 2.1 );
        vec3 transformed = vec3( gp.x + bP.x * bW + bS * 0.06 * mH * position.y * position.y, mY - 0.01 + bP.y * mH, gp.y + bP.z * bW + bS * 0.04 * mH * position.y * position.y );`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uAmbient;\nvarying vec3 vBCol;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = vBCol;\ntotalEmissiveRadiance += vBCol * uAmbient * 0.9;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );');
  };
  mat.customProgramCacheKey = () => `ymy-meadow-${key}`;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'meadow';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.receiveShadow = true;
  // 升到高处看不见草叶了，一根也不画
  mesh.onBeforeRender = (r, s, camera) => {
    geo.instanceCount = camera.matrixWorld.elements[13] > 26 ? 0 : Math.round(N * meadowDetail.share);
  };
  parent.add(mesh);
  return mesh;
}
