import { spawn } from 'node:child_process';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9353;
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${process.cwd()}\\.chrome-mobcheck`,
  '--window-size=390,844', 'http://127.0.0.1:8000/?still=1&demo=cards'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, (m) => m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;
for (let i = 0; i < 60; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = list.find((t) => t.type === 'page' && t.url.includes('127.0.0.1:8000'));
    if (page) { ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); break; }
  } catch (e) {}
  await wait(200);
}
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
await send('Runtime.enable');
for (let i = 0; i < 40; i++) { if (await ev('!!window.__app')) break; await wait(200); }
await wait(600);
const out = await ev(`(async () => {
  const a = window.__app;
  const hand = document.querySelector('.hand');
  const max = hand.scrollWidth - hand.clientWidth;
  hand.scrollLeft = Math.min(120, max);
  hand.dispatchEvent(new Event('scroll'));
  await new Promise(r => requestAnimationFrame(r));
  const before = hand.scrollLeft;
  a.render();
  await new Promise(r => requestAnimationFrame(r));
  await new Promise(r => requestAnimationFrame(r));
  const after = document.querySelector('.hand').scrollLeft;
  const cost = document.querySelector('.card .cost').getBoundingClientRect();
  const card = document.querySelector('.card').getBoundingClientRect();
  return { max, before, after, app: a.handScroll, costInside: cost.top >= card.top && cost.left >= card.left };
})()`);
console.log(JSON.stringify(out));
await send('Browser.close').catch(() => {});
chrome.kill();
