// One entry per pathogen. Records written for single crops are folded into the pathogen they belong to:
// the entry lists every crop affected (with its source), and crop-specific guidance is kept as notes inside it.
// Merged ids stay valid through ALIASES, so old links and saved bookmarks still open the combined entry.
const MERGES=[
 {id:'p-palmivora',members:['coconut-bud-rot','breadfruit-rot'],name:L('Phytophthora palmivora rots & cankers','棕榈疫霉腐烂与溃疡病','Reput & kanker Phytophthora palmivora')},
 {id:'anthracnose',members:['mango-anthracnose','guava-anthracnose','soursop-anthracnose','langsat-anthracnose'],name:L('Anthracnose (Colletotrichum gloeosporioides)','炭疽病（胶孢炭疽菌）','Antraknos (Colletotrichum gloeosporioides)')},
 {id:'chilli-anthracnose',members:['strawberry-anthracnose','yam-anthracnose'],name:L('Anthracnose (other Colletotrichum species)','炭疽病（其他炭疽菌）','Antraknos (spesies Colletotrichum lain)')},
 {id:'bacterial-wilt',members:['ginger-wilt','banana-moko'],name:L('Bacterial wilt (Ralstonia solanacearum)','青枯病（青枯雷尔氏菌）','Layu bakteria (Ralstonia solanacearum)')},
 {id:'fusarium',members:['tr4'],name:L('Fusarium wilt (Fusarium oxysporum)','镰刀菌枯萎病（尖孢镰刀菌）','Layu Fusarium (Fusarium oxysporum)'),
  note:{text:L('Each crop is attacked by its own strain (forma specialis). Fusarium wilt does not spread from one crop to unrelated crops, but those crops can have their own strain.','每种作物受其专属菌株（专化型）侵染。枯萎病菌不会从一种作物传到不相关的作物，但这些作物可能有各自的菌株。','Setiap tanaman diserang oleh strain tersendiri (forma specialis). Layu Fusarium tidak merebak dari satu tanaman ke tanaman yang tidak berkaitan, tetapi tanaman itu mungkin mempunyai strain sendiri.'),
   source:{label:'UC IPM · Fusarium wilt',url:'https://ipm.ucanr.edu/home-and-landscape/fusarium-wilt/',quote:'Fusarium has many special forms (called forma specialis, or f. sp.) or subspecies, each specific to certain plant hosts. Fusarium does not spread from one host to infect plants in other genera.'}}},
 {id:'verticillium',members:['eggplant-verticillium'],name:L('Verticillium wilt (Verticillium dahliae)','黄萎病（大丽轮枝菌）','Layu Verticillium (Verticillium dahliae)')},
 {id:'cucurbit-gummy-stem',members:['watermelon-gummy-stem-blight'],name:L('Gummy stem blight','蔓枯病','Hawar batang bergetah')},
 {id:'multiple-lasiodiplodia',members:['mango-stem-end-rot','waxapple-fruit-rot'],name:L('Lasiodiplodia dieback, stem-end & fruit rot','可可毛色二孢枯梢、蒂腐与果腐病','Mati rosot, reput hujung tangkai & reput buah Lasiodiplodia')}
];
const ALIASES={};
// Crops a record was written for (crops added later through cited host records are not part of its own guidance).
const ownCrops=d=>{const added=new Set((d.hostSources||[]).map(h=>h.crop));const own=d.crops.filter(c=>c!=='multiple'&&!added.has(c));return own.length?own:d.crops.filter(c=>c!=='multiple')};
const guidanceNote=d=>({id:d.id,crops:ownCrops(d),name:d.name,sign:d.sign,prevent:d.prevent,action:d.action,spread:d.spread,outcome:d.outcome,source:d.source});
for(const m of MERGES){
 const primary=DB.find(d=>d.id===m.id),members=m.members.map(id=>DB.find(d=>d.id===id)).filter(Boolean);
 if(!primary)continue;const all=[primary,...members];
 const notes=all.filter(d=>d.review==='summary').map(guidanceNote);
 // Crops with their own guidance first, then the rest; 'multiple' (many other plants) last.
 const crops=[...new Set([...notes.flatMap(n=>n.crops),...all.flatMap(d=>d.crops)])].filter(c=>c!=='multiple');if(all.some(d=>d.crops.includes('multiple')))crops.push('multiple');
 const outcomes=[...new Set(notes.map(n=>n.outcome).filter(Boolean))];
 Object.assign(primary,{name:m.name,crops,symptoms:[...new Set(all.flatMap(d=>d.symptoms))],review:notes.length?'summary':primary.review,
  notes,outcome:outcomes.length===1?outcomes[0]:undefined,sign:undefined,prevent:undefined,action:undefined,spread:undefined,
  malaysia:all.map(d=>d.malaysia).find(Boolean)||null,hostSources:all.flatMap(d=>d.hostSources||[]),
  provenance:all.map(d=>d.provenance).find(Boolean),entryNote:m.note||null,includes:members.map(d=>({name:d.name,sci:d.sci})),ownSources:all.flatMap(d=>ownCrops(d).map(c=>[c,d.source]))});
 for(const d of members){ALIASES[d.id]=primary.id;DB.splice(DB.indexOf(d),1);}
}
const resolveId=id=>ALIASES[id]||id;
// Every crop an entry affects, with the source that names it where one is recorded.
const sourceRef=k=>SOURCES[k]?{label:SOURCES[k][0],url:SOURCES[k][1]}:null;
function cropSources(d){const out=new Map();for(const [c,k] of d.ownSources||ownCrops(d).map(c=>[c,d.source]))if(!out.has(c))out.set(c,sourceRef(k));
 for(const h of d.hostSources||[])out.set(h.crop,{label:h.label,url:h.url});
 for(const c of d.crops)if(c!=='multiple'&&!out.has(c))out.set(c,null);return out}
