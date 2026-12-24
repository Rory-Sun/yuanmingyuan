import * as THREE from 'three';
import { RNG } from '../lib/rng.js';
import { shared } from '../core/shared.js';
import { patchSurface } from './patch.js';
import { Brush } from './relief.js';

/**
 * 正大光明殿室内的材质（构件和史料见 world/jz/zdroom.js）。第一次切到中轴时才建。
 *
 * 光是单独算的：这间殿三面实墙，只有朝南一面是七间糊纸的隔扇，光全从那边漫进来 —— 每个像素对着七扇窗各算一次面光源，
 * 离窗近的地方亮、宝座那头暗，梁底、墙角、柱子背后自然有深有浅；当中两扇隔扇敞着，太阳从门里照进来，
 * 落在哪儿按太阳的方位、檐口的高低、廊柱的位置逐点去挡（窗纸上那一道道廊柱的影子也是这么来的）。
 * 反光也对着那排窗算：石头地面斜着看过去，映出来的就是南窗。
 */
const KAI = '"STKaiti","KaiTi","楷体","Kaiti SC","Noto Serif SC",serif';

const LIGHT = /* glsl */ `
uniform vec3 uZd;      // 殿正中地面的世界坐标
uniform vec3 uZdSun;   // 太阳方向
uniform vec3 uZdSunC;  // 阳光
uniform float uZdEye;  // 站在屋外往里看，屋里暗一截；进了屋是 1
// 离最近一根柱子的中线多远（正面八根柱）
float zdCol( float x ) {
  float a = abs( x );
  return min( min( abs( a - 2.625 ), abs( a - 7.425 ) ), min( abs( a - 12.225 ), abs( a - 16.625 ) ) );
}
// 门窗那一面墙上 (x, y) 这一点透不透光：x 分量是窗纸，y 分量是敞开的当中两扇。b 是糊开多少
vec2 zdOpen( vec2 h, float b ) {
  float bay = smoothstep( 0.3 - b, 0.3 + b, zdCol( h.x ) ) * ( 1.0 - smoothstep( 16.3 - b, 16.3 + b, abs( h.x ) ) );
  float up = 1.0 - smoothstep( 4.45 - b, 4.45 + b, h.y );
  float door = ( 1.0 - smoothstep( 1.16 - b, 1.16 + b, abs( h.x ) ) ) * up * smoothstep( -b, b + 0.02, h.y );
  return vec2( bay * up * smoothstep( 1.2 - b, 1.2 + b, h.y ) * ( 1.0 - door ), door );
}
// 太阳照不照得到这一点：被檐口、额枋、廊柱挡；屋里的点还得从敞开的门里穿进来
float zdSunAt( vec3 p, bool indoor ) {
  vec3 s = uZdSun;
  if ( s.z < 0.08 ) s = vec3( 0.0, 9.0, 0.08 ); // 太阳转到北面去了：照不进来
  float tE = ( 9.45 - p.z ) / s.z;
  float tC = ( 8.0 - p.z ) / s.z;
  float b = 0.012 + 0.006 * tC;
  float r = 1.0 - smoothstep( 5.75 - b * 3.0, 5.75 + b * 3.0, p.y + s.y * tE );
  float xC = abs( p.x + s.x * tC );
  float c = min( zdCol( xC ), abs( xC - 18.225 ) );
  r *= smoothstep( 0.26 - b, 0.26 + b, c ) * ( 1.0 - smoothstep( 4.72 - b, 4.72 + b, p.y + s.y * tC ) );
  if ( indoor ) {
    float tD = ( 6.35 - p.z ) / s.z;
    r *= step( 0.0, tD );
    float bD = 0.008 + 0.006 * tD;
    r *= ( 1.0 - smoothstep( 1.18 - bD, 1.18 + bD, abs( p.x + s.x * tD ) ) ) * ( 1.0 - smoothstep( 4.45 - bD, 4.45 + bD, p.y + s.y * tD ) );
  }
  return r;
}
// 从那排窗子漫进来的光，加上屋里来回反射的一点底光
vec3 zdIrr( vec3 p, vec3 n ) {
  float e = 0.0;
  for ( int i = 0; i < 7; i ++ ) {
    float k = float( i ) - 3.0;
    vec3 l = vec3( k * 4.86, 2.8, 6.5 ) - p;
    float d2 = dot( l, l );
    float inv = inversesqrt( d2 );
    float c = max( ( dot( n, l ) * inv + 0.12 ) / 1.12, 0.0 );
    e += ( i == 3 ? 24.0 : 14.0 ) * c * max( l.z * inv, 0.0 ) / ( d2 + 4.0 );
  }
  e *= 1.0 - 0.6 * max( - n.y, 0.0 ); // 天花主要靠地面反上去的光
  e *= mix( 0.55, 1.25, smoothstep( -6.5, 5.0, p.z ) ); // 只有南面一排矮窗，越往北越照不到
  float deep = smoothstep( -9.5, 6.0, p.z );
  float amb = mix( 0.155, 0.26, deep ) * ( 1.0 + 0.45 * max( - n.y, 0.0 ) * deep + 0.18 * n.z );
  e *= mix( 0.7, 1.0, smoothstep( -9.4, -5.4, p.z ) ); // 凹进去的那一间，两边的窗照不全
  // 墙：一排矮窗，光从檐底下斜着进来，先落在地上和墙的下半截；两头的山墙离窗越远越暗
  float wall = 1.0 - abs( n.y );
  float dim = mix( 1.0, mix( 0.46, 1.0, smoothstep( -6.5, 4.0, p.z ) ), wall * abs( n.x ) * smoothstep( 14.0, 16.0, abs( p.x ) ) ) * ( 1.0 - 0.22 * wall * smoothstep( 2.4, 6.2, p.y ) );
  e *= dim;
  amb *= dim;
  return vec3( 1.0, 0.97, 0.91 ) * e * 2.1 + vec3( 1.0, 0.94, 0.86 ) * amb * 0.8;
}
// 贴着大件的地方压暗：地平、台阶、长案、柱脚、花瓶。家具不投影子（全场的阴影图照不进屋里），不压就都像浮着
float zdAO( vec3 p, vec3 n ) {
  float up = abs( n.y );
  float dW = p.z < - 6.3 ? min( 5.99 - abs( p.x ), p.z + 9.39 ) : min( 16.42 - abs( p.x ), abs( p.x ) > 6.0 ? p.z + 6.19 : 9.0 );
  float top = p.z < - 6.3 ? 5.5 : 6.1;
  float a = 1.0 - 0.45 * exp( - max( p.y, 0.0 ) / 0.3 ) * ( 1.0 - up );
  a *= 1.0 - 0.45 * exp( - max( top - p.y, 0.0 ) / 0.6 ) * ( 1.0 - up );
  a *= 1.0 - 0.55 * exp( - max( dW, 0.0 ) / 0.45 ) * up;
  float ax = abs( p.x );
  float az = abs( p.z );
  if ( p.y < 0.03 ) {
    // 地面：离地平和三道台阶多远；往北一侧的影子拖得长（光从南来）
    float d1 = length( max( vec2( ax - 2.55, p.z + 5.05 ), 0.0 ) );
    float d2 = length( max( vec2( abs( ax - 1.72 * step( 0.86, ax ) ) - 0.55, abs( p.z + 4.45 ) - 0.65 ), 0.0 ) );
    a *= 1.0 - 0.72 * exp( - d1 / 0.5 );
    a *= 1.0 - 0.72 * exp( - d2 / 0.22 );
    // 柱脚
    vec2 c1 = vec2( min( abs( ax - 2.92 ), abs( ax - 5.93 ) ), p.z + 6.31 );
    c1.y *= c1.y < 0.0 ? 0.5 : 1.0;
    a *= 1.0 - 0.6 * exp( - max( length( c1 ) - 0.42, 0.0 ) / 0.3 );
    vec2 c2 = vec2( zdCol( p.x ), min( abs( az - 6.3 ), 9.0 ) );
    a *= 1.0 - 0.45 * exp( - max( length( c2 ) - 0.4, 0.0 ) / 0.25 ) * step( - 5.0, p.z + step( 6.0, ax ) * 9.0 );
  }
  // 两边的长案：案子底下、案子后面的墙根
  float tb = max( max( 15.52 - ax, az - 4.38 ), p.y - 0.84 );
  a *= 1.0 - 0.68 * ( 1.0 - smoothstep( - 0.3, 0.32, tb ) ) * step( p.y, 0.9 );
  // 花瓶在墙上、案上的软影
  vec2 v = vec2( az - 3.55, p.y - 1.45 );
  a *= 1.0 - 0.4 * exp( - v.x * v.x / 0.09 - v.y * v.y / 0.3 ) * step( 16.35, ax );
  a *= 1.0 - 0.55 * exp( - ( v.x * v.x + ( ax - 15.98 ) * ( ax - 15.98 ) ) / 0.06 ) * up * step( abs( p.y - 0.885 ), 0.02 );
  // 屏风后面的墙
  a *= 1.0 - 0.5 * ( 1.0 - smoothstep( - 0.25, 0.35, max( ax - 2.0, p.y - 3.5 ) ) ) * step( p.z, -9.3 );
  return a;
}
// 顺着反射的方向看过去是什么
vec3 zdEnv( vec3 p, vec3 r, float rough ) {
  vec3 c = mix( vec3( 0.16, 0.15, 0.13 ), vec3( 0.27, 0.25, 0.21 ), smoothstep( -0.4, 0.5, r.y ) );
  if ( r.z > 0.03 ) {
    float t = ( 6.25 - p.z ) / r.z;
    vec3 h = p + r * t;
    float b = 0.03 + rough * min( t, 14.0 ) * 0.45;
    vec2 o = zdOpen( h.xy, b ) * smoothstep( 0.05, 0.5, 6.25 - p.z );
    vec3 dim = h.y > 6.1 ? vec3( 0.16, 0.15, 0.12 ) : vec3( 0.13, 0.08, 0.06 );
    c = dim + vec3( 1.5, 1.42, 1.24 ) * o.x + vec3( 2.6, 2.7, 2.7 ) * o.y;
  }
  return c;
}
`;

