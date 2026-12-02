// Browser test for staged releases. Run: node tests/release-test.cjs dist [old-build-dir ...]  (Playwright + Chromium)
// Covers: a failed file mid-update never mixes releases; "offline ready" only with a complete release;
// upgrades from older builds (given as extra directories) migrate and keep other apps' caches.
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path'),os=require('os');
const [NEW,...OLDS]=process.argv.slice(2).map(p=>path.resolve(p));
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
let ROOT,fail=new Set();
const serve=src=>{ROOT=fs.mkdtempSync(path.join(os.tmpdir(),'fw-rel-'));fs.cpSync(src,ROOT,{recursive:true})};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);if(fail.has(u)){r.writeHead(503);return r.end('ERROR')}const f=path.join(ROOT,u.endsWith('/')?u+'index.html':u);fs.stat(f,(e,s)=>(e||!s.isFile())?(r.writeHead(404),r.end()):(r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream','cache-control':'max-age=600'}),fs.createReadStream(f).pipe(r)))}).listen(0);
const U=()=>`http://localhost:${srv.address().port}/`;let bad=0;const ok=(n,v)=>{console.log(v?'PASS':'FAIL',n);if(!v)bad++};
const edit=(f,fn)=>{const p=path.join(ROOT,f);fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')))};
const settle=ms=>new Promise(r=>setTimeout(r,ms));
async function page(b){const c=await b.newContext();const p=await c.newPage();await p.addInitScript(()=>localStorage.setItem('fw-lang','"en"'));return [c,p]}
const check=p=>p.evaluate(()=>navigator.serviceWorker.ready.then(r=>r.active.postMessage('check')));
const status=p=>p.evaluate(()=>new Promise(res=>{const ch=new MessageChannel();ch.port1.onmessage=e=>res(e.data.complete);navigator.serviceWorker.controller.postMessage('status',[ch.port2])}));
const marker=p=>p.evaluate(()=>[window.__appMark||0,window.__dataMark||0]);
(async()=>{const b=await chromium.launch();
 // 1. A failed file mid-update: nothing switches, no toast, old release intact; once fixed, both files arrive together.
 serve(NEW);let [c,p]=await page(b);await p.goto(U());await p.waitForFunction(()=>navigator.serviceWorker.controller);await settle(1200);
 ok('fresh install: complete release reported',await status(p)===true);
 edit('app.js',s=>s+'\nwindow.__appMark=2;');edit('data.js',s=>s+'\nwindow.__dataMark=2;');fail=new Set(['/data.js']);
 await check(p);await settle(2500);
 ok('data.js fails: no update offered',await p.$eval('#update',e=>e.hidden));
 await p.reload({waitUntil:'load'});await settle(600);
 ok('data.js fails: still the old release, not a mix',JSON.stringify(await marker(p))==='[0,0]');
 ok('…and still reported complete',await status(p)===true);
 fail=new Set();await check(p);await p.waitForSelector('#update:not([hidden])',{timeout:8000}).catch(()=>{});
 ok('fixed: update offered',!(await p.$eval('#update',e=>e.hidden)));
 await Promise.all([p.waitForNavigation(),p.click('#updatego')]);await p.waitForLoadState('load');await settle(800);
 ok('Refresh: new app.js and new data.js together',JSON.stringify(await marker(p))==='[2,2]');
 ok('one release cache kept',(await p.evaluate(async()=>(await caches.keys()).filter(k=>/^fieldwise-r/.test(k)).length))===1);
 await c.setOffline(true);await p.reload().catch(()=>{});await settle(600);ok('offline: app loads',(await p.$$('.part-tile')).length>0);await c.close();
 // 1b. A page stays on the release it loaded from, even if a new release becomes current while it is open.
 serve(NEW);[c,p]=await page(b);await p.goto(U());await p.waitForFunction(()=>navigator.serviceWorker.controller);await settle(1200);
 edit('data.js',s=>s+'\nwindow.__dataMark=3;');await check(p);await p.waitForSelector('#update:not([hidden])',{timeout:8000}).catch(()=>{});
 ok('open page keeps its own release after a switch',(await p.evaluate(()=>fetch('./data.js').then(r=>r.text()).then(t=>t.includes('__dataMark=3'))))===false);
 const p2=await c.newPage();await p2.goto(U());await settle(800);
 ok('a newly opened page gets the new release',await p2.evaluate(()=>fetch('./data.js').then(r=>r.text()).then(t=>t.includes('__dataMark=3'))));
 ok('old release kept while a page still uses it',(await p2.evaluate(async()=>(await caches.keys()).filter(k=>/^fieldwise-r/.test(k)).length))===2);
 await p.close();await check(p2);await settle(1500);
 ok('old release removed once its page is closed',(await p2.evaluate(async()=>(await caches.keys()).filter(k=>/^fieldwise-r/.test(k)).length))===1);
 await c.close();
 // 2. First install with a missing file: no worker takes over, and offline-ready is not claimed.
 serve(NEW);fail=new Set(['/enrich.js']);[c,p]=await page(b);await p.goto(U());await settle(3000);
 ok('incomplete first install: offline-ready not shown',!(await p.evaluate(()=>/ready/i.test(document.querySelector('#connection')?.textContent||''))));
 ok('…and no worker controls the page',!(await p.evaluate(()=>!!navigator.serviceWorker.controller)));
 fail=new Set();await c.close();
 // 3. Upgrades from older builds.
 for(const old of OLDS){const label=path.basename(path.dirname(old));serve(old);[c,p]=await page(b);await p.goto(U());await p.waitForFunction(()=>navigator.serviceWorker.controller);await settle(1500);
  await p.evaluate(()=>caches.open('other-app-v3').then(x=>x.put('/x',new Response('x'))));
  ROOT=fs.mkdtempSync(path.join(os.tmpdir(),'fw-rel-'));fs.cpSync(NEW,ROOT,{recursive:true});
  for(let i=0;i<3;i++){await p.reload({waitUntil:'commit'}).catch(()=>{});await settle(2500)}
  const keys=await p.evaluate(async()=>caches.keys());
  ok(label+': upgraded to one staged release',keys.filter(k=>/^fieldwise-r/.test(k)).length===1&&!keys.some(k=>/^fieldwise-(v\d+|shell)$/.test(k)));
  ok(label+": another app's cache kept",keys.includes('other-app-v3'));
  ok(label+': new code running',await p.evaluate(()=>typeof allCitations==='function'&&typeof hasTerm==='function'));
  await c.close()}
 await b.close();srv.close();process.exit(bad?1:0)})();
