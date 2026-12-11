// 临时校验：图鉴 → 奥特曼页的追击卡触发条件说明
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9335;
const OUT = path.resolve('.tmp');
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
    `--user-data-dir=${path.resolve('.chrome-codex')}`,
    '--window-size=1600,1100',
    'http://127.0.0.1:17321/?still=1',
  ],
  { stdio: 'ignore' }
);

let ws;
let msgId = 0;
const pending = new Map();
const errors = [];
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, (m) => (m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
  return res.result.value;
};
const shot = async (name, clip) => {
  const { data } = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
  fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
  console.log('shot', name);
};

async function main() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page' && t.url.includes('127.0.0.1:17321'));
      if (page?.webSocketDebuggerUrl) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
        break;
      }
    } catch (e) {}
    await wait(250);
  }
  if (!ws) throw new Error('无法连接 Chrome');
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails?.exception?.description || 'exception');
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
    }
  };
  await send('Runtime.enable');
  await send('Page.enable');
  for (let i = 0; i < 60; i++) {
    if (await evaluate('!!(window.__booted && window.__app && window.__app.db)')) break;
    await wait(200);
  }
  await evaluate(`(() => { const a = window.__app; a.openCodex(); a.codexTab = 'ultra'; a.codexSel = null; a.render(); return true; })()`);
  await wait(500);

  const data = await evaluate(`(() => {
    const title = document.querySelector('.codex-section h4:last-of-type')?.textContent;
    const rows = [...document.querySelectorAll('.codex-followup')].map((r) => ({
      card: r.querySelector('.cname')?.textContent,
      text: r.querySelector('.codex-followup-info')?.textContent.replace(/\\s+/g, ' ').trim(),
    }));
    return { title, count: rows.length, rows, cards: document.querySelectorAll('.codex-cards .card').length };
  })()`);
  console.log(JSON.stringify(data, null, 2));

  // 截追击区块
  const rect = await evaluate(`(() => {
    const el = document.querySelector('.codex-followups');
    const d = document.querySelector('.codex-detail');
    if (!el || !d) return null;
    d.scrollTop = el.offsetTop - 40;
    const r = el.getBoundingClientRect();
    return { x: Math.max(0, r.left - 8), y: Math.max(0, r.top - 8), width: r.width + 16, height: Math.min(r.height + 16, 900) };
  })()`);
  await wait(300);
  if (rect) await shot('codex-followup', rect);
  await shot('codex-ultra-full');
  console.log('errors:', JSON.stringify(errors));
  await send('Browser.close').catch(() => {});
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => { try { chrome.kill(); } catch (e) {} });
