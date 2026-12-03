// Coverage audit: compares the library with an external reference list of host–pathogen pairs.
//
//   node scripts/coverage-audit.cjs            write audit/COVERAGE.md and print a summary
//   node scripts/coverage-audit.cjs --check    exit 1 if any field-host pair is neither covered nor reviewed (used by tests)
//   node scripts/coverage-audit.cjs --init     add a "pending" decision for every pair that has none yet
//
// audit/reference.json  the baseline: pairs collected from reference checklists (EPPO Global Database host lists,
//                       plus reviewed APS common-name spot-checks). It is a research queue, not evidence for the app:
//                       anything added to the library still needs its own verified source and quote.
// audit/decisions.json  reviewed outcomes for pairs the library does not cover:
//                       {"<crop>|<pathogen key>": {"status": "pending"|"excluded", "reason": "...", "reviewed": "YYYY-MM-DD"}}
//
// Each pair is classed as
//   covered   a record for this pathogen lists the crop
//   partial   a record for the pathogen exists, but the crop is not linked to it
//   missing   no record for this pathogen
// and pairs that are not covered must carry a decision. Pairs whose only references are experimental, artificial or
// doubtful host records are tracked as "not a field host" and need no decision.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const AUDIT = path.join(ROOT, 'audit');
const NON_FIELD = new Set(['Experimental', 'Artificial', 'Doubtful host']);
// A record listed for a crop group also covers each crop in that group.
const GROUP = { cucurbit: ['cucumber', 'watermelon', 'melon', 'pumpkin', 'bittergourd', 'bottlegourd', 'luffa', 'wintermelon'],
  brassica: ['cabbage', 'bokchoy', 'mustard', 'kailan', 'cauliflower'], citrus: ['pomelo'] };
const groupOf = c => Object.keys(GROUP).filter(g => GROUP[g].includes(c));

function loadDB() {
  const el = () => new Proxy(function () {}, { get: (t, k) => k === 'length' ? 0 : el(), apply: () => el() });
  const ctx = { console, document: { querySelector: el, querySelectorAll: () => [], documentElement: {}, addEventListener() {} },
    window: { addEventListener() {} }, navigator: {}, location: { hash: '' }, localStorage: { getItem() { return null }, setItem() {} } };
  vm.createContext(ctx);
  for (const f of ['data', 'tropical', 'malaysia', 'sickness', 'pathogens', 'enrich', 'oncrop'])
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'dist', f + '.js'), 'utf8'), ctx);
  return { DB: vm.runInContext('DB', ctx), CROPS: vm.runInContext('CROPS', ctx) };
}

const fold = s => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/\b(f\. ?sp\.|pv\.|subsp\.|var\.)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const STOP = new Set(['virus', 'disease', 'leaf', 'rot', 'spot', 'blight', 'wilt', 'of', 'the', 'and', 'root', 'fruit', 'stem', 'mosaic', 'canker',
  'dieback', 'die', 'scab', 'mildew', 'rust', 'smut', 'mould', 'mold', 'decline', 'yellows', 'yellowing', 'streak', 'stripe', 'curl', 'mottle', 'ring', 'crown', 'collar', 'foot', 'head', 'pod', 'bunch', 'nematode', 'nematodes']);

