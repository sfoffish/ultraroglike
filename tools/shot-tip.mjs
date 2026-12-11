import { spawn } from 'node:child_process';
import fs from 'node:fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9341;
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${process.cwd()}\\.chrome-tip`,
    '--window-size=1600,1000',
    'http://127.0.0.1:17321/?still=1&demo=imbalance',
  ],
  { stdio: 'ignore' }
);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
let id = 0;
const pending = new Map();
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, (m) => (m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)));
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;

for (let i = 0; i < 60; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = list.find((t) => t.type === 'page' && t.url.includes('127.0.0.1:17321'));
    if (page) {
      ws = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((r, j) => {
        ws.onopen = r;
        ws.onerror = j;
      });
      break;
    }
  } catch (e) {}
  await wait(200);
}
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
};
await send('Runtime.enable');
await send('Page.enable');
for (let i = 0; i < 40; i++) {
  if (await ev('!!window.__booted')) break;
  await wait(200);
}
await wait(700);

const rect = await ev(`(() => {
  const el = document.querySelector('.chip[data-tip]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, tip: el.getAttribute('data-tip') };
})()`);
console.log('target', JSON.stringify(rect));
if (rect) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rect.x - 6, y: rect.y - 4 });
  await wait(150);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rect.x, y: rect.y });
  await wait(500);
}
const shot = await send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync('shots/status-tip.png', Buffer.from(shot.data, 'base64'));
console.log('saved shots/status-tip.png');
await send('Browser.close').catch(() => {});
chrome.kill();
