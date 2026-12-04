// Browser test: the pre-rendered home screen shows before the data arrives, and taps made meanwhile are honoured.
// Run: node tests/boot-test.cjs   (Playwright + Chromium)
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const DIST=path.resolve(__dirname,'..','dist');let held=[],hold=true;
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=path.join(DIST,u.endsWith('/')?u+'index.html':u);
 const send=()=>fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});r.end(b)});
 if(hold&&u.endsWith('.js')&&!u.endsWith('sw.js'))held.push(send);else send()});
let bad=0;const ok=(n,v)=>{console.log(v?'PASS':'FAIL',n);if(!v)bad++};
srv.listen(0,async()=>{const U=`http://localhost:${srv.address().port}/`;const b=await chromium.launch();
 for(const [lang,word] of [['en','Library'],['zh','病原库'],['ms','Pustaka']]){held=[];hold=true;const ctx=await b.newContext({serviceWorkers:'block'});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(l=>{localStorage.setItem('fw-lang',JSON.stringify(l));localStorage.setItem('fw-theme',JSON.stringify('dark'))},lang);
  p.goto(U).catch(()=>{});await p.waitForFunction(()=>document.querySelector('#main')?.innerHTML.length>500,null,{timeout:10000});
  const pre=await p.evaluate(()=>({booting:document.documentElement.classList.contains('booting'),mode:document.documentElement.dataset.mode,lang:document.documentElement.lang,side:document.querySelector('#sidebar').textContent,tiles:document.querySelectorAll('#main [data-route^="part/"]').length,ready:!!window.FW_READY}));
  ok(lang+': home screen shown before any script loaded',pre.booting&&!pre.ready&&pre.tiles>=7&&pre.side.includes(word));
  ok(lang+': saved dark theme applied before the app',pre.mode==='dark');
  await p.click('#main [data-route="part/leaf"]');ok(lang+': tap remembered while loading',await p.evaluate(()=>location.hash==='#part/leaf'));
  hold=false;held.forEach(f=>f());await p.waitForFunction(()=>window.FW_READY===true,null,{timeout:15000});
  const after=await p.evaluate(()=>({booting:document.documentElement.classList.contains('booting'),leaf:document.querySelector('#main').innerHTML.includes('data-route="part/leaf/')}));
  ok(lang+': app takes over on the tapped page',!after.booting&&after.leaf);ok(lang+': no page errors',!errs.length);await ctx.close()}
 // A tap on the pre-rendered "Share this app" button while loading opens the share section once the app is ready.
 {held=[];hold=true;const ctx=await b.newContext({serviceWorkers:'block'});const p=await ctx.newPage();await p.addInitScript(()=>localStorage.setItem('fw-lang','"en"'));p.goto(U).catch(()=>{});
  await p.waitForSelector('#main [data-share-app]',{timeout:10000});await p.click('#main [data-share-app]');hold=false;held.forEach(f=>f());
  await p.waitForFunction(()=>window.FW_READY&&document.querySelector('#share-app'),null,{timeout:15000});await p.waitForTimeout(300);
  ok('share tap while loading: opens the share section',await p.evaluate(()=>location.hash==='#settings'&&document.querySelector('#share-app').getBoundingClientRect().top<innerHeight));await ctx.close()}
 // First visit: the language picker shows at once; choosing a language fills the home screen in that language.
 held=[];hold=true;const ctx=await b.newContext({serviceWorkers:'block'});const p=await ctx.newPage();p.goto(U).catch(()=>{});
 await p.waitForSelector('#langpick:not([hidden])',{timeout:10000});ok('first visit: language picker shown before scripts',await p.evaluate(()=>!window.FW_READY));
 await p.click('[data-pick-lang="ms"]');const ms=await p.evaluate(()=>({lang:document.documentElement.lang,hidden:document.querySelector('#langpick').hidden,saved:localStorage.getItem('fw-lang')}));
 ok('first visit: choice applied and saved before the app loads',ms.lang==='ms'&&ms.hidden&&ms.saved==='"ms"');
 hold=false;held.forEach(f=>f());await p.waitForFunction(()=>window.FW_READY===true,null,{timeout:15000});
 ok('first visit: app keeps the chosen language, no second picker',await p.evaluate(()=>document.documentElement.lang==='ms'&&document.querySelector('#langpick').hidden));
 await b.close();srv.close();process.exit(bad?1:0)});
