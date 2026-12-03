// Findable pages: one static HTML page per record and language, so search engines can index each disease.
// The page body is the app's own record view (openDetail, run here as the tests run the app), turned into a plain
// document: tabs become sections, symptom chips link into the app, close/share/print buttons are dropped.
// Output goes to the published root only (d/<lang>/<id>/index.html, d/<lang>/index.html, sitemap.xml), not dist/:
// the app never loads these files. People who already have the app installed are sent from a record page to the same
// record in the app by the service worker (dist/sw.js). Run by scripts/sync-pages.cjs; tests/check.cjs keeps it current.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { unpack } = require('./quotes.cjs');
const ROOT = path.resolve(__dirname, '..'), DIST = path.join(ROOT, 'dist'), OUT = path.join(ROOT, 'd');
const BASE = 'https://stanleywoosweeleong.github.io/agripathogenlibrary/';
const LANGS = { en: 'en', zh: 'zh-Hans', ms: 'ms' }, LNAME = { en: 'English', zh: '中文', ms: 'Bahasa Melayu' };
const SCRIPTS = ['data.js', 'tropical.js', 'malaysia.js', 'sickness.js', 'pathogens.js', 'enrich.js', 'oncrop.js', 'chem.js', 'app.js'];
const W = {
  title: { en: 'signs, look-alikes and what works', zh: '症状、易混淆问题与防治', ms: 'tanda, masalah yang serupa dan apa yang berkesan' },
  open: { en: 'Open in the app', zh: '在应用中打开', ms: 'Buka dalam aplikasi' },
  all: { en: 'All diseases A–Z', zh: '全部病害', ms: 'Semua penyakit A–Z' },
  allTitle: { en: 'Crop disease library A–Z', zh: '作物病害库：全部病害', ms: 'Pustaka penyakit tanaman A–Z' },
  allDesc: { en: 'Every crop disease in Fieldwise: what it looks like, how to tell it apart, and how that kind of pathogen is really handled. Every claim is sourced.', zh: 'Fieldwise 收录的全部作物病害：症状、如何区分，以及这类病原的正确处理方法。每项内容都有出处。', ms: 'Semua penyakit tanaman dalam Fieldwise: rupanya, cara membezakannya, dan cara sebenar patogen itu dikendalikan. Setiap maklumat ada sumbernya.' },
  foot: { en: 'Fieldwise · an educational crop-health reference. Check with your local authorities which products are registered, and follow the label.', zh: 'Fieldwise · 作物健康教育参考。请向当地主管部门确认哪些产品已登记，并按标签使用。', ms: 'Fieldwise · rujukan pendidikan kesihatan tanaman. Semak dengan pihak berkuasa tempatan produk mana yang berdaftar, dan ikut label.' },
};
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const clip = (s, n) => s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';

function app(lang) {
  const els = new Map();
  const el = s => { if (!els.has(s)) els.set(s, { innerHTML: '', textContent: '', style: {}, value: '', dataset: {}, focus() {}, showModal() { this.open = true }, close() { this.open = false }, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, setAttribute() {}, classList: { toggle() {}, add() {}, remove() {} } }); return els.get(s) };
  const mem = new Map([['fw-lang', JSON.stringify(lang)]]);
  const c = { console, document: { querySelector: el, querySelectorAll: () => [], documentElement: {}, addEventListener() {}, body: {} }, window: { addEventListener() {}, scrollTo() {} }, navigator: { onLine: true }, location: { hash: '' }, history: { pushState() {}, replaceState() {} }, localStorage: { getItem: k => mem.get(k) || null, setItem: (k, v) => mem.set(k, v) }, setTimeout: () => 1, clearTimeout() {}, Intl, Date, crypto: require('node:crypto').webcrypto };
  vm.createContext(c);
  for (const f of SCRIPTS) vm.runInContext(unpack(f), c);
  return { run: s => vm.runInContext(s, c), detail: id => { vm.runInContext(`openDetail(${JSON.stringify(id)})`, c); return el('#detail').innerHTML } };
}

