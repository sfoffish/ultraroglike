import { spawn } from 'node:child_process';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9357;
const chrome = spawn(CHROME, ['--headless=new','--disable-gpu','--no-first-run',`--remote-debugging-port=${PORT}`,`--user-data-dir=${process.cwd()}\\.chrome-fight`,'--window-size=390,844','http://127.0.0.1:8000/?still=1&demo=cards'],{stdio:'ignore'});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
let ws,id=0;const pending=new Map();
const send=(method,params={})=>new Promise((res,rej)=>{const i=++id;pending.set(i,m=>m.error?rej(new Error(JSON.stringify(m.error))):res(m.result));ws.send(JSON.stringify({id:i,method,params}));});
const ev=async(expression)=>(await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})).result.value;
for(let i=0;i<60;i++){try{const list=await(await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();const page=list.find(t=>t.type==='page'&&t.url.includes('127.0.0.1:8000'));if(page){ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});break;}}catch(e){}await wait(200);}
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
await send('Runtime.enable');
for(let i=0;i<40;i++){if(await ev('!!(window.__app&&window.__app.db)'))break;await wait(200);}
await wait(500);
const out=await ev(`(()=>{
  const f=document.querySelector('.player-col .fighter');
  const r=f.getBoundingClientRect();
  const kids=[...f.children].map(c=>{const b=c.getBoundingClientRect();return {cls:c.className,h:Math.round(b.height),top:Math.round(b.top-r.top),text:(c.textContent||'').slice(0,20),disp:getComputedStyle(c).display}});
  const fb=f.querySelector('.fbartext');
  return {rect:{h:Math.round(r.height),top:Math.round(r.top)},scrollH:f.scrollHeight,kids,fbDisp:fb?getComputedStyle(fb).display:null};
})()`);
console.log(JSON.stringify(out,null,1));
await send('Browser.close').catch(()=>{});chrome.kill();