/** 站在屋外往里看是 0.45，人进了屋（瞳孔放大）到 1。app.js 每帧给 */
export const zdEye = { value: 1 };

const canvas = (w, h) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext('2d', { willReadFrequently: true })];
};
const texture = (cv, repeat = false) => {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  return t;
};
/** 给一张画铺一层细颗粒（绢、纸的纹），免得一片纯色 */
function grain(g, w, h, k, rng, weave = 0) {
  const im = g.getImageData(0, 0, w, h);
  const d = im.data;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const n = (rng.next() - 0.5) * k + weave * ((x & 1) + (y & 1) - 1);
      d[i] += n;
      d[i + 1] += n;
      d[i + 2] += n;
    }
  }
  g.putImageData(im, 0, 0);
}

/** 地面：两种灰的大理石，方格相间（一张图管 2 × 2 块） */
function floorMap() {
  const S = 1024;
  const [cv, g] = canvas(S, S);
  const R = new RNG(411);
  const H = S / 2;
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const dark = (i + j) % 2;
      g.save();
      g.beginPath();
      g.rect(i * H, j * H, H, H);
      g.clip();
      g.fillStyle = dark ? '#777a77' : '#96958e';
      g.fillRect(i * H, j * H, H, H);
      // 云状的深浅和细的石筋
      for (let k = 0; k < 40; k++) {
        const x = (i + R.next()) * H;
        const y = (j + R.next()) * H;
        const r = R.range(30, 150);
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const c = R.chance(0.5) ? '255,255,250' : '24,28,30';
        gr.addColorStop(0, `rgba(${c},${R.range(0.03, 0.09)})`);
        gr.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = gr;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let k = 0; k < 11; k++) {
        g.strokeStyle = dark ? `rgba(188,190,184,${R.range(0.1, 0.45)})` : `rgba(66,70,72,${R.range(0.1, 0.4)})`;
        g.lineWidth = R.range(0.6, 2.2);
        g.beginPath();
        let x = (i + R.next()) * H;
        let y = (j + R.next()) * H;
        let a = R.range(0, 6.28);
        g.moveTo(x, y);
        for (let q = 0; q < 24; q++) {
          a += R.range(-0.5, 0.5);
          x += Math.cos(a) * 16;
          y += Math.sin(a) * 16;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      g.restore();
    }
  }
  g.strokeStyle = 'rgba(38,36,33,0.8)';
  g.lineWidth = 3.5;
  for (const t of [0, H, S]) {
    g.beginPath();
    g.moveTo(t, 0);
    g.lineTo(t, S);
    g.moveTo(0, t);
    g.lineTo(S, t);
    g.stroke();
  }
  grain(g, S, S, 7, R);
  return texture(cv, true);
}

