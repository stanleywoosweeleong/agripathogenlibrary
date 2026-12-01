# Fieldwise · Tropical Crop Health Library

A static PWA in **English, Simplified Chinese and Malay**, published at:

https://stanleywoosweeleong.github.io/agripathogenlibrary/

The library prioritizes crop-specific disease prevention and response. It is an educational reference under development, not an independently reviewed diagnostic service or pesticide prescribing system. Existing agricultural information systems are cited; no claim of being the world's first disease library is made.

## Current coverage

- 65 named crops in a searchable directory: tropical fruits, vegetables, roots, tubers and culinary crops common in Malaysia.
- 64 directory crops linked to disease records; sugar apple is still research pending.
- 121 disease/pathogen records across eight categories.
- 83 source-linked management summaries, including 51 source-verified records added for Malaysian growers (`dist/malaysia.js`).
- 82 additional crop–pathogen host links, each with its own citation.
- 23 records carry a second source showing the disease has been reported in Malaysia.
- Six method references spanning seeds, soil, water, sanitation, compost and integrated management.

Counts are computed in the app from the dataset. A crop with one or more records is **not** claimed to have complete disease coverage. Records can represent species complexes, genera or disease complexes rather than single species. Host lists and symptom tags are illustrative.

## Malaysian expansion and citation checks

`dist/malaysia.js` adds records for diseases that matter to Malaysian growers: papaya dieback, banana blood disease, Moko and Fusarium wilt TR4, pineapple bacterial heart rot, durian *Phytophthora heterospora* stem canker, citrus greening, rambutan, langsat, salak and cempedak diseases, chilli, cucurbit, legume and okra viruses, leafy-vegetable rusts and mildews, and sweet corn, lemongrass and highland crop diseases. It also adds eight crops: sweet corn, sweet pepper, cauliflower, carrot, lemongrass, pomelo, strawberry and pulasan.

Rules applied to every entry:

1. The cited page names both the crop and the pathogen. A short supporting quote is stored next to each URL.
2. Each quote was re-found on the downloaded page by an independent check. Pages that block scripts were read through Europe PMC or Crossref, or checked by hand (listed in `scripts/audit-citations.py`).
3. "Reported in Malaysia" appears only when a second, verified source shows the disease in Malaysia. Some Malaysian reports are decades old; occurrence does not mean the disease is common today.
4. No product names, doses or spray schedules. Chemical steps point to products registered in Malaysia and their labels.

Re-audit before each release (needs network access and `pdftotext`):

```sh
python3 scripts/audit-citations.py
```

Known gaps: sugar apple has no crop-specific record; several Malaysian university catalogues (UniSZA, USM) could not be reached during checking, so some records lack Malaysian evidence that probably exists; DOA and MARDI technical packages were rarely available online in a citable form.

## Pathogens that attack many crops

Each record lists only the crops it was written for, so host lists are deliberately incomplete. The app links records in three ways (`dist/tropical.js`):

- **Crop groups.** A record tagged `cucurbit` or `brassica` applies to each member crop (for example, cucumber, luffa, cabbage), and filtering by a group includes its members' records.
- **Same pathogen.** Records with the same scientific name are linked. A record's detail view lists every host recorded across those records and links to their crop-specific guidance.
- **Broad-host pathogens.** Records tagged `multiple` appear under every crop in a separate "not confirmed on this crop" section. They never count toward crop coverage.

To record a new host, add the crop to the record that has a source for it, or add a crop-specific record with the same scientific name. Do not add hosts without a source.

## Grower workflows

- Start with a crop, see its current coverage, and browse associated disease records.
- Search across scientific names and English, Chinese and Malay crop/disease names.
- Read prevention and response before symptom descriptions; expanded profiles distinguish protection, pressure reduction and containment.
- Narrow possible causes using crop and symptom filters. Results are not diagnoses or probability estimates.
- Save bookmarks and offline field notes; export/import JSON backups.
- Install as a PWA and cache the library after the first successful online load. Source pages need internet.

## Evidence policy

`dist/data.js` contains the original catalogue. `dist/tropical.js` adds crop metadata, crop-specific educational summaries, references and coverage calculation. `dist/app.js` renders both datasets.

Every expanded summary has a source URL, an editorial checking date, and explicit flags showing that independent expert review and local pesticide-label verification remain pending. Source links are not institutional endorsements. Some underlying sources have older taxonomy or recommendations developed for other countries.

A treatment entry should separate:

1. crop, disease, pathogen and identification limits;
2. prevention, spread and response;
3. intended outcome (protect healthy tissue, reduce pressure, or contain spread);
4. source and geographic scope;
5. expert review and local registration status.

Chemical instructions must be checked against the current local crop/product label, including rate, personal protective equipment, pre-harvest interval, re-entry interval and resistance group. This edition does not import overseas product registrations as Malaysian approvals or give unverified pesticide doses. Biological products also require crop- and pathogen-specific evidence.

The supplied compost temperature table has not been validated. Future thermal records must store material, moisture, organism stage, exposure conditions, detection limit, outcome, study design and citation. Compost results cannot automatically be applied to live plants, seed, tools or water.

## Development and publication

No build or dependency installation is required. Maintain the static app under `dist/`, then run:

```sh
node scripts/sync-pages.cjs
node tests/check.cjs
```

The sync script mirrors the maintained app to the repository root, where GitHub Pages serves `main`. `.nojekyll` disables Jekyll processing. Commit both source and mirrored files. The tests enforce their equality. Bump the service-worker cache version when releasing changed offline assets.

The original private Sites identity is retained in `.openai/hosting.json`; GitHub Pages is the user-requested public deployment. Publishing to GitHub does not automatically update that separate private Site.

## Verification and limitations

Automated checks cover data integrity, translations, search/filter logic, crop coverage, detail states, HTML escaping, backup record validation, PWA assets and Pages mirror parity. They use a small DOM stub and do not replace browser testing. Expert review, complete crop coverage, images, regional occurrence, current product registrations, and specialist translation review remain unfinished.

Notes stay in the current browser. They do not synchronize across devices, and clearing browser data may remove them. Export backups regularly.
