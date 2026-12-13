const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

for (const url of [
  'https://r.jina.ai/https://ultra.fandom.com/wiki/Ultraman_Zero',
  'https://r.jina.ai/https://ultra.fandom.com/wiki/Ultraman_(character)',
]) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(30000) });
    const t = await r.text();
    console.log(url, r.status, t.length);
    console.log(t.slice(0, 1200));
    const imgs = [...t.matchAll(/https?:\/\/[^)\s"']+\.(?:png|jpg|jpeg|webp)/gi)].slice(0, 10).map((x) => x[0]);
    console.log('imgs', imgs);
  } catch (e) {
    console.log(url, 'ERR', e.message);
  }
}
