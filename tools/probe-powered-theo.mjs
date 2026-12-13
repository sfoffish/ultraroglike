const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
for (const page of ['ultraman-powered', 'ultraman-teo', 'ultraman-zoffy', 'ultraman-taiga']) {
  const r = await fetch('https://tsuburaya-prod.com/heroes/' + page, { headers: { 'User-Agent': ua } });
  const t = await r.text();
  const uniq = [...new Set([...t.matchAll(/\/wp-content\/uploads\/[^"'\s)]+/g)].map((m) => m[0]))];
  console.log('==', page, uniq.filter((u) => /\.(png|jpg)/i.test(u)).slice(0, 20));
}
