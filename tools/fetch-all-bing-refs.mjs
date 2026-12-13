// 批量抓 29 位奥特曼的透明背景全身立绘（Bing 图片，透明+大图过滤）。
import fs from 'node:fs';
import path from 'node:path';

const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const dir = path.resolve('assets', 'ref', 'bing');
fs.mkdirSync(dir, { recursive: true });

const list = [
  ['ultraman', '初代奥特曼 全身'],
  ['seven', '赛文奥特曼 全身'],
  ['jack', '杰克奥特曼 全身'],
  ['ace', '艾斯奥特曼 全身'],
  ['taro', '泰罗奥特曼 全身'],
  ['leo', '雷欧奥特曼 全身'],
  ['eighty', '爱迪奥特曼 全身'],
  ['gaia', '盖亚奥特曼 全身'],
  ['cosmos', '高斯奥特曼 月神 全身'],
  ['nexus', '奈克瑟斯奥特曼 幼年 全身'],
  ['max', '麦克斯奥特曼 全身'],
  ['mebius', '梦比优斯奥特曼 全身'],
  ['zoffy', '佐菲奥特曼 全身'],
  ['powered', '帕瓦特奥特曼 全身'],
  ['ginga', '银河奥特曼 全身'],
  ['x', '艾克斯奥特曼 全身'],
  ['orb', '欧布奥特曼 起源 全身'],
  ['geed', '捷德奥特曼 原始 全身'],
  ['zero', '赛罗奥特曼 全身'],
  ['rosso', '罗索奥特曼 烈火 全身'],
  ['taiga', '泰迦奥特曼 全身'],
  ['z', '泽塔奥特曼 阿尔法 全身'],
  ['trigger', '特利迦奥特曼 复合型 全身'],
  ['decker', '德凯奥特曼 闪亮型 全身'],
  ['blazar', '布莱泽奥特曼 全身'],
  ['arc', '亚刻奥特曼 全身'],
  ['omega', '奥美迦奥特曼 全身'],
  ['theo', '提欧奥特曼 全身'],
  ['neos', '奈欧斯奥特曼 全身'],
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
      await sleep(1500);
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
  await sleep(1200);
}
console.log('done');
