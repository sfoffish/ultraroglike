const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

for (const u of ['https://tsuburaya-prod.com/heroes/ultraman-zero', 'https://tsuburaya-prod.com/heroes/ultraman']) {
  try {
    const r = await fetch(u, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(20000) });
    const t = await r.text();
    console.log('==', u, r.status, t.length);
    const imgs = [...t.matchAll(/https?:\/\/[^"'\\ )]+\.(?:png|jpg|jpeg|webp)/gi)].map((m) => m[0]);
    console.log([...new Set(imgs)].slice(0, 30));
  } catch (e) {
    console.log(u, 'ERR', e.message);
  }
}
