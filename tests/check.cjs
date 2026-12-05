const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const elements=new Map(),events={},memory=new Map();const element=s=>{if(!elements.has(s))elements.set(s,{innerHTML:'',textContent:'',style:{},value:'',dataset:{},focus(){},showModal(){this.open=true},close(){this.open=false}});return elements.get(s)};
const context={console,document:{querySelector:element,documentElement:{},addEventListener:(k,v)=>events[k]=v},window:{addEventListener(){},scrollTo(){}},navigator:{onLine:true},location:{hash:''},localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)},setTimeout:()=>1,clearTimeout(){},Intl,Date,crypto:require('node:crypto').webcrypto};vm.createContext(context);for(const f of ['data.js','tropical.js','malaysia.js','sickness.js','pathogens.js','enrich.js','oncrop.js','chem.js','app.js'])vm.runInContext(require('../scripts/quotes.cjs').restore(f),context);
const check=s=>vm.runInContext(s,context);const total=check('DB.length'),summaries=check("DB.filter(d=>d.review==='summary').length");assert.ok(total>=72);assert.equal(check('new Set(DB.map(d=>d.id)).size'),total);assert.ok(summaries>=32);
for(const language of ['en','zh','ms']){check(`lang='${language}';shell()`);assert.ok(element('#main').innerHTML.length>1000);assert.equal(check(`Object.values(T).every(x=>typeof x['${language}']==='string')`),true);assert.equal(check(`DB.every(d=>d.name['${language}'])`),true)}
check("q='疫霉';group=review=''");assert.ok(check("filterRecords().length>0&&filterRecords().every(d=>JSON.stringify([d.sci,d.name]).includes('疫霉'))"));check("q='durian'");assert.ok(check("filterRecords().some(d=>d.id==='p-palmivora')"));check("q='';group='virus'");assert.equal(check('filterRecords().every(d=>d.group===group)'),true);check("group='';review='summary'");assert.equal(check('filterRecords().length'),summaries);check("review='';q='zqxv-not-a-pathogen'");assert.equal(check('filterRecords().length'),0);check("q=''");
assert.equal(check(`esc('<img src=x onerror=alert(1)>')`),'&lt;img src=x onerror=alert(1)&gt;');
for(const route of ['library','methods','sources','settings']){check(`route='${route}';shell()`);assert.ok(element('#main').innerHTML.length>100)}
check("openDetail('p-palmivora')");assert.equal(element('#detail').open,true);assert.ok(element('#detail').innerHTML.includes('Phytophthora palmivora'));{const cat=check("DB.find(d=>d.review!=='summary')?.id||''");if(cat){check(`lang='en';openDetail('${cat}')`);assert.ok(element('#detail').innerHTML.includes('not a reviewed management guide'))}}
const manifest=JSON.parse(fs.readFileSync('dist/manifest.webmanifest'));
// Chrome resolves the manifest id against the site root, not this folder: a relative id such as './' would give
// every app on stanleywoosweeleong.github.io that does the same one shared identity (and icon).
assert.equal(manifest.id,'/agripathogenlibrary/','manifest id must be this app\'s own absolute path');for(const icon of manifest.icons)assert.ok(fs.existsSync('dist/'+icon.src));assert.equal(manifest.display,'standalone');
check("DB.forEach(d=>{if(!SOURCES[d.source]||!GROUPS[d.group]||!d.crops.every(c=>CROPS[c])||!d.symptoms.every(s=>SYMPTOMS[s]))throw Error(d.id)})");

