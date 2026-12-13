// 从圆谷官方站抓 29 位奥特曼的官方全身立绘（hero_*.png 透明图）。
import fs from 'node:fs';
import path from 'node:path';

const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const dir = path.resolve('assets', 'ref', 'official');
fs.mkdirSync(dir, { recursive: true });

const list = [
  ['ultraman', 'ultraman'],
  ['seven', 'ultraseven'],
  ['jack', 'ultraman-jack'],
  ['ace', 'ultraman-ace'],
  ['taro', 'ultraman-taro'],
  ['leo', 'ultraman-leo'],
  ['eighty', 'ultraman-80'],
  ['gaia', 'ultraman-gaia'],
  ['cosmos', 'ultraman-cosmos'],
  ['nexus', 'ultraman-nexus'],
  ['max', 'ultraman-max'],
  ['mebius', 'ultraman-mebius'],
  ['zoffy', 'zoffy'],
  ['powered', 'ultraman-powered'],
  ['ginga', 'ultraman-ginga'],
  ['x', 'ultraman-x'],
  ['orb', 'ultraman-orb'],
  ['geed', 'ultraman-geed'],
  ['zero', 'ultraman-zero'],
  ['rosso', 'ultraman-rosso'],
  ['taiga', 'ultraman-taiga'],
  ['z', 'ultraman-z'],
  ['trigger', 'ultraman-trigger'],
  ['decker', 'ultraman-decker'],
  ['blazar', 'ultraman-blazar'],
  ['arc', 'ultraman-arc'],
  ['omega', 'ultraman-omega'],
  ['theo', 'ultraman-teo'],
  ['neos', 'ultraman-neos'],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const [slug, page] of list) {
  const pageUrl = `https://tsuburaya-prod.com/heroes/${page}`;
  try {
    const r = await fetch(pageUrl, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(25000) });
    const t = await r.text();
    const hits = [...t.matchAll(/\/wp-content\/uploads\/[^"'\s]+?\.(?:png|jpg)/g)].map((m) => m[0]);
    const hero = hits.find((u) => /\/hero_[^/]+\.png$/i.test(u)) || hits.find((u) => /hero/i.test(u) && u.endsWith('.png'));
    if (!hero) {
      console.log(slug, 'no hero png; candidates:', hits.slice(0, 6));
      continue;
    }
    const url = hero.startsWith('http') ? hero : 'https://tsuburaya-prod.com' + hero;
    const ir = await fetch(url, { headers: { 'User-Agent': ua } });
    if (!ir.ok) {
      console.log(slug, 'download fail', ir.status, url);
      continue;
    }
    const buf = Buffer.from(await ir.arrayBuffer());
    const ext = url.endsWith('.png') ? 'png' : 'jpg';
    fs.writeFileSync(path.join(dir, `${slug}.${ext}`), buf);
    console.log(slug, '->', path.basename(url), buf.length);
  } catch (e) {
    console.log(slug, 'ERR', e.message);
  }
  await sleep(500);
}
console.log('done');
