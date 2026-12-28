import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { shared } from './shared.js';
import { air } from './atmosphere.js';
import { Clouds, CLOUD_LOOKUP } from './clouds.js';

const D2R = Math.PI / 180;
const _c = new THREE.Color();
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// 方位角：正北为 0，顺时针；场景里 +x 是东，+z 是南（大水法坐北朝南）。
export function sunDirection(azDeg, elDeg, out = new THREE.Vector3()) {
  const az = azDeg * D2R;
  const el = elDeg * D2R;
  return out.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az));
}

// 两个关键帧：今天深秋下午三四点的遗址 / 乾隆年间晴朗的午后
// 数值是实测校准的：黄昏天空除日晕外亮度只有 0.1~0.3，晴天正午为 1~4，
// 所以两个时刻的曝光差三倍；skyClamp / envClamp 分别给可见天空和环境贴图封顶。
export const ENV_KEYS = {
  ruin: {
    az: 214, el: 17,
    turbidity: 5.5, rayleigh: 1.0, mie: 0.007, mieG: 0.85,
    cover: 0.27, cloudGain: 0.8, sunDisc: 0.01,
    skyClamp: 7, envClamp: 1.6, skyKnee: 7,
    sunColor: [1.0, 0.8, 0.58], sunIntensity: 7.2,
    envIntensity: 1.22, exposure: 0.68,
    bloomThreshold: 3.6, bloomStrength: 0.2,
    fogDensity: 0.003, fogMul: 0.9,
    ground: [0.03, 0.026, 0.016], envDesat: 0.42,
    sat: 1.1, con: 1.21, tint: [1.035, 1.0, 0.95], lift: [0.007, 0.007, 0.009], vig: 0.4, grain: 0.03,
  },
  restored: {
    az: 216, el: 40,
    turbidity: 4.2, rayleigh: 0.78, mie: 0.005, mieG: 0.8,
    cover: 0.24, cloudGain: 1, sunDisc: 0.01,
    // skyKnee：看得见的天空从这个亮度起往回收，收在泛光的门槛（6.5）以下，只有太阳四周那一圈越过去。
    // 以前朝着太阳那半边天整片都过了门槛，光晕糊下来，逆光的林子成了一片发灰的奶白（关掉泛光一比就知道，不是雾）
    skyClamp: 14, envClamp: 5, skyKnee: 5,
    sunColor: [1.0, 0.93, 0.82], sunIntensity: 9.5,
    envIntensity: 0.8, exposure: 0.45,
    bloomThreshold: 6.5, bloomStrength: 0.12,
    fogDensity: 0.0018, fogMul: 0.95,
    // 背阴处的光有两个来源：头顶的蓝天，和四周晒着的地面反上来的光。
    // 地面：晒着的石板和草地反上来的光约是天空平均亮度的三分之一，颜色近于中性 —— 给得太暗、太黄，背阴的白石头就只剩蓝天光，蓝得像刷了漆；
    //       给得太亮，背阴面又和向阳面拉不开，画面发平（试过 0.78：阴影亮了四分之一，还偏暖）。
    // 天空：晴空的蓝在线性光里饱和得很（蓝是红的四倍），而人眼和相机都会做白平衡，看到的背阴面只是"偏冷的灰"。
    //       所以烘进环境贴图（只管补光和反射）的天空降四分之一饱和；看得见的天空、雾色、草木的天光不受影响。
    // 实测：背阴汉白玉的蓝红比从 1.22–1.33 降到 1.08–1.13，亮度只高了一成。遗址的黄昏不动。
    // 地面的反光略偏暖（石板和草地本来就是暖灰）：背阴面于是下暖上冷，有了冷暖的层次，不再是一片冷灰
    ground: [0.56, 0.48, 0.36], envDesat: 0.25,
    sat: 1.22, con: 1.2, tint: [1.045, 1.0, 0.94], lift: [0, 0, 0], vig: 0.22, grain: 0.012,
  },
};