/** 天花的一格：方格里套八边、八边里套圆光（Barrow："画着圆、方和多边形"），圆光里一朵宝相花；颜色照清官式的青绿 */
function ceilMap() {
  const S = 512;
  const [cv, g] = canvas(S, S);
  const c = S / 2;
  const gold = '#c9a24c';
  g.fillStyle = '#2f6b52';
  g.fillRect(0, 0, S, S);
  const poly = (r, n, a0) => {
    g.beginPath();
    for (let i = 0; i < n; i++) g.lineTo(c + r * Math.cos(a0 + (i / n) * 6.2832), c + r * Math.sin(a0 + (i / n) * 6.2832));
    g.closePath();
  };
  // 四角的岔角云
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    g.save();
    g.translate(c + sx * 196, c + sy * 196);
    g.scale(sx, sy);
    for (const [x, y, r, col] of [[14, 14, 30, '#cfe0d4'], [-16, 20, 20, '#8fb8a6'], [20, -16, 20, '#8fb8a6'], [14, 14, 19, '#b8503c'], [-16, 20, 11, '#e2c98a'], [20, -16, 11, '#e2c98a']]) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x, y, r, 0, 6.2832);
      g.fill();
      g.strokeStyle = gold;
      g.lineWidth = 2.5;
      g.stroke();
    }
    g.restore();
  }
  const o8 = Math.PI / 8;
  poly(216, 8, o8);
  g.fillStyle = '#8c3326';
  g.fill();
  g.strokeStyle = gold;
  g.lineWidth = 7;
  g.stroke();
  poly(194, 8, o8);
  g.fillStyle = '#28517e';
  g.fill();
  g.lineWidth = 4;
  g.stroke();
  const ring = (r, f, w) => {
    g.beginPath();
    g.arc(c, c, r, 0, 6.2832);
    if (f) {
      g.fillStyle = f;
      g.fill();
    }
    g.lineWidth = w;
    g.stroke();
  };
  ring(170, '#dcd3b0', 6);
  ring(152, '#2c5f86', 5);
  // 宝相花：三层花瓣，由外到里退晕
  const petals = (n, r0, r1, w, cols, off) => {
    for (let i = 0; i < n; i++) {
      g.save();
      g.translate(c, c);
      g.rotate(((i + off) / n) * 6.2832);
      cols.forEach((col, k) => {
        const s = 1 - k * 0.27;
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(r0, 0);
        g.bezierCurveTo(r0 + (r1 - r0) * 0.3, w * s, r0 + (r1 - r0) * 0.85 * s, w * 0.9 * s, r0 + (r1 - r0) * s, 0);
        g.bezierCurveTo(r0 + (r1 - r0) * 0.85 * s, -w * 0.9 * s, r0 + (r1 - r0) * 0.3, -w * s, r0, 0);
        g.fill();
        if (!k) {
          g.strokeStyle = gold;
          g.lineWidth = 3;
          g.stroke();
        }
      });
      g.restore();
    }
  };
  petals(8, 40, 142, 44, ['#e8e2cc', '#5f9a7a', '#2c6a4e'], 0.5);
  petals(8, 26, 112, 34, ['#f0dcc4', '#cf6f55', '#96301f'], 0);
  petals(8, 8, 66, 22, ['#efe6cf', '#5d8fbb', '#24507e'], 0.5);
  g.strokeStyle = gold;
  ring(22, gold, 2);
  const R = new RNG(77);
  // 旧了：烟气熏得略暗，一处深一处浅
  g.fillStyle = 'rgba(48,36,22,0.16)';
  g.fillRect(0, 0, S, S);
  grain(g, S, S, 12, R);
  return texture(cv, true);
}

/** 大梁底面：青绿地上一朵朵团花（借天花圆光里那一朵），两边一道金线。一张图是顺着梁的一个循环 */
function beamMap(ceil) {
  const [cv, g] = canvas(1024, 512);
  g.fillStyle = '#2f6b52';
  g.fillRect(0, 0, 1024, 512);
  for (const x of [256, 768]) {
    g.save();
    g.beginPath();
    g.arc(x, 256, 150, 0, 6.2832);
    g.clip();
    g.translate(x, 256);
    g.rotate(x > 500 ? 0.39 : 0);
    g.drawImage(ceil, 256 - 172, 256 - 172, 344, 344, -152, -152, 304, 304);
    g.restore();
  }
  g.fillStyle = '#b9984a';
  for (const y of [20, 474]) g.fillRect(0, y, 1024, 18);
  g.fillStyle = '#c6cbb8';
  for (const y of [48, 456]) g.fillRect(0, y, 1024, 8);
  grain(g, 1024, 512, 12, new RNG(5));
  return texture(cv, true);
}

/**
 * 隔扇的棂花衬着窗纸，和外面那一面一样是斜方格的菱花（双交四椀）。白 = 纸，暗 = 棂条；一张图是一个循环（一扇横着六个，高 13 公分）
 */
function latticeMap() {
  const W = 512;
  const H = 384;
  const [cv, g] = canvas(W, H);
  const R = new RNG(903);
  g.fillStyle = '#f2ead8';
  g.fillRect(0, 0, W, H);
  // 纸的筋
  for (let i = 0; i < 420; i++) {
    g.strokeStyle = R.chance(0.6) ? 'rgba(255,252,240,0.5)' : 'rgba(196,176,136,0.35)';
    g.lineWidth = R.range(0.5, 1.6);
    const x = R.range(0, W);
    const y = R.range(0, H);
    const a = R.range(0, 6.28);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * R.range(10, 46), y + Math.sin(a) * R.range(10, 46));
    g.stroke();
  }
  const each = (fn) => {
    for (let i = -1; i <= 2; i++) for (let j = -1; j <= 2; j++) for (const o of [0, 0.5]) fn((i + o) * W, (j + o) * H);
  };
  // 一个交点：一朵菱形的四瓣小花；棂条走斜线
  const node = (x, y, grow, col) => {
    g.fillStyle = col;
    g.strokeStyle = col;
    const [a, b] = [W * 0.235 + grow, H * 0.235 + grow];
    g.beginPath();
    for (const [p, q] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      // 四条边各往里收一点，合起来是四瓣
      const [x0, y0, x1, y1] = p * q > 0 ? [p * a, 0, 0, q * b] : [0, q * b, p * a, 0];
      if (p === 1 && q === 1) g.moveTo(x + x0, y + y0);
      g.quadraticCurveTo(x + (x0 + x1) * 0.36, y + (y0 + y1) * 0.36, x + x1, y + y1);
    }
    g.closePath();
    g.fill();
    g.lineWidth = 50 + grow * 2;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(x - W / 2, y - (s * H) / 2);
      g.lineTo(x + W / 2, y + (s * H) / 2);
      g.stroke();
    }
  };
  each((x, y) => node(x, y, 12, 'rgba(140,100,60,0.22)')); // 棂条在纸上先有一圈虚影
  each((x, y) => node(x, y, 0, '#3a1f14'));
  each((x, y) => {
    g.fillStyle = '#2c160e';
    g.beginPath();
    g.arc(x, y, 24, 0, 6.2832);
    g.fill();
  });
  return texture(cv, true);
}

/** 墙面：裱的白纸，印着极淡的卷草（做法没有记载，推定） */
function wallMap() {
  const S = 512;
  const [cv, g] = canvas(S, S);
  const R = new RNG(55);
  g.fillStyle = '#d3d0c6';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const x = (i + (j % 2) * 0.5) * 128 + 32;
      const y = j * 128 + 64;
      for (const ox of [0, -S]) {
        g.strokeStyle = 'rgba(228,223,210,0.42)';
        g.lineWidth = 3;
        for (const s of [-1, 1]) {
          g.beginPath();
          for (let k = 0; k <= 30; k++) {
            const t = k / 30;
            const a = s * (0.4 + t * 6.6);
            const r = 34 * (1 - 0.8 * t);
            g.lineTo(x + ox + s * 22 + Math.cos(a) * r * s, y + Math.sin(a) * r);
          }
          g.stroke();
        }
        g.fillStyle = 'rgba(228,223,210,0.4)';
        for (let k = 0; k < 6; k++) {
          g.beginPath();
          g.ellipse(x + ox + Math.cos(k * 1.047) * 9, y + Math.sin(k * 1.047) * 9, 8, 4.5, k * 1.047, 0, 6.2832);
          g.fill();
        }
      }
    }
  }
  grain(g, S, S, 6, R);
  return texture(cv, true);
}

/**
 * 屏风、宝座、地平上的满雕（Barrow：全是木头，"雕工极细"；版画上是一板一板的卷草）。
 * 画成高度图，再算出法线和凹处的暗。图上：A 高条板、B 方板、C 横条、D 屏风顶上的弧形帽
 */
