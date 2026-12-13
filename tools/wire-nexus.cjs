const fs = require('node:fs');
const p = 'data/config.json';
const c = JSON.parse(fs.readFileSync(p, 'utf8'));
Object.assign(c.ultraArts, {
  '奈克瑟斯奥特曼（红色青年）': 'assets/art/ultra_nexus_red.png',
  '奈克瑟斯奥特曼（蓝色青年）': 'assets/art/ultra_nexus_blue.png',
});
Object.assign(c.menuHeroes.english, {
  '奈克瑟斯奥特曼（红色青年）': { title: 'ULTRAMAN NEXUS', sub: 'JUNIS RED' },
  '奈克瑟斯奥特曼（蓝色青年）': { title: 'ULTRAMAN NEXUS', sub: 'JUNIS BLUE' },
});
fs.writeFileSync(p, JSON.stringify(c, null, 2) + '\n');
console.log('ok', Object.keys(c.ultraArts).length);
