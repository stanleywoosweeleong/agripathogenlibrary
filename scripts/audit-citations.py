#!/usr/bin/env python3
"""Usage: python3 scripts/audit-citations.py [--strict]

Re-audit the citations in dist/malaysia.js, the per-crop sections in dist/oncrop.js and the handling guides in dist/sickness.js.

For every record source, Malaysian report and added host, download the cited page and
check that the stored quote still appears in it. Needs network access; PDFs need
`pdftotext` (poppler-utils). Run before each release:

    python3 scripts/audit-citations.py

Exit code 1 if any citation is not found. Pages that block automated downloads are
reported as UNREACHABLE and must be checked by hand in a browser.
"""
import html, json, re, shutil, subprocess, sys, tempfile, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

DIST = Path(__file__).resolve().parent.parent / 'dist'
SRC = DIST / 'malaysia.js'
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36'


def read(name):
    """A dist data file in full form: sources spelled out, verbatim quotes back inline (see scripts/quotes.cjs)."""
    text = (DIST / name).read_text(encoding='utf8')
    store = DIST.parent / 'audit' / 'quotes' / name.replace('.js', '.json')
    quotes = json.loads(store.read_text(encoding='utf8')) if store.exists() else []
    data = (DIST / 'data.js').read_text(encoding='utf8')
    m = re.search(r'const SRC_TABLE=(\[.*\]);', data)
    table = json.loads(m.group(1)) if m else []
    q = lambda n: json.dumps(quotes[int(n)], ensure_ascii=False)
    text = re.sub(r'\.\.\.S\((\d+),(\d+)\)', lambda m: '"label": %s, "url": %s, "quote": %s' % (
        json.dumps(table[int(m.group(1))][0], ensure_ascii=False), json.dumps(table[int(m.group(1))][1], ensure_ascii=False), q(m.group(2))), text)
    return re.sub(r'"q": (\d+)', lambda m: '"quote": ' + q(m.group(1)), text)


def block(js, name):
    body = js.split(f'const {name}=[\n', 1)[1].split('\n];', 1)[0] if f'const {name}=[\n' in js else ''
    return [json.loads(line.rstrip(',')) for line in body.splitlines() if line.strip()]


def norm(s):
    return re.sub(r'[^a-z0-9]+', ' ', html.unescape(s).lower()).strip()


def fetch(url):
    """Download with urllib; if that fails (TLS through a proxy, slow servers), retry once with curl."""
    try:
        return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60).read()
    except Exception:  # noqa: BLE001
        if not shutil.which('curl'):
            raise
        r = subprocess.run(['curl', '-sfL', '--max-time', '120', '-A', UA, url], capture_output=True)
        if r.returncode or not r.stdout:
            raise RuntimeError(f'curl failed ({r.returncode})')
        return r.stdout


def page_text(url):
    pmc = re.search(r'pmc\.ncbi\.nlm\.nih\.gov/articles/(PMC\d+)', url)
    if pmc:  # PMC blocks scripts; Europe PMC serves the same full text, NCBI's BioC API as a fallback.
        try:
            req = urllib.request.Request(f'https://www.ebi.ac.uk/europepmc/webservices/rest/{pmc.group(1)}/fullTextXML', headers={'User-Agent': UA})
            raw = urllib.request.urlopen(req, timeout=60).read()
            if len(raw) > 2000:
                return re.sub(r'<[^>]+>', ' ', raw.decode('utf8', 'ignore'))
        except Exception:  # noqa: BLE001
            pass
        req = urllib.request.Request(f'https://www.ncbi.nlm.nih.gov/research/bionlp/RESTful/pmcoa.cgi/BioC_json/{pmc.group(1)}/unicode', headers={'User-Agent': UA})
        out = []
        def walk(o):
            if isinstance(o, dict):
                for k, v in o.items():
                    out.append(v) if k == 'text' and isinstance(v, str) else walk(v)
            elif isinstance(o, list):
                for v in o:
                    walk(v)
        try:
            walk(json.loads(urllib.request.urlopen(req, timeout=60).read()))
        except Exception:  # noqa: BLE001 - not in the open-access set
            pass
        if out:
            return ' '.join(out)
        rec = json.loads(fetch(f'https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=PMCID:{pmc.group(1)}&resultType=core&format=json'))
        r = (rec.get('resultList', {}).get('result') or [{}])[0]
        return (r.get('title') or '') + ' ' + (r.get('abstractText') or '')
    raw = fetch(url)
    if raw[:4] == b'%PDF':
        if not shutil.which('pdftotext'):
            raise RuntimeError('pdftotext not installed')
        with tempfile.NamedTemporaryFile(suffix='.pdf') as f:
            f.write(raw); f.flush()
            return subprocess.run(['pdftotext', '-q', f.name, '-'], capture_output=True, text=True).stdout
    text = raw.decode('utf8', 'ignore')
    text = re.sub(r'(?is)<(script|style)[^>]*>.*?</\1>', ' ', text)
    return re.sub(r'<[^>]+>', ' ', text)


