// 批量跑 z-image（文生图）出奥特曼半身像，直接落盘不占用对话。
// 用法：node tools/ultra-batch.mjs <manifest.json> [seedBase] [startIndex]
import fs from 'node:fs';
import path from 'node:path';

const API = 'http://127.0.0.1:8188';
const WF_PATH = 'C:/Users/Administrator/Desktop/mmrzjhai2/_out/fx_zimage_api.json';

const manifestPath = process.argv[2];
const seedBase = Number(process.argv[3] || 900000);
const startIndex = Number(process.argv[4] || 0);
if (!manifestPath) throw new Error('缺少 manifest');
const items = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const wf = JSON.parse(fs.readFileSync(WF_PATH, 'utf8'));

async function run({ prompt, slug, seed }) {
  const flow = JSON.parse(JSON.stringify(wf));
  flow['4'].inputs.text = prompt;
  flow['6'].inputs.width = 1024;
  flow['6'].inputs.height = 1024;
  flow['8'].inputs.seed = seed;
  flow['10'].inputs.filename_prefix = `ultra_${slug}`;

  const res = await fetch(`${API}/prompt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: flow, client_id: 'dsh-ultra-' + Date.now() }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`POST /prompt ${res.status}: ${text.slice(0, 500)}`);
  const { prompt_id } = JSON.parse(text);

  for (let i = 0; i < 300; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const h = await (await fetch(`${API}/history/${prompt_id}`)).json();
    const item = h[prompt_id];
    if (!item) continue;
    if (item.status?.status_str === 'error' || item.status?.status_str === 'failed') {
      throw new Error('生成失败: ' + JSON.stringify(item.status.messages || item.status).slice(0, 400));
    }
    const images = Object.values(item.outputs || {}).flatMap((o) => o.images || []);
    if (images.length) {
      const img = images[0];
      const q = new URLSearchParams({ filename: img.filename, subfolder: img.subfolder || '', type: img.type || 'output' });
      const r = await fetch(`${API}/view?${q}`);
      const buf = Buffer.from(await r.arrayBuffer());
      const dir = path.resolve('assets', 'raw');
      fs.mkdirSync(dir, { recursive: true });
      const out = path.join(dir, `ultra_${slug}.png`);
      fs.writeFileSync(out, buf);
      return out;
    }
  }
  throw new Error('超时');
}

for (let i = startIndex; i < items.length; i++) {
  const it = items[i];
  const seed = seedBase + i;
  try {
    const out = await run({ ...it, seed });
    console.log(`[${i + 1}/${items.length}] ${it.name} -> ${out}`);
  } catch (e) {
    console.log(`[${i + 1}/${items.length}] ${it.name} 失败: ${e.message}`);
  }
}
console.log('done');
