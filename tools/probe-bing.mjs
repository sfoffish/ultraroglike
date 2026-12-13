const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const q = '赛罗奥特曼 全身 设定';
const u = `https://cn.bing.com/images/search?q=${encodeURIComponent(q)}&qft=+filterui:photo-transparent&form=IRFLTR`;
const r = await fetch(u, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(25000) });
const t = await r.text();
console.log(r.status, t.length);
const murls = [...t.matchAll(/murl&quot;:&quot;(.*?)&quot;/g)].map((m) => m[1]);
console.log('murls', murls.length, murls.slice(0, 5));
const turls = [...t.matchAll(/turl&quot;:&quot;(.*?)&quot;/g)].map((m) => m[1]);
console.log('turls', turls.length, turls.slice(0, 3));