def found(quote, text):
    t = norm(text)
    if norm(quote) in t:
        return True
    parts = [norm(p) for p in re.split(r'\.\.\.|…', quote) if len(norm(p).split()) >= 3]
    if len(parts) > 1 and all(p in t for p in parts):
        return True
    words = norm(quote).split()  # tolerate PDF line-break and table-layout noise
    grams = [' '.join(words[i:i + 3]) for i in range(len(words) - 2)]
    return bool(grams) and sum(g in t for g in grams) / len(grams) >= 0.85


# Confirmed by reading the page; automated matching fails on layout (tables, columns, headings).
MANUAL = {
    'anthracnose + avocado': 'CTAHR PD-58 is an avocado anthracnose sheet naming Colletotrichum gloeosporioides',
    'anthracnose + starfruit': 'DOA carambola pest fact sheet: Glomerella cingulata / C. gloeosporioides, Sabah',
    'starfruit-thread-blight source': 'DOA carambola pest fact sheet: Marasmiellus scandens, white thread blight, Sarawak',
    'starfruit-thread-blight malaysia': 'same DOA document',
    'botrytis + lettuce': 'UC IPM lettuce Botrytis crown rot page names Botrytis cinerea',
    'pb bacterium.works.2': 'NC State bacterial spot page: bacteria move by rain, irrigation and handling wet plants',
    'pb phytoplasma.works.0': 'UMN aster yellows: infected plants should be removed and destroyed',
    'pb protist.works.1': 'NC State clubroot: drainage and raised beds reduce severity',
    'chilli-cercospora source': 'Pacific Pests sheet: Cercospora capsici; hosts Capsicum annuum and C. frutescens',
    # Checked by reading the page text (2026-12): the quote is there, but scanning, markup or layout breaks it up.
    'tmv malaysia': 'JIRCAS TARS 23 (scanned): "tobacco mosaic virus (TMV) ... were isolated from chilli plants in West Malaysia"',
    'tomv malaysia': 'JIRCAS TARS 23 (scanned): "Some tomato plants in Cameron Highlands showed mosaic symptoms ... TMV tomato strain alone"',
    'cmv malaysia': 'JIRCAS TARS 23 (scanned): "cucumber mosaic virus (CMV) ... were isolated from chilli plants in West Malaysia"',
    'tylcv malaysia': 'JIRCAS TARS 23 (scanned): lowland tomato plants with yellow leaf curl symptoms, TYLCV, whiteflies',
    'tswv malaysia': 'JIRCAS TARS 23 (scanned): "tomato spotted wilt virus (TSWV) ... isolated from chilli plants in West Malaysia"',
    'brassica-turnip-mosaic malaysia': 'JIRCAS TARS 23 (scanned): "TuMV, however, was isolated from Pack-Choy ... Johor"',
    'rice-root source': 'CDFA Hirschmanniella oryzae PDF: the "fi" ligature in "finally" is lost in the text layer',
    'rice-root recognise': 'same CDFA PDF, same ligature',
    'onion-stemphylium-leaf-blight source': 'Cornell page: the sentence is split across many inline spans',
    'lookalike-blossom-end-rot look-alike': 'Iowa State page: a link splits the word "disorder"',
    'banana-burrowing-nematode + blackpepper': 'UNIMAS BJRST PDF: a column break interrupts the sentence',
    'multiple-charcoal-rot source': 'Pacific Pests bean charcoal rot sheet: both quoted parts present, one is under three words',
    'chem FRAC 13 | https://www.frac.info/media/s1zfrjqa/frac-code-list-2026.pdf': 'FRAC Code List 2026: table cells read across rows; quote confirmed with pdftotext -layout/-raw',
    'chem FRAC 50 | https://www.frac.info/media/s1zfrjqa/frac-code-list-2026.pdf': 'FRAC Code List 2026: table cells read across rows; quote confirmed with pdftotext -layout/-raw',
    'chem algal rotation | https://www.frac.info/media/s1zfrjqa/frac-code-list-2026.pdf': 'FRAC Code List 2026: table cells read across rows; quote confirmed with pdftotext -layout/-raw',
    'chem oomycete-soil | https://www.frac.info/media/s1zfrjqa/frac-code-list-2026.pdf': 'FRAC Code List 2026: table cells read across rows; quote confirmed with pdftotext -layout/-raw',
    'chem soilborne-fungal | https://www.frac.info/media/s1zfrjqa/frac-code-list-2026.pdf': 'FRAC Code List 2026: table cells read across rows; quote confirmed with pdftotext -layout/-raw',
    'papaya-dieback recognise': 'Mol Plant Pathol / PMC3039941: a reference number sits inside the sentence ("Maktar et al. [4]")',
    'shallot-onion-yellow-dwarf recognise': 'WSU onion virus card PDF: "straw-colored" loses its hyphen at a line break',
    'banana-bract-mosaic source': 'Confirmed by reading the article when added (allow list); full text not open to scripts',
    'blackpepper-yellow-mottle source': 'Confirmed by reading the article when added (allow list); full text not open to scripts',
    'rhizoctonia + papaya': 'NHB papaya PDF: "Damping-Off (Rhizoctonia solani)" under Papaya Diseases (the two quote parts are far apart)',
    'tswv + mustard': 'PPJ 2020 Table 3 "Infection rate of TSWV in detected weeds" lists Brassica juncea (table layout)',
}


