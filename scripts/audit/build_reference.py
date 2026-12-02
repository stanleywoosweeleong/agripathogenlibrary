# Turn eppo/reference-raw.json + an APS spot-check CSV into audit/reference.json.
# Run from the same scratch folder: python3 <repo>/scripts/audit/build_reference.py <spot-check.csv>
# Then: node scripts/coverage-audit.cjs --init  (adds pending decisions for new pairs) and review them.
import json, csv, re, sys, os
raw = json.load(open('eppo/reference-raw.json'))
CSV = sys.argv[1]
pairs = {}
def add(crop, key, names, ref):
    p = pairs.setdefault((crop, key), {'crop': crop, 'key': key, 'names': [], 'refs': []})
    for n in names:
        if n and n not in p['names']: p['names'].append(n)
    if ref not in p['refs']: p['refs'].append(ref)
for crop, c in raw['crops'].items():
    for pest in c['pests']:
        tx = raw['pathogens'][pest['code']]
        names = [pest['name']] + [n for n in tx['names'] if n != pest['name']]
        add(crop, pest['code'], names, {'source': 'EPPO', 'type': pest['type'], 'url': f"https://gd.eppo.int/taxon/{pest['host']}/pests"})
# APS spot-check rows: join to an EPPO pair when a name matches, else key by name
fold = lambda s: re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()
for row in csv.DictReader(open(CSV)):
    crop, name = row['host'], row['pathogen']
    alt = [x.strip() for x in re.split(r'/|\(|\)', name) if x.strip()]
    names = [re.sub(r'\s*\(.*?\)', '', name).strip()] + [a for a in alt if a not in name.split('(')[0]]
    key = None
    for (c, k), p in pairs.items():
        if c == crop and any(fold(a) == fold(n) for a in names for n in p['names']): key = k
    key = key or 'name:' + fold(names[0]).replace(' ', '-')
    note = 'record ' + row['record_id'] if row['record_id'] else ''
    add(crop, key, names, {'source': 'APS common names (spot-check)', 'type': '', 'url': row['source'], **({'note': note} if note else {})})
# Regional checklists for crops EPPO does not cover (audit/regional-checklists.json)
REG = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audit', 'regional-checklists.json')
if os.path.exists(REG):
    for e in json.load(open(REG))['pairs']:
        names = [e['pathogen']] + [n for n in e.get('names', []) if n != e['pathogen']]
        key = None
        for (c, k), p in pairs.items():
            if c == e['crop'] and any(fold(a) == fold(n) for a in names for n in p['names']): key = k
        add(e['crop'], key or 'name:' + fold(names[0]).replace(' ', '-'), names, {'source': 'Regional checklist', 'type': '', 'url': e['url'], 'label': e['label'], 'disease': e.get('disease', '')})
out = {'collected': raw['collected'],
       'sources': {'EPPO': 'EPPO Global Database, host plant pest lists (gd.eppo.int). Concentrates on regulated pests; record types: Major host, Host, Incidental, Wild/Weed, Unclassified (field records) and Experimental, Artificial, Doubtful host (not field records).',
                   'APS common names (spot-check)': 'American Phytopathological Society common names of plant diseases, rows from a reviewed spot-check (2026-12).',
                   'Regional checklist': 'Disease reports and checklists for crops EPPO does not cover (breadfruit, mangosteen, langsat, cempedak, salak, pulasan), collected 2026-12 with verbatim quotes (audit/regional-checklists.json).'},
       'crops': {c: {'hosts': v['hosts'], 'eppo': v['codes']} for c, v in raw['crops'].items()},
       'pairs': sorted(pairs.values(), key=lambda p: (p['crop'], p['names'][0].lower()))}
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audit', 'reference.json'), 'w'), indent=1, ensure_ascii=False)
print(len(out['pairs']), 'pairs')
