import * as THREE from 'three';

/**
 * 自由漫游。机位只是"飞过去"的快捷入口，到了以后镜头完全归用户：
 *   俯瞰（原来的样子）：拖动绕着注视点转，滚轮朝鼠标指的地方推近，点一下画面就把那一点挪到跟前；
 *   步行：人站在地上（或者台阶、楼板上），拖动是原地环顾 —— 能平视、能抬头，点哪里走到哪里，滚轮进退，可以走进屋里。
 * 两种状态下 WASD / 方向键都能平移，Q / E 降、升。不做碰撞：墙可以穿过去（"不加束缚"），只是不让镜头钻到地面以下。
 *
 * 步行是借轨道控制器实现的：把注视点放在镜头前半米，绕着它转就等于原地转头，触摸屏上也照样能用。
 * 点的是哪里，读的是刚画完那一帧的深度图（场景已经合批成几百个大网格，拿射线一个个三角形去试要卡一下）。
 */
const EYE = 1.7; // 眼高
const NEAR = 0.5; // 步行时注视点在镜头前多远
const ORBIT = { minDistance: 2, maxPolarAngle: Math.PI * 0.497, minPolarAngle: 0, rotateSpeed: 1, near: 0.4 };
const WALK = { minDistance: 0.02, maxPolarAngle: Math.PI * 0.96, minPolarAngle: Math.PI * 0.04, rotateSpeed: -0.42, near: 0.2 }; // 转速取负：拖动是"抓着画面拖"（往右拖，景物跟着往右走），和街景的习惯一样

const PickShader = {
  uniforms: { tDepth: { value: null }, uUv: { value: new THREE.Vector2() }, uStep: { value: new THREE.Vector2() } },
  vertexShader: /* glsl */ `void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }`,
  // 一行三个像素：点中的那一点、它右边一点、它上边一点（后两个用来算那里的面朝哪边）
  fragmentShader: /* glsl */ `
    uniform sampler2D tDepth;
    uniform vec2 uUv;
    uniform vec2 uStep;
    void main() {
      vec2 uv = uUv;
      if ( gl_FragCoord.x > 2.0 ) uv.y += uStep.y;
      else if ( gl_FragCoord.x > 1.0 ) uv.x += uStep.x;
      gl_FragColor = vec4( texture2D( tDepth, uv ).x, 0.0, 0.0, 1.0 );
    }`,
};

