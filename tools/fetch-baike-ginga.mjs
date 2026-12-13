import fs from 'node:fs';
import path from 'node:path';
const ua =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';
const dir = 'D:\\ultraroglike\\assets\\ref\\baike3';
fs.mkdirSync(dir, { recursive: true });
const pages = [
  ['ginga', 'https://wapbaike.baidu.com/item/%E9%93%B6%E6%B2%B3%E5%A5%A5%E7%89%B9%E6%9B%BC'],
  ['victory', 'https://wapbaike.baidu.com/item/%E7%BB%B4%E5%85%8B%E7%89%B9%E5%88%A9%E5%A5%A5%E7%89%B9%E6%9B%BC'],
];
for (const [name, u] of pages) {
  const r = await fetch(u, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(25000) });
  let t = await r.text();
  t = t.replace(/\\u002F/g, '/').replace(/\\\//g, '/');
  const urls = [...new Set([...t.matchAll(/https:\/\/bkimg\.cdn\.bcebos\.com\/[^"'\s<>\\]+/g)].map((m) => m[0]))];
  console.log(name, r.status, urls.length);
  let n = 0;
  for (const uu of urls) {
    try {
      const rr = await fetch(uu, { headers: { 'User-Agent': ua } });
      if (!rr.ok) continue;
      const type = rr.headers.get('content-type') || '';
      if (!type.startsWith('image/')) continue;
      const buf = Buffer.from(await rr.arrayBuffer());
      if (buf.length < 10000) continue;
      const ext = type.includes('png') ? 'png' : 'jpg';
      fs.writeFileSync(path.join(dir, `${name}_${n + 1}.${ext}`), buf);
      n++;
      if (n >= 30) break;
    } catch {
      /* next */
    }
  }
  console.log(name, 'saved', n);
}
