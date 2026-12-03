# Fieldwise · Tropical Crop Health Library

A static PWA in **English, Simplified Chinese and Malay**, published at:

https://stanleywoosweeleong.github.io/agripathogenlibrary/

The app is problem-first: a grower starts from what they see on the plant, not from a crop list. Growers know their own crops; the app helps with the cause. It is an educational reference under development, not an independently reviewed diagnostic service or pesticide prescribing system. Existing agricultural information systems are cited; no claim of being the world's first disease library is made.

## How growers use it

Farmers know their crops. What they lack is reliable information about the disease name they were given by a friend, a photo app or an AI chatbot.

1. **Pathogen library** (home): type the name you were told, in English, Malay or Chinese, common or scientific, including old names. If nothing matches, the app says the name may not be a real disease name.
2. **Search by crop too**: typing a crop name finds every pathogen whose entry lists that crop. Misspelt names ("phytopthora", "pythuim") still find close matches, and the app says so.
3. **Filter by plant part**: choose where the problem is seen (roots, stem, inside the stem, leaves, flowers, fruit, seedlings). Results are split into hidden causes that attack another part but show signs there (for example root rots seen as yellow leaves) and pathogens attacking that part directly. Each entry says where it attacks, where signs show, and where to look: dig up the roots, cut the stem, or note a whole-plant infection.
4. **Browse by type of sickness**: root or crown rot, wilt, leaf spot, mildew and rust, fruit rot, canker, mosaic, yellowing, root galls, seedling collapse. Each sickness is grouped by the kind of pathogen behind it, because that decides what works.
5. **Handling guide per pathogen type** (`dist/sickness.js`): for oomycetes, fungi, bacteria, viruses, viroids, phytoplasmas, nematodes and clubroot: what works, common advice that does not work, and how to confirm before acting. Every point cites an extension source with a supporting quote.
6. **Pathogen entry**: prevention and response first, the handling guide for its pathogen type, and links to the same sickness caused by other kinds of pathogen (look-alikes that are handled differently).
7. Save records, start a field note from any pathogen entry, keep offline field notes, and export or import JSON backups.

There is no crop directory or crop filter: crops appear only as the list of crops each pathogen affects.

## Current content

- 225 pathogen entries across ten pathogen types (including algae and parasitic plants), each listing the crops it affects and the plant parts it attacks; every entry carries prevention and response guidance.
- All 225 entries with a sourced "How to recognise it / How to tell it apart" section (`dist/enrich.js`).
- 149 entries with a second source showing the disease has been reported in Malaysia.
- 23 "not a disease" look-alikes (pests, nutrient, water, sun and chemical damage) shown beside matching diseases.
- Ten sourced handling guides, one per pathogen type.
- Crops include tropical fruits, vegetables, roots and culinary crops, plus black pepper, cocoa, oil palm, sugarcane, coffee and soybean.

Known gaps: local and dialect disease names (only 6 sourced so far).

Records can represent species complexes, genera or disease complexes rather than single species. Symptom tags are illustrative.

## Malaysian expansion and citation checks

`dist/malaysia.js` adds records for diseases that matter to Malaysian growers: papaya dieback, banana blood disease, Moko and Fusarium wilt TR4, pineapple bacterial heart rot, durian *Phytophthora heterospora* stem canker, citrus greening, rambutan, langsat, salak and cempedak diseases, chilli, cucurbit, legume and okra viruses, leafy-vegetable rusts and mildews, and sweet corn, lemongrass and highland crop diseases. It also adds eight crops: sweet corn, sweet pepper, cauliflower, carrot, lemongrass, pomelo, strawberry and pulasan.

Rules applied to every entry:

1. The cited page names both the crop and the pathogen. A short supporting quote is stored next to each URL.
2. Each quote was re-found on the downloaded page by an independent check. Pages that block scripts were read through Europe PMC or Crossref, or checked by hand (listed in `scripts/audit-citations.py`).
3. "Reported in Malaysia" appears only when a second, verified source shows the disease in Malaysia. Some Malaysian reports are decades old; occurrence does not mean the disease is common today.
4. No product names, doses or spray schedules. The app does not include a product-registration checker: it cannot control what chemicals growers use.

Re-audit records and handling guides before each release (needs network access and `pdftotext`):

