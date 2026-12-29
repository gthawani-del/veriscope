# Veriscope

Static, CPU-only source explorer. Run with Python 3 using `python -m http.server 8000` and open localhost:8000. Run `npm test` on Node 24. No package installation or secrets required. Serve the repository root over HTTPS for Web Crypto.

Search covers the curated metadata in sources.json. Provider links open official sites. No data is fetched from providers. Bookmarks stay in localStorage. Evidence Lab compares two UTF-8 JSON object files (2 MB each) locally. SHA-256 covers input bytes, while the diff compares parsed top-level fields. Use strings for exact large identifiers. No Supabase or hosted processing.

Search and filters persist per tab for the session. Clear filters resets the active view. Evidence Lab rejects nesting above 64 levels and numbers that cannot round-trip safely. Quote identifiers to preserve exact values.

Optional browser QA requires Python Playwright and local Chromium. Set CHROME_BIN to the browser executable and run `python browser_test.py`.

Run `python standards_test.py` with the same Chromium setup for theme, contrast, focus, text size and spacing regression tests. The theme is saved in localStorage. Provider domains come from the catalogue URLs.