export const CARVE = { A: [0, 0, 512, 1624], B: [528, 0, 496, 496], C: [528, 512, 496, 166], D: [528, 696, 496, 248] };
function carveMaps() {
  const W = 1024;
  const H = 1648;
  const PPM = 853;
  const [cv, g] = canvas(W, H);
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  const rng = new RNG(6061);
  const b = new Brush(g, rng);
  const tile = ([x, y, w, h], fn) => {
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y + h);
    g.scale(PPM, -PPM);
    fn(w / PPM, h / PPM);
    g.restore();
  };
  // 左右对称地画
  const both = (w, fn) => {
    fn(1);
    g.save();
    g.translate(w, 0);
    g.scale(-1, 1);
    fn(-1);
    g.restore();
  };
  const fill = (w, h, n, m) => {
    for (let i = 0; i < n; i++) {
      const x = rng.range(m, w - m);
      const y = rng.range(m, h - m);
      if (rng.chance(0.6)) b.leaf(x, y, rng.range(0, 6.28), rng.range(0.035, 0.06), rng.range(0.012, 0.02), rng.range(0.3, 0.46), rng.range(-0.6, 0.6));
      else b.volute(x, y, rng.range(0.014, 0.024), rng.range(0, 6.28), rng.chance(0.5) ? 1 : -1, 1.3, 0.005, 0.44);
    }
  };
  tile(CARVE.A, (w, h) => {
    both(w, () => fill(w / 2 + 0.02, h, 210, 0.03));
    const n = 5;
    for (let k = 0; k < n; k++) {
      const y = (h * (k + 0.5)) / n;
      const f = k % 2 ? -1 : 1;
      both(w, () => {
        b.volute(w * 0.24, y + f * 0.07, 0.088, f * 0.5, f, 1.7, 0.0125, 0.9);
        b.acanthus(w * 0.5, y - f * 0.13, Math.PI - f * 0.5, 0.2, 0.13, 0.82, f * 0.45, 4);
        b.acanthus(w * 0.36, y - f * 0.02, Math.PI / 2 + f * 2.2, 0.13, 0.09, 0.78, -f * 0.5, 3);
        b.volute(w * 0.17, y - f * 0.1, 0.045, 2, -f, 1.5, 0.009, 0.8);
        b.leaf(w * 0.12, y + f * 0.02, f * 2.2, 0.075, 0.022, 0.75, 0.4);
      });
      b.rosette(w / 2, y, 0.075, 9, 1);
      b.rosette(w / 2, y, 0.036, 6, 1);
    }
    b.ridge(Array.from({ length: 60 }, (_, i) => [w / 2 + 0.012 * Math.sin(i * 0.55), 0.03 + (i / 59) * (h - 0.06)]), 0.011, 0.011, 0.7, 0.7, 4);
    b.frame(0.012, 0.012, w - 0.012, h - 0.012, 0.011, 0.9);
  });
  tile(CARVE.B, (w, h) => {
    both(w, () => fill(w / 2 + 0.02, h, 70, 0.03));
    both(w, () => {
      for (const f of [-1, 1]) {
        b.volute(w * 0.21, h / 2 + f * 0.15, 0.075, f * 2.1, -f, 1.7, 0.0115, 0.9);
        b.acanthus(w * 0.44, h / 2 + f * 0.05, Math.PI - f * 0.95, 0.2, 0.12, 0.82, -f * 0.4, 4);
      }
    });
    b.rosette(w / 2, h / 2, 0.11, 10, 1);
    b.rosette(w / 2, h / 2, 0.055, 7, 1);
    b.frame(0.012, 0.012, w - 0.012, h - 0.012, 0.011, 0.9);
  });
  tile(CARVE.C, (w, h) => {
    const pts = Array.from({ length: 80 }, (_, i) => [(i / 79) * w, h / 2 + 0.028 * Math.sin((i / 79) * Math.PI * 6)]);
    b.rinceau(pts, 0.085, 0.95);
    fill(w, h, 40, 0.015);
    for (const y of [0.01, h - 0.01]) b.ridge([[0, y], [w, y]], 0.009, 0.009, 0.9, 0.9, 4);
  });
  tile(CARVE.D, (w, h) => {
    both(w, () => fill(w / 2 + 0.02, h, 60, 0.02));
    both(w, () => {
      b.volute(w * 0.3, h * 0.42, 0.08, 1, 1, 1.7, 0.0115, 0.9);
      b.acanthus(w * 0.46, h * 0.2, Math.PI - 0.6, 0.2, 0.12, 0.85, 0.5, 4);
      b.volute(w * 0.12, h * 0.24, 0.05, 2, -1, 1.5, 0.009, 0.85);
    });
    b.rosette(w / 2, h * 0.52, 0.095, 9, 1);
  });

  const px = g.getImageData(0, 0, W, H).data;
  const n = W * H;
  let h = new Float32Array(n);
  for (let i = 0; i < n; i++) h[i] = px[i * 4] / 255;
  const blur = (src, r) => {
    let a = src;
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1]]) {
      const o = new Float32Array(n);
      const step = dx || W;
      const len = dx ? W : H;
      const lines = dx ? H : W;
      const lstep = dx ? W : 1;
      for (let l = 0; l < lines; l++) {
        const s0 = l * lstep;
        let acc = 0;
        for (let k = -r; k <= r; k++) acc += a[s0 + Math.min(len - 1, Math.max(0, k)) * step];
        for (let k = 0; k < len; k++) {
          o[s0 + k * step] = acc / (2 * r + 1);
          acc += a[s0 + Math.min(len - 1, k + r + 1) * step] - a[s0 + Math.max(0, k - r) * step];
        }
      }
      a = o;
    }
    return a;
  };
  h = blur(h, 1);
  const wide = blur(h, 9);
  const nrm = new Uint8Array(n * 4);
  const col = new Uint8ClampedArray(n * 4);
  const K = 0.02 * PPM; // 雕得最高处两厘米
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const dx = (h[y * W + Math.min(W - 1, x + 1)] - h[y * W + Math.max(0, x - 1)]) * 0.5 * K;
      const dy = (h[Math.max(0, y - 1) * W + x] - h[Math.min(H - 1, y + 1) * W + x]) * 0.5 * K;
      const l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const j = ((H - 1 - y) * W + x) * 4;
      nrm[j] = (-dx * l * 0.5 + 0.5) * 255;
      nrm[j + 1] = (-dy * l * 0.5 + 0.5) * 255;
      nrm[j + 2] = (l * 0.5 + 0.5) * 255;
      nrm[j + 3] = 255;
      // 深色的硬木：凹处积着暗，凸处磨得发亮
      const ao = Math.min(1, Math.max(0.24, 0.68 + (h[i] - wide[i]) * 1.15));
      const hi = 0.82 + 0.26 * h[i];
      col[i * 4] = 124 * ao * hi;
      col[i * 4 + 1] = 91 * ao * hi;
      col[i * 4 + 2] = 62 * ao * hi;
      col[i * 4 + 3] = 255;
    }
  }
  g.putImageData(new ImageData(col, W, H), 0, 0);
  const nt = new THREE.DataTexture(nrm, W, H, THREE.RGBAFormat);
  nt.magFilter = THREE.LinearFilter;
  nt.minFilter = THREE.LinearMipmapLinearFilter;
  nt.generateMipmaps = true;
  nt.anisotropy = 8;
  nt.needsUpdate = true;
  return { map: texture(cv), normalMap: nt };
}
/** CARVE 里的一格 → 贴图坐标 [u0, v0, u1, v1] */
export const carveUv = ([x, y, w, h]) => [(x + 3) / 1024, 1 - (y + h - 3) / 1648, (x + w - 3) / 1024, 1 - (y + 3) / 1648];