def doi_check(url, quote):
    doi = urllib.parse.unquote(url.split('doi.org/', 1)[1])
    try:
        meta = json.loads(fetch('https://api.crossref.org/works/' + urllib.parse.quote(doi, safe='/')))['message']
    except urllib.error.HTTPError as e:
        return 'DOI-NOT-FOUND' if e.code == 404 else f'UNREACHABLE (HTTP {e.code})'
    except RuntimeError:            # curl fallback: a 404 makes curl fail too, so ask once more without -f
        r = subprocess.run(['curl', '-sL', '-o', '/dev/null', '-w', '%{http_code}', '--max-time', '60', '-A', UA,
                            'https://api.crossref.org/works/' + doi], capture_output=True, text=True)
        return 'DOI-NOT-FOUND' if r.stdout == '404' else 'UNREACHABLE (Crossref)'
    text = ' '.join(meta.get('title', []) + meta.get('subtitle', []) + meta.get('container-title', []) + [meta.get('abstract', '')])
    return 'OK' if found(quote, re.sub(r'<[^>]+>', ' ', text)) else 'NOT-FOUND'


def audit(item):
    label, url, quote = item
    if label in MANUAL or f'{label} | {url}' in MANUAL:   # a "label | url" key exempts only that source
        return 'MANUAL', label, url
    try:
        if 'doi.org/' in url:   # publisher pages block scripts: verify the DOI and the quote against Crossref
            return doi_check(url, quote), label, url
        return ('OK' if found(quote, page_text(url)) else 'NOT-FOUND'), label, url
    except Exception as e:  # noqa: BLE001 - report any network failure
        return f'UNREACHABLE ({type(e).__name__})', label, url


