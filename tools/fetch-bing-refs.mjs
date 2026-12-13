// 用 Bing 图片搜索抓透明背景全身立绘（官方 png 素材优先）。
// 用法：node tools/fetch-bing-refs.mjs "<query>" <prefix> [count]
import fs from 'node:fs';
import path from 'node:path';

const query = process.argv[2];
const prefix = process.argv[3] || 'bref';
const count = Number(process.argv[4] || 12);
const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const dir = path.resolve('assets', 'ref', 'bing');
fs.mkdirSync(dir, { recursive: true });

const seen = new Set();
let n = 0;
for (const first of [1, 36, 71]) {
  if (n >= count) break;
  const u = `https://cn.bing.com/images/search?q=${encodeURIComponent(
    query
  )}&qft=+filterui:photo-transparent+filterui:imagesize-large&first=${first}&form=IRFLTR`;
  let t = '';
  try {
    t = await (await fetch(u, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(25000) })).text();
  } catch {
    continue;
  }
  const murls = [...t.matchAll(/murl&quot;:&quot;(.*?)&quot;/g)].map((m) => m[1]);
  const turls = [...t.matchAll(/turl&quot;:&quot;(.*?)&quot;/g)].map((m) => m[1].replace(/&amp;/g, '&'));
  const urls = [];
  for (let i = 0; i < murls.length; i++) {
    urls.push(murls[i]);
    if (turls[i]) urls.push(turls[i]);
  }
  for (const url of urls) {
    if (n >= count) break;
    if (!url || seen.has(url)) continue;
    seen.add(url);
    try {
      const r = await fetch(url, { headers: { 'User-Agent': ua } });
      if (!r.ok) continue;
      const type = r.headers.get('content-type') || '';
      if (!type.startsWith('image/')) continue;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 15000) continue;
      const ext = type.includes('png') ? 'png' : 'jpg';
      fs.writeFileSync(path.join(dir, `${prefix}_${n + 1}.${ext}`), buf);
      n++;
    } catch {
      /* next */
    }
  }
  await new Promise((r) => setTimeout(r, 600));
}
console.log(prefix, '->', n);
