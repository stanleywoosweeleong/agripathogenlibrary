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
 // First launch with a shared link: the language picker comes first, then the record opens.
 {const c2=await b.newContext({...devices['iPhone 13'],serviceWorkers:'block'});const p2=await c2.newPage();p2.on('pageerror',e=>errs.push(String(e)));await p2.goto(U+'#pathogen/fusarium');await settle(500);
  ok('first launch + link: picker shown, record not yet open',await p2.$eval('#langpick',e=>!e.hidden)&&!(await p2.$eval('#detail',d=>d.open)));
  await p2.click('[data-pick-lang=ms]');await settle(400);
  ok('…after choosing a language the record opens',await p2.$eval('#detail',d=>d.open&&d.dataset.id==='fusarium')&&await p2.evaluate(()=>document.documentElement.lang)==='ms');await c2.close()}
 // Record tabs: linked tab/panel semantics and keyboard use.
 p=await page();await p.goto(U+'#pathogen/fusarium');await settle(400);
 ok('tabs linked to panels',await p.evaluate(()=>[...document.querySelectorAll('[role=tab]')].every(t=>{const pn=document.getElementById(t.getAttribute('aria-controls'));return pn&&pn.getAttribute('role')==='tabpanel'&&pn.getAttribute('aria-labelledby')===t.id})&&!!document.querySelector('[role=tablist]').getAttribute('aria-label')));
 await p.focus('#tab-do');await p.keyboard.press('ArrowRight');ok('Right Arrow selects Recognise',await p.evaluate(()=>document.activeElement.id==='tab-rec'&&!document.getElementById('panel-rec').hidden));
 await p.keyboard.press('End');ok('End selects Evidence',await p.evaluate(()=>document.activeElement.id==='tab-ev'));
 await p.keyboard.press('ArrowRight');ok('Right Arrow wraps to What to do',await p.evaluate(()=>document.activeElement.id==='tab-do'));
 await p.keyboard.press('ArrowLeft');ok('Left Arrow wraps to Evidence',await p.evaluate(()=>document.activeElement.id==='tab-ev'));
 await p.keyboard.press('Home');ok('Home selects What to do',await p.evaluate(()=>document.activeElement.id==='tab-do'&&document.querySelectorAll('[role=tab][tabindex="0"]').length===1));
 // Tab boundaries and a shorter header.
 ok('What to look for sits under Recognise, not What to do',await p.evaluate(()=>{const lbl=document.querySelector('#panel-rec h3:not(.print-only)')&&[...document.querySelectorAll('#panel-rec h3')].some(h=>/What to look for/.test(h.textContent));return lbl&&![...document.querySelectorAll('#panel-do h3')].some(h=>/What to look for/.test(h.textContent))}));
 ok('header no longer repeats merged scientific names',await p.evaluate(()=>{const top=document.querySelector('#detail .rec-tabs').previousElementSibling;let n=document.querySelector('#detail h1'),txt='';while(n&&!n.classList?.contains('rec-tabs')){txt+=n.textContent;n=n.nextElementSibling}return !/Tropical Race 4/.test(txt)&&/Tropical Race 4/.test(document.querySelector('#panel-ev').textContent)}));
 // Printing shows every section with headings, and hides tabs and buttons.
 await p.emulateMedia({media:'print'});await p.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));await settle(200);
 ok('print: all three sections visible with headings',await p.evaluate(()=>['do','rec','ev'].every(k=>{const pn=document.getElementById('panel-'+k);return getComputedStyle(pn).display!=='none'&&getComputedStyle(pn.querySelector('.print-only')).display!=='none'})));
 ok('print: recognition and sources included',await p.evaluate(()=>{const v=e=>e&&e.getClientRects().length>0;return v([...document.querySelectorAll('#panel-rec h3')].find(h=>/recognise/i.test(h.textContent)))&&v([...document.querySelectorAll('#panel-ev .source, #panel-ev .cite')][0])}));
 ok('print: collapsed sections opened',await p.evaluate(()=>[...document.querySelectorAll('#detail details')].every(d=>d.open)));
 ok('print: the record is not clipped to a scrolling window',await p.evaluate(()=>{const d=document.querySelector('#detail');const cs=getComputedStyle(d);return cs.overflowY==='visible'&&d.scrollHeight<=d.clientHeight+2}));
 ok('print: tabs and Share hidden',await p.evaluate(()=>['.rec-tabs','#share','#close'].every(s=>getComputedStyle(document.querySelector(s)).display==='none')));
 await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));await p.emulateMedia({media:'screen'});
 ok('after print: page restored',await p.evaluate(()=>!document.querySelector('#detail details.crops-affected').open&&document.getElementById('panel-rec').hidden));
