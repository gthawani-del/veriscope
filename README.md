# Veriscope

Node 24, CPU only. No installation, API keys or database required. Run npm start and open http://127.0.0.1:3038. For Vercel, deploy the repository root with its Node function at /api/investigate. A static file server alone cannot serve investigation results.

## Investigate

POST JSON with a query field. Use public company or city names only. Submissions are sent to GLEIF and Crossref. The app does not persist searches or run background lookups. Third-party infrastructure may log requests. One active search per warm process, with a minimum 1.1 seconds between starts, is a courtesy limit. Multiple serverless instances do not share this limit.

- Corporate. https://www.gleif.org/en/lei-data/gleif-api — first 20 candidates, general entities only, up to five shown. Exact normalized name first, then LEI. Similar names are separate candidates. Verify the registry number.
- Financial. FY2025 and FY2026 figures transcribed from the linked consolidated statements of Reliance Industries and Infosys. Source links and reporting periods in lib/financial.js. No live prices.
- Government. All 24 listed Indian refinery rows from https://ppac.gov.in/infrastructure/installed-refinery-capacity as of April 1, 2026. Units are thousands of metric tonnes. Exact normalized operator, state, site or place. Preserve PPAC site labels.
- Research. https://www.crossref.org/documentation/retrieve-metadata/rest-api/ — phrase matches in titles among the first 30 responses. Ordered by descending publication year then DOI. Up to five. Metadata only.
- Geospatial. Selected and reformatted city data from GeoNames https://download.geonames.org/export/dump/cities15000.zip downloaded 29 December 2026 under CC BY 4.0 https://creativecommons.org/licenses/by/4.0/. All India entries and other entries with at least 1 million population. Exact ASCII city names. Up to 12 city reference points. No address geocoding.

Results depend on upstream releases. Matching and sorting use fixed rules. On provider failure only, an explicitly dated snapshot from lib/snapshots.json is available for Reliance Industries. Empty responses stay empty. Update the dated data and labels together when refreshing. Source links accompany individual records. Confirm provider terms and hosting quotas before public rollout.

## Browser tools

Sources searches local catalogue metadata. Bookmarks and theme stay in localStorage. Filters persist per tab. Evidence Lab compares two UTF-8 JSON objects locally, up to 2 MB each and 64 levels. SHA-256 covers original bytes. Quote large identifiers. No uploaded files go to the investigation service.

## Tests

Run npm test. For local Chromium, install Python Playwright and set CHROME_BIN to the browser executable. Run python browser_test.py and python standards_test.py for the existing directory and layout checks. Run python investigation_test.py for one live Reliance Industries request through the Node handler at four widths. It prints whether the live or fallback path was used.
