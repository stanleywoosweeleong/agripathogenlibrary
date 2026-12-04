// Browser test for the findable pages. Run: node tests/pages-test.cjs   (Playwright + Chromium; serves the repo root)
// Without the app: the record page shows the record. With the app installed (service worker active): a record page
// opens the same record in the app, and the A-Z list still opens as a page.
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..');
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.xml':'application/xml'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]).replace(/^\/app/,'');let f=path.join(ROOT,u);if(u.endsWith('/'))f=path.join(f,'index.html');
 fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});r.end(b)})});
let bad=0;const ok=(n,v)=>{console.log(v?'PASS':'FAIL',n);if(!v)bad++};
srv.listen(0,async()=>{const U=`http://localhost:${srv.address().port}/app/`;const b=await chromium.launch();
 {const ctx=await b.newContext({serviceWorkers:'block'});const p=await ctx.newPage();const errs=[];p.on('response',r=>{if(r.status()>=400)errs.push(r.status()+' '+r.url())});p.on('pageerror',e=>errs.push(e.message));
  await p.goto(U+'d/en/p-palmivora/');ok('no app: record page shows the record',(await p.textContent('h1')).includes('Phytophthora palmivora')&&p.url().endsWith('/d/en/p-palmivora/'));
  ok('no app: page assets load, no errors',!errs.length);
  await p.goto(U+'d/zh/');ok('no app: Chinese A-Z list',(await p.locator('.sp-list a').count())>=200);await ctx.close()}
 {const ctx=await b.newContext();const p=await ctx.newPage();await p.goto(U);await p.waitForFunction(()=>window.FW_READY);await p.click('[data-pick-lang="en"]');   // someone who has the app has chosen a language
  
  await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(async()=>{const k=await caches.keys();for(const n of k){const c=await caches.open(n);if(await c.match('./app.js'))return true}return false},null,{timeout:20000});
  await p.goto(U+'d/en/p-palmivora/');await p.waitForFunction(()=>window.FW_READY&&document.querySelector('#detail')?.open,null,{timeout:15000}).catch(()=>{});
  ok('with app: record page opens the record in the app',p.url().endsWith('#pathogen/p-palmivora')&&await p.evaluate(()=>document.querySelector('#detail').open&&document.querySelector('#detail-title').textContent.includes('Phytophthora palmivora')));
  await p.goto(U+'d/zh/p-palmivora/');await p.waitForFunction(()=>window.FW_READY&&document.querySelector('#detail')?.open,null,{timeout:15000}).catch(()=>{});
  ok('with app: a Chinese page opens the record in Chinese, for this visit only',await p.evaluate(()=>document.documentElement.lang==='zh-Hans'&&!location.search&&JSON.parse(localStorage.getItem('fw-lang'))==='en'));
  await p.goto(U+'d/en/');ok('with app: A-Z list still opens as a page',(await p.locator('.sp-list a').count())>=200);
  await p.click('.sp-list a >> nth=0');await p.waitForFunction(()=>window.FW_READY,null,{timeout:15000}).catch(()=>{});ok('with app: a link on the list opens the record in the app',/#pathogen\//.test(p.url()));
  await ctx.close()}
 await b.close();srv.close();process.exit(bad?1:0)});
