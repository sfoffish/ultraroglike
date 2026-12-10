// 用桌面导出的 Qwen-Image-2.1 Turbo 工作流做纯文本生成（背景图）。
// 用法：node tools/comfy-bg.mjs "<prompt>" <outName> [seed] [w] [h]
import fs from 'node:fs';
import path from 'node:path';

const API = 'http://127.0.0.1:8188';
const WF = 'C:/Users/Administrator/Desktop/image_qwen_image_2_1_turbo_image_edit.json';
const prompt = process.argv[2] || 'dark cinematic background';
const outName = process.argv[3] || 'bg';
const seed = Number(process.argv[4] || 777);
const w = Number(process.argv[5] || 1536);
const h = Number(process.argv[6] || 864);

const wf = JSON.parse(fs.readFileSync(WF, 'utf8'));
wf['470'].inputs.image = 'blank_dark.png';
wf['459:484'].inputs.on_false = prompt;
wf['459:484'].inputs.switch = false;
wf['459:474'].inputs.resolution = 0;
wf['459:456'].inputs.width = w;
wf['459:456'].inputs.height = h;
// 用空 latent 而不是参考图
wf['459:468'].inputs.switch = true;
wf['459:504'].inputs.noise_seed = seed;
wf['461'].inputs.filename_prefix = outName;

const res = await fetch(`${API}/prompt`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ prompt: wf, client_id: 'bg-' + Date.now() }),
});
const text = await res.text();
if (!res.ok) throw new Error(`POST /prompt ${res.status}: ${text.slice(0, 700)}`);
const { prompt_id } = JSON.parse(text);
console.log('queued', prompt_id);

for (let i = 0; i < 600; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  const hist = await (await fetch(`${API}/history/${prompt_id}`)).json();
  const item = hist[prompt_id];
  if (!item) continue;
  if (item.status?.status_str === 'error') throw new Error(JSON.stringify(item.status).slice(0, 700));
  const images = Object.values(item.outputs || {}).flatMap((o) => o.images || []);
  if (images.length) {
    const q = new URLSearchParams({ filename: images[0].filename, subfolder: images[0].subfolder || '', type: images[0].type || 'output' });
    const r = await fetch(`${API}/view?${q}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const dir = path.resolve('assets', 'raw');
    fs.mkdirSync(dir, { recursive: true });
    const out = path.join(dir, `${outName}.png`);
    fs.writeFileSync(out, buf);
    console.log('done ->', out, buf.length);
    process.exit(0);
  }
}
throw new Error('timeout');