/** 匾、斗方、对联。字是楷体排的，不是摹的御笔 */
export const TEXTS = { plaque: [0, 0, 1024, 320], fu: [0, 336, 512, 512], couplets: 1040, couplet: [240, 1024] };
function textMap() {
  const [cv, g] = canvas(2048, 1024);
  const R = new RNG(12);
  g.fillStyle = '#0d0b0a';
  g.fillRect(0, 0, 2048, 1024);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const gold = (x0, y0, x1, y1) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, '#e6c468');
    gr.addColorStop(0.5, '#c99c3e');
    gr.addColorStop(1, '#dcb455');
    return gr;
  };
  // 匾：黑地金字（Alexander 手记："the field sable & the letters or"），从右往左念
  g.fillStyle = gold(0, 0, 1024, 320);
  g.font = `bold 226px ${KAI}`;
  '明光大正'.split('').forEach((c, i) => g.fillText(c, 512 + (i - 1.5) * 238, 168));
  // 斗方：红纸墨书"福"，洒金（颜色推定：版画上只看得出一个菱形）
  g.save();
  g.beginPath();
  g.rect(0, 336, 512, 512);
  g.clip();
  g.fillStyle = '#9c2417';
  g.fillRect(0, 336, 512, 512);
  for (let i = 0; i < 700; i++) {
    g.fillStyle = `rgba(222,178,84,${R.range(0.2, 0.8)})`;
    g.fillRect(R.range(0, 512), R.range(336, 848), R.range(1, 5), R.range(1, 4));
  }
  g.strokeStyle = '#d8ae55';
  g.lineWidth = 9;
  g.strokeRect(16, 352, 480, 480);
  g.lineWidth = 3;
  g.strokeRect(34, 370, 444, 444);
  g.translate(256, 592);
  g.rotate(-Math.PI / 4); // 整张斜着挂，字还是正的
  g.fillStyle = '#17100c';
  g.font = `bold 270px ${KAI}`;
  g.fillText('福', 0, 8);
  g.restore();
  // 两副对联
  ['心天之心而宵衣旰食', '樂民之樂以和性怡情', '遹求寧觀成無遠弗屆', '以對時育物有那其居'].forEach((s, k) => {
    const x = TEXTS.couplets + k * 250;
    g.fillStyle = '#100c0a';
    g.fillRect(x, 0, 240, 1024);
    g.strokeStyle = '#c99c3e';
    g.lineWidth = 6;
    g.strokeRect(10, 0, 0, 0);
    g.strokeRect(x + 12, 12, 216, 1000);
    g.lineWidth = 2;
    g.strokeRect(x + 24, 24, 192, 976);
    g.fillStyle = gold(x, 0, x + 240, 1024);
    g.font = `bold 96px ${KAI}`;
    s.split('').forEach((c, i) => g.fillText(c, x + 120, 76 + i * 109));
  });
  return texture(cv);
}

const WUYI = `周公曰嗚呼君子所其無逸先知稼穡之艱難乃逸則知小人之依相小人厥父母勤勞稼穡厥子乃不知稼穡之艱難乃逸乃諺既誕否則侮厥父母曰昔之人無聞知
周公曰嗚呼我聞曰昔在殷王中宗嚴恭寅畏天命自度治民祗懼不敢荒寧肆中宗之享國七十有五年其在高宗時舊勞于外爰暨小人作其即位乃或亮陰三年不言其惟不言言乃雍不敢荒寧嘉靖殷邦至于小大無時或怨肆高宗之享國五十有九年其在祖甲不義惟王舊為小人作其即位爰知小人之依能保惠于庶民不敢侮鰥寡肆祖甲之享國三十有三年自時厥後立王生則逸生則逸不知稼穡之艱難不聞小人之勞惟耽樂之從自時厥後亦罔或克壽或十年或七八年或五六年或四三年
周公曰嗚呼厥亦惟我周太王王季克自抑畏文王卑服即康功田功徽柔懿恭懷保小民惠鮮鰥寡自朝至于日中昃不遑暇食用咸和萬民文王不敢盤于遊田以庶邦惟正之供文王受命惟中身厥享國五十年
周公曰嗚呼繼自今嗣王則其無淫于觀于逸于遊于田以萬民惟正之供無皇曰今日耽樂乃非民攸訓非天攸若時人丕則有愆無若殷王受之迷亂酗于酒德哉
周公曰嗚呼我聞曰古之人猶胥訓告胥保惠胥教誨民無或胥譸張為幻此厥不聽人乃訓之乃變亂先王之正刑至于小大民否則厥心違怨否則厥口詛祝
周公曰嗚呼自殷王中宗及高宗及祖甲及我周文王茲四人迪哲厥或告之曰小人怨汝詈汝則皇自敬德厥愆曰朕之愆允若時不啻不敢含怒此厥不聽人乃或譸張為幻曰小人怨汝詈汝則信之則若時不永念厥辟不寬綽厥心亂罰無罪殺無辜怨有同是叢于厥身
周公曰嗚呼嗣王其監于茲`;

