// RESCUE-SCREEN-01-QA · 道中强制变身胜利后的救援屏独立真 Chrome 验收
// 运行：node tests/rescue-screen-acceptance.mjs
// 自启临时源码 server 与自有 Chrome profile；只读产品，不修改 data/js/assets。
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, '.tmp/rescue-qa');
const shotDir = path.join(outDir, 'acceptance');
fs.mkdirSync(shotDir, { recursive: true });
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SAVE_KEY = 'ultraman_tiga.run.v2';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer(); s.once('error', reject);
  s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
});

const port = await freePort(); const debugPort = await freePort();
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['serve-node.mjs', String(port)], { cwd: root, stdio: 'ignore' });
let chrome; let ws; let seq = 0; const pending = new Map(); const runtimeErrors = []; const consoleErrors = [];
let report = { base, checks: 0, passed: 0, failures: [], snapshots: {}, runtimeErrors, consoleErrors };
const dataFile = path.join(outDir, 'acceptance-report.json');
function check(name, cond, detail = '') {
  report.checks += 1;
  if (cond) { report.passed += 1; console.log(`PASS  ${name}${detail ? ' — ' + detail : ''}`); return; }
  console.log(`FAIL  ${name}${detail ? ' — ' + detail : ''}`);
  report.failures.push({ name, detail: String(detail || '') });
}
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq;
  pending.set(id, (m) => m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result));
  ws.send(JSON.stringify({ id, method, params }));
});
async function ev(expression) {
  for (let i = 0; i < 10; i++) {
    try {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    } catch (e) {
      if (i === 9 || !/context|destroyed|not available|Cannot find context/i.test(String(e.message || e))) throw e;
      await wait(100);
    }
  }
}
async function waitUntil(expr, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { try { if (await ev(expr)) return true; } catch {} await wait(100); }
  throw new Error('waitUntil timeout: ' + expr);
}
async function screenshot(name) {
  await wait(1800); // let opening banners / damage popups expire
  await ev("document.querySelectorAll('.toast-wrap, .banner').forEach(n => n.remove()); true");
  await wait(80);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(shotDir, name), Buffer.from(data, 'base64'));
}
async function setViewport(width, height) { await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); }
async function fresh(viewport, label) {
  await setViewport(viewport.width, viewport.height);
  try { await send('Storage.clearDataForOrigin', { origin: base, storageTypes: 'all' }); } catch {}
  await send('Page.navigate', { url: `${base}/?still=1&rescueqa=${label}-${Date.now()}` });
  await waitUntil('!!(window.__booted && window.__app && window.__app.db)');
  await wait(220);
}

async function setupToMap(opts = {}) {
  return ev(`(async () => {
    const opts = ${JSON.stringify(opts)};
    const a = window.__app;
    a.meta = { v: 1, light: 2400, protagonists: { daigo: { unlocked: true, owned: ['falcon1'], passives: ['ancient_gene'] } }, cleared: {}, ultraLight: null };
    a.metaProtagonist = 'daigo'; a.update = null; a.hostIndex = null; a.modal = null; a.busy = false;
    a.seedInput = opts.seed || '424242';
    a.startNewRun();
    const s = (a.db.scenarios || []).find(x => x.enabled !== false);
    a.chooseScenario(s.id);
    const d = (s.difficulties || []).find(x => !x.requires) || s.difficulties[0];
    a.chooseDifficulty(d.id);
    a.chooseProtagonist('daigo');
    a.chooseBond('rena');
    if (opts.exhausted) { a.run.rescueCount = 1; a.run.rescueUsed = true; a.save(); a.render(); }
    if (opts.shine) { a.run.passives.push('shine_shine'); a.save(); a.render(); }
    const n = a.run.availableNodes()[0];
    a.enterNode(n);
    await new Promise(r => setTimeout(r, 350));
    return { screen: a.screen, phase: a.battle?.phase, nodeType: a.run.currentNode?.type, seed: a.run.seed, rescueLimit: a.run.rescueLimit, rescueCount: a.run.rescueCount };
  })()`);
}

