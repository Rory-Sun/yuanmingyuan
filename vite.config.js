import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import fs from 'node:fs';
import path from 'node:path';

// 仅开发时使用：页面把渲染好的画面 POST 到 /__shot，存成 shots/<name>.png，
// 用来按原大检查画面细节、留存改前改后的对比图。只接受本机请求，文件名做了白名单过滤。
function shotSaver() {
  return {
    name: 'ymy-shot-saver',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__shot', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('POST only');
          return;
        }
        const url = new URL(req.url, 'http://localhost');
        const name = (url.searchParams.get('name') || 'shot').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || 'shot';
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
          const dir = path.resolve(server.config.root, 'shots');
          fs.mkdirSync(dir, { recursive: true });
          const file = path.join(dir, `${name}.png`);
          fs.writeFileSync(file, Buffer.concat(chunks));
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ file }));
        });
      });
    },
  };
}

// 开发时用普通多文件模块；构建时把全部代码内联进一个 index.html，
// 双击即可打开，方便直接发给朋友（贴图与建筑都是程序生成的；Blender 雕塑的三件铜像以 base64 内联，没有外部资源）。
export default defineConfig(({ command }) => ({
  base: './',
  assetsInclude: ['**/*.bin'],
  plugins: command === 'build' ? [viteSingleFile()] : [shotSaver()],
  server: { port: 5173, strictPort: true, host: '127.0.0.1' },
  build: { target: 'es2022', chunkSizeWarningLimit: 8000, assetsInlineLimit: 100000000 },
}));
