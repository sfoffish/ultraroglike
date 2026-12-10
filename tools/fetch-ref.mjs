// 用 360 图片搜索抓原图，作为 ComfyUI 参考图。
// 用法：node tools/fetch-ref.mjs "<query>" <prefix> [count]
import fs from 'node:fs';
import path from 'node:path';

const query = process.argv[2];
const prefix = process.argv[3] || 'ref';
const count = Number(process.argv[4] || 4);
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const dir = path.resolve('assets', 'ref');
fs.mkdirSync(dir, { recursive: true });

const res = await fetch(`https://image.so.com/j?q=${encodeURIComponent(query)}&src=srp&sn=0&pn=${Math.max(10, count * 3)}`, {
  headers: { 'User-Agent': ua, Referer: 'https://image.so.com/' },
});
const data = await res.json();
const items = data.list || [];
const picked = [];
for (const item of items) {
  if (picked.length >= count) break;
  for (const url of [item.img, item.thumb]) {
    if (!url) continue;
    try {
      const r = await fetch(url, { headers: { 'User-Agent': ua, Referer: 'https://image.so.com/' } });
      if (!r.ok) continue;
      const type = r.headers.get('content-type') || '';
      if (!type.startsWith('image/')) continue;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 8000) continue;
      const ext = type.includes('png') ? 'png' : 'jpg';
      const file = path.join(dir, `${prefix}_${picked.length + 1}.${ext}`);
      fs.writeFileSync(file, buf);
      picked.push({ url, file, title: item.title });
      console.log('saved', path.basename(file), buf.length, item.title?.slice(0, 40) || '');
      break;
    } catch (e) {
      // try thumb next
    }
  }
}
console.log('total', picked.length);
if (!picked.length) process.exitCode = 1;
