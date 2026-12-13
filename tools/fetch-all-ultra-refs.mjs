// 批量抓 29 位奥特曼参考图（百度图片 JSON 接口，按原始宽高筛竖构图全身像）。
import fs from 'node:fs';
import path from 'node:path';

const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const dir = path.resolve('assets', 'ref', 'ultra');
fs.mkdirSync(dir, { recursive: true });

const list = [
  ['ultraman', '初代奥特曼 全身 设定 白底'],
  ['seven', '赛文奥特曼 全身 设定 白底'],
  ['jack', '杰克奥特曼 全身 设定 白底'],
  ['ace', '艾斯奥特曼 全身 设定 白底'],
  ['taro', '泰罗奥特曼 全身 设定 白底'],
  ['leo', '雷欧奥特曼 全身 设定 白底'],
  ['eighty', '爱迪奥特曼 全身 设定 白底'],
  ['gaia', '盖亚奥特曼 全身 设定 白底'],
  ['cosmos', '高斯奥特曼 月神形态 全身 设定 白底'],
  ['nexus', '奈克瑟斯奥特曼 幼年形态 全身 设定 白底'],
  ['max', '麦克斯奥特曼 全身 设定 白底'],
  ['mebius', '梦比优斯奥特曼 全身 设定 白底'],
  ['zoffy', '佐菲奥特曼 全身 设定 白底'],
  ['powered', '帕瓦特奥特曼 全身 设定'],
  ['ginga', '银河奥特曼 全身 设定'],
  ['x', '艾克斯奥特曼 全身 设定'],
  ['orb', '欧布奥特曼 欧布起源 全身 设定'],
  ['geed', '捷德奥特曼 原始形态 全身 设定'],
  ['zero', '赛罗奥特曼 基础形态 全身 设定 白底'],
  ['rosso', '罗索奥特曼 烈火形态 全身 设定'],
  ['taiga', '泰迦奥特曼 全身 设定'],
  ['z', '泽塔奥特曼 阿尔法装甲 全身 设定'],
  ['trigger', '特利迦奥特曼 复合型 全身 设定'],
  ['decker', '德凯奥特曼 闪亮型 全身 设定'],
  ['blazar', '布莱泽奥特曼 全身 设定'],
  ['arc', '亚刻奥特曼 全身 设定'],
  ['omega', '奥美迦奥特曼 全身 设定'],
  ['theo', '提欧奥特曼 全身 设定'],
  ['neos', '奈欧斯奥特曼 全身 设定 白底'],
];

const count = Number(process.argv[2] || 12);
const only = process.argv[3] || '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const [slug, q] of list) {
  if (only && slug !== only) continue;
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
      await sleep(2000);
      continue;
    }
    for (const it of data.data || []) {
      const url = it.middleURL || it.thumbURL || it.hoverURL;
      if (!url || seen.has(url)) continue;
      seen.add(url);
      const w = Number(it.width) || 0;
      const h = Number(it.height) || 0;
      const ratio = w && h ? h / w : 0;
      if (w < 320 || h < 480) continue;
      if (ratio < 1.05 || ratio > 2.6) continue;
      cands.push({ url, w, h, area: w * h });
    }
    await sleep(500);
  }
  cands.sort((a, b) => b.area - a.area);
  let n = 0;
  const meta = [];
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
      const file = `${slug}_${n + 1}.${ext}`;
      fs.writeFileSync(path.join(dir, file), buf);
      meta.push({ file, w: c.w, h: c.h, url: c.url });
      n++;
    } catch {
      /* next */
    }
  }
  fs.writeFileSync(path.join(dir, `${slug}_meta.json`), JSON.stringify(meta, null, 1));
  console.log(slug, '->', n);
  await sleep(1200);
}
console.log('done');
