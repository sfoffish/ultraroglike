// 用 Qwen Image Edit 把选中的官方参考图改成统一的头肩胸半身像。
// 用法：node tools/ultra-generate.mjs <picks.json> [startIndex]
import fs from 'node:fs';
import path from 'node:path';

const API = 'http://127.0.0.1:8188';
const WF_PATH = 'C:/Users/Administrator/Desktop/image_qwen_image_2_1_turbo_image_edit.json';
const picksPath = process.argv[2];
const startIndex = Number(process.argv[3] || 0);
const refDir = process.argv[4] || path.resolve('assets', 'ref', 'official_sq');
if (!picksPath) throw new Error('缺少 picks.json');
const picks = JSON.parse(fs.readFileSync(picksPath, 'utf8'));
const entries = Object.entries(picks);
const wf = JSON.parse(fs.readFileSync(WF_PATH, 'utf8'));

const NAMES = {
  ultraman: ['初代奥特曼', 'Ultraman'],
  seven: ['奥特赛文', 'Ultraseven'],
  jack: ['杰克奥特曼', 'Ultraman Jack'],
  ace: ['艾斯奥特曼', 'Ultraman Ace'],
  taro: ['泰罗奥特曼', 'Ultraman Taro'],
  leo: ['雷欧奥特曼', 'Ultraman Leo'],
  eighty: ['爱迪奥特曼', 'Ultraman 80'],
  gaia: ['盖亚奥特曼', 'Ultraman Gaia'],
  cosmos: ['高斯奥特曼', 'Ultraman Cosmos (Luna mode)'],
  nexus: ['奈克瑟斯奥特曼', 'Ultraman Nexus (Anphans)'],
  max: ['麦克斯奥特曼', 'Ultraman Max'],
  mebius: ['梦比优斯奥特曼', 'Ultraman Mebius'],
  zoffy: ['佐菲', 'Zoffy'],
  powered: ['帕瓦特奥特曼', 'Ultraman Powered'],
  ginga: ['银河奥特曼', 'Ultraman Ginga'],
  x: ['艾克斯奥特曼', 'Ultraman X'],
  orb: ['欧布奥特曼', 'Ultraman Orb (Origin)'],
  geed: ['捷德奥特曼', 'Ultraman Geed (Primitive)'],
  zero: ['赛罗奥特曼', 'Ultraman Zero'],
  rosso: ['罗索奥特曼', 'Ultraman Rosso (Flame)'],
  taiga: ['泰迦奥特曼', 'Ultraman Taiga'],
  z: ['泽塔奥特曼', 'Ultraman Z (Alpha Edge)'],
  trigger: ['特利迦奥特曼', 'Ultraman Trigger (Multi Type)'],
  decker: ['德凯奥特曼', 'Ultraman Decker (Flash)'],
  blazar: ['布莱泽奥特曼', 'Ultraman Blazar'],
  arc: ['亚刻奥特曼', 'Ultraman Arc'],
  omega: ['奥美迦奥特曼', 'Ultraman Omega'],
  theo: ['提欧奥特曼', 'Ultraman Theo'],
  neos: ['奈欧斯奥特曼', 'Ultraman Neos'],
  zearth: ['哉阿斯奥特曼', 'Ultraman Zearth'],
  gaia_v2: ['盖亚奥特曼V2', 'Ultraman Gaia V2'],
  gaia_sv: ['盖亚奥特曼SV', 'Ultraman Gaia Supreme Version'],
  agul: ['阿古茹奥特曼', 'Ultraman Agul'],
  agul2: ['阿古茹奥特曼V2', 'Ultraman Agul V2'],
  blu: ['布鲁奥特曼', 'Ultraman Blu'],
  ruebe: ['罗布奥特曼', 'Ultraman Ruebe'],
  victory: ['维克特利奥特曼', 'Ultraman Victory'],
  ginga_victory: ['银河维克特利奥特曼', 'Ultraman Ginga Victory'],
  nexus_red: ['奈克瑟斯奥特曼（红色青年）', 'Ultraman Nexus Junis Red'],
  nexus_blue: ['奈克瑟斯奥特曼（蓝色青年）', 'Ultraman Nexus Junis Blue'],
};

