// Browser checks for record navigation and filtering. Run: node tests/ui-test.cjs dist   (Playwright + Chromium)
const {chromium,devices}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(process.argv[2]||'dist');
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=path.join(ROOT,u.endsWith('/')?u+'index.html':u);fs.stat(f,(e,s)=>(e||!s.isFile())?(r.writeHead(404),r.end()):(r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'}),fs.createReadStream(f).pipe(r)))}).listen(0);
let bad=0;const ok=(n,v)=>{console.log(v?'PASS':'FAIL',n);if(!v)bad++};const settle=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const U=`http://localhost:${srv.address().port}/`;const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
 const errs=[];const page=async()=>{const p=await c.newPage();p.on('pageerror',e=>errs.push(String(e)));await p.addInitScript(()=>localStorage.setItem('fw-lang','"en"'));return p};
 let p=await page();
 // "Same sickness, different kind of pathogen" leaves the record for that sickness list and stays there.
 await p.goto(U+'#part/leaf');await settle(300);await p.evaluate(()=>{location.hash='pathogen/amaranth-white-rust'});await settle(300);
 await p.click('#detail [data-tab=rec]');await p.click('#detail [data-sick-open]');await settle(700);
 ok('other-kind link opens the sickness list',/^#sick\//.test(await p.evaluate(()=>location.hash)));
 ok('…and the record stays closed',!(await p.$eval('#detail',d=>d.open)));
 // Malformed and unknown record links fall back to the library with a note.
 for(const link of ['%','%E0%A4%A','no-such-pathogen']){p=await page();await p.goto(U+'#pathogen/'+link);await settle(500);
  ok(`#pathogen/${link}: library shown`,(await p.$$('.part-tile')).length===7);
  ok(`#pathogen/${link}: note shown`,/does not match/.test(await p.$eval('#toast',e=>e.textContent)));}
 p=await page();await p.goto(U+'#look/%');await settle(400);ok('#look/% : library shown',(await p.$$('.part-tile')).length===7);
 // "Filter this list" normalises punctuation like the main search.
 p=await page();await p.goto(U+'#part/root/all');await settle(400);
 for(const term of ['root-knot','root knot','(root-knot)']){await p.fill('#listFilter',term);await settle(150);
  ok(`filter "${term}" keeps root-knot nematodes`,(await p.$$eval('.row:not([hidden]) strong',x=>x.map(e=>e.textContent))).some(n=>/root-knot/i.test(n)))}
 await p.goto(U+'#part/leaf/spot');await settle(400);
 for(const term of ['C. gloeosporioides','Colletotrichum spp.']){await p.fill('#listFilter',term);await settle(150);
  ok(`filter "${term}" keeps anthracnose`,(await p.$$eval('.row:not([hidden]) strong',x=>x.map(e=>e.textContent))).some(n=>/Anthracnose/.test(n)))}
 ok('no page errors',errs.length===0);if(errs.length)console.log(errs);
 await b.close();srv.close();process.exit(bad?1:0)})();
