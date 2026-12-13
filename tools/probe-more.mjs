const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const urls = [
  'https://ultraman.fandom.com/wiki/Ultraman_Zero',
  'https://ultra.wikia.com/wiki/Ultraman_Zero',
  'http://ultra.fandom.com/wiki/Ultraman_Zero',
  'https://ultra.fandom.com/api.php?action=query&titles=Ultraman_Zero&prop=pageimages&format=json&pithumbsize=1000',
  'https://www.ultramanconnection.com/',
  'https://en.tsuburaya-prod.com/',
  'https://tsuburaya-prod.com/',
  'https://m-78.jp/character/',
];
for (const u of urls) {
  try {
    const r = await fetch(u, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(12000) });
    const t = await r.text();
    console.log(u, r.status, r.headers.get('content-type'), t.length, t.slice(0, 80).replace(/\n/g, ' '));
  } catch (e) {
    console.log(u, 'ERR', e.message);
  }
}
