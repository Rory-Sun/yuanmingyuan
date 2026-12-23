import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { TexturePass } from 'three/addons/postprocessing/TexturePass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';

// 画质档位按"总像素预算"来定，而不是固定倍率：核显上全屏也能跑，独显上自动更清晰。
// 实测（Intel Iris Xe）：全分辨率的环境光遮蔽在 300 万像素下单独就要 44ms，所以遮蔽一律降采样计算。
export const QUALITY = {
  // lod：远处的房子换成精简几何体，误差许到画面上的几个像素（见 drawlist.js）。
  // reflect：水面倒影贴图相对画面的边长比例（0 = 不画倒影，水面只映天空）；reflectEvery：每几帧重画一次倒影。
  // sharp：出图前的锐化强度。画面是按像素预算渲染再放大到屏幕的，放大得越多越该补一点锐度
  high: { label: '高', maxPixels: 2.4e6, msaa: 4, ao: 0.5, aoSamples: 10, bloom: true, shadow: 4096, reflect: 0.5, reflectEvery: 1, sharp: 0.9, lod: 0.75 },
  medium: { label: '中', maxPixels: 1.3e6, msaa: 2, ao: 0.4, aoSamples: 6, bloom: true, shadow: 4096, reflect: 0.4, reflectEvery: 2, sharp: 1.0, lod: 1 },
  low: { label: '低', maxPixels: 1.1e6, msaa: 0, ao: 0, aoSamples: 0, bloom: false, shadow: 2048, reflect: 0, reflectEvery: 1, sharp: 0.6, lod: 1.5 },
};

