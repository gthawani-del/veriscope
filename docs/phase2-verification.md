# Phase 2 verification (2026-12-31 IST)

Base dev commit: 87c08ba5185cb0dceda4937dfb6c764321d99dff. Before changes: 43 tests passed. No production code or main branch deployment requested.

## Source integration
18 entries: 7 live providers demonstrated (Wikidata, DataCite, ROR, USGS, TED, Eurostat, CISA KEV), 3 real offline snapshots (Natural Earth, OFAC, UK Sanctions; sanctions gated), 4 tools, 3 free-key gated providers, 1 upstream-unavailable provider (GDELT, disabled).
DataCite intermittent: shared adapter live smoke passed twice after bounded page size change; an earlier native local API attempt failed; no synthetic fallback. Actual local HTTP API verified Wikidata (Reliance Industries Limited), ROR (10), USGS (10), Natural Earth (India), TED (10), Eurostat (3), CISA KEV (10), and missing-key/default-disabled paths. Details and source dates are in the individual evidence files.

## Browser & CPU tests
Backoffice Playwright actual local server: 18 rows, India snapshot, disable / reload / reset, 390px and 1280px viewports, no page errors. Evidence tools Playwright: map 127 land shapes + coordinate, graph 2 nodes and 1 edge, OCR result render, 4 disabled controls, zero external requests. Tesseract 5.5.0 recognized VERISCOPE 2026; DuckDB 1.4.3 in-memory grouped CSV results verified. Optional offline CLI dependencies are not part of Vercel runtime.

## Go-live gates
Development only: legacy deployment has no verified authentication or global persistent limits. Restrict access before enabling key providers. Snapshot refresh process and legal/human review needed. Source health and local activity reset on restart/storage clear; no sensitive query persistence or app database. Do not represent the 4 gated/unavailable providers as operational.
