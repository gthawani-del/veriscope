# Veriscope

Static, CPU-only source explorer. Run with Python 3 using `python -m http.server 8000` and open localhost:8000. Run `npm test` on Node 24. No package installation or secrets required. Serve the repository root over HTTPS for Web Crypto.

Search covers the curated metadata in sources.json. Provider links open official sites. No data is fetched from providers. Bookmarks stay in localStorage. Evidence Lab compares two UTF-8 JSON object files (2 MB each) locally. SHA-256 covers input bytes, while the diff compares parsed top-level fields. Use strings for exact large identifiers. No Supabase or hosted processing.
