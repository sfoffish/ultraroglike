// 浏览器端冒烟测试：用 CDP 驱动真实页面跑完整流程，收集运行时报错并截图。
// 运行前需要本地服务器（python -m http.server 17321）与 Chrome。
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9333;
const PAGE_URL = 'http://127.0.0.1:17321/?still=1';
const OUT = path.join(root, 'shots', 'smoke');
fs.mkdirSync(OUT, { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${path.join(root, '.chrome-smoke')}`,
    '--window-size=1600,1000',
    PAGE_URL,
  ],
  { stdio: 'ignore' }
);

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
  await wait(150);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
}

async function findTarget() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page' && t.url.includes('127.0.0.1:17321'));
      if (page?.webSocketDebuggerUrl) return page;
    } catch (e) {}
    await wait(250);
  }
  throw new Error('找不到 Chrome 调试目标');
}

function fail(msg) {
  console.error('✖', msg);
  process.exitCode = 1;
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

  await evaluate(`window.__t = {
    wait: (ms) => new Promise((r) => setTimeout(r, ms)),
    pointerEvent(type, pid, x, y) {
      return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: pid,
        pointerType: 'mouse',
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
      });
    },
    beginCardDrag(index) {
      const card = document.querySelectorAll('.hand .card')[index];
      if (!card) throw new Error('没有这张手牌');
      const r = card.getBoundingClientRect();
      const pid = 700 + index;
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      card.dispatchEvent(this.pointerEvent('pointerdown', pid, x, y));
      window.dispatchEvent(this.pointerEvent('pointermove', pid, x, y - 30));
      return pid;
    },
    dragCard(index, targetSelector) {
      const card = document.querySelectorAll('.hand .card')[index];
      if (!card) throw new Error('没有这张手牌');
      const r = card.getBoundingClientRect();
      const pid = 800 + index;
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      card.dispatchEvent(this.pointerEvent('pointerdown', pid, x, y));
      const target = document.querySelector(targetSelector) || document.querySelector('.enemy-area');
      if (!target) throw new Error('没有可放置的区域');
      const tr = target.getBoundingClientRect();
      const ex = tr.left + tr.width / 2;
      const ey = tr.top + tr.height / 2;
      window.dispatchEvent(this.pointerEvent('pointermove', pid, ex, ey));
      window.dispatchEvent(this.pointerEvent('pointerup', pid, ex, ey));
      return { pid, ex, ey };
    },
    async playBattle() {
      const a = window.__app;
      a.fxScale = 0.06;
      let guard = 0;
      while (a.battle && guard++ < 120) {
        const b = a.battle;
        const phase = b.phase;
        if ((phase === 'vehicle' || phase === 'tiga') && !a.busy) {
          if (b.refueling) { a.endTurn(); await this.wait(240); continue; }
          let idx = -1;
          for (let i = 0; i < b.piles.hand.length; i++) { if (b.canPlay(i).ok) { idx = i; break; } }
          if (idx >= 0) {
            const v = b.canPlay(idx).view;
            a.clickCard(idx);
            await this.wait(12);
            if (v.target && a.selected >= 0) {
              const t = b.aliveEnemies()[0];
              if (t) a.playSelected(t.uid);
            }
            await this.wait(200);
            continue;
          }
          a.endTurn();
          await this.wait(240);
          continue;
        }
        await this.wait(100);
      }
      return { screen: a.screen, phase: a.battle ? a.battle.phase : null, vehicleHp: a.run.vehicleHp, budget: a.run.budget };
    },
    async handleScreen() {
      const a = window.__app;
      if (a.screen === 'rescue') {
        // 平衡后自动推图可能道中变身胜利；回队一次继续自动流程，次数用完则只能脱离。
        const btn = document.querySelector('.rescue-return');
        if (btn && !btn.disabled) btn.click();
        else a.resolveRescue('withdraw');
        await this.wait(80);
        if (a.screen === 'reward') { a.finishReward(); await this.wait(80); }
        return a.screen;
      }
      if (a.screen === 'reward') { a.finishReward(); await this.wait(60); return 'reward'; }
      if (a.screen === 'upgrade') { a.finishUpgrade(); await this.wait(60); return 'upgrade'; }
      if (a.screen === 'event') {
        a.chooseEvent(0);
        await this.wait(50);
        if (a.screen === 'event') a.leaveEvent();
        return 'event';
      }
      if (a.screen === 'rest') { a.leaveRest(); return 'rest'; }
      return a.screen;
    }
  }; true`);

  // 0. 奥特之光：主菜单上的独立入口，写一个名字换一位人间体（每个存档一次）
  const ultraLight = await evaluate(`(() => {
    const a = window.__app;
    a.meta = { v: 1, light: 0, protagonists: {}, cleared: {}, ultraLight: null }; // 从干净存档开始
    a.hostIndex = null;
    a.render();
    const seal = document.querySelector('.ultra-light-seal');
    if (!seal) return { ok: false, reason: '主菜单没有奥特之光入口' };
    const apart = !document.querySelector('.menu-actions .ultra-light-seal');
    seal.click();
    const input = document.querySelector('.ul-input');
    if (!input) return { ok: false, reason: '点开之后没有名字输入框' };
    input.value = '星野';
    document.querySelector('.ul-actions .btn.primary').click();
    const rec = a.meta.ultraLight || {};
    return {
      ok: true,
      apart,
      used: !!rec.used,
      host: rec.host || '',
      name: rec.name || '',
      revealed: document.querySelector('.ul-result-name')?.textContent || '',
    };
  })()`);
  if (!ultraLight.ok) fail(`奥特之光：${ultraLight.reason}`);
  else {
    if (!ultraLight.apart) fail('奥特之光不该和主菜单按钮排在一起');
    if (!ultraLight.used) fail('奥特之光的记录没有写进存档');
    if (!ultraLight.host) fail('奥特之光没有给出人间体');
    if (ultraLight.name !== '星野') fail(`奥特之光没有记住名字：${ultraLight.name}`);
    if (!ultraLight.revealed) fail('奥特之光没有展示结果');
  }
  await shot('00-ultra-light');
  await evaluate(`(() => { window.__app.modal = null; window.__app.render(); return true; })()`);

  // 后面的流程按大古的飞燕一号走，这里在内存里补上大古（正式流程靠光粒子解锁）
  await evaluate(`(() => {
    const a = window.__app;
    a.meta.protagonists.daigo = { unlocked: true, owned: ['falcon1'], passives: ['ancient_gene'] };
    a.hostIndex = null;
    a.render();
    return true;
  })()`);

  // 1. 开局：剧本 → 难度 → 人间体 → 羁绊
  const start = await evaluate(`(() => {
    const a = window.__app;
    a.startNewRun();
    const s = (a.db.scenarios || []).find((x) => x.enabled !== false);
    a.chooseScenario(s.id);
    const d = (s.difficulties || [])[0];
    a.chooseDifficulty(d.id);
    return { screen: a.screen, scenario: s.id, difficulty: d.id, hasMenu: !!document.querySelector('.menu-title') };
  })()`);
  await wait(150);
  await shot('01-protagonist');
  if (start.screen !== 'protagonist') fail('新开局未进入人间体选择');
  const protag = await evaluate(`(() => { const a = window.__app; const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('就是他')); btn.click(); return a.screen; })()`);
  await wait(200);
  await shot('02-bond');
  if (protag !== 'bond') fail('未进入羁绊选择');
  const bond = await evaluate(`(() => {
    const a = window.__app;
    document.querySelector('.bond-card').click();
    return { screen: a.screen, bonds: a.run ? a.run.bonds.length : 0, vehicleHp: a.run ? a.run.vehicleHp : 0, budget: a.run ? a.run.budget : -1, deck: a.run ? a.run.deck.length : 0 };
  })()`);
  await wait(300);
  await shot('03-map');
  if (bond.screen !== 'map') fail('选择羁绊后未进入地图');
  if (bond.bonds !== 1) fail('初始羁绊应为 1');
  if (bond.vehicleHp !== 140) fail(`飞燕一号初始耐久应为 140，实际 ${bond.vehicleHp}`);
  if (bond.deck !== 11) fail(`初始战术卡应为 11（含武装化改造），实际 ${bond.deck}`);

  // 1b. 羁绊一览：开局选好的羁绊要在列表里、排在最前并标出来
  const bondListTest = await evaluate(`(() => {
    const a = window.__app;
    a.showBonds();
    const cards = [...document.querySelectorAll('.modal .bond-card')];
    const owned = cards.filter((c) => c.classList.contains('owned'));
    const out = {
      title: document.querySelector('.modal .modal-head h3')?.textContent || '',
      cards: cards.length,
      poolSize: a.run ? a.run.bondPool.length : -1,
      owned: owned.length,
      badges: owned.filter((c) => c.querySelector('.bond-owned')).length,
      ownedFirst: cards.length ? cards[0].classList.contains('owned') : false,
    };
    a.modal = null;
    a.render();
    return out;
  })()`);
  if (bondListTest.cards !== bondListTest.poolSize) fail(`人间体的羁绊一览应列出本池 ${bondListTest.poolSize} 位，实际 ${bondListTest.cards}`);
  if (bondListTest.owned !== 1 || bondListTest.badges !== 1 || !bondListTest.ownedFirst) {
    fail(`已选择的羁绊没有排在最前/标出「已招募」：${JSON.stringify(bondListTest)}`);
  }

  // 2. 进入第一场战斗
  const battleStart = await evaluate(`(() => {
    const a = window.__app;
    const n = a.run.availableNodes()[0];
    a.enterNode(n);
    return { screen: a.screen, phase: a.battle ? a.battle.phase : null, fuel: a.battle ? a.battle.fuel : -1, hand: a.battle ? a.battle.piles.hand.length : -1, enemies: a.battle ? a.battle.enemies.length : -1 };
  })()`);
  await wait(400);
  await shot('04-battle');
  if (battleStart.screen !== 'battle') fail('进入战斗失败');
  if (battleStart.fuel !== 3) fail(`初始燃油应为 3，实际 ${battleStart.fuel}`);
  if (battleStart.hand !== 5) fail(`起手应为 5 张，实际 ${battleStart.hand}`);

  // 2b. 选敌伤害预览：拖动一张需要选目标的攻击牌，每张敌人卡出现预计伤害；取消后状态不变
  const previewTest = await evaluate(`(async () => {
    const a = window.__app;
    const b = a.battle;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 100 && a.busy; i++) await wait(30);
    const dmgTypes = ['damage','damage_pierce','damage_speed','damage_speed_diff','damage_speed_gap','damage_turns','damage_bond','damage_chain','damage_physique','damage_salvo','damage_energy_ray','damage_energy_spend','damage_bonus_if'];
    const isDmgTarget = (i) => {
      const c = b.canPlay(i);
      return c.ok && c.view.target && (c.view.effects || []).some((e) => dmgTypes.includes(e.type));
    };
    let idx = b.piles.hand.findIndex((c, i) => isDmgTarget(i));
    let injected = false;
    if (idx < 0) {
      b.piles.hand.push({ uid: 'pv_smoke', id: 'laser', mode: b.phase === 'tiga' ? 'tiga' : 'vehicle' });
      idx = b.piles.hand.length - 1;
      if (b.phase === 'tiga') b.tiga.energy = Math.max(b.tiga.energy, 3);
      else b.v.energy = Math.max(b.v.energy, 3);
      a.render();
      injected = true;
    }
    const actor = b.phase === 'tiga' ? b.tiga : b.v;
    window.__pvBefore = { energy: actor.energy, hand: b.piles.hand.length, hp: b.enemies.map((e) => e.hp) };
    window.__t.beginCardDrag(idx);
    await wait(60);
    const target = b.enemies.find((e) => e.alive);
    const pv = target && a.selected >= 0 ? b.previewCard(a.selected, target.uid) : null;
    const panels = [...document.querySelectorAll('.enemy-card.targetable .dmg-preview')].map((el) => ({
      main: el.querySelector('.dp-main')?.textContent?.trim() || '',
      crit: el.querySelector('.dp-crit')?.textContent?.trim() || '',
      body: el.querySelector('.dp-hp')?.textContent?.trim() || '',
      tip: el.getAttribute('data-tip') || '',
    }));
    const targetPanel = target ? document.querySelector('.enemy-card[data-uid="' + target.uid + '"] .dmg-preview') : null;
    return {
      selected: a.selected,
      injected,
      expected: pv && pv.ok ? String(pv.normal.total) : '',
      targetMain: targetPanel?.querySelector('.dp-main')?.textContent?.trim() || '',
      panels,
      hint: document.querySelector('.endturn-wrap .hint')?.textContent || '',
      targetPanelTip: targetPanel?.getAttribute('data-tip') || '',
    };
  })()`);
  if (previewTest.selected < 0) fail('拖动需要选目标的卡牌后没有进入选敌状态');
  else {
    if (!previewTest.panels.length) fail('选敌界面没有显示伤害预览');
    if (previewTest.expected && previewTest.targetMain !== previewTest.expected) {
      fail(`伤害预览数字与引擎不一致：页面 ${previewTest.targetMain}，引擎 ${previewTest.expected}`);
    }
    if (!previewTest.hint.includes('Esc')) fail(`选敌提示没有显示取消方式：${previewTest.hint}`);
    if (!previewTest.panels.every((p) => /^\d+$/.test(p.main))) {
      fail(`有敌人卡片没有显示预计伤害：${JSON.stringify(previewTest.panels)}`);
    }
    if (!previewTest.targetPanelTip.includes('未计入')) fail('伤害预览缺少随机项说明');
  }
  await wait(120);
  await shot('04b-damage-preview');
  const previewCancel = await evaluate(`(() => {
    const a = window.__app;
    const b = a.battle;
    a.cancelCardDrag();
    const actor = b.phase === 'tiga' ? b.tiga : b.v;
    const before = window.__pvBefore;
    return {
      stateSame: actor.energy === before.energy && b.piles.hand.length === before.hand && b.enemies.every((e, i) => e.hp === before.hp[i]),
      panels: document.querySelectorAll('.dmg-preview').length,
      ghost: document.querySelectorAll('.card-ghost').length,
    };
  })()`);
  if (!previewCancel.stateSame) fail('取消选敌后手牌 / 能量 / 敌人耐久发生了变化');
  if (previewCancel.panels !== 0) fail('取消选敌后伤害预览仍然显示');
  if (previewCancel.ghost !== 0) fail('取消选敌后拖动残影仍然显示');

  // 3. 真实 DOM：拖动卡牌、结束回合
  const domTest = await evaluate(`(async () => {
    const a = window.__app;
    const until = async (fn, ms = 4000) => {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) { if (fn()) return true; await new Promise(r => setTimeout(r, 50)); }
      return false;
    };
    await until(() => !a.busy);
    const actor = a.battle.phase === 'tiga' ? a.battle.tiga : a.battle.v;
    const energyBefore = actor.energy;
    const handBefore = a.battle.piles.hand.length;
    const idx = a.battle.piles.hand.findIndex((c, i) => a.battle.canPlay(i).ok);
    let played = false;
    if (idx >= 0) {
      const v = a.battle.canPlay(idx).view;
      await window.__t.dragCard(idx, v.target ? '.enemy-card:not(.dead)' : '.enemy-area');
      await until(() => !a.busy, 3000);
      const actor2 = a.battle && a.battle.phase === 'tiga' ? a.battle.tiga : a.battle ? a.battle.v : null;
      played = !actor2 || actor2.energy < energyBefore || a.battle.piles.hand.length < handBefore;
    }
    await until(() => !a.busy);
    const fuelBefore = a.battle.fuel;
    document.querySelector('.endturn').click();
    await until(() => !a.busy, 4000);
    return { played, fuelBefore, fuelAfter: a.battle ? a.battle.fuel : -1, turn: a.battle ? a.battle.turn : -1 };
  })()`);
  await wait(300);
  await shot('05-after-turn');
  if (domTest.fuelAfter !== domTest.fuelBefore - 1) fail(`结束回合后燃油应 -1：${JSON.stringify(domTest)}`);

  // 3b. 动画顺序：我方伤害 → 敌方出手 → 抽下一回合；结束后不允许残留没播完的特效
  const orderTest = await evaluate(`(async () => {
    const a = window.__app;
    if (!a.battle) return { skipped: true };
    const b = a.battle;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const until = async (fn, ms = 12000) => {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) { if (fn()) return true; await wait(20); }
      return false;
    };
    await until(() => !a.busy);
    const events = [];
    const t0 = performance.now();
    const rec = (kind, text) => events.push({ t: Math.round(performance.now() - t0), kind, text });
    const pop = new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) {
        if (n.nodeType === 1 && n.classList.contains('popup')) rec('popup', n.className + ' ' + n.textContent);
      }
    });
    pop.observe(document.getElementById('fx-layer'), { childList: true, subtree: true });
    const appObs = new MutationObserver(() => {
      const turn = document.querySelector('.pmark')?.textContent || '';
      const cards = document.querySelectorAll('.hand .card').length;
      const key = turn + '|' + cards;
      if (key === window.__orderKey) return;
      window.__orderKey = key;
      rec('render', key);
    });
    // 同屏战斗更新改为原地合并（只改文字/属性），所以三类变更都要观察才能抓到回合刷新时刻。
    appObs.observe(document.getElementById('app'), { childList: true, characterData: true, attributes: true, subtree: true });
    const scale = a.fxScale;
    a.fxScale = 0.5;
    const turnBefore = b.turn;
    rec('act', 'endTurn');
    a.endTurn();
    await until(() => !a.busy);
    rec('act', 'idle');
    await wait(500);
    a.fxScale = scale;
    pop.disconnect();
    appObs.disconnect();
    const nextTurn = '第 ' + (turnBefore + 1) + ' 回合';
    const nextRender = events.find((e) => e.kind === 'render' && e.text.startsWith(nextTurn));
    const popups = events.filter((e) => e.kind === 'popup');
    const lastPopup = popups[popups.length - 1];
    return {
      leftover: b.fx.length,
      busy: a.busy,
      renderAt: nextRender ? nextRender.t : null,
      lastPopupAt: lastPopup ? lastPopup.t : null,
      lastPopup: lastPopup ? lastPopup.text : '',
      enemyMoves: popups.filter((e) => e.text.includes('popup enemy')).length,
    };
  })()`);
  if (!orderTest.skipped) {
    if (orderTest.leftover !== 0) fail(`结束回合后残留 ${orderTest.leftover} 条特效（会在下一张牌时重播敌方动画）`);
    if (orderTest.busy) fail('结束回合后仍处于播放状态');
    if (orderTest.renderAt != null && orderTest.enemyMoves < 1) fail('结束回合没有播放敌方出手动画');
    if (orderTest.renderAt != null && orderTest.lastPopupAt != null && orderTest.renderAt <= orderTest.lastPopupAt) {
      fail(`下一回合在敌方行动动画播完前就抽了牌：render=${orderTest.renderAt}ms，最后飘字=${orderTest.lastPopupAt}ms ${orderTest.lastPopup}`);
    }
  }

  // 4. 打完这场 → 经费奖励 → 整备
  const afterFight = await evaluate('window.__t.playBattle()');
  await wait(300);
  await shot('06-reward');
  if (afterFight.screen !== 'reward' && afterFight.screen !== 'end') fail(`战斗结束后界面异常：${JSON.stringify(afterFight)}`);
  if (afterFight.budget <= 0) fail('战斗后应获得经费');

  const rewardTest = await evaluate(`(() => {
    const a = window.__app;
    a.finishReward();
    a.showUpgrade();
    return { screen: a.screen, budget: a.run.budget };
  })()`);
  await wait(200);
  await shot('07-upgrade');
  if (rewardTest.screen !== 'upgrade') fail('奖励后未进入整备');

  const upgradeTest = await evaluate(`(() => {
    const a = window.__app;
    a.run.budget = 999;
    const before = a.run.vehicleUp.fuel;
    a.buyUpgrade('vehicle', 'fuel');
    const after = a.run.vehicleUp.fuel;
    a.buyUpgrade('human', 'aim');
    return { before, after, fuelMax: a.run.fuelMax, aim: a.run.humanUp.aim, crit: a.run.critChance, screen: a.screen };
  })()`);
  await wait(200);
  await shot('08-upgrade-bought');
  if (upgradeTest.after !== upgradeTest.before + 1) fail('燃油强化未生效');
  if (upgradeTest.fuelMax !== 4) fail(`燃油强化后续航应为 4，实际 ${upgradeTest.fuelMax}`);
  if (upgradeTest.crit !== 30) fail(`瞄准 1 级后暴击应为 30，实际 ${upgradeTest.crit}`);

  await evaluate(`(() => { window.__app.finishUpgrade(); return true; })()`);
  await wait(200);

  // 5. 走几个节点
  const visited = [];
  for (let i = 0; i < 6; i++) {
    const s = await evaluate(`(() => {
      const a = window.__app;
      if (a.screen === 'battle') return 'battle';
      if (a.screen === 'map') {
        const n = a.run.availableNodes();
        if (!n.length) return 'no-node';
        a.enterNode(n[0]);
        return a.screen;
      }
      return a.screen;
    })()`);
    visited.push(s);
    if (s === 'battle') {
      await evaluate('window.__t.playBattle()');
      await wait(120);
      await evaluate('window.__t.handleScreen()');
      await wait(80);
    } else if (s === 'end' || s === 'no-node') break;
    else {
      await wait(100);
      await evaluate('window.__t.handleScreen()');
      await wait(80);
    }
  }
  const mid = await evaluate(`(() => { const a = window.__app; return { screen: a.screen, floors: a.run.stats.floors, battles: a.run.stats.battles, hp: a.run.vehicleHp, budget: a.run.budget, bonds: a.run.bonds.length }; })()`);

  // 6. 存档 / 继续
  const saveTest = await evaluate(`(() => {
    const a = window.__app;
    a.battle = null;
    a.save();
    const meta = a.loadSaveMeta();
    const budget = a.run.budget;
    const hp = a.run.vehicleHp;
    a.run = null;
    a.screen = 'menu';
    a.render();
    a.continueRun();
    return { meta: !!meta, screen: a.screen, budget, loadedBudget: a.run.budget, hp, loadedHp: a.run.vehicleHp, act: a.run.actIndex };
  })()`);
  await wait(150);
  if (!saveTest.meta || saveTest.screen !== 'map' || saveTest.loadedBudget !== saveTest.budget || saveTest.loadedHp !== saveTest.hp) {
    fail(`存档/读档异常：${JSON.stringify(saveTest)}`);
  }

  // 6b. 在地图打开卡组再取消，地图不能先跳回顶部再平滑拉回当前节点
  const mapScrollTest = await evaluate(`(async () => {
    const a = window.__app;
    if (a.screen !== 'map') return { ok: false, reason: 'not-map' };
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const sc = document.querySelector('.map-scroll');
    if (!sc) return { ok: false, reason: 'no-map-scroller' };
    const curEl = document.querySelector('.node.current') || document.querySelector('.node.reachable');
    const curY = curEl ? Number.parseFloat(curEl.style.top) || 0 : 0;
    const max = Math.max(0, sc.scrollHeight - sc.clientHeight);
    if (max <= 1) return { ok: true, skipped: 'map-not-scrollable' };
    const auto = Math.min(max, Math.max(0, curY - sc.clientHeight * 0.62));
    const desired = Math.max(0, Math.min(max, auto > 80 ? auto - 120 : auto + 120));
    const oldBehavior = sc.style.scrollBehavior;
    sc.style.scrollBehavior = 'auto';
    sc.scrollTop = desired;
    sc.style.scrollBehavior = oldBehavior;
    await frame();
    const before = sc.scrollTop;
    a.showDeck();
    await frame();
    const modalOpen = !!a.modal;
    const during = document.querySelector('.map-scroll')?.scrollTop;
    document.querySelector('.modal-close')?.click();
    await frame();
    const after = document.querySelector('.map-scroll')?.scrollTop;
    return {
      ok:
        modalOpen &&
        Math.abs(desired - auto) > 1 &&
        Math.abs(before - desired) < 1 &&
        Math.abs(during - before) < 1 &&
        Math.abs(after - before) < 1,
      desired, before, during, after, auto,
    };
  })()`);
  console.log('地图滚动:', JSON.stringify(mapScrollTest));
  if (!mapScrollTest.ok) fail(`打开/取消卡组后地图滚动位置发生变化：${JSON.stringify(mapScrollTest)}`);

  // 7. 道中机体被击毁：变身胜利 → 挥手回队（每局一次）补到 50% 耐久
  const forcedTest = await evaluate(`(async () => {
    const a = window.__app;
    a.pendingProtagonist = 'daigo';
    a.chooseBond('rena');
    await new Promise((r) => setTimeout(r, 120));
    a.enterNode(a.run.availableNodes()[0]);
    await new Promise((r) => setTimeout(r, 300));
    const b = a.battle;
    if (!b) return { ok: false, reason: 'no-battle' };
    b.v.hp = 1;
    b.dealDamage(b.v, 999, { attack: true, attacker: b.aliveEnemies()[0] });
    b.takeFx();
    b.endTurn();
    b.takeFx();
    const phase = b.phase;
    const forced = b.forcedTransform;
    for (const e of b.aliveEnemies()) b.dealDamage(e, 99999, { attack: true, attacker: b.tiga });
    const won = b.phase;
    a.afterBattle();
    const rescueScreen = a.screen;
    const screenEl = document.querySelector('.screen');
    const rescueDom = {
      className: screenEl ? screenEl.className : '',
      title: document.querySelector('.rescue-title')?.textContent || '',
      hasReturn: !!document.querySelector('.rescue-return'),
      hasWithdraw: !!document.querySelector('.rescue-withdraw'),
      unknown: screenEl ? screenEl.innerText.includes('未知界面') : true,
    };
    // DOM回归：次数用尽时按钮真的disabled且文案说明只能脱离（不改业务状态，渲染后恢复）。
    const realCount = a.run.rescueCount, realUsed = a.run.rescueUsed;
    a.run.rescueCount = a.run.rescueLimit; a.run.rescueUsed = true; a.render();
    const exhaustedDom = {
      screenStillRescue: a.screen === 'rescue',
      hasReturn: !!document.querySelector('.rescue-return'),
      hasWithdraw: !!document.querySelector('.rescue-withdraw'),
      returnDisabled: !!document.querySelector('.rescue-return')?.disabled,
      withdrawDisabled: !!document.querySelector('.rescue-withdraw')?.disabled,
      returnDisabledClass: !!document.querySelector('.rescue-return')?.classList.contains('disabled'),
      note: document.querySelector('.rescue-note')?.textContent || '',
      unknown: !!document.querySelector('.screen')?.innerText.includes('未知界面'),
    };
    a.run.rescueCount = realCount; a.run.rescueUsed = realUsed; a.render();
    const maxHp = a.run.vehicleMaxHp;
    // 用真实DOM点击，不用直接调用resolveRescue代替UI验证。
    document.querySelector('.rescue-return')?.click();
    const hpAfterReturn = a.run.vehicleHp;
    const afterScreen = a.screen;
    const secondReturn = a.run.returnToTeam();
    return {
      ok: true,
      phase,
      forced,
      won,
      rescueScreen,
      rescueDom,
      exhaustedDom,
      maxHp,
      hpAfterReturn,
      afterScreen,
      secondReturn,
      rescueUsed: a.run.rescueUsed,
      rewardHasMapButton: [...document.querySelectorAll('.reward-actions button')].some((x) => x.innerText.includes('返回地图')),
    };
  })()`);
  await wait(350);
  await shot('09-forced-rescue');
  if (
    !forcedTest.ok ||
    !forcedTest.forced ||
    forcedTest.phase !== 'tiga' ||
    forcedTest.won !== 'won' ||
    forcedTest.rescueScreen !== 'rescue'
  ) {
    fail(`道中变身胜利后应进入回队 / 脱离选择：${JSON.stringify(forcedTest)}`);
  }
  if (
    !forcedTest.rescueDom ||
    forcedTest.rescueDom.unknown ||
    !forcedTest.rescueDom.className.includes('rescue-screen') ||
    forcedTest.rescueDom.title !== '光未熄灭' ||
    !forcedTest.rescueDom.hasReturn ||
    !forcedTest.rescueDom.hasWithdraw
  ) {
    fail(`救援屏 DOM 回归：不应出现未知界面，必须有标题与回队/脱离两按钮：${JSON.stringify(forcedTest.rescueDom)}`);
  }
  if (
    !forcedTest.exhaustedDom?.screenStillRescue ||
    !forcedTest.exhaustedDom.hasReturn ||
    !forcedTest.exhaustedDom.hasWithdraw ||
    !forcedTest.exhaustedDom.returnDisabled ||
    !forcedTest.exhaustedDom.returnDisabledClass ||
    forcedTest.exhaustedDom.withdrawDisabled ||
    forcedTest.exhaustedDom.unknown ||
    !forcedTest.exhaustedDom.note.includes('回队机会已用完') ||
    !forcedTest.exhaustedDom.note.includes('只能脱离剧本')
  ) {
    fail(`救援屏次数用尽 DOM 回归：回队应disabled且有说明、脱离仍可用、仍非未知界面：${JSON.stringify(forcedTest.exhaustedDom)}`);
  }
  if (
    forcedTest.afterScreen !== 'reward' ||
    forcedTest.hpAfterReturn !== Math.ceil(forcedTest.maxHp / 2) ||
    !forcedTest.rescueUsed ||
    forcedTest.secondReturn !== false
  ) {
    fail(`挥手回队应恢复 50% 上限耐久且每局一次：${JSON.stringify(forcedTest)}`);
  }
  if (!forcedTest.rewardHasMapButton) fail('挥手回队进入reward后应有可继续的「返回地图」入口');

  // 8. 最终战：迪迦形态
  const finalState = await evaluate(`(() => {
    const a = window.__app;
    a.demo('final');
    const b = a.battle;
    return { screen: a.screen, phase: b ? b.phase : null, form: b && b.tiga ? b.tiga.form : null, hp: b && b.tiga ? b.tiga.hp : 0, turns: b && b.tiga ? b.tiga.turnsLeft : 0, hand: b ? b.piles.hand.length : 0 };
  })()`);
  await wait(500);
  await shot('09-final-tiga');
  if (finalState.phase !== 'tiga') fail(`最终战未进入迪迦阶段：${JSON.stringify(finalState)}`);
  if (finalState.form !== 'multi') fail('迪迦初始形态应为复合型');
  if (finalState.hand !== 4) fail(`迪迦手牌应为 4 张，实际 ${finalState.hand}`);

  const formTest = await evaluate(`(() => {
    const a = window.__app;
    const b = a.battle;
    b.fxScale = 0.05;
    b.piles.hand = [
      { uid: 'smoke1', id: 't_zepellion', mode: 'tiga' },
      { uid: 'smoke2', id: 't_form_sky', mode: 'tiga' },
    ];
    b.tiga.energy = 3;
    const res = b.playCard(1, null);
    return { ok: res.ok, form: b.tiga.form, hand: b.piles.hand.map(c => c.id) };
  })()`);
  await wait(300);
  await shot('10-final-sky');
  if (!formTest.ok) fail('形态切换卡无法使用');
  if (formTest.form !== 'sky') fail('形态未切换为空中型');
  if (formTest.hand.length !== 4) fail('空中型手牌数量不正确');

  // 9. 自选人间体：进剧本后「羁绊一览」必须能看到开局选好的羁绊（曾因按主角过滤而整页空白）
  const customBondTest = await evaluate(`(() => {
    const a = window.__app;
    a.startNewRun();
    const s = (a.db.scenarios || []).find((x) => x.enabled !== false);
    a.chooseScenario(s.id);
    a.chooseDifficulty((s.difficulties || [])[0].id);
    a.chooseProtagonist('custom');
    a.confirmCustomHost();
    for (const b of a.db.bondList.slice(0, 2)) a.toggleBond(b.id);
    const draft = a.bondDraft.slice();
    a.startBondRun();
    a.showBonds();
    const cards = [...document.querySelectorAll('.modal .bond-card')];
    const owned = cards.filter((c) => c.classList.contains('owned'));
    const bondPanel = [...document.querySelectorAll('.map-side .side-panel')].find((x) =>
      (x.querySelector('.side-title')?.textContent || '').startsWith('羁绊')
    );
    const out = {
      screen: a.screen,
      draft,
      bonds: a.run ? a.run.bonds.slice() : [],
      maxBonds: a.run ? a.run.maxBonds : 0,
      cards: cards.length,
      poolSize: a.run ? a.run.bondPool.length : -1,
      owned: owned.length,
      badges: owned.filter((c) => c.querySelector('.bond-owned')).length,
      ownedFirst: cards.length ? cards[0].classList.contains('owned') : false,
      head: document.querySelector('.modal .bond-view-head')?.textContent || '',
      mapCount: bondPanel?.querySelector('.count')?.textContent || '',
    };
    a.modal = null;
    a.render();
    return out;
  })()`);
  if (customBondTest.screen !== 'map') fail(`自选人间体未进入地图：${JSON.stringify(customBondTest)}`);
  if (customBondTest.bonds.length !== customBondTest.draft.length) {
    fail(`自选人间体的开局羁绊没有带进对局：${JSON.stringify(customBondTest)}`);
  }
  if (customBondTest.cards !== customBondTest.poolSize) {
    fail(`自选人间体的羁绊一览应列出全部羁绊池 ${customBondTest.poolSize} 张，实际 ${customBondTest.cards}：${JSON.stringify(customBondTest)}`);
  }
  if (customBondTest.owned !== customBondTest.bonds.length || customBondTest.badges !== customBondTest.bonds.length || !customBondTest.ownedFirst) {
    fail(`自选人间体的羁绊一览没有显示已选择的羁绊：${JSON.stringify(customBondTest)}`);
  }
  if (customBondTest.mapCount !== `${customBondTest.bonds.length} / ${customBondTest.maxBonds}`) {
    fail(`地图羁绊计数应为「已选 / 上限」：${JSON.stringify(customBondTest)}`);
  }

  // 10. 新机体界面：弹头模式切换与银鲨炮充能进度
  const warheadUi = await evaluate(`(async () => {
    const { Run } = await import('/js/core/run.js');
    const { Battle } = await import('/js/core/battle.js');
    const { Rng } = await import('/js/core/rng.js');
    const a = window.__app;
    a.busy = false;
    a.selected = -1;
    a.drag = null;
    a.modal = null;
    a.fxScale = 0.05;
    const normal = a.db.encounters.find((e) => e.kind === 'normal');
    a.run = new Run(a.db, 901, { protagonist: 'go_hideki', mechId: 'mat_airo_space', passives: [], bonds: [] });
    a.battle = new Battle({ run: a.run, encounter: normal, db: a.db, rng: new Rng(901) });
    a.battle.start();
    a.battle.takeFx();
    a.screen = 'battle';
    a.render();
    const before = {
      head: document.querySelector('.assist-extra .assist-extra-head b')?.textContent || '',
      buttons: [...document.querySelectorAll('.warhead-modes button')].map((b) => ({ text: b.textContent, disabled: b.disabled })),
    };
    const burn = [...document.querySelectorAll('.warhead-modes button')].find((b) => b.textContent.includes('燃烧弹'));
    burn?.click();
    await new Promise((r) => setTimeout(r, 500));
    const afterSwitch = {
      mode: a.battle.warheadMode,
      energy: a.battle.v.energy,
      head: document.querySelector('.assist-extra .assist-extra-head b')?.textContent || '',
    };
    a.battle.piles.hand = Array.from({ length: 5 }, (_, i) => ({ uid: 'ui-warhead' + i, id: 'warhead', mode: 'vehicle' }));
    a.busy = false;
    a.render();
    const cardText = document.querySelector('.hand .card .ctext')?.textContent || '';
    const clickable = [...document.querySelectorAll('.warhead-modes button')].map((button) => {
      const r = button.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return hit === button || button.contains(hit);
    });
    return { before, afterSwitch, cardText, clickable };
  })()`);
  await wait(250);
  await shot('12-warhead-assist');

  const eagleUi = await evaluate(`(async () => {
    const { Run } = await import('/js/core/run.js');
    const { Battle } = await import('/js/core/battle.js');
    const { Rng } = await import('/js/core/rng.js');
    const a = window.__app;

    a.busy = false;
    a.selected = -1;
    a.drag = null;
    a.modal = null;
    const normal = a.db.encounters.find((e) => e.kind === 'normal');
    a.run = new Run(a.db, 902, { protagonist: 'hokuto_minami', mechId: 'tac_eagle', passives: [], bonds: [] });
    a.battle = new Battle({ run: a.run, encounter: normal, db: a.db, rng: new Rng(902) });
    a.battle.start();
    a.battle.takeFx();
    a.battle.tacEagleCharge = 5;
    a.screen = 'battle';
    a.render();
    const eagle = {
      head: document.querySelector('.assist-extra .assist-extra-head')?.textContent || '',
      pips: document.querySelectorAll('.charge-pips i.on').length,
    };
    return eagle;
  })()`);
  await wait(250);
  await shot('13-eagle-assist');
  if (warheadUi.before.head !== '未加装') fail(`宇宙爱罗号初始弹头模式应为未加装：${JSON.stringify(warheadUi)}`);
  if (warheadUi.before.buttons.length !== 3) fail(`弹头加装应有 3 个按钮：${JSON.stringify(warheadUi)}`);
  if (warheadUi.afterSwitch.mode !== 'burn') fail(`点击燃烧弹加装后模式未切换：${JSON.stringify(warheadUi)}`);
  if (!warheadUi.afterSwitch.head.includes('燃烧弹')) fail(`当前弹头模式未刷新：${JSON.stringify(warheadUi)}`);
  if (!warheadUi.cardText.includes('当前弹头「燃烧弹」')) fail(`加装弹头卡面描述未实时刷新：${JSON.stringify(warheadUi)}`);
  if (!warheadUi.clickable.every(Boolean)) fail(`满手牌时弹头按钮被遮挡：${JSON.stringify(warheadUi)}`);
  if (!eagleUi.head.includes('银鲨炮充能') || !eagleUi.head.includes('5 / 6') || eagleUi.pips !== 5) {
    fail(`鹰号银鲨炮充能进度显示不正确：${JSON.stringify(eagleUi)}`);
  }

  const mac2Ui = await evaluate(`(async () => {
    const { Run } = await import('/js/core/run.js');
    const { Battle } = await import('/js/core/battle.js');
    const { Rng } = await import('/js/core/rng.js');
    const a = window.__app;
    a.busy = false;
    a.selected = -1;
    a.drag = null;
    a.modal = null;
    a.fxScale = 0.05;
    const normal = a.db.encounters.find((e) => e.kind === 'normal');
    a.run = new Run(a.db, 903, { protagonist: 'ohtori_gen', mechId: 'mac_2', passives: [], bonds: [] });
    a.battle = new Battle({ run: a.run, encounter: normal, db: a.db, rng: new Rng(903) });
    a.battle.start();
    a.battle.takeFx();
    a.battle.piles.hand = [{ uid: 'mac2-ui-lm', id: 'mac2_laser_missile', mode: 'vehicle' }];
    a.screen = 'battle';
    a.render();
    const before = {
      panel: document.querySelector('.assist-extra')?.textContent || '',
      hand: [...document.querySelectorAll('.hand .card .cname')].map((el) => el.textContent),
      frole: document.querySelector('.frole')?.textContent || '',
    };
    a.battle.switchMac2Form('separated');
    a.render();
    const after = {
      panel: document.querySelector('.assist-extra')?.textContent || '',
      hand: [...document.querySelectorAll('.hand .card .cname')].map((el) => el.textContent),
    };
    return { before, after };
  })()`);

  const mac1Ui = await evaluate(`(async () => {
    const { Run } = await import('/js/core/run.js');
    const { Battle } = await import('/js/core/battle.js');
    const { Rng } = await import('/js/core/rng.js');
    const a = window.__app;
    a.busy = false;
    a.selected = -1;
    a.drag = null;
    a.modal = null;
    const normal = a.db.encounters.find((e) => e.kind === 'normal');
    a.run = new Run(a.db, 904, { protagonist: 'ohtori_gen', mechId: 'mac_1', passives: [], bonds: [] });
    a.battle = new Battle({ run: a.run, encounter: normal, db: a.db, rng: new Rng(904) });
    a.battle.start();
    a.battle.takeFx();
    a.screen = 'battle';
    a.battle.fuel = 1;
    a.battle.v.energy = 99;
    a.battle.piles.hand = [{ uid: 'mac1-ui-engine', id: 'photon_engine', mode: 'vehicle' }];
    a.render();
    const minFuelBlocked = document.querySelector('.hand .card')?.classList.contains('disabled') || false;
    a.battle.fuel = 4;
    a.battle.macUraniumLoaded = true;
    a.battle.piles.hand = [{ uid: 'mac1-ui-load', id: 'uranium_load', mode: 'vehicle' }];
    a.render();
    const panel = document.querySelector('.assist-extra')?.textContent || '';
    return { minFuelBlocked, panel };
  })()`);

  if (!mac2Ui.before.panel.includes('合体') || !mac2Ui.before.panel.includes('MAC直升机道具运输')) {
    fail(`麦基二号合体形态面板不正确：${JSON.stringify(mac2Ui)}`);
  }
  if (!mac2Ui.before.frole.includes('MAC')) fail(`麦基二号机体标签应显示 MAC：${JSON.stringify(mac2Ui)}`);
  if (!mac2Ui.before.hand.includes('激光导弹连发')) {
    fail(`麦基二号合体形态卡牌名称不正确：${JSON.stringify(mac2Ui)}`);
  }
  if (!mac2Ui.after.panel.includes('分离') || !mac2Ui.after.panel.includes('α号与β号交叉掩护')) {
    fail(`麦基二号分离形态协战未刷新：${JSON.stringify(mac2Ui)}`);
  }
  if (!mac2Ui.after.hand.includes('分离广域打击')) {
    fail(`麦基二号分离后手牌未同步替换：${JSON.stringify(mac2Ui)}`);
  }
  if (!mac1Ui.panel.includes('已装填')) {
    fail(`麦基一号铀燃料装填状态未显示：${JSON.stringify(mac1Ui)}`);
  }
  if (!mac1Ui.minFuelBlocked) fail('光子力引擎燃油不足时卡牌应显示为不可用');

  const kaitoUi = await evaluate(`(async () => {
    const { Run } = await import('/js/core/run.js');
    const { Battle } = await import('/js/core/battle.js');
    const { Rng } = await import('/js/core/rng.js');
    const a = window.__app;
    a.busy = false;
    a.selected = -1;
    a.drag = null;
    a.modal = null;
    a.fxScale = 0.05;
    const normal = a.db.encounters.find((e) => e.kind === 'normal');
    a.run = new Run(a.db, 905, { protagonist: 'toma_kaito', mechId: 'dash_bird1', passives: [], bonds: [] });
    a.battle = new Battle({ run: a.run, encounter: normal, db: a.db, rng: new Rng(905) });
    a.battle.start();
    a.battle.takeFx();
    a.battle.piles.hand = [
      { uid: 'kaito-ui-sw', id: 'dash_melee_switch', mode: 'vehicle' },
      { uid: 'kaito-ui-eb', id: 'dash_energy_burst', mode: 'vehicle' },
    ];
    a.battle.v.energy = 9;
    a.screen = 'battle';
    a.render();
    const read = () => ({
      panel: document.querySelector('.assist-extra')?.textContent || '',
      frole: document.querySelector('.frole')?.textContent || '',
      hand: [...document.querySelectorAll('.hand .card .cname')].map((el) => el.textContent),
    });
    const before = read();
    a.battle.playCard(0);
    a.battle.takeFx();
    a.render();
    const after = read();
    a.battle.kaitoNextAttackBonuses = [{ amount: 3, name: '我们自己也要战斗' }];
    a.render();
    const pending = document.querySelector('.assist-extra .assist-pending')?.textContent || '';
    a.battle.kaitoNextAttackBonuses = [];
    return { before, after, pending, assistId: a.battle.assistId() };
  })()`);

  const kaitoCodex = await evaluate(`(() => {
    const a = window.__app;
    a.openCodex();
    a.codexTab = 'mech';
    a.codexSel = 'dash_bird1';
    a.render();
    const bird = document.querySelector('.codex-detail-inner')?.textContent || '';
    a.codexSel = 'dash_mothership';
    a.render();
    const ship = document.querySelector('.codex-detail-inner')?.textContent || '';
    a.closeCodex();
    return { bird, ship };
  })()`);

  if (
    !kaitoUi.before.frole.includes('DASH') ||
    !kaitoUi.before.panel.includes('默认模式') ||
    !kaitoUi.before.panel.includes('DASH杜卡迪机车援护突进') ||
    !kaitoUi.before.hand.includes('能量波爆击')
  ) {
    fail(`DASH飞鸟1号初始战斗界面不正确：${JSON.stringify(kaitoUi.before)}`);
  }
  if (
    kaitoUi.assistId !== 'dash_bird1_assist_melee' ||
    !kaitoUi.after.panel.includes('近战模式') ||
    !kaitoUi.after.panel.includes('两种模式共用每回合一次') ||
    !kaitoUi.after.hand.includes('切割光线翼片') ||
    kaitoUi.after.hand.includes('能量波爆击')
  ) {
    fail(`DASH飞鸟1号切换近战后界面未刷新：${JSON.stringify(kaitoUi.after)}`);
  }
  if (!kaitoUi.pending.includes('下一张攻击卡 +3') || !kaitoUi.pending.includes('我们自己也要战斗')) {
    fail(`DASH待兑现攻击卡加伤未显示：${JSON.stringify(kaitoUi.pending)}`);
  }
  if (
    !kaitoCodex.bird.includes('近战模式') ||
    !kaitoCodex.bird.includes('默认模式卡槽') ||
    !kaitoCodex.bird.includes('近战模式卡槽') ||
    !kaitoCodex.bird.includes('切割光线翼片') ||
    !kaitoCodex.ship.includes('攻击模式') ||
    !kaitoCodex.ship.includes('最终极限激光炮') ||
    !kaitoCodex.ship.includes('空对空诸神黄昏导弹')
  ) {
    fail(`DASH图鉴未展示双模式协战与两套卡槽：${JSON.stringify({ bird: kaitoCodex.bird.slice(0, 400), ship: kaitoCodex.ship.slice(0, 400) })}`);
  }

  const codexUi = await evaluate(`(() => {
    const a = window.__app;
    a.openCodex();
    a.codexTab = 'mech';
    a.codexSel = 'mac_2';
    a.render();
    const text = document.querySelector('.codex-detail-inner')?.textContent || '';
    a.closeCodex();
    return { text };
  })()`);
  if (
    !codexUi.text.includes('MAC直升机道具运输') ||
    !codexUi.text.includes('α号与β号交叉掩护') ||
    !codexUi.text.includes('分离机动与合体机动互相替换')
  ) {
    fail(`麦基二号图鉴未展示双形态协战与切换规则：${JSON.stringify(codexUi)}`);
  }

  // 角色图鉴立绘：盖亚&阿古茹、罗索&布鲁、哥莫拉
  const characterCodexUi = await evaluate(`(async () => {
    const a = window.__app;
    const read = () => ({
      text: document.querySelector('.codex-detail-inner')?.textContent || '',
      src: document.querySelector('.codex-hero-art')?.getAttribute('src') || '',
      title: document.querySelector('.codex-hero-name')?.textContent || '',
    });
    a.openCodex();
    a.codexTab = 'ultra';
    a.codexSel = '盖亚奥特曼/阿古茹奥特曼';
    a.render();
    await new Promise((r) => setTimeout(r, 250));
    const gaia = read();
    a.codexSel = '罗索奥特曼/布鲁奥特曼';
    a.render();
    await new Promise((r) => setTimeout(r, 250));
    const rosso = read();
    a.codexSel = '银河奥特曼/维克特利奥特曼';
    a.render();
    await new Promise((r) => setTimeout(r, 250));
    const gingaVictory = read();
    a.codexSel = '哥莫拉';
    a.render();
    await new Promise((r) => setTimeout(r, 250));
    const ultraGomora = read();
    a.codexTab = 'monster';
    a.codexSel = 'gomora';
    a.render();
    await new Promise((r) => setTimeout(r, 250));
    const monsterGomora = read();
    a.closeCodex();
    return { gaia, rosso, gingaVictory, ultraGomora, monsterGomora };
  })()`);

  if (
    characterCodexUi.gaia.src !== 'assets/art/ultra_gaia_agul.png' ||
    !characterCodexUi.gaia.title.includes('盖亚奥特曼/阿古茹奥特曼') ||
    characterCodexUi.rosso.src !== 'assets/art/ultra_rosso_blu.png' ||
    characterCodexUi.gingaVictory.src !== 'assets/art/ultra_ginga_victory_duo.png' ||
    !characterCodexUi.gingaVictory.title.includes('银河奥特曼/维克特利奥特曼') ||
    characterCodexUi.ultraGomora.src !== 'assets/art/gomora.png' ||
    characterCodexUi.monsterGomora.src !== 'assets/art/gomora.png'
  ) {
    fail(`角色图鉴立绘接线不正确：${JSON.stringify(characterCodexUi)}`);
  }

  // 8. 帮助
  await evaluate(`(() => { window.__app.showHelp(); return true; })()`);
  await wait(300);
  await shot('11-help');

  console.log('流程节点:', visited.join(' → '));
  console.log('开局:', JSON.stringify(bond));
  console.log('羁绊一览:', JSON.stringify(bondListTest));
  console.log('自选人间体羁绊:', JSON.stringify(customBondTest));
  console.log('DOM 交互:', JSON.stringify(domTest));
  console.log('动画顺序:', JSON.stringify(orderTest));
  console.log('战斗结算:', JSON.stringify(afterFight));
  console.log('强化:', JSON.stringify(upgradeTest));
  console.log('中途:', JSON.stringify(mid));
  console.log('存档:', JSON.stringify(saveTest));
  console.log('道中变身:', JSON.stringify(forcedTest));
  console.log('最终战:', JSON.stringify(finalState));
  console.log('形态:', JSON.stringify(formTest));
  console.log('DASH界面:', JSON.stringify({
    modeAfterSwitch: kaitoUi.assistId,
    handAfterSwitch: kaitoUi.after.hand,
    pending: kaitoUi.pending,
    codexBirdHasMelee: kaitoCodex.bird.includes('近战模式卡槽'),
    codexShipHasFinalLaser: kaitoCodex.ship.includes('最终极限激光炮'),
  }));
  console.log('角色图鉴:', JSON.stringify({
    gaia: characterCodexUi.gaia.src,
    gaiaTitle: characterCodexUi.gaia.title,
    rosso: characterCodexUi.rosso.src,
    gingaVictory: characterCodexUi.gingaVictory.src,
    gingaTitle: characterCodexUi.gingaVictory.title,
    ultraGomora: characterCodexUi.ultraGomora.src,
    monsterGomora: characterCodexUi.monsterGomora.src,
  }));

  if (!domTest.played) fail('DOM 点击出牌失败');
  if (errors.length || consoleErrors.length) {
    fail('页面运行时报错:\n' + [...errors, ...consoleErrors].join('\n'));
  } else {
    console.log('✔ 无运行时报错');
  }
  if (process.exitCode) console.error('✖ 冒烟测试失败');
  else console.log('✔ 冒烟测试通过');
}

main()
  .catch((err) => {
    console.error('✖ 冒烟测试异常:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await send('Browser.close');
    } catch (e) {}
    try {
      chrome.kill();
    } catch (e) {}
  });
