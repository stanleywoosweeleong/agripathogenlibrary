/* Self-updating service worker: no version number to bump on deploys.

   The app opens instantly from the current release saved on the device. When a page sends "check",
   every app file is downloaded into a NEW staging cache. Only when every file arrived intact does the
   worker switch to it, all at once; otherwise the staging copy is thrown away and the current release
   keeps serving. So the app can never mix files from two releases. A release cache is never modified
   after it becomes current. Pages can ask "status" to learn whether a complete release is saved. */
'use strict';

const PREFIX = 'fieldwise-';            // only this app's caches are ever deleted
const META = 'fieldwise-meta';          // holds the name of the current release cache
const LEGACY = 'fieldwise-shell';       // the single cache used before staged releases
const POINTER = './__current-release';
const INDEX = './index.html';
const SHELL = [INDEX, './style.css', './data.js', './tropical.js', './malaysia.js', './sickness.js', './pathogens.js',
  './enrich.js', './oncrop.js', './chem.js', './app.js', './manifest.webmanifest', './icon-v2.svg', './qr-app.svg', './icon-192-v2.png', './icon-512-v2.png',
  './icon-maskable-512-v2.png', './apple-touch-icon-v2.png'];

let current = null;   // name of the current release cache (memoised)

/* Each page stays on the release it was loaded from: a page that opened on release 1 keeps getting release 1
   files even if release 2 becomes current while it is still loading. Bindings are kept in memory and in the
   META cache (the browser may restart this worker at any time). */
const bound = new Map();
const bindKey = id => './__client/' + encodeURIComponent(id);
async function bind(clientId, name) {
  if (!clientId || !name) return;
  bound.set(clientId, name);
  await (await caches.open(META)).put(bindKey(clientId), new Response(name));
}
async function releaseFor(clientId) {
  if (clientId) {
    if (bound.has(clientId)) return bound.get(clientId);
    const r = await (await caches.open(META)).match(bindKey(clientId));
    if (r) { const name = await r.text(); if (await caches.has(name)) { bound.set(clientId, name); return name; } }
    const name = await getCurrent();   // a page this worker has not seen yet: pin it to what it gets now
    await bind(clientId, name);
    return name;
  }
  return getCurrent();
}
// Pages that were open before this worker took over (e.g. the very first install) are pinned at take-over.
async function bindOpenPages() {
  const name = await getCurrent();
  for (const c of await self.clients.matchAll({ type: 'window' })) if (!bound.has(c.id) && !(await (await caches.open(META)).match(bindKey(c.id)))) await bind(c.id, name);
}

async function getCurrent() {
  if (current) return current;
  const r = await (await caches.open(META)).match(POINTER);
  if (r) return (current = await r.text());
  if (await caches.has(LEGACY)) return (current = LEGACY);   // device still on the pre-staging release
  return null;
}
async function setCurrent(name) {
  await (await caches.open(META)).put(POINTER, new Response(name, { headers: { 'content-type': 'text/plain' } }));
  current = name;
}

// Saved copies are labelled "no-cache": GitHub Pages marks files fresh for 10 minutes, and the browser would
// otherwise reuse an in-memory copy of a script after Refresh instead of asking this worker for the new one.
function relabel(body, res) {
  const h = new Headers(res.headers); h.set('cache-control', 'no-cache');
  return new Response(body, { status: 200, statusText: 'OK', headers: h });
}
function sameBytes(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a), y = new Uint8Array(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}

// Is every app file present in this cache?
async function complete(name) {
  if (!name || !(await caches.has(name))) return false;
  const c = await caches.open(name);
  return (await Promise.all(SHELL.map(u => c.match(u)))).every(Boolean);
}

/* Download a full release into a fresh cache. Resolves {ok, changed}:
   ok      - a complete release is in place afterwards (the new one, or the unchanged current one)
   changed - a different release just became current (so open pages can offer Refresh) */