export class Roam {
  /**
   * @param {{ camera, controls, director, renderer, pipeline, canvas, groundY: (x:number, z:number)=>number, onMode?: (walk:boolean)=>void }} o
   */
  constructor(o) {
    Object.assign(this, o);
    this.walk = false;
    this.keys = new Set();
    this.push = 0; // 步行时滚轮攒下的、还没走完的路
    this._rt = new THREE.WebGLRenderTarget(3, 1, { depthBuffer: false, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this._mat = new THREE.ShaderMaterial({ ...PickShader, depthTest: false, depthWrite: false });
    this._quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this._mat);
    this._quad.frustumCulled = false;
    this._cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this._px = new Float32Array(12);
    this._applied = null;

    const c = this.canvas;
    let down = null;
    c.addEventListener('pointerdown', (e) => {
      down = e.button === 0 && e.isPrimary ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
    });
    c.addEventListener('pointerup', (e) => {
      if (!down || e.button !== 0) return;
      const still = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5 && performance.now() - down.t < 400;
      down = null;
      if (still) this.click(e.clientX, e.clientY);
    });
    c.addEventListener('wheel', (e) => this._wheel(e), { passive: false });
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
      if (MOVE[e.code]) {
        this.keys.add(e.code);
        e.preventDefault();
      } else if (e.code === 'KeyF') this.toggle();
      this.fast = e.shiftKey;
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      this.fast = e.shiftKey;
    });
    window.addEventListener('blur', () => this.keys.clear());
    this.controls.zoomToCursor = true;
  }

  /** 屏幕上这一点画的是哪里。返回 { p: 世界坐标, n: 那里的面朝哪边 }；点在天上返回 null */
  pick(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const rt = this.pipeline.sceneRT;
    const u = (clientX - rect.left) / rect.width;
    const v = 1 - (clientY - rect.top) / rect.height;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    const sx = 3 / rt.width;
    const sy = 3 / rt.height;
    this._mat.uniforms.tDepth.value = rt.depthTexture;
    this._mat.uniforms.uUv.value.set(u, v);
    this._mat.uniforms.uStep.value.set(sx, sy);
    const r = this.renderer;
    const prev = r.getRenderTarget();
    r.setRenderTarget(this._rt);
    r.render(this._quad, this._cam);
    r.readRenderTargetPixels(this._rt, 0, 0, 3, 1, this._px);
    r.setRenderTarget(prev);
    const at = (i, du, dv) => {
      const d = this._px[i * 4];
      if (d >= 0.999999) return null;
      return new THREE.Vector3((u + du) * 2 - 1, (v + dv) * 2 - 1, d * 2 - 1).unproject(this.camera);
    };
    this.camera.updateMatrixWorld();
    const p = at(0, 0, 0);
    if (!p || p.distanceTo(this.camera.position) > 1400) return null; // 天空、远山
    const a = at(1, sx, 0);
    const b = at(2, 0, sy);
    const n = new THREE.Vector3(0, 0, 0);
    if (a && b) {
      n.crossVectors(a.sub(p), b.sub(p)).normalize();
      if (n.dot(_v.subVectors(this.camera.position, p)) < 0) n.negate();
    }
    return { p, n };
  }

  /** 点了一下画面（没有拖动） */
  click(x, y) {
    const hit = this.pick(x, y);
    if (!hit) return;
    const cam = this.camera.position;
    if (this.walk) return this.walkTo(hit);
    // 俯瞰：把点中的地方挪到画面中央，顺便靠近四成；已经很近了就落地走过去
    const off = _v.subVectors(cam, this.controls.target);
    const d = off.length() * 0.6;
    if (d < 7) return this.walkTo(hit);
    const pos = hit.p.clone().addScaledVector(off.normalize(), d);
    pos.y = Math.max(pos.y, this.groundY(pos.x, pos.z) + 1);
    this._glide(pos, hit.p, 1.1);
  }

  /** 走到点中的地方：点的是地面、台面、楼板就站上去；点的是墙就走到墙跟前 */
  walkTo({ p, n }) {
    const cam = this.camera.position;
    const dir = _v.set(p.x - cam.x, 0, p.z - cam.z);
    if (dir.length() < 0.3) this.camera.getWorldDirection(dir).setY(0);
    dir.normalize();
    const foot = p.clone();
    if (n.y < 0.6) {
      foot.addScaledVector(dir, -1.3);
      foot.y = this.walk ? cam.y - EYE : this.groundY(foot.x, foot.z);
    }
    const pos = foot.clone();
    pos.y = Math.max(foot.y, this.groundY(foot.x, foot.z)) + EYE;
    const tgt = pos.clone().addScaledVector(dir, NEAR);
    this._setWalk(true);
    this._glide(pos, tgt, Math.min(2.4, Math.max(0.6, pos.distanceTo(cam) / 9)));
  }

  /** 步行 ⇄ 俯瞰 */
  toggle() {
    const cam = this.camera.position;
    const dir = this.camera.getWorldDirection(new THREE.Vector3()).setY(0);
    if (dir.length() < 1e-3) dir.set(0, 0, -1);
    dir.normalize();
    if (this.walk) {
      // 升空：往后上方退开，看着刚才站的地方前面一点
      this._setWalk(false);
      const pos = cam.clone().addScaledVector(dir, -26);
      pos.y = Math.max(cam.y, this.groundY(pos.x, pos.z)) + 16;
      const tgt = cam.clone().addScaledVector(dir, 6);
      tgt.y = cam.y - EYE;
      this._glide(pos, tgt, 1.6);
    } else {
      // 落地：落在正看着的那一点跟前
      const t = this.controls.target;
      const back = Math.min(6, Math.hypot(t.x - cam.x, t.z - cam.z));
      const pos = new THREE.Vector3(t.x - dir.x * back, 0, t.z - dir.z * back);
      pos.y = this.groundY(pos.x, pos.z) + EYE;
      this._setWalk(true);
      this._glide(pos, pos.clone().addScaledVector(dir, NEAR), Math.min(2.6, Math.max(1, pos.distanceTo(cam) / 30)));
    }
  }

  /** 直接站到一个地方（"进屋"用）：pos 是眼睛的位置，朝着 look */
  stand(pos, look) {
    this.push = 0;
    this._free();
    this._setWalk(true);
    this.camera.position.set(...pos);
    const dir = _v.set(...look).sub(this.camera.position).normalize();
    this.controls.target.copy(this.camera.position).addScaledVector(dir, NEAR);
  }

  /** 记下 / 放回镜头（"出来"用：回到进屋之前的地方） */
  pose() {
    return { pos: this.camera.position.clone(), tgt: this.controls.target.clone(), walk: this.walk };
  }

  restore(o) {
    this.push = 0;
    this._free();
    this._setWalk(o.walk);
    this.camera.position.copy(o.pos);
    this.controls.target.copy(o.tgt);
  }

  _glide(pos, tgt, seconds) {
    this.push = 0;
    this.director.flyTo(pos.toArray(), tgt.toArray(), seconds, true);
  }

  _setWalk(on) {
    if (this.walk === on) return;
    this.walk = on;
    this.push = 0;
    this.onMode?.(on);
  }

  _free() {
    this.director.auto = false;
    this.director.tween = null;
  }

  _wheel(e) {
    const c = this.controls;
    if (this.walk) {
      e.preventDefault();
      this._free();
      this.push += -Math.sign(e.deltaY) * Math.min(3, Math.max(0.3, Math.abs(e.deltaY) / 100)) * (e.shiftKey ? 4.5 : 1.5);
    } else if (e.deltaY < 0 && !this.director.tween && this.camera.position.distanceTo(c.target) <= ORBIT.minDistance + 0.15) {
      // 俯瞰时推到头了还在往前推：就地改成步行
      const dir = this.camera.getWorldDirection(new THREE.Vector3());
      this._free();
      this._setWalk(true);
      c.target.copy(this.camera.position).addScaledVector(dir, NEAR);
      this.push += 1.5;
    }
  }

  /** 每帧调一次，在运镜之后、轨道控制器之前 */
  update(dt) {
    const { camera, controls: c, director: d } = this;
    const cam = camera.position;
    // 机位、景点的飞行，或者自动运镜接手了：步行结束
    if (this.walk && ((d.tween && !d.tween.roam) || d.auto || (!d.tween && cam.distanceTo(c.target) > 1.5))) this._setWalk(false);

    // 飞行途中镜头和注视点的相对位置是插出来的，先不设限，免得轨道控制器把它掰回去
    const L = this.walk || d.tween ? WALK : ORBIT;
    if (this._applied !== L || this._walkApplied !== this.walk) {
      this._applied = L;
      this._walkApplied = this.walk;
      c.minDistance = L.minDistance;
      c.maxPolarAngle = L.maxPolarAngle;
      c.minPolarAngle = L.minPolarAngle;
      c.rotateSpeed = this.walk ? WALK.rotateSpeed : ORBIT.rotateSpeed;
      c.enableZoom = !this.walk;
      c.enablePan = !this.walk;
      const near = this.walk ? WALK.near : ORBIT.near;
      if (camera.near !== near) {
        camera.near = near;
        camera.updateProjectionMatrix();
      }
    }

    // 键盘平移：前后左右贴着地平面走，Q / E 降、升
    let f = 0;
    let s = 0;
    let u = 0;
    for (const k of this.keys) {
      const m = MOVE[k];
      f += m[0];
      s += m[1];
      u += m[2];
    }
    const move = _m.set(0, 0, 0);
    if (f || s || u) {
      this._free();
      const fw = camera.getWorldDirection(_v).setY(0);
      if (fw.length() < 1e-3) fw.set(0, 0, -1);
      fw.normalize();
      const speed = (this.walk ? 5 : Math.max(8, cam.distanceTo(c.target) * 0.7)) * (this.fast ? 3.2 : 1) * dt;
      move.set(fw.x * f - fw.z * s, u, fw.z * f + fw.x * s).normalize().multiplyScalar(speed);
    }
    if (this.walk && Math.abs(this.push) > 1e-3) {
      const step = this.push * Math.min(1, dt * 7);
      this.push -= step;
      move.addScaledVector(camera.getWorldDirection(_v), step);
    }
    if (move.lengthSq() > 0) {
      cam.add(move);
      c.target.add(move);
    }

    // 不钻到地下
    if (!d.tween && !d.auto) {
      const lift = this.groundY(cam.x, cam.z) + 0.3 - cam.y;
      if (lift > 0) {
        cam.y += lift;
        if (this.walk) c.target.y += lift;
      }
    }
  }
}

// [前, 右, 上]
const MOVE = {
  KeyW: [1, 0, 0], ArrowUp: [1, 0, 0],
  KeyS: [-1, 0, 0], ArrowDown: [-1, 0, 0],
  KeyA: [0, -1, 0], ArrowLeft: [0, -1, 0],
  KeyD: [0, 1, 0], ArrowRight: [0, 1, 0],
  KeyQ: [0, 0, -1], KeyE: [0, 0, 1],
};
const _v = new THREE.Vector3();
const _m = new THREE.Vector3();
