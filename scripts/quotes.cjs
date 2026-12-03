// Packing of the shipped data files, run by scripts/sync-pages.cjs before publishing.
//
// Builders write data files in full form: every source is "label": ..., "url": ..., "quote": ... . Two things are taken
// out of what visitors download:
//  - the verbatim quotes, which the app never shows, go to audit/quotes/<file>.json;
//  - each source's label and link are stored once, in SRC_TABLE at the end of data.js (loaded first), and the data
//    files carry ...S(<source>,<quote>) instead (S rebuilds {label, url, q} when the page runs).
// `unpack` gives back the full form for the checkers (tests, scripts/audit-citations.py). `pack` always starts from the
// full form of every file, so a freshly built file (inline quotes) and already packed ones can be mixed safely.
const fs = require('node:fs'), path = require('node:path');
const ROOT = path.resolve(__dirname, '..'), DIST = path.join(ROOT, 'dist'), STORE = path.join(ROOT, 'audit', 'quotes');
const FILES = ['malaysia.js', 'sickness.js', 'enrich.js', 'oncrop.js', 'chem.js'];
const STR = '"(?:[^"\\\\]|\\\\.)*"';
const FULL = new RegExp(`"label": (${STR}), "url": (${STR}), "quote": (${STR})`, 'g');
const PACKED = /\.\.\.S\((\d+),(\d+)\)/g, OLD_REF = /"q": (\d+)/g;
const T_START = '\n// SOURCE TABLE (written by scripts/quotes.cjs)', T_END = '// END SOURCE TABLE\n';

const readJSON = (p, d) => fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : d;
const quotesFor = f => readJSON(path.join(STORE, f.replace(/\.js$/, '.json')), []);
function table() {
  const js = fs.readFileSync(path.join(DIST, 'data.js'), 'utf8'), m = js.match(/const SRC_TABLE=(\[.*\]);/);
  return m ? JSON.parse(m[1]) : [];
}

// Full form of a data file: quotes inline, every source spelled out.
function unpack(f, text = fs.readFileSync(path.join(DIST, f), 'utf8'), tab = table()) {
  if (!FILES.includes(f)) return text;
  const list = quotesFor(f);
  const quote = n => { if (!(n in list)) throw new Error(`${f}: quote ${n} missing from audit/quotes`); return JSON.stringify(list[n]); };
  return text
    .replace(PACKED, (_, i, n) => { if (!tab[i]) throw new Error(`${f}: source ${i} missing from SRC_TABLE`); return `"label": ${JSON.stringify(tab[i][0])}, "url": ${JSON.stringify(tab[i][1])}, "quote": ${quote(n)}`; })
    .replace(OLD_REF, (_, n) => '"quote": ' + quote(n));
}

function pack() {
  const tab = table(), full = Object.fromEntries(FILES.map(f => [f, unpack(f, undefined, tab)]));
  const ids = new Map(), rows = [];
  fs.mkdirSync(STORE, { recursive: true });
  const counts = {};
  for (const f of FILES) {
    const list = [];
    const out = full[f].replace(FULL, (_, l, u, q) => {
      const key = l + '\u0000' + u;
      if (!ids.has(key)) { ids.set(key, rows.length); rows.push([JSON.parse(l), JSON.parse(u)]); }
      list.push(JSON.parse(q));
      return `...S(${ids.get(key)},${list.length - 1})`;
    });
    if (/"quote": "/.test(out)) throw new Error(`${f}: a quote is not in "label", "url", "quote" order; fix the builder`);
    fs.writeFileSync(path.join(DIST, f), out);
    fs.writeFileSync(path.join(STORE, f.replace(/\.js$/, '.json')), '[\n' + list.map(q => JSON.stringify(q)).join(',\n') + '\n]\n');
    counts[f] = list.length;
  }
  const dataFile = path.join(DIST, 'data.js');
  let data = fs.readFileSync(dataFile, 'utf8');
  const i = data.indexOf(T_START);
  if (i >= 0) data = data.slice(0, i) + data.slice(data.indexOf(T_END, i) + T_END.length);
  data = data.replace(/\n*$/, '\n') + T_START + '\nconst SRC_TABLE=' + JSON.stringify(rows) + ';\nconst S=(i,q)=>({label:SRC_TABLE[i][0],url:SRC_TABLE[i][1],q});\n' + T_END;
  fs.writeFileSync(dataFile, data);
  return { sources: rows.length, quotes: counts };
}

module.exports = { pack, unpack, restore: unpack, FILES };
if (require.main === module) console.log(pack());