```sh
python3 scripts/audit-citations.py
```

Known gaps: several Malaysian university catalogues (UniSZA, USM) could not be reached during checking, so some records lack Malaysian evidence that probably exists; DOA and MARDI technical packages were rarely available online in a citable form.

## One entry per pathogen

The library is organised by pathogen, never by crop, so no crop ends up with a thin page. Each entry:

- lists every **crop affected** that a cited source names, each linked to that source (host citations in `dist/malaysia.js`);
- keeps **crop-specific guidance** as notes inside the entry when handling differs by crop (for example banana Fusarium wilt TR4);
- is found by searching its name, scientific name, sickness type or any crop it affects.

`dist/pathogens.js` folds records written for single crops into their pathogen (`MERGES`). Old record ids redirect through `ALIASES`, so links and saved bookmarks keep working. A test fails if two entries share a scientific name, so new research cannot split a pathogen again. `PART_MAP` records where each pathogen attacks and where its signs show; a test fails if an entry is missing it. To add a crop to a pathogen, add a cited host record; do not add crops without a source.

## Sources are credited, not linked

The app credits every source by name next to the information it supports, but never links growers out to other websites. The Sources & coverage page lists all citations with their addresses as plain text for checking. Citation URLs and supporting quotes stay in the data files for maintainers (`scripts/audit-citations.py`).

## No referrals to government agencies

The app never tells growers to seek help from the Department of Agriculture (DOA) or MARDI. Confirmation steps point to a plant diagnostic lab, and response steps use actions growers control themselves (removing plants, warning neighbours, sanitation). DOA documents may still be cited as sources. The one general reminder is in chemical control: growers check with their local authorities which products are registered for their crop.

## Chemical control by mode of action

The app is used in several Southeast Asian countries, where product names, registrations and bans differ and change every year. So it does not act as a regulator and keeps nothing that needs yearly updating:

- It names **active ingredients** and their **FRAC** (fungicide and bactericide) or **IRAC** (nematicide) **mode-of-action groups** — never brand names, rates, doses or spray intervals.
- Each fungal, water-mould, bacterial, nematode, algal and clubroot record is assigned a chemical-control profile (`dist/chem.js`): the groups that work (main groups to rotate, multisite partners, groups with limited effect), each group's resistance risk from the FRAC/IRAC lists, how to rotate, common mistakes (e.g. no fungicide cures a vascular wilt; DMI fungicides do not control water moulds) and the non-chemical measures to combine with it. An example season sequence never repeats a group in a row.
- **Strict screen (checked 2026-12-03):** an active ingredient is never named as an option if it is not approved in the European Union (EU Pesticides Database) or is banned in China (Ministry of Agriculture and Rural Affairs prohibited-pesticide list, 2026); an unconfirmed status counts as excluded. Each group lists the ingredients it leaves out ("Not included"), so growers also see what to avoid. A group with no allowed ingredient left is dropped from every rotation (e.g. dithiocarbamates and chlorothalonil as multisite partners, streptomycin and kasugamycin for bacteria, the old carbamate/organophosphate soil nematicides). `CHEM_EXCLUDED` in `dist/chem.js` holds the list; `tests/check.cjs` fails if an excluded ingredient is named anywhere the app shows text, in English or under its common Chinese name.
- **Complete group coverage.** `audit/frac-coverage.json` lists every group code in the FRAC Code List 2026 and the IRAC nematicide classification (100 codes) and what the app does with it: shown, shown as left out by the screen, or not included with a sourced reason (e.g. cereal-only seed dressings, products the list calls obsolete). `tests/check.cjs` fails if any official code is unaccounted for, so a group cannot be skipped silently.
- Groups left with no allowed ingredient are not hidden: each chemical-control section lists them under "Left out by the EU/China screen" with their ingredients, so growers who use them see why they are not offered (e.g. FRAC 20 pencycuron, no longer approved in the EU).
- Bacteria that live inside the plant or in the soil (bacterial wilt, rice bacterial leaf blight, banana blood disease, common scab and others) get no chemical groups: no spray reaches them.
- Every chemical-control section starts with the reminder to check with local authorities which products are registered for the crop in the grower's country, and to follow the label.
- Viruses, viroids and phytoplasmas have no chemical-control section: no product cures them; their handling guide covers vector control.

