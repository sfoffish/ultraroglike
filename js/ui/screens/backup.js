// 存档备份界面：导出 JSON 文件 / 复制文本，粘贴或选文件导入；覆盖前先展示双方摘要。
import { h } from '../dom.js';
import { setModal, toast } from '../components.js';
import { loadMeta, normalizeMeta, protagonistUnlocked } from '../../core/meta.js';
import {
  MAX_BACKUP_TEXT,
  applyBackup,
  parseBackup,
  readStoredState,
  serializeBackup,
  summarizeState,
} from '../../core/backup.js';

const MAX_FILE_BYTES = MAX_BACKUP_TEXT * 3;
const TEXTAREA_STYLE = {
  width: '100%',
  minHeight: '7em',
  resize: 'vertical',
  marginTop: '0.5em',
  padding: '0.45em 0.65em',
  boxSizing: 'border-box',
  border: '1px solid var(--line-2)',
  borderRadius: '0.4em',
  background: 'rgba(6, 8, 14, 0.82)',
  color: 'var(--ink-2)',
  fontFamily: 'Consolas, "Cascadia Code", monospace',
  fontSize: '0.82em',
  lineHeight: 1.5,
};
const ROW_STYLE = { display: 'flex', flexWrap: 'wrap', gap: '0.6em', alignItems: 'center' };
const BOX_STYLE = {
  marginBottom: 0,
  padding: '0.8em 1em',
  border: '1px solid var(--line)',
  borderRadius: '0.5em',
  background: 'rgba(232, 224, 207, 0.025)',
  minWidth: 0,
};

function linesUnder(title, lines, extra = []) {
  return [
    h('h4', {}, title),
    ...(lines || []).map((line) => h('p', {}, line)),
    ...extra.filter(Boolean).map((line) => h('p', { style: { color: 'var(--gold-soft)' } }, line)),
  ];
}

function summaryBox(attr, title, lines, notes = []) {
  const box = h(
    'div',
    { class: 'help-section', 'data-backup': attr, style: BOX_STYLE },
    ...linesUnder(title, lines, notes)
  );
  return box;
}

