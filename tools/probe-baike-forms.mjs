import fs from 'node:fs';
const ua =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';
const names = ['盖亚奥特曼（至高型）', '盖亚奥特曼 至高型', '奈克瑟斯奥特曼（红色青年）', '奈克瑟斯奥特曼（蓝色青年）'];
for (const n of names) {
  const u = 'https://wapbaike.baidu.com/item/' + encodeURIComponent(n);
  try {
    const r = await fetch(u, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(20000) });
    const t = await r.text();
    const og = t.match(/property="og:image"[^>]*content="([^"]+)"/i);
    const title = t.match(/<title>([^<]+)<\/title>/i);
    console.log(n, r.status, title && title[1], og && og[1]);
  } catch (e) {
    console.log(n, 'ERR', e.message);
  }
}