/** 东壁《周书·无逸》（上半张）、西壁《豳风图》（下半张）。画面是照《诗经·豳风·七月》的农事自拟的，原画什么样没有查到 */
function wallArtMap() {
  const W = 2048;
  const H = 1200;
  const SKY = H - 880; // 画面上头多出来的天
  const [cv, g] = canvas(W, H * 2);
  const R = new RNG(1762);
  // ---- 无逸：米色绢，竖行，从右往左 ----
  const silk = (y, a, b) => {
    const gr = g.createLinearGradient(0, y, 0, y + H);
    gr.addColorStop(0, a);
    gr.addColorStop(1, b);
    g.fillStyle = gr;
    g.fillRect(0, y, W, H);
  };
  silk(0, '#d9c9a0', '#cfbd92');
  g.fillStyle = '#1b1512';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const rows = 19;
  const text = WUYI.replace(/\s/g, '');
  const cols = Math.ceil(text.length / rows);
  const dx = (W - 150) / (cols + 1);
  const dy = (H - 90) / rows;
  g.font = `bold ${Math.round(Math.min(dx, dy) * 0.94)}px ${KAI}`;
  text.split('').forEach((c, i) => {
    const x = W - 75 - (Math.floor(i / rows) + 0.5) * dx;
    g.fillText(c, x + R.range(-1, 1), 45 + ((i % rows) + 0.5) * dy + R.range(-1, 1));
  });
  // 末尾两方印
  for (const k of [0, 1]) {
    g.fillStyle = '#a02a1c';
    g.fillRect(62, H - 200 + k * 76, 58, 58);
    g.fillStyle = '#d9c9a0';
    for (let i = 0; i < 4; i++) g.fillRect(70 + (i % 2) * 24, H - 192 + k * 76 + Math.floor(i / 2) * 24, 17, 4), g.fillRect(77 + (i % 2) * 24, H - 192 + k * 76 + Math.floor(i / 2) * 24, 4, 18);
  }

  // ---- 豳风图：一片山村，从右往左四时的农事 ----
  g.save();
  g.translate(0, H);
  g.beginPath();
  g.rect(0, 0, W, H);
  g.clip();
  silk(0, '#cdbb90', '#c2ae7e');
  g.translate(0, SKY);
  const ridge = (y0, amp, seed, top, bot, a) => {
    const q = new RNG(seed);
    const ph = [q.range(0, 6), q.range(0, 6), q.range(0, 6)];
    const f = (x) => y0 - amp * (0.5 * Math.sin(x * 0.0031 + ph[0]) + 0.3 * Math.sin(x * 0.0083 + ph[1]) + 0.12 * Math.sin(x * 0.021 + ph[2]) + 0.2 * Math.max(0, Math.sin(x * 0.0047 + ph[1])) ** 3 * 3);
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 6) g.lineTo(x, f(x) + q.range(-2, 2));
    g.lineTo(W, H);
    const gr = g.createLinearGradient(0, y0 - amp * 1.3, 0, y0 + amp * 1.1);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bot);
    g.globalAlpha = a;
    g.fillStyle = gr;
    g.fill();
    // 皴：顺着山势往下的短线
    g.strokeStyle = 'rgba(44,52,48,0.32)';
    g.lineWidth = 1.4;
    for (let i = 0; i < 420; i++) {
      const x = q.range(0, W);
      const y = f(x) + q.range(4, amp * 0.9);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + q.range(-6, 6), y + 8, x + q.range(-14, 14), y + q.range(12, 26));
      g.stroke();
    }
    g.globalAlpha = 1;
    return f;
  };
  ridge(20, 190, 31, '#8fa5a0', '#cbbb91', 0.5);
  ridge(250, 150, 5, '#5f8a92', '#c9b98f', 0.75);
  ridge(330, 120, 9, '#3f7560', '#b9b07e', 0.85);
  const near = ridge(470, 90, 14, '#6d8450', '#bfae78', 0.95);
  // 田：一块块斜的格子
  for (let i = 0; i < 17; i++) {
    for (let j = 0; j < 4; j++) {
      const x = i * 128 + j * 34 - 40 + R.range(-8, 8);
      const y = 560 + j * 78;
      const s = 0.8 + j * 0.14;
      g.fillStyle = ['#8f9a4e', '#a9a055', '#7c8c48', '#bba862', '#93a35a'][R.int(0, 4)];
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 116 * s, y - 8);
      g.lineTo(x + 132 * s, y + 62 * s);
      g.lineTo(x + 10, y + 70 * s);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(84,66,34,0.7)';
      g.lineWidth = 3;
      g.stroke();
      g.strokeStyle = 'rgba(60,78,30,0.55)';
      g.lineWidth = 1.6;
      for (let k = 1; k < 9; k++) for (let q = 1; q < 12; q++) {
        const px = x + (q / 12) * 118 * s + k * 1.6;
        const py = y + (k / 9) * 66 * s - (q / 12) * 7;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + R.range(-2, 2), py - 6 * s);
        g.stroke();
      }
    }
  }
  const tree = (x, y, s, tone) => {
    g.strokeStyle = '#4a3724';
    g.lineWidth = 6 * s;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 6 * s, y - 40 * s, x - 4 * s, y - 80 * s);
    g.stroke();
    for (let i = 0; i < 90; i++) {
      const a = R.range(0, 6.28);
      const r = Math.sqrt(R.next()) * 44 * s;
      g.fillStyle = tone[R.int(0, tone.length - 1)];
      g.beginPath();
      g.ellipse(x - 4 * s + Math.cos(a) * r * 1.15, y - 96 * s + Math.sin(a) * r * 0.8, R.range(4, 9) * s, R.range(3, 6) * s, a, 0, 6.2832);
      g.fill();
    }
  };
  const G1 = ['#3c5a34', '#54733f', '#6f8a4c', '#2f4a2e'];
  const G2 = ['#8a5a2c', '#b07a34', '#7a7a3a', '#c09048'];
  const hut = (x, y, s) => {
    g.fillStyle = '#c9b48c';
    g.fillRect(x - 46 * s, y - 40 * s, 92 * s, 40 * s);
    g.strokeStyle = '#5a4630';
    g.lineWidth = 3 * s;
    for (const k of [-46, -15, 15, 46]) {
      g.beginPath();
      g.moveTo(x + k * s, y);
      g.lineTo(x + k * s, y - 40 * s);
      g.stroke();
    }
    g.fillStyle = '#4e3c2a';
    g.fillRect(x - 13 * s, y - 32 * s, 26 * s, 32 * s);
    g.fillStyle = '#8c7448';
    g.beginPath();
    g.moveTo(x - 62 * s, y - 36 * s);
    g.quadraticCurveTo(x - 40 * s, y - 66 * s, x - 30 * s, y - 78 * s);
    g.lineTo(x + 30 * s, y - 78 * s);
    g.quadraticCurveTo(x + 40 * s, y - 66 * s, x + 62 * s, y - 36 * s);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(70,52,26,0.55)';
    g.lineWidth = 1.5;
    for (let k = 0; k < 26; k++) {
      const u = R.range(-0.95, 0.95);
      g.beginPath();
      g.moveTo(x + u * 30 * s, y - 77 * s);
      g.lineTo(x + u * 60 * s, y - 38 * s);
      g.stroke();
    }
  };
  const person = (x, y, s, robe, lean = 0, tool = 0) => {
    g.save();
    g.translate(x, y);
    g.rotate(lean);
    g.fillStyle = robe;
    g.beginPath();
    g.moveTo(-7 * s, 0);
    g.quadraticCurveTo(-9 * s, -18 * s, -5 * s, -28 * s);
    g.lineTo(5 * s, -28 * s);
    g.quadraticCurveTo(10 * s, -16 * s, 8 * s, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(40,30,22,0.8)';
    g.lineWidth = 1.2 * s;
    g.stroke();
    g.fillStyle = '#dcb894';
    g.beginPath();
    g.arc(0, -33 * s, 5 * s, 0, 6.2832);
    g.fill();
    g.fillStyle = tool === 2 ? '#c8ac68' : '#2a201a';
    g.beginPath();
    if (tool === 2) g.ellipse(0, -37 * s, 10 * s, 3.4 * s, 0, 0, 6.2832);
    else g.arc(0, -35.5 * s, 5 * s, Math.PI, 6.2832);
    g.fill();
    if (tool) {
      g.strokeStyle = '#5a4428';
      g.lineWidth = 2 * s;
      g.beginPath();
      g.moveTo(-4 * s, -20 * s);
      g.lineTo(24 * s, 2 * s);
      g.stroke();
    }
    g.restore();
  };
  const ox = (x, y, s) => {
    g.fillStyle = '#5a4432';
    g.beginPath();
    g.ellipse(x, y - 18 * s, 26 * s, 12 * s, 0, 0, 6.2832);
    g.fill();
    g.beginPath();
    g.ellipse(x - 30 * s, y - 24 * s, 9 * s, 7 * s, 0.4, 0, 6.2832);
    g.fill();
    g.strokeStyle = '#4a3626';
    g.lineWidth = 4 * s;
    for (const k of [-16, -9, 12, 19]) {
      g.beginPath();
      g.moveTo(x + k * s, y - 12 * s);
      g.lineTo(x + k * s, y + 2 * s);
      g.stroke();
    }
    g.lineWidth = 2.4 * s;
    g.beginPath();
    g.moveTo(x - 32 * s, y - 30 * s);
    g.quadraticCurveTo(x - 40 * s, y - 40 * s, x - 26 * s, y - 42 * s);
    g.stroke();
  };
  for (const [x, dy, s] of [[1830, 40, 1.1], [1660, 66, 0.9], [1010, 36, 1.2], [860, 62, 1], [330, 44, 1.15], [170, 70, 0.95]]) hut(x, near(x) + dy, s);
  for (let i = 0; i < 30; i++) {
    const x = R.range(20, W - 20);
    tree(x, near(x) + R.range(10, 60), R.range(0.6, 1.15), x < 760 && R.chance(0.6) ? G2 : G1);
  }
  const robes = ['#4a6a86', '#8a4a3a', '#6d7a4c', '#c9bfa4', '#7c5a7a', '#a8854a'];
  // 右：于耜、举趾（耕）；采桑。中：载绩、获稻。左：涤场、朋酒
  ox(1700, 640, 1.2);
  person(1770, 646, 1.15, robes[0], 0.15, 1);
  ox(1480, 730, 1.3);
  person(1556, 738, 1.25, robes[1], 0.12, 1);
  for (let i = 0; i < 9; i++) person(R.range(980, 1420), R.range(600, 830), R.range(1, 1.3), robes[R.int(0, 5)], R.range(0.2, 0.7), 2);
  for (let i = 0; i < 6; i++) person(1580 + i * 62, near(1580 + i * 62) + 86, 0.95, robes[(i * 2) % 6], 0, 0);
  for (let i = 0; i < 7; i++) person(760 + i * 44 + R.range(-8, 8), near(800) + 96 + R.range(-6, 14), 1, robes[(i + 1) % 6], R.range(-0.1, 0.1), i % 3 ? 0 : 1);
  for (let i = 0; i < 11; i++) person(120 + i * 50 + R.range(-10, 10), near(300) + 104 + (i % 2) * 26, 1.05, robes[i % 6], R.range(-0.08, 0.08), 0);
  // 稻垛
  for (let i = 0; i < 6; i++) {
    const x = 520 + i * 50;
    const y = 640 + (i % 2) * 40;
    g.fillStyle = '#c39c4c';
    g.beginPath();
    g.moveTo(x - 24, y);
    g.quadraticCurveTo(x - 20, y - 40, x, y - 54);
    g.quadraticCurveTo(x + 20, y - 40, x + 24, y);
    g.fill();
    g.strokeStyle = 'rgba(96,66,22,0.6)';
    g.lineWidth = 1.5;
    for (let k = -4; k <= 4; k++) {
      g.beginPath();
      g.moveTo(x, y - 52);
      g.lineTo(x + k * 5, y);
      g.stroke();
    }
  }
  g.restore();
  // 平涂的一层改成绢本设色：颜色褪掉一半，色块的边上勾墨线，整张染上旧绢的底色
  const im = g.getImageData(0, H, W, H);
  const d = im.data;
  const lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) lum[i] = 0.3 * d[i * 4] + 0.55 * d[i * 4 + 1] + 0.15 * d[i * 4 + 2];
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const l = lum[i];
      const e = x && y && x < W - 1 && y < H - 1 ? Math.min(1, Math.max(0, (Math.abs(lum[i + 1] - lum[i - 1]) + Math.abs(lum[i + W] - lum[i - W]) - 14) / 60)) : 0;
      const wash = 0.98 + 0.03 * Math.sin(x * 0.006 + Math.sin(y * 0.009) * 2);
      for (const [k, silkC] of [[0, 1.0], [1, 0.94], [2, 0.8]]) {
        const v = (l + (d[i * 4 + k] - l) * 0.5) * silkC * wash;
        d[i * 4 + k] = v + ([34, 29, 24][k] - v) * e * 0.8;
      }
    }
  }
  g.putImageData(im, 0, H);
  // 旧绢：褪一点色、织纹
  g.fillStyle = 'rgba(150,122,70,0.14)';
  g.fillRect(0, 0, W, H * 2);
  grain(g, W, H * 2, 12, R, 5);
  return texture(cv);
}

