// 补齐没有 hero_*.png 的官方立绘。
import fs from 'node:fs';
import path from 'node:path';
const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const dir = path.resolve('assets', 'ref', 'official');
const extra = {
  rosso: '/wp-content/uploads/2019/05/URF_06-1.png',
  z: '/wp-content/uploads/2020/09/UltramanZ_AlphaEdge_06_for_confirmation.png',
  trigger: '/wp-content/uploads/2021/12/UltramanTrigger_MultiType_01_front-1.png',
  decker: '/wp-content/uploads/2022/03/デッカー_フラッシュ_50-1.png',
  blazar: '/wp-content/uploads/2023/04/UltramanBlazar-front-1-e1696581390936.png',
  arc: '/wp-content/uploads/2024/04/UltramanArc_01_front_for_confirmation.png',
  omega: '/wp-content/uploads/2025/04/UltramanOmega_10_re_背景透過.png',
  theo: '/wp-content/uploads/2026/04/TRA6_メインレタッチ済み.jpg',
  neos: '/wp-content/uploads/2019/05/UltramanNeos_01.png',
};
for (const [slug, p] of Object.entries(extra)) {
  const url = 'https://tsuburaya-prod.com' + p;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': ua } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const ext = p.split('.').pop();
    fs.writeFileSync(path.join(dir, `${slug}.${ext}`), buf);
    console.log(slug, '->', buf.length, p);
  } catch (e) {
    console.log(slug, 'ERR', e.message);
  }
}
