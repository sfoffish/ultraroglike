import { spawn } from 'node:child_process';
import fs from 'node:fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9363;
const chrome = spawn(CHROME, ['--headless=new','--disable-gpu','--hide-scrollbars','--no-first-run',
  `--remote-debugging-port=${PORT}`,`--user-data-dir=${process.cwd()}\\.chrome-prep`,
  '--window-size=1600,1000','http://127.0.0.1:8000/?still=1&demo=cards'],{stdio:'ignore'});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
let ws,msgId=0;const pending=new Map();
const send=(method,params={})=>new Promise((res,rej)=>{const i=++msgId;pending.set(i,m=>m.error?rej(new Error(JSON.stringify(m.error))):res(m.result));ws.send(JSON.stringify({id:i,method,params}));});
const ev=async(expression)=>(await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})).result.value;
for(let i=0;i<60;i++){try{const list=await(await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();const page=list.find(t=>t.type==='page'&&t.url.includes('127.0.0.1:8000'));if(page){ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});break;}}catch(e){}await wait(200);}
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
await send('Runtime.enable');await send('Page.enable');
for(let i=0;i<40;i++){if(await ev('!!(window.__app&&window.__app.db)'))break;await wait(200);}
await wait(500);
await ev(`(()=>{const a=window.__app;const enc=a.db.encounters.find(e=>e.kind==='final');a.payload={node:{type:'boss'},enc};a.screen='finalPrep';a.render();return true;})()`);
await wait(400);
const shot=await send('Page.captureScreenshot',{format:'png'});
fs.writeFileSync('shots/final-prep.png',Buffer.from(shot.data,'base64'));
console.log('saved shots/final-prep.png');
await send('Browser.close').catch(()=>{});chrome.kill();
