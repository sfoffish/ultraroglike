// ART-MECH-GAP-01B · 为 xig_phoenix（藤宫博也专用机「フェニックス」）找官方剧照/设定参考。
// 用法：node tools/mech-art-gap-phoenix-search.mjs "<query>" <prefix> [count]
// 输出 assets/ref/mech-gap-phoenix/<prefix>_<n>.<ext>；仅作开发期参考，finished 后清理。
import fs from 'node:fs';
import path from 'node:path';

const query = process.argv[2];
const prefix = process.argv[3] || 'phx';
const count = Number(process.argv[4] || 12);
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const dir = path.resolve('assets', 'ref', 'mech-gap-phoenix');
fs.mkdirSync(dir, { recursive: true });

const seen = new Set();
let n = 0;
for (const extra of ['', '&qft=+filterui:imagesize-large', '&qft=+filterui:photo-photo']) {
  for (const first of [1, 36, 71, 106]) {
    if (n >= count) break;
    const u = `https://cn.bing.com/images/search?q=${encodeURIComponent(query)}${extra}&first=${first}&form=HDRSC2`;
    let t = '';
    try {
      t = await (await fetch(u, { headers: { 'User-Agent': ua, 'Accept-Language': 'zh-CN,zh;q=0.9,ja;q=0.8,en;q=0.7' }, signal: AbortSignal.timeout(25000) })).text();
    } catch { continue; }
    const murls = [...t.matchAll(/murl&quot;:&quot;(.*?)&quot;/g)].map((m) => m[1].replace(/&amp;/g, '&'));
    const turls = [...t.matchAll(/turl&quot;:&quot;(.*?)&quot;/g)].map((m) => m[1].replace(/&amp;/g, '&'));
    console.log('page', first, extra || 'plain', 'murl', murls.length, 'turl', turls.length);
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
        const r = await fetch(url, { headers: { 'User-Agent': ua, Referer: 'https://www.bing.com/' }, signal: AbortSignal.timeout(20000) });
        if (!r.ok) continue;
        const type = r.headers.get('content-type') || '';
        if (!type.startsWith('image/')) continue;
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length < 15000) continue;
        const ext = type.includes('png') ? 'png' : (type.includes('webp') ? 'webp' : 'jpg');
        fs.writeFileSync(path.join(dir, `${prefix}_${n + 1}.${ext}`), buf);
        n++;
      } catch { /* next */ }
    }
  }
  if (n >= count) break;
}
console.log(prefix, '->', n);
