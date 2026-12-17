// C 组（XIO + 科特队）卡图专用：只用当前 Z-Image 工作流生成“纯背景”，不含任何机体/载具/人物。
// 用法：node tools/cardart-xio-sssp-bg.mjs "<prompt>" <outName> <seed> [width] [height]
// 产物落在 assets/raw/cardart-xio-sssp/<outName>.png；机体本体一律来自官方参考图，不用本脚本生成。
import fs from 'node:fs';
import path from 'node:path';

const API = 'http://127.0.0.1:8188';
const WF_PATH = 'C:/Users/Administrator/Desktop/mmrzjhai2/_out/fx_zimage_api.json';
const prompt = process.argv[2];
const outName = process.argv[3];
const seed = Number(process.argv[4] || 20261217);
const width = Number(process.argv[5] || 1216);
const height = Number(process.argv[6] || 640);
if (!prompt || !outName) {
  console.error('缺少 prompt 或 outName');
  process.exit(1);
}

const wf = JSON.parse(fs.readFileSync(WF_PATH, 'utf8'));
wf['4'].inputs.text = prompt;
wf['9'].inputs.vae = ['3', 0];
wf['6'].inputs.width = width;
wf['6'].inputs.height = height;
wf['8'].inputs.seed = seed;
wf['10'].inputs.filename_prefix = outName;

const res = await fetch(`${API}/prompt`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ prompt: wf, client_id: 'cardart-xio-sssp-' + Date.now() }),
});
const text = await res.text();
if (!res.ok) throw new Error(`POST /prompt ${res.status}: ${text.slice(0, 800)}`);
const { prompt_id } = JSON.parse(text);
console.log('queued', prompt_id, outName);

for (let i = 0; i < 900; i++) {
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
    const dir = path.resolve('assets', 'raw', 'cardart-xio-sssp');
    fs.mkdirSync(dir, { recursive: true });
    const out = path.join(dir, `${outName}.png`);
    fs.writeFileSync(out, buf);
    console.log('done ->', out, buf.length, 'seed', seed, 'size', width, height);
    process.exit(0);
  }
}
throw new Error('超时');
