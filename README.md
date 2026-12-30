# Veriscope

Node 24, CPU only. No installation, API keys or database required. Run npm start and open http://127.0.0.1:3038. For Vercel, deploy the repository root with its Node function at /api/investigate. A static file server alone cannot serve investigation results.

## Investigate

POST JSON with a query field. Use public company names, cities, economies, LEIs or numeric CIKs. Queries go to GLEIF, Crossref and Europe PMC. Use an LEI for corporate disambiguation or a CIK for SEC searches. Each module searches independently. The app does not persist searches or run background lookups. Third-party infrastructure may log requests. One active search per warm process, with a minimum 1.1 seconds between starts, is a courtesy limit. Multiple serverless instances do not share this limit.

- Corporate. GLEIF (https://www.gleif.org/en/lei-data/gleif-api) returns general entities from the first 20 name candidates or a single LEI. Up to five are shown. Former names and legal suffixes inform selection. Microsoft defaults to the US issuer by LEI with an explicit notice. Check identifiers before joining records.
- Financial. Six curated issuers have dated reports with original units and source links. Tata Motors FY2026 is a different reporting scope from FY2024–25. Other issuers can match the latest annual filing in our SEC extract by normalized issuer name or CIK. Of 6,682 indexed issuers, 5,930 have at least one selected unambiguous monetary fact. Metric names retain the XBRL tags. Annual figures use the filing period and reporting currency. No live prices.
- Government. SEC filing metadata, a separate historical Tata Motors Form 25, 24 rows from https://ppac.gov.in/infrastructure/installed-refinery-capacity as of April 1, 2026 and 2024 World Bank population for 217 economies by name or code. Population is country context only. PPAC units are thousands of metric tonnes.
- Research. Crossref (https://www.crossref.org/documentation/retrieve-metadata/rest-api/) and Europe PMC (https://europepmc.org/RestfulWebService) supply up to 30 and 20 candidates. Normalized title phrases, DOI or PMCID deduplication, newest first with stable tie breaks, maximum five. Mentions can be unrelated to the selected company.
- Geospatial. 34,319 GeoNames places across 244 country and territory codes. Registered and headquarters cities are city-level references. Up to 12 place matches. Same-name results can be ambiguous.

Results depend on upstream releases. Rules are deterministic for identical inputs and data. Live lookup failures for the three test companies and Reliance Industries can use dated records in lib/corpRecords.json, lib/researchRecords.json and lib/snapshots.json. Genuine empty responses remain empty. Partial coverage is flagged.

## Rebuilding the public indexes

Use Python 3 and run `python scripts/index_data.py INPUT_DIRECTORY` with these source files. Review counts and update dates before publishing a new snapshot.

- Download the four ZIPs 2025q4.zip through 2026q3.zip from https://www.sec.gov/data-research/sec-markets-data/financial-statement-data-sets under their original names. The generator selects annual 10-K, 20-F and 40-F filings by CIK and retains a subset of reported facts. Verify against the underlying filing.
- Save https://download.geonames.org/export/dump/cities15000.zip as geo.zip. GeoNames data downloaded 29 December 2026, selected and reformatted under CC BY 4.0 https://creativecommons.org/licenses/by/4.0/.
- Save https://api.worldbank.org/v2/country?format=json&per_page=500 as coun.json and https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?date=2024&format=json&per_page=500 as pop.json. Source World Bank World Development Indicators, SP.POP.TOTL. Aggregates and missing population values are excluded.

## Browser tools

Sources searches local catalogue metadata. Bookmarks and theme stay in localStorage. Filters persist per tab. Evidence Lab compares two UTF-8 JSON objects locally, up to 2 MB each and 64 levels. SHA-256 covers original bytes. Quote large identifiers. No uploaded files go to the investigation service.

## Tests

Run npm test. For local Chromium, install Python Playwright and set CHROME_BIN to the browser executable. Run python browser_test.py and python standards_test.py for the existing directory and layout checks. Run python investigation_test.py for Tata Motors, HDFC Bank, Microsoft and Reliance Industries requests through the Node handler at four widths. It prints whether the live or fallback path was used.

## Phase 2 — intelligence sources (dev)

Open **Intelligence sources** from the main navigation for the 18-entry source registry and browser-local backoffice controls. It is a separate workspace; the existing investigation modules are unchanged. No Supabase, paid API, external tile server, or persistent application database is required.

- Live sources are called individually. The API uses fixed upstream endpoints, bounded time/size, in-memory caching and process-local quota; these are not durable or globally enforced across serverless workers.
- Browser controls and activity are local to that browser; they are not authenticated administration or an audit trail. Protect the dev deployment before external access or any credential-backed use.
- Server operator controls: `VERISCOPE_DISABLED_SOURCES` (comma-separated IDs, always wins); `VERISCOPE_ENABLED_SOURCES` (explicit opt-in for sources disabled by default). GDELT is disabled after upstream failure. OFAC/UK data are dated, entity-only snapshots, not clearance checks; do not use for automated compliance decisions.
- Three adapters require separately authorised, free credentials (`DATA_GOV_IN_API_KEY`, `COMPANIES_HOUSE_API_KEY`, `NASA_FIRMS_MAP_KEY`); none configured or live-tested in this rollout. Keep disabled until access protection and live checks are complete.
- Leaflet/Cytoscape execute locally in the browser; Tesseract and DuckDB use optional CPU-only local CLI with browser result import. DuckDB is in-memory analytics only.
- See [public-source evidence](docs/phase2-public.md), [business-source evidence](docs/phase2-business.md), [tool evidence](docs/phase2-tools.md), and [integration verification](docs/phase2-verification.md).