async function forceRescue() {
  return ev(`(async () => {
    const a = window.__app;
    const b = a.battle;
    if (!b) return { ok: false, reason: 'no battle', screen: a.screen };
    const before = { screen: a.screen, phase: b.phase, vehicleHp: b.v.hp, vehicleMaxHp: b.v.maxHp, enemy: b.aliveEnemies().map(e => e.name) };
    b.v.hp = 1;
    b.dealDamage(b.v, 999, { attack: true, attacker: b.aliveEnemies()[0] });
    b.takeFx(); b.endTurn(); b.takeFx();
    const crash = { phase: b.phase, forcedTransform: b.forcedTransform, hasTiga: !!b.tiga, tigaForm: b.tiga?.form, vehicleHp: b.v.hp, tigaHp: b.tiga?.hp, turnsLeft: b.tiga?.turnsLeft };
    for (const e of [...b.aliveEnemies()]) b.dealDamage(e, 99999, { attack: true, attacker: b.tiga });
    const won = { phase: b.phase, forcedTransform: b.forcedTransform, aliveEnemies: b.aliveEnemies().length, vehicleHp: b.v.hp };
    a.afterBattle();
    await new Promise(r => setTimeout(r, 120));
    return { ok: true, before, crash, won, screen: a.screen, battleNull: !a.battle, runVehicleHp: a.run.vehicleHp, runVehicleMaxHp: a.run.vehicleMaxHp };
  })()`);
}

async function snapshotDom() {
  return ev(`(() => {
    const q = s => document.querySelector(s);
    const rct = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { x:+r.x.toFixed(1), y:+r.y.toFixed(1), w:+r.width.toFixed(1), h:+r.height.toFixed(1), right:+r.right.toFixed(1), bottom:+r.bottom.toFixed(1) }; };
    const ret = q('.rescue-return'), wd = q('.rescue-withdraw');
    const bodyText = document.body.innerText;
    const screenEl = q('.screen');
    return {
      screen: window.__app.screen,
      screenClass: screenEl ? screenEl.className : null,
      title: q('.rescue-title')?.textContent || null,
      lead: q('.rescue-lead')?.textContent || null,
      options: [...document.querySelectorAll('.rescue-option')].map(el => el.innerText.trim().replace(/\\s+/g,' ').slice(0,260)),
      optionCount: document.querySelectorAll('.rescue-option').length,
      returnDisabled: ret ? ret.disabled : null, withdrawDisabled: wd ? wd.disabled : null,
      returnClass: ret ? ret.className : null,
      returnOnclick: ret ? typeof ret.onclick : null, returnHasOnclick: !!(ret && ret.onclick),
      stats: [...document.querySelectorAll('.rescue-stat')].map(el => el.innerText.trim().replace(/\\s+/g,' ')),
      light: q('.rescue-light')?.innerText.trim().replace(/\\s+/g,' ') || null,
      note: q('.rescue-note')?.textContent || null,
      bodyText: bodyText.slice(0, 4000), hasUnknown: bodyText.includes('未知界面'),
      buttons: [...document.querySelectorAll('button')].map(b => b.innerText.trim().replace(/\\s+/g,' ').slice(0,140)),
      retRect: rct(ret), withdrawRect: rct(wd), panelRect: rct(q('.rescue-panel')),
      innerWidth: innerWidth, innerHeight: innerHeight, docScrollWidth: document.documentElement.scrollWidth, docClientWidth: document.documentElement.clientWidth,
      docScrollHeight: document.documentElement.scrollHeight, bodyScrollWidth: document.body.scrollWidth,
      screenClientHeight: screenEl ? screenEl.clientHeight : null, screenScrollHeight: screenEl ? screenEl.scrollHeight : null,
      screenOverflowY: screenEl ? getComputedStyle(screenEl).overflowY : null,
      panelClientHeight: q('.rescue-panel') ? q('.rescue-panel').clientHeight : null, panelScrollHeight: q('.rescue-panel') ? q('.rescue-panel').scrollHeight : null,
      returnBg: ret ? getComputedStyle(ret).backgroundColor : null,
      withdrawBg: wd ? getComputedStyle(wd).backgroundColor : null,
      returnDisabledOpacity: ret ? getComputedStyle(ret).opacity : null,
    };
  })()`);
}
async function state() {
  return ev(`(() => {
    const a = window.__app, r = a.run;
    let saved = null; try { saved = JSON.parse(localStorage.getItem(${JSON.stringify(SAVE_KEY)})); } catch {}
    return {
      screen: a.screen, vehicleHp: r?.vehicleHp, vehicleMaxHp: r?.vehicleMaxHp, rescueCount: r?.rescueCount, rescueLimit: r?.rescueLimit, rescueUsed: r?.rescueUsed,
      rescueHp: r?.rescueHp, lightAwarded: r?.lightAwarded, victory: r?.victory, defeated: r?.defeated, lightEarned: r?.lightEarned,
      statsBattles: r?.stats?.battles, metaLight: a.meta?.light, metaCleared: JSON.stringify(a.meta?.cleared||{}),
      payload: a.payload ? { light: a.payload.light, bonus: a.payload.bonus, win: a.payload.win, reason: a.payload.reason, rescued: a.payload.rescued, reward: a.payload.reward ? { budget:a.payload.reward.budget, repair:a.payload.reward.repair, light:a.payload.reward.light, rescued:a.payload.reward.rescued } : undefined } : null,
      saveExists: !!saved, savedPending: saved?.pending ?? null, savedRescueCount: saved?.run?.rescueCount ?? null, savedPendingKnown: saved ? Object.hasOwn(saved,'pending') : false,
      bodyText: document.body.innerText.slice(0,3000),
      endTitle: document.querySelector('.end-title')?.textContent || null,
      rewardActions: [...document.querySelectorAll('.reward-actions button')].map(b => b.innerText.trim()),
      reachableNodes: document.querySelectorAll('.node.reachable').length,
      availableNodes: r?.availableNodes ? r.availableNodes().length : null,
      postBattleNodeNull: a.postBattleNode == null,
    };
  })()`);
}

