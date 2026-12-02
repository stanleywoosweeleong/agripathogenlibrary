/* Self-updating service worker: no version number to bump on deploys.
   The app opens instantly from the saved copy; then the page sends "check",
   every app file is re-fetched past the HTTP cache, the saved copy is
   refreshed, and if any file came back different every open window is told
   "updated" so it can offer a Refresh. */
'use strict';

const CACHE_PREFIX = 'fieldwise-';   // only this app's caches are ever deleted
const CACHE = 'fieldwise-shell';     // fixed name; never changes between deploys
const INDEX = './index.html';
const SHELL = [INDEX, './style.css', './data.js', './tropical.js', './malaysia.js', './sickness.js', './pathogens.js',
  './enrich.js', './app.js', './manifest.webmanifest', './icon-v2.svg', './icon-192-v2.png', './icon-512-v2.png',
  './icon-maskable-512-v2.png', './apple-touch-icon-v2.png'];

// Saved copies are relabelled "no-cache": GitHub Pages marks files fresh for 10 minutes, and the browser would
// otherwise reuse an in-memory copy of a script after Refresh instead of asking this worker for the new one.
function relabel(res) {
  const h = new Headers(res.headers); h.set('cache-control', 'no-cache');
  return res.arrayBuffer().then(body => new Response(body, { status: res.status, statusText: res.statusText, headers: h }));
}

function sameBytes(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a), y = new Uint8Array(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}

// Fetch one file past the HTTP cache (GitHub Pages marks files fresh for 10 minutes) and store it.
// Resolves true only when a saved copy existed and the new one differs. Errors and non-200 responses
// leave the saved copy alone, so a 404/503 from the host can never replace the app.
function refresh(url) {
  return fetch(url, { cache: 'no-cache' }).then(res => {
    if (!res || !res.ok) return false;
    return caches.open(CACHE).then(c => c.match(url).then(old =>
      Promise.all([old ? old.arrayBuffer() : null, res.clone().arrayBuffer()]).then(([a, b]) => {
        const changed = !!a && !sameBytes(a, b);
        return relabel(res).then(r => c.put(url, r)).then(() => changed);
      })));
  }).catch(() => false);
}

// Fieldwise ships its content in several files, so a change to any of them counts as an update.
const refreshShell = () => Promise.all(SHELL.map(refresh)).then(changed => changed.some(Boolean));
// Checks run one after another: two overlapping checks could otherwise let an older download
// overwrite a newer one that was already saved (and announced).
let queue = Promise.resolve(false);
const checkOnce = () => (queue = queue.catch(() => false).then(refreshShell));

// Safe to take over at once: the cache name is stable, so a new worker never strands an open page.
self.addEventListener('install', e => { e.waitUntil(checkOnce().then(() => self.skipWaiting())); });

// Delete only this app's other caches (the old fieldwise-vNN ones). Cache Storage is shared by every
// project page on <user>.github.io, so caches without our prefix belong to other apps and are kept.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.map(k => (k.startsWith(CACHE_PREFIX) && k !== CACHE) ? caches.delete(k) : null)))
    .then(() => self.clients.claim()));
});

// Navigations get the saved app instantly; other same-origin files are cache first; other sites are left alone.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.open(CACHE).then(c => c.match(INDEX)).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); relabel(copy).then(r => caches.open(CACHE).then(c => c.put(INDEX, r))); }
      return res;
    })));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(req)).then(hit => hit || fetch(req).then(res => {
    if (res && res.status === 200 && res.type === 'basic') { const copy = res.clone(); relabel(copy).then(r => caches.open(CACHE).then(c => c.put(req, r))); }
    return res;
  })));
});

// "check" from a page: refresh every app file and, if anything changed, tell every open window.
self.addEventListener('message', e => {
  if (e.data !== 'check') return;
  e.waitUntil(checkOnce().then(changed => changed &&
    self.clients.matchAll({ type: 'window' }).then(list => list.forEach(c => c.postMessage('updated')))));
});
