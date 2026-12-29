// 没引进来就用的名字：编译不报错、跑起来才现形，这里扫一遍（每个模块里用到的名字，和本文件声明 / 引入的对一下）。
// 在项目根目录跑：node tools/check/undef.mjs
import { parseAst } from 'rolldown/parseAst';
import fs from 'node:fs';
import path from 'node:path';
const files = [];
(function w(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.isDirectory()) w(path.join(d, e.name));
    else if (e.name.endsWith('.js')) files.push(path.join(d, e.name));
  }
})('src');
const names = (p, out) => {
  if (!p) return;
  if (p.type === 'Identifier') out.add(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach((q) => names(q.value || q.argument, out));
  else if (p.type === 'ArrayPattern') p.elements.forEach((q) => names(q, out));
  else if (p.type === 'AssignmentPattern') names(p.left, out);
  else if (p.type === 'RestElement') names(p.argument, out);
};
const tally = new Map();
let bad = 0;
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const ast = parseAst(src);
  const dec = new Set();
  const use = new Map();
  const walk = (n, par, key) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return void n.forEach((x) => walk(x, par, key));
    const t = n.type || '';
    if (t === 'VariableDeclarator') names(n.id, dec);
    if (/Function/.test(t)) {
      if (n.id) dec.add(n.id.name);
      n.params.forEach((p) => names(p, dec));
    }
    if (/^Class/.test(t) && n.id) dec.add(n.id.name);
    if (/^Import.*Specifier$/.test(t)) dec.add(n.local.name);
    if (t === 'CatchClause') names(n.param, dec);
    if (t === 'Identifier') {
      const prop = (par.type === 'MemberExpression' && key === 'property' && !par.computed) || (par.type === 'Property' && key === 'key' && !par.computed) || /Import|Export|Label|Break|Continue|MethodDef|PropertyDef|MetaProp/.test(par.type);
      if (!prop && !use.has(n.name)) use.set(n.name, n.start);
    }
    for (const k in n) if (k !== 'type' && k !== 'start' && k !== 'end') walk(n[k], n, k);
  };
  walk(ast.body, ast, '');
  for (const [u, at] of use) {
    if (dec.has(u) || u in globalThis || u === 'arguments' || u === 'undefined') continue;
    bad++;
    if (!tally.has(u)) tally.set(u, []);
    tally.get(u).push(`${f}:${src.slice(0, at).split('\n').length}`);
  }
}
console.log('文件', files.length, '，node 里没有、本文件也没声明的名字（浏览器自带的要人眼排除）：');
for (const [u, w] of tally) console.log(' ', u, w.slice(0, 3).join(' '));