// Citation integrity for the Malaysian expansion: every record and added host carries a URL and a supporting quote.
assert.equal(check("MY_RECORDS.every(r=>/^https?:\\/\\//.test(r.source.url)&&r.source.quote.length>10&&(!r.malaysia||/^https?:\\/\\//.test(r.malaysia.url)&&r.malaysia.quote.length>10))"),true);
assert.equal(check("MY_HOSTS.every(h=>/^https:\\/\\//.test(h.url)&&h.quote.length>10&&CROPS[h.crop]&&DB.some(d=>d.id===resolveId(h.record)&&d.crops.includes(h.crop)))"),true);
assert.equal(check("MY_RECORDS.every(r=>DB.find(d=>d.id===resolveId(r.id)).review==='summary')"),true);
// Library-first: look up a name you were told, or browse by type of sickness; handling is grouped by pathogen type.
check("lang='en';route='library';q='';sickness='';shell()");
const home=element('#main').innerHTML;assert.ok(['leaf','fruit','flower','stem','root','seedling','whole'].every(p=>home.includes(`data-route="part/${p}"`)),'home shows the plant-part tiles');
check("part='leaf';render()");assert.ok(element('#main').innerHTML.includes('data-route="part/leaf/spot"')&&element('#main').innerHTML.includes('data-route="part/leaf/look"'),'part page shows what-it-looks-like tiles');
check("part='root';sickness='rot';render()");assert.ok(element('#main').innerHTML.includes('data-detail="p-cinnamomi"')&&!element('#main').innerHTML.includes('data-detail="black-sigatoka"'),'part + look filters the list');
check("location.hash='#part/fruit/all';syncRoute()");assert.equal(check("part+'|'+sickness+'|'+route"),'fruit|all|library');check("location.hash='#sick/wilt';syncRoute()");assert.equal(check("part+'|'+sickness"),'|wilt');check("location.hash='';syncRoute();part='';sickness=''");
assert.ok(!/crop directory|Choose a crop|All crops|data-crop-open|data-part=/i.test(home));
assert.equal(check("SICKNESS_ORDER.every(k=>SYMPTOMS[k])"),true);
assert.equal(check("DB.every(d=>d.symptoms.some(s=>SICKNESS_ORDER.includes(s)))"),true,'every record must be reachable from a sickness type');
check("sickness='wilt';render()");const wilt=element('#main').innerHTML;
for(const g of ['fungus','bacterium'])assert.ok(wilt.includes(`id="g-${g}"`));
assert.equal(check("DB.filter(d=>d.symptoms.includes('wilt')).length"),(wilt.match(/data-detail=/g)||[]).length);
assert.ok(check("DB.find(d=>d.id==='downy').symptoms.includes('mildew')"));
// Names farmers hear: Malay, Chinese, old scientific names and accents all find the record.
for(const [term,id] of [['karah','blast'],['稻瘟','blast'],['Sclerotium rolfsii','multiple-southern-blight'],['erwinia','papaya-dieback'],['layu bakteria','bacterial-wilt']]){check(`q=${JSON.stringify(term)};sickness=''`);assert.ok(check(`filterRecords().some(d=>d.id==='${id}')`),term)}
const ranked=JSON.parse(check("q='rot';JSON.stringify(filterRecords().map(d=>((' '+words(t(d.name))+' ').includes(' rot')?0:nameText(d).includes(' rot')?10:nameText(d).includes('rot')?20:(' '+words(cropDiseaseNamesAll(d).join(' | '))+' ').includes(' rot')?30:(' '+words(cropDiseaseNamesAll(d).join(' | '))+' ').includes('rot')?40:50)+rankCause(d)))"));assert.deepEqual(ranked,[...ranked].sort((a,b)=>a-b));
assert.equal(check("q='coffee leaf rust';filterRecords()[0].id"),'coffee-leaf-rust','exact name matches rank first');
assert.ok(check("DB.every(d=>['species','species-complex','genus','disease-complex'].includes(d.type))"),'every record has an explicit type');
assert.equal(check("DB.find(d=>d.id==='chilli-anthracnose').type"),'genus');assert.equal(check("DB.find(d=>d.id==='fusarium').type"),'species-complex');assert.equal(check("DB.find(d=>d.id==='banana-crown-rot').type"),'disease-complex');assert.equal(check("isGroupEntry(DB.find(d=>d.id==='legume-bcmv'))"),false);
check("route='library';shell()");assert.ok(!element('#topbar').innerHTML.includes('id="install"'),'no install button');
check("recent=[];lang='en';openDetail('fusarium');openDetail('pythium');openDetail('fusarium')");assert.equal(check("recent.join(',')"),'fusarium,pythium','recently viewed: newest first, no repeats');
check("route='library';part='';sickness='';q='';shell()");assert.ok(element('#main').innerHTML.includes('class="recent-chip" data-detail="fusarium"'),'home shows recently viewed');check("recent=[]");
check("part='leaf';sickness='spot';render()");{const h=element('#main').innerHTML;assert.ok(h.includes('id="listFilter"'),'long lists have a filter box');const fungi=h.split('id="g-fungus"')[1].split('</details>')[0];const names=[...fungi.matchAll(/<strong>([^<]+)<\/strong>/g)].map(m=>m[1]);assert.deepEqual(names,[...names].sort((a,b)=>a.localeCompare(b,'en')),'rows are A–Z within a group');assert.ok(fungi.includes('class="az"'),'big groups have a letter index')}
check("part='';sickness=''");
// Search normalises punctuation the same way on both sides (regression: 'root-knot' used to find nothing).
for(const [term,id] of [['root-knot','root-knot'],['root knot','root-knot'],['(TR4)','fusarium'],['f. sp. cubense','fusarium'],['C. gloeosporioides','anthracnose'],['Colletotrichum spp.','chilli-anthracnose'],['P. palmivora','p-palmivora'],['X. citri subsp. citri','citrus-canker'],['Ralstonia solanacearum species complex','bacterial-wilt'],['Pythium / Globisporangium','pythium']]){check(`q=${JSON.stringify(term)};sickness=part=''`);assert.ok(check(`filterRecords().some(d=>d.id==='${id}')`),'search: '+term)}
check("q='en'");assert.ok(check('filterRecords().length')<40,'short terms match word starts, not every record');check("q=''");
// Every source URL stored anywhere in the evidence is listed on the Sources page.
assert.equal(check(`(()=>{const all=new Set();const walk=v=>{if(!v||typeof v!=='object')return;if(Array.isArray(v)){if(v.length===2&&typeof v[1]==='string'&&/^https?:/.test(v[1]))all.add(v[1]);v.forEach(walk);return}if(typeof v.url==='string')all.add(v.url);Object.values(v).forEach(walk)};[DB,LOOKALIKES,PLAYBOOKS,SOURCES,METHODS].forEach(walk);const have=new Set(allCitations().map(c=>c.url));return [...all].filter(u=>!have.has(u)).length})()`),0,'Sources page lists every cited URL');
// Records have their own address; old ids resolve through ALIASES.
check("location.hash='#pathogen/tr4';syncRoute()");assert.equal(check("detail.kind+':'+detail.id"),'pathogen:fusarium');
check("location.hash='#look/lookalike-thrips';syncRoute()");assert.equal(check("detail.id"),'lookalike-thrips');
check("location.hash='#pathogen/no-such-thing';syncRoute()");assert.equal(check("detail"),null);check("location.hash='';syncRoute()");
// Merging keeps every member's evidence, tagged with its record.
assert.ok(check("DB.filter(d=>d.malaysiaAll).every(d=>d.malaysiaAll.every(r=>r.record&&r.url))"),'merged Malaysian evidence keeps its record');
assert.ok(check("DB.some(d=>myReports(d).length>1)"),'a merged entry shows every Malaysian report it was given');
// Record pages are split into What to do / Recognise / Evidence, with a share button and a not-a-diagnosis note.
check("lang='en';recTab='do';$('#detail').dataset.id='';openDetail('fusarium')");{const h=element('#detail').innerHTML;
 assert.ok(['do','rec','ev'].every(k=>h.includes(`data-tab="${k}"`)&&h.includes(`data-panel="${k}"`)),'three record tabs');
 const panel=k=>h.split(`data-panel="${k}"`)[1].split('</section>\n<section')[0];
 assert.ok(panel('rec').includes(check("t(T.recogniseH)"))&&panel('ev').includes('UC IPM'),'recognition and sources sit in their tabs');
 assert.ok(h.includes('id="share"')&&h.includes(check("t(T.notDiagnosis)").slice(0,20)),'share button and not-a-diagnosis note')}
