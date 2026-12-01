// Sickness types and pathogen-type handling guides.
// A sickness type is what the farmer sees (rot, wilt, mildew...). Handling depends on the kind of pathogen behind it.
SYMPTOMS.mildew=L('Mildew & rust','霉病与锈病','Kulapuk & karat');
const SICKNESS_ORDER=['rot','wilt','spot','mildew','fruit','canker','mosaic','yellow','gall','damping'];
// Mildews, rusts and white rusts named as such in their records.
for(const id of ['downy','vigna-rust','cucurbit-powdery','rambutan-powdery-mildew','wingedbean-false-rust','kangkung-white-rust','amaranth-white-rust','brassica-downy-mildew','brassica-white-rust','lettuce-downy-mildew','lemongrass-rust','sweetcorn-rust','sweetcorn-downy-mildew']){const d=DB.find(x=>x.id===id);if(d&&!d.symptoms.includes('mildew'))d.symptoms.unshift('mildew');}
const GROUP_ORDER=['oomycete','fungus','bacterium','virus','viroid','phytoplasma','nematode','protist'];
// Handling guides per pathogen type: {works,doesNot,confirm}: [{en,zh,ms,sources:[{label,url,quote}]}]. Filled from verified research.
const PLAYBOOKS={};
