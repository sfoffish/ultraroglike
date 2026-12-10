// 从百度百科（移动版）词条抓官方图，作为参考图。
// 用法：node tools/fetch-baike.mjs "<词条>" <prefix> [count]
import fs from 'node:fs';
import path from 'node:path';

const term = process.argv[2];
const prefix = process.argv[3] || 'ref';
const count = Number(process.argv[4] || 4);
const ua = 'Mozilla/5.0 (Linux; Android 12; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
const dir = path.resolve('assets', 'ref');
fs.mkdirSync(dir, { recursive: true });

const url = `https://wapbaike.baidu.com/item/${encodeURIComponent(term)}`;
const res = await fetch(url, { headers: { 'User-Agent': ua } });
if (!res.ok) throw new Error(`百科页面 ${res.status}`);
const html = await res.text();
const set = new Set();
for (const m of html.matchAll(/(?:https?:)?\/\/bkimg\.cdn\.bcebos\.com\/pic\/[^"'\\\)\s<>]+/g)) {
  let v = m[0];
  if (v.startsWith('//')) v = 'https:' + v;
  set.add(v.split('?')[0]);
}
const urls = [...set];
console.log('found', urls.length);
let i = 0;
let saved = 0;
for (const link of urls) {
  if (saved >= count || i > count * 4) break;
  i++;
  try {
    const r = await fetch(link, { headers: { 'User-Agent': ua, Referer: 'https://baike.baidu.com/' } });
    if (!r.ok) continue;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 15000) continue;
    const type = r.headers.get('content-type') || '';
    const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg';
    const file = path.join(dir, `${prefix}_${saved + 1}.${ext}`);
    fs.writeFileSync(file, buf);
    saved++;
    console.log('saved', path.basename(file), buf.length);
  } catch (e) {}
}
console.log('total', saved);
