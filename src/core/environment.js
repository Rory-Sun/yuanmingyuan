import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { shared } from './shared.js';

const D2R = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// 方位角：正北为 0，顺时针；场景里 +x 是东，+z 是南（大水法坐北朝南）。
export function sunDirection(azDeg, elDeg, out = new THREE.Vector3()) {
  const az = azDeg * D2R;
  const el = elDeg * D2R;
  return out.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az));
}

// 两个关键帧：今日黄昏的遗址 / 乾隆年间晴朗的午后
// 数值是实测校准的：黄昏天空除日晕外亮度只有 0.1~0.3，晴天正午为 1~4，
// 所以两个时刻的曝光差三倍；skyClamp / envClamp 分别给可见天空和环境贴图封顶。
export const ENV_KEYS = {
  ruin: {
    az: 214, el: 17,
    turbidity: 5.5, rayleigh: 1.0, mie: 0.007, mieG: 0.85,
    cover: 0.42, density: 0.5, cloudElev: 0.55, sunDisc: 0.01,
    skyClamp: 7, envClamp: 1.6,
    sunColor: [1.0, 0.8, 0.58], sunIntensity: 7.2,
    envIntensity: 1.0, exposure: 0.5,
    bloomThreshold: 3.6, bloomStrength: 0.2,
    fogDensity: 0.0036, fogMul: 0.9,
    ground: [0.03, 0.026, 0.016], envDesat: 0,
    sat: 0.9, con: 1.06, tint: [1.035, 1.0, 0.95], lift: [0.006, 0.008, 0.016], vig: 0.4, grain: 0.03,
  },
  restored: {
    az: 216, el: 40,
    turbidity: 4.2, rayleigh: 0.78, mie: 0.005, mieG: 0.8,
    cover: 0.36, density: 0.42, cloudElev: 0.5, sunDisc: 0.01,
    skyClamp: 14, envClamp: 5,
    sunColor: [1.0, 0.93, 0.82], sunIntensity: 9.5,
    envIntensity: 0.8, exposure: 0.3,
    bloomThreshold: 6.5, bloomStrength: 0.12,
    fogDensity: 0.0019, fogMul: 0.95,
    // 背阴处的光有两个来源：头顶的蓝天，和四周晒着的地面反上来的光。
    // 地面：晒着的石板和草地反上来的光约是天空平均亮度的三分之一，颜色近于中性 —— 给得太暗、太黄，背阴的白石头就只剩蓝天光，蓝得像刷了漆；
    //       给得太亮，背阴面又和向阳面拉不开，画面发平（试过 0.78：阴影亮了四分之一，还偏暖）。
    // 天空：晴空的蓝在线性光里饱和得很（蓝是红的四倍），而人眼和相机都会做白平衡，看到的背阴面只是"偏冷的灰"。
    //       所以烘进环境贴图（只管补光和反射）的天空降四分之一饱和；看得见的天空、雾色、草木的天光不受影响。
    // 实测：背阴汉白玉的蓝红比从 1.22–1.33 降到 1.08–1.13，亮度只高了一成。遗址的黄昏不动。
    // 地面的反光略偏暖（石板和草地本来就是暖灰）：背阴面于是下暖上冷，有了冷暖的层次，不再是一片冷灰
    ground: [0.56, 0.48, 0.36], envDesat: 0.25,
    sat: 1.04, con: 1.06, tint: [1.045, 1.0, 0.94], lift: [0, 0, 0], vig: 0.22, grain: 0.012,
  },
};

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
    this.cloudTime = 40;
    this.timeWarp = 0;
    this.dirty = true;
    this.lastRegen = -1;
    this.sunDir = new THREE.Vector3();

    // 天空亮度要封顶（保持色相地压暗）：日晕的亮度是天空其余部分的几百上千倍。
    // 可见天空不封顶，辉光会把整屏洗白；环境贴图不封顶，日晕会变成一盏"没有阴影的太阳"，
    // 把所有朝向它的面照得过曝。直射部分交给平行光（有阴影）。
    const skyFrag = Sky.SkyShader.fragmentShader
      .replace('uniform float time;', 'uniform float time; uniform float envClamp; uniform float envDesat;')
      .replace(
        'gl_FragColor = vec4( texColor, 1.0 );',
        'vec3 yC = mix( texColor, vec3( dot( texColor, vec3( 0.2126, 0.7152, 0.0722 ) ) ), envDesat ); gl_FragColor = vec4( yC * min( 1.0, envClamp / max( max( yC.r, yC.g ), max( yC.b, 1e-4 ) ) ), 1.0 );',
      );
    if (!skyFrag.includes('envDesat ); gl_FragColor')) throw new Error('天空着色器的出口变了，补丁没打上');
    const makeSky = (uniforms) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.ShaderMaterial({ name: 'YmySky', uniforms, vertexShader: Sky.SkyShader.vertexShader, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false }),
      );
      m.scale.setScalar(5000);
      m.frustumCulled = false;
      return m;
    };
    this.sky = makeSky({ ...THREE.UniformsUtils.clone(Sky.SkyShader.uniforms), envClamp: { value: 12 }, envDesat: { value: 0 } });
    this.sky.renderOrder = -10;
    scene.add(this.sky);

    // 烘环境贴图用的独立场景：同一片天空（共享参数，但不画太阳圆盘、封顶更低）+ 一块代表大地的暗色圆盘
    this.envScene = new THREE.Scene();
    const u = this.sky.material.uniforms;
    const eu = { ...u, showSunDisc: { value: 0 }, envClamp: { value: 1.6 }, envDesat: { value: 0.25 } };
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

    scene.fog = new THREE.FogExp2(0x8a8f96, 0.003);

    this.probeRT = new THREE.WebGLRenderTarget(8, 8, { type: THREE.FloatType, depthBuffer: false });
    this.probeCam = new THREE.PerspectiveCamera(9, 1, 1, 20000);
    this.probeBuf = new Float32Array(8 * 8 * 4);
    this.horizon = new THREE.Color(0.5, 0.55, 0.6);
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
    const sh = this.sun.shadow;
    if (sh.mapSize.x === size) return;
    sh.mapSize.set(size, size);
    if (sh.map) {
      sh.map.dispose();
      sh.map = null;
    }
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
    su.cloudCoverage.value = s.cover;
    su.cloudDensity.value = s.density;
    su.cloudElevation.value = s.cloudElev;
    su.showSunDisc.value = s.sunDisc;
    su.envClamp.value = s.skyClamp;
    this.envUniforms.envClamp.value = s.envClamp;
    this.envUniforms.envDesat.value = s.envDesat;
    sunDirection(s.az, s.el, this.sunDir);
    su.sunPosition.value.copy(this.sunDir);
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
    const s = this._applySky(i / (this.baked.length - 1));
    const rt = this.pmrem.fromScene(this.envScene, 0, 1, 12000, { size: 128 });
    this._probeHorizon();
    this.baked[i] = {
      rt,
      fog: this.horizon.clone().multiplyScalar(s.fogMul),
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
    if (!this.baked) this.baked = new Array(9).fill(null);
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

  _probeHorizon() {
    const r = this.renderer;
    const prev = r.getRenderTarget();
    // 雾色和草木的天光按没降饱和的天空来量：雾要和看得见的地平线接得上
    const desat = this.envUniforms.envDesat.value;
    this.envUniforms.envDesat.value = 0;
    let ar = 0;
    let ag = 0;
    let ab = 0;
    let n = 0;
    try {
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + 0.6;
        this.probeCam.position.set(0, 2, 0);
        this.probeCam.lookAt(Math.sin(a) * 100, 2 + 9, -Math.cos(a) * 100);
        r.setRenderTarget(this.probeRT);
        r.render(this.envScene, this.probeCam);
        r.readRenderTargetPixels(this.probeRT, 0, 0, 8, 8, this.probeBuf);
        for (let i = 0; i < 64; i++) {
          const R = this.probeBuf[i * 4];
          const G = this.probeBuf[i * 4 + 1];
          const B = this.probeBuf[i * 4 + 2];
          if (Number.isFinite(R + G + B)) {
            ar += Math.min(R, 8);
            ag += Math.min(G, 8);
            ab += Math.min(B, 8);
            n++;
          }
        }
      }
    } catch (e) {
      n = 0;
    }
    // 再量一圈仰角 50° 的天空：与地平线加权，得到"天空漫射光"的近似色
    let ur = 0;
    let ug = 0;
    let ub = 0;
    let un = 0;
    try {
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + 0.2;
        this.probeCam.lookAt(Math.sin(a) * 100, 2 + 120, -Math.cos(a) * 100);
        r.setRenderTarget(this.probeRT);
        r.render(this.envScene, this.probeCam);
        r.readRenderTargetPixels(this.probeRT, 0, 0, 8, 8, this.probeBuf);
        for (let i = 0; i < 64; i++) {
          const R = this.probeBuf[i * 4];
          const G = this.probeBuf[i * 4 + 1];
          const B = this.probeBuf[i * 4 + 2];
          if (Number.isFinite(R + G + B)) {
            ur += Math.min(R, 8);
            ug += Math.min(G, 8);
            ub += Math.min(B, 8);
            un++;
          }
        }
      }
    } catch (e) {
      un = 0;
    }
    r.setRenderTarget(prev);
    this.envUniforms.envDesat.value = desat;
    if (n > 0) this.horizon.setRGB(ar / n, ag / n, ab / n);
    if (n > 0 && un > 0) {
      const k = this.state.envIntensity;
      const cr = (0.4 * ar) / n + (0.6 * ur) / un;
      const cg = (0.4 * ag) / n + (0.6 * ug) / un;
      const cb = (0.4 * ab) / n + (0.6 * ub) / un;
      // 草木不吃那么蓝的天光：向灰度收一半
      const lum = 0.2126 * cr + 0.7152 * cg + 0.0722 * cb;
      shared.uAmbient.value.setRGB((cr * 0.5 + lum * 0.5) * k, (cg * 0.5 + lum * 0.5) * k, (cb * 0.5 + lum * 0.5) * k);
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
    this.cloudTime += dt * (1 + this.timeWarp);
    this.sky.material.uniforms.time.value = this.cloudTime;
  }
}
