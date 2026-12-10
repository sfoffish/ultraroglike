// 地图生成器：用 acts.json 里的参数（层数、节点数、类型权重）生成一张可爬的塔。
// 生成规则与《杀戮尖塔》同构：自下而上、分叉路径、每层可选一个节点。

export const NODE_META = {
  battle:   { name: '遭遇', glyph: '战', color: '#d44a3a', desc: '怪兽出现' },
  elite:    { name: '强敌', glyph: '强', color: '#d8b26a', desc: '强敌，经费丰厚' },
  event:    { name: '事件', glyph: '事', color: '#5fb3c9', desc: '未知的际遇' },
  shop:     { name: '整备', glyph: '整', color: '#9a6fb0', desc: '用经费强化载具与人间体' },
  rest:     { name: '维修', glyph: '修', color: '#6fa36f', desc: '修复飞燕一号' },
  treasure: { name: '补给', glyph: '补', color: '#c9a227', desc: '获得额外经费' },
  boss:     { name: '敌酋', glyph: '酋', color: '#e8e0cf', desc: '本幕的头目' },
};

export function generateActMap(act, rng, lanes = 7) {
  const floors = act.floors;
  const rows = [];
  const nodes = new Map();
  const limit = { shop: 2, treasure: 2, elite: 2, rest: 3 };
  const used = { shop: 0, treasure: 0, elite: 0, rest: 0 };
  const allTypes = ['battle', 'elite', 'event', 'shop', 'rest', 'treasure'];

  const nextType = (row) => {
    if (row === 0) return 'battle';
    if (row === floors - 1) return 'rest';
    const candidates = allTypes.filter((t) => {
      if (t === 'elite' && row < 3) return false;
      if (t === 'rest' && row < 2) return false;
      if (t === 'shop' && row < 2) return false;
      if (limit[t] != null && used[t] >= limit[t]) return false;
      return (act.weights[t] || 0) > 0;
    });
    if (!candidates.length) return 'battle';
    const pick = rng.weighted(
      candidates.map((t) => ({ t, w: act.weights[t] || 1 })),
      (x) => x.w
    ).t;
    if (used[pick] != null) used[pick]++;
    return pick;
  };

  for (let r = 0; r < floors; r++) {
    const count = r === 0 ? Math.max(2, act.nodeMin) : rng.int(act.nodeMin, act.nodeMax);
    const lanesArr = [];
    let guard = 0;
    while (lanesArr.length < count && guard++ < 200) {
      const lane = rng.int(0, lanes - 1);
      if (!lanesArr.includes(lane)) lanesArr.push(lane);
    }
    lanesArr.sort((a, b) => a - b);
    const row = lanesArr.map((lane, i) => {
      const node = {
        id: `${act.id}_n${r}_${i}`,
        act: act.id,
        row: r,
        lane,
        type: nextType(r),
        next: [],
        cleared: false,
      };
      nodes.set(node.id, node);
      return node;
    });
    rows.push(row);
  }

  const boss = {
    id: `${act.id}_boss`,
    act: act.id,
    row: floors,
    lane: Math.floor(lanes / 2),
    type: 'boss',
    next: [],
    cleared: false,
  };
  nodes.set(boss.id, boss);
  rows.push([boss]);

  // 保证每幕至少有商店 / 宝箱 / 精英，避免整局缺功能
  ensureType(rows, nodes, 'shop', rng, floors);
  ensureType(rows, nodes, 'treasure', rng, floors);
  ensureType(rows, nodes, 'elite', rng, floors);

  // 连线
  for (let r = 0; r < rows.length - 1; r++) {
    const cur = rows[r];
    const nxt = rows[r + 1];
    for (const n of cur) {
      const sorted = nxt
        .slice()
        .sort((a, b) => Math.abs(a.lane - n.lane) - Math.abs(b.lane - n.lane));
      const targets = [sorted[0]];
      if (sorted.length > 1 && rng.chance(0.3)) targets.push(sorted[1]);
      n.next = [...new Set(targets.map((t) => t.id))];
    }
    for (const m of nxt) {
      if (!cur.some((n) => n.next.includes(m.id))) {
        const nearest = cur
          .slice()
          .sort((a, b) => Math.abs(a.lane - m.lane) - Math.abs(b.lane - m.lane))[0];
        nearest.next.push(m.id);
      }
    }
  }

  return { actId: act.id, actIndex: null, floors, rows, boss, nodes, lanes };
}

function ensureType(rows, nodes, type, rng, floors) {
  const exists = [...nodes.values()].some((n) => n.type === type);
  if (exists) return;
  const rowIdx = type === 'elite' ? 4 : 3;
  const candidates = [];
  for (let r = rowIdx; r < floors - 1; r++) {
    for (const n of rows[r]) if (n.type === 'battle') candidates.push(n);
  }
  if (!candidates.length) return;
  rng.pick(candidates).type = type;
}

export function nodeById(map, id) {
  return map.nodes.get(id);
}