## Evidence policy

`dist/data.js` contains the original catalogue. `dist/tropical.js` adds crop metadata used by citations, educational summaries and references. `dist/app.js` renders both datasets.

Every expanded summary has a source URL, an editorial checking date, and explicit flags showing that independent expert review and local pesticide-label verification remain pending. Source links are not institutional endorsements. Some underlying sources have older taxonomy or recommendations developed for other countries.

A treatment entry should separate:

1. crop, disease, pathogen and identification limits;
2. prevention, spread and response;
3. intended outcome (protect healthy tissue, reduce pressure, or contain spread);
4. source and geographic scope;
5. expert review and local registration status.

Chemical instructions must be checked against the current local crop/product label, including rate, personal protective equipment, pre-harvest interval and re-entry interval. The app gives mode-of-action groups and active ingredients only; it does not import product registrations from any country or give pesticide doses. Biological products also require crop- and pathogen-specific evidence.


## Development and publication

No build or dependency installation is required. Maintain the static app under `dist/`, then run:

```sh
node scripts/sync-pages.cjs
node tests/check.cjs
```

Before mirroring, the sync script does two things that keep the first visit fast:

- It packs the data files (`scripts/quotes.cjs`). The verbatim source quotes, which the app never shows, move to `audit/quotes/<file>.json`, and each source's name and link is stored once, in `SRC_TABLE` at the end of `data.js`, with the data files carrying `...S(<source>,<quote>)` instead. Builders keep writing the full form (`"label"`, `"url"`, `"quote"`); every sync unpacks all files and packs them again, so fresh and packed files mix safely. The tests and `scripts/audit-citations.py` work on the full form, and a test checks that the packed files give the app exactly the same sources.
- It pre-renders the home screen in all three languages into `dist/index.html` (`scripts/prerender.cjs`). The page shows it, with the saved theme and text size, as soon as `index.html` arrives, while the library downloads; on a first visit the language picker appears at once. Taps on page buttons made meanwhile are remembered. A test fails if the pre-rendered screen is out of date.

- After mirroring, it writes the **findable pages** (`scripts/pages.cjs`): one plain HTML page per record in each language at `d/<en|zh|ms>/<record id>/`, an A–Z list per language at `d/<lang>/`, and `sitemap.xml`. Each page is the app's own record view as a document, with a title, description and language alternates for search engines, an "Open in the app" button, and no outside links. They are written to the published root only, not `dist/`, and are not part of the offline app. Someone who already has the app and opens a record page is sent by the service worker to the same record in the app. A test fails if any page is out of date. To get them indexed faster, add the site in Google Search Console and submit `https://stanleywoosweeleong.github.io/agripathogenlibrary/sitemap.xml` (a project site cannot use its own `robots.txt`).

The sync script mirrors the maintained app to the repository root, where GitHub Pages serves `main`. `.nojekyll` disables Jekyll processing. Commit both source and mirrored files. The tests enforce their equality. There is no cache version to bump: just push. GitHub Pages publishes in a minute or two; installed apps check every file with the server when they open or come back on screen and show "A new version is ready · Refresh". The service worker keeps one fixed cache (`fieldwise-shell`) and only ever deletes caches whose names start with `fieldwise-`, so other apps on the same github.io domain are untouched.

The original private Sites identity is retained in `.openai/hosting.json`; GitHub Pages is the user-requested public deployment. Publishing to GitHub does not automatically update that separate private Site.

## Verification and limitations

Automated checks cover data integrity, translations, search/filter logic, the problem finder (every record reachable, ranking), detail states, HTML escaping, backup record validation, PWA assets and Pages mirror parity. They use a small DOM stub and do not replace browser testing. Expert review, complete crop coverage, images, regional occurrence, current product registrations, and specialist translation review remain unfinished.

## One pathogen, many crops