// 云影图案的起点：挑一处让开场时大水法晒着太阳的
const CLOUD_SHADE_AT = [3.2, 7.1];

// 给云上色（查到的四个分量见 clouds.js）。相函数两个瓣：朝着太阳看有银边，背着太阳看也不至于全暗
const CLOUD_SHADE = /* glsl */ `
			// 天边的霾：天空模型贴着地平线的那一截偏青，真实的天边是灰白的
			texColor = mix( texColor, dot( texColor, vec3( 0.2126, 0.7152, 0.0722 ) ) * vec3( 1.03, 1.0, 0.97 ), 0.62 * exp( - max( direction.y, 0.0 ) * 6.0 ) );
			if ( direction.y > 0.004 ) {
				vec4 cl = cloudAt( uCloudA, uDriftA, direction );
				if ( uCloudMix > 0.0 ) cl = mix( cl, cloudAt( uCloudB, uDriftB, direction ), smoothstep( 0.0, 1.0, uCloudMix ) );
				float ph = min( 12.566 * mix( hgPhase( cosTheta, 0.78 ), hgPhase( cosTheta, - 0.25 ), 0.5 ), 3.5 );
				vec3 skyL = min( Lin * 0.04, vec3( 2.2 ) );
				vec3 amb = mix( skyL, vec3( dot( skyL, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.45 );
				vec3 cc = uCloudSun * ( cl.r * ph * 0.5 + cl.g * 0.52 ) + amb * cl.b * 0.7;
				// 远处的云化进天边的霾里
				float keep = smoothstep( 0.012, 0.07, direction.y ) * exp( - 1.6 / ( direction.y * 26.0 ) );
				texColor = mix( texColor, texColor * ( 1.0 - cl.a ) + cc, keep );
			}
			`;

// 贴着地平线的几度是隔着几十公里的霾：收成和远处地面、山脚同一个雾色（算法同 atmosphere.js）。
// 天空模型在地平线上最亮，雾色是从三四度高的地方量来的，两样不一致时，地面到头、山脚以下会露出一条齐齐的白带
const HORIZON_HAZE = /* glsl */ `
				if ( skyHaze > 0.0 ) {
					float hzS = dot( normalize( direction.xz + vec2( 1e-4 ) ), uAirSun.xz ) * 0.5 + 0.5;
					gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( uAirAnti, uAirGlow, hzS * hzS * hzS ), skyHaze * exp( - max( direction.y, 0.0 ) / 0.034 ) );
				}
				`;

/** 往灰里收：天空模型在背着太阳那一侧的地平线上偏青，照搬成雾色，整片远景都泛蓝绿 */
function greyed(c, k) {
  const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return new THREE.Color(lerp(c.r, l, k), lerp(c.g, l, k), lerp(c.b, l, k));
}

function blendKeys(a, b, t) {
  const out = {};
  for (const k of Object.keys(a)) {
    out[k] = Array.isArray(a[k]) ? lerp3(a[k], b[k], t) : lerp(a[k], b[k], t);
  }
  return out;
}

/**
 * 天空、太阳、雾与环境光。天空本身就是光源：
 * 每当天色变化，就把天空重新烘成环境贴图，并从地平线取色作为雾色，保证远景与天空自然衔接。
 */
