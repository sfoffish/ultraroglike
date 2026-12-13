const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const r = await fetch('https://tsuburaya-prod.com/heroes/ultraman-zero', { headers: { 'User-Agent': ua } });
const t = await r.text();
console.log('data-src', [...t.matchAll(/data-src="([^"]+)"/g)].map((m) => m[1]));
console.log('srcset', [...t.matchAll(/srcset="([^"]+)"/g)].map((m) => m[1]).slice(0, 10));
console.log('json', [...t.matchAll(/"([^"]*\.(?:png|jpg|jpeg|webp))"/g)].map((m) => m[1]).slice(0, 20));
const i = t.indexOf('p-hero');
console.log(t.slice(Math.max(0, i - 500), i + 2000));
