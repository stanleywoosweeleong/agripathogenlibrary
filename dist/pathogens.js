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
  provenance:all.map(d=>d.provenance).find(Boolean),entryNote:m.note||null,ownSources:all.flatMap(d=>ownCrops(d).map(c=>[c,d.source]))});
 for(const d of members){ALIASES[d.id]=primary.id;DB.splice(DB.indexOf(d),1);}
}
const resolveId=id=>ALIASES[id]||id;
// Every crop an entry affects, with the source that names it where one is recorded.
const sourceRef=k=>SOURCES[k]?{label:SOURCES[k][0],url:SOURCES[k][1]}:null;
function cropSources(d){const out=new Map();for(const [c,k] of d.ownSources||ownCrops(d).map(c=>[c,d.source]))if(!out.has(c))out.set(c,sourceRef(k));
 for(const h of d.hostSources||[])out.set(h.crop,{label:h.label,url:h.url});
 for(const c of d.crops)if(c!=='multiple'&&!out.has(c))out.set(c,null);return out}