async function stage() {
  const before = await getCurrent();
  const name = PREFIX + 'r' + Date.now();
  const staging = await caches.open(name);
  try {
    let differs = !before;
    const old = before ? await caches.open(before) : null;
    for (const url of SHELL) {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res || !res.ok) throw new Error('download failed: ' + url);
      const body = await res.arrayBuffer();
      if (!differs) {
        const prev = old && await old.match(url);
        differs = !prev || !sameBytes(await prev.arrayBuffer(), body);
      }
      await staging.put(url, relabel(body, res));
    }
    if (!(await complete(name))) throw new Error('staging incomplete');
    // Same content as the current release: keep it, unless the device is still on the pre-staging cache.
    if (!differs && before !== LEGACY && await complete(before)) { await caches.delete(name); return { ok: true, changed: false }; }
    await setCurrent(name);                      // the switch: one write, all files at once
    await dropOldReleases();
    return { ok: true, changed: differs && !!before };
  } catch (err) {
    await caches.delete(name);                   // never leave a half release behind
    return { ok: await complete(before), changed: false };
  }
}

// Delete this app's other caches (old releases, the legacy cache, old fieldwise-vNN caches). Cache Storage is
// shared by every project page on <user>.github.io, so caches without our prefix belong to other apps and are kept.
async function dropOldReleases() {
  const live = new Set((await self.clients.matchAll({ includeUncontrolled: true })).map(c => c.id));
  const meta = await caches.open(META);
  const keep = new Set([META, await getCurrent()]);
  for (const req of await meta.keys()) {
    const m = new URL(req.url).pathname.match(/__client\/(.+)$/);
    if (!m) continue;
    const id = decodeURIComponent(m[1]);
    if (live.has(id)) keep.add(await (await meta.match(req)).text());
    else { await meta.delete(req); bound.delete(id); }
  }
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && !keep.has(k)) await caches.delete(k);
}

// Checks run one after another, so two overlapping checks can never interleave.
let queue = Promise.resolve();
const checkOnce = () => (queue = queue.catch(() => {}).then(stage));

// Install succeeds only if a complete release exists afterwards (a new one, or the device's current one).
self.addEventListener('install', e => {
  e.waitUntil(checkOnce().then(r => { if (!r.ok) throw new Error('no complete release'); return self.skipWaiting(); }));
});
self.addEventListener('activate', e => { e.waitUntil(dropOldReleases().then(() => self.clients.claim()).then(bindOpenPages)); });

// Everything is served from the current release only; files it lacks come from the network and are not mixed in.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  // Findable record pages (d/<lang>/<id>/, scripts/pages.cjs): someone who already has the app gets the same record in
  // the app, which works offline. The A-Z lists and visitors without the app get the page itself from the network.
  if (req.mode === 'navigate') {
    const rel = url.pathname.slice(new URL(self.registration.scope).pathname.length);
    const m = rel.match(/^d\/(en|zh|ms)\/([^/]+)\/(?:index\.html)?$/);
    // The page's language travels with the redirect (?lang=, for this visit only).
    if (m) { e.respondWith((async () => (await getCurrent()) ? Response.redirect(new URL('./?lang=' + m[1] + '#pathogen/' + m[2], self.registration.scope).href, 302) : fetch(req))()); return; }
    if (/^d\//.test(rel)) return;
  }
  e.respondWith((async () => {
    let name;
    if (req.mode === 'navigate') { name = await getCurrent(); e.waitUntil(bind(e.resultingClientId, name)); }
    else name = await releaseFor(e.clientId);
    if (name) {
      const c = await caches.open(name);
      const hit = await c.match(req.mode === 'navigate' ? INDEX : req, { ignoreSearch: req.mode === 'navigate' });
      if (hit) return hit;
    }
    return fetch(req);
  })());
});

self.addEventListener('message', e => {
  if (e.data === 'check') {
    e.waitUntil(checkOnce().then(async r => {
      await dropOldReleases();
      const list = await self.clients.matchAll({ type: 'window' });
      list.forEach(c => { c.postMessage({ type: 'status', complete: r.ok }); if (r.changed) c.postMessage('updated'); });
    }));
  } else if (e.data === 'status' && e.ports[0]) {
    e.waitUntil(getCurrent().then(complete).then(ok => e.ports[0].postMessage({ type: 'status', complete: ok })));
  }
});
