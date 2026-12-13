const fs = require('node:fs');
const p = 'data/config.json';
const c = JSON.parse(fs.readFileSync(p, 'utf8'));
Object.assign(c.ultraArts, {
  '盖亚奥特曼/阿古茹奥特曼': 'assets/art/ultra_gaia_agul.png',
});
Object.assign(c.menuHeroes.english, {
  '盖亚奥特曼/阿古茹奥特曼': { title: 'ULTRAMAN GAIA & AGUL', sub: 'TEAM' },
});
fs.writeFileSync(p, JSON.stringify(c, null, 2) + '\n');
console.log('ok');
