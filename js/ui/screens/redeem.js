// 兑换码：主菜单入口 → 输入弹窗 → 成功 / 无效 / 重复的明确反馈。
// 奖励记在 meta.redeemedCodes，和光粒子一起存在 localStorage（随备份导入导出）。
import { h } from '../dom.js';
import { setModal, toast } from '../components.js';
import { META_KEY, loadMeta, normalizeMeta, saveMeta } from '../../core/meta.js';
import { redeemCode } from '../../core/redeem.js';

function closeModal(app) {
  app.modal = null;
  app.render();
}

// 与每日登录的 commit 相同：先比对磁盘上的存档，成功写入后才替换 app.meta，
// 避免“界面显示了奖励、存档其实没写进去”。
function commit(app, draft) {
  try {
    const raw = localStorage.getItem(META_KEY);
    const disk = normalizeMeta(raw ? JSON.parse(raw) : null);
    if (JSON.stringify(disk) !== JSON.stringify(normalizeMeta(app.meta))) {
      return '存档已在其他窗口变更，请刷新后再试';
    }
    if (saveMeta(draft)) {
      app.meta = draft;
      return '';
    }
  } catch (e) {
    /* 本地存储被禁用或旧存档无法读取 */
  }
  return '无法保存兑换记录，请检查设备存储后重试';
}

function formBody(app, input, submit, errorEl) {
  return h(
    'div',
    { class: 'redeem-panel' },
    h('p', { class: 'redeem-lead' }, '输入兑换码，领取这个存档的一次性奖励。'),
    input,
    errorEl,
    h('p', { class: 'redeem-note' }, '每个兑换码每个存档只能兑换一次 · 不区分大小写，忽略首尾空格'),
    h(
      'div',
      { class: 'redeem-actions' },
      h('button', { class: 'btn ghost redeem-cancel', onclick: () => closeModal(app) }, '取消'),
      h('button', { class: 'btn primary redeem-submit', onclick: submit }, '确认兑换')
    )
  );
}

function resultBody(app, result) {
  return h(
    'div',
    { class: 'redeem-result' },
    h('div', { class: 'redeem-result-mark' }, '✦'),
    h('div', { class: 'redeem-result-light' }, `+${result.light} 光粒子`),
    h('div', { class: 'redeem-result-line' }, `兑换成功 · 当前余额 ${result.balance}`),
    h('p', { class: 'redeem-note' }, '奖励已写入这个存档，可在主菜单查看。'),
    h('div', { class: 'redeem-actions' }, h('button', { class: 'btn primary redeem-done', onclick: () => closeModal(app) }, '收下了'))
  );
}

export function openRedeem(app) {
  if (!app.meta) app.meta = loadMeta();

  const input = h('input', {
    class: 'redeem-input',
    id: 'redeem-input',
    name: 'redeem-code',
    type: 'text',
    maxlength: '64',
    placeholder: '输入兑换码',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    'aria-label': '兑换码',
  });
  const errorEl = h('p', { class: 'redeem-error', role: 'alert', 'aria-live': 'polite' });
  let submitting = false;

  const submit = () => {
    if (submitting) return;
    submitting = true;
    try {
      const draft = normalizeMeta(app.meta);
      const res = redeemCode(draft, input.value);
      if (!res.ok) {
        errorEl.textContent = res.reason;
        toast(res.reason);
        return;
      }
      const err = commit(app, draft);
      if (err) {
        errorEl.textContent = err;
        toast(err);
        return;
      }
      setModal(app, { title: '兑换码', build: () => resultBody(app, res) });
      toast(`兑换成功 · 光粒子 +${res.light}`);
    } finally {
      submitting = false;
    }
  };

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submit();
  });

  setModal(app, { title: '兑换码', build: () => formBody(app, input, submit, errorEl) });
  // 弹窗渲染完再聚焦，手机上也不会被键盘顶走
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => input.focus());
}
