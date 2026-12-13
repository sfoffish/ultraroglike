// 百度图片搜索抓百度百科向的官方图，按宽高筛竖图。
import fs from 'node:fs';
import path from 'node:path';

const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const dir = path.resolve('assets', 'ref', 'baike');
fs.mkdirSync(dir, { recursive: true });

const list = [
  ['gaia_sv2', '盖亚奥特曼 至高型 全身 设定'],
  ['nexus_red2', '奈克瑟斯奥特曼 红色青年形态 全身'],
  ['nexus_blue2', '奈克瑟斯奥特曼 蓝色青年形态 全身'],
];
const count = Number(process.argv[2] || 12);

for (const [prefix, q] of list) {
  const cands = [];
  const seen = new Set();
  for (const pn of [0, 30, 60]) {
    const u = `https://image.baidu.com/search/acjson?tn=resultjson_com&ipn=rj&word=${encodeURIComponent(
      q
    )}&pn=${pn}&rn=30`;
    let data = {};
    try {
      data = await (await fetch(u, { headers: { 'User-Agent': ua } })).json();
    } catch {
      continue;
    }
    for (const it of data.data || []) {
      const url = it.middleURL || it.thumbURL || it.hoverURL;
      if (!url || seen.has(url)) continue;
      seen.add(url);
      const w = Number(it.width) || 0;
      const h = Number(it.height) || 0;
      if (w < 300 || h < 450) continue;
      const ratio = h / w;
      if (ratio < 1.0 || ratio > 2.8) continue;
      cands.push({ url, w, h, area: w * h, title: it.fromPageTitleEnc || '' });
    }
  }
  cands.sort((a, b) => b.area - a.area);
  let n = 0;
  for (const c of cands) {
    if (n >= count) break;
    try {
      const r = await fetch(c.url, { headers: { 'User-Agent': ua } });
      if (!r.ok) continue;
      const type = r.headers.get('content-type') || '';
      if (!type.startsWith('image/')) continue;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 12000) continue;
      const ext = type.includes('png') ? 'png' : 'jpg';
      fs.writeFileSync(path.join(dir, `${prefix}_${n + 1}.${ext}`), buf);
      n++;
    } catch {
      /* next */
    }
  }
  console.log(prefix, '->', n);
}
console.log('done');
