import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/**
 * 体积云。真去一步步穿过云层算光照（每个像素一两百步，每步还要朝太阳再走几步）太重，
 * 所以不在画面里现算：把整个天空的云算进一张全天展开图，切成小块，每帧只算一块，算完一整张再淡入换上。
 * 画天空时只查表。
 *
 * 两次重算之间云照样在走：云层当成一千多米高的一个平面，按风漂过的距离换算出该查图上的哪个方向（见 CLOUD_LOOKUP）。
 *
 * 图上四个通道不是颜色，是光照的几个分量，上色放到画天空时再做（太阳颜色、银边随视线变，不用重算云）：
 *   R 直射光穿到这里还剩多少   G 云里来回弹过多次的光   B 天光   A 不透明度
 */
const NOISE = 64;
const TILES = [20, 16]; // 每张图切成多少块
const WIND = new THREE.Vector2(0.0105, 0.0042); // 公里/秒
const HM = 1.75; // 换算漂移用的云层高度（公里）

const NOISE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uZ;
vec3 hash33( vec3 p ) {
  p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
  p += dot( p, p.yxz + 33.33 );
  return fract( ( p.xxy + p.yxx ) * p.zyx );
}
float worley( vec3 p, float f ) {
  p *= f;
  vec3 i = floor( p );
  vec3 r = fract( p );
  float d = 1.0;
  for ( int x = -1; x <= 1; x ++ ) for ( int y = -1; y <= 1; y ++ ) for ( int z = -1; z <= 1; z ++ ) {
    vec3 o = vec3( float( x ), float( y ), float( z ) );
    vec3 q = o + hash33( mod( i + o, f ) + 7.0 ) - r;
    d = min( d, dot( q, q ) );
  }
  return 1.0 - sqrt( d );
}
float grad( vec3 p, float f ) {
  p *= f;
  vec3 i = floor( p );
  vec3 r = fract( p );
  vec3 u = r * r * r * ( r * ( r * 6.0 - 15.0 ) + 10.0 );
  float v[ 8 ];
  for ( int k = 0; k < 8; k ++ ) {
    vec3 o = vec3( float( k & 1 ), float( ( k >> 1 ) & 1 ), float( ( k >> 2 ) & 1 ) );
    v[ k ] = dot( hash33( mod( i + o, f ) + 3.0 ) * 2.0 - 1.0, r - o );
  }
  return mix( mix( mix( v[0], v[1], u.x ), mix( v[2], v[3], u.x ), u.y ), mix( mix( v[4], v[5], u.x ), mix( v[6], v[7], u.x ), u.y ), u.z );
}
void main() {
  vec3 p = vec3( vUv, uZ );
  float g = 0.0;
  float a = 1.0;
  float f = 4.0;
  for ( int i = 0; i < 4; i ++ ) { g += a * grad( p, f ); a *= 0.55; f *= 2.0; }
  g = clamp( g * 0.75 + 0.5, 0.0, 1.0 );
  float w1 = worley( p, 4.0 );
  float w2 = worley( p, 8.0 );
  float w3 = worley( p, 16.0 );
  float wf = w1 * 0.625 + w2 * 0.25 + w3 * 0.125;
  // 柔和的起伏里嵌进一团团的疙瘩：积云的骨架
  float pw = clamp( ( g - ( wf - 1.0 ) * 0.9 ) / ( 1.0 - ( wf - 1.0 ) * 0.9 ), 0.0, 1.0 );
  gl_FragColor = vec4( pw, wf, w2 * 0.625 + w3 * 0.375, g );
}`;

const MARCH_FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;
varying vec2 vUv;
uniform sampler3D uNoise;
uniform vec3 uSun;
uniform vec3 uOff;   // 风吹过的距离（公里），z = 形状慢慢变
uniform float uCover;
uniform int uSteps;
#define TN( p ) textureLod( uNoise, p, 0.0 )
const float H0 = 1.15;
const float H1 = 2.75;
const float SIG = 60.0; // 一公里云的消光量（实测的积云在几十到一百多）
float remap( float v, float a, float b ) { return clamp( ( v - a ) / ( b - a ), 0.0, 1.0 ); }
float shape( vec3 p, bool fine ) {
  float hn = ( p.y - H0 ) / ( H1 - H0 );
  if ( hn < 0.0 || hn > 1.0 ) return 0.0;
  vec3 q = p + vec3( uOff.x, 0.0, uOff.y );
  // 哪一片有云：十来公里一片的大起伏
  float w = TN( vec3( q.x * 0.019, 0.37, q.z * 0.019 ) ).a * 0.6 + TN( vec3( q.x * 0.047, 0.71, q.z * 0.047 ) ).a * 0.4;
  float cov = clamp( uCover + ( w - 0.5 ) * 1.7, 0.0, 0.85 );
  cov *= smoothstep( 0.14, 0.4, cov ); // 云少的地方干脆没有云，不留一粒一粒的小白点
  if ( cov < 0.02 ) return 0.0;
  // 底平、顶鼓；云越多的地方长得越高
  float top = 0.3 + 0.7 * cov;
  float g = smoothstep( 0.0, 0.07, hn ) * ( 1.0 - smoothstep( top * 0.45, top, hn ) );
  vec4 n = TN( vec3( q.x, p.y * 1.15 + uOff.z, q.z ) * 0.27 );
  float d = remap( n.r * g, 1.0 - cov, 1.0 );
  // 骨架里太薄的地方先去掉：不然啃边以后大云四周剩一圈零零碎碎的小白点
  d = remap( d, 0.24, 1.0 ) * 1.2;
  // 再看左近半公里里有没有成片的云（噪声的粗一级）：四周都是空的，这一粒就是啃剩下的渣，不要
  if ( d > 0.0 ) d *= smoothstep( -0.07, 0.05, textureLod( uNoise, vec3( q.x, p.y * 1.15 + uOff.z, q.z ) * 0.27, 3.0 ).r - ( 1.0 - cov ) );
  if ( d <= 0.0 ) return 0.0;
  if ( fine ) {
    // 三级啃边：两三百米一个的大疙瘩（底边反过来成絮），上面再长近百米的，再长三四十米的。
    // 噪声的值都挤在中间一段，先拉开再用，否则啃下去的深浅差不多，边还是光的
    vec4 e = TN( vec3( q.x, p.y * 1.1 - uOff.z, q.z ) * 0.93 + 0.31 );
    float up = clamp( hn * 5.0, 0.0, 1.0 );
    float hf = smoothstep( 0.3, 0.8, mix( 1.0 - e.g, e.g, up ) );
    float hf2 = smoothstep( 0.3, 0.8, mix( 1.0, TN( q.zxy * 2.7 + 0.17 ).g, 0.35 + 0.65 * up ) );
    float hf3 = smoothstep( 0.3, 0.8, TN( q.yzx * 6.1 + 0.4 ).g );
    d = remap( d, ( 1.0 - hf ) * 0.3 + ( 1.0 - hf2 ) * 0.34 + ( 1.0 - hf3 ) * 0.14 + 0.045, 1.0 );
    d = min( 1.0, d * 2.4 ); // 积云的边是实的，不是一团越往外越淡的雾
  }
  return d;
}
void main() {
  float az = ( vUv.x - 0.5 ) * 6.28318530718;
  float y = max( vUv.y * vUv.y, 0.012 );
  float c = sqrt( max( 0.0, 1.0 - y * y ) );
  vec3 dir = vec3( cos( az ) * c, y, sin( az ) * c );
  float t0 = H0 / y;
  float t1 = min( H1 / y, t0 + 14.0 );
  // 云外大步走，碰到云退回一步改走小步
  float dtC = max( ( t1 - t0 ) / float( uSteps ), 0.05 );
  float dtF = max( dtC * 0.2, 0.014 );
  // 每个像素的起点错开一点，免得贴着地平线的长路程上一步一个台阶
  float jit = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
  float T = 1.0;
  vec3 L = vec3( 0.0 );
  float t = t0;
  int idle = 99;
  for ( int i = 0; i < 420; i ++ ) {
    if ( t > t1 ) break;
    if ( idle > 8 ) {
      if ( shape( dir * t, false ) > 0.0 ) { t = max( t - dtC, t0 ) + jit * dtF; idle = 0; }
      else t += dtC;
      continue;
    }
    vec3 p = dir * t;
    float d = shape( p, true );
    if ( d > 0.001 ) {
      idle = 0;
      float sig = d * SIG;
      // 朝太阳走几步，步子越走越大
      float od = 0.0;
      float s = 0.03;
      float at = 0.0;
      for ( int k = 0; k < 6; k ++ ) {
        at += s;
        od += shape( p + uSun * ( at - s * 0.5 ), k < 3 ) * s;
        s *= 1.7;
      }
      od *= SIG;
      float hn = ( p.y - H0 ) / ( H1 - H0 );
      float a = 1.0 - exp( - sig * dtF );
      vec3 li;
      li.r = exp( - od * 0.8 );
      li.g = 0.62 * exp( - od * 0.13 ) + 0.38 * exp( - od * 0.03 );
      li.b = 0.6 + 0.4 * smoothstep( 0.0, 0.6, hn ); // 云底也不黑：晒着的大地从下面反光上来
      L += T * a * li;
      T *= 1.0 - a;
      if ( T < 0.01 ) { T = 0.0; break; }
    } else idle ++;
    t += dtF;
  }
  // 更高处的卷云：薄薄几缕，垫在积云后面
  {
    vec2 q = dir.xz / y * 7.5 + uOff.xy * 1.6;
    vec2 r = vec2( q.x * 0.88 + q.y * 0.47, q.y * 0.88 - q.x * 0.47 );
    float n = TN( vec3( r.x * 0.011, 0.13, r.y * 0.045 ) ).a * 0.55 + TN( vec3( r.x * 0.03 + TN( vec3( r * 0.021, 0.9 ) ).a * 0.12, 0.55, r.y * 0.13 ) ).a * 0.3 + TN( vec3( r.x * 0.09, 0.83, r.y * 0.34 ) ).a * 0.15;
    float ci = smoothstep( 0.52, 0.8, n ) * 0.42 * smoothstep( 0.05, 0.25, y );
    L += T * ci * vec3( 0.25, 0.85, 1.0 );
    T *= 1.0 - ci;
  }
  gl_FragColor = vec4( L, 1.0 - T );
}`;

