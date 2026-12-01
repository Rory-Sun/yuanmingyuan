import * as THREE from 'three';

const smooth = (t) => t * t * (3 - 2 * t);

// 复原全程的运镜：从残垣前的低机位，缓缓后退升起，落在盛世全景
const KEYS = [
  { p: 0.0, pos: [-17, 2.4, 25], tgt: [1.5, 5.2, -3] },
  { p: 0.35, pos: [-23, 4.6, 34], tgt: [0.8, 5.6, -5] },
  { p: 0.7, pos: [-27, 7.2, 45], tgt: [0.2, 6.8, -7] },
  { p: 1.0, pos: [-25, 7.6, 52], tgt: [0, 7.2, -7] },
];

// 固定机位。hero 随状态取首尾两个关键帧
export const VIEWS = [
  { id: 'hero', name: '经典视角' },
  { id: 'throne', name: '御座观水', pos: [0, 3.1, 50.6], tgt: [0, 7.6, -6] },
  { id: 'niche', name: '石龛近景', pos: [7.5, 3.4, 13], tgt: [0, 6.4, -1] },
  { id: 'hall', name: '远瀛观', pos: [-10, 7.4, -4.2], tgt: [0, 10.6, -19] },
  { id: 'hyt', name: '海晏堂', pos: [-178, 8.5, 31], tgt: [-134, 5.5, 8] },
  { id: 'zodiac', name: '十二生肖', pos: [-161, 8.5, 8], tgt: [-140, 2.2, 8] },
  { id: 'aerial', name: '鸟瞰全景', pos: [-78, 96, 140], tgt: [-72, 0, 8] },
];

/**
 * 镜头调度。三种状态：
 *   自动（auto）：镜头位置由复原进度决定，拖动时间轴也会带着镜头走；
 *   飞行（tween）：点击机位后平滑飞过去；
 *   自由：用户一旦拖动画面，就把镜头完全交还给用户。
 */
export class Director {
  constructor(camera, controls) {
    this.camera = camera;
    this.controls = controls;
    this.auto = true;
    this.tween = null;
    this.blend = 1; // 从"用户当前机位"过渡到"自动机位"的进度
    this.from = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
    this.pos = new THREE.Vector3();
    this.tgt = new THREE.Vector3();
    controls.addEventListener('start', () => {
      this.auto = false;
      this.tween = null;
    });
  }

  poseAt(p, pos, tgt) {
    let i = 0;
    while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const t = smooth(Math.min(1, Math.max(0, (p - a.p) / (b.p - a.p))));
    pos.set(a.pos[0] + (b.pos[0] - a.pos[0]) * t, a.pos[1] + (b.pos[1] - a.pos[1]) * t, a.pos[2] + (b.pos[2] - a.pos[2]) * t);
    tgt.set(a.tgt[0] + (b.tgt[0] - a.tgt[0]) * t, a.tgt[1] + (b.tgt[1] - a.tgt[1]) * t, a.tgt[2] + (b.tgt[2] - a.tgt[2]) * t);
  }

  /** 重新接管镜头（按下"复原"时）：从当前机位平滑并入自动运镜 */
  takeOver() {
    this.tween = null;
    this.auto = true;
    this.blend = 0;
    this.from.pos.copy(this.camera.position);
    this.from.tgt.copy(this.controls.target);
  }

  flyTo(pos, tgt, seconds = 2.2) {
    this.auto = false;
    this.tween = {
      t: 0,
      dur: seconds,
      p0: this.camera.position.clone(),
      t0: this.controls.target.clone(),
      p1: new THREE.Vector3(...pos),
      t1: new THREE.Vector3(...tgt),
    };
  }

  goView(id, progress) {
    const v = VIEWS.find((x) => x.id === id);
    if (!v) return;
    if (id === 'hero') {
      this.poseAt(progress, this.pos, this.tgt);
      this.flyTo(this.pos.toArray(), this.tgt.toArray());
      this.tween.thenAuto = true;
    } else this.flyTo(v.pos, v.tgt);
  }

  update(dt, progress) {
    if (this.tween) {
      const tw = this.tween;
      tw.t += dt;
      const k = smooth(Math.min(1, tw.t / tw.dur));
      this.camera.position.lerpVectors(tw.p0, tw.p1, k);
      // 飞行途中略微抬高，避免贴地穿过建筑
      this.camera.position.y += Math.sin(Math.PI * k) * Math.min(8, tw.p0.distanceTo(tw.p1) * 0.08);
      this.controls.target.lerpVectors(tw.t0, tw.t1, k);
      if (tw.t >= tw.dur) {
        this.tween = null;
        if (tw.thenAuto) {
          this.auto = true;
          this.blend = 1;
        }
      }
    } else if (this.auto) {
      this.poseAt(progress, this.pos, this.tgt);
      if (this.blend < 1) {
        this.blend = Math.min(1, this.blend + dt / 2.4);
        const k = smooth(this.blend);
        this.camera.position.lerpVectors(this.from.pos, this.pos, k);
        this.controls.target.lerpVectors(this.from.tgt, this.tgt, k);
      } else {
        this.camera.position.copy(this.pos);
        this.controls.target.copy(this.tgt);
      }
    }
  }
}
