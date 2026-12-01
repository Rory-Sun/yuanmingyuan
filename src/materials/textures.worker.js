import { groundData, stoneData, waterData } from './texdata.js';

// 后台线程：算石材、地面、水波三张细节贴图。主线程这时在画浮雕、搭建筑，两边同时进行。
self.onmessage = () => {
  const stone = stoneData(512);
  const ground = groundData(512);
  const water = waterData(256);
  self.postMessage({ stone, ground, water }, [stone.buffer, ground.buffer, water.buffer]);
};
