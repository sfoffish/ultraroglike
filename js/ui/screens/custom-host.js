// 自定义人间体：玩家自己取名 + 上传头像 + 挑一位奥特曼与一台已解锁的机体，之后进入羁绊选择。
import { h } from '../dom.js';
import { protagonistUnlocked, unlockedMechIds, saveMeta } from '../../core/meta.js';

const AVATAR_SIZE = 256;

function field(label, note, select) {
  return h(
    'div',
    { class: 'custom-field' },
    h('div', { class: 'custom-label' }, label),
    select,
    note ? h('div', { class: 'custom-note' }, note) : null
  );
}

// 读图 → 居中裁成正方形 → 缩到 256px，尽量压小存进 meta
function importAvatar(app, file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = AVATAR_SIZE;
      canvas.height = AVATAR_SIZE;
      const ctx = canvas.getContext('2d');
      const scale = Math.max(AVATAR_SIZE / img.width, AVATAR_SIZE / img.height);
      const w = img.width * scale;
      const h2 = img.height * scale;
      ctx.drawImage(img, (AVATAR_SIZE - w) / 2, (AVATAR_SIZE - h2) / 2, w, h2);
      app.meta = app.meta || { protagonists: {} };
      app.meta.customArt = canvas.toDataURL('image/jpeg', 0.85);
      saveMeta(app.meta);
      app.render();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function clearAvatar(app) {
  if (!app.meta) return;
  app.meta.customArt = '';
  saveMeta(app.meta);
  app.render();
}

// 计算可选列表与当前选择（没动过下拉时用默认值，主流程也会来取这个默认值）
export function customOptions(app) {
  const db = app.db;
  const meta = app.meta || { protagonists: {} };
  // 只能选「已经解锁的人间体」的奥特曼
  const ultras = [
    ...new Set(
      (db.config.protagonists || [])
        .filter((p) => p.ultraman && p.ultraman.trim() && protagonistUnlocked(meta, db, p.id))
        .map((p) => p.ultraman)
    ),
  ];
  // 机体从所有已解锁人间体名下的机体里选
  const mechIds = unlockedMechIds(meta, db);
  const mechs = mechIds.map((id) => db.config.mechs.find((m) => m.id === id)).filter(Boolean);
  const ultra = ultras.includes(app.customUltraDraft) ? app.customUltraDraft : ultras[0] || '';
  const mechId = mechs.some((m) => m.id === app.customMechDraft) ? app.customMechDraft : mechs[0]?.id || '';
  return { ultras, mechs, ultra, mechId };
}

export function customHostScreen(app) {
  const db = app.db;
  const meta = app.meta || { protagonists: {} };
  const { ultras, mechs, ultra, mechId } = customOptions(app);

  const name = app.customNameDraft ?? '你';
  const art = meta.customArt || '';

  const fileInput = h('input', {
    type: 'file',
    accept: 'image/*',
    style: { display: 'none' },
    onchange: (e) => importAvatar(app, e.target.files && e.target.files[0]),
  });

  const ultraSelect = h(
    'select',
    {
      class: 'custom-select',
      onchange: (e) => {
        app.customUltraDraft = e.target.value;
        app.render();
      },
    },
    ...ultras.map((u) => h('option', { value: u, selected: u === ultra ? 'selected' : null }, u))
  );

  const mechSelect = h(
    'select',
    {
      class: 'custom-select',
      onchange: (e) => {
        app.customMechDraft = e.target.value;
        app.render();
      },
    },
    ...mechs.map((m) =>
      h(
        'option',
        { value: m.id, selected: m.id === mechId ? 'selected' : null },
        `T${m.tier} ${m.name}　耐久 ${m.maxHp} · 能量 ${m.energy} · 抽 ${m.draw} · 燃油 ${m.fuelBase}`
      )
    )
  );

  const pickedMech = mechs.find((m) => m.id === mechId);

  return h(
    'div',
    { class: 'screen center-screen custom-host-screen' },
    h('h2', { class: 'panel-title' }, '自定义人间体'),
    h(
      'div',
      { class: 'panel-sub' },
      '给自己起个名字，再挑一位要变身的奥特曼和一台机体。羁绊完全随机，最多六位。'
    ),
    h(
      'div',
      { class: 'panel panel-wide custom-host-panel' },
      h(
        'div',
        { class: 'custom-avatar' },
        art
          ? h('img', { class: 'custom-avatar-img', src: art, alt: '' })
          : h('div', { class: 'custom-avatar-ph' }, '自'),
        h(
          'div',
          { class: 'custom-avatar-side' },
          h(
            'button',
            { class: 'btn small', onclick: () => fileInput.click() },
            art ? '更换头像' : '提供图片作为头像'
          ),
          h('div', { class: 'custom-note' }, `推荐正方形图片，256×256 或更大（会自动裁成 ${AVATAR_SIZE}×${AVATAR_SIZE}）`),
          art ? h('button', { class: 'btn small ghost', onclick: () => clearAvatar(app) }, '清除头像') : null
        ),
        fileInput
      ),
      h('div', { class: 'custom-label' }, '你的名字'),
      h('input', {
        class: 'custom-name-input',
        type: 'text',
        maxlength: '8',
        placeholder: '最多 8 个字',
        value: name,
        oninput: (e) => {
          app.customNameDraft = e.target.value;
        },
      }),
      field('变身的奥特曼', `已解锁的可选 ${ultras.length} 位`, ultraSelect),
      field(
        '驾驶的机体',
        mechs.length ? `已解锁 ${mechs.length} 台 · 按机体自身的耐久与卡组出击` : '还没有可用的机体',
        mechSelect
      ),
      h(
        'div',
        { class: 'custom-preview' },
        h('b', {}, (name || '').trim() || '你的名字'),
        h('span', {}, `　→　${ultra || '还没选奥特曼'}`),
        h('span', {}, `　·　${pickedMech ? pickedMech.name : '还没选机体'}`)
      ),
      h(
        'div',
        { class: 'host-actions' },
        h('button', { class: 'btn ghost', onclick: () => app.toMenu() }, '返回'),
        h('button', { class: 'btn primary', onclick: () => app.confirmCustomHost() }, '就他了')
      )
    )
  );
}
