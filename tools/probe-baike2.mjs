const uaM =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';
const uaP =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
for (const [name, u, ua] of [
  ['m', 'https://baike.baidu.com/item/%E7%9B%96%E4%BA%9A%E5%A5%A5%E7%89%B9%E6%9B%BC?fr=ge_ala', uaM],
  ['wap', 'https://wapbaike.baidu.com/item/%E7%9B%96%E4%BA%9A%E5%A5%A5%E7%89%B9%E6%9B%BC', uaM],
  ['pc', 'https://baike.baidu.com/item/%E7%9B%96%E4%BA%9A%E5%A5%A5%E7%89%B9%E6%9B%BC', uaP],
]) {
  try {
    const r = await fetch(u, { headers: { 'User-Agent': ua, Accept: 'text/html' }, signal: AbortSignal.timeout(15000) });
    const t = await r.text();
    console.log(name, r.status, t.length, t.slice(0, 120).replace(/\n/g, ' '));
  } catch (e) {
    console.log(name, 'ERR', e.message);
  }
}
