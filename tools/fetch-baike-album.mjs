import fs from 'node:fs';
import path from 'node:path';
const dir = 'D:\\ultraroglike\\assets\\ref\\baike2';
const ua =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';

for (const [name, file] of [['gaia', 'gaia.html'], ['nexus', 'nexus.html']]) {
  let t = fs.readFileSync(path.join(dir, file), 'utf8');
  t = t.replace(/\\u002F/g, '/').replace(/\\\//g, '/');
  const urls = [...new Set([...t.matchAll(/https:\/\/bkimg\.cdn\.bcebos\.com\/[^"'\s<>\\]+/g)].map((m) => m[0]))];
  console.log(name, 'urls', urls.length);
  console.log(urls.slice(0, 8));
  let n = 0;
  for (const u of urls) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': ua } });
      if (!r.ok) continue;
      const type = r.headers.get('content-type') || '';
      if (!type.startsWith('image/')) continue;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 10000) continue;
      // 去掉 resize 参数，取原图
      const base = u.split('?')[0];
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
