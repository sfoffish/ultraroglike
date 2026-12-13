// 奥特之光：主菜单上的独立入口，一个存档只能用一次。
// 玩家写下一个名字 → 名字决定是哪位已经开放的人间体 → 直接解锁。
import { h } from '../dom.js';
import { setModal, toast } from '../components.js';
import { protagonistDef, ultraLightUsed, ULTRA_LIGHT_NAME_MAX } from '../../core/meta.js';

function usedHost(app) {
  const rec = app.meta && app.meta.ultraLight;
  return rec && rec.host ? protagonistDef(app.db, rec.host) : null;
}

function closeModal(app) {
  app.modal = null;
  app.render();
}

// 主菜单上的徽记：没用过的时候微亮呼吸，用过就暗下来并写明结果
export function ultraLightSeal(app) {
  const meta = app.meta || {};
  const used = ultraLightUsed(meta);
  const rec = meta.ultraLight || null;
  const host = usedHost(app);
  const sub = used ? (host ? `已为「${rec.name}」找到 ${host.name}` : '这个存档已经用过') : '以名寻人 · 仅此一次';
  return h(
    'button',
    {
      class: `ultra-light-seal${used ? ' used' : ''}`,
      title: used ? (host ? `「${rec.name}」→ ${host.name}` : '这个存档已经用过奥特之光') : '写下名字，让光为你寻找最合适的人间体',
      onclick: () => openUltraLight(app),
    },
    h('span', { class: 'ul-mark' }, '✦'),
    h('span', { class: 'ul-title' }, '奥特之光'),
    h('span', { class: 'ul-sub' }, sub)
  );
}

function formBody(app, input, submit) {
  return h(
    'div',
    { class: 'ul-form' },
    h('p', { class: 'ul-lead' }, '写下你的名字。'),
    h('p', { class: 'ul-lead dim' }, '光会替你看一眼——哪位人间体与你最合适。'),
    input,
    h('p', { class: 'ul-note' }, `每个存档只有一次机会 · 最多 ${ULTRA_LIGHT_NAME_MAX} 个字 · 名字决定人选`),
    h('div', { class: 'ul-actions' }, h('button', { class: 'btn primary', onclick: submit }, '让光来看'))
  );
}

function resultBody(app, name, host) {
  return h(
    'div',
    { class: 'ul-result' },
    host.art
      ? h('img', { class: 'ul-result-art', src: host.art, alt: host.name })
      : h('div', { class: 'ul-result-glyph' }, host.glyph || '人'),
    h('div', { class: 'ul-result-name' }, host.name),
    h('div', { class: 'ul-result-title' }, host.title || '人间体'),
    host.desc ? h('div', { class: 'ul-result-desc' }, host.desc) : null,
    h('div', { class: 'ul-result-line' }, `「${name}」与这道光的缘分，从今天开始。`),
    h(
      'div',
      { class: 'ul-actions' },
      h('button', { class: 'btn primary', onclick: () => app.afterUltraLight() }, '记下了')
    )
  );
}

function usedBody(app) {
  const meta = app.meta || {};
  const rec = meta.ultraLight || {};
  const host = usedHost(app);
  return h(
    'div',
    { class: 'ul-result' },
    host && host.art ? h('img', { class: 'ul-result-art', src: host.art, alt: host.name }) : null,
    h('div', { class: 'ul-result-name' }, host ? host.name : '光已经落下'),
    h('div', { class: 'ul-result-desc' }, '这个存档已经用过奥特之光了。'),
    rec.name ? h('div', { class: 'ul-result-line' }, `当时写下的名字是「${rec.name}」。`) : null,
    h('div', { class: 'ul-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal(app) }, '知道了'))
  );
}

export function openUltraLight(app) {
  if (!app.meta) app.meta = { light: 0, protagonists: {}, cleared: {}, ultraLight: null };
  if (ultraLightUsed(app.meta)) {
    setModal(app, { title: '奥特之光', build: () => usedBody(app) });
    return;
  }

  const input = h('input', {
    class: 'ul-input',
    type: 'text',
    maxlength: String(ULTRA_LIGHT_NAME_MAX),
    placeholder: '写下你的名字',
    autocomplete: 'off',
    spellcheck: 'false',
  });
  const submit = () => {
    const res = app.claimUltraLightName(input.value);
    if (!res.ok) {
      toast(res.reason);
      return;
    }
    setModal(app, { title: '奥特之光', build: () => resultBody(app, res.name, res.host) });
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submit();
  });

  setModal(app, { title: '奥特之光', build: () => formBody(app, input, submit) });
  // 弹窗渲染完再聚焦，手机上也不会被键盘顶走
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => input.focus());
}
