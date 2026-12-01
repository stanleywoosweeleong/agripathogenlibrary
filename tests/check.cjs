const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const elements=new Map(),events={},memory=new Map();const element=s=>{if(!elements.has(s))elements.set(s,{innerHTML:'',textContent:'',style:{},value:'',dataset:{},focus(){},showModal(){this.open=true},close(){this.open=false}});return elements.get(s)};
const context={console,document:{querySelector:element,documentElement:{},addEventListener:(k,v)=>events[k]=v},window:{addEventListener(){},scrollTo(){}},navigator:{onLine:true},location:{hash:''},localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)},setTimeout:()=>1,clearTimeout(){},Intl,Date,crypto:require('node:crypto').webcrypto};vm.createContext(context);for(const f of ['data.js','tropical.js','malaysia.js','app.js'])vm.runInContext(fs.readFileSync(`dist/${f}`,'utf8'),context);
const check=s=>vm.runInContext(s,context);const total=check('DB.length'),summaries=check("DB.filter(d=>d.review==='summary').length");assert.ok(total>=72);assert.equal(check('new Set(DB.map(d=>d.id)).size'),total);assert.ok(summaries>=32);
for(const language of ['en','zh','ms']){check(`lang='${language}';shell()`);assert.ok(element('#main').innerHTML.length>1000);assert.equal(check(`Object.values(T).every(x=>typeof x['${language}']==='string')`),true);assert.equal(check(`DB.every(d=>d.name['${language}'])`),true)}
check("q='疫霉';group=review=''");assert.ok(check("filterRecords().length>0&&filterRecords().every(d=>JSON.stringify([d.sci,d.name]).includes('疫霉'))"));check("q='durian'");assert.ok(check("filterRecords().some(d=>d.id==='p-palmivora')"));check("q='';group='virus'");assert.equal(check('filterRecords().every(d=>d.group===group)'),true);check("group='';review='summary'");assert.equal(check('filterRecords().length'),summaries);check("review='';q='not-a-pathogen'");assert.equal(check('filterRecords().length'),0);check("q=''");
assert.equal(check(`esc('<img src=x onerror=alert(1)>')`),'&lt;img src=x onerror=alert(1)&gt;');assert.equal(check(`validNote({id:'one',location:'A',observation:'test',crop:'rice',date:'2026-12-01'})`),true);assert.equal(check(`validNote({id:'one',location:'A',observation:'test',crop:'my durian block',date:'2026-12-01'})`),true);assert.equal(check(`validNote({id:'one',location:'A',observation:'test',crop:'x'.repeat(81),date:'2026-12-01'})`),false);
for(const route of ['diagnose','library','methods','notes','saved','sources']){check(`route='${route}';shell()`);assert.ok(element('#main').innerHTML.length>100)}
check("openDetail('p-palmivora')");assert.equal(element('#detail').open,true);assert.ok(element('#detail').innerHTML.includes('Phytophthora palmivora'));check("lang='en';openDetail('false-smut')");assert.ok(element('#detail').innerHTML.includes('not a reviewed management guide'));
const manifest=JSON.parse(fs.readFileSync('dist/manifest.webmanifest'));for(const icon of manifest.icons)assert.ok(fs.existsSync('dist/'+icon.src));assert.equal(manifest.display,'standalone');
check("DB.forEach(d=>{if(!SOURCES[d.source]||!GROUPS[d.group]||!d.crops.every(c=>CROPS[c])||!d.symptoms.every(s=>SYMPTOMS[s]))throw Error(d.id)})");

// Citation integrity for the Malaysian expansion: every record and added host carries a URL and a supporting quote.
assert.equal(check("MY_RECORDS.every(r=>/^https:\\/\\//.test(r.source.url)&&r.source.quote.length>10&&(!r.malaysia||/^https:\\/\\//.test(r.malaysia.url)&&r.malaysia.quote.length>10))"),true);
assert.equal(check("MY_HOSTS.every(h=>/^https:\\/\\//.test(h.url)&&h.quote.length>10&&CROPS[h.crop]&&DB.some(d=>d.id===h.record&&d.crops.includes(h.crop)))"),true);
assert.equal(check("MY_RECORDS.every(r=>DB.find(d=>d.id===r.id).review==='summary')"),true);
// Problem-first diagnosis: no crop anywhere in the interface.
check("lang='en';route='diagnose';part=sign='';shell()");
const home=element('#main').innerHTML;assert.ok(home.includes("What's wrong?")&&home.includes('data-part="leaf"'));
assert.ok(!/crop directory|Choose a crop|All crops|data-crop-open/i.test(home));
check("part='leaf';sign='';render()");assert.ok(element('#main').innerHTML.includes('data-sign="spot"'));assert.ok(!element('#main').innerHTML.includes('data-sign="gall"'));
check("sign='spot';render()");const res=element('#main').innerHTML;assert.ok(res.includes('Possible causes'));
assert.equal(check("DB.filter(d=>d.symptoms.includes('spot')).length"),(res.match(/data-detail=/g)||[]).length);
const ranked=JSON.parse(check("JSON.stringify(DB.filter(d=>d.symptoms.includes('spot')).sort((a,b)=>rankCause(a)-rankCause(b)).map(rankCause))"));assert.deepEqual(ranked,[...ranked].sort((a,b)=>a-b));
check("part='fruit';sign='';render()");assert.equal(check('sign'),'fruit');
assert.equal(check("Object.values(PARTS).flatMap(p=>p[1]).every(s=>SYMPTOMS[s])"),true);
assert.equal(check("Object.keys(SYMPTOMS).every(s=>Object.values(PARTS).some(p=>p[1].includes(s)))"),true);
assert.equal(check("DB.every(d=>d.symptoms.length>0)"),true,'every record must be reachable from the problem finder');
check("route='library';shell()");assert.ok(!element('#main').innerHTML.includes('id="crop"'));
check("openDetail('coconut-bud-rot')");for(const id of ['p-palmivora','breadfruit-rot'])assert.ok(element('#detail').innerHTML.includes(`data-detail="${id}"`));
check("openDetail('ginger-wilt')");
assert.ok(element('#detail').innerHTML.indexOf('Prevention')<element('#detail').innerHTML.indexOf('What to look for'));
assert.ok(element('#detail').innerHTML.includes('does not eliminate bacteria inside rhizomes'));
for(const language of ['en','zh','ms']){
 assert.equal(check(`DB.filter(d=>d.review==='summary').every(d=>['sign','spread','prevent','action'].every(k=>typeof d[k]?.['${language}']==='string'&&d[k]['${language}'].length>0))`),true);
}
const html=fs.readFileSync('dist/index.html','utf8'),sw=fs.readFileSync('dist/sw.js','utf8');
assert.ok(html.indexOf('data.js')<html.indexOf('tropical.js')&&html.indexOf('tropical.js')<html.indexOf('app.js'));
assert.ok(sw.includes("'./tropical.js'"));
for(const name of fs.readdirSync('dist'))if(fs.statSync('dist/'+name).isFile())assert.equal(fs.readFileSync(name).equals(fs.readFileSync('dist/'+name)),true,`Pages mirror differs: ${name}`);
console.log('PASS: catalogue integrity, all three language dictionaries, search and filters, six page renders, problem-first diagnosis, translated management fields, deployment mirror parity, detail states, HTML escaping, backup record validation, PWA icon assets. Browser/offline behavior requires browser QA.');
