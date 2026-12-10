// 可复现的伪随机数（mulberry32）。存档会保存 state，读档后继续同一条随机序列。
export class Rng {
  constructor(seed = 1) {
    this.state = (typeof seed === 'number' ? seed : hashSeed(String(seed))) >>> 0;
    if (this.state === 0) this.state = 0x9e3779b9;
  }

  next() {
    let t = (this.state += 0x6d2b79f5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(min, max) {
    if (max < min) return min;
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  chance(p) {
    return this.next() < p;
  }

  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const t = list[i];
      list[i] = list[j];
      list[j] = t;
    }
    return list;
  }

  // entries: [{...}]，weightOf 返回权重
  weighted(entries, weightOf = (e) => e.weight || 1) {
    const total = entries.reduce((s, e) => s + Math.max(0, weightOf(e)), 0);
    if (total <= 0) return entries[0] || null;
    let roll = this.next() * total;
    for (const e of entries) {
      roll -= Math.max(0, weightOf(e));
      if (roll <= 0) return e;
    }
    return entries[entries.length - 1];
  }
}

export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function randomSeed() {
  return Math.floor(Math.random() * 900000000) + 100000000;
}
