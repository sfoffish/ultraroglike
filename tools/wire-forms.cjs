const fs = require('node:fs');
const p = 'data/config.json';
const c = JSON.parse(fs.readFileSync(p, 'utf8'));

// 盖亚五状态的立绘
const f = c.gaia && c.gaia.forms;
if (f) {
  if (f.gaia2) f.gaia2.art = 'assets/art/ultra_gaia_v2.png';
  if (f.agul) f.agul.art = 'assets/art/ultra_agul.png';
  if (f.agul2) f.agul2.art = 'assets/art/ultra_agul2.png';
  if (f.sv) f.sv.art = 'assets/art/ultra_gaia_agul_sv.png';
}

// 图鉴/开局立绘新增条目
Object.assign(c.ultraArts, {
  '盖亚奥特曼V2': 'assets/art/ultra_gaia_v2.png',
  '阿古茹奥特曼': 'assets/art/ultra_agul.png',
  '阿古茹奥特曼V2': 'assets/art/ultra_agul2.png',
  '盖亚SV & 阿古茹V2': 'assets/art/ultra_gaia_agul_sv.png',
  '布鲁奥特曼': 'assets/art/ultra_blu.png',
  '罗索奥特曼/布鲁奥特曼': 'assets/art/ultra_rosso_blu.png',
  '罗布奥特曼': 'assets/art/ultra_ruebe.png',
  '维克特利奥特曼': 'assets/art/ultra_victory.png',
  '银河奥特曼/维克特利奥特曼': 'assets/art/ultra_ginga_victory_duo.png',
  '银河维克特利奥特曼': 'assets/art/ultra_ginga_victory.png',
});

Object.assign(c.menuHeroes.english, {
  '盖亚奥特曼V2': { title: 'ULTRAMAN GAIA', sub: 'V2' },
  '阿古茹奥特曼': { title: 'ULTRAMAN AGUL', sub: 'V1' },
  '阿古茹奥特曼V2': { title: 'ULTRAMAN AGUL', sub: 'V2' },
  '盖亚SV & 阿古茹V2': { title: 'ULTRAMAN GAIA SV & AGUL V2', sub: 'CO-OP' },
  '布鲁奥特曼': { title: 'ULTRAMAN BLU', sub: 'AQUA' },
  '罗索奥特曼/布鲁奥特曼': { title: 'ULTRAMAN ROSSO & BLU', sub: 'TEAM' },
  '罗布奥特曼': { title: 'ULTRAMAN RUEBE', sub: 'FUSION' },
  '维克特利奥特曼': { title: 'ULTRAMAN VICTORY', sub: '2014' },
  '银河奥特曼/维克特利奥特曼': { title: 'ULTRAMAN GINGA & VICTORY', sub: 'TEAM' },
  '银河维克特利奥特曼': { title: 'ULTRAMAN GINGA VICTORY', sub: 'FUSION' },
});

fs.writeFileSync(p, JSON.stringify(c, null, 2) + '\n');
console.log('ultraArts', Object.keys(c.ultraArts).length);
