# Fieldwise · Crop Health

An initial static PWA supporting English, Simplified Chinese and Malay. It contains 50 catalogue records across eight pathogen categories, seven source-linked educational summaries and six management-method cards. It is an expandable initial reference, not a complete agricultural disease database or independently validated diagnostic product.

## Features

- Multilingual search across scientific names, common names and crops.
- Crop, category and guidance-summary filters; symptom-based candidate matching without probability claims.
- Source-linked detail records and transparent review status.
- Bookmarks and field notes in browser localStorage; validated JSON backup import/export.
- Web app manifest and service worker caching the local library for offline access after an initial successful online load.

## Content model

`dist/data.js` separates pathogen records, multilingual labels, sources and treatment-method evidence. Records include stable ID, scientific name, group, illustrative hosts, investigation symptom tags, source reference and review state. `catalogue` records are not reviewed management guides. `summary` means an educational synthesis, not independent expert approval. Expansion should add source-specific experimental records (matrix, organism stage, moisture, temperature, duration, outcome, detection limit, study design, citation and reviewer) instead of a single lethal-temperature field.

Some sources support names and hosts only. The input compost table has not been validated or promoted into treatment prescriptions. Chemical doses, pesticide registration decisions, live disease alerts, photo diagnosis, expert-reviewed translations and species-level thermal trial extraction remain future work.

## Checks

Run `node tests/check.cjs`. The check exercises logic and rendering with a small DOM stub; it does not replace browser tests. `node --check dist/app.js`, `dist/data.js` and `dist/sw.js` check syntax.

The managed preview relay failed to become ready in this environment, so browser layout, installation and offline operation have not been independently exercised. Service worker activation requires HTTPS (or localhost). Source pages are external and unavailable offline. Notes do not synchronize across devices; clearing browser data can remove them.

## Development

Buildless HTML/CSS/JavaScript; no dependency installation required. Host `dist/` over HTTPS. Bump the service-worker cache version whenever releasing changed offline assets. Site identity is in `.openai/hosting.json`.

## GitHub Pages

GitHub Pages serves `main` at the repository root: https://stanleywoosweeleong.github.io/agripathogenlibrary/ . Root app files mirror `dist/` so the existing Pages configuration loads `index.html` directly. After editing `dist/`, copy its files to the repository root before pushing. The `.nojekyll` file disables Jekyll processing.
