// Run: node tests/update-test.cjs dist   (needs Playwright + Chromium). Adapted from the pwa-autoupdate-language-onboarding skill.
/* Browser test for the self-updating service worker + toast.
   Usage: node update-test.js /path/to/app   (needs Playwright + Chromium)
   Works on a throwaway COPY of the app, so the real files are never edited.
   Adjust TOAST / REFRESH selectors if the app names them differently. */
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os");

const SRC = path.resolve(process.argv[2] || ".");
const TOAST = "#update", REFRESH = "#updatego";
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "pwa-update-"));
fs.cpSync(SRC, ROOT, { recursive: true, filter: f => !f.includes(`${path.sep}.git`) });

let fail = false;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png",
                ".json": "application/json", ".webmanifest": "application/manifest+json" };
const srv = http.createServer((q, r) => {
  if (fail) { r.writeHead(503); return r.end("ERROR PAGE"); }
  const u = decodeURIComponent(q.url.split("?")[0]);
  const f = path.join(ROOT, u.endsWith("/") ? u + "index.html" : u);
  fs.stat(f, (e, s) => (e || !s.isFile()) ? (r.writeHead(404), r.end("nf"))
    : (r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream",
        "last-modified": s.mtime.toUTCString(), "cache-control": "max-age=600" }), fs.createReadStream(f).pipe(r)));
}).listen(0);

(async () => {
  const U = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(), c = await b.newContext(), p = await c.newPage();
  const errs = []; p.on("pageerror", e => errs.push(String(e)));
  const toast = () => p.evaluate(s => { const t = document.querySelector(s); return !!t && !t.hidden && getComputedStyle(t).display !== "none"; }, TOAST);
  const results = []; const check = (name, ok) => { results.push(ok); console.log(ok ? "PASS" : "FAIL", name); };

  await p.goto(U); await p.waitForFunction(() => navigator.serviceWorker.controller); await p.waitForTimeout(1000);
  check("fresh install: no toast", !(await toast()));
  await p.reload(); await p.waitForTimeout(1000);
  check("reload with no change: no toast", !(await toast()));

  const idx = path.join(ROOT, "index.html"), orig = fs.readFileSync(idx, "utf8");
  fs.writeFileSync(idx, orig.replace("</body>", "<i id=\"__new\"></i></body>"));
  await p.reload();
  const shown = await p.waitForSelector(`${TOAST}:not([hidden])`, { timeout: 8000 }).then(() => true, () => false);
  check("index.html changed: toast appears", shown);
  check("…while the old page is still showing", !(await p.$("#__new")));
  // click through script: a first-launch overlay (e.g. a language picker) may sit on top of the toast
  if (shown) { await Promise.all([p.waitForNavigation(), p.evaluate(s => document.querySelector(s).click(), REFRESH)]); await p.waitForTimeout(1000); }
  check("Refresh loads the new page", !!(await p.$("#__new")));
  check("…and the toast is gone", !(await toast()));

  fail = true; await p.reload(); await p.waitForTimeout(800);
  check("server returns 503: app still loads", !(await p.evaluate(() => document.body.innerText.includes("ERROR PAGE"))) && !!(await p.$("#__new")));
  await c.setOffline(true); await p.reload().catch(() => {});
  check("offline: app still loads", !!(await p.$("#__new")));
  check("no page errors", errs.length === 0); if (errs.length) console.log(errs);

  await b.close(); srv.close(); fs.rmSync(ROOT, { recursive: true, force: true });
  process.exit(results.every(Boolean) ? 0 : 1);
})();
