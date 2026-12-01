// Round-4 content: how to recognise each pathogen, local names, extra cited hosts, Malaysian evidence,
// "not a disease" look-alikes and handling guides for algae and parasitic plants (editorial check 2026-12-01).
// Every item carries the url and supporting quote of its source; the app shows credits by name only.
Object.assign(GROUPS,{alga:L('Algae','藻类','Alga'),parasitic_plant:L('Parasitic plants','寄生植物','Tumbuhan parasit')});
for(const g of ['alga','parasitic_plant'])if(!GROUP_ORDER.includes(g))GROUP_ORDER.push(g);
Object.assign(PLAYBOOKS,{

});
const ENRICH=[

];
const LOOKALIKES=[

];
for(const e of ENRICH){const d=DB.find(x=>x.id===resolveId(e.id));if(!d)continue;
 if(e.recognise){d.recognise=e.recognise;d.tellApart=e.tellApart;d.recogniseSources=e.sources;}
 if(e.malaysia)d.malaysia=e.malaysia;
 for(const h of e.hostAdditions||[]){if(!d.crops.includes(h.crop))d.crops.splice(d.crops.includes('multiple')?d.crops.length-1:d.crops.length,0,h.crop);(d.hostSources||(d.hostSources=[])).push({record:d.id,...h});}
 if(e.localNames)d.localNames=e.localNames;}
