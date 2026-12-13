// 用桌面导出的 Qwen 图片编辑工作流重跑一张：上传参考图 -> 跑工作流 -> 存到 assets/raw。
// 用法：node tools/comfy-edit.mjs "<prompt>" <outName> <seed> <localImagePath> [resolution]
import fs from 'node:fs';
import path from 'node:path';

const API = 'http://127.0.0.1:8188';
const WF = 'C:/Users/Administrator/Desktop/image_qwen_image_2_1_turbo_image_edit.json';

const prompt = process.argv[2] || 'Keep the exact design and composition.';
const outName = process.argv[3] || 'test';
const seed = Number(process.argv[4] || 123456);
const imagePath = process.argv[5];
const resolution = Number(process.argv[6] || 0);
if (!imagePath) throw new Error('缺少参考图路径');

const wf = JSON.parse(fs.readFileSync(WF, 'utf8'));

async function upload(file) {
  const buf = fs.readFileSync(file);
  const form = new FormData();
  form.append('image', new Blob([buf], { type: 'image/png' }), path.basename(file));
  form.append('overwrite', 'true');
  const res = await fetch(`${API}/upload/image`, { method: 'POST', body: form });
  const text = await res.text();
  if (!res.ok) throw new Error(`upload ${res.status}: ${text.slice(0, 400)}`);
  const data = JSON.parse(text);
  return data.subfolder ? `${data.subfolder}/${data.name}` : data.name;
}

async function main() {
  const imageName = await upload(imagePath);
  console.log('uploaded as', imageName);

  wf['470'].inputs.image = imageName;
  wf['459:484'].inputs.on_false = prompt;
  wf['459:484'].inputs.switch = false;
  wf['459:474'].inputs.resolution = resolution;
  wf['459:504'].inputs.noise_seed = seed;
  wf['461'].inputs.filename_prefix = outName;

  const res = await fetch(`${API}/prompt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: wf, client_id: 'dsh-wf-' + Date.now() }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`POST /prompt ${res.status}: ${text.slice(0, 800)}`);
  const { prompt_id } = JSON.parse(text);
  console.log('queued', prompt_id);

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
      console.log('done ->', out, buf.length);
      return;
    }
  }
  throw new Error('超时');
}

main().catch((e) => {
  console.error(e.message || e);
  process.exitCode = 1;
});
