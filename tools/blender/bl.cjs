#!/usr/bin/env node
/**
 * 向本机 Blender 的 MCP 插件（127.0.0.1:9876）发一条指令并打印结果。
 * MCP 桥接进程做的就是这件事；会话里的 MCP 连接超时的时候，用它直接对话。
 *
 *   node tools/blender/bl.cjs info                      场景概况（只读）
 *   node tools/blender/bl.cjs run path/to/script.py     在 Blender 里执行一个 Python 脚本文件
 *   node tools/blender/bl.cjs shot out.png [maxSize]    把视口截图存成 PNG
 */
const net = require('net');
const fs = require('fs');
const path = require('path');

function send(type, params = {}, timeoutMs = 180000) {
  return new Promise((resolve, reject) => {
    const sock = net.connect({ host: '127.0.0.1', port: 9876 });
    let buf = '';
    const timer = setTimeout(() => {
      sock.destroy();
      reject(new Error('timeout'));
    }, timeoutMs);
    sock.on('connect', () => sock.write(JSON.stringify({ type, params })));
    sock.on('data', (d) => {
      buf += d.toString('utf8');
      try {
        const msg = JSON.parse(buf); // 插件不带长度头：攒到能解析为止
        clearTimeout(timer);
        sock.destroy();
        resolve(msg);
      } catch (e) {
        /* 还没收全 */
      }
    });
    sock.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
  });
}

(async () => {
  const [cmd, a1, a2] = process.argv.slice(2);
  try {
    if (cmd === 'info') {
      console.log(JSON.stringify(await send('get_scene_info'), null, 1));
    } else if (cmd === 'run') {
      const code = fs.readFileSync(path.resolve(a1), 'utf8');
      const res = await send('execute_code', { code }, 600000);
      console.log(JSON.stringify(res, null, 1));
    } else if (cmd === 'shot') {
      const out = path.resolve(a1);
      const res = await send('get_viewport_screenshot', { filepath: out, max_size: Number(a2) || 1400, format: 'png' });
      console.log(JSON.stringify(res));
    } else {
      console.log('usage: bl.cjs info | run <script.py> | shot <out.png> [maxSize]');
    }
  } catch (e) {
    console.error('BLENDER ERROR:', e.message);
    process.exit(1);
  }
})();