try {
  // Wait server ready.
  for (let i = 0; i < 100; i++) { try { const r = await fetch(base + '/?still=1'); if (r.ok) break; } catch {} await wait(100); }
  chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    `--remote-debugging-port=${debugPort}`, `--user-data-dir=${path.join(outDir, 'profile-acceptance-' + Date.now())}`,
    '--window-size=1600,1000', `${base}/?still=1&rescueqa=launch`,
  ], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 150; i++) {
    try { const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json(); target = list.find(t => t.type === 'page' && t.url.includes(String(port))); if (target) break; } catch {}
    await wait(150);
  }
  if (!target) throw new Error('no Chrome page target');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (event) => {
    const m = JSON.parse(event.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') runtimeErrors.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text || 'unknown');
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push(m.params.args.map(a => a.value || a.description || '').join(' '));
  };
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
  await waitUntil('!!(window.__booted && window.__app && window.__app.db)');

  // ============ 1) RETURN: real forced victory → rescue DOM → click 挥手回队 → reward → map ============
  await fresh({ width: 1600, height: 1000 }, 'return');
  const map1 = await setupToMap({ seed: '424242' });
  const res1 = await forceRescue();
  const dom1 = await snapshotDom();
  let st1 = await state();
  report.snapshots.return = { map: map1, rescue: res1, dom: dom1, state: st1 };
  check('真实道中：进普通战斗→机体1血被击落→forcedTransform','tiga→击杀→won', res1.ok && res1.crash.phase === 'tiga' && res1.crash.forcedTransform === true && res1.won.phase === 'won' && res1.won.forcedTransform === true, JSON.stringify({ phase:res1.crash.phase, forced:res1.crash.forcedTransform, won:res1.won.phase }));
  check('afterBattle 后 screen=rescue 且 DOM 为救援屏（不是未知界面）', dom1.screen === 'rescue' && dom1.screenClass.includes('rescue-screen') && dom1.title === '光未熄灭' && dom1.hasUnknown === false && dom1.optionCount === 2, `title=${dom1.title} unknown=${dom1.hasUnknown}`);
  check('救援屏标题说明+两选项文案完整', !!dom1.lead && dom1.lead.includes('飞燕一号在道中坠毁') && dom1.lead.includes('迪迦奥特曼接过这道光') && dom1.lead.includes('要怎么走下去') && dom1.options.some(x => x.includes('挥手回队')) && dom1.options.some(x => x.includes('脱离剧本')) && dom1.options.some(x => x.includes('70 / 140')) && dom1.options.some(x => x.includes('不计为通关')), dom1.lead);
  check('待救援已写存档 pending，恢复界面状态与数据一致', st1.screen === 'rescue' && st1.saveExists && st1.savedPending && st1.savedPending.light === res1.won ? true : st1.screen === 'rescue' && st1.saveExists && st1.savedPending && st1.savedPending.light === report.snapshots.return.state.payload.light, JSON.stringify(st1.savedPending));
  await screenshot('01-rescue-return-1600.png');
  // mobile responsive geometry on same real rescue screen
  await setViewport(390, 844); await wait(180);
  const domMobile = await snapshotDom();
  report.snapshots.returnMobile = domMobile;
  check('390x844 救援屏无横向溢出、标题/内容完整不被裁切', domMobile.screen === 'rescue' && domMobile.title === '光未熄灭' && domMobile.optionCount === 2 && domMobile.docScrollWidth <= domMobile.innerWidth + 1 && domMobile.panelRect.x >= 0 && domMobile.panelRect.right <= domMobile.innerWidth + 1 && !domMobile.hasUnknown && domMobile.panelScrollHeight <= domMobile.panelClientHeight + 1, JSON.stringify({iw:domMobile.innerWidth,sw:domMobile.docScrollWidth,panel:domMobile.panelRect,panelScroll:domMobile.panelScrollHeight,panelClient:domMobile.panelClientHeight}));
  const mobileReachable = await ev(`(() => {
    const sc = document.querySelector('.rescue-screen'), ret = document.querySelector('.rescue-return'), wd = document.querySelector('.rescue-withdraw');
    const inspect = (el) => {
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const r = el.getBoundingClientRect(), sr = sc.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { top:+r.top.toFixed(1), bottom:+r.bottom.toFixed(1), left:+r.left.toFixed(1), right:+r.right.toFixed(1), hit: hit === el || el.contains(hit), hitCls:String(hit?.className || ''), scrollTop: sc.scrollTop };
    };
    const outRet = inspect(ret), outWd = inspect(wd), sr = sc.getBoundingClientRect();
    return { scrollHeight: sc.scrollHeight, clientHeight: sc.clientHeight, screenTop:+sr.top.toFixed(1), screenBottom:+sr.bottom.toFixed(1), ret: outRet, withdraw: outWd };
  })()`);
  report.snapshots.returnMobile.scrollReach = mobileReachable;
  check('390x844 可滚动到两选项：分别滚入视口居中后回队/脱离按钮完整可见且真实命中', domMobile.screenOverflowY === 'auto' && mobileReachable.scrollHeight > mobileReachable.clientHeight && mobileReachable.ret.scrollTop > 0 && mobileReachable.ret.top >= mobileReachable.screenTop && mobileReachable.ret.bottom <= Math.min(844,mobileReachable.screenBottom) && mobileReachable.withdraw.top >= mobileReachable.screenTop && mobileReachable.withdraw.bottom <= Math.min(844,mobileReachable.screenBottom) && mobileReachable.ret.hit === true && mobileReachable.withdraw.hit === true, JSON.stringify(mobileReachable));
  report.snapshots.returnMobile.scrolledBottom = await snapshotDom();
  await screenshot('02b-rescue-return-390-options.png');
  await screenshot('02-rescue-return-390.png');
  await setViewport(1600, 1000); await wait(150);
  st1 = await state(); const beforeReturn = st1;
  await ev("document.querySelector('.rescue-return').click(); true"); await wait(120);
  const afterReturn = await state();
  report.snapshots.return.afterReturn = afterReturn;
  check('点击「挥手回队」→screen=reward、次数1/1、used=true', afterReturn.screen === 'reward' && afterReturn.rescueCount === 1 && afterReturn.rescueLimit === 1 && afterReturn.rescueUsed === true, JSON.stringify({screen:afterReturn.screen,count:afterReturn.rescueCount,used:afterReturn.rescueUsed}));
  check('回队后耐久=ceil(maxHp/2)=70，不叠加战地维修3（repair=0）', afterReturn.vehicleMaxHp === 140 && afterReturn.vehicleHp === Math.ceil(afterReturn.vehicleMaxHp/2) && afterReturn.vehicleHp === 70 && afterReturn.payload?.reward?.repair === 0, JSON.stringify({hp:afterReturn.vehicleHp,max:afterReturn.vehicleMaxHp,reward:afterReturn.payload?.reward}));
  check('回队进入奖励屏且经费/奖励流程数据已发放、未提前结算光粒子', afterReturn.rewardActions.includes('返回地图') && afterReturn.payload?.reward?.budget > 0 && afterReturn.payload?.reward?.light === beforeReturn.payload?.light && afterReturn.metaLight === beforeReturn.metaLight && afterReturn.lightAwarded === false, JSON.stringify(afterReturn.payload));
  report.snapshots.returnRewardScreenshot = '03-return-reward.png';
  await screenshot('03-return-reward.png');
  const rewardText = await ev("document.querySelector('.screen')?.innerText || ''");
  report.snapshots.returnRewardText = rewardText;
  check('回队奖励文案已修正：rescued reward显示「本战累计光粒子 · 回队保留」，不再说本局结束结算', afterReturn.payload?.rescued === true && afterReturn.payload?.reward?.rescued === true && rewardText.includes('本战累计光粒子 · 回队保留') && !rewardText.includes('本局结束结算'), JSON.stringify({rescued:afterReturn.payload?.rescued,rewardRescued:afterReturn.payload?.reward?.rescued,rewardText}));
  await ev("document.querySelector('.reward-actions .btn.primary').click(); true"); await wait(160);
  const mapAfter = await state();
  report.snapshots.return.afterMap = mapAfter;
  check('奖励页「返回地图」真点击→回地图且可继续（reward→map），次数保留', mapAfter.screen === 'map' && mapAfter.availableNodes > 0 && mapAfter.rescueCount === 1 && mapAfter.vehicleHp === 70, JSON.stringify({screen:mapAfter.screen,avail:mapAfter.availableNodes,hp:mapAfter.vehicleHp}));
  check('回队不结束本局：run未胜利/未战败/lightAwarded=false，地图存档无待救援 pending', mapAfter.victory === false && mapAfter.defeated === false && mapAfter.lightAwarded === false && mapAfter.saveExists && mapAfter.savedPending === null, JSON.stringify({v:mapAfter.victory,d:mapAfter.defeated,la:mapAfter.lightAwarded,pending:mapAfter.savedPending}));

  // ============ 2) WITHDRAW: forced victory → click 脱离剧本 → end + bonus ============
  await fresh({ width: 1600, height: 1000 }, 'withdraw');
  await setupToMap({ seed: '434343' }); const res2 = await forceRescue();
  const dom2 = await snapshotDom(); let st2 = await state();
  report.snapshots.withdraw = { rescue: res2, dom: dom2, state: st2 };
  const metaBefore = st2.metaLight; const clearedBefore = st2.metaCleared;
  const rounding = await ev(`(() => { const r = window.__app.run; const old=r.lightEarned; const out={}; for (const n of [14,15,24,25]) { r.lightEarned=n; out[n]=r.withdrawBonus(); } r.lightEarned=25; window.__app.render(); return out; })()`);
  check('withdrawBonus=round(lightEarned/10)：14→1、15→2、24→2、25→3（含四舍五入边界）', rounding[14]===1 && rounding[15]===2 && rounding[24]===2 && rounding[25]===3, JSON.stringify(rounding));
  const dom2b = await snapshotDom();
  report.snapshots.withdraw.afterRound = dom2b;
  check('脱离按钮可点，界面准确显示本战+7/累计25与额外+3、不计通关', dom2b.withdrawDisabled === false && dom2b.light.includes('+7') && dom2b.light.includes('本局累计 25') && dom2b.options.some(x => x.includes('+3 光粒子')) && dom2b.options.some(x => x.includes('本局结束 · 不计为通关')), JSON.stringify({light:dom2b.light,option:dom2b.options.find(x => x.includes('脱离剧本'))}));
  await screenshot('04-rescue-withdraw-1600.png');
  await ev("document.querySelector('.rescue-withdraw').click(); true"); await wait(150);
  const afterWithdraw = await state();
  report.snapshots.withdraw.after = afterWithdraw;
  const expectedTotal = 25 + 3;
  check('点击「脱离剧本」→screen=end，payload.bonus=3、light=28、lightAwarded=true', afterWithdraw.screen === 'end' && afterWithdraw.payload?.bonus === 3 && afterWithdraw.payload?.light === expectedTotal && afterWithdraw.lightAwarded === true, JSON.stringify(afterWithdraw.payload));
  check('光粒子实际入账：meta.light +28（=本局累计25+额外3）', Number(afterWithdraw.metaLight) - Number(metaBefore) === expectedTotal, `${metaBefore}→${afterWithdraw.metaLight}`);
  check('脱离不算通关：run.victory=false、meta.cleared未改变、无待救援存档；结局为「燃尽」道中变身本局结束（非通关「光」）', afterWithdraw.victory === false && afterWithdraw.metaCleared === clearedBefore && afterWithdraw.saveExists === false && afterWithdraw.endTitle === '燃尽' && afterWithdraw.bodyText.includes('道中变身 · 本局结束') && afterWithdraw.endTitle !== '光', JSON.stringify({title:afterWithdraw.endTitle,v:afterWithdraw.victory,cleared:afterWithdraw.metaCleared}));
  check('脱离后的结局屏显示入账总光粒子供核对', afterWithdraw.bodyText.includes('+' + expectedTotal) && afterWithdraw.bodyText.includes('已存入' + ['光之', '羁绊'].join('')), '');
  await screenshot('05-withdraw-end-1600.png');

  // ============ 3) EXHAUSTED RETURN disabled/explained, only withdraw ============
  await fresh({ width: 1600, height: 1000 }, 'exhausted');
  await setupToMap({ seed: '444444', exhausted: true }); const res3 = await forceRescue();
  const dom3 = await snapshotDom(); const st3 = await state();
  report.snapshots.exhausted = { rescue: res3, dom: dom3, state: st3 };
  check('回队机会已用完(1/1)仍显示完整救援屏，不是未知界面', dom3.screen === 'rescue' && dom3.title === '光未熄灭' && dom3.optionCount === 2 && dom3.hasUnknown === false, dom3.title);
  check('次数用完：回队按钮原生disabled+disabled class+无onclick处理，说明「回队机会已用完，只能脱离」', dom3.returnDisabled === true && dom3.returnClass.includes('disabled') && dom3.returnHasOnclick === false && dom3.note.includes('回队机会已用完') && dom3.note.includes('只能脱离剧本') && dom3.options.some(x => x.includes('本局回队 1 / 1 次已用') && x.includes('回队机会已用完')) && dom3.withdrawDisabled === false, JSON.stringify({disabled:dom3.returnDisabled,note:dom3.note,onclick:dom3.returnHasOnclick}));
  await screenshot('06-rescue-exhausted-1600.png');
  await ev("document.querySelector('.rescue-return').click(); true"); await wait(80);
  const clickDisabled = await state();
  await ev("window.__app.resolveRescue('return'); true"); await wait(80);
  const callDisabled = await state();
  check('次数用完时点击disabled回队及调用resolveRescue(return)均无效：仍rescue/0血/count1/无reward', clickDisabled.screen === 'rescue' && clickDisabled.vehicleHp === 0 && clickDisabled.rescueCount === 1 && clickDisabled.payload?.reward === undefined && callDisabled.screen === 'rescue' && callDisabled.vehicleHp === 0 && callDisabled.rescueCount === 1, JSON.stringify({click:clickDisabled.screen,call:callDisabled.screen}));
  await ev("document.querySelector('.rescue-withdraw').click(); true"); await wait(120);
  const exWithdraw = await state();
  check('次数用完仍可脱离：点脱离→end、奖励按现有结算规则', exWithdraw.screen === 'end' && exWithdraw.payload?.reason === 'transform' && exWithdraw.victory === false && exWithdraw.saveExists === false, JSON.stringify(exWithdraw.payload));

  // ============ 3b) SHINE_SHINE extra +1 limit ============
  await fresh({ width: 1600, height: 1000 }, 'shine');
  const mapShine = await setupToMap({ seed: '454545', exhausted: true, shine: true }); await forceRescue();
  const domShine = await snapshotDom(); const stShine = await state();
  report.snapshots.shine = { map: mapShine, dom: domShine, state: stShine };
  check('「闪耀吧，闪耀吧」shine_shine：rescuelimit=2，已用1次时仍可回队（1/2）', stShine.rescueLimit === 2 && stShine.rescueCount === 1 && domShine.returnDisabled === false && domShine.options.some(x => x.includes('本局回队 1 / 2 次已用') && x.includes('还可回队 1 次')), JSON.stringify({limit:stShine.rescueLimit,disabled:domShine.returnDisabled}));
  await ev("document.querySelector('.rescue-return').click(); true"); await wait(120);
  const shineAfter = await state();
  check('shine_shine 的第二次回队可用：click→reward、count=2/2、hp=ceil(max/2)', shineAfter.screen === 'reward' && shineAfter.rescueCount === 2 && shineAfter.rescueLimit === 2 && shineAfter.rescueUsed === true && shineAfter.vehicleHp === Math.ceil(shineAfter.vehicleMaxHp/2), JSON.stringify({screen:shineAfter.screen,count:shineAfter.rescueCount,hp:shineAfter.vehicleHp}));

  // ============ 4) SAVE PENDING → reload at 390 → menu Continue恢复 rescue → click return ============
  await fresh({ width: 390, height: 844 }, 'reload');
  await setupToMap({ seed: '464646' }); const res4 = await forceRescue();
  const dom4 = await snapshotDom(); const preReload = await state();
  report.snapshots.reload = { rescue: res4, dom: dom4, preReload };
  check('reload场景(390)：救援DOM完整且存档pending已写', dom4.screen === 'rescue' && dom4.title === '光未熄灭' && dom4.optionCount === 2 && dom4.returnDisabled === false && !dom4.hasUnknown && preReload.saveExists && preReload.savedPending && typeof preReload.savedPending.light === 'number' && preReload.savedPending.light > 0, JSON.stringify(preReload.savedPending));
  await screenshot('07-rescue-before-reload-390.png');
  await send('Page.reload');
  await waitUntil('!!(window.__booted && window.__app && window.__app.db)'); await wait(250);
  const afterReloadBoot = await state();
  check('刷新后 boot 仍可从存档继续（初始非未知界面）', afterReloadBoot.hasUnknown !== true, `screen=${afterReloadBoot.screen}`);
  let resumeKind = 'already-rescue';
  if (afterReloadBoot.screen !== 'rescue') {
    const clickedContinue = await ev(`(() => { const btn=[...document.querySelectorAll('button')].find(b => (b.innerText||'').includes('继续作战')); if(!btn) return false; btn.click(); return true; })()`);
    await wait(200);
    resumeKind = clickedContinue ? 'clicked 继续作战' : 'no continue button';
  }
  const loadedRescue = await snapshotDom(); const loadedState = await state();
  report.snapshots.reload.after = { resumeKind, dom: loadedRescue, state: loadedState };
  check('reload→点击菜单「继续作战」→恢复 screen=rescue：标题/两按钮仍在、不是未知界面', loadedRescue.screen === 'rescue' && loadedRescue.title === '光未熄灭' && loadedRescue.optionCount === 2 && loadedRescue.returnDisabled === false && loadedRescue.withdrawDisabled === false && loadedRescue.hasUnknown === false, `${resumeKind}; iw=${loadedRescue.innerWidth}; screen=${loadedRescue.screen}`);
  check('reload后存档与界面一致：0/140 hp、0/1次、本战light保留', loadedState.screen === 'rescue' && loadedState.vehicleHp === 0 && loadedState.vehicleMaxHp === 140 && loadedState.rescueCount === 0 && loadedState.rescueLimit === 1 && loadedState.payload.light === preReload.savedPending.light, JSON.stringify({hp:loadedState.vehicleHp,p:loadedState.payload.light,saved:preReload.savedPending.light}));
  await screenshot('08-rescue-after-reload-390.png');
  await ev("document.querySelector('.rescue-return').click(); true"); await wait(120);
  const loadedAfterReturn = await state();
  check('读档恢复的救援屏点击「挥手回队」→reward、hp=70、count1，流程可继续', loadedAfterReturn.screen === 'reward' && loadedAfterReturn.vehicleHp === 70 && loadedAfterReturn.rescueCount === 1 && loadedAfterReturn.payload?.reward?.repair === 0, JSON.stringify({screen:loadedAfterReturn.screen,hp:loadedAfterReturn.vehicleHp,count:loadedAfterReturn.rescueCount}));
  const loadedRewardText = await ev("document.querySelector('.reward-light em')?.textContent || ''");
  check('reload恢复后回队同样使用「本战累计光粒子 · 回队保留」且rescued标记正确', loadedRewardText === '本战累计光粒子 · 回队保留' && loadedAfterReturn.payload?.rescued === true && loadedAfterReturn.payload?.reward?.rescued === true, loadedRewardText);
  report.snapshots.reload.returned = loadedAfterReturn;

  // ============ 5) 普通（未回队）奖励的旧光粒子文案保持，不影响非rescue流程 ============
  await fresh({ width: 1600, height: 1000 }, 'ordinary-reward');
  await setupToMap({ seed: '474747' });
  const ordinaryReward = await ev(`(() => { const a = window.__app; const expectedRepair = Math.floor(a.run.vehicleMaxHp * (a.db.config.afterBattleRepair || 0) / 100); a.grantBattleReward(5, false); return { screen:a.screen, rescued:a.payload?.rescued, rewardRescued:a.payload?.reward?.rescued, repair:a.payload?.reward?.repair, expectedRepair, text:document.querySelector('.reward-light em')?.textContent || '', body:document.querySelector('.screen')?.innerText || '' }; })()`);
  report.snapshots.ordinaryReward = ordinaryReward;
  check('普通非回队奖励保持「光粒子 · 本局结束结算」，rescued=false且战地维修照常（floor(maxHp×3%)=4）', ordinaryReward.screen === 'reward' && ordinaryReward.rescued === false && ordinaryReward.rewardRescued === false && ordinaryReward.expectedRepair > 0 && ordinaryReward.repair === ordinaryReward.expectedRepair && ordinaryReward.text === '光粒子 · 本局结束结算' && ordinaryReward.body.includes('战地维修 +' + ordinaryReward.expectedRepair), JSON.stringify(ordinaryReward));
  const unknownFallback = await ev(`(() => { const a=window.__app; const prev=a.screen; a.screen='__qa_unknown__'; a.render(); const txt=document.querySelector('.screen')?.innerText || ''; const cls=document.querySelector('.screen')?.className || ''; a.screen=prev; a.render(); return {recovered:a.screen===prev,txt,cls}; })()`);
  report.snapshots.unknownFallback = unknownFallback;
  check('render未知screen仍保留原default兜底「未知界面」，且恢复原screen正常（不影响其它screen）', unknownFallback.txt === '未知界面' && unknownFallback.recovered === true, JSON.stringify(unknownFallback));

  report.runtimeErrors = runtimeErrors; report.consoleErrors = consoleErrors;
  check('全流程无 runtime / console error', runtimeErrors.length === 0 && consoleErrors.length === 0, `runtime=${runtimeErrors.length}, console=${consoleErrors.length}`);
  check('最终所有检查全部通过', report.failures.length === 0, `${report.passed}/${report.checks}`);
  console.log(`\nSUMMARY checks=${report.checks} passed=${report.passed} failed=${report.failures.length} runtimeErrors=${runtimeErrors.length} consoleErrors=${consoleErrors.length}`);
  console.log('RESULT:', report.failures.length ? 'FAIL' : '全部通过');
  fs.writeFileSync(dataFile, JSON.stringify(report, null, 2));
  await send('Browser.close').catch(() => {});
  if (report.failures.length) process.exitCode = 1;
} catch (e) {
  report.failures.push({ name: 'FATAL', detail: String(e.stack || e) });
  report.runtimeErrors = runtimeErrors; report.consoleErrors = consoleErrors;
  fs.writeFileSync(dataFile, JSON.stringify(report, null, 2));
  console.error('FATAL', e.stack || e);
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch {}
  try { chrome?.kill(); } catch {}
  try { server.kill(); } catch {}
  console.log(`REPORT ${dataFile}`);
}