/** 雉羽扇上的一根羽毛（扇头照版画做成蛋形的一蓬）：中间一道白羽轴，两边斜着的羽枝，轴边一串眼斑（Barrow：Argus pheasant 的羽毛，不是孔雀翎） */
function fanMap() {
  const W = 128;
  const H = 768;
  const [cv, g] = canvas(W, H);
  const R = new RNG(31);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#3e2917');
  gr.addColorStop(0.12, '#836440');
  gr.addColorStop(0.6, '#6f5336');
  gr.addColorStop(1, '#977d5a');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  for (let y = -40; y < H + 60; y += 2.2) {
    for (const s of [-1, 1]) {
      g.strokeStyle = R.chance(0.5) ? `rgba(40,24,12,${R.range(0.12, 0.42)})` : `rgba(226,204,166,${R.range(0.06, 0.3)})`;
      g.lineWidth = R.range(0.8, 1.8);
      g.beginPath();
      g.moveTo(W / 2, y);
      g.quadraticCurveTo(W / 2 + s * 30, y - 22, W / 2 + s * 66, y - 34);
      g.stroke();
    }
  }
  // 细碎的褐点
  for (let i = 0; i < 700; i++) {
    g.fillStyle = `rgba(52,30,14,${R.range(0.2, 0.6)})`;
    g.fillRect(R.range(0, W), R.range(0, H), R.range(1, 3), R.range(1, 4));
  }
  for (let k = 0; k < 13; k++) {
    const y = 60 + k * 50;
    const r = 15.5 - k * 0.55;
    const x = W / 2 + (k % 2 ? 1 : -1) * 23;
    for (const [q, col, ox] of [[1.25, 'rgba(232,212,176,0.55)', 0], [1, '#1d120a', 0], [0.78, '#b07c3c', 0], [0.52, '#d8b678', -1.5], [0.22, '#f6ecd4', -3]]) {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(x + ox, y + ox, r * q, r * q * 1.12, 0, 0, 6.2832);
      g.fill();
    }
  }
  g.strokeStyle = '#eadfc4';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(W / 2, 8);
  g.lineTo(W / 2, H);
  g.stroke();
  return texture(cv);
}

/** 织锦坐褥：明黄地，一格一朵小团花（花样推定） */
function silkMap() {
  const S = 256;
  const [cv, g] = canvas(S, S);
  g.fillStyle = '#b48a35';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const x = (i + (j % 2) * 0.5 + 0.25) * 64;
      const y = (j + 0.5) * 64;
      for (const ox of [0, -S]) {
        for (let k = 0; k < 6; k++) {
          g.fillStyle = '#aa812e';
          g.beginPath();
          g.ellipse(x + ox + Math.cos(k * 1.047) * 10, y + Math.sin(k * 1.047) * 10, 7.5, 3.6, k * 1.047, 0, 6.2832);
          g.fill();
        }
        g.fillStyle = '#aa812e';
        g.beginPath();
        g.arc(x + ox, y, 2.6, 0, 6.2832);
        g.fill();
      }
    }
  }
  grain(g, S, S, 10, new RNG(8), 5);
  return texture(cv, true);
}

/**
 * 建好这一套材质，挂到 M 上（zd 开头）。origin：殿正中地面的世界坐标 [x, y, z]
 */
