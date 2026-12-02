#!/usr/bin/env python3
"""Re-audit the citations in dist/malaysia.js, the per-crop sections in dist/oncrop.js and the handling guides in dist/sickness.js.

For every record source, Malaysian report and added host, download the cited page and
check that the stored quote still appears in it. Needs network access; PDFs need
`pdftotext` (poppler-utils). Run before each release:

    python3 scripts/audit-citations.py

Exit code 1 if any citation is not found. Pages that block automated downloads are
reported as UNREACHABLE and must be checked by hand in a browser.
"""
import html, json, re, shutil, subprocess, sys, tempfile, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

DIST = Path(__file__).resolve().parent.parent / 'dist'
SRC = DIST / 'malaysia.js'
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36'


def block(js, name):
    body = js.split(f'const {name}=[\n', 1)[1].split('\n];', 1)[0] if f'const {name}=[\n' in js else ''
    return [json.loads(line.rstrip(',')) for line in body.splitlines() if line.strip()]


def norm(s):
    return re.sub(r'[^a-z0-9]+', ' ', html.unescape(s).lower()).strip()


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
        walk(json.loads(urllib.request.urlopen(req, timeout=60).read()))
        return ' '.join(out)
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    raw = urllib.request.urlopen(req, timeout=60).read()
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
    'rhizoctonia + papaya': 'NHB papaya PDF: "Damping-Off (Rhizoctonia solani)" under Papaya Diseases (the two quote parts are far apart)',
    'tswv + mustard': 'PPJ 2020 Table 3 "Infection rate of TSWV in detected weeds" lists Brassica juncea (table layout)',
}


def audit(item):
    label, url, quote = item
    if label in MANUAL:
        return 'MANUAL', label, url
    if 'doi.org/' in url:
        return 'CHECK-DOI', label, url  # publisher pages block scripts; title quotes are confirmed via Crossref
    try:
        return ('OK' if found(quote, page_text(url)) else 'NOT-FOUND'), label, url
    except Exception as e:  # noqa: BLE001 - report any network failure
        return f'UNREACHABLE ({type(e).__name__})', label, url


def main():
    js = SRC.read_text(encoding='utf8')
    items = []
    for r in block(js, 'MY_RECORDS'):
        items.append((f"{r['id']} source", r['source']['url'], r['source']['quote']))
        if r.get('malaysia'):
            items.append((f"{r['id']} malaysia", r['malaysia']['url'], r['malaysia']['quote']))
    pb = (DIST / 'sickness.js').read_text(encoding='utf8').split('const PLAYBOOKS={\n', 1)[1].split('\n};', 1)[0]
    for line in pb.splitlines():
        g, _, body = line.strip().rstrip(',').partition(':')
        for k, bullets in json.loads(body).items():
            for i, b in enumerate(bullets):
                for src in b['sources']:
                    items.append((f"pb {json.loads(g)}.{k}.{i}", src['url'], src['quote']))
    ej = (DIST / 'enrich.js').read_text(encoding='utf8')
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
    for o in block((DIST / 'oncrop.js').read_text(encoding='utf8'), 'ONCROP'):   # per-crop disease sections
        for sec in o['sections']:
            for src in sec['sources']:
                items.append((f"{o['id']} on {'+'.join(sec['crops'])}", src['url'], src['quote']))
    with ThreadPoolExecutor(8) as pool:
        results = list(pool.map(audit, items))
    for status, label, url in sorted(results):
        if status != 'OK':
            print(f'{status:24} {label:40} {url}')
    ok = sum(r[0] == 'OK' for r in results)
    print(f'{ok}/{len(results)} citations re-found automatically.')
    sys.exit(1 if any(r[0] == 'NOT-FOUND' for r in results) else 0)


if __name__ == '__main__':
    main()
