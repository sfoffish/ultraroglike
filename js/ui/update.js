// 版本检测的界面层：主菜单徽标 + 更新弹窗 + 手动检查。
// 判定逻辑全在 js/core/update.js，这里只管长什么样、点了去哪。
import { h } from './dom.js';
import { setModal, toast } from './components.js';
import { checkForUpdate } from '../core/update.js';

const isAndroid = () => /Android/i.test((globalThis.navigator && navigator.userAgent) || '');

// 站内链接一律交给系统浏览器：APK 下载、Release 页面在 WebView 里打开会把游戏顶掉。
export function openExternal(url) {
  if (!url) return;
  const bridge = globalThis.AndroidBridge;
  if (bridge && typeof bridge.openExternal === 'function') {
    try {
      bridge.openExternal(url);
      return;
    } catch (e) {
      // 落到下面的通用分支
    }
  }
  window.open(url, '_blank', 'noopener');
}

// 安卓装 APK，其余平台去 Release 取网页包。
function pickTarget(latest) {
  if (isAndroid() && latest.apk) return latest.apk;
  return latest.web || latest.apk || '';
}

export function updateBadge(app) {
  const upd = app && app.update;
  if (!upd || upd.status !== 'update' || !upd.latest) return null;
  const text = upd.force ? `必须更新 · v${upd.latest.version}` : `新版本 v${upd.latest.version}`;
  return h(
    'button',
    { class: `update-badge${upd.force ? ' force' : ''}`, onclick: () => openUpdateModal(app) },
    h('span', { class: 'update-dot' }),
    text
  );
}

export function openUpdateModal(app) {
  const upd = app && app.update;
  if (!upd || !upd.latest) {
    toast('还没取到版本信息，稍后再试');
    return;
  }
  const latest = upd.latest;
  const cur = (upd.current && upd.current.version) || '未知';
  const target = pickTarget(latest);
  const notes = latest.notes || [];

  setModal(app, {
    title: upd.force ? `需要更新到 v${latest.version}` : `发现新版本 v${latest.version}`,
    build: () =>
      h(
        'div',
        { class: 'update-panel' },
        h(
          'div',
          { class: 'update-ver' },
          h('span', {}, `当前 v${cur}`),
          h('i', {}, '→'),
          h('span', { class: 'new' }, `v${latest.version}`)
        ),
        latest.date ? h('div', { class: 'update-hint' }, `发布于 ${latest.date}`) : null,
        notes.length
          ? h('ul', { class: 'update-notes' }, ...notes.map((n) => h('li', {}, n)))
          : h('p', { class: 'update-hint' }, '这一版主要是细节修复。'),
        h(
          'div',
          { class: 'update-hint' },
          isAndroid() ? '安卓需要下载新的 APK 覆盖安装，存档会保留。' : '下载新的网页包解压覆盖，存档会保留。'
        ),
        h(
          'div',
          { class: 'update-actions' },
          upd.force
            ? null
            : h(
                'button',
                {
                  class: 'btn ghost',
                  onclick: () => {
                    app.modal = null;
                    app.render();
                  },
                },
                '稍后再说'
              ),
          target
            ? h('button', { class: 'btn primary', onclick: () => openExternal(target) }, '前往下载')
            : h('span', { class: 'update-hint' }, '暂无下载地址')
        )
      ),
  });
}

// 手动检查（点主菜单底部的版本号）：跳缓存，直接问远端。
export async function manualCheck(app) {
  toast('正在检查更新…');
  let res;
  try {
    res = await checkForUpdate(app.version, { force: true });
  } catch (e) {
    res = { status: 'unknown' };
  }
  if (res.status === 'unknown') {
    toast('检查失败，可能没有网络');
    return;
  }
  app.update = res;
  if (res.status === 'update') {
    openUpdateModal(app);
    return;
  }
  if (res.status === 'ahead') {
    toast(`当前 v${res.current.version} 比线上还新`);
  } else {
    toast(`已是最新版本 v${res.current.version}`);
  }
  if (app.screen === 'menu') app.render();
}
