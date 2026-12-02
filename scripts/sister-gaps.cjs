// Compare a crop-specific sister app's disease list with Fieldwise's host links and print the gaps.
// Usage: node scripts/sister-gaps.cjs <path-to-DurianIPM checkout> [crop-id=durian]
// It reads the sister app's disease groups (src/core/groups.js), pulls the Latin binomials from each
// group's examples, and reports for each one whether Fieldwise has the pathogen and whether the crop is listed.
// The output is a research queue: every gap still needs a source naming that crop and pathogen.
const fs = require('fs'), path = require('path'), vm = require('vm');
const [sister, crop = 'durian'] = process.argv.slice(2);
if (!sister) { console.error('usage: node scripts/sister-gaps.cjs <DurianIPM checkout> [crop-id]'); process.exit(2); }

const src = fs.readFileSync(path.join(sister, 'src/core/groups.js'), 'utf8');
const groups = [];
for (const m of src.matchAll(/id: '([^']+)',\s*kingdom: 'disease',[\s\S]*?examples: \{ en: '([^']*)'/g)) groups.push({ id: m[1], text: m[2] });

// Load the Fieldwise catalogue the same way the tests do.
const el = () => new Proxy(function () {}, { get: (t, k) => k === 'length' ? 0 : el(), apply: () => el() });
const ctx = { console, document: { querySelector: el, querySelectorAll: () => [], documentElement: {}, addEventListener() {} },
  window: { addEventListener() {} }, navigator: {}, location: { hash: '' }, localStorage: { getItem() { return null }, setItem() {} } };
vm.createContext(ctx);
for (const f of ['data', 'tropical', 'malaysia', 'sickness', 'pathogens', 'enrich', 'oncrop'])
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'dist', f + '.js'), 'utf8'), ctx);
const DB = vm.runInContext('DB', ctx);

// Pull pathogen names from free text: binomials ("Fusarium solani"), abbreviations expanded from the last genus
// ("F. incarnatum"), and genus-only names ("Lasiodiplodia"). English words are filtered out.
const STOP = new Set('leaf leaves and are also often spot spots root roots rot rots on in of from the is was with fruit stem trunk blight canker disease diseases evidence species carried confirmed'.split(' '));
const ENGLISH = /^(The|This|Also|Often|Evidence|Bacterial|White|Black|Pink|Branch|Leaf|Anthracnose|Phomopsis leaf|Rot|Root|Fruit|Stem)$/;
const LATIN = /(ia|ium|um|us|is|es|ora|ella|occum|odia|ces|opsis|ina|ota|ia)$/;
function names(text) {
  const out = []; let lastGenus = {};
  for (const m of text.matchAll(/\b([A-Z][a-z]+|[A-Z]\.) ?([a-z]{3,})?/g)) {
    let [, g, e] = m;
    if (g.endsWith('.')) { g = lastGenus[g[0]]; if (!g) continue; }
    if (ENGLISH.test(g) || !(LATIN.test(g) || DB.some(d => (d.sci || '').startsWith(g + ' ')))) continue;
    lastGenus[g[0]] = g;
    out.push(e && !STOP.has(e) && e !== 'spp' ? g + ' ' + e : g);
  }
  // keep a bare genus only when no species of it was named
  return [...new Set(out)].filter((n, _, all) => n.includes(' ') || !all.some(x => x.startsWith(n + ' ')));
}
let gaps = 0;
for (const g of groups) {
  const found = names(g.text);
  if (!found.length) { console.log(`?  ${g.id}: no scientific name in "${g.text.slice(0, 70)}"`); continue; }
  for (const b of found) {
    const has = sci => b.includes(' ') ? (sci || '').includes(b) : new RegExp('(^|[ (])' + b + '[ .]').test(sci || '');
    const hits = DB.filter(d => has(d.sci) || (d.includes || []).some(m => has(m.sci)));
    const withCrop = hits.filter(d => d.crops.includes(crop));
    const state = withCrop.length ? 'ok ' : hits.length ? 'CROP' : 'NEW ';
    if (state !== 'ok ') gaps++;
    console.log(`${state} ${b.padEnd(28)} ${hits.length ? hits.map(d => d.id).join(', ') : '(no entry)'}  [sister group: ${g.id}]`);
  }
}
console.log(`\n${gaps} gap(s): CROP = entry exists but ${crop} is not listed; NEW = no entry for this pathogen.`);
