const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

for (const u of ['https://tsuburaya-prod.com/heroeslist', 'https://tsuburaya-prod.com/heroes']) {
  try {
    const r = await fetch(u, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(20000) });
    const t = await r.text();
    console.log('==', u, r.status, t.length);
    const links = [...t.matchAll(/href="([^"]*heroes\/[^"]*)"/gi)].map((m) => m[1]);
    console.log([...new Set(links)].slice(0, 80));
    const imgs = [...t.matchAll(/https?:\/\/[^"'\\ ]+\.(?:png|jpg|jpeg|webp)/gi)].slice(0, 30).map((m) => m[0]);
    console.log(imgs);
  } catch (e) {
    console.log(u, 'ERR', e.message);
  }
}
