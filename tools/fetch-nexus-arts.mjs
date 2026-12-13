import fs from 'node:fs';
import path from 'node:path';
const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const dir = 'D:\\ultraroglike\\assets\\ref\\official';
const items = {
  nexus_art1: '/wp-content/uploads/2018/02/art_nexus_1-1.jpg',
  nexus_art3: '/wp-content/uploads/2018/02/art_nexus_3-1.jpg',
  nexus_002: '/wp-content/uploads/2018/02/20180406_nexus_002-1.jpg',
  nexus_2018: '/wp-content/uploads/2018/02/20180325_Nexus-1.jpg',
};
for (const [name, p] of Object.entries(items)) {
  const r = await fetch('https://tsuburaya-prod.com' + p, { headers: { 'User-Agent': ua } });
  if (!r.ok) {
    console.log(name, r.status);
    continue;
  }
  const buf = Buffer.from(await r.arrayBuffer());
  const ext = p.endsWith('.png') ? 'png' : 'jpg';
  fs.writeFileSync(path.join(dir, name + '.' + ext), buf);
  console.log(name, buf.length);
}
