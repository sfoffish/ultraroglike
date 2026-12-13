const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

for (const name of ['赛罗奥特曼', '艾斯奥特曼']) {
  const u = 'https://baike.baidu.com/item/' + encodeURIComponent(name);
  try {
    const r = await fetch(u, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(20000) });
    const t = await r.text();
    console.log(name, r.status, t.length);
    const m = t.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i);
    console.log(' og', m && m[1]);
    const imgs = [...t.matchAll(/bkimg\.cdn\.bcebos\.com[^"'\\ ]+/g)].slice(0, 5).map((x) => x[0]);
    console.log(' imgs', imgs);
  } catch (e) {
    console.log(name, 'ERR', e.message);
  }
}
