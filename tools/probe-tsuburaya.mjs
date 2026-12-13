const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

for (const p of ['/character/', '/characters/', '/ultraman/', '/en/character/']) {
  const u = 'https://tsuburaya-prod.com' + p;
  try {
    const r = await fetch(u, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(15000) });
    const t = await r.text();
    console.log(u, r.status, t.length);
    const links = [...t.matchAll(/href="([^"]*(?:character|ultraman)[^"]*)"/gi)].slice(0, 20).map((m) => m[1]);
    console.log(links);
    const imgs = [...t.matchAll(/https?:\/\/[^"'\\ ]+\.(?:png|jpg|jpeg|webp)/gi)].slice(0, 8).map((m) => m[0]);
    console.log(imgs);
  } catch (e) {
    console.log(u, 'ERR', e.message);
  }
}
