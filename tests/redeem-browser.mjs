// 兑换码浏览器验收：真实 Chrome 打开主菜单 → 弹窗 → 兑换 → 刷新 → 重复兑换。
// 用法：先启动本地服务器（node serve-node.mjs 17321 或 python -m http.server 17321），再 `node tests/redeem-browser.mjs`。
// 可用 CHROME_PATH / REDEEM_URL / REDEEM_CDP_PORT 覆盖默认值。使用独立 profile，不动 .chrome-smoke。
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PAGE_URL = process.env.REDEEM_URL || 'http://127.0.0.1:17321/?still=1&noupdate=1';
const CDP_PORT = Number(process.env.REDEEM_CDP_PORT || 9400 + Math.floor(Math.random() * 200));
const PROFILE = path.join(root, '.tmp', 'chrome-redeem');
const META_KEY = 'ultraman_tiga.meta.v1';
const CODE = 'fategrandorder';
const REWARD = 1000000;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

if (!fs.existsSync(CHROME)) {
  console.error(`✖ 未找到 Chrome：${CHROME}（可用 CHROME_PATH 指定）`);
  process.exit(2);
}
fs.mkdirSync(PROFILE, { recursive: true });

const chrome = spawn(
  CHROME,
  [
    // 本机无头验收环境需要关闭 Chrome 沙箱才能打开远程调试端口（放开权限的 PowerShell 已探测确认）。
    '--no-sandbox',
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${PROFILE}`,
    '--window-size=1600,1000',
    PAGE_URL,
  ],
  { stdio: 'ignore' }
);

let ws = null;
let msgId = 0;
const pending = new Map();
const pageErrors = [];
let spawnError = null;
chrome.on('error', (err) => {
  spawnError = err;
});

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, (msg) => (msg.error ? reject(new Error(`${method}: ${JSON.stringify(msg.error)}`)) : resolve(msg.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
  if (res.exceptionDetails) {
    throw new Error(`页面异常: ${res.exceptionDetails.text}\n${res.exceptionDetails.exception?.description || ''}`);
  }
  return res.result.value;
}

async function findTarget() {
  for (let i = 0; i < 80; i++) {
    if (spawnError) throw new Error(`Chrome 启动失败（沙箱可能禁止 spawn 子进程）：${spawnError.message}`);
    try {
      const list = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page' && t.url.includes(new URL(PAGE_URL).host));
      if (page?.webSocketDebuggerUrl) return page;
    } catch (e) {
      /* Chrome 还没就绪 */
    }
    await wait(200);
  }
  throw new Error('找不到 Chrome 调试目标');
}

async function waitBoot() {
  for (let i = 0; i < 100; i++) {
    try {
      if (await evaluate("!!(window.__booted && window.__app && window.__app.db && window.__app.meta && document.querySelector('.menu-redeem'))")) return;
    } catch (e) {
      /* 刷新时执行上下文会被替换 */
    }
    await wait(150);
  }
  throw new Error('游戏未能启动');
}

// 触发刷新并等到新页面（旧上下文里设的标记消失）真正启动完成。
async function reloadAndWait() {
  await evaluate("window.__redeemReloadMark = true; setTimeout(() => location.reload(), 0); true");
  for (let i = 0; i < 120; i++) {
    try {
      if (await evaluate("typeof window.__redeemReloadMark === 'undefined' && !!window.__booted && !!window.__app && !!window.__app.db && !!window.__app.meta && !!document.querySelector('.menu-redeem')")) return;
    } catch (e) {
      /* 刷新时执行上下文会被替换 */
    }
    await wait(150);
  }
  throw new Error('刷新后页面没有重新启动');
}

const steps = [];
function pass(name) {
  steps.push(name);
  console.log(`ok - ${name}`);
}

async function main() {
  const target = await findTarget();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      pageErrors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || '未知异常');
    }
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await waitBoot();

  // 干净存档 + 重新载入（新档首次登录会按既有逻辑发第 1 天登录奖励，所以以刷新后的余额为基准）
  await evaluate(`(() => { localStorage.removeItem(${JSON.stringify(META_KEY)}); localStorage.removeItem('ultraman_tiga.run.v2'); return true; })()`);
  await reloadAndWait();
  const before = await evaluate('window.__app.meta.light');
  assert.equal(await evaluate('window.__app.screen'), 'menu');
  pass('主菜单已加载（基准光粒子 ' + before + '）');

  // 1) 主页按钮：可见、在第一行、文字为「兑换码」
  const home = await evaluate(`(() => {
    const btn = document.querySelector('.menu-redeem');
    if (!btn) return { ok: false };
    const r = btn.getBoundingClientRect();
    const cs = getComputedStyle(btn);
    return { ok: true, text: btn.textContent.trim(), visible: r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden', width: Math.round(r.width), x: Math.round(r.left), y: Math.round(r.top) };
  })()`);
  assert.equal(home.ok, true, '主页应有 .menu-redeem 按钮');
  assert.equal(home.text, '兑换码');
  assert.equal(home.visible, true, '兑换码按钮应可见');
  pass(`主页「兑换码」按钮可见（${home.width}px 宽 @ ${home.x},${home.y}）`);

  // 2) 点击按钮打开输入弹窗
  await evaluate("document.querySelector('.menu-redeem').click(); true");
  const opened = await evaluate(`(() => ({
    title: document.querySelector('.modal-head h3')?.textContent || '',
    hasInput: !!document.querySelector('.modal .redeem-input'),
    submit: document.querySelector('.modal .redeem-submit')?.textContent || '',
    cancel: document.querySelector('.modal .redeem-cancel')?.textContent || '',
  }))()`);
  assert.equal(opened.title, '兑换码');
  assert.equal(opened.hasInput, true);
  assert.equal(opened.submit, '确认兑换');
  assert.equal(opened.cancel, '取消');
  pass('点击后打开兑换码弹窗（输入框 / 确认兑换 / 取消 齐全）');

  const submit = async (value, selector = '.modal .redeem-submit') => {
    await evaluate(`(() => { document.querySelector('.modal .redeem-input').value = ${JSON.stringify(value)}; document.querySelector(${JSON.stringify(selector)}).click(); return true; })()`);
    await wait(60);
  };

  // 3) 空码 / 错误码不加款
  await submit('');
  assert.equal(await evaluate("document.querySelector('.modal .redeem-error')?.textContent || ''"), '请输入兑换码');
  await submit('wrong-code');
  assert.equal(await evaluate("document.querySelector('.modal .redeem-error')?.textContent || ''"), '无效的兑换码');
  assert.equal(await evaluate('window.__app.meta.light'), before, '错误码不应加款');
  pass('空码 / 无效码提示清楚，余额不变');

  // 4) 正确码（大小写 + 首尾空格）→ 恰好 +1000000
  await submit('  FateGrandOrder  ');
  const success = await evaluate(`(() => ({
    text: document.querySelector('.modal .redeem-result')?.textContent || '',
    light: window.__app.meta.light,
    stored: JSON.parse(localStorage.getItem(${JSON.stringify(META_KEY)})),
  }))()`);
  assert.equal(success.light, before + REWARD, '应恰好增加 1000000 光粒子');
  assert.ok(success.text.includes('+1000000 光粒子'), '成功弹窗应显示 +1000000 光粒子');
  assert.ok(success.text.includes('当前余额 ' + (before + REWARD)), '成功弹窗应显示最新余额');
  assert.equal(success.stored.light, before + REWARD, '光粒子应已写入 localStorage');
  assert.deepEqual(success.stored.redeemedCodes, [CODE], '已兑换码应已写入 localStorage');
  pass('正确码（大小写/空格差异）成功，恰好 +1000000，界面与 localStorage 同步');

  await evaluate("document.querySelector('.modal .redeem-done').click(); true");
  assert.equal(await evaluate("document.querySelector('.menu-meta-light b')?.textContent || ''"), String(before + REWARD), '主菜单余额应立刻更新');
  assert.equal(await evaluate("!!document.querySelector('.modal')"), false, '收下了应关闭弹窗');
  pass('关闭成功弹窗后主菜单余额已刷新');

  // 5) 同一存档再次输入同一个码 → 重复提示，不再加款
  await evaluate("document.querySelector('.menu-redeem').click(); true");
  await submit(' FATEGRANDORDER ');
  const dup = await evaluate(`(() => ({ error: document.querySelector('.modal .redeem-error')?.textContent || '', light: window.__app.meta.light }))()`);
  assert.match(dup.error, /已经兑换过/);
  assert.equal(dup.light, before + REWARD, '重复兑换不应加款');
  pass('重复兑换提示明确，余额不再增加');

  // 6) 取消关闭
  await evaluate("document.querySelector('.modal .redeem-cancel').click(); true");
  assert.equal(await evaluate("!!document.querySelector('.modal')"), false, '取消应关闭弹窗');
  pass('「取消」可关闭弹窗');

  // 7) 刷新页面后仍记得已兑换
  await reloadAndWait();
  const afterReload = await evaluate(`(() => ({ light: window.__app.meta.light, codes: window.__app.meta.redeemedCodes, screen: window.__app.screen, menuLight: document.querySelector('.menu-meta-light b')?.textContent || '' }))()`);
  assert.equal(afterReload.light, before + REWARD, '刷新后余额仍为加款后的值');
  assert.deepEqual(afterReload.codes, [CODE], '刷新后仍记得已兑换');
  assert.equal(afterReload.menuLight, String(before + REWARD));
  await evaluate("document.querySelector('.menu-redeem').click(); true");
  await submit('fategrandorder');
  const dupAfterReload = await evaluate(`(() => ({ error: document.querySelector('.modal .redeem-error')?.textContent || '', light: window.__app.meta.light }))()`);
  assert.match(dupAfterReload.error, /已经兑换过/);
  assert.equal(dupAfterReload.light, before + REWARD, '刷新后重复兑换仍不加款');
  pass('刷新页面后兑换记录仍在，刷新后重复兑换仍被拦截');

  assert.deepEqual(pageErrors, [], '页面不应有运行时异常');
  console.log(`\nPASS ${steps.length}/${steps.length} — 兑换码浏览器验收通过`);
}

let code = 0;
try {
  await main();
} catch (err) {
  code = 1;
  console.error('✖ 兑换码浏览器验收失败：', err?.message || err);
  if (pageErrors.length) console.error('页面异常：', pageErrors);
} finally {
  try {
    if (ws && ws.readyState === 1) ws.close();
  } catch (e) {
    /* ignore */
  }
  try {
    chrome.kill();
  } catch (e) {
    /* ignore */
  }
  await wait(300);
  process.exit(code);
}