// 最后一道调色：遗址偏冷灰、盛世偏暖艳；暗角是"乘暗"而不是往灰色上混，避免蒙雾。
const GradeShader = {
  name: 'YmyGrade',
  uniforms: {
    tDiffuse: { value: null },
    uSaturation: { value: 1 },
    uContrast: { value: 1 },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
    uLift: { value: new THREE.Vector3(0, 0, 0) },
    uVignette: { value: 0.3 },
    uGrain: { value: 0.02 },
    uTime: { value: 0 },
    uFlash: { value: new THREE.Vector4(1, 0.85, 0.55, 0) },
    uTexel: { value: new THREE.Vector2(1 / 1920, 1 / 1080) },
    uSharp: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uSaturation;
    uniform float uContrast;
    uniform vec3 uTint;
    uniform vec3 uLift;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uTime;
    uniform vec4 uFlash;
    uniform vec2 uTexel;
    uniform float uSharp;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D( tDiffuse, vUv ).rgb;
      if ( uSharp > 0.0 ) {
        // 锐化：和上下左右四个邻居的平均比，把差别放大一些；结果不许超出这五个点原有的明暗范围太多，免得边上出白边
        vec3 a = texture2D( tDiffuse, vUv + vec2( 0.0, uTexel.y ) ).rgb;
        vec3 b = texture2D( tDiffuse, vUv - vec2( 0.0, uTexel.y ) ).rgb;
        vec3 d = texture2D( tDiffuse, vUv + vec2( uTexel.x, 0.0 ) ).rgb;
        vec3 e = texture2D( tDiffuse, vUv - vec2( uTexel.x, 0.0 ) ).rgb;
        vec3 mn = min( c, min( min( a, b ), min( d, e ) ) );
        vec3 mx = max( c, max( max( a, b ), max( d, e ) ) );
        vec3 span = ( mx - mn ) * 0.12;
        c = clamp( c + ( c - ( a + b + d + e ) * 0.25 ) * uSharp, mn - span, mx + span );
      }
      float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
      c = mix( vec3( l ), c, uSaturation );
      c = ( c - 0.5 ) * uContrast + 0.5;
      c *= uTint;
      c += uLift * ( 1.0 - l );
      vec2 q = ( vUv - 0.5 ) * vec2( 1.0, 0.86 );
      float v = smoothstep( 0.82, 0.22, length( q ) );
      c *= mix( 1.0 - uVignette, 1.0, v );
      c = mix( c, c + uFlash.rgb * ( 0.35 + 0.65 * l ), uFlash.a );
      float n = fract( sin( dot( vUv * ( 1.0 + fract( uTime ) ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
      c += ( n - 0.5 ) * uGrain;
      gl_FragColor = vec4( clamp( c, 0.0, 1.0 ), 1.0 );
    }`,
};

/**
 * 渲染管线：场景只画一遍到带深度的 HDR 缓冲，
 * 之后依次做环境光遮蔽（用同一张深度图，不再重画场景）、辉光、色调映射、调色。
 */
export class Pipeline {
  constructor(renderer, scene, camera, qualityName = 'high') {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.width = 1;
    this.height = 1;
    this.boost = 1; // 像素预算的倍数：精细画质下显卡有余力时往屏幕的原生分辨率上提（见 app.js）
    this.setQuality(qualityName);
  }

  setQuality(name) {
    this.qualityName = QUALITY[name] ? name : 'high';
    this.boost = 1;
    this.q = QUALITY[this.qualityName];
    this._build();
    this.setSize(this.width, this.height);
  }

  _build() {
    const q = this.q;
    if (this.sceneRT) {
      this.sceneRT.depthTexture?.dispose();
      this.sceneRT.dispose();
    }
    if (this.composer) {
      this.gtao?.dispose();
      this.bloom?.dispose();
      this.composer.dispose();
    }

    this.sceneRT = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      samples: q.msaa,
      depthTexture: new THREE.DepthTexture(4, 4),
    });

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new TexturePass(this.sceneRT.texture));

    this.gtao = null;
    if (q.ao > 0) {
      const gtao = new GTAOPass(this.scene, this.camera, 4, 4, { depthTexture: this.sceneRT.depthTexture });
      // 遮蔽的半径只有一米多，三百米外只剩两三个像素，算出来的多是深度误差（雾里一片片脏斑）：远处渐渐收掉，再远就不算
      const src = gtao.gtaoMaterial.fragmentShader;
      const near = 'vec3 viewPos = getViewPosition(vUv, depth);';
      const last = 'ao = pow(ao, scale);';
      if (!src.includes(near) || !src.includes(last)) throw new Error('three.js 的 GTAO 着色器变了，补丁没打上');
      gtao.gtaoMaterial.fragmentShader = src
        .replace(near, `${near}\n\t\t\tif ( viewPos.z < - 300.0 ) { gl_FragColor = vec4( 1.0 ); return; }`)
        .replace(last, `${last}\n\t\t\tao = mix( ao, 1.0, smoothstep( 110.0, 300.0, - viewPos.z ) );`);
      gtao.updateGtaoMaterial({ radius: 1.1, distanceExponent: 1.4, thickness: 1.4, scale: 1.15, samples: q.aoSamples, distanceFallOff: 1, screenSpaceRadius: false });
      gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1.6, rings: 2, samples: q.aoSamples });
      gtao.blendIntensity = 0.92;
      const base = gtao.setSize.bind(gtao);
      const scale = q.ao;
      gtao.setSize = (w, h) => base(Math.max(2, Math.ceil(w * scale)), Math.max(2, Math.ceil(h * scale)));
      this.composer.addPass(gtao);
      this.gtao = gtao;
    }

    this.bloom = null;
    if (q.bloom) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.16, 0.75, 1.6);
      this.composer.addPass(this.bloom);
    }

    this.composer.addPass(new OutputPass());
    if (q.msaa === 0) this.composer.addPass(new FXAAPass());
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
  }

  /**
   * 后期各道工序（环境光遮蔽、辉光、色调映射……）用到的全部材质：启动时交给渲染器并行编译。
   * 各个 Pass 把材质放在不同名字的属性里，这里不挑名字，是材质就收。
   */
  passMaterials() {
    const set = new Set();
    const add = (m) => {
      if (m && m.isMaterial) set.add(m);
    };
    for (const pass of this.composer.passes) {
      for (const key of Object.keys(pass)) {
        const v = pass[key];
        if (Array.isArray(v)) v.forEach(add);
        else add(v);
      }
    }
    return [...set];
  }

  get gradeUniforms() {
    return this.grade.uniforms;
  }

  setSize(w, h) {
    // 窗口尺寸为 0 时宽高比会变成 NaN，把相机算坏
    this.width = Math.max(2, Math.floor(w) || 2);
    this.height = Math.max(2, Math.floor(h) || 2);
    const budget = Math.sqrt((this.q.maxPixels * this.boost) / (this.width * this.height));
    const dpr = Math.max(0.5, Math.min(window.devicePixelRatio || 1, budget));
    this.dpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height);
    this.sceneRT.setSize(Math.round(this.width * dpr), Math.round(this.height * dpr));
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(this.width, this.height);
    this.grade.uniforms.uTexel.value.set(1 / Math.round(this.width * dpr), 1 / Math.round(this.height * dpr));
    this.grade.uniforms.uSharp.value = this.q.sharp;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  render(elapsed) {
    const r = this.renderer;
    this.grade.uniforms.uTime.value = elapsed;
    r.setRenderTarget(this.sceneRT);
    r.render(this.scene, this.camera);
    r.setRenderTarget(null);
    this.composer.render();
  }
}
