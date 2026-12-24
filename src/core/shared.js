import * as THREE from 'three';

// 全场景共用的 uniform。复原进度驱动风化程度，时间驱动动画，太阳方向供水面与植被使用。
export const shared = {
  uDetail: { value: null },
  uRelief: { value: null }, // 浮雕图集
  uPaintTex: { value: null }, // 额枋彩画
  uPaintSu: { value: null }, // 苏式彩画（中轴景区的院落用，切过去时才画）
  uHedgeTex: { value: null }, // 绿篱表面的满铺小叶贴图（植被模块画的）
  uWeather: { value: 1 }, // 1 = 百年风化的遗址，0 = 刚落成
  uRestore: { value: 0 }, // 0 = 今日遗址，1 = 乾隆盛世
  uTime: { value: 0 },
  uRiceNear: { value: 0 }, // 镜头四周多少米以内的稻子是一丛丛真的（world/rice.js），远处的薄片在这个圈里让开
  uGlowColor: { value: new THREE.Color(1.0, 0.6, 0.2) },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunColor: { value: new THREE.Color(1, 1, 1) },
  uAmbient: { value: new THREE.Color(0.3, 0.35, 0.4) }, // 天空漫射光的近似值：给不走 PBR 的草木、水珠用
};
