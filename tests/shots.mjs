// 生成干净的界面截图（CDP 驱动，等待过渡结束、清掉飘字）。
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9334;
const OUT = path.join(root, 'shots');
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
    `--user-data-dir=${path.join(root, '.chrome-shots')}`,
    '--window-size=1600,1000',
    'http://127.0.0.1:17321/?still=1',
  ],
  { stdio: 'ignore' }
);

let ws;
let msgId = 0;
const pending = new Map();

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, (msg) => (msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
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

async function main() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page' && t.url.includes('127.0.0.1:17321'));
      if (page?.webSocketDebuggerUrl) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((res, rej) => {
          ws.onopen = res;
          ws.onerror = rej;
        });
        break;
      }
    } catch (e) {}
    await wait(250);
  }
  if (!ws) throw new Error('无法连接 Chrome');
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  };
  await send('Runtime.enable');
  await send('Page.enable');
  for (let i = 0; i < 50; i++) {
    if (await evaluate('!!(window.__booted && window.__app && window.__app.db)')) break;
    await wait(200);
  }

  const steps = [
    ['01-menu', `window.__app.toMenu()`],
    ['02-protagonist', `window.__app.startNewRun()`],
    ['03-bond', `window.__app.chooseProtagonist('daigo')`],
    ['04-map', `window.__app.demo('map')`],
    ['05-battle', `window.__app.demo('battle')`],
    [
      '06-reward',
      `(() => { const a = window.__app; a.demo('map'); a.run.addBudget(120); a.payload = { reward: { budget: 120, repair: 14 }, node: a.run.currentNode }; a.screen = 'reward'; a.render(); return true; })()`,
    ],
    ['07-upgrade', `window.__app.demo('upgrade')`],
    ['08-event', `window.__app.demo('event')`],
    ['09-final', `window.__app.demo('final')`],
    ['10-end', `window.__app.demo('end')`],
  ];
  for (const [name, code] of steps) {
    await evaluate(code);
    await wait(900);
    await shot(name);
  }

  await evaluate(`(() => { const a = window.__app; a.demo('final'); return true; })()`);
  await wait(600);
  await evaluate(`(() => { const b = window.__app.battle; const i = b.piles.hand.findIndex(c => c.id === 't_form_sky'); b.playCard(i, null); return true; })()`);
  await wait(600);
  await shot('11-final-sky');

  await evaluate(`window.__app.showHelp()`);
  await wait(400);
  await shot('12-help');

  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await evaluate(`(() => { const a = window.__app; a.modal = null; a.demo('battle'); return true; })()`);
  await wait(800);
  await shot('13-battle-1280');
  await send('Emulation.clearDeviceMetricsOverride');

  await send('Browser.close').catch(() => {});
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => {
    try {
      chrome.kill();
    } catch (e) {}
  });