// Where each pathogen attacks, and where the grower sees the signs. They often differ: a root rot shows as yellow,
// wilting leaves, so the filter matches both and the entry says where to look. Classified from each entry's
// sourced description. 'whole' = lives throughout the plant (viruses, phytoplasmas, viroids, systemic infections).
const PLANT_PARTS={root:L('Roots, tubers & stem base','根部、块茎与茎基','Akar, ubi & pangkal batang'),stem:L('Stem, trunk & branches','茎、树干与枝条','Batang, banir & dahan'),vessels:L('Inside the stem (water vessels)','茎内部（输水导管）','Dalam batang (salur air)'),leaf:L('Leaves','叶片','Daun'),flower:L('Flowers','花','Bunga'),fruit:L('Fruit, pods & grain','果实、豆荚与谷粒','Buah, lenggai & bijirin'),seedling:L('Seedlings','幼苗','Anak benih'),whole:L('Whole plant (from inside)','整株（植株内部）','Seluruh pokok (dari dalam)')};
const PART_HINTS={root:L('Starts in the roots: dig up an affected plant and check the roots, not only the leaves.','从根部开始：挖出病株检查根部，不要只看叶片。','Bermula di akar: cabut pokok yang terjejas dan periksa akarnya, bukan daun sahaja.'),vessels:L('Lives inside the water vessels: cut the stem near the base and look for brown streaks or ooze.','在输水导管内生存：在近基部切开茎，查看是否有褐色条纹或菌脓。','Hidup di dalam salur air: potong batang dekat pangkal dan cari jalur perang atau lelehan.'),stem:L('Attacks the stem or trunk: look for cankers, rot or fungal growth on the stem and at the trunk base.','侵染茎或树干：检查茎和树干基部是否有溃疡、腐烂或菌丝。','Menyerang batang atau banir: cari kanker, reput atau kulat pada batang dan pangkal banir.'),whole:L('Infects the whole plant from inside: removing affected leaves or branches will not cure it.','从内部侵染整株：摘除病叶或病枝无法治愈。','Menjangkiti seluruh pokok dari dalam: membuang daun atau dahan terjejas tidak akan menyembuhkannya.')};
const PART_MAP={
'p-palmivora':'root stem fruit|stem fruit leaf','p-cinnamomi':'root|leaf','p-infestans':'leaf stem fruit|leaf stem fruit','p-capsici':'root stem leaf fruit|leaf stem fruit','p-nicotianae':'root stem|leaf stem','pythium':'root seedling|seedling leaf','downy':'leaf|leaf',
'fusarium':'root vessels|leaf vessels','rhizoctonia':'root stem seedling leaf|stem seedling leaf','blast':'leaf stem fruit|leaf stem fruit','brown-spot':'leaf fruit|leaf fruit','bakanae':'seedling whole|seedling leaf','false-smut':'fruit|fruit','sheath-rot':'stem fruit|stem fruit',
'early-blight':'leaf stem fruit|leaf stem fruit','botrytis':'flower fruit leaf stem|flower fruit leaf stem','sclerotinia':'stem|stem leaf','verticillium':'root vessels|leaf vessels','anthracnose':'leaf flower fruit|leaf flower fruit','black-sigatoka':'leaf|leaf','yellow-sigatoka':'leaf|leaf',
'bacterial-wilt':'root vessels|leaf vessels fruit','bacterial-spot':'leaf fruit|leaf fruit','bacterial-speck':'leaf fruit|leaf fruit','canker':'vessels stem fruit|leaf stem fruit','rice-blight':'leaf vessels|leaf','rice-streak':'leaf|leaf','rice-panicle':'fruit|fruit',
'citrus-canker':'leaf stem fruit|leaf stem fruit','hlb':'whole|leaf stem fruit','soft-rot':'root stem fruit|root stem fruit','tmv':'whole|leaf','tomv':'whole|leaf','cmv':'whole|leaf fruit','tylcv':'whole|leaf','tswv':'whole|leaf fruit','bbtv':'whole|leaf','prsv':'whole|leaf fruit',
'tungro':'whole|leaf','citrus-tristeza':'whole|leaf stem','exocortis':'whole|stem','root-knot':'root|root leaf','rice-root-knot':'root|root leaf','white-tip':'leaf fruit|leaf fruit','rice-lesion':'root|root leaf','rice-stem':'stem leaf|stem leaf','rice-root':'root|root leaf','clubroot':'root|root leaf','rice-yellow-dwarf':'whole|leaf',
'jackfruit-rhizopus':'flower fruit|flower fruit','dragon-canker':'stem fruit|stem fruit','pineapple-wilt':'whole root|leaf root','mangosteen-pink':'stem|stem leaf','passion-woodiness':'whole|leaf fruit','taro-blight':'leaf root|leaf root','sweetpotato-scab':'leaf stem|leaf stem','cassava-mosaic':'whole|leaf',
'bean-anthracnose':'leaf stem fruit|leaf stem fruit','chilli-anthracnose':'fruit leaf stem seedling|fruit leaf stem seedling','brassica-black-rot':'leaf vessels|leaf','onion-purple':'leaf|leaf','vigna-rust':'leaf|leaf','amaranth-wet-rot':'stem leaf flower|stem leaf','cucurbit-powdery':'leaf|leaf',
'papaya-dieback':'leaf stem fruit|leaf stem fruit','banana-blood-disease':'vessels flower fruit|leaf flower fruit vessels','pineapple-heart-rot':'leaf fruit|leaf fruit','durian-heterospora-canker':'stem|stem leaf','rambutan-corky-bark':'stem|stem','rambutan-powdery-mildew':'leaf flower fruit|leaf flower fruit','rambutan-fruit-rot':'fruit|fruit',
'lychee-downy-blight':'flower leaf fruit|flower leaf fruit','starfruit-leaf-spot':'leaf fruit|leaf fruit','starfruit-thread-blight':'stem leaf flower fruit|stem leaf flower fruit','langsat-ceratocystis-wilt':'stem vessels|stem leaf vessels','salak-fruit-rot':'fruit|fruit','cempedak-dieback':'stem|stem leaf',
'multiple-lasiodiplodia':'stem fruit|stem fruit','multiple-southern-blight':'stem root|stem leaf','tomato-target-spot':'leaf|leaf','solanaceae-powdery-mildew':'leaf|leaf','cucurbit-bacterial-fruit-blotch':'seedling leaf fruit|seedling leaf fruit','tomato-septoria-leaf-spot':'leaf|leaf','tomato-leaf-mould':'leaf|leaf','tomato-black-leaf-mould':'leaf|leaf',
'bean-angular-leaf-spot':'leaf stem fruit|leaf stem fruit','onion-stemphylium-leaf-blight':'leaf|leaf','brassica-ring-spot':'leaf|leaf','lettuce-septoria-leaf-spot':'leaf|leaf','cucurbit-cercospora-leaf-spot':'leaf|leaf','cucurbit-alternaria-leaf-blight':'leaf|leaf',
'chilli-veinal-mottle':'whole|leaf fruit','cucurbit-leaf-curl':'whole|leaf','cucurbit-zymv':'whole|leaf fruit','chilli-cercospora':'leaf|leaf','eggplant-phomopsis':'leaf stem fruit|leaf stem fruit','okra-yellow-vein':'whole|leaf fruit','cucurbit-gummy-stem':'leaf stem fruit|leaf stem fruit','cucurbit-anthracnose':'leaf stem fruit|leaf stem fruit',
'legume-bcmv':'whole|leaf','legume-cercospora':'leaf|leaf','wingedbean-false-rust':'leaf stem fruit|leaf stem fruit','kangkung-white-rust':'leaf stem|leaf stem','amaranth-white-rust':'leaf|leaf','brassica-downy-mildew':'leaf seedling|leaf seedling','brassica-alternaria':'leaf flower|leaf flower','brassica-white-rust':'leaf|leaf',
'lettuce-cercospora':'leaf|leaf','lettuce-downy-mildew':'leaf|leaf','lettuce-stemphylium':'leaf|leaf','turmeric-leaf-blotch':'leaf|leaf','turmeric-leaf-spot':'leaf|leaf','lemongrass-rust':'leaf|leaf','sweetcorn-leaf-blight':'leaf|leaf','sweetcorn-rust':'leaf|leaf','sweetcorn-downy-mildew':'whole seedling|leaf',
'cassava-bacterial-blight':'leaf stem vessels|leaf stem','carrot-leaf-blight':'leaf seedling|leaf seedling',
'mango-bacterial-black-spot':'leaf stem fruit|leaf stem fruit','mango-scab':'leaf fruit|leaf fruit','mango-powdery-mildew':'flower fruit leaf|flower fruit leaf','citrus-scab':'leaf stem fruit|leaf stem fruit','citrus-melanose':'leaf stem fruit|leaf stem fruit','citrus-greasy-spot':'leaf fruit|leaf fruit',
'banana-freckle':'leaf fruit|leaf fruit','banana-cordana-leaf-spot':'leaf|leaf','banana-crown-rot':'fruit|fruit','papaya-black-spot':'leaf fruit|leaf fruit','guava-wilt':'root vessels stem|leaf stem vessels','passionfruit-brown-spot':'leaf stem fruit|leaf stem fruit','pineapple-fruitlet-core-rot':'flower fruit|fruit',
'durian-phomopsis-leaf-spot':'leaf|leaf','multiple-sooty-mould':'leaf stem fruit|leaf stem fruit','dragonfruit-soft-rot':'stem fruit|stem fruit',
'banana-burrowing-nematode':'root|root leaf','banana-lesion-nematode':'root|root leaf','banana-spiral-nematode':'root|root leaf','multiple-reniform-nematode':'root|root leaf','citrus-nematode':'root|root leaf','multiple-brown-root-rot':'root stem|root stem leaf','coconut-basal-stem-rot':'root stem|stem leaf','multiple-charcoal-rot':'root stem seedling|stem seedling leaf','potato-common-scab':'root|root',
'banana-streak':'whole|leaf fruit','banana-bract-mosaic':'whole|flower leaf fruit','brassica-turnip-mosaic':'whole|leaf','sweetpotato-feathery-mottle':'whole|leaf root','sweetpotato-little-leaf':'whole|leaf root','multiple-aster-yellows-phytoplasma':'whole|leaf flower','eggplant-little-leaf':'whole|leaf flower fruit',
'chilli-yellow-leaf-curl':'whole|leaf fruit','shallot-onion-yellow-dwarf':'whole|leaf root','papaya-leaf-curl':'whole|leaf fruit','cucurbit-watermelon-silver-mottle':'whole|leaf fruit','capsicum-chlorosis':'whole|leaf fruit','tomato-big-bud':'whole|leaf flower fruit'};
for(const d of DB){const m=PART_MAP[d.id];if(m){const [a,s]=m.split('|');d.attacks=a.split(' ');d.shows=s.split(' ');}}
// Parts a grower can look at (whole-plant infection is not something you see in one place).
const partMatches=(d,p)=>(d.attacks||[]).includes(p)||(d.shows||[]).includes(p);
// Hidden causes: where the pathogen attacks a part other than where the signs show.
const partHints=d=>['root','vessels','stem','whole'].filter(p=>(d.attacks||[]).includes(p)&&(p==='whole'||!(d.shows||[]).every(s=>s===p)));
