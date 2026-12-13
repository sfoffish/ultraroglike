import fs from 'node:fs';
import path from 'node:path';
const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const dir = 'D:\\ultraroglike\\assets\\ref\\official';
const items = {
  gaia_a1: '/wp-content/uploads/2018/02/art_gaia_1-1.jpg',
  gaia_a2: '/wp-content/uploads/2018/02/art_gaia_2-1.jpg',
  gaia_a3: '/wp-content/uploads/2018/02/art_gaia_3-1.jpg',
  agul_a: '/wp-content/uploads/2019/05/D1280022.png',
  agul_b: '/wp-content/uploads/2019/05/D1280012.png',
  blu_f: '/wp-content/uploads/2019/05/UBF_08-1.png',
  blu_a: '/wp-content/uploads/2019/05/UBA_06-1.png',
  blu_w: '/wp-content/uploads/2019/05/UBW_05-1.png',
  blu_g: '/wp-content/uploads/2019/05/UBG_07-1.png',
  victory: '/wp-content/uploads/2020/05/UltramanVictory_01.png',
};
for (const [name, p] of Object.entries(items)) {
  const r = await fetch('https://tsuburaya-prod.com' + p, { headers: { 'User-Agent': ua } });
  if (!r.ok) {
    console.log(name, r.status);
    continue;
  }
  const buf = Buffer.from(await r.arrayBuffer());
  const ext = p.endsWith('.png') ? 'png' : 'jpg';
  fs.writeFileSync(path.join(dir, `probe_${name}.${ext}`), buf);
  console.log(name, buf.length);
}
