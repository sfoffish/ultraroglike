// 一次性 img2img 实验：用 Z-Image 工作流（fx_zimage_api.json）对 MAT Arrow 2 基底做小幅重绘/统一光线
// 用法：node .tmp/laser-rocket/img2img.mjs <input> <prompt> <outName> <seed> <denoise> [steps] [cfg]
import fs from 'node:fs';
import path from 'node:path';

const API = 'http://127.0.0.1:8188';
const WF_PATH = 'C:/Users/Administrator/Desktop/mmrzjhai2/_out/fx_zimage_api.json';
const [input, prompt, outName, seedArg, denoiseArg, stepsArg, cfgArg] = process.argv.slice(2);
if (!input || !prompt || !outName) {
  console.error('usage: img2img.mjs <input> <prompt> <outName> <seed> <denoise> [steps] [cfg]');
  process.exit(1);
}
const seed = Number(seedArg || 20261217);
const denoise = Number(denoiseArg || 0.55);
const steps = Number(stepsArg || 8);
const cfg = Number(cfgArg || 1);

const fileBuf = fs.readFileSync(input);
const form = new FormData();
form.append('image', new Blob([fileBuf], { type: 'image/png' }), path.basename(input));
form.append('overwrite', 'true');
const upRes = await fetch(`${API}/upload/image`, { method: 'POST', body: form });
const upText = await upRes.text();
if (!upRes.ok) throw new Error(`upload ${upRes.status}: ${upText.slice(0, 500)}`);
const up = JSON.parse(upText);
console.log('uploaded', up.name);

const wf = JSON.parse(fs.readFileSync(WF_PATH, 'utf8'));
delete wf['6'];
wf['11'] = { class_type: 'LoadImage', inputs: { image: up.name } };
wf['12'] = { class_type: 'VAEEncode', inputs: { pixels: ['11', 0], vae: ['3', 0] } };
wf['4'].inputs.text = prompt;
wf['8'].inputs.latent_image = ['12', 0];
wf['8'].inputs.seed = seed;
wf['8'].inputs.steps = steps;
wf['8'].inputs.cfg = cfg;
wf['8'].inputs.denoise = denoise;
wf['10'].inputs.filename_prefix = outName;

const res = await fetch(`${API}/prompt`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ prompt: wf, client_id: 'laser-rocket-i2i-' + Date.now() }),
});
const text = await res.text();
if (!res.ok) throw new Error(`POST /prompt ${res.status}: ${text.slice(0, 800)}`);
const { prompt_id } = JSON.parse(text);
console.log('queued', prompt_id, 'denoise', denoise, 'steps', steps);

for (let i = 0; i < 600; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  const h = await (await fetch(`${API}/history/${prompt_id}`)).json();
  const item = h[prompt_id];
  if (!item) continue;
  if (item.status?.status_str === 'error' || item.status?.status_str === 'failed') {
    throw new Error('生成失败: ' + JSON.stringify(item.status.messages || item.status).slice(0, 800));
  }
  const images = Object.values(item.outputs || {}).flatMap((o) => o.images || []);
  if (images.length) {
    const img = images[0];
    const q = new URLSearchParams({ filename: img.filename, subfolder: img.subfolder || '', type: img.type || 'output' });
    const r = await fetch(`${API}/view?${q}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const dir = path.resolve('assets', 'raw');
    fs.mkdirSync(dir, { recursive: true });
    const out = path.join(dir, `${outName}.png`);
    fs.writeFileSync(out, buf);
    console.log('done ->', out, buf.length, 'seed', seed, 'denoise', denoise);
    process.exit(0);
  }
}
throw new Error('超时');