// An invalid link while a record is open closes the record and shows the note.
 p=await page();await p.goto(U+'#pathogen/fusarium');await settle(300);await p.evaluate(()=>{location.hash='pathogen/no-such-thing'});await settle(500);
 ok('invalid link over an open record: record closed, note shown',!(await p.$eval('#detail',d=>d.open))&&/does not match/.test(await p.$eval('#toast',e=>e.textContent)));
 // The record dialog is named by its title; "link copied" is visible above the modal backdrop.
 {const c3=await b.newContext({...devices['iPhone 13'],serviceWorkers:'block',permissions:['clipboard-read','clipboard-write']});const p3=await c3.newPage();p3.on('pageerror',e=>errs.push(String(e)));
  await p3.addInitScript(()=>{localStorage.setItem('fw-lang','"en"');Object.defineProperty(navigator,'share',{value:undefined})});await p3.goto(U+'#pathogen/fusarium');await settle(400);
  ok('record dialog is named by its title',await p3.evaluate(()=>{const d=document.querySelector('#detail');const h=document.getElementById(d.getAttribute('aria-labelledby'));return !!h&&h.textContent===d.querySelector('h1').textContent}));
  await p3.click('#share');await settle(200);
  ok('copy confirmation visible above the open record',await p3.evaluate(()=>{const t=document.querySelector('#toast');const r=t.getBoundingClientRect();const el=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return getComputedStyle(t).display!=='none'&&(el===t||t.contains(el))}));
  // The toast survives opening another record (its content is replaced), and still works for an invalid link.
  const toastShown=()=>p3.evaluate(()=>{const t=document.querySelector('#toast');if(!t)return false;const r=t.getBoundingClientRect();const el=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return getComputedStyle(t).display!=='none'&&(el===t||t.contains(el))});
  await p3.evaluate(()=>{location.hash='pathogen/tswv'});await settle(400);await p3.click('#share');await settle(200);
  ok('copy confirmation still visible after opening another record',await toastShown());
  const before=errs.length;await p3.evaluate(()=>{location.hash='pathogen/%E0%A4%A'});await settle(500);
  ok('…and an invalid link afterwards shows its note and resets the address',await toastShown()&&/does not match/.test(await p3.$eval('#toast',e=>e.textContent))&&await p3.evaluate(()=>location.hash)==='#library'&&errs.length===before);
  // Printing in dark mode uses dark text on white.
  await p3.evaluate(()=>{document.documentElement.dataset.mode='dark'});await p3.emulateMedia({media:'print'});
  ok('dark mode prints dark text on white',await p3.evaluate(()=>['#detail','#detail h1','#detail .sci'].every(sel=>{const cs=getComputedStyle(document.querySelector(sel));const lum=c=>{const [r,g,b]=c.match(/\d+/g).map(Number);return (r+g+b)/3};return lum(cs.color)<110})&&getComputedStyle(document.querySelector('#detail')).backgroundColor==='rgb(255, 255, 255)'));
  await c3.close()}
 // Disease presentations in per-crop sections reach plant-part browsing.
 p=await page();for(const part of ['stem','root']){await p.goto(U+'#part/'+part+'/all');await settle(400);
  ok(`Dickeya listed under ${part} browsing`,(await p.$$eval('.row strong',x=>x.map(e=>e.textContent))).some(n=>/Dickeya/.test(n)))}
 ok('no page errors',errs.length===0);if(errs.length)console.log(errs);
 await b.close();srv.close();process.exit(bad?1:0)})();
