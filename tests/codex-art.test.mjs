// 角色图鉴立绘接线与适配文件检查（不依赖浏览器；UI 冒烟另在 tests/browser-smoke.mjs）
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDatabase, menuHeroOptions } from '../js/core/data.js';
import { ultraCodexArt } from '../js/ui/screens/codex.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) {
  raw[name] = JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
}
const db = buildDatabase(raw);

test('图鉴立绘解析：双人条目优先用同框立绘，未实装同名怪兽回退到怪兽立绘', () => {
  const gaia = ultraCodexArt(db, '盖亚奥特曼/阿古茹奥特曼');
  assert.equal(gaia.cfg.name, '盖亚奥特曼', '盖亚/阿古茹条目仍沿用盖亚模板的卡槽与数值');
  assert.equal(gaia.art, 'assets/art/ultra_gaia_agul.png', '双人条目用盖亚&阿古茹同框立绘，而不是盖亚单人图');

  const rosso = ultraCodexArt(db, '罗索奥特曼/布鲁奥特曼');
  assert.equal(rosso.cfg.name, undefined, '罗索/布鲁尚未实装模板');
  assert.equal(rosso.art, 'assets/art/ultra_rosso_blu.png');

  const gomora = ultraCodexArt(db, '哥莫拉');
  assert.equal(gomora.cfg.name, undefined);
  assert.equal(gomora.art, 'assets/art/gomora.png', '奥特曼页的“哥莫拉”无模板，应借用同名怪兽立绘');

  const ginga = ultraCodexArt(db, '银河奥特曼/维克特利奥特曼');
  assert.equal(ginga.cfg.name, '银河奥特曼');
  assert.equal(ginga.art, 'assets/art/ultra_ginga_victory_duo.png', '同类的银河&维克特利双人条目也优先用同框立绘');
});

test('图鉴立绘文件：用户提供图适配为图鉴尺寸的 RGB PNG', () => {
  const specs = [
    ['assets/art/ultra_gaia_agul.png', 200, 200],
    ['assets/art/ultra_rosso_blu.png', 200, 200],
    ['assets/art/gomora.png', 154, 200],
  ];
  for (const [rel, w, h] of specs) {
    const buf = fs.readFileSync(path.join(root, rel));
    assert.deepEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], `${rel} 是 PNG`);
    assert.equal(buf.readUInt32BE(16), w, `${rel} 宽 ${w}`);
    assert.equal(buf.readUInt32BE(20), h, `${rel} 高 ${h}`);
    assert.equal(buf[24], 8, `${rel} 8bit`);
    assert.equal(buf[25], 2, `${rel} RGB 无透明`);
    assert.ok(buf.length > 8000, `${rel} 不是空图`);
  }
});

test('开局立绘表仍与 ultraArts 一一对应，受影响的双人条目指向新立绘', () => {
  const list = menuHeroOptions(db);
  const byId = new Map(list.map((h) => [h.id, h]));
  assert.equal(byId.get('盖亚奥特曼/阿古茹奥特曼').art, 'assets/art/ultra_gaia_agul.png');
  assert.equal(byId.get('罗索奥特曼/布鲁奥特曼').art, 'assets/art/ultra_rosso_blu.png');
  assert.ok(byId.get('盖亚奥特曼/阿古茹奥特曼').duo);
  assert.ok(byId.get('罗索奥特曼/布鲁奥特曼').duo);
  const artKeys = Object.keys({ ...(db.config.ultraArts || {}), ...(db.config.menuHeroes?.arts || {}) });
  assert.equal(list.length, artKeys.length);
});
