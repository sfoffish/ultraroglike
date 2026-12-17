// CHESTER-Q1 · 图鉴锁定展示 / T4 两套 loadout / 选人不可用的独立浏览器检查。
// 运行前需本地服务器：python serve.py 17321；运行：node tests/chester-smoke.mjs
// 自带 headless Chrome（远程调试端口 9340，独立 profile），不依赖 browser-smoke.mjs。
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9340;
const PAGE_URL = 'http://127.0.0.1:17321/?still=1';
const OUT = path.join(root, 'shots', 'chester');
const PROFILE = path.join(root, '.chrome-chester-smoke');
fs.mkdirSync(OUT, { recursive: true });

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--window-size=1600,1000', PAGE_URL,
], { stdio: 'ignore' });

let ws;
let msgId = 0;
const pending = new Map();
const errors = [];
const consoleErrors = [];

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
    const d = res.exceptionDetails;
    throw new Error(`页面异常: ${d.text}\n${d.exception?.description || ''}`);
  }
  return res.result.value;
}
async function shot(name) {
  await evaluate(`(() => {
    document.querySelectorAll('.toast-wrap, .banner').forEach((n) => n.remove());
    const fx = document.getElementById('fx-layer');
    if (fx) fx.innerHTML = '';
    return true;
  })()`);
  await wait(160);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
  console.log('shot', name);
}

let failed = 0;
function fail(message, detail = '') {
  failed++;
  console.error(`FAIL  ${message}${detail ? ` :: ${detail}` : ''}`);
}
function pass(message) {
  console.log(`PASS  ${message}`);
}

async function findTarget() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page' && t.url.includes('127.0.0.1:17321'));
      if (page?.webSocketDebuggerUrl) return page;
    } catch {
      // 等待 Chrome 启动
    }
    await wait(250);
  }
  throw new Error('找不到 Chrome 调试目标');
}

async function hostState(id, charName) {
  const info = await evaluate(`(() => {
    const a = window.__app;
    const detail = document.querySelector('.codex-detail-inner');
    const text = detail?.textContent || '';
    const route = detail?.querySelector('.codex-route')?.textContent || '';
    return {
      screen: a.screen,
      badge: detail?.querySelector('.codex-badge.locked')?.textContent || '',
      text,
      ownedRoute: detail?.querySelectorAll('.codex-route-item.owned').length ?? -1,
      bondCount: detail?.querySelectorAll('.codex-bond').length ?? -1,
      bondNames: [...(detail?.querySelectorAll('.codex-bond-name') || [])].map((n) => n.textContent),
      progressLike: /\\d+\\s*\\/\\s*\\d+\\s*台/.test(text),
    };
  })()`);
  pass(`${charName} 图鉴宿主详情可打开/渲染`);
  if (info.badge !== '内容制作中') fail(`${charName} 图鉴锁定徽章`, info.badge);
  else pass(`${charName} 图鉴显示锁定徽章「内容制作中」`);
  if (info.progressLike) fail(`${charName} 图鉴不应显示 "n / 4 台" 拥有进度`, info.text.slice(0, 200));
  else pass(`${charName} 图鉴不误显 "n / 4 台" 拥有进度`);
  if (!info.text.includes('4 台 · 未开放')) fail(`${charName} 图鉴可用机体文案应为「4 台 · 未开放」`);
  else pass(`${charName} 图鉴可用机体显示「4 台 · 未开放」`);
  if (info.ownedRoute !== 0) fail(`${charName} 锁定角色不应有已拥有机体高亮`, String(info.ownedRoute));
  else pass(`${charName} 锁定角色机体路线无已拥有高亮`);
  if (info.bondCount !== 6) fail(`${charName} 羁绊数量应为 6`, String(info.bondCount));
  else pass(`${charName} 图鉴显示 6 条专属羁绊`);
  return info;
}

async function cycleToHost(name) {
  for (let i = 0; i < 60; i++) {
    const current = await evaluate(`document.querySelector('.protagonist-name')?.textContent || ''`);
    if (current.includes(name)) return true;
    await evaluate(`window.__app.cycleHost(1)`);
    await wait(25);
  }
  return false;
}