function buildPrompt(slug) {
  if (process.env.PROMPT_OVERRIDE) return process.env.PROMPT_OVERRIDE;
  const [cn, en] = NAMES[slug] || [slug, slug];
  const NOTES = {
    seven: '注意：眼睛是明亮的琥珀黄色（金色偏黄），带黑色小瞳孔，眼型锐利；不要做成红色、暗橙色或纯白色。',
    leo: '注意：脸部是银色，眼睛是黄橙色、带黑色小瞳孔；头顶是银色双角与中央冠；不要做成红脸。',
    powered: '注意：帕瓦特的头部是银色的，不要变成红色；头顶的银色冠鳍向前折叠弯曲，像厚实的鸡冠；嘴部宽大，眼睛是蓝色。',
    agul2: '注意：阿古茹V2的胸口是黑色底、金色V形边，蓝色计时器；身体以深蓝色为主。',
    gaia_v2: '注意：盖亚V2的胸口是红色底、金色V形边，蓝色计时器；身体红银配色。',
    gaia_sv: '注意：SV 的肩甲是黑色+金色的宽大重甲，胸口是黑金装甲包住蓝色水晶，红色身体、银色头、金色头冠。',
    blu: '注意：布鲁奥特曼是蓝色身体、银与金色胸甲、蓝色计时器，头部有蓝色火焰状头冠。',
    zearth: '注意：眼睛是黄橙色（琥珀金），不要做成纯白色——参考图是影棚打光把眼片拍淡了。',
    ruebe: '注意：罗布奥特曼是罗索与布鲁的合体，红、蓝、金、银四色，胸口有蓝色彩色计时器。',
    victory: '注意：维克特利奥特曼是红、黑、银、黄配色，胸口有蓝色V形水晶，头部有黄色V形头冠。',
    ginga_victory: '注意：银河维克特利是银河与维克特利的合体，蓝、黑、金、银配色，胸口和头部有蓝色水晶。',
    ginga: '注意：银河的胸口是一整块银白色/浅蓝色胸甲包住蓝色水晶，胸口不要做成红色；红色主要在肩部、腰侧、手臂和大腿。',
    nexus_red: '注意：红色青年的身体是红色为主，胸口是银白色V形甲带红色边，蓝色水晶，银色头、红色头冠、黄色眼睛。',
    nexus_blue: '注意：蓝色青年是黑色身体、银白色胸甲带红色V形边、蓝色水晶，银色头、蓝色火焰头冠，黄色眼睛。',
  };
  const note = NOTES[slug] ? ' ' + NOTES[slug] : '';
  return `这是${cn}（${en}）。严格保持参考图中该奥特曼的皮套设计、头部与头冠/角的形状、眼睛形状与颜色、胸口计时器、身体花纹与配色完全一致，不要重新设计、不要臆造参考图里没有的部件。去掉参考图中的武器、披风、翅膀、底座、文字、logo、其他角色和特效。改成正方形构图的头肩胸半身像：头顶完整入镜、脸部完整清晰、身体正对镜头、双肩平齐；如果参考图是动作姿势，请改成站直的正面姿势。背景为昏暗的宇宙战舰机库，虚化的金属结构与冷蓝色轮廓光；精致3D写实特摄英雄海报质感，皮革与金属有细腻的反光。不要文字、不要人类。${note}`;
}

async function upload(file) {
  const buf = fs.readFileSync(file);
  const form = new FormData();
  form.append('image', new Blob([buf], { type: 'image/png' }), path.basename(file));
  form.append('overwrite', 'true');
  const res = await fetch(`${API}/upload/image`, { method: 'POST', body: form });
  const text = await res.text();
  if (!res.ok) throw new Error(`upload ${res.status}: ${text.slice(0, 300)}`);
  const data = JSON.parse(text);
  return data.subfolder ? `${data.subfolder}/${data.name}` : data.name;
}

async function runOnce(slug, refName, seed) {
  const imgName = await upload(refName);
  const flow = JSON.parse(JSON.stringify(wf));
  flow['470'].inputs.image = imgName;
  flow['459:484'].inputs.on_false = buildPrompt(slug);
  flow['459:484'].inputs.switch = false;
  flow['459:474'].inputs.resolution = 1024;
  flow['459:504'].inputs.noise_seed = seed;
  flow['461'].inputs.filename_prefix = `ultra_${slug}_v4`;
  const res = await fetch(`${API}/prompt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: flow, client_id: 'dsh-ultra-' + Date.now() }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`POST /prompt ${res.status}: ${text.slice(0, 400)}`);
  const { prompt_id } = JSON.parse(text);
  for (let i = 0; i < 600; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const h = await (await fetch(`${API}/history/${prompt_id}`)).json();
    const item = h[prompt_id];
    if (!item) continue;
    if (item.status?.status_str === 'error' || item.status?.status_str === 'failed') {
      throw new Error('生成失败: ' + JSON.stringify(item.status.messages || item.status).slice(0, 500));
    }
    const images = Object.values(item.outputs || {}).flatMap((o) => o.images || []);
    if (images.length) {
      const img = images[0];
      const q = new URLSearchParams({ filename: img.filename, subfolder: img.subfolder || '', type: img.type || 'output' });
      const r = await fetch(`${API}/view?${q}`);
      const buf = Buffer.from(await r.arrayBuffer());
      const out = path.resolve('assets', 'raw', `ultra_${slug}_v4.png`);
      fs.writeFileSync(out, buf);
      return out;
    }
  }
  throw new Error('超时');
}

for (let i = startIndex; i < entries.length; i++) {
  const [slug, ref] = entries[i];
  const refPath = path.resolve(refDir, ref);
  const seed = 950000 + i * 17;
  try {
    const out = await runOnce(slug, refPath, seed);
    console.log(`[${i + 1}/${entries.length}] ${slug} -> ${out}`);
  } catch (e) {
    console.log(`[${i + 1}/${entries.length}] ${slug} 失败: ${e.message}`);
  }
  await new Promise((r) => setTimeout(r, 800));
}
console.log('done');
