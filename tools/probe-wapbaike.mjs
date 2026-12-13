import fs from 'node:fs';
import path from 'node:path';
const uaM =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';
const dir = 'D:\\ultraroglike\\assets\\ref\\baike2';
fs.mkdirSync(dir, { recursive: true });

const pages = [
  ['gaia', 'https://wapbaike.baidu.com/item/%E7%9B%96%E4%BA%9A%E5%A5%A5%E7%89%B9%E6%9B%BC'],
  ['nexus', 'https://wapbaike.baidu.com/item/%E5%A5%88%E5%85%8B%E7%91%9F%E6%96%AF%E5%A5%A5%E7%89%B9%E6%9B%BC'],
];
for (const [name, u] of pages) {
  const r = await fetch(u, { headers: { 'User-Agent': uaM }, signal: AbortSignal.timeout(25000) });
  const t = await r.text();
  console.log('==', name, r.status, t.length);
  const og = t.match(/property="og:image"[^>]*content="([^"]+)"/i);
  console.log('og', og && og[1]);
  const urls = [...new Set([...t.matchAll(/https?:\/\/[^"'\\\s)]+?(?:bcebos|bdimg|baidu)[^"'\\\s)]*?(?:\.png|\.jpg|\.jpeg)[^"'\\\s)]*/gi)].map((m) => m[0]))];
  console.log('imgs', urls.slice(0, 15));
  fs.writeFileSync(path.join(dir, name + '.html'), t);
}