// Text a record can be matched on: scientific names (its own and merged members') and English names.
function recordText(d) {
  const parts = [d.sci, d.name && d.name.en, ...(d.includes || []).flatMap(m => [m.sci, m.name && m.name.en]), ...(d.aliases || [])];
  return ' ' + parts.map(fold).join(' | ') + ' ';
}
// Names used for matching: scientific names and virus names. EPPO's English common names ("root lesion nematode",
// "black pod of cocoa") start lower-case and are too loose to match on. "(as Cucurbitaceae)" notes are dropped.
const clean = n => n.replace(/\(as [^)]*\)/g, '').replace(/\(.*?\)/g, '').trim();
const usable = n => /^['A-Z]/.test(n) && !/'s |\bof\b/.test(n) && (/vir(us|oid)|phytoplasma/i.test(n) || !STOP.has(fold(n).split(' ')[1]));
const binomial = n => /^[A-Z][a-z]+ [a-z][a-z-]+/.test(n) && !/vir(us|oid)|^Candidatus/i.test(n);
// A pathogen name matches when all of it appears as whole words. Genus-level records (e.g. "Colletotrichum spp.")
// match species of that genus, but only count where the record already lists the crop (see audit()).
function matches(DB, names) {
  const hits = new Map();
  for (const n of names.map(clean).filter(usable)) {
    const f = fold(n);
    if (!f || f.split(' ').length < 2 || f.split(' ').every(w => STOP.has(w))) continue;
    for (const d of DB) if (recordText(d).includes(' ' + f + ' ')) hits.set(d.id, 'name');
  }
  for (const n of names.map(clean).filter(binomial)) {
    const g = fold(n).split(' ')[0];
    for (const d of DB) if (d.type === 'genus' && binomial(d.sci) && fold(d.sci).split(' ')[0] === g && !hits.has(d.id)) hits.set(d.id, 'genus');
  }
  return hits;
}

function audit() {
  const { DB, CROPS } = loadDB();
  const ref = JSON.parse(fs.readFileSync(path.join(AUDIT, 'reference.json'), 'utf8'));
  const decFile = path.join(AUDIT, 'decisions.json');
  const decisions = fs.existsSync(decFile) ? JSON.parse(fs.readFileSync(decFile, 'utf8')) : {};
  const rows = [];
  for (const p of ref.pairs) {
    const key = p.crop + '|' + p.key;
    const field = p.refs.some(r => !NON_FIELD.has(r.type));
    const hits = matches(DB, p.names);
    const hasCrop = d => d.crops.includes(p.crop) || groupOf(p.crop).some(g => d.crops.includes(g));
    const recs = [...hits.keys()].map(id => DB.find(d => d.id === id)).filter(d => hits.get(d.id) === 'name' || hasCrop(d));
    const listed = recs.filter(hasCrop);
    const state = listed.length ? 'covered' : recs.length ? 'partial' : 'missing';
    // Two separate questions for a covered pair: is the disease DESCRIBED for this crop (the record's own text was
    // written for it, or a crop section describes it), and if not, how is the association known (a disease report,
    // or only a host record)? Evidence that infection occurred is not the same as having symptom guidance.
    const crops = [p.crop, ...groupOf(p.crop)];
    const on = c => crops.includes(c);
    const level = d => {
      const secs = d.onCrop ? d.onCrop.sections.filter(x => x.crops.some(on)) : [];
      if ((d.onCrop?.primary?.crops || []).some(on) || secs.some(x => x.described)) return 'described';
      const hs = (d.hostSources || []).filter(h => on(h.crop));
      if (!secs.length && !hs.length) return 'described';          // one of the record's own crops
      return [...secs, ...hs].some(x => x.evidence !== 'host record') ? 'reported' : 'host link';
    };
    const rank = { described: 0, reported: 1, 'host link': 2 };
    const depth = state === 'covered' ? listed.map(level).sort((a, b) => rank[a] - rank[b])[0] : null;
    rows.push({ ...p, keyFull: key, field, state, depth, records: (listed.length ? listed : recs).map(d => d.id), decision: decisions[key] || null });
  }
  const bad = Object.keys(CROPS).filter(c => !['nursery', 'multiple', ...Object.keys(GROUP)].includes(c) && !ref.crops[c]);
  return { rows, decisions, decFile, ref, CROPS, missingCrops: bad };
}

function report({ rows, ref, CROPS }) {
  const field = rows.filter(r => r.field);
  const count = (xs, f) => xs.filter(f).length;
  const L = [];
  L.push('# Coverage audit', '',
    `Generated by \`node scripts/coverage-audit.cjs\` from \`audit/reference.json\` (collected ${ref.collected}) and \`audit/decisions.json\`.`,
    'The reference lists are a research queue: a listed pair is a lead to check, not evidence that the disease matters in Malaysia.', '',
    '| | Pairs |', '|---|---|',
    `| Field-host pairs in the reference | ${field.length} |`,
    `| Covered (a record lists the crop) | ${count(field, r => r.state === 'covered')} |`,
    `| …with the disease described for that crop | ${count(field, r => r.depth === 'described')} |`,
    `| …reported on that crop, but no description of it there yet | ${count(field, r => r.depth === 'reported')} |`,
    `| …linked by a host record only (no disease report or description) | ${count(field, r => r.depth === 'host link')} |`,
    `| Partial (record exists, crop not linked) | ${count(field, r => r.state === 'partial')} |`,
    `| Missing (no record for the pathogen) | ${count(field, r => r.state === 'missing')} |`,
    `| …of these, excluded with a reason | ${count(field, r => r.state !== 'covered' && r.decision && r.decision.status === 'excluded')} |`,
    `| …of these, pending review | ${count(field, r => r.state !== 'covered' && (!r.decision || r.decision.status === 'pending'))} |`,
    `| Not field hosts (experimental, artificial or doubtful records only) | ${rows.length - field.length} |`, '',
    'Partial pairs are the quickest wins: the pathogen is already described and only the crop link (with a source naming that crop) is missing. Within each table, pairs EPPO marks as a major host come first.', '',
    'No overall "percent complete" is given: the reference lists are not complete either, and EPPO concentrates on regulated pests.', '');
  const empty = Object.keys(ref.crops).filter(c => !rows.some(r => r.crop === c && r.field));
  if (empty.length) L.push('**No reference pairs yet** (EPPO has no field-host records for these; they need another checklist): ' + empty.map(c => CROPS[c] ? CROPS[c].en : c).join(', ') + '.', '');
  L.push('## By crop', '', '| Crop | Covered | …not described | Partial | Missing | Excluded | Pending |', '|---|---|---|---|---|---|---|');
  for (const c of Object.keys(ref.crops)) {
    const xs = field.filter(r => r.crop === c); if (!xs.length) continue;
    const open = xs.filter(r => r.state !== 'covered');
    L.push(`| ${CROPS[c] ? CROPS[c].en : c} | ${count(xs, r => r.state === 'covered')} | ${count(xs, r => r.depth && r.depth !== 'described')} | ${count(xs, r => r.state === 'partial')} | ${count(xs, r => r.state === 'missing')} | ${count(open, r => r.decision && r.decision.status === 'excluded')} | ${count(open, r => !r.decision || r.decision.status === 'pending')} |`);
  }
  const line = r => `| ${CROPS[r.crop] ? CROPS[r.crop].en : r.crop} | *${clean(r.names[0])}* | ${r.records.join(', ') || '—'} | ${[...new Set(r.refs.map(x => x.source + (x.type ? ' (' + x.type + ')' : '')))].join('; ')} | ${r.decision ? r.decision.status + (r.decision.reason ? ': ' + r.decision.reason : '') : 'UNREVIEWED'} |`;
  for (const [title, f] of [['Partial: the record exists but the crop is not linked', r => r.state === 'partial'], ['Missing: no record for the pathogen', r => r.state === 'missing']]) {
    const major = r => r.refs.some(x => x.type === 'Major host') ? 0 : 1;
    const xs = field.filter(f).sort((a, b) => (a.decision?.status || '').localeCompare(b.decision?.status || '') || major(a) - major(b) || a.crop.localeCompare(b.crop));
    L.push('', '## ' + title, '', '| Crop | Pathogen | Record | Reference | Decision |', '|---|---|---|---|---|', ...xs.map(line));
  }
  const follow = field.filter(r => r.state === 'covered' && r.decision);
  if (follow.length) L.push('', '## Covered, with follow-up work', '', '| Crop | Pathogen | Record | Reference | Decision |', '|---|---|---|---|---|', ...follow.map(line));
  return L.join('\n') + '\n';
}

if (require.main === module) {
  const a = audit();
  const open = a.rows.filter(r => r.field && r.state !== 'covered');
  const untriaged = open.filter(r => !r.decision);
  if (process.argv.includes('--init')) {
    const today = new Date().toISOString().slice(0, 10);
    for (const r of untriaged) a.decisions[r.keyFull] = { status: 'pending', reason: '', reviewed: today };
    const sorted = Object.fromEntries(Object.entries(a.decisions).sort(([x], [y]) => x.localeCompare(y)));
    fs.writeFileSync(a.decFile, JSON.stringify(sorted, null, 1) + '\n');
    console.log(`added ${untriaged.length} pending decision(s)`); process.exit(0);
  }
  if (process.argv.includes('--check')) {
    if (a.missingCrops.length) console.log('crops with no reference list:', a.missingCrops.join(', '));
    for (const r of untriaged) console.log('UNREVIEWED', r.keyFull, r.state, r.records.join(','));
    // a decision for a pair that is now covered is stale but harmless; report it so it can be tidied
    const stale = a.rows.filter(r => r.state === 'covered' && r.decision && !r.decision.reason).map(r => r.keyFull);
    if (stale.length) console.log('now covered (decision can be removed):', stale.join(', '));
    process.exit(untriaged.length || a.missingCrops.length ? 1 : 0);
  }
  fs.writeFileSync(path.join(AUDIT, 'COVERAGE.md'), report(a));
  const f = a.rows.filter(r => r.field);
  console.log(`field pairs ${f.length}: covered ${f.filter(r => r.state === 'covered').length} (described ${f.filter(r => r.depth === 'described').length}, reported only ${f.filter(r => r.depth === 'reported').length}, host record only ${f.filter(r => r.depth === 'host link').length}), partial ${f.filter(r => r.state === 'partial').length}, missing ${f.filter(r => r.state === 'missing').length}; unreviewed ${untriaged.length}`);
}
module.exports = { audit, report };
