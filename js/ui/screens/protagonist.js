import { h } from '../dom.js';
import { currentMech, unlockedPassives } from '../../core/meta.js';

export function protagonistScreen(app) {
  const p = app.db.config.protagonists.find((x) => x.enabled) || app.db.config.protagonists[0];
  const meta = app.meta || { protagonists: {} };
  const mech = currentMech(meta, app.db, p.id);
  const info = app.db.config.passiveInfo || {};
  const owned = new Set(unlockedPassives(meta, app.db, p.id));
  return h(
    'div',
    { class: 'screen center-screen protagonist-screen' },
    h('h2', { class: 'panel-title', style: { marginBottom: '18px' } }, '选择人间体'),
    h(
      'div',
      { class: 'protagonist-card' },
      h('img', { class: 'protagonist-art', src: p.art || app.db.config.tiga.art, alt: '' }),
      h('div', { class: 'protagonist-glyph' }, p.glyph),
      h('div', { class: 'protagonist-name' }, p.name),
      h('div', { class: 'protagonist-title' }, p.title),
      h('div', { class: 'protagonist-desc' }, p.desc),
      h(
        'div',
        { class: 'proto-mech' },
        h('div', { class: 'pm-head' }, `变身器 · ${p.device || '变身器'}`),
        h('div', { class: 'pm-stats' }, `变身之后 · ${p.ultraman || '奥特曼'}`),
        mech
          ? h('div', { class: 'pm-stats' }, `机体 · ${mech.name}　耐久 ${mech.maxHp} · 能量 ${mech.energy} · 抽 ${mech.draw} · 燃油 ${mech.fuelBase}`)
          : null,
        mech && mech.assist
          ? h('div', { class: 'pm-assist' }, h('b', {}, `协战 · ${mech.assist.name}`), h('span', {}, `　${mech.assist.desc}`))
          : null
      ),
      h(
        'div',
        { class: 'passive-list' },
        ...(p.passives || []).map((key) => {
          const meta2 = info[key] || { name: key, desc: '' };
          const unlocked = owned.has(key);
          return h(
            'div',
            { class: `passive-item ${unlocked ? '' : 'locked'}` },
            h('b', {}, meta2.name + (unlocked ? '' : ' · 未解锁')),
            h('span', {}, meta2.desc)
          );
        })
      ),
      h(
        'div',
        { style: { display: 'flex', gap: '12px', justifyContent: 'center' } },
        h('button', { class: 'btn ghost', onclick: () => app.toMenu() }, '返回'),
        h('button', { class: 'btn primary', onclick: () => app.chooseProtagonist(p.id) }, '就是他')
      )
    )
  );
}