def retry_unreachable(items, results, check=None, pause=2):
    """Some servers (e.g. the Sarawak agriculture site) drop connections under parallel load: retry those one at a
    time. results[n] belongs to items[n] (pool.map keeps order); several items can share a label and URL with
    different quotes, so the retry must use the same item, never one looked up by label and URL."""
    import time
    check = check or audit
    for n, r in enumerate(results):
        if r[0].startswith('UNREACHABLE'):
            time.sleep(pause)
            results[n] = check(items[n])
    return results


def main():
    js = read('malaysia.js')
    items = []
    for r in block(js, 'MY_RECORDS'):
        items.append((f"{r['id']} source", r['source']['url'], r['source']['quote']))
        if r.get('malaysia'):
            items.append((f"{r['id']} malaysia", r['malaysia']['url'], r['malaysia']['quote']))
    pb = read('sickness.js').split('const PLAYBOOKS={\n', 1)[1].split('\n};', 1)[0]
    for line in pb.splitlines():
        g, _, body = line.strip().rstrip(',').partition(':')
        for k, bullets in json.loads(body).items():
            for i, b in enumerate(bullets):
                for src in b['sources']:
                    items.append((f"pb {json.loads(g)}.{k}.{i}", src['url'], src['quote']))
    ej = read('enrich.js')
    for e in block(ej, 'ENRICH'):
        for src in e.get('sources', []):
            items.append((f"{e['id']} recognise", src['url'], src['quote']))
        if e.get('malaysia'):
            items.append((f"{e['id']} malaysia", e['malaysia']['url'], e['malaysia']['quote']))
        for h in e.get('hostAdditions', []):
            items.append((f"{e['id']} + {h['crop']}", h['url'], h['quote']))
        for n in e.get('localNames', []):
            items.append((f"{e['id']} name {n['name']}", n['source']['url'], n['source']['quote']))
    for l in block(ej, 'LOOKALIKES'):
        for src in l['sources']:
            items.append((f"{l['id']} look-alike", src['url'], src['quote']))
    extra = ej.split('Object.assign(PLAYBOOKS,{\n', 1)[1].split('\n});', 1)[0]
    for line in extra.splitlines():
        if not line.strip():
            continue
        g, _, body = line.strip().rstrip(',').partition(':')
        for k, bullets in json.loads(body).items():
            for i, b in enumerate(bullets):
                for src in b['sources']:
                    items.append((f"pb {json.loads(g)}.{k}.{i}", src['url'], src['quote']))
    for h in block(js, 'MY_HOSTS'):
        items.append((f"{h['record']} + {h['crop']}", h['url'], h['quote']))
    for o in block(read('oncrop.js'), 'ONCROP'):   # per-crop disease sections
        for sec in o['sections']:
            for src in sec['sources']:
                items.append((f"{o['id']} on {'+'.join(sec['crops'])}", src['url'], src['quote']))
    chem = read('chem.js')   # chemical-control groups and profiles
    for g in block(chem, 'CHEM_GROUPS'):
        for src in g['sources']:
            items.append((f"chem {g['system']} {g['code']}", src['url'], src['quote']))
    for pr in block(chem, 'CHEM_PROFILES'):
        for part in pr['groups'] + pr['doesNotWork']:
            for src in part['sources']:
                items.append((f"chem {pr['id']}", src['url'], src['quote']))
        for src in pr.get('rotationSources', []):
            items.append((f"chem {pr['id']} rotation", src['url'], src['quote']))
    with ThreadPoolExecutor(8) as pool:
        results = list(pool.map(audit, items))
    retry_unreachable(items, results)
    for status, label, url in sorted(results):
        if status != 'OK':
            print(f'{status:24} {label:40} {url}')
    ok = sum(r[0] == 'OK' for r in results)
    print(f'{ok}/{len(results)} citations re-found automatically.')
    # Default: fail when a quote is missing from its page or a DOI does not exist.
    # --strict (for releases): fail on anything not verified automatically or recorded in MANUAL, including
    # pages that stayed unreachable after the retry.
    strict = '--strict' in sys.argv
    bad = [r for r in results if (r[0] not in ('OK', 'MANUAL') if strict else r[0] in ('NOT-FOUND', 'DOI-NOT-FOUND'))]
    if bad:
        print(f'{len(bad)} citation(s) failed{" in strict mode" if strict else ""}.')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
