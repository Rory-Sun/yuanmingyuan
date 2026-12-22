/**
 * 做了室内的四座楼，和点"进屋"以后站在哪儿：都是有宝座的正厅，站在门里一侧，朝着宝座。
 * key 是室内构件的分组名（见 pieces.rooms：每座楼室内构件占的盒子）；wide 是竖屏时左右至少看多宽（度）。
 */
const HALLS = [
  { name: '远瀛观', key: 'yygIn', pos: [1.5, 6.4, -20.5], tgt: [0, 6.6, -27.9], wide: 40 },
  { name: '海晏堂', key: 'hytIn', pos: [-153.2, 6.9, 24.5], tgt: [-144.3, 7.0, 24.5], wide: 40 }, // 二层
  { name: '方外观', key: 'fwgIn', pos: [-242.8, 5.5, 9.5], tgt: [-246.2, 5.05, 4.4], wide: 40 }, // 二层
  { name: '谐奇趣', key: 'xqqIn', pos: [-361.4, 6.3, 60.3], tgt: [-374, 6.1, 62.5], wide: 26 }, // 二层
];

/** 屋里的竖向视角。竖屏（手机）照平常的 42 度，左右只看得到二十来度，宝座都装不下，屋子又没有余地后退：按 wide 放宽 */
export const hallFov = (h, aspect, base) => Math.max(base, (360 / Math.PI) * Math.atan(Math.tan((h.wide * Math.PI) / 360) / aspect));

/** 镜头正看着哪一座能进的楼：注视点在楼的十四米以内、镜头离楼不到一百二十米 */
export function hallNear(camera, target, rooms) {
  let best = null;
  let near = 14;
  for (const h of HALLS) {
    const box = rooms[h.key];
    const d = box.distanceToPoint(target);
    if (d < near && box.distanceToPoint(camera.position) < 120) {
      near = d;
      best = h;
    }
  }
  return best;
}

/** 镜头还在这座楼里（或者刚跨出墙） */
export const inHall = (h, camera, rooms) => rooms[h.key].distanceToPoint(camera.position) < 3;
