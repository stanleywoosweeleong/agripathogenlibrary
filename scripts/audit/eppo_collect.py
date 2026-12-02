# Collect host -> pathogen records from the EPPO Global Database for every Fieldwise crop.
# Run from a scratch folder: python3 <repo>/scripts/audit/eppo_collect.py
# Writes eppo/reference-raw.json there (pages cached in eppo/cache). Polite: one request at a time.
import json, re, os, sys, time, html, subprocess, urllib.parse
FAILED = []   # fetches that never succeeded: the run exits with an error so no pair is silently lost
UA = 'Mozilla/5.0 (X11; Linux x86_64) FieldwiseCoverageAudit/1.0'
os.makedirs('eppo/cache', exist_ok=True)

def get(url):
    f = 'eppo/cache/' + re.sub(r'[^A-Za-z0-9]+', '_', url)[-150:]
    if os.path.exists(f):
        return open(f, encoding='utf8', errors='ignore').read()
    for attempt in range(4):
        r = subprocess.run(['curl', '-sL', '--max-time', '60', '-A', UA, '-w', '\n%{http_code}', url], capture_output=True, text=True, errors='ignore')
        body, _, code = r.stdout.rpartition('\n')
        if code == '200':
            open(f, 'w', encoding='utf8').write(body); time.sleep(0.4); return body
        time.sleep(3 * (attempt + 1))
    FAILED.append(url); print('FETCH FAILED', url, file=sys.stderr, flush=True)
    return ''

CROPS = {
 'durian': ['Durio zibethinus'], 'tomato': ['Solanum lycopersicum'], 'chilli': ['Capsicum annuum', 'Capsicum frutescens'],
 'rice': ['Oryza sativa'], 'banana': ['Musa', 'Musa x paradisiaca', 'Musa acuminata'], 'citrus': ['Citrus'],
 'papaya': ['Carica papaya'], 'potato': ['Solanum tuberosum'], 'avocado': ['Persea americana'], 'mango': ['Mangifera indica'],
 'guava': ['Psidium guajava'], 'jackfruit': ['Artocarpus heterophyllus'], 'dragonfruit': ['Selenicereus undatus', 'Hylocereus'],
 'pineapple': ['Ananas comosus'], 'coconut': ['Cocos nucifera'], 'breadfruit': ['Artocarpus altilis'], 'passionfruit': ['Passiflora edulis'],
 'mangosteen': ['Garcinia mangostana'], 'rambutan': ['Nephelium lappaceum'], 'longan': ['Dimocarpus longan'], 'lychee': ['Litchi chinensis'],
 'starfruit': ['Averrhoa carambola'], 'soursop': ['Annona muricata'], 'sapodilla': ['Manilkara zapota'], 'waxapple': ['Syzygium samarangense'],
 'langsat': ['Lansium parasiticum', 'Lansium domesticum'], 'cempedak': ['Artocarpus integer'], 'salak': ['Salacca zalacca'],
 'sugarapple': ['Annona squamosa'], 'eggplant': ['Solanum melongena'], 'okra': ['Abelmoschus esculentus'], 'cucumber': ['Cucumis sativus'],
 'watermelon': ['Citrullus lanatus'], 'melon': ['Cucumis melo'], 'pumpkin': ['Cucurbita', 'Cucurbita maxima', 'Cucurbita moschata', 'Cucurbita pepo'],
 'bittergourd': ['Momordica charantia'], 'bottlegourd': ['Lagenaria siceraria'], 'luffa': ['Luffa', 'Luffa aegyptiaca', 'Luffa acutangula'],
 'wintermelon': ['Benincasa hispida'], 'longbean': ['Vigna unguiculata subsp. sesquipedalis'], 'cowpea': ['Vigna unguiculata'],
 'bean': ['Phaseolus vulgaris'], 'wingedbean': ['Psophocarpus tetragonolobus'], 'cabbage': ['Brassica oleracea var. capitata', 'Brassica oleracea'],
 'bokchoy': ['Brassica rapa subsp. chinensis', 'Brassica rapa'], 'mustard': ['Brassica juncea'], 'kailan': ['Brassica oleracea var. alboglabra'],
 'amaranth': ['Amaranthus', 'Amaranthus tricolor'], 'kangkung': ['Ipomoea aquatica'], 'lettuce': ['Lactuca sativa'], 'onion': ['Allium cepa'],
 'shallot': ['Allium cepa var. aggregatum', 'Allium ascalonicum'], 'ginger': ['Zingiber officinale'], 'turmeric': ['Curcuma longa'],
 'taro': ['Colocasia esculenta'], 'cassava': ['Manihot esculenta'], 'sweetpotato': ['Ipomoea batatas'], 'yam': ['Dioscorea', 'Dioscorea alata'],
 'sweetcorn': ['Zea mays'], 'capsicum': ['Capsicum annuum'], 'cauliflower': ['Brassica oleracea var. botrytis'], 'carrot': ['Daucus carota'],
 'lemongrass': ['Cymbopogon citratus'], 'pomelo': ['Citrus maxima'], 'strawberry': ['Fragaria x ananassa'], 'pulasan': ['Nephelium ramboutan-ake'],
 'blackpepper': ['Piper nigrum'], 'cocoa': ['Theobroma cacao'], 'oilpalm': ['Elaeis guineensis'], 'sugarcane': ['Saccharum officinarum'],
 'coffee': ['Coffea', 'Coffea arabica', 'Coffea canephora'], 'soybean': ['Glycine max'],
}
PATHOGEN_KINGDOMS = {'Bacteria', 'Fungi', 'Chromista', 'Viruses and viroids', 'Protista', 'Protozoa'}

