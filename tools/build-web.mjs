// 生成网页发布包：dist/ 目录 + ultraroglike-web-<版本>.zip
//
//   node tools/build-web.mjs
//
// 产物：
//   dist/                        可直接拖到 Cloudflare Pages / Netlify / itch.io 的静态站点
//   ultraroglike-web-<版本>.zip   同一个目录的压缩包（正斜杠路径，跨平台解压安全）
//
// 只收网页运行时需要的文件；shots/、tests/、tools/、原型大图不进包。

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(root, 'dist');
const version = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).version;

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

for (const dir of ['js', 'css', 'data']) {
  fs.cpSync(path.join(root, dir), path.join(dist, dir), { recursive: true });
}

const assetsOut = path.join(dist, 'assets');
fs.mkdirSync(assetsOut, { recursive: true });
for (const dir of ['art', 'bg']) {
  fs.cpSync(path.join(root, 'assets', dir), path.join(assetsOut, dir), { recursive: true });
}

fs.copyFileSync(path.join(root, 'index.html'), path.join(dist, 'index.html'));

// 站点根目录要有 version.json：缺了它 app.version 会退化成 0.0.0，
// 一旦远端能取到版本，就会误判成「需要更新」把更新弹窗顶到脸上。
fs.copyFileSync(path.join(root, 'version.json'), path.join(dist, 'version.json'));

// GitHub Pages：没有这个文件会走 Jekyll，构建变慢甚至报错。
fs.writeFileSync(path.join(dist, '.nojekyll'), '');

// 小范围传播用：链接谁拿到都能玩，但不进搜索引擎。
// robots.txt 管守规矩的爬虫；_headers 的 X-Robots-Tag 管 Cloudflare Pages / Netlify 的响应头。
fs.writeFileSync(path.join(dist, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
fs.writeFileSync(
  path.join(dist, '_headers'),
  ['/*', '  X-Robots-Tag: noindex, nofollow', '', '/assets/*', '  Cache-Control: public, max-age=86400', ''].join('\n'),
);

const zip = path.join(root, `ultraroglike-web-${version}.zip`);
fs.rmSync(zip, { force: true });

const zipResult = spawnSync(process.execPath, [path.join(here, 'mkzip.mjs'), dist, zip], { stdio: 'inherit' });
if (zipResult.status !== 0) {
  console.error('打包失败');
  process.exit(zipResult.status ?? 1);
}

let bytes = 0;
let count = 0;
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else { count++; bytes += fs.statSync(p).size; }
  }
})(dist);

console.log(`dist: ${count} files, ${(bytes / 1024 / 1024).toFixed(1)} MB`);
console.log(`zip:  ${(fs.statSync(zip).size / 1024 / 1024).toFixed(1)} MB -> ${path.basename(zip)}`);
