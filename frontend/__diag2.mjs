import { chromium } from '@playwright/test';
let b;
try { b = await chromium.launch({ channel: 'chrome' }); }
catch(e){ console.log('chrome channel failed:', e.message.slice(0,80)); process.exit(3); }
const p=await (await b.newContext()).newPage();
const errs=[];
p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
p.on('console',m=>{ if(m.type()==='error') errs.push('CONSOLE: '+m.text().slice(0,400)); });
await p.goto('http://localhost:3100/login',{waitUntil:'networkidle',timeout:20000}).catch(e=>errs.push('GOTO: '+e.message.slice(0,120)));
await p.waitForTimeout(1500);
const len = await p.evaluate(()=>document.querySelector('#app')?.innerHTML.length ?? -1);
console.log('URL:', p.url(), '| #app len:', len, len===0?'(BLANK)':'');
console.log('--- ERRORS ---'); errs.slice(0,10).forEach(e=>console.log(e));
await b.close();