export function zdMaterials(M, origin) {
  if (M.zdRed) return;
  const uniforms = { uZd: { value: new THREE.Vector3(...origin) }, uZdSun: shared.uSunDir, uZdSunC: shared.uSunColor, uZdEye: zdEye };
  const flat = { mottle: 0, bump: 0, detailScale: 0, macroScale: 0, weather: 0, topDirt: 0, streak: 0 };
  /** f0 垂直看过去反多少光；gloss 贴着看时反光的上限；kind：'paper' 窗纸 | 'floor' 地面 | 'dusk' 门洞里的暗 */
  const zd = (o, { f0 = 0.04, gloss = 0.5, kind = '', wood = false, old = false, patch = {} } = {}) => {
    const mat = patchSurface(new THREE.MeshStandardMaterial(o), { ...flat, ...patch });
    const metal = (o.metalness || 0) > 0.5;
    const prev = mat.onBeforeCompile;
    const body = {
      paper: `
  float zPap = smoothstep( 0.12, 0.7, zAlb.g );
  float zS = zdSunAt( zP, false );
  outgoingLight = mix( zAlb * zdIrr( zP, zN ) * 0.8, zAlb * vec3( 1.32, 1.2, 0.98 ) * ( 0.95 + 1.55 * zS ), zPap );`,
      dusk: `
  float zD = smoothstep( 22.0, 26.5, distance( cameraPosition, vYWorldPos ) );
  if ( zD <= yHash( floor( gl_FragCoord.xy ) ) ) discard;
  outgoingLight = mix( vec3( 0.15, 0.14, 0.12 ), vec3( 0.03, 0.025, 0.02 ), smoothstep( 0.0, 1.3, zP.y ) );`,
    }[kind] || `
  ${kind === 'floor' ? `// 每块石头铺得都差那么一点点平：反光到了砖缝上会错开
  vec2 zT = floor( zP.xz / 0.45 );
  zN = normalize( zN + vec3( yHash( mod( zT, 256.0 ) ) - 0.5, 0.0, yHash( mod( zT + 17.0, 256.0 ) ) - 0.5 ) * 0.016 );` : ''}
  float zA = zdAO( zP, zN );
  float zRg = ${(o.roughness ?? 1).toFixed(3)};
  float zF = pow( 1.0 - max( dot( zV, zN ), 0.0 ), 5.0 );
  vec3 zE = zdEnv( zP, reflect( - zV, zN ), zRg ) * zEye${wood ? ' * ( 0.2 + 0.9 * zGr )' : ''}; // 木头上的漆不是镜子：反光顺着木纹断断续续
  vec3 zI = zdIrr( zP, zN ) * zEye + uZdSunC * 0.318 * max( dot( zN, uZdSun ), 0.0 ) * zdSunAt( zP, true );
  ${metal
    ? 'outgoingLight = zAlb * ( zI * 0.35 + zE * 1.25 ) * zA + vec3( zF * 0.4 ) * zE;'
    : `outgoingLight = zAlb * zI * zA + zE * ( ${f0.toFixed(3)} + ${gloss.toFixed(3)} * zF ) * zA;`}`;
    mat.onBeforeCompile = (shader, renderer) => {
      prev(shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${LIGHT}\nvoid main() {`)
        .replace('#include <opaque_fragment>', `{
  vec3 zP = vYWorldPos - uZd;
  vec3 zN = inverseTransformDirection( normal, viewMatrix );
  float zEye = uZdEye;
  vec3 zV = normalize( cameraPosition - vYWorldPos );
  vec3 zAlb = diffuseColor.rgb;${old ? '\n  zAlb = mix( vec3( dot( zAlb, vec3( 0.3, 0.55, 0.15 ) ) ), zAlb, 0.46 ) * 0.86 + vec3( 0.012, 0.01, 0.006 ); // 石青石绿，又熏了几十年' : ''}${wood ? '\n  float zGr = texture2D( uDetail, vec2( ( zP.x * 1.3 + zP.z ) * 2.6, zP.y * 0.16 ) ).b;\n  zAlb *= 0.72 + 0.56 * zGr;' : ''}${body}
}
#include <opaque_fragment>`);
    };
    const key = mat.customProgramCacheKey;
    mat.customProgramCacheKey = () => `${key()}-zd1-${patch.uvMode || ''}-${wood ? 'w' : ''}${old ? 'o' : ''}-${kind}-${metal ? 1 : 0}-${f0}-${gloss}-${o.roughness}`;
    return mat;
  };
  const carve = carveMaps();
  M.zdFloor = zd({ color: 0xffffff, roughness: 0.06, map: floorMap() }, { kind: 'floor', gloss: 0.62 });
  const ceil = ceilMap();
  M.zdCeil = zd({ color: 0xffffff, roughness: 0.8, map: ceil }, { gloss: 0.1, old: true });
  M.zdPaper = zd({ color: 0xffffff, roughness: 1, map: latticeMap() }, { kind: 'paper' });
  M.zdWall = zd({ color: 0xffffff, roughness: 0.9, map: wallMap() }, { gloss: 0.12 });
  M.zdRed = zd({ color: 0x5e342a, roughness: 0.34 }, { gloss: 0.26 }); // 朱漆的柱子、门框
  M.zdDark = zd({ color: 0x624838, roughness: 0.3 }, { f0: 0.022, gloss: 0.28, wood: true }); // 深色硬木
  M.zdCarve = zd({ color: 0xffffff, roughness: 0.4, map: carve.map, normalMap: carve.normalMap }, { f0: 0.04, gloss: 0.2, wood: true });
  M.zdGold = zd({ color: 0xd2a548, roughness: 0.22, metalness: 0.9 });
  M.zdBrass = zd({ color: 0x7a6440, roughness: 0.4, metalness: 0.9 }); // 铜鼓
  M.zdBronze = zd({ color: 0x57452c, roughness: 0.42, metalness: 0.9 });
  M.zdStone = zd({ color: 0x9a968c, roughness: 0.4 }, { gloss: 0.25 });
  M.zdPlain = zd({ color: 0xffffff, roughness: 0.75 }, { gloss: 0.12 }); // 颜色由每件的 tint 给
  M.zdPorcelain = zd({ color: 0xffffff, roughness: 0.05, map: M.inArt.map }, { f0: 0.05, gloss: 0.7 });
  M.zdText = zd({ color: 0xffffff, roughness: 0.3, map: textMap() }, { gloss: 0.3 });
  M.zdPicture = zd({ color: 0xffffff, roughness: 0.95, map: wallArtMap() }, { gloss: 0.05 });
  M.zdFan = zd({ color: 0xffffff, roughness: 0.9, map: fanMap(), side: THREE.DoubleSide }, { gloss: 0.15 });
  M.zdSilk = zd({ color: 0xc6bca6, roughness: 0.85, map: silkMap() }, { f0: 0.012, gloss: 0.06 }); // 织物不反光，亮一块就成了塑料
  M.zdPaint = zd({ color: 0xffffff, roughness: 0.5 }, { gloss: 0.2, old: true, patch: { uvMode: 'paint' } }); // 梁枋上的彩画（和外檐同一张图）
  M.zdBeam = zd({ color: 0xffffff, roughness: 0.6, map: beamMap(ceil.image) }, { gloss: 0.12, old: true });
  M.zdDusk = zd({ color: 0xffffff, roughness: 1 }, { kind: 'dusk' });
}