A record is named after its pathogen. When the pathogen causes a differently named disease on other crops, the record carries one section per crop (`dist/oncrop.js`): the disease name growers use there, what it looks like, the evidence level and a verified source. For example, *Tomato leaf curl New Delhi virus* holds "Cucurbit leaf curl", "Tomato leaf curl", "Chilli leaf curl", "Okra yellow vein mosaic" and others; *Dickeya* soft rot holds pineapple heart rot, bacterial foot rot of rice and stalk rot of maize. Each section also records the plant parts it attacks and shows on and its symptom types, which join the record's, so plant-part and symptom browsing find the pathogen through any crop. These names appear under the title ("Known as"), in the Recognise tab ("The disease on each crop"), and in search. A record's own names rank above another record's crop-section names. Evidence levels are shown as tags: **disease report**, **pathogenicity test**, or **host record only** (a host list with no description of the disease on that crop).

## Coverage audit

Tests can only check what has been entered; they cannot notice what is missing. `audit/` holds a reference list of host–pathogen pairs collected from outside checklists: the EPPO Global Database host pest lists for every crop, reviewed APS common-name spot-checks, and regional checklists for the six crops EPPO does not cover (breadfruit, mangosteen, langsat, cempedak, salak, pulasan; `audit/regional-checklists.json`). `node scripts/coverage-audit.cjs` matches each pair to the library and writes `audit/COVERAGE.md`:

- **covered**: a record for the pathogen lists the crop
- **partial**: the record exists, but the crop is not linked to it
- **missing**: there is no record for the pathogen

Covered pairs are further split by two separate questions: is the disease **described** for that crop (the record's own text, or a crop section with a usable description), and if not, is it **reported** there (a disease report or pathogenicity test) or known from a **host record only**. Evidence that infection occurred is not the same as having symptom guidance for growers.

Every pair that is not covered needs a reviewed decision in `audit/decisions.json`: `pending` (still to research) or `excluded` with a reason (e.g. not in the tropics, an old record, a name now in another genus). `tests/check.cjs` fails when a pair has no decision, so a gap cannot go unnoticed. EPPO's experimental, artificial and doubtful host records are tracked but need no decision.

The reference is a research queue, not evidence. A listed pair says only that a checklist links the two; anything added to the library still needs its own verified source and quote, and Malaysian occurrence is checked separately. EPPO concentrates on regulated pests, so the list is not complete either, which is why no overall "percent complete" is given. To refresh it, run `scripts/audit/eppo_collect.py` and `scripts/audit/build_reference.py` from a scratch folder, then `node scripts/coverage-audit.cjs --init` to add `pending` decisions for any new pairs.

## Settings and first launch

On the very first launch (no saved language) a full-screen picker asks for 中文 / English / Bahasa Melayu; the choice is remembered on the device. The Settings cog (bottom bar on phones, sidebar on desktop) changes language, appearance (light, dark, or follow the phone; light is the default for daylight use) and text size (standard, large, extra large). All three are saved in this browser only.

## Tests

- `python3 scripts/audit-citations.py [--strict]` — re-fetches every cited page and checks its quote (DOIs through Crossref: the DOI must exist and the quote must be in its title or abstract). It fails on a missing quote or an unknown DOI; `--strict`, for releases, also fails on any citation not verified automatically or recorded as hand-checked (`MANUAL`), including pages still unreachable after a retry.

- `node tests/check.cjs` — coverage audit decisions (see above), data integrity, translations, search (including punctuation such as `root-knot`, `(TR4)`, `f. sp.`), citations (every cited URL appears on the Sources page), record types, routes.
- `node tests/pages-test.cjs` — browser test for the findable pages: shown to visitors without the app; opened as the record in the app for those who have it.
- `node tests/boot-test.cjs` — browser test (Playwright + Chromium) that the pre-rendered home screen, language picker, theme and remembered taps work before the data scripts arrive.
- `node tests/update-test.cjs dist` and `node tests/release-test.cjs dist [old-build-dir ...]` — browser tests (Playwright + Chromium) for the update flow: staged releases, a file failing mid-update, pages pinned to the release they loaded from, an incomplete first install, and upgrades from older builds.
- `python3 tests/citation-retry-test.py` — offline check that a retried citation is verified with its own quote.
- `node tests/ui-test.cjs dist` — browser checks for record navigation ("same sickness" links, malformed or unknown record links) and the list filter's punctuation handling.

Each pathogen has its own address, e.g. `#pathogen/fusarium` (old ids such as `#pathogen/tr4` resolve to the merged entry), and look-alikes use `#look/<id>`.
