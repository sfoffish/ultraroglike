// MAC+XIG 卡图参考检索：Bing 图片搜索，保存候选图到 assets/ref/cardart-mac-xig/bing/，并记录 来源页/原图 URL。
// 用法：node tools/cardart-mac-xig-search.mjs "<query>" <prefix> [count] [sizeFilter]
// 仅作找官方参考用；进入成品的像素必须来自可核查的官方来源（Bandai/円谷等），第三方图只做线索/交叉核对。
import fs from 'node:fs';
import path from 'node:path';

const query = process.argv[2];
const prefix = process.argv[3] || 'q';
const count = Number(process.argv[4] || 18);
const sizeFilter = process.argv[5] || 'imagesize-large';
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const dir = path.resolve('assets/ref/cardart-mac-xig/bing');
fs.mkdirSync(dir, { recursive: true });

function decode(s) {
  return s
    .replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\\u002f/g, '/').replace(/\\\//g, '/');
}

const seen = new Set();
const rec = [];
let n = 0;
for (const first of [1, 36, 71]) {
  if (n >= count) break;
  const u = `https://www.bing.com/images/search?q=${encodeURIComponent(query)}&qft=+filterui:${sizeFilter}+filterui:photo-photo&first=${first}&form=IRFLTR`;
  let t = '';
  try {
    t = await (await fetch(u, { headers: { 'User-Agent': ua, 'Accept-Language': 'ja,zh-CN;q=0.8,en;q=0.6' }, signal: AbortSignal.timeout(30000) })).text();
  } catch (e) {
    console.error('search err', e.message);
    continue;
  }
  // each result: m="{...}" attribute; parse murl/purl/t
  const items = [];
  for (const m of t.matchAll(/m="(\{[^"]+?\})"/g)) {
    try {
      const o = JSON.parse(decode(m[1]));
      if (o.murl) items.push(o);
    } catch { /* skip */ }
  }
  for (const o of items) {
    if (n >= count) break;
    const url = decode(o.murl);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    try {
      const r = await fetch(url, { headers: { 'User-Agent': ua, 'Referer': decode(o.purl || '') }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) continue;
      const type = r.headers.get('content-type') || '';
      if (!type.startsWith('image/')) continue;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 12000) continue;
      const ext = type.includes('png') ? 'png' : 'jpg';
      const file = `${prefix}_${String(n + 1).padStart(2, '0')}.${ext}`;
      fs.writeFileSync(path.join(dir, file), buf);
      rec.push({ file, query, w: buf.length, murl: url, purl: decode(o.purl || ''), title: decode(o.t || '') });
      n++;
    } catch { /* next */ }
  }
  await new Promise((r) => setTimeout(r, 500));
}
fs.writeFileSync(path.join(dir, `${prefix}_meta.json`), JSON.stringify(rec, null, 1));
console.log(prefix, '->', n, 'files');
for (const r of rec) console.log(r.file, '|', r.title.slice(0, 70), '|', r.purl.slice(0, 110));
