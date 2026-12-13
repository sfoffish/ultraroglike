// 批量抓 29 位奥特曼透明背景立绘（Bing 英文名 + 透明/大图过滤）。
import fs from 'node:fs';
import path from 'node:path';

const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const dir = path.resolve('assets', 'ref', 'bing2');
fs.mkdirSync(dir, { recursive: true });

const list = [
  ['ultraman', 'Ultraman 1966 suit transparent png'],
  ['seven', 'Ultraseven transparent png standing'],
  ['jack', 'Ultraman Jack transparent png standing'],
  ['ace', 'Ultraman Ace transparent png standing'],
  ['taro', 'Ultraman Taro transparent png standing'],
  ['leo', 'Ultraman Leo transparent png standing'],
  ['eighty', 'Ultraman 80 transparent png standing'],
  ['gaia', 'Ultraman Gaia transparent png standing'],
  ['cosmos', 'Ultraman Cosmos Luna mode transparent png'],
  ['nexus', 'Ultraman Nexus Anphans transparent png'],
  ['max', 'Ultraman Max transparent png standing'],
  ['mebius', 'Ultraman Mebius transparent png standing'],
  ['zoffy', 'Zoffy Ultraman transparent png standing'],
  ['powered', 'Ultraman Powered transparent png standing'],
  ['ginga', 'Ultraman Ginga transparent png standing'],
  ['x', 'Ultraman X transparent png standing'],
  ['orb', 'Ultraman Orb Origin transparent png'],
  ['geed', 'Ultraman Geed Primitive transparent png'],
  ['zero', 'Ultraman Zero transparent png standing'],
  ['rosso', 'Ultraman Rosso flame transparent png'],
  ['taiga', 'Ultraman Taiga transparent png standing'],
  ['z', 'Ultraman Z Alpha Edge transparent png'],
  ['trigger', 'Ultraman Trigger Multi Type transparent png'],
  ['decker', 'Ultraman Decker Flash transparent png'],
  ['blazar', 'Ultraman Blazar transparent png standing'],
  ['arc', 'Ultraman Arc transparent png standing'],
  ['omega', 'Ultraman Omega transparent png'],
  ['theo', 'Ultraman Theo transparent png'],
  ['neos', 'Ultraman Neos transparent png standing'],
];

const count = Number(process.argv[2] || 12);
const only = process.argv[3] || '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const [slug, q] of list) {
  if (only && slug !== only) continue;
  const seen = new Set();
  let n = 0;
  for (const first of [1, 36, 71]) {
    if (n >= count) break;
    const u = `https://cn.bing.com/images/search?q=${encodeURIComponent(
      q
    )}&qft=+filterui:photo-transparent+filterui:imagesize-large&first=${first}&form=IRFLTR`;
    let t = '';
    try {
      t = await (await fetch(u, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(25000) })).text();
    } catch {
      await sleep(2000);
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
        fs.writeFileSync(path.join(dir, `${slug}_${n + 1}.${ext}`), buf);
        n++;
      } catch {
        /* next */
      }
    }
    await sleep(500);
  }
  console.log(slug, '->', n);
  await sleep(1500);
}
console.log('done');
