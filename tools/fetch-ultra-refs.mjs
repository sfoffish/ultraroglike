// 用 360 图片搜索抓奥特曼官方设定图（白底/全身优先），作为 Qwen 编辑参考。
// 用法：node tools/fetch-ultra-refs.mjs "<query>" <prefix> [count]
import fs from 'node:fs';
import path from 'node:path';

const query = process.argv[2];
const prefix = process.argv[3] || 'ultra_ref';
const count = Number(process.argv[4] || 6);
const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const dir = path.resolve('assets', 'ref');
fs.mkdirSync(dir, { recursive: true });

const res = await fetch(
  `https://image.so.com/j?q=${encodeURIComponent(query)}&src=srp&sn=0&pn=${Math.max(12, count * 3)}`,
  { headers: { 'User-Agent': ua } }
);
const data = await res.json();
const items = data.list || [];
let n = 0;
for (const item of items) {
  if (n >= count) break;
  const urls = [item.img, item.thumb, item.middle, item.raw_url].filter(Boolean);
  for (const url of urls) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': ua } });
      if (!r.ok) continue;
      const type = r.headers.get('content-type') || '';
      if (!type.startsWith('image/')) continue;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 25000) continue;
      const ext = type.includes('png') ? 'png' : 'jpg';
      const file = path.join(dir, `${prefix}_${n + 1}.${ext}`);
      fs.writeFileSync(file, buf);
      n++;
      console.log('saved', path.basename(file), buf.length, String(item.title || '').slice(0, 40));
      break;
    } catch {
      /* try next url */
    }
  }
}
console.log('total', n);
if (!n) process.exitCode = 1;