export class Environment {
  constructor(renderer, scene, pipeline) {
    this.renderer = renderer;
    this.scene = scene;
    this.pipeline = pipeline;
    this.state = blendKeys(ENV_KEYS.ruin, ENV_KEYS.ruin, 0);
    this.timeWarp = 0;
    this.dirty = true;
    this.lastRegen = -1;
    this.sunDir = new THREE.Vector3();

    // 天空亮度要封顶（保持色相地压暗）：日晕的亮度是天空其余部分的几百上千倍。
    // 可见天空不封顶，辉光会把整屏洗白；环境贴图不封顶，日晕会变成一盏"没有阴影的太阳"，
    // 把所有朝向它的面照得过曝。直射部分交给平行光（有阴影）。
    // 自带的平面云换成体积云（见 clouds.js）
    const sf = Sky.SkyShader.fragmentShader;
    const c0 = sf.indexOf('// Clouds');
    const c1 = sf.indexOf('gl_FragColor = vec4( texColor, 1.0 );');
    if (c0 < 0 || c1 < c0) throw new Error('天空着色器里云的那一段变了，补丁没打上');
    const skyFrag = `${sf.slice(0, c0)}${CLOUD_SHADE}${sf.slice(c1)}`
      .replace('void main() {', `${CLOUD_LOOKUP}\nvoid main() {`)
      .replace('uniform float time;', 'uniform float time; uniform float skyKnee; uniform float envClamp; uniform float envDesat; uniform float skyHaze; uniform vec3 uAirSun; uniform vec3 uAirGlow; uniform vec3 uAirAnti;')
      .replace(
        'gl_FragColor = vec4( texColor, 1.0 );',
        'vec3 yC = mix( texColor, vec3( dot( texColor, vec3( 0.2126, 0.7152, 0.0722 ) ) ), envDesat ); float yM = max( max( yC.r, yC.g ), max( yC.b, 1e-4 ) ); float yT = yM < skyKnee ? yM : skyKnee + 1.4 * ( 1.0 - exp( ( skyKnee - yM ) / 3.5 ) ) + 7.0 * smoothstep( 11.0, 17.0, yM ); gl_FragColor = vec4( yC * min( yT, envClamp ) / yM, 1.0 );' + HORIZON_HAZE,
      );
    if (!skyFrag.includes('envDesat ); float yM')) throw new Error('天空着色器的出口变了，补丁没打上');
    const makeSky = (uniforms) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.ShaderMaterial({ name: 'YmySky', uniforms, vertexShader: Sky.SkyShader.vertexShader, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false }),
      );
      m.scale.setScalar(5000);
      m.frustumCulled = false;
      return m;
    };
    this.clouds = new Clouds(renderer);
    this.sky = makeSky({ ...THREE.UniformsUtils.clone(Sky.SkyShader.uniforms), ...this.clouds.uniforms, skyKnee: { value: 7 }, envClamp: { value: 12 }, envDesat: { value: 0 }, skyHaze: { value: 1 }, uAirSun: { value: air.sun }, uAirGlow: { value: air.glow }, uAirAnti: { value: air.anti } });
    this.sky.renderOrder = 90; // 天空最后画：它在最远处，只补还空着的像素，被房子、树挡住的那些不用算
    scene.add(this.sky);

    // 烘环境贴图用的独立场景：同一片天空（共享参数，但不画太阳圆盘、封顶更低）+ 一块代表大地的暗色圆盘
    this.envScene = new THREE.Scene();
    const u = this.sky.material.uniforms;
    const eu = { ...u, showSunDisc: { value: 0 }, envClamp: { value: 1.6 }, envDesat: { value: 0.25 }, skyHaze: { value: 0 } }; // 雾色就是从这片天空量来的，它自己不能再收一遍
    this.envUniforms = eu;
    this.envSky = makeSky(eu);
    this.envScene.add(this.envSky);
    this.envGround = new THREE.Mesh(
      new THREE.CircleGeometry(4000, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x222222 }),
    );
    this.envGround.position.y = -1;
    this.envScene.add(this.envGround);

    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = null;

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    const sh = this.sun.shadow;
    sh.mapSize.set(pipeline.q.shadow, pipeline.q.shadow);
    sh.camera.left = -95;
    sh.camera.right = 95;
    sh.camera.top = 95;
    sh.camera.bottom = -95;
    sh.camera.near = 20;
    sh.camera.far = 700;
    sh.bias = -0.00025;
    sh.normalBias = 0.05;
    sh.radius = 2.2;
    this.sun.target.position.set(0, 0, 14);
    scene.add(this.sun);
    scene.add(this.sun.target);

    // 罩住整个景区的第二张阴影图。这盏"灯"不发光（见 atmosphere.js）：近处那张罩不到的地方查它
    this.sunFar = new THREE.DirectionalLight(0x000000, 1);
    this.sunFar.castShadow = true;
    for (const l of [this.sun, this.sunFar]) l.shadow.camera.layers.enable(1); // 只投影子、不画的那些网格在第 1 层（见 drawlist.js）
    const sf2 = this.sunFar.shadow;
    sf2.autoUpdate = false; // 只在换景区、复原进度变了的时候重画
    sf2.needsUpdate = true;
    sf2.camera.near = 100;
    sf2.camera.far = 3000;
    sf2.bias = -0.0004;
    sf2.normalBias = 0.35;
    sf2.radius = 1.3;
    this.setShadowSize(pipeline.q.shadow);
    scene.add(this.sunFar);
    scene.add(this.sunFar.target);
    this.focusFar({ x0: -430, x1: 470, z0: -140, z1: 160 });

    scene.fog = new THREE.FogExp2(0x8a8f96, 0.003);

    this.probeRT = new THREE.WebGLRenderTarget(8, 8, { type: THREE.FloatType, depthBuffer: false });
    this.probeCam = new THREE.PerspectiveCamera(9, 1, 1, 20000);
    this.probeBuf = new Float32Array(8 * 8 * 4);
    this.horizon = new THREE.Color(0.5, 0.55, 0.6);
    this.horizonGlow = this.horizon.clone();
    this.horizonAnti = this.horizon.clone();
  }

  /**
   * 阴影贴图只有一张，照不全两个院子：镜头看哪个院子，就把它对准哪个院子；从高处俯瞰全景时放宽到罩住两院（精度低一些）。
   * 返回是否换了位置（换了就要重画阴影）。
   */
  focusShadow(mode) {
    if (mode === this._shadowMode) return false;
    this._shadowMode = mode;
    const F = this._focusOf(mode);
    if (!F) return false; // 没登记过的范围：阴影留在原处
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -F[2];
    cam.right = cam.top = F[2];
    cam.updateProjectionMatrix();
    this.sun.target.position.set(F[0], 0, F[1]);
    this.sun.target.updateMatrixWorld();
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 320);
    return true;
  }

  /** 各个范围的阴影对准哪里：[x, z, 半宽]。景区自己的范围可以用 addShadowFocus 登记 */
  _focusOf(mode) {
    if (this._extraFocus && this._extraFocus[mode]) return this._extraFocus[mode];
    return { east: [0, 14, 95], west: [-160, 24.5, 95], mid: [-288, 24.5, 100], wide: [-81, 18, 190], wideW: [-238, 20.5, 190], xq: [-364, 68.5, 95], mz: [-369, -57.5, 95], xfs: [140, 14.5, 100], fh: [330, 14.5, 130], wideE: [258, 14.5, 215], all: [19, 14, 465], jz1: [-1377, 1160, 95], jz2: [-1377, 990, 135], jzcc: [-1537, 1135, 85], jzqz: [-1205, 1110, 115], jzdt: [-1022, 1088, 120], jzdg: [-1377, 1335, 110], jzhh: [-1410, 815, 235], jzAll: [-1377, 1080, 320], fupd: [-718, 446, 80], fufh: [-530, 30, 120], fu: [-715, 440, 300], fuAll: [-705, 360, 440], cyhj: [62, 440, 125], cyhy: [-207, 361, 75], cygm: [200, 720, 85], cyfh: [-240, 140, 90], cy: [70, 450, 300], cyAll: [70, 460, 470], xb: [-1862, 615, 300], xbAll: [-1862, 615, 520], xn: [-1477, 372, 280], xnAll: [-1477, 372, 420], sw: [-1138, 337, 260], swAll: [-1138, 337, 400], qcAll: [-390, 1180, 560] }[mode];
  }

  addShadowFocus(table) {
    this._extraFocus = { ...(this._extraFocus || {}), ...table };
  }

  setShadowSize(size) {
    const farSize = this.pipeline.qualityName === 'high' ? 4096 : 2048;
    for (const [sh, n] of [[this.sun.shadow, size], [this.sunFar.shadow, farSize]]) {
      if (sh.mapSize.x === n) continue;
      sh.mapSize.set(n, n);
      if (sh.map) {
        sh.map.dispose();
        sh.map = null;
      }
      sh.needsUpdate = true;
    }
  }

  /** 第二张阴影图对准整个景区（patch 是景区地面的范围，四周再放宽八十米） */
  focusFar(patch) {
    const h = Math.max(patch.x1 - patch.x0, patch.z1 - patch.z0) / 2 + 80;
    const cam = this.sunFar.shadow.camera;
    cam.left = cam.bottom = -h;
    cam.right = cam.top = h;
    cam.updateProjectionMatrix();
    this.farHalf = h;
    this.sunFar.target.position.set((patch.x0 + patch.x1) / 2, 0, (patch.z0 + patch.z1) / 2);
    this.sunFar.target.updateMatrixWorld();
    this.sunFar.position.copy(this.sunFar.target.position).addScaledVector(this.sunDir, 1500);
    this.sunFar.shadow.needsUpdate = true;
  }

  /** 把进度 p 对应的天色套到天空着色器上（可见天空与环境贴图用的天空共享这些参数） */
  _applySky(p) {
    const s = blendKeys(ENV_KEYS.ruin, ENV_KEYS.restored, p);
    this.state = s;
    const su = this.sky.material.uniforms;
    su.turbidity.value = s.turbidity;
    su.rayleigh.value = s.rayleigh;
    su.mieCoefficient.value = s.mie;
    su.mieDirectionalG.value = s.mieG;
    this.clouds.cover = s.cover;
    this.clouds.uniforms.uCloudSun.value.set(...s.sunColor.map((v) => v ** 0.6)) // 云在一两公里高处，晒到的阳光比地面上的白
      .multiplyScalar((s.sunIntensity * s.cloudGain) / Math.PI);
    su.showSunDisc.value = s.sunDisc;
    su.envClamp.value = s.skyClamp;
    su.skyKnee.value = s.skyKnee;
    this.envUniforms.envClamp.value = s.envClamp;
    this.envUniforms.envDesat.value = s.envDesat;
    sunDirection(s.az, s.el, this.sunDir);
    su.sunPosition.value.copy(this.sunDir);
    this.clouds.sun.copy(this.sunDir);
    this.envGround.material.color.setRGB(s.ground[0], s.ground[1], s.ground[2]);
    return s;
  }

  /**
   * 预烘环境光：把从遗址到盛世的天色分成若干档，启动时一次烘好（每档一张环境贴图 + 雾色 + 天空漫射色）。
   * 复原过程中只是换贴图、插值颜色，不再有任何额外的渲染或回读 —— 实测在核显上现烘一次要 25ms，
   * 过渡途中每秒烘八次会造成明显的周期性卡顿。
   */
  /** 烘第 i 档天色的环境贴图。会改写天空参数：之后要重新套用当前进度 */
  _bakeStep(i) {
    const p = i / (this.baked.length - 1);
    const s = this._applySky(p);
    const rt = this.pmrem.fromScene(this.envScene, 0, 1, 12000, { size: 128 });
    this._probeHorizon();
    this.baked[i] = {
      rt,
      fog: this.horizon.clone().multiplyScalar(s.fogMul),
      glow: greyed(this.horizonGlow, 0.1).multiplyScalar(s.fogMul),
      // 遗址的低太阳把整圈天边都染黄，背着太阳看也是黄褐色的，像沙尘天：背阳一侧多收些灰、略偏冷
      anti: greyed(this.horizonAnti, 0.2 + 0.45 * (1 - p)).multiply(_c.setRGB(1 - 0.05 * (1 - p), 1, 1 + 0.08 * (1 - p))).multiplyScalar(s.fogMul),
      ambient: shared.uAmbient.value.clone(),
    };
  }

  /** 全部重烘（调天色参数时用） */
  prebake(steps = 9) {
    if (this.baked) for (const b of this.baked) if (b) b.rt.dispose();
    this.baked = new Array(steps).fill(null);
    for (let i = 0; i < steps; i++) this._bakeStep(i);
  }

  /**
   * 补烘一档还没烘过的。启动时只烘眼前用得上的两档，其余的等画面出来以后每帧补一档。
   * 返回是否烘了：烘了的话调用方要再 setProgress 一次，把天色套回当前进度。
   */
  bakeNext() {
    if (!this.baked) return false;
    const i = this.baked.indexOf(null);
    if (i < 0) return false;
    this._bakeStep(i);
    return true;
  }

  // p: 0 = 遗址, 1 = 盛世
  setProgress(p) {
    // 预烘会逐档改写天空参数，必须先做，再套用当前进度的天色
    if (!this.baked) {
      this.baked = new Array(9).fill(null);
      this._applySky(p);
      this.clouds.bakeNow(); // 天空要先有云，才能烘环境贴图
    }
    {
      const fp = Math.min(1, Math.max(0, p)) * (this.baked.length - 1);
      const a = Math.floor(fp);
      const b = Math.min(this.baked.length - 1, a + 1);
      if (!this.baked[a]) this._bakeStep(a);
      if (!this.baked[b]) this._bakeStep(b);
    }
    const s = this._applySky(p);

    this.sun.color.setRGB(s.sunColor[0], s.sunColor[1], s.sunColor[2]);
    this.sun.intensity = s.sunIntensity;
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 320);
    this.sunFar.position.copy(this.sunFar.target.position).addScaledVector(this.sunDir, 1500);
    shared.uSunDir.value.copy(this.sunDir);
    shared.uSunColor.value.copy(this.sun.color).multiplyScalar(s.sunIntensity);

    this.scene.environmentIntensity = s.envIntensity;
    this.renderer.toneMappingExposure = s.exposure;
    this.scene.fog.density = s.fogDensity;
    const f = Math.min(1, Math.max(0, p)) * (this.baked.length - 1);
    const i0 = Math.floor(f);
    const i1 = Math.min(this.baked.length - 1, i0 + 1);
    this.scene.environment = this.baked[Math.round(f)].rt.texture;
    this.scene.fog.color.lerpColors(this.baked[i0].fog, this.baked[i1].fog, f - i0);
    _c.lerpColors(this.baked[i0].glow, this.baked[i1].glow, f - i0).toArray(air.glow);
    _c.lerpColors(this.baked[i0].anti, this.baked[i1].anti, f - i0).toArray(air.anti);
    const hl = Math.hypot(this.sunDir.x, this.sunDir.z) || 1;
    air.sun.set([this.sunDir.x / hl, 0, this.sunDir.z / hl]);
    shared.uAmbient.value.lerpColors(this.baked[i0].ambient, this.baked[i1].ambient, f - i0);

    const g = this.pipeline.gradeUniforms;
    g.uSaturation.value = s.sat;
    g.uContrast.value = s.con;
    g.uTint.value.set(s.tint[0], s.tint[1], s.tint[2]);
    g.uLift.value.set(s.lift[0], s.lift[1], s.lift[2]);
    g.uVignette.value = s.vig;
    g.uGrain.value = s.grain;
    // 辉光只留给真正的高光（太阳、水面闪光、琉璃反光）：阈值必须高于被阳光照亮的汉白玉
    if (this.pipeline.bloom) {
      this.pipeline.bloom.threshold = s.bloomThreshold;
      this.pipeline.bloom.strength = s.bloomStrength;
    }

  }

  /**
   * 镜头进了屋（k = 1）：屋里只靠窗光，一屋子深色木器和绸缎，对比要比外面足；窗外的亮天不许在屋里晕开一片白雾。
   * 每帧都调，只改几个数
   */
  setIndoor(k, sat = 0.08) {
    const s = this.state;
    this.pipeline.gradeUniforms.uContrast.value = s.con * (1 + 0.1 * k);
    this.pipeline.gradeUniforms.uSaturation.value = s.sat * (1 + sat * k);
    if (this.pipeline.bloom) this.pipeline.bloom.strength = s.bloomStrength * (1 - 0.7 * k);
  }

  /** 朝几个方位（弧度，正北为 0 顺时针）、仰角的正切为 tan 的方向量天空的平均颜色；读不回来时返回 null */
  _probe(azimuths, tan) {
    const r = this.renderer;
    const sum = [0, 0, 0];
    let n = 0;
    try {
      for (const a of azimuths) {
        this.probeCam.position.set(0, 2, 0);
        this.probeCam.lookAt(Math.sin(a) * 100, 2 + tan * 100, -Math.cos(a) * 100);
        r.setRenderTarget(this.probeRT);
        r.render(this.envScene, this.probeCam);
        r.readRenderTargetPixels(this.probeRT, 0, 0, 8, 8, this.probeBuf);
        for (let i = 0; i < 64; i++) {
          const px = this.probeBuf.subarray(i * 4, i * 4 + 3);
          if (!Number.isFinite(px[0] + px[1] + px[2])) continue;
          for (let c = 0; c < 3; c++) sum[c] += Math.min(px[c], 8);
          n++;
        }
      }
    } catch (e) {
      n = 0;
    }
    return n ? sum.map((v) => v / n) : null;
  }

  _probeHorizon() {
    const r = this.renderer;
    const prev = r.getRenderTarget();
    // 雾色和草木的天光按没降饱和的天空来量：雾要和看得见的地平线接得上
    const desat = this.envUniforms.envDesat.value;
    this.envUniforms.envDesat.value = 0;
    const quarter = Math.PI / 2;
    const sunAz = this.state.az * D2R;
    const low = this._probe([0, 1, 2, 3].map((k) => k * quarter + 0.6), 0.09);
    const glow = this._probe([sunAz - 0.25, sunAz + 0.25], 0.06);
    const anti = this._probe([sunAz + Math.PI - 0.4, sunAz + Math.PI + 0.4], 0.06);
    // 再量一圈仰角 50° 的天空：与地平线加权，得到"天空漫射光"的近似色
    const up = this._probe([0, 1, 2, 3].map((k) => k * quarter + 0.2), 1.2);
    r.setRenderTarget(prev);
    this.envUniforms.envDesat.value = desat;
    if (!low) return;
    this.horizon.setRGB(...low);
    this.horizonGlow.setRGB(...(glow || low));
    this.horizonAnti.setRGB(...(anti || low));
    if (up) {
      const k = this.state.envIntensity;
      const c = low.map((v, i) => 0.4 * v + 0.6 * up[i]);
      // 草木不吃那么蓝的天光：向灰度收一半
      const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      shared.uAmbient.value.setRGB(...c.map((v) => (v * 0.5 + lum * 0.5) * k));
    }
  }

  // 调试用：现烘当前天色（正常运行走 prebake 的预烘结果）
  _regen() {
    const rt = this.pmrem.fromScene(this.envScene, 0, 1, 12000);
    if (this.envRT) this.envRT.dispose();
    this.envRT = rt;
    this.scene.environment = rt.texture;
    this._probeHorizon();
    const m = this.state.fogMul;
    this.scene.fog.color.setRGB(this.horizon.r * m, this.horizon.g * m, this.horizon.b * m);
  }

  update(dt) {
    this.clouds.update(dt * (1 + this.timeWarp), dt);
    // 云影跟着同一阵风走（单位：两百三十米一格）
    const o = this.clouds.off;
    air.cloud.set([o.x * 4.35 + CLOUD_SHADE_AT[0], o.y * 4.35 + CLOUD_SHADE_AT[1], (this.farHalf * 2) / 230]);
  }
}
