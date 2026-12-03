// Chemical control by mode-of-action group (generated from research files; see README "Chemical control").
// Active ingredients and FRAC/IRAC codes only: no brand names, no rates. Registrations differ by country and change
// every year, so the app reminds growers to check locally and follow the label.
const CHEM_GROUPS=[];
const CHEM_PROFILES=[];
const CHEM_ASSIGN={};
const chemGroup=(sys,code)=>CHEM_GROUPS.find(g=>g.system===sys&&g.code===code);
for(const d of DB){const p=CHEM_ASSIGN[d.id];if(p)d.chem=p}
