import * as THREE from 'three';
import { extrudeOutline, merge, xf } from './kit.js';

// 鱼龙（海晏堂水池两侧石台外端卧着的那一条）。
// 铜版画《海晏堂西面》上只看得出"一条头朝外、尾巴翻上去的鱼形兽"，细部看不清。
// 这里的样子是照巴洛克喷泉上常见的"海豚"和中国石雕里的鳌鱼凑的 —— 鼓额、翻鼻、张嘴，身上满披鱼鳞，
// 背上一道锯齿鳍，尾巴三叶张开：是我的推断，不是照原物做的。
// 原点在肚子底下正中，头在 +x 一端，长约 1.6 米、高约 1.4 米。

export function dragonFish() {
  // 脊线：从吻尖（+x，略上翘）经头、身，到翻上去的尾根
  const spine = new THREE.CatmullRomCurve3(
    [[1.02, 0.5], [0.9, 0.42], [0.72, 0.36], [0.46, 0.33], [0.12, 0.25], [-0.2, 0.26], [-0.44, 0.42], [-0.53, 0.7], [-0.44, 0.96], [-0.26, 1.08], [-0.1, 1.06]].map(([x, y]) => new THREE.Vector3(x, y, 0)),
  );
  // 沿脊线的粗细（半高）：吻细、额鼓、颈略收、腹最粗、往尾巴收尖
  const KEY = [[0, 0.05], [0.05, 0.1], [0.12, 0.2], [0.2, 0.27], [0.29, 0.24], [0.42, 0.25], [0.6, 0.17], [0.8, 0.1], [1, 0.05]];
  const rad = (t) => {
    for (let k = 1; k < KEY.length; k++) {
      if (t <= KEY[k][0]) {
        const u = (t - KEY[k - 1][0]) / (KEY[k][0] - KEY[k - 1][0]);
        return KEY[k - 1][1] + (KEY[k][1] - KEY[k - 1][1]) * u * u * (3 - 2 * u);
      }
    }
    return KEY[KEY.length - 1][1];
  };
  // 脊线上一点的位置和"背"的方向（垂直于脊线、朝上或朝外的一侧）
  const frame = (t) => {
    const p = spine.getPoint(t);
    const tg = spine.getTangent(t);
    return { p, tg, up: new THREE.Vector3(tg.y, -tg.x, 0) }; // 脊线从头走到尾，背在行进方向的右手边
  };

  const N = 200;
  const M = 48;
  const HEAD = 0.26; // 这以前是头：没有鳞
  const pos = [];
  const idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const { p, up } = frame(t);
    const r = rad(t);
    for (let j = 0; j < M; j++) {
      const a = (j / M) * Math.PI * 2;
      // 鱼鳞：一排排错开的半圆片，后缘翘起一点
      let d = 0;
      if (t > HEAD && t < 0.97) {
        const row = (t - HEAD) * 30;
        const col = (j / M) * 8 + (Math.floor(row) % 2) * 0.5;
        const fr = row - Math.floor(row);
        const fc = Math.abs((col % 1) - 0.5) * 2;
        d = 0.034 * fr * Math.max(0, 1 - fc * fc * 1.7) * Math.min(1, r / 0.14); // 每片鳞：两侧贴身、后缘正中翘得最高，片与片之间留着缝
      }
      const wy = Math.cos(a) * (r + d);
      pos.push(p.x + up.x * wy, p.y + up.y * wy, Math.sin(a) * (r + d) * 0.86);
    }
  }
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * M + j;
      const b = i * M + ((j + 1) % M);
      idx.push(a, a + M, b, b, a + M, b + M);
    }
  }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  skin.setIndex(idx);
  skin.computeVertexNormals();
  const parts = [skin];
  // 两头封上
  for (const t of [0.004, 0.996]) {
    const q = spine.getPoint(t);
    parts.push(xf(new THREE.SphereGeometry(0.05, 10, 7), { x: q.x, y: q.y, sz: 0.86 }));
  }
  const plate = (pts, th) => extrudeOutline(pts, th, { bevel: th * 0.3 }); // 双面的薄片：鳍、尾

  // 背鳍：从后脑一直到尾根的一道锯齿形的鳍
  {
    const top = [];
    const base = [];
    const S = 40;
    for (let i = 0; i <= S; i++) {
      const u = i / S;
      const t = 0.2 + u * 0.4;
      const { p, up } = frame(t);
      const r = rad(t);
      const hgt = r * (0.45 + 0.4 * Math.abs(Math.sin(u * Math.PI * 5.5))) * Math.sin(Math.min(1, u * 4, (1 - u) * 5) * Math.PI * 0.5);
      base.push([p.x + up.x * r * 0.85, p.y + up.y * r * 0.85]);
      top.push([p.x + up.x * (r + hgt), p.y + up.y * (r + hgt)]);
    }
    parts.push(plate([...base, ...top.reverse()], 0.03));
  }
  // 尾：三叶张开的扇，叶上起棱
  {
    const root = spine.getPoint(0.985);
    const tg = spine.getTangent(0.985);
    const a0 = Math.atan2(tg.y, tg.x);
    const fan = [[0, -0.04]];
    const K = 36;
    for (let i = 0; i <= K; i++) {
      const a = -1.05 + (i / K) * 2.1;
      const lobe = 0.3 + 0.14 * Math.abs(Math.cos(a * 2.25)) + 0.06 * Math.cos(a);
      fan.push([Math.cos(a) * lobe, Math.sin(a) * lobe]);
    }
    fan.push([0, 0.04]);
    parts.push(xf(plate(fan, 0.035), { x: root.x, y: root.y, rz: a0 }));
    for (const a of [-0.8, -0.4, 0, 0.4, 0.8]) {
      const rib = new THREE.CylinderGeometry(0.008, 0.016, 0.3, 5);
      rib.rotateZ(-Math.PI / 2);
      rib.translate(0.19, 0, 0);
      rib.rotateZ(a);
      for (const z of [-0.02, 0.02]) parts.push(xf(rib, { x: root.x, y: root.y, z, rz: a0 }));
    }
  }
  // 下颌：嘴张着，下颌往前收尖
  {
    const jaw = new THREE.CatmullRomCurve3([[0.58, 0.19], [0.76, 0.15], [0.9, 0.18], [0.99, 0.26]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    const jg = new THREE.TubeGeometry(jaw, 14, 0.085, 10, false);
    const jp = jg.attributes.position;
    for (let i = 0; i < jp.count; i++) {
      const k = Math.min(1, Math.max(0, (jp.getX(i) - 0.58) / 0.41));
      const c = jaw.getPoint(k);
      const sc = 1 - 0.6 * k * k;
      jp.setXYZ(i, c.x + (jp.getX(i) - c.x) * sc, c.y + (jp.getY(i) - c.y) * sc * 0.75, jp.getZ(i) * (1.6 - 0.9 * k));
    }
    jg.computeVertexNormals();
    parts.push(jg, xf(new THREE.SphereGeometry(0.035, 7, 5), { x: 0.99, y: 0.26 }), xf(new THREE.SphereGeometry(0.085, 8, 6), { x: 0.58, y: 0.19, sz: 1.5 }));
  }
  parts.push(xf(new THREE.SphereGeometry(0.05, 9, 7), { x: 1.015, y: 0.525, sx: 1.2, sy: 0.9 })); // 鼻头上翻的一卷
  for (const e of [-1, 1]) {
    // 鼓眼，上面一道眉
    parts.push(xf(new THREE.SphereGeometry(0.062, 10, 8), { x: 0.74, y: 0.5, z: e * 0.15 }));
    const brow = new THREE.TorusGeometry(0.075, 0.022, 6, 12, Math.PI * 1.1);
    brow.rotateZ(Math.PI * 0.1);
    parts.push(xf(brow, { x: 0.74, y: 0.5, z: e * 0.16, ry: e * 0.25 }));
    // 胸鳍：一片起棱的小扇，贴着身子往后往下张
    const fin = [[0, -0.03]];
    for (let i = 0; i <= 18; i++) {
      const a = -0.75 + (i / 18) * 1.5;
      const rr = 0.3 + 0.04 * Math.abs(Math.cos(a * 4));
      fin.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    fin.push([0, 0.03]);
    const fparts = [plate(fin, 0.028)];
    for (const a of [-0.6, -0.3, 0, 0.3, 0.6]) {
      const rib = new THREE.CylinderGeometry(0.007, 0.014, 0.27, 5);
      rib.rotateZ(-Math.PI / 2);
      rib.translate(0.165, 0, 0);
      rib.rotateZ(a);
      fparts.push(xf(rib, { z: 0.016 }), xf(rib, { z: -0.016 }));
    }
    const fg = merge(fparts);
    fg.rotateZ(Math.PI + 0.3); // 朝后、略朝下
    fg.rotateY(e * 0.22); // 梢头略微张开，离开身子
    fg.translate(0.5, 0.22, e * 0.21);
    parts.push(fg);
  }
  return merge(parts);
}
