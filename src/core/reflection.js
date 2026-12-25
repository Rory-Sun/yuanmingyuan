import * as THREE from 'three';

const _n = new THREE.Vector3();
const _planePos = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _view = new THREE.Vector3();
const _look = new THREE.Vector3();
const _target = new THREE.Vector3();
const _rot = new THREE.Matrix4();
const _plane = new THREE.Plane();
const _clip = new THREE.Vector4();
const _q = new THREE.Vector4();
const _size = new THREE.Vector2();
const _color = new THREE.Color();

/**
 * 水面倒影。
 * 把相机沿水面镜像到"水下"，用它把场景低分辨率地再画一遍，水面着色器再按菲涅耳把这张图混进去：
 * 远处的水面像镜子，映出石龛与殿宇；脚下的水面仍能看到池底。
 *
 * 做法与 three.js 的 Reflector 相同（镜像相机 + 斜裁剪面，把水面以下的东西裁掉），区别是：
 *   - 不自带镜面材质，只提供贴图和投影矩阵，供我们自己的水面材质使用；
 *   - 贴图带透明度：没有东西的地方是 0，水面在那里继续用环境贴图里的天空，不会重复叠加；
 *   - 分辨率、隔几帧重画一次都可调，画质"低"档直接关闭；
 *   - 画面里一个像素的水都没露出来（站在殿前、院子里，湖被房子和山挡着），就不画。
 * 着色器程序与主画面共用（同样是画到 HDR 缓冲），所以打开倒影不会引起额外的编译卡顿。
 */
export class PlanarReflection {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.scale = 0.5; // 倒影贴图相对画面的边长比例
    this.every = 1; // 每几帧重画一次
    this.hidden = []; // 画倒影时要藏起来的物体：水面自己、天空、草丛
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 });
    this.camera = new THREE.PerspectiveCamera();
    this.uniforms = {
      uRefl: { value: this.target.texture },
      uReflMatrix: { value: new THREE.Matrix4() }, // 世界坐标 → 倒影贴图坐标
      uReflOn: { value: 0 },
    };
    this._tick = 0;
    this.ms = 0;
    this.waters = []; // 盯着的水面，见 watch()
    this.blank = 0; // 接连几帧没看见水了
    this.before = null; // (镜像相机, 倒影贴图高)：画之前按这台相机排一份要画的清单（见 drawlist.js）
  }

  hide(...objects) {
    for (const o of objects) if (o) this.hidden.push(o);
  }

  /**
   * 盯着这几片水面：主画面画到它们时让显卡数一数有没有像素露出来（遮挡查询，水面在不透明的东西之后画，挡住的不算）。
   * 结果要晚一两帧才拿得到，所以水刚从墙后头露出一条边的那两帧没有倒影
   */
  watch(camera, ...meshes) {
    const gl = this.renderer.getContext();
    const ANY = gl.ANY_SAMPLES_PASSED_CONSERVATIVE;
    for (const mesh of meshes) {
      const w = { query: gl.createQuery(), waiting: false, open: false };
      mesh.onBeforeRender = (r, s, cam) => {
        if (cam !== camera || w.waiting) return;
        gl.beginQuery(ANY, w.query);
        w.waiting = w.open = true;
      };
      mesh.onAfterRender = () => {
        if (w.open) gl.endQuery(ANY);
        w.open = false;
      };
      this.waters.push(w);
    }
  }

  /** 收上几帧的结果，返回画面里有没有水。拿不准（结果还没回来）的时候维持原状 */
  _seen() {
    const gl = this.renderer.getContext();
    let seen = false;
    let waiting = false;
    for (const w of this.waters) {
      if (!w.waiting) continue;
      if (!gl.getQueryParameter(w.query, gl.QUERY_RESULT_AVAILABLE)) waiting = true;
      else {
        w.waiting = false;
        if (gl.getQueryParameter(w.query, gl.QUERY_RESULT)) seen = true;
      }
    }
    if (seen) this.blank = 0;
    else if (!waiting) this.blank++;
    return this.blank < 8;
  }

  off() {
    this.uniforms.uReflOn.value = 0;
    this._tick = 0;
  }

  /** level 为当前水位。force = 无视隔帧设置，立即重画（出图时用） */
  render(camera, level, force = false) {
    if (this.scale <= 0) return this.off();
    _camPos.setFromMatrixPosition(camera.matrixWorld);
    if (_camPos.y < level + 0.05) return this.off();
    if (!this._seen() && !force) return this.off();
    if (!force && this._tick++ % this.every !== 0) return;

    const r = this.renderer;
    r.getDrawingBufferSize(_size);
    const w = Math.max(2, Math.round(_size.x * this.scale));
    const h = Math.max(2, Math.round(_size.y * this.scale));
    if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);

    // 镜像相机
    _n.set(0, 1, 0);
    _planePos.set(0, level, 0);
    _view.subVectors(_planePos, _camPos).reflect(_n).negate().add(_planePos);
    _rot.extractRotation(camera.matrixWorld);
    _look.set(0, 0, -1).applyMatrix4(_rot).add(_camPos);
    _target.subVectors(_planePos, _look).reflect(_n).negate().add(_planePos);
    const vc = this.camera;
    vc.position.copy(_view);
    vc.up.set(0, 1, 0).applyMatrix4(_rot).reflect(_n);
    vc.lookAt(_target);
    vc.near = camera.near;
    vc.far = camera.far;
    vc.updateMatrixWorld();
    vc.projectionMatrix.copy(camera.projectionMatrix);
    // 倒影是左右镜像的，相机若有视口偏移也要跟着镜像
    vc.projectionMatrix.elements[8] *= -1;
    vc.projectionMatrix.elements[12] *= -1;

    this.uniforms.uReflMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);

    // 斜裁剪面：把近裁剪面换成水面，水下的东西不进倒影（Lengyel 的 oblique frustum）
    _plane.setFromNormalAndCoplanarPoint(_n, _planePos).applyMatrix4(vc.matrixWorldInverse);
    _clip.set(_plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant);
    const pm = vc.projectionMatrix.elements;
    _q.x = (Math.sign(_clip.x) + pm[8]) / pm[0];
    _q.y = (Math.sign(_clip.y) + pm[9]) / pm[5];
    _q.z = -1;
    _q.w = (1 + pm[10]) / pm[14];
    _clip.multiplyScalar(2 / _clip.dot(_q));
    pm[2] = _clip.x;
    pm[6] = _clip.y;
    pm[10] = _clip.z + 1 - 0.003;
    pm[14] = _clip.w;
    vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();

    const t0 = performance.now();
    const prevTarget = r.getRenderTarget();
    const prevAlpha = r.getClearAlpha();
    r.getClearColor(_color);
    const was = this.hidden.map((o) => o.visible);
    for (const o of this.hidden) o.visible = false;
    this.before?.(vc, h);
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(this.target);
    r.state.buffers.depth.setMask(true);
    r.clear();
    r.render(this.scene, vc);
    r.setRenderTarget(prevTarget);
    r.setClearColor(_color, prevAlpha);
    this.hidden.forEach((o, i) => (o.visible = was[i]));
    this.uniforms.uReflOn.value = 1;
    this.ms = performance.now() - t0;
  }
}