def code_for(name):
    q = urllib.parse.urlencode({'k': name, 's': 1, 'm': 1, 't': 0})
    try: res = json.loads(get('https://gd.eppo.int/ajax/search?' + q) or '[]')
    except Exception: return None
    for r in res:
        if r.get('t', '').startswith('plant') and r['f'].lower() == name.lower(): return r['e']
    return None

taxa = {}
def taxon(code):
    if code in taxa: return taxa[code]
    h = get('https://gd.eppo.int/taxon/' + code)
    if not h: return {'kingdom': '', 'phylum': '', 'names': []}   # not cached: a rerun retries it
    t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', h)))
    m = re.search(r'Kingdom (.+?) \( 1\w+ \)', t)
    king = m.group(1).strip() if m else ''
    phylum = (re.search(r'Phylum (.+?) \( 1\w+ \)', t) or [None, ''])[1].strip() if re.search(r'Phylum (.+?) \( 1\w+ \)', t) else ''
    # other scientific names and English common names, from the overview's name tables
    names = set()
    for row in re.findall(r'<tr[^>]*>(.*?)</tr>', h, re.S):
        cells = [re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', c))).strip() for c in re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)]
        if cells and 1 <= len(cells) <= 4 and cells[0] and len(cells[0]) < 120:
            if len(cells) == 1 or (len(cells) >= 2 and cells[1] in ('English', '')): names.add(cells[0])
    taxa[code] = {'kingdom': king, 'phylum': phylum, 'names': sorted(names)}
    return taxa[code]

out = {'collected': time.strftime('%Y-%m-%d'), 'crops': {}, 'pathogens': {}}
for crop, hosts in CROPS.items():
    codes = [c for c in (code_for(h) for h in hosts) if c]
    out['crops'][crop] = {'hosts': hosts, 'codes': codes, 'pests': []}
    for code in codes:
        h = get(f'https://gd.eppo.int/taxon/{code}/pests')
        for m in re.finditer(r'<a href="/taxon/(\w+)">([^<]+?) \(\w+\)</a></td>\s*<td>([^<]*)</td>', h):
            pc, pname, ptype = m.group(1), html.unescape(m.group(2)).strip(), m.group(3).strip()
            tx = taxon(pc)
            if tx['kingdom'] not in PATHOGEN_KINGDOMS and tx['phylum'] != 'Nematoda': continue
            out['pathogens'][pc] = {'name': pname, **tx}
            out['crops'][crop]['pests'].append({'code': pc, 'name': pname, 'type': ptype, 'host': code})
    print(crop, codes, len(out['crops'][crop]['pests']), flush=True)
json.dump(out, open('eppo/reference-raw.json', 'w'), indent=1, ensure_ascii=False)
print('pathogens', len(out['pathogens']))
if FAILED:
    print(f'{len(FAILED)} page(s) could not be fetched; the reference would be incomplete. Rerun (pages already fetched are cached).', file=sys.stderr)
    sys.exit(1)
