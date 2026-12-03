// Verbatim source quotes are kept for checking citations (tests, scripts/audit-citations.py) but are never shown in the
// app, so they are not shipped: `strip` moves every "quote": "..." in the data files into audit/quotes/<file>.json and
// leaves "q": <index> in its place; `restore` puts them back for the checkers. Builders write fresh files with inline
// quotes; scripts/sync-pages.cjs strips them again before publishing.
const fs = require('node:fs'), path = require('node:path');
const ROOT = path.resolve(__dirname, '..'), DIST = path.join(ROOT, 'dist'), STORE = path.join(ROOT, 'audit', 'quotes');
const FILES = ['malaysia.js', 'sickness.js', 'enrich.js', 'oncrop.js', 'chem.js'];
const INLINE = /"quote": ("(?:[^"\\]|\\.)*")/g, REF = /"q": (\d+)/g;

function strip() {
  fs.mkdirSync(STORE, { recursive: true });
  const out = {};
  for (const f of FILES) {
    const file = path.join(DIST, f), text = fs.readFileSync(file, 'utf8');
    const inline = (text.match(INLINE) || []).length, refs = (text.match(REF) || []).length;
    if (!inline) { out[f] = 'kept'; continue; }                       // already stripped
    if (refs) throw new Error(`${f}: has both inline quotes and quote references; rebuild the whole file`);
    const list = [];
    fs.writeFileSync(file, text.replace(INLINE, (_, s) => { list.push(JSON.parse(s)); return '"q": ' + (list.length - 1); }));
    fs.writeFileSync(path.join(STORE, f.replace(/\.js$/, '.json')), JSON.stringify(list, null, 0).replace(/","/g, '",\n"') + '\n');
    out[f] = list.length;
  }
  return out;
}

function quotesFor(f) {
  const p = path.join(STORE, f.replace(/\.js$/, '.json'));
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : [];
}

// Text of a dist data file with its quotes back inline (exactly as the builder wrote it, give or take escaping).
function restore(f, text = fs.readFileSync(path.join(DIST, f), 'utf8')) {
  if (!FILES.includes(f)) return text;
  const list = quotesFor(f);
  return text.replace(REF, (_, n) => {
    if (!(n in list)) throw new Error(`${f}: quote ${n} missing from audit/quotes`);
    return '"quote": ' + JSON.stringify(list[n]);
  });
}

module.exports = { strip, restore, FILES };
if (require.main === module) console.log('quotes:', strip());