async function checkLockedSelection(name, id) {
  const ok = await cycleToHost(name);
  if (!ok) {
    fail(`选人页面找不到 ${name}`);
    return;
  }
  const state = await evaluate(`(() => {
    const a = window.__app;
    const btn = document.querySelector('.host-actions .btn.primary');
    return {
      name: document.querySelector('.protagonist-name')?.textContent || '',
      disabled: !!btn?.disabled,
      label: btn?.textContent || '',
      cardLocked: !!document.querySelector('.host-card.locked'),
      hostLock: document.querySelector('.host-lock')?.textContent || '',
    };
  })()`);
  if (!state.disabled || state.label !== '内容制作中') fail(`${name} 选人页主按钮应为禁用「内容制作中」`, JSON.stringify(state));
  else pass(`${name} 选人页主按钮禁用且文案为「内容制作中」`);
  if (!state.cardLocked) fail(`${name} 选人卡片应有 locked 样式`);
  else pass(`${name} 选人卡片带 locked 状态`);
  await shot(`Q1-selection-${id}-locked`);
  const attempt = await evaluate(`(() => {
    const a = window.__app;
    const before = a.pendingProtagonist;
    a.chooseProtagonist('${id}', false);
    const normal = a.pendingProtagonist;
    a.chooseProtagonist('${id}', true);
    const trial = a.pendingProtagonist;
    return { before, normal, trial, screen: a.screen, run: !!a.run };
  })()`);
  if (attempt.normal !== attempt.before || attempt.trial !== attempt.before || attempt.screen !== 'protagonist' || attempt.run) {
    fail(`${name} 直接调用 chooseProtagonist 应被拒绝且不开始本局`, JSON.stringify(attempt));
  } else {
    pass(`${name} 直接调用 chooseProtagonist（普通/试用）均被拒绝，未开始本局`);
  }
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
      errors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || '未知异常');
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value || a.description || '').join(' '));
    }
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      errors.push(`${msg.params.entry.text} ${msg.params.entry.url || ''}`);
    }
  };
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');

  let booted = false;
  for (let i = 0; i < 60; i++) {
    booted = await evaluate('!!(window.__booted && window.__app && window.__app.db)');
    if (booted) break;
    await wait(200);
  }
  if (!booted) throw new Error('游戏未能启动');

  // 1) 宿主图鉴：锁定徽章、4 台未开放、6 条羁绊
  await evaluate(`(() => {
    const a = window.__app;
    a.meta = { v: 1, light: 0, protagonists: {}, cleared: {}, ultraLight: null };
    a.openCodex();
    a.codexTab = 'host';
    a.codexSel = 'himeya_jun';
    a.render();
  })()`);
  await wait(150);
  const himeya = await hostState('himeya_jun', '姬矢准');
  if (!himeya.bondNames.some((n) => n.includes('塞拉')) || !himeya.bondNames.some((n) => n.includes('根来甚藏'))) {
    fail('姬矢准 图鉴羁绊名单不符', JSON.stringify(himeya.bondNames));
  } else pass('姬矢准 图鉴羁绊含塞拉/根来甚藏等 6 条');
  await shot('Q1-codex-host-himeya-locked');
  await evaluate(`(() => { const a = window.__app; a.codexSel = 'chigusa_ren'; a.render(); })()`);
  await wait(150);
  const chigusa = await hostState('chigusa_ren', '千树怜');
  if (!chigusa.bondNames.some((n) => n.includes('野野宫瑞生')) || !chigusa.bondNames.some((n) => n.includes('水原沙罗'))) {
    fail('千树怜 图鉴羁绊名单不符', JSON.stringify(chigusa.bondNames));
  } else pass('千树怜 图鉴羁绊含野野宫瑞生/水原沙罗等 6 条');
  await shot('Q1-codex-host-chigusa-locked');

  // 2) 四台切斯特机体图鉴：glyph 占位、T4 两套 loadout 与六张专属卡卡图真实加载
  const mechExpected = {
    chester_assault: ['abylock_missile'],
    chester_combine: ['strike_vanisher'],
    chester_mega_cannon: ['mega_cannon_vanisher'],
    chester_hyper_strike: ['ultimate_vanisher_charge', 'ultimate_vanisher_shot', 'hyper_strike_vanisher'],
  };
  for (const [mechId, expectedCards] of Object.entries(mechExpected)) {
    await evaluate(`(() => { const a = window.__app; a.codexTab = 'mech'; a.codexSel = '${mechId}'; a.render(); })()`);
    await wait(250);
    const info = await evaluate(`(() => {
      const detail = document.querySelector('.codex-detail-inner');
      const text = detail?.textContent || '';
      const imgs = [...(detail?.querySelectorAll('img.cart-art') || [])];
      return {
        screen: window.__app.screen,
        glyph: detail?.querySelector('.codex-hero-glyph')?.textContent || '',
        text,
        imgs: imgs.map((i) => ({ src: i.getAttribute('src') || '', ok: i.complete && i.naturalWidth > 0 })),
      };
    })()`);
    if (info.screen !== 'codex' || !info.text.includes('切斯特')) fail(`机体图鉴 ${mechId} 未正确渲染`, info.text.slice(0, 120));
    else pass(`机体图鉴 ${mechId} 可打开/渲染`);
    if (!info.glyph) fail(`机体图鉴 ${mechId} 缺 glyph 占位`, info.glyph);
    else pass(`机体图鉴 ${mechId} 使用 glyph 占位「${info.glyph}」`);
    const badImgs = info.imgs.filter((i) => !i.ok);
    if (badImgs.length) fail(`机体图鉴 ${mechId} 有卡图未加载`, JSON.stringify(badImgs));
    for (const cardId of expectedCards) {
      const item = info.imgs.find((i) => i.src.includes(`assets/art/cards/${cardId}.png`));
      if (!item || !item.ok) fail(`机体图鉴 ${mechId} 未加载专属卡图 ${cardId}`, JSON.stringify(info.imgs));
      else pass(`机体图鉴 ${mechId} 加载专属卡图 ${cardId}`);
    }
    if (mechId === 'chester_hyper_strike') {
      if (!info.text.includes('姬矢准版') || !info.text.includes('千树怜版')) fail('T4 图鉴应同时展示姬矢准版/千树怜版', info.text.slice(0, 300));
      else pass('T4 图鉴同时展示姬矢准版与千树怜版');
      if (!info.text.includes('专属卡：终极射线充能 / 终极射线射击') || !info.text.includes('专属卡：超级突入射击')) {
        fail('T4 图鉴两套专属卡清单不符', info.text.slice(0, 400));
      } else pass('T4 图鉴两套专属卡清单正确（姬矢准版充能+射击；千树怜版超级突入射击）');
      await shot('Q1-codex-mech-t4-both-loadouts');
    }
  }
  await evaluate(`(() => { const a = window.__app; a.codexTab = 'mech'; a.codexSel = 'chester_assault'; a.render(); })()`);
  await wait(100);
  await shot('Q1-codex-mech-t1-glyph');

  // 3) 选人界：两位锁定角色不可选、不能进入本局
  await evaluate(`(() => {
    const a = window.__app;
    a.meta = { v: 1, light: 0, protagonists: {}, cleared: {}, ultraLight: null };
    a.hostIndex = null;
    a.pendingScenario = 'glory';
    a.pendingDifficulty = 'normal';
    a.screen = 'protagonist';
    a.render();
  })()`);
  await wait(150);
  await checkLockedSelection('姬矢准', 'himeya_jun');
  await checkLockedSelection('千树怜', 'chigusa_ren');

  // 4) 正式数据未因页面检查而改变
  const formal = await evaluate(`(() => {
    const c = window.__app.db.config;
    const p1 = c.protagonists.find((p) => p.id === 'himeya_jun');
    const p2 = c.protagonists.find((p) => p.id === 'chigusa_ren');
    return {
      nexusKeys: Object.keys(c).filter((k) => /nexus/i.test(k)).length,
      p1: { locked: p1.locked, enabled: p1.enabled, ultra: p1.ultra, mechs: p1.mechs },
      p2: { locked: p2.locked, enabled: p2.enabled, ultra: p2.ultra, mechs: p2.mechs },
      events: window.__app.db.eventList.filter((e) => String(e.bond || '').match(/^(chigusa_|himeya_)/)).length,
    };
  })()`);
  if (formal.nexusKeys !== 0 || !formal.p1.locked || !formal.p2.locked || formal.p1.ultra !== undefined || formal.p2.ultra !== undefined) {
    fail('页面运行后正式配置范围被改变', JSON.stringify(formal));
  } else pass('页面运行后正式配置仍无 nexus / 两位仍 locked 且无 ultra');
  if (formal.events !== 0) fail('正式配置不应有切斯特招募事件', String(formal.events));
  else pass('正式配置无切斯特招募事件');

  if (errors.length || consoleErrors.length) {
    fail('页面运行时错误', [...errors, ...consoleErrors].join('\n'));
  } else pass('全程无页面异常 / console error');
}

main()
  .catch((err) => {
    console.error('独立浏览器检查异常:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    try { await send('Browser.close'); } catch {}
    try { chrome.kill(); } catch {}
    await wait(400);
    try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch {}
    if (failed) {
      process.exitCode = 1;
      console.error(`✖ 独立图鉴/锁定检查失败 ${failed} 项`);
    } else {
      console.log('✔ 独立图鉴/锁定检查通过');
    }
  });
