const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const r = await fetch('https://tsuburaya-prod.com/heroeslist', { headers: { 'User-Agent': ua } });
const t = await r.text();
const i = t.indexOf('ultraman-zero');
console.log(t.slice(Math.max(0, i - 1200), i + 600));
console.log('--- data-src count', (t.match(/data-src/g) || []).length, 'img count', (t.match(/<img/g) || []).length);