// The app's record view as a static document.
function body(html, up) {
  let h = html
    .replace(/<button[^>]*\bid="(?:close|share|print)"[^>]*>[\s\S]*?<\/button>/g, '')
    .replace(/<div class="rec-tabs"[\s\S]*?<\/div>/, '')
    .replace(/<section class="rec-panel"[^>]*>/g, '<section class="rec-panel">')
    .replace(/class="print-only"/g, 'class="sp-section"')
    .replace(/<button[^>]*\bdata-sick-open="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g, (_, k, inner) => `<a class="sp-chip" href="${up}#sick/${esc(k)}">${inner}</a>`);
  if (/<button/.test(h)) throw new Error('pages: an app button was not converted: ' + h.match(/<button[^>]*>/)[0]);
  return h;
}

function page({ lang, title, desc, url, alt, rel, up, head = '', main }) {
  return `<!doctype html><html lang="${LANGS[lang]}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#143f35">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}">
${Object.keys(LANGS).map(l => `<link rel="alternate" hreflang="${LANGS[l]}" href="${alt(l)}">`).join('')}<link rel="alternate" hreflang="x-default" href="${alt('en')}">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${BASE}icon-512-v2.png">
<link rel="manifest" href="${up}manifest.webmanifest"><link rel="icon" href="${up}icon-v2.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${up}apple-touch-icon-v2.png"><link rel="stylesheet" href="${up}style.css">${head}</head>
<body class="static-page"><div class="sp-top" role="banner"><a class="sp-brand" href="${up}"><img src="${up}icon-v2.svg" alt="" width="30" height="30">Fieldwise</a><div class="sp-langs" role="navigation" aria-label="Language">${Object.keys(LANGS).map(l => l === lang ? `<span aria-current="page">${LNAME[l]}</span>` : `<a href="${rel(l)}" hreflang="${LANGS[l]}" lang="${LANGS[l]}">${LNAME[l]}</a>`).join('')}</div></div>
<main class="sp-main">${main}</main>
<div class="sp-foot" role="contentinfo"><a href="${up}d/${lang}/">${esc(W.all[lang])}</a><span>${esc(W.foot[lang])}</span></div></body></html>
`;
}

function build() {
  const files = new Map(), urls = [BASE];
  for (const lang of Object.keys(LANGS)) {
    const a = app(lang);
    const recs = a.run('DB.map(d=>({id:d.id,name:t(d.name),sci:d.sci,group:d.group,groupName:t(GROUPS[d.group]),crops:(d.crops||[]).map(c=>CROPS[c]?t(CROPS[c]):c)}))');
    const order = a.run('GROUP_ORDER');
    for (const r of recs) {
      const up = '../../../', url = `${BASE}d/${lang}/${r.id}/`;
      const html = a.detail(r.id), rec = html.match(/<section class="rec-panel"[^>]*data-panel="rec"[^>]*>([\s\S]*?)<\/section>/);
      // Description: what growers see (the Recognise text), else the first guidance paragraph; led by the crops.
      const paras = s => [...(s || '').matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m => text(m[1])).filter(x => x.length > 50);
      const seen = paras((html.match(/<section class="recognise">([\s\S]*?)<\/section>/) || [])[1])[0] || paras(rec && rec[1])[0] || paras(html.split('data-panel="do"')[1])[0] || r.sci;
      const crops = r.crops.slice(0, 4).join(', ') + (r.crops.length > 4 ? '…' : '');
      const desc = clip(`${crops ? crops + ' · ' : ''}${seen}`, 158);
      const few = r.crops.slice(0, 3).join(', ');
      const sci = (r.sci || '').split(' (')[0].replace(/ species complex$/, ''), inName = sci && r.name.toLowerCase().includes(sci.split(' ').slice(0, 2).join(' ').toLowerCase());
      const title = `${r.name}${sci && !inName ? ` (${sci})` : ''}${few && !r.name.toLowerCase().includes(r.crops[0].toLowerCase()) ? ` · ${few}` : ''}: ${W.title[lang]} | Fieldwise`;
      files.set(`d/${lang}/${r.id}/index.html`, page({ lang, title, desc, url, up, alt: l => `${BASE}d/${l}/${r.id}/`, rel: l => `../../${l}/${r.id}/`,
        main: `<p class="sp-open"><a class="share-btn wa" href="${up}#pathogen/${esc(r.id)}">${esc(W.open[lang])}</a></p><article class="sp-record">${body(html, up)}</article>` }));
      urls.push(url);
    }
    const groups = order.filter(g => recs.some(r => r.group === g)).concat([...new Set(recs.map(r => r.group))].filter(g => !order.includes(g)));
    const list = groups.map(g => { const rs = recs.filter(r => r.group === g).sort((x, y) => x.name.localeCompare(y.name, LANGS[lang]));
      return `<section><h2>${esc(rs[0].groupName)}</h2><ul class="sp-list">${rs.map(r => `<li><a href="${r.id}/">${esc(r.name)}</a>${r.sci && !r.name.includes(r.sci) ? ` <i>${esc(r.sci)}</i>` : ''}</li>`).join('')}</ul></section>` }).join('');
    files.set(`d/${lang}/index.html`, page({ lang, title: `${W.allTitle[lang]} | Fieldwise`, desc: W.allDesc[lang], url: `${BASE}d/${lang}/`, up: '../../', alt: l => `${BASE}d/${l}/`, rel: l => `../${l}/`,
      main: `<h1>${esc(W.allTitle[lang])}</h1><p class="muted">${esc(W.allDesc[lang])}</p><p class="sp-open"><a class="share-btn wa" href="../../">${esc(W.open[lang])}</a></p>${list}` }));
    urls.push(`${BASE}d/${lang}/`);
  }
  files.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
  return files;
}

function write() {
  const files = build();
  fs.rmSync(OUT, { recursive: true, force: true });
  for (const [rel, content] of files) { const p = path.join(ROOT, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, content); }
  return files.size;
}

module.exports = { build, write, BASE };
if (require.main === module) console.log('pages:', write());
