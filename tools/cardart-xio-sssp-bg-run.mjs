// C 组（XIO + 科特队）纯背景批量生成。只生成空场景，不含任何机体/载具/人物/文字。
// 用法：node tools/cardart-xio-sssp-bg-run.mjs [name ...]
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const NO = 'no vehicles, no aircraft, no cars, no spacecraft, no robots, no mecha, no mechs, no people, no characters, no monsters, no text, no letters, no logo, no watermark, no border, no frame, no UI, no split screen';
const BG = [
  {
    name: 'bg_storm_night', seed: 202612171,
    prompt: `Empty cinematic background only: dark stormy night sky over a distant dark sea horizon, deep navy blue and charcoal storm clouds, faint cold cyan lightning glow deep inside the clouds, light rain haze, moody low-contrast, dark lower edge, vast open sky for a flying subject, ${NO}`,
  },
  {
    name: 'bg_high_sky', seed: 202612172,
    prompt: `Empty cinematic background only: high night sky in the upper atmosphere, deep navy blue and indigo, thin layered dark clouds far below, faint stars above, soft cyan-blue horizon glow, calm and open, dark lower edge, wide open space for a flying subject, ${NO}`,
  },
  {
    name: 'bg_space', seed: 202612173,
    prompt: `Empty cinematic background only: deep space, deep navy blue and black, faint teal-blue and violet nebula wisps, tiny stars, soft blue rim glow, dark lower edge, wide open composition, ${NO}`,
  },
  {
    name: 'bg_battlefield', seed: 202612174,
    prompt: `Empty cinematic background only: dark blue nighttime battlefield wasteland, broken concrete and twisted steel silhouettes on the far horizon, faint orange ember glow and drifting smoke, cool navy blue shadows, low contrast, dark empty foreground, ${NO}`,
  },
  {
    name: 'bg_night_road', seed: 202612175,
    prompt: `Empty cinematic background only: dark wet coastal road at night, deep navy blue and indigo tones, lonely old seaside highway receding into the distance, distant warm orange city lights and blue street lamps as soft bokeh, light mist, wet asphalt reflections, dark lower edge, ${NO}`,
  },
  {
    name: 'bg_retro_citynight', seed: 202612176,
    prompt: `Empty cinematic background only: night sky above a dark retro cityscape silhouette along the low bottom edge, deep indigo blue and teal, warm amber glow of distant 1960s city lights, scattered stars above, soft haze, dark lower edge, wide open sky for a flying subject, ${NO}`,
  },
];

const only = process.argv.slice(2);
for (const b of BG) {
  if (only.length && !only.includes(b.name)) continue;
  console.log('=== generating', b.name, 'seed', b.seed);
  const r = spawnSync(process.execPath, ['tools/cardart-xio-sssp-bg.mjs', b.prompt, b.name, String(b.seed), '1216', '640'], { stdio: 'inherit', cwd: 'D:/ultraroglike' });
  if (r.status !== 0) console.error('FAILED', b.name, r.status);
}
