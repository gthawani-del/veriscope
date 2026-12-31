# Phase 2: local evidence tools (15–18)

All four affordances are optional and use no paid APIs, external runtime services, GPU, Supabase or application database. Browser controls follow the same browser-local backoffice setting as the source registry. That is not authorization enforcement across users/devices and does not prevent running a local command outside the application.

| Tool | Integration | Version/rights | Coverage and limitations |
|---|---|---|---|
| [Leaflet](https://leafletjs.com/) / [official repo](https://github.com/Leaflet/Leaflet) | Local JS/CSS + local geoJSON; circle markers; no tiles/geocoder | 1.9.4 BSD-2-Clause | Global approximate land shapes from Natural Earth 1:110m, not roads, borders or addresses. Max 100 coordinates. Commercial use permitted with license notice. |
| [Tesseract](https://github.com/tesseract-ocr/tesseract) | Native optional CPU CLI, imported JSON for browser review | Tested 5.5.0 Apache-2.0; local English trained data; Pillow dependency | English only; quality depends on scans. Up to 4 MB PNG/JPEG, max 8 megapixels, one thread, 30s subprocess timeout. No upload. Apache license compliance applies if redistributed. |
| [DuckDB](https://github.com/duckdb/duckdb) | Optional local Python package, fixed SQL, memory-only aggregation and result review | Pinned/tested 1.4.3 MIT | Coverage depends on supplied CSV. One thread, 64MB DuckDB buffer limit (not process-wide RAM ceiling), external access and temporary disk spill disabled. 1MB/10,000 rows/200 categories. No database setup or persistent DB. |
| [Cytoscape.js](https://github.com/cytoscape/cytoscape.js) | Local graph JS, circle layout, manually provided JSON | 3.30.2 MIT | Up to 100 nodes, 200 edges. Relationships are supplied by user, not independently verified. Commercial use permitted with license notice. |

No free-tier quotas or remote rate limits because the software runs locally. User is responsible for lawful acquisition/use of submitted evidence. Nothing is automatically extracted from public websites.

## Local CLI setup

On a Debian/Ubuntu workstation with shell access (not hosted browser/server):

    sudo apt install tesseract-ocr tesseract-ocr-eng fonts-dejavu-core
    python -m venv .venv
    . .venv/bin/activate
    python -m pip install duckdb==1.4.3 Pillow==13.0.0
    python scripts/phase2-tools.py preflight
    python scripts/phase2-tools.py ocr image.png > ocr.json
    python scripts/phase2-tools.py analytics data.csv > analytics.json

Preflight prints installed versions and availability. Local CPU output contains input SHA-256, tool version, and result; paste JSON in the matching browser panel. Browser cannot verify hash or result authenticity, nor detect workstation CLI availability. Do not treat OCR or graph relationships as independently verified findings.

CSV must have exact header category,amount (UTF-8). Non-finite or malformed amounts are rejected; decimals preserve two fractional places. No arbitrary SQL. Not an ingestion pipeline or persistent database.

## Vendored browser assets

Official pinned npm package files (no runtime CDN):

- https://registry.npmjs.org/leaflet/-/leaflet-1.9.4.tgz
- https://registry.npmjs.org/cytoscape/-/cytoscape-3.30.2.tgz
- https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_110m_land.geojson — [Natural Earth public-domain terms](https://www.naturalearthdata.com/about/terms-of-use/).

SHA-256:

    a29c0d78a54de204b78357976c3d272a573b8592d0478b9db07af3f1da31a65a  cytoscape-LICENSE.txt
    83e8c54a6bec655bfd81df07df605649c268af69aeca67a5ea2da54ea42dac81  cytoscape.min.js
    74e32d31a1f9531a8531d9f5d7bf1b29c4ec94f87a006639e998e01be14f9156  land.json
    53e8dc25862014e4324741ca18fbe3611e11d42ef69f59f86ea8c5389647d4cb  leaflet-LICENSE.txt
    a7837102824184820dfa198d1ebcd109ff6d0ff9a2672a074b9a1b4d147d04c6  leaflet.css
    db49d009c841f5ca34a888c96511ae936fd9f5533e90d8b2c4d57596f4e5641a  leaflet.js

No native executables/Python wheels committed. Leaflet uses circle markers instead of image-dependent markers. Land dataset pinned v5.1.2 (127 features).

## Testing

    node --test phase2-tools.test.mjs
    python scripts/phase2-tools-smoke.py
    python scripts/phase2-tools-browser.py # optional Playwright / installed Chromium, CHROME_BIN override

CPU test: OCR returned exactly VERISCOPE 2026 for generated image; analytics gave Alpha 2 rows, total 13.00 and Beta 1 row, total 4.50. Input SHA-256 verified; malformed CSV and nonimage OCR inputs rejected. Tested Tesseract 5.5.0 and DuckDB 1.4.3.
Browser smoke: actual Leaflet 127 land shapes and one marker; actual Cytoscape canvas with 2 nodes and 1 edge; CLI JSON rendered; all four disabled controls honored; no external requests or page errors.