function fileNameFor(app, iso) {
  const d = iso ? new Date(iso) : new Date();
  const date = Number.isFinite(d.getTime()) ? d : new Date();
  const p = (n) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}`;
  const version = app.version?.version || 'save';
  return `ultraroglike-backup-${version}-${stamp}.json`;
}

function legacyCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.left = '-9999px';
  area.style.top = '0';
  document.body.appendChild(area);
  let ok = false;
  try {
    area.focus();
    area.select();
    area.setSelectionRange(0, text.length);
    ok = document.execCommand('copy');
  } catch (e) {
    ok = false;
  }
  area.remove();
  return ok;
}

function copyBackupText(text) {
  if (!text) {
    toast('没有可复制的备份内容');
    return;
  }
  const fallback = () => {
    const ok = legacyCopy(text);
    toast(ok ? '已复制备份文本' : '复制失败，请长按文本框全选后复制');
  };
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(() => toast('已复制备份文本'), fallback);
      return;
    }
  } catch (e) {}
  fallback();
}

function downloadBackup(app, state) {
  if (!state.exportText) return;
  try {
    const blob = new Blob([state.exportText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = state.exportFileName || fileNameFor(app);
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('已生成 JSON 文件');
  } catch (e) {
    toast('文件下载失败，请改用「复制文本」');
  }
}

function readFileText(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('没有选择文件'));
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      reject(new Error('文件过大'));
      return;
    }
    if (typeof file.text === 'function') {
      file.text().then(resolve, reject);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('读取失败'));
    reader.readAsText(file);
  });
}

function attemptPreview(app, state, text) {
  state.importText = text;
  const parsed = parseBackup(text, { db: app.db });
  if (!parsed.ok) {
    state.importError = parsed.error;
    state.parsed = null;
    state.step = 'home';
    app.render();
    return false;
  }
  state.importError = '';
  state.parsed = parsed;
  state.step = 'confirm';
  app.render();
  return true;
}

function pasteBackupText(app, state, area) {
  const manual = () => toast('无法读取剪贴板，请长按输入框手动粘贴');
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
      navigator.clipboard.readText().then((text) => {
        if (!text || !String(text).trim()) {
          toast('剪贴板是空的');
          return;
        }
        if (area) area.value = String(text);
        attemptPreview(app, state, String(text));
      }, manual);
      return;
    }
  } catch (e) {}
  manual();
}

function finishImport(app, parsed) {
  let meta = null;
  try {
    meta = loadMeta();
  } catch (e) {
    meta = parsed.meta;
  }
  app.meta = meta;
  // 恢复后别让主菜单停在一位已锁定的人间体上；与 main.js 的 openMeta 一致，优先非 custom 的已解锁人间体
  if (app.metaProtagonist && !protagonistUnlocked(meta, app.db, app.metaProtagonist)) {
    const first = (app.db.config.protagonists || []).find(
      (p) => !p.custom && protagonistUnlocked(meta, app.db, p.id)
    );
    if (first) app.metaProtagonist = first.id;
  }
  // 整套恢复后回到主菜单：让菜单重新读取本局存档，显示「继续作战」
  app.run = null;
  app.battle = null;
  app.payload = null;
  app.selected = -1;
  app.busy = false;
  app.postBattleNode = null;
  app.handScroll = 0;
  app.pendingProtagonist = null;
  app.pendingScenario = null;
  app.pendingDifficulty = null;
  app.pendingTrial = false;
  app.bondDraft = [];
  app.hostIndex = null;
  app.modal = null;
  if (typeof app.toMenu === 'function') app.toMenu();
  else {
    app.screen = 'menu';
    app.render();
  }
  toast(parsed.save ? '存档导入成功，可在主菜单点「继续作战」' : '存档导入成功');
}

function renderExportSection(app, state) {
  const nodes = [
    h('h4', {}, '导出存档'),
    h('p', { class: 'hint' }, '备份格式 v1：局外进度 meta + 当前本局存档（含 pending 待处理状态）。'),
  ];
  if (state.exportSummary) nodes.push(...linesUnder('将导出的内容', state.exportSummary.lines));
  for (const warning of state.exportWarnings || []) {
    nodes.push(h('p', { class: 'hint', style: { marginTop: '0.35em', color: 'var(--gold-soft)' } }, warning));
  }
  if (state.exportError) {
    nodes.push(h('p', { class: 'hint', style: { marginTop: '0.35em', color: '#e08b7f' } }, `无法导出：${state.exportError}`));
  }
  if (state.exportText) {
    nodes.push(
      h(
        'div',
        { style: { ...ROW_STYLE, marginTop: '0.6em' } },
        h('button', { class: 'btn small primary', 'data-backup': 'download', onclick: () => downloadBackup(app, state) }, '下载 JSON 文件'),
        h('button', { class: 'btn small', 'data-backup': 'copy', onclick: () => copyBackupText(state.exportText) }, '复制文本')
      )
    );
    nodes.push(
      h(
        'textarea',
        {
          readonly: true,
          'data-backup': 'export-text',
          'aria-label': '备份 JSON 文本',
          spellcheck: 'false',
          style: TEXTAREA_STYLE,
        },
        state.exportText
      )
    );
    nodes.push(
      h(
        'p',
        { class: 'hint', style: { marginTop: '0.35em' } },
        '浏览器里可下载 JSON；安卓 WebView 若不能保存文件，请用「复制文本」把整段内容存到别处。'
      )
    );
  }
  return h('div', { class: 'help-section', 'data-backup': 'export', style: BOX_STYLE }, ...nodes);
}

function renderImportSection(app, state) {
  const fileInput = h('input', {
    type: 'file',
    accept: '.json,application/json',
    'data-backup': 'file',
    style: { maxWidth: '100%', fontSize: '0.9em' },
    onchange: (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      readFileText(file).then(
        (text) => {
          state.importText = String(text || '');
          state.importError = '';
          attemptPreview(app, state, String(text || ''));
        },
        (err) => {
          state.importError = `读取文件失败：${err?.message || err}`;
          app.render();
        }
      );
    },
  });

  const area = h(
    'textarea',
    {
      'data-backup': 'import-text',
      placeholder: '在这里粘贴备份 JSON 文本……',
      'aria-label': '粘贴备份 JSON 文本',
      spellcheck: 'false',
      autocapitalize: 'off',
      autocomplete: 'off',
      style: TEXTAREA_STYLE,
      oninput: (e) => {
        state.importText = e.target.value;
      },
    },
    state.importText || ''
  );
  const nodes = [
    h('h4', {}, '导入存档'),
    h('p', { class: 'hint' }, '选择 JSON 文件，或把备份文本粘贴到下面。导入会整体覆盖当前进度，覆盖前会再确认一次。'),
    h('div', { style: { ...ROW_STYLE, marginTop: '0.45em' } }, fileInput),
    area,
  ];
  if (state.importError) {
    nodes.push(h('p', { class: 'hint', 'data-backup': 'error', style: { marginTop: '0.35em', color: '#e08b7f' } }, state.importError));
  }
  nodes.push(
    h(
      'div',
      { style: { ...ROW_STYLE, marginTop: '0.55em' } },
      h('button', { class: 'btn gold small', 'data-backup': 'preview', onclick: () => attemptPreview(app, state, area.value) }, '校验并预览'),
      h('button', { class: 'btn ghost small', 'data-backup': 'paste', onclick: () => pasteBackupText(app, state, area) }, '从剪贴板粘贴')
    )
  );
  nodes.push(
    h(
      'p',
      { class: 'hint', style: { marginTop: '0.35em' } },
      '安卓 WebView 可能无法打开文件选择器：长按输入框粘贴文本即可。粘贴和校验都不会改动当前存档。'
    )
  );
  return h('div', { class: 'help-section', 'data-backup': 'import', style: BOX_STYLE }, ...nodes);
}

function renderHome(app, state) {
  return h(
    'div',
    {
      'data-backup': 'root',
      style: {
        maxWidth: '60em',
        margin: '0 auto',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(20em, 1fr))',
        gap: '1em',
        alignItems: 'start',
      },
    },
    renderExportSection(app, state),
    renderImportSection(app, state),
    h(
      'div',
      { style: { gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' } },
      h(
        'button',
        {
          class: 'btn ghost small',
          'data-backup': 'close',
          onclick: () => {
            app.modal = null;
            app.render();
          },
        },
        '关闭'
      )
    )
  );
}

function renderConfirm(app, state) {
  const parsed = state.parsed;
  const stored = readStoredState();
  const current = summarizeState({ meta: stored.meta, save: stored.save, db: app.db });
  const notes = [];
  if (!stored.hasMeta && !stored.metaError) notes.push('本地还没有 meta 进度。');
  if (stored.metaError) notes.push(stored.metaError);
  if (stored.hasSave && stored.saveError) notes.push(stored.saveError);

  const overrideWarn = parsed.save
    ? '导入后，当前本地的 meta 与本局存档都会被替换。'
    : '这份备份不含本局存档：导入后会清除当前进行中的作战。';

  return h(
    'div',
    { 'data-backup': 'root', style: { maxWidth: '60em', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '0.9em' } },
    h('div', { class: 'help-section', style: { marginBottom: 0 } },
      h('h4', {}, '确认覆盖并导入'),
      h(
        'p',
        {},
        `备份导出时间：${parsed.backup.exportedAt}${parsed.backup.gameVersion ? ` · 游戏版本 ${parsed.backup.gameVersion}` : ''}。` +
          '请核对下面的当前存档与即将导入的内容：'
      )
    ),
    h(
      'div',
      { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(14em, 1fr))', gap: '0.8em' } },
      summaryBox('current-summary', '当前本地存档（将被覆盖）', [...current.metaLines, ...current.saveLines], notes),
      summaryBox('incoming-summary', '即将导入的存档', parsed.summary.lines)
    ),
    h(
      'p',
      { class: 'hint', 'data-backup': 'warn', style: { color: 'var(--gold-soft)' } },
      `${overrideWarn} 写入失败会自动回滚，不会留下半套数据。`
    ),
    state.importError
      ? h('p', { class: 'hint', 'data-backup': 'error', style: { color: '#e08b7f' } }, state.importError)
      : null,
    h(
      'div',
      { style: { ...ROW_STYLE, justifyContent: 'flex-end', marginTop: '0.3em' } },
      h(
        'button',
        {
          class: 'btn ghost small',
          'data-backup': 'back',
          onclick: () => {
            state.step = 'home';
            state.parsed = null;
            state.importError = '';
            app.render();
          },
        },
        '返回修改'
      ),
      h(
        'button',
        {
          class: 'btn primary small',
          'data-backup': 'confirm',
          onclick: () => {
            const result = applyBackup(state.parsed);
            if (!result.ok) {
              state.importError = result.error;
              app.render();
              return;
            }
            finishImport(app, state.parsed);
          },
        },
        '确认覆盖并导入'
      )
    )
  );
}

function collectExportState(app) {
  const meta = normalizeMeta(app.meta || loadMeta());
  // 当前界面的最新进度先落盘，避免备份拿到旧的 pending（结算中由入口拦截）
  if (app.run && typeof app.save === 'function' && app.screen !== 'menu' && app.screen !== 'end') {
    try {
      app.save();
    } catch (e) {}
  }
  const stored = readStoredState();
  const gameVersion = app.version?.version || '';
  const now = Date.now();
  const warnings = [];
  if (stored.metaError) warnings.push('本地 meta 读取异常，导出使用当前界面里的进度。');
  if (stored.saveError) warnings.push('本地本局存档无法读取，备份将不包含本局。');

  let save = stored.save;
  let text = serializeBackup({ meta, save, gameVersion, now });
  let checked = parseBackup(text, { db: app.db });
  let exportError = '';
  if (!checked.ok) {
    const problem = checked.error;
    const fallbackText = serializeBackup({ meta, save: null, gameVersion, now });
    const fallback = parseBackup(fallbackText, { db: app.db });
    if (fallback.ok) {
      text = fallbackText;
      checked = fallback;
      save = null;
      warnings.push(`本局存档无法恢复（${problem}），备份将只包含 meta 进度。`);
    } else {
      exportError = fallback.error || problem;
      text = '';
      checked = null;
    }
  }

  return {
    exportText: text,
    exportError,
    exportWarnings: warnings,
    exportSummary: checked ? checked.summary : null,
    exportFileName: fileNameFor(app, checked?.backup?.exportedAt),
    importText: '',
    importError: '',
    parsed: null,
  };
}

export function openBackup(app) {
  if (!app || !app.db) {
    toast('游戏数据尚未载入');
    return null;
  }
  if (app.busy) {
    toast('战斗结算中，请稍后再备份');
    return null;
  }
  let state;
  try {
    state = { step: 'home', ...collectExportState(app) };
  } catch (e) {
    console.error('打开存档备份失败', e);
    toast('打开存档备份失败');
    return null;
  }
  setModal(app, {
    title: '存档备份与恢复',
    build: () => (state.step === 'confirm' && state.parsed ? renderConfirm(app, state) : renderHome(app, state)),
  });
  return state;
}
