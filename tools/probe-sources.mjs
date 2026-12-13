const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

for (const [site, url] of [
  ['moegirl', 'https://zh.moegirl.org.cn/' + encodeURIComponent('赛罗奥特曼')],
  ['wikipedia', 'https://zh.wikipedia.org/wiki/' + encodeURIComponent('赛罗奥特曼')],
  ['fandom-api', 'https://ultra.fandom.com/api.php?action=parse&page=Ultraman_Zero&prop=images&format=json'],
]) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(20000) });
    const t = await r.text();
    console.log(site, r.status, r.headers.get('content-type'), t.length);
    const m = t.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i);
    console.log(' og', m && m[1]);
    const imgs = [...t.matchAll(/https?:\/\/[^"'\\ ]+\.(?:png|jpg|jpeg|webp)/gi)].slice(0, 8).map((x) => x[0]);
    console.log(' imgs', imgs);
  } catch (e) {
    console.log(site, 'ERR', e.message);
  }
}