// 算云时每个像素的起点错开了一点，直接看是一层网点。这个错法在 3×3 的邻居里正好匀开，平均一下就没有了
const SMOOTH_FRAG = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tRaw;
uniform vec2 uTexel;
void main() {
  vec4 s = vec4( 0.0 );
  for ( int x = -1; x <= 1; x ++ ) for ( int y = -1; y <= 1; y ++ ) s += texture2D( tRaw, vUv + vec2( float( x ), float( y ) ) * uTexel );
  gl_FragColor = s / 9.0;
}`;

const VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

/** 画天空时查云图：把视线方向按风漂过的距离换算回算图那一刻的方向 */
export const CLOUD_LOOKUP = /* glsl */ `
uniform sampler2D uCloudA;
uniform sampler2D uCloudB;
uniform vec2 uDriftA;
uniform vec2 uDriftB;
uniform float uCloudMix;
uniform vec3 uCloudSun;
uniform highp sampler3D uCloudNoise;
/** 云图一个像素放到屏幕上有两三个像素宽，云边是糊的：画天空时再取一次噪声，把边啃出毛边、面上压出疙瘩（p 是云图上的方向，疙瘩跟着云走） */
vec4 cloudCrisp( vec4 cl, vec3 p ) {
  float f = smoothstep( 0.04, 0.2, p.y );
  if ( cl.a < 0.004 || f <= 0.0 ) return cl;
  float n = textureLod( uCloudNoise, p * 2.6, 0.0 ).b * 0.6 + textureLod( uCloudNoise, p.zxy * 8.3, 0.0 ).b * 0.4;
  float e = ( 1.0 - n ) * 0.62 * f * ( 1.0 - cl.a );
  float a = clamp( ( cl.a - e ) / ( 1.0 - e ), 0.0, 1.0 );
  return vec4( cl.rgb * ( a / cl.a ) * ( 1.0 + ( n - 0.5 ) * 0.4 * f ), a );
}
vec4 cloudAt( sampler2D m, vec2 drift, vec3 d ) {
  vec3 p = normalize( vec3( d.xz / d.y * ${HM.toFixed(2)} + drift, ${HM.toFixed(2)} ).xzy );
  return cloudCrisp( textureLod( m, vec2( atan( p.z, p.x ) / 6.28318530718 + 0.5, sqrt( p.y ) ), 0.0 ), p );
}
`;

export class Clouds {
  constructor(renderer, width = 5120, height = 1024) {
    this.renderer = renderer;
    this.size = [width, height];
    const mk = () => {
      const rt = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping });
      rt.texture.generateMipmaps = false;
      return rt;
    };
    this.raw = mk(); // 正在算的那张，算完抹平了再存进 a 或 b
    this.a = { rt: mk(), off: new THREE.Vector2() };
    this.b = { rt: mk(), off: new THREE.Vector2() };
    this.uniforms = {
      uCloudA: { value: this.a.rt.texture },
      uCloudB: { value: this.b.rt.texture },
      uDriftA: { value: new THREE.Vector2() },
      uDriftB: { value: new THREE.Vector2() },
      uCloudMix: { value: 0 },
      uCloudSun: { value: new THREE.Vector3(1, 1, 1) },
      uCloudNoise: { value: null },
    };
    this.noise = this._noise();
    this.uniforms.uCloudNoise.value = this.noise.texture;
    this.mat = new THREE.ShaderMaterial({
      name: 'YmyCloudMarch',
      vertexShader: VERT,
      fragmentShader: MARCH_FRAG,
      uniforms: { uNoise: { value: this.noise.texture }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uOff: { value: new THREE.Vector3() }, uCover: { value: 0.4 }, uSteps: { value: 64 } },
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.mat);
    this.smooth = new FullScreenQuad(
      new THREE.ShaderMaterial({ name: 'YmyCloudSmooth', vertexShader: VERT, fragmentShader: SMOOTH_FRAG, uniforms: { tRaw: { value: this.raw.texture }, uTexel: { value: new THREE.Vector2(1 / width, 1 / height) } }, depthTest: false, depthWrite: false }),
    );
    this.off = new THREE.Vector2(); // 风累计吹过的距离
    this.sun = new THREE.Vector3(0, 1, 0);
    this.cover = 0.4;
    this.age = 0;
    this.tile = -1; // 正在算第几块；-1 = 没在算
    this.fade = 0;
  }

  _noise() {
    const r = this.renderer;
    const rt = new THREE.WebGL3DRenderTarget(NOISE, NOISE, NOISE, { depthBuffer: false });
    const t = rt.texture;
    t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: NOISE_FRAG, uniforms: { uZ: { value: 0 } }, depthTest: false, depthWrite: false });
    const q = new FullScreenQuad(m);
    const prev = r.getRenderTarget();
    for (let z = 0; z < NOISE; z++) {
      m.uniforms.uZ.value = (z + 0.5) / NOISE;
      t.generateMipmaps = z === NOISE - 1; // 六十四层都画完了再生成粗级
      r.setRenderTarget(rt, z);
      q.render(r);
    }
    r.setRenderTarget(prev);
    q.dispose();
    m.dispose();
    return rt;
  }

  _begin(slot, steps) {
    const u = this.mat.uniforms;
    slot.off.copy(this.off);
    slot.sunY = this.sun.y;
    u.uOff.value.set(this.off.x, this.off.y, this.off.length() * 0.06);
    u.uSun.value.copy(this.sun);
    u.uCover.value = this.cover;
    u.uSteps.value = steps;
  }

  _finish(slot) {
    const r = this.renderer;
    const prev = r.getRenderTarget();
    r.setRenderTarget(slot.rt);
    this.smooth.render(r);
    r.setRenderTarget(prev);
  }

  _draw(i, nx, ny) {
    const r = this.renderer;
    const rt = this.raw;
    const [w, h] = this.size;
    const prev = r.getRenderTarget();
    const x0 = Math.floor(((i % nx) * w) / nx);
    const y0 = Math.floor((Math.floor(i / nx) * h) / ny);
    rt.scissorTest = true;
    rt.scissor.set(x0, y0, Math.ceil(w / nx), Math.ceil(h / ny));
    r.setRenderTarget(rt);
    this.quad.render(r);
    r.setRenderTarget(prev);
  }

  /** 当场算好一整张（启动、出图时用） */
  bakeNow(steps = 64) {
    this._begin(this.a, steps);
    for (let i = 0; i < 16; i++) this._draw(i, 4, 4); // 分几次画，免得慢的显卡一次画太久
    this._finish(this.a);
    this.tile = -1;
    this.fade = 0;
    this.age = 0;
    this._sync();
  }

  _sync() {
    const u = this.uniforms;
    u.uCloudA.value = this.a.rt.texture;
    u.uCloudB.value = this.b.rt.texture;
    u.uDriftA.value.subVectors(this.off, this.a.off);
    u.uDriftB.value.subVectors(this.off, this.b.off);
    u.uCloudMix.value = this.fade;
  }

  /** dt 是云的时间（时光倒流时放大几十倍、方向相反） */
  update(dt, real) {
    this.off.addScaledVector(WIND, dt);
    this.age += real;
    const drift = this.off.distanceTo(this.a.off);
    if (this.fade > 0) {
      this.fade += real / 2.5;
      if (this.fade >= 1) {
        const t = this.a;
        this.a = this.b;
        this.b = t;
        this.fade = 0;
        this.age = 0;
      }
    } else if (this.tile >= 0) {
      const [nx, ny] = TILES;
      this._draw(this.tile, nx, ny);
      if (++this.tile >= nx * ny) {
        this._finish(this.b);
        this.tile = -1;
        this.fade = 1e-3;
      }
    } else if (drift > 1.1 || Math.abs(this.sun.y - (this.a.sunY ?? this.sun.y)) > 0.03) {
      this._begin(this.b, 64);
      this.tile = 0;
    }
    this._sync();
  }
}
