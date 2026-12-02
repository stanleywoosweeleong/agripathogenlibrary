// Per-crop disease sections inside pathogen records (generated; see audit/ and the research pipeline).
// A record named after one crop's disease is renamed after its pathogen; each crop it affects gets a section with
// the disease name growers use there, what it looks like, the evidence level and a verified source.
const ONCROP=[];
for(const o of ONCROP){const d=DB.find(x=>x.id===o.id);if(!d)continue;
 if(o.rename){d.formerName=d.name;d.name=o.rename}
 if(o.guidance)for(const k of ['prevent','action','spread'])if(o.guidance[k])d[k]=o.guidance[k];
 d.onCrop={primary:o.primary,sections:o.sections};
 for(const s of o.sections)for(const c of s.crops){if(!d.crops.includes(c))d.crops.push(c);(d.hostSources||(d.hostSources=[])).push({...s.sources[0],crop:c,evidence:s.evidence})}}
