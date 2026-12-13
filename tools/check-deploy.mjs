// 部署体检：把 dist/ 里每个文件拿去线上 HEAD 一次，报告缺失、类型错误、SPA 回退。
//
//   node tools/check-deploy.mjs https://你的站点.example
//
// 输出判定：
//   全部 200 且类型正确        → 部署完整，游戏应该能跑
//   大量 404                   → 上传时漏了目录（最常见：只传了 index.html）
//   .js 返回 text/html         → 开了 SPA 回退，改 Not found handling 为 404
//   连接失败                   → 域名/网络问题，或平台还在发布

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const base = (process.argv[2] || '').replace(/\/+$/, '');
if (!base) {
  console.error('用法: node tools/check-deploy.mjs <站点根地址>');
  process.exit(2);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
if (!fs.existsSync(dist)) {
  console.error('没有 dist/，先跑 node tools/build-web.mjs');
  process.exit(2);
}

function walk(dir, prefix = '', out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const name = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) walk(path.join(dir, e.name), name, out);
    else out.push(name);
  }
  return out;
}

const expectedType = (file) => {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.js') return /javascript|ecmascript/i;
  if (ext === '.css') return /text\/css/i;
  if (ext === '.json') return /application\/json/i;
  if (ext === '.html') return /text\/html/i;
  if (ext === '.png') return /image\/png/i;
  if (ext === '.jpg' || ext === '.jpeg') return /image\/jpeg/i;
  if (ext === '.svg') return /image\/svg/i;
  return null;
};

const files = walk(dist);
const problems = [];
let ok = 0;
let networkDown = 0;

async function probe(file) {
  const url = `${base}/${file}`;
  for (const method of ['HEAD', 'GET']) {
    try {
      const res = await fetch(url, { method, redirect: 'follow', headers: { 'cache-control': 'no-cache' } });
      if (method === 'GET') await res.arrayBuffer();
      return { file, url, status: res.status, type: res.headers.get('content-type') || '' };
    } catch (err) {
      if (method === 'GET') return { file, url, error: err.message };
    }
  }
}

const CONCURRENCY = 8;
for (let i = 0; i < files.length; i += CONCURRENCY) {
  const batch = files.slice(i, i + CONCURRENCY);
  const results = await Promise.all(batch.map(probe));
  for (const r of results) {
    if (r.error) { networkDown++; problems.push({ ...r, kind: 'network' }); continue; }
    if (r.status !== 200) { problems.push({ ...r, kind: 'status' }); continue; }
    const want = expectedType(r.file);
    if (want && !want.test(r.type)) { problems.push({ ...r, kind: 'type' }); continue; }
    ok++;
  }
  process.stderr.write(`\r检查中 ${Math.min(i + CONCURRENCY, files.length)}/${files.length}`);
}
process.stderr.write('\n');

const byDir = (list) => {
  const m = new Map();
  for (const p of list) {
    const top = p.file.includes('/') ? p.file.split('/')[0] + '/' : '(根目录)';
    m.set(top, (m.get(top) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};

console.log(`站点: ${base}`);
console.log(`本地文件: ${files.length} 个，线上正常: ${ok} 个，异常: ${problems.length} 个`);

if (!problems.length) {
  console.log('结论: 部署完整。如果浏览器还是白屏/提示，按 F12 看控制台报错。');
  process.exit(0);
}

if (networkDown === problems.length) {
  console.log('结论: 一个都连不上——域名拼错、平台还在发布，或本机网络/代理问题。');
  process.exit(1);
}

const status404 = problems.filter((p) => p.kind === 'status' && p.status === 404);
const wrongType = problems.filter((p) => p.kind === 'type');

if (status404.length) {
  console.log(`\n缺失（HTTP 404）${status404.length} 个，按目录:`);
  for (const [dir, n] of byDir(status404)) console.log(`  ${dir}  ${n} 个`);
  const sample = status404.slice(0, 5).map((p) => p.file);
  console.log('  例: ' + sample.join(', '));
}

if (wrongType.length) {
  console.log(`\n类型不符 ${wrongType.length} 个（拿到的是别的类型，通常是 SPA 回退把 index.html 返回了）:`);
  for (const p of wrongType.slice(0, 5)) console.log(`  ${p.file} → ${p.type || '(空)'}`);
}

const other = problems.filter((p) => p.kind === 'status' && p.status !== 404);
if (other.length) {
  console.log(`\n其它状态码 ${other.length} 个:`);
  for (const p of other.slice(0, 5)) console.log(`  ${p.status} ${p.file}`);
}

console.log('\n下一步:');
if (status404.length) console.log('  · 重新上传发布包，确认 js/ css/ data/ assets/ 四个目录都在站点根目录下（Cloudflare 建议直接传 zip，会自动解压）');
if (wrongType.length) console.log('  · 把托管平台的 Not found handling 从 SPA 改成 404，或改用纯静态 Pages 项目');
process.exit(1);
