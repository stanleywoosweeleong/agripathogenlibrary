// Show the home screen before the data arrives. The app is run here (as the tests run it) once per language; its home
// screen (sidebar, top bar, main, footer) and a small boot script are written into dist/index.html between the
// PRERENDER markers. In the browser the boot script fills the page straight away, applies the saved theme and text size,
// shows the language picker on a first visit, and remembers taps on page buttons until the app takes over.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { restore } = require('./quotes.cjs');
const DIST = path.resolve(__dirname, '..', 'dist');
const SCRIPTS = ['data.js', 'tropical.js', 'malaysia.js', 'sickness.js', 'pathogens.js', 'enrich.js', 'oncrop.js', 'chem.js', 'app.js'];
const LOADING = { en: 'Loading the library…', zh: '正在载入病原库…', ms: 'Memuatkan pustaka…' };
const START = '<!--PRERENDER-->', END = '<!--/PRERENDER-->';

function home(lang) {
  const elements = new Map(), memory = new Map([['fw-lang', JSON.stringify(lang)]]);
  const element = s => { if (!elements.has(s)) elements.set(s, { innerHTML: '', textContent: '', style: {}, value: '', dataset: {}, focus() {}, showModal() { this.open = true }, close() { this.open = false } }); return elements.get(s) };
  const ctx = { console, document: { querySelector: element, documentElement: {}, addEventListener() {} }, window: { addEventListener() {}, scrollTo() {} }, navigator: { onLine: true }, location: { hash: '' }, localStorage: { getItem: k => memory.get(k) || null, setItem: (k, v) => memory.set(k, v) }, setTimeout: () => 1, clearTimeout() {}, Intl, Date, crypto: require('node:crypto').webcrypto };
  vm.createContext(ctx);
  for (const f of SCRIPTS) vm.runInContext(restore(f), ctx);
  vm.runInContext("route='library';q='';recent=[];shell()", ctx);
  return ['#sidebar', '#topbar', '#main', '#footer'].map(s => element(s).innerHTML);
}

function block() {
  const pages = {};
  for (const l of ['en', 'zh', 'ms']) pages[l] = [...home(l), LOADING[l]];
  const data = JSON.stringify(pages).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16));
  return `${START}<script>(function(){var P=${data},d=document,h=d.documentElement,w=window;
function get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}
var th=get('fw-theme'),sc={standard:1,large:1.15,xlarge:1.3}[get('fw-scale')]||1,dark=th==='dark'||(th==='auto'&&!!(w.matchMedia&&w.matchMedia('(prefers-color-scheme: dark)').matches));
h.setAttribute('data-mode',dark?'dark':'light');h.style.setProperty('--text-scale',sc);var m=d.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',dark?'#0b1f19':'#143f35');
h.classList.add('booting');
function fill(l){var p=P[l];if(!p||w.FW_READY)return;h.lang=l==='zh'?'zh-Hans':l;['sidebar','topbar','main','footer'].forEach(function(id,i){var e=d.getElementById(id);if(e)e.innerHTML=p[i]});d.getElementById('main').setAttribute('data-loading',p[4])}
var u=(location.search.match(/[?&]lang=(en|zh|ms)\b/)||[])[1],l=u||get('fw-lang'),pick=d.getElementById('langpick');
if(P[l])fill(l);else{fill('en');if(pick){pick.hidden=false;d.body.classList.add('picking')}}
d.addEventListener('click',function(e){if(w.FW_READY)return;var b=e.target.closest&&e.target.closest('button');if(!b)return;
if(b.dataset.pickLang&&P[b.dataset.pickLang]){try{localStorage.setItem('fw-lang',JSON.stringify(b.dataset.pickLang))}catch(x){}if(pick)pick.hidden=true;d.body.classList.remove('picking');fill(b.dataset.pickLang)}
else if(b.dataset.route)location.hash=b.dataset.route;
else if(b.hasAttribute('data-share-app')){try{sessionStorage.setItem('fw-share','1')}catch(x){}location.hash='settings'}});
})();</script>${END}`;
}

function write() {
  const file = path.join(DIST, 'index.html');
  let html = fs.readFileSync(file, 'utf8');
  const i = html.indexOf(START), j = html.indexOf(END);
  const anchor = '<script src="./data.js"></script>';
  html = i >= 0 ? html.slice(0, i) + block() + html.slice(j + END.length) : html.replace(anchor, block() + anchor);
  fs.writeFileSync(file, html);
}

module.exports = { block, home, write };
if (require.main === module) { write(); console.log('Pre-rendered the home screen into dist/index.html.'); }