// A crop word the pathogen is not yet recorded on does not hide the pathogen; the gap is reported.
check("q='kangkung pythium'");assert.equal(check("filterRecords()[0].id"),'pythium');assert.deepEqual(JSON.parse(check("JSON.stringify(cropGap)")),['kangkung']);
check("q='durian anthracnose'");assert.equal(check("filterRecords()[0].id+'|'+cropGap.length"),'anthracnose|0');check("q='durian zzzz'");assert.equal(check("filterRecords().length"),0);check("q=''");
// Durian is a sourced host of Rhizoctonia solani, with its own guidance, recognition notes and Malaysian report.
assert.ok(check("(()=>{const d=DB.find(x=>x.id==='rhizoctonia');return d.crops.includes('durian')&&d.notes.some(n=>n.crops.includes('durian'))&&(d.recogniseExtra||[]).some(x=>x.record==='durian-rhizoctonia')&&myReports(d).some(r=>/durian/i.test(r.label))&&resolveId('durian-rhizoctonia')==='rhizoctonia'&&!!d.recognise})()"),'durian Rhizoctonia merged without losing the general notes');
for(const term of ['tr4','panama','tropical race 4'])assert.equal(check(`q='${term}';filterRecords()[0].id`),'fusarium',`merged entries stay findable: ${term}`);
check("q='zzqq-not-real';shell()");assert.ok(element('#main').innerHTML.includes('id="cards"'));check("updateCards()");assert.ok(element('#cards').innerHTML.includes('No match in this edition')&&!element('#cards').innerHTML.includes('real disease'));
check("q='';sickness=''");
// Handling guides: every pathogen type has works / does-not-work / confirm points, each cited with a quote, in all three languages.
assert.equal(check("GROUP_ORDER.filter(g=>DB.some(d=>d.group===g)).every(g=>['works','doesNot','confirm'].every(k=>PLAYBOOKS[g]?.[k]?.length>0))"),true);
assert.equal(check("Object.values(PLAYBOOKS).flatMap(p=>Object.values(p).flat()).every(b=>['en','zh','ms'].every(l=>b[l]?.length>10)&&b.sources.length&&b.sources.every(s=>/^https:\\/\\//.test(s.url)&&s.quote.length>10))"),true);
check("lang='en';sickness='wilt';render()");assert.ok(element('#main').innerHTML.includes('data-route="guide/fungus"'),'lists link to the handling guide');
check("location.hash='#guide/fungus';syncRoute();shell()");assert.ok(element('#main').innerHTML.includes('Common advice that does not work'),'guide page shows the playbook');check("location.hash='';syncRoute()");
check("sickness=''");
// Never send growers to DOA or MARDI for help (they may still be cited as sources).
assert.equal(check("JSON.stringify([DB.map(d=>[d.prevent,d.action,d.spread,d.sign,d.recognise,d.tellApart,d.notes]),PLAYBOOKS,T,LOOKALIKES.map(l=>[l.signs,l.tellApart,l.action])])").match(/report (it |suspected cases |outbreaks )?to the Department|agricultural officer|pegawai pertanian|农业官员|农业局|extension advice|crop adviser/gi),null);
check("lang='en';openDetail('bacterial-wilt')");assert.ok(element('#detail').innerHTML.includes('data-sick-open="wilt"'));
check("route='library';shell()");assert.ok(!element('#main').innerHTML.includes('id="crop"'));
// Plant parts: every entry says where it attacks and where signs show (shown on each entry; no filter chips on the home screen).
assert.equal(check("DB.every(d=>d.attacks?.length&&d.shows?.length&&[...d.attacks,...d.shows].every(p=>PLANT_PARTS[p]))"),true,'every entry needs attacks|shows in PART_MAP');
check("lang='en';route='library';q='';sickness='';shell()");assert.ok(!element('#main').innerHTML.includes('data-plant-part'),'no plant-part filter chips');
check("openDetail('p-cinnamomi')");assert.ok(element('#detail').innerHTML.includes(check("t(T.whereLook)")),'entry shows where it attacks');
check("openDetail('fusarium')");assert.ok(element('#detail').innerHTML.includes('cut the stem near the base'));
// No product-registration section: the app does not try to police chemical use.
for(const language of ['en','zh','ms']){check(`lang='${language}';openDetail('p-palmivora')`);assert.ok(!/SISMARP|Before choosing a product|选择产品前|Sebelum memilih produk/.test(element('#detail').innerHTML));check(`route='methods';shell()`);assert.ok(!/SISMARP|Before choosing a product|选择产品前|Sebelum memilih produk/.test(element('#main').innerHTML))}
check("lang='en';route='library'");
// Sources are credited by name; the app never links growers out to other websites.
for(const language of ['en','zh','ms']){check(`lang='${language}'`);for(const r of ['library','methods','sources','settings']){check(`route='${r}';q=sickness=part='';shell()`);assert.ok(!/href="https?:/.test(element('#main').innerHTML.replace(/href="https:\/\/wa\.me\/\?text=[^"]*"/,'')),`external link on ${r}`)}
 for(const id of ['p-palmivora','fusarium','bacterial-wilt','papaya-dieback','pythium']){check(`openDetail('${id}')`);assert.ok(!/href="https?:/.test(element('#detail').innerHTML),`external link in ${id}`)}}
check("lang='en';route='sources';shell()");assert.ok(element('#main').innerHTML.includes('Citations')&&element('#main').innerHTML.includes('cite-url'));
assert.ok(check("allCitations().length")>150);assert.equal(check("allCitations().filter(c=>/extension reference/i.test(c.label)).length"),0,'every credit must name its publisher');check("openDetail('fusarium')");assert.ok(element('#detail').innerHTML.includes('UC IPM'));check("route='library'");
// Prevention page: plain language, no repeated library button, no kill-time notice.
check("lang='en';route='methods';shell()");{const m=element('#main').innerHTML;assert.ok(!m.includes('data-route="library"')&&!/kill time|灭杀时间|masa bunuh/.test(m)&&m.includes('Hot-water seed treatment')&&m.includes('Only the seeds listed')&&m.includes('Do not hot-water treat')&&m.includes('peas, beans, cucumber'))}
assert.equal(check("METHODS.every(m=>SOURCES[m.source])"),true);check("route='library'");
// Round 4: recognise / tell-apart sections, local names and not-a-disease look-alikes; every item cites its source.
assert.equal(check("ENRICH.every(e=>(!e.recognise||e.sources.length&&e.sources.every(x=>/^https?:/.test(x.url)&&x.quote.length>10))&&(e.localNames||[]).every(n=>n.source.quote.length>5)&&(e.hostAdditions||[]).every(h=>CROPS[h.crop]&&h.quote.length>10))"),true);
assert.equal(check("LOOKALIKES.every(l=>LOOK_KINDS[l.kind]&&l.sources.length&&l.symptoms.every(x=>SYMPTOMS[x])&&l.shows.every(p=>PLANT_PARTS[p]))"),true);
check(`LOOKALIKES.push({id:'t-look',kind:'mite',name:L('Test mite damage','测试螨害','Ujian hama'),crops:['chilli'],symptoms:['mosaic'],shows:['leaf'],signs:L('Curled leaves','卷叶','Daun kerinting'),tellApart:L('Look under leaves','看叶背','Lihat bawah daun'),action:L('Do X','做X','Buat X'),sources:[{label:'Test',url:'https://example.org',quote:'test quote text'}]});
 Object.assign(DB.find(d=>d.id==='tylcv'),{recognise:L('Recognise text','识别','Kenal'),tellApart:L('Apart text','区分','Beza'),recogniseSources:[{label:'Src X',url:'https://example.org',quote:'q'}],localNames:[{name:'kerinting daun',lang:'ms',source:{label:'S',url:'https://example.org',quote:'quote'}}]})`);
check("lang='en';route='library';q='';part='';sickness='mosaic';shell()");assert.ok(element('#main').innerHTML.includes('data-look="t-look"'));
check("sickness='';q='mite';shell();updateCards()");assert.ok(element('#cards').innerHTML.includes('data-look="t-look"'));
check("part='';q='kerinting';shell();updateCards()");assert.ok(check("filterRecords().some(d=>d.id==='tylcv')"));
check("q='';openDetail('tylcv')");{const h=element('#detail').innerHTML;assert.ok(h.includes('How to recognise it')&&h.includes('Also called')&&h.includes('Src X')&&!/href="https?:/.test(h))}
check("openLook('t-look')");assert.ok(element('#detail').innerHTML.includes('Not a disease')&&!/href="https?:/.test(element('#detail').innerHTML));
check("LOOKALIKES.pop();Object.assign(DB.find(d=>d.id==='tylcv'),{recognise:undefined,localNames:undefined});route='library'");
// No compost section anywhere.
assert.equal(check("METHODS.some(m=>m.key==='compost')"),false);check("openDetail('pythium')");assert.ok(!/thermal-note|Compost heat|堆肥热处理|haba kompos/i.test(element('#detail').innerHTML));
check("route='methods';shell()");assert.ok(!/Compost heat|堆肥热处理|haba kompos/i.test(element('#main').innerHTML));check("route='library'");
// Typo-tolerant search: misspelt names from voice or chatbots still find the right pathogen.
for(const [w,id] of [['phytopthora','p-palmivora'],['antracnose','anthracnose'],['pythuim','pythium'],['fusarim','fusarium']]){check(`q='${w}';sickness=part=''`);assert.ok(check(`filterRecords().some(d=>d.id==='${id}')&&fuzzyUsed`),w)}
check("q='xyz123'");assert.equal(check('filterRecords().length'),0);check("q='durian'");assert.equal(check('(filterRecords(),fuzzyUsed)'),false);check("q=''");
// A field note can be started from a pathogen entry.
check("lang='en';openDetail('pythium')");assert.ok(!element('#detail').innerHTML.includes('data-note-for')&&!element('#detail').innerHTML.includes('data-save'),'no notebook or save buttons');
check("route='notes';shell()");assert.equal(check('route'),'library','notebook and saved pages are gone');check("route='saved';shell()");assert.equal(check('route'),'library');
// One entry per pathogen: crop-specific records are folded in, listed crops carry sources, old ids still open the entry.
const dupes=JSON.parse(check("JSON.stringify(Object.entries(DB.reduce((a,d)=>{const k=d.sci.replace(/\\(.*?\\)/g,'').replace(/species complex/i,'').replace(/\\s+/g,' ').trim().toLowerCase();(a[k]=a[k]||[]).push(d.id);return a},{})).filter(([k,v])=>v.length>1))"));
assert.deepEqual(dupes,[],'pathogen split across entries; add it to MERGES in pathogens.js: '+JSON.stringify(dupes));
for(const sci of ['Phytophthora palmivora','Verticillium dahliae','Lasiodiplodia theobromae'])assert.equal(check(`DB.filter(d=>d.sci.startsWith(${JSON.stringify(sci)})).length`),1,sci);
assert.equal(check("DB.filter(d=>d.sci.startsWith('Colletotrichum gloeosporioides')).length"),1);
assert.equal(check("DB.filter(d=>/Ralstonia solanacearum/.test(d.sci)).length"),1);
assert.equal(check("MERGES.flatMap(m=>m.members).every(id=>!DB.some(d=>d.id===id)&&DB.some(d=>d.id===resolveId(id)))"),true);
check("lang='en';openDetail('coconut-bud-rot')");let det=element('#detail').innerHTML;
assert.equal(element('#detail').dataset.id,'p-palmivora');assert.ok(det.includes('Crops affected')&&det.includes('Coconut')&&det.includes('Breadfruit')&&det.includes('Guidance for'));
assert.equal(check("[...cropSources(DB.find(d=>d.id==='p-palmivora'))].every(([c,s])=>CROPS[c]&&s&&/^https:/.test(s.url))"),true,'every listed crop of a merged entry has a source');
check("openDetail('tr4')");assert.ok(element('#detail').innerHTML.includes('does not spread from one crop to unrelated crops'));
check("q='durian';sickness=''");assert.ok(check("filterRecords().some(d=>d.id==='p-palmivora')&&filterRecords().some(d=>d.id==='durian-heterospora-canker')"));check("q=''");
assert.ok(check("row(DB.find(d=>d.id==='anthracnose'))").includes('Mango'));
check("openDetail('ginger-wilt')");
assert.ok(element('#detail').innerHTML.indexOf('Prevention')<element('#detail').innerHTML.indexOf('What to look for'));
assert.ok(element('#detail').innerHTML.includes('does not eliminate bacteria inside rhizomes'));
for(const language of ['en','zh','ms']){
 assert.equal(check(`DB.filter(d=>d.review==='summary').every(d=>(d.notes?.length?d.notes:[d]).every(n=>['sign','spread','prevent','action'].every(k=>typeof n[k]?.['${language}']==='string'&&n[k]['${language}'].length>0)))`),true);
}
const html=fs.readFileSync('dist/index.html','utf8'),sw=fs.readFileSync('dist/sw.js','utf8');
assert.ok(html.indexOf('data.js')<html.indexOf('tropical.js')&&html.indexOf('tropical.js')<html.indexOf('app.js'));
assert.ok(sw.includes("'./tropical.js'"));
for(const name of fs.readdirSync('dist'))if(fs.statSync('dist/'+name).isFile())assert.equal(fs.readFileSync(name).equals(fs.readFileSync('dist/'+name)),true,`Pages mirror differs: ${name}`);
// Per-crop disease sections: valid crops, sourced, in the record's crop list, and old/crop disease names still find the record.
assert.equal(check("ONCROP.length>0&&ONCROP.every(o=>{const d=DB.find(x=>x.id===o.id);return d&&d.onCrop&&(o.primary?.crops||[]).every(c=>CROPS[c]&&d.crops.includes(c))&&o.sections.every(s=>s.crops.every(c=>{const src=s.sources[s.cropSource?.[c]??0];return CROPS[c]&&s.cropSource&&c in s.cropSource&&src&&src.url&&src.label&&d.hostSources.some(h=>h.crop===c&&h.url===src.url)})&&s.sources.length&&s.sources.every(x=>/^https:\\/\\//.test(x.url)&&x.quote.length>10&&x.label)&&['disease report','pathogenicity test','host record'].includes(s.evidence)&&['en','zh','ms'].every(l=>s.name[l]&&s.signs[l]))})"),true);
for(const [query,id] of [['cucurbit leaf curl','cucurbit-leaf-curl'],['pineapple bacterial heart rot','pineapple-heart-rot'],['duku ceratocystis wilt','langsat-ceratocystis-wilt']]){check(`review='';group='';q=${JSON.stringify(query)}`);assert.equal(check('filterRecords()[0]?.id'),id,'search by old or crop disease name: '+query)}
check("q=''");
// Per-crop sections carry structured plant parts and symptom types that feed browsing; 'described' is kept separate
// from the evidence level (a disease report without a description of the disease on that crop is not 'described').
assert.equal(check("ONCROP.every(o=>o.sections.every(s=>typeof s.described==='boolean'&&(s.described?s.attacks.length&&s.shows.length&&s.symptoms.length:!s.attacks.length&&!s.shows.length&&!s.symptoms.length)&&[...s.attacks,...s.shows].every(p=>PLANT_PARTS[p])&&s.symptoms.every(k=>SYMPTOMS[k])))"),true);
assert.equal(check("(d=>partMatches(d,'stem')&&partMatches(d,'root')&&d.symptoms.includes('rot'))(DB.find(x=>x.id==='pineapple-heart-rot'))"),true,'Dickeya sections (maize stalk rot, potato blackleg) reach stem and root browsing');
{const {audit}=require('../scripts/coverage-audit.cjs');const r=audit().rows.find(r=>r.crop==='soybean'&&r.records.includes('cucurbit-leaf-curl'));
 assert.equal(r&&r.depth,'reported','a disease report with no description on that crop is not counted as described')}
// Chemical control: valid profiles and groups; ingredients not approved in the EU or banned in China never appear
// in anything the app shows (the per-group "not included" lists and the "left out" groups name them on purpose; verbatim source quotes are
// stored for re-checking, not shown), in Latin script or under common Chinese names.
{const ZH={'carbendazim':'多菌灵','mancozeb':'代森锰锌','chlorothalonil':'百菌清','thiophanate-methyl':'甲基硫菌灵','streptomycin':'链霉素','tricyclazole':'三环唑','validamycin':'井冈霉素','iprodione':'异菌脲','procymidone':'腐霉利','propiconazole':'丙环唑','hexaconazole':'己唑醇','dimethomorph':'烯酰吗啉','carbofuran':'克百威','ethoprophos':'灭线磷','oxamyl':'杀线威','chloropicrin':'氯化苦','1,3-dichloropropene':'1,3-二氯丙烯','thiram':'福美双','propineb':'丙森锌','kasugamycin':'春雷霉素','tridemorph':'十三吗啉','fenpropimorph':'丁苯吗啉','etridiazole':'土菌灵','octhilinone':'辛噻酮','pencycuron':'戊菌隆','tricyclazole':'三环唑','iprodione':'异菌脲'};
 const ex=[...check('CHEM_EXCLUDED')];assert.ok(ex.includes('mancozeb')&&ex.includes('chlorothalonil')&&!ex.includes('abamectin'),'screen list loaded');
 assert.equal(check("Object.entries(CHEM_ASSIGN).every(([id,p])=>DB.some(d=>d.id===id)&&CHEM_PROFILES.some(x=>x.id===p))&&CHEM_PROFILES.every(p=>p.groups.every(g=>chemGroup(g.system,g.code)&&g.sources.length))&&CHEM_GROUPS.every(g=>g.examples.length&&g.sources.length)"),true);
 const shown=(check("JSON.stringify([CHEM_GROUPS.map(({notIncluded,sources,...g})=>g),CHEM_PROFILES.map(p=>({...p,leftOut:null,groups:p.groups.map(({sources,...g})=>g),doesNotWork:p.doesNotWork.map(x=>x.text),rotationSources:null})),DB.map(d=>[d.name,d.sign,d.prevent,d.action,d.spread,d.recognise,d.tellApart,d.onCrop&&d.onCrop.sections.map(s=>[s.name,s.signs])]),JSON.parse(JSON.stringify([PLAYBOOKS,METHODS,LOOKALIKES],(k,v)=>k==='sources'||k==='quote'||k==='url'?undefined:v))])")).toLowerCase();
 const named=ex.filter(a=>new RegExp('(^|[^a-z0-9-])'+a.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'($|[^a-z0-9-])').test(shown)||(ZH[a]&&shown.includes(ZH[a])));
 assert.deepEqual(named,[],'excluded active ingredients named in the app')}
// Group coverage: every code in the FRAC Code List 2026 and the IRAC nematicide classification is accounted for —
// shown (CHEM_GROUPS), shown as left out by the EU/China screen (CHEM_LEFT_OUT), or not included with a sourced reason.
{const cov=JSON.parse(fs.readFileSync('audit/frac-coverage.json','utf8'));assert.ok(cov.codes.length>=100,'coverage list loaded');
 const norm=c=>String(c).replace(/\s+/g,'').toUpperCase().replace(/^N-1[AB]$/,'N-1');
 const shown=new Set(JSON.parse(check("JSON.stringify([...CHEM_GROUPS,...CHEM_LEFT_OUT].map(g=>g.system+' '+g.code))")).map(x=>{const [s,c]=x.split(' ');return s+' '+norm(c)}));
 const missing=[],badReason=[];
 for(const c of cov.codes){const k=c.system+' '+norm(c.code);
  if(c.status==='not included'){if(!(c.reason&&c.reason.length>10&&c.sources&&c.sources.length))badReason.push(k)}
  else if(!shown.has(k))missing.push(k+' ('+c.status+')')}
 assert.deepEqual(missing,[],'groups in the official lists that the app neither shows nor lists as left out');
 assert.deepEqual(badReason,[],'groups left out of the app without a sourced reason');
 const listed=new Set(cov.codes.map(c=>c.system+' '+norm(c.code)));
 assert.deepEqual([...shown].filter(k=>!listed.has(k)),[],'app groups that are not in the coverage list')}
// Branch diebacks of trees managed by pruning are never filed with wilts whose advice is to remove the tree.
assert.equal(check("['durian-fusarium-dieback','cocoa-vascular-streak-dieback'].every(id=>CHEM_ASSIGN[id]==='woody-dieback')&&!JSON.stringify(CHEM_PROFILES.find(p=>p.id==='woody-dieback')).match(/remove and destroy infected trees/i)"),true);
// Coverage audit: every reference host–pathogen pair is covered, or has a reviewed decision (pending or excluded).
{const {audit}=require('../scripts/coverage-audit.cjs');const a=audit();const open=a.rows.filter(r=>r.field&&r.state!=='covered'&&!r.decision);
 assert.deepEqual(open.map(r=>r.keyFull),[],'reference pairs with no decision: run node scripts/coverage-audit.cjs --init, then review');
 assert.deepEqual(a.missingCrops,[],'crops with no reference list');
 for(const [k,d] of Object.entries(a.decisions)){assert.ok(['pending','excluded'].includes(d.status),k);if(d.status==='excluded')assert.ok(d.reason&&d.reason.length>8,'excluded without a reason: '+k)}}
console.log('PASS: FRAC/IRAC group coverage, chemical control (EU/China screen), per-crop disease sections, coverage audit, catalogue integrity, all three language dictionaries, search and filters, five page renders, library-first lookup by name and sickness type, one entry per pathogen with sourced crop lists, plant-part filter, typo-tolerant search, translated management fields, deployment mirror parity, detail states, HTML escaping, backup record validation, PWA icon assets. Browser/offline behavior requires browser QA.');
// Rotation example: never the same group twice in a row, and never a soil fumigant as a tank partner.
{const ex=g=>JSON.parse(check(`JSON.stringify(rotationExample(${JSON.stringify(g)}))`));
 const one=ex([{system:'FRAC',code:'3',role:'core'},{system:'FRAC',code:'M01',role:'partner'}]);
 assert.deepEqual(one,[['FRAC 3','FRAC M01'],['FRAC M01']]);
 assert.deepEqual(ex([{system:'FRAC',code:'3',role:'core'}]),[]);
 const nem=ex(check("JSON.stringify(CHEM_PROFILES.find(p=>p.id==='nematode').groups)")?JSON.parse(check("JSON.stringify(CHEM_PROFILES.find(p=>p.id==='nematode').groups)")):[]);
 assert.ok(nem.length>1&&nem.every(s=>!s.includes('IRAC N-UNX')),'nematode example has no fumigant partner');
 for(const p of check("CHEM_PROFILES.map(p=>p.id)")){const s=JSON.parse(check(`JSON.stringify(rotationExample(CHEM_PROFILES.find(p=>p.id==='${p}').groups))`));for(let i=1;i<s.length;i++)assert.notEqual(s[i][0],s[i-1][0],p+': same group twice in a row')}
 assert.equal(check("riskKey('low-medium')"),'riskMedium');}
// Common mistakes about one disease appear only on that disease's record.
{const html=id=>check(`chemBlock(DB.find(d=>d.id==='${id}'))`);check("lang='en'");
 const blood=html('banana-blood-disease');assert.ok(blood.length>0&&!/rice bacterial leaf blight|Ralstonia\)|soil fumigation/.test(blood),'banana blood disease shows no other crops\' mistakes');
 assert.ok(/Copper cannot reach bacteria inside vessels/.test(blood),'general mistakes still shown');
 assert.ok(/rice bacterial leaf blight/.test(html('rice-blight'))&&!/Ralstonia\)/.test(html('rice-blight')));
 assert.ok(/soil fumigation/.test(html('bacterial-wilt')));
 assert.ok(!/Durian Fusarium isolates were highly resistant/.test(html('cocoa-vascular-streak-dieback'))&&/Durian Fusarium isolates were highly resistant/.test(html('durian-fusarium-dieback'))&&/vascular-streak dieback, and soil drenches/.test(html('cocoa-vascular-streak-dieback')));
 assert.ok(check("CHEM_PROFILES.every(p=>(p.doesNotWork||[]).every(x=>!x.only||x.only.every(r=>DB.some(d=>d.id===r))))"));}
// Every record with a chemical block shows at least one sourced common mistake of its own or a general one.
assert.deepEqual([...check("DB.filter(d=>d.chem).filter(d=>!(CHEM_PROFILES.find(p=>p.id===d.chem).doesNotWork||[]).some(x=>!x.only||x.only.includes(d.id))).map(d=>d.id)")],[]);
// The one outside link allowed: the owner-requested "Share on WhatsApp" button in Settings (wa.me share, no source link).
check("lang='en';route='settings';shell()");assert.equal((element('#main').innerHTML.match(/href="https?:/g)||[]).length,1);assert.ok(/href="https:\/\/wa\.me\/\?text=[^"]*agripathogenlibrary/.test(element('#main').innerHTML));assert.ok(fs.readFileSync('dist/sw.js','utf8').includes("'./qr-app.svg'"));
// Shipped files carry no verbatim quotes; every reference resolves to audit/quotes, and the pre-rendered home screen is current.
{const Q=require('../scripts/quotes.cjs');for(const f of Q.FILES){const raw=fs.readFileSync('dist/'+f,'utf8');assert.ok(!/"quote": "|"label": "[^"]*", "url"/.test(raw),f+' ships quotes or unpacked sources');const back=Q.unpack(f);assert.ok(!/\.\.\.S\(|"q": \d/.test(back),f+' has unresolved references');assert.equal((back.match(/"quote": "/g)||[]).length,(raw.match(/\.\.\.S\(/g)||[]).length)}
 // The packed files, run as shipped, give the app the same sources (label and link) as the full form.
 {const run=src=>{const c={console};vm.createContext(c);for(const f of ['data.js','tropical.js','malaysia.js','sickness.js','pathogens.js','enrich.js','oncrop.js','chem.js'])vm.runInContext(src(f),c);return JSON.stringify(vm.runInContext('[MY_RECORDS,MY_HOSTS,ENRICH,ONCROP,CHEM_PROFILES,PLAYBOOKS]',c),(k,v)=>k==='q'||k==='quote'?undefined:v)};
  assert.equal(run(f=>fs.readFileSync('dist/'+f,'utf8')),run(f=>Q.unpack(f)),'packed and full data differ')}
 const html=fs.readFileSync('dist/index.html','utf8');assert.ok(html.includes(require('../scripts/prerender.cjs').block()),'pre-rendered home screen is stale: run node scripts/sync-pages.cjs');}
// Findable pages: current, one per record and language, no outside links in the page body, all in the sitemap.
{const P=require('../scripts/pages.cjs');const files=P.build();const ids=check('DB.map(d=>d.id)');
 for(const l of ['en','zh','ms'])for(const id of ids)assert.ok(files.has(`d/${l}/${id}/index.html`),`no ${l} page for ${id}`);
 for(const [rel,content] of files){assert.ok(fs.existsSync(rel)&&fs.readFileSync(rel,'utf8')===content,`findable page out of date: ${rel} (run node scripts/sync-pages.cjs)`);
  if(rel.endsWith('.html')){const body=content.split('<body')[1];assert.ok(!/href="https?:/.test(body),`outside link in ${rel}`);assert.ok(!/<button/.test(body),`button in ${rel}`)}}
 const onDisk=[];const walk=d=>{for(const n of fs.readdirSync(d)){const p=d+'/'+n;fs.statSync(p).isDirectory()?walk(p):onDisk.push(p)}};walk('d');
 assert.deepEqual(onDisk.filter(p=>!files.has(p)),[],'stale findable pages');
 const sm=files.get('sitemap.xml');assert.equal((sm.match(/<loc>/g)||[]).length,ids.length*3+4);}
// Google Search Console ownership: removing this file loses verification.
assert.equal(fs.readFileSync('google0acc3044b0d9dd4d.html','utf8').trim(),'google-site-verification: google0acc3044b0d9dd4d.html');
