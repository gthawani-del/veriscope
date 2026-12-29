// Illustrative directory symbols. Color follows the surrounding theme.
const symbols = {
  gleif: 'M2 21h20M4 21V4q0-1 1-1h9q1 0 1 1v17m0-12h4q1 0 1 1v11M8 7h3m-3 4h3m-3 4h3m-2 6v-2',
  edgar: 'M2 8l10-5 10 5H2ZM5 11v6m4.67-6v6m4.66-6v6M19 11v6M2 20h20',
  'ogd-india': 'M12 2v3m-6 6a6 6 0 0 1 12 0M3 11h18M5 14v4m5-4v4m4-4v4m5-4v4M2 21h20',
  'world-bank': 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 2c-6 5-6 15 0 20 6-5 6-15 0-20ZM2 12h20',
  wikidata: 'M4 6a8 3.5 0 1 0 16 0 8 3.5 0 1 0-16 0ZM4 6v12a8 3.5 0 0 0 16 0V6M4 12a8 3.5 0 0 0 16 0',
  crossref: 'M10 8l4-4a4.25 4.25 0 0 1 6 6l-4 4M8 10l-4 4a4.25 4.25 0 0 0 6 6l4-4M8 16l8-8',
  openalex: 'M12 6Q8 3 2 4v14q6-1 10 2 4-3 10-2V4q-6-1-10 2v14',
  'natural-earth': 'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15',
  geonames: 'M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  usgs: 'M2 13h4l3-9 5 16 3-10 2 3h3'
};

export function mark(d) {
  const path = symbols[d.id] || symbols['world-bank'];
  return `<span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg></span>`;
}
