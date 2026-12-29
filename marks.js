// Original directory symbols, independent of external branding assets.
const symbols = {
  gleif: `
    <path fill="#0562ab" d="M20 1 37 10.5V29.5L20 39 3 29.5V10.5Z"/>
    <path fill="#04b4d7" d="M20 1 37 10.5 20 20 3 10.5Z"/>
    <path fill="#0b83c5" d="M3 10.5 20 20V39L3 29.5Z"/>
    <path fill="#44d4df" d="M20 1V20L3 10.5Z"/>
    <path fill="#004588" d="M20 39V20L37 29.5Z"/>
    <path fill="#fff" d="M12 15.5 20 11 28 15.5V24.5L20 29 12 24.5Z"/>
    <path fill="#0985bb" d="M20 15 24.5 17.5V22.5L20 25 15.5 22.5V17.5Z"/>`,
  edgar: `
    <path fill="#183967" d="M2 12 20 2 38 12V14H2ZM5 16H35V18H5ZM7 18H11V31H7ZM14 18H18V31H14ZM22 18H26V31H22ZM29 18H33V31H29ZM5 31H35V33H5ZM2 35H38V38H2Z"/>
    <circle cx="20" cy="9.5" r="2" fill="#f7c465"/>`,
  'ogd-india': `
    <path fill="#ed821b" d="M19 1H21V5Q30 10 30 16H10Q10 10 19 5ZM4 18H36V21H4Z"/>
    <path fill="#165190" d="M7 23H11V31H7ZM14 23H18V31H14ZM22 23H26V31H22ZM29 23H33V31H29Z"/>
    <path fill="#16854e" d="M4 32H36V34H4ZM2 35H38V38H2Z"/>`,
  'world-bank': `
    <g fill="none" stroke="#1067bf" stroke-width="2.3" transform="rotate(-22 20 20)">
      <circle cx="20" cy="20" r="17.5"/>
      <ellipse cx="20" cy="20" rx="8.7" ry="17.5"/>
      <path d="M2.5 20H37.5M6 9.5Q20 15 34 9.5M6 30.5Q20 25 34 30.5"/>
    </g>`,
  wikidata: `
    <path fill="#a62936" d="M1 7H4V33H1ZM6 7H8V33H6ZM10 7H14V33H10Z"/>
    <path fill="#237c54" d="M16 7H18V33H16ZM20 7H24V33H20ZM26 7H27.5V33H26Z"/>
    <path fill="#1369a8" d="M29.5 7H33V33H29.5ZM35 7H36.5V33H35ZM38 7H40V33H38Z"/>`,
  crossref: `
    <path fill="#ed5a31" d="M5 12 35 2V13L5 23Z"/>
    <path fill="#f4ad24" d="M5 12 35 22V33L5 23Z"/>
    <path fill="#049baf" d="M5 28 35 18V29L5 39Z"/>
    <path fill="#086179" d="M12.5 25.5 29 20 35 22V29L29 31Z"/>`,
  openalex: `
    <path fill="#6c45bd" d="M2 6Q12 5 19 11V36Q12 30 2 31Z"/>
    <path fill="#a286e1" d="M38 6Q28 5 21 11V36Q28 30 38 31Z"/>
    <path fill="#48298f" d="M21 36V22L38 13V31Q28 30 21 36Z"/>`,
  'natural-earth': `
    <circle cx="20" cy="20" r="18" fill="#91d6cb"/>
    <path fill="#2e9077" d="M2.2 23 14 10 24 23 31 16 37.7 23A18 18 0 0 1 2.2 23Z"/>
    <path fill="#095e50" d="M4.5 29 12 22 18 26 27 17 37.5 24A18 18 0 0 1 4.5 29Z"/>`,
  geonames: `
    <path fill="#d33f46" fill-rule="evenodd" d="M20 39C17 35 6 24 6 15A14 14 0 1 1 34 15C34 24 23 35 20 39ZM20 8A7 7 0 1 0 20 22A7 7 0 1 0 20 8Z"/>
    <circle cx="20" cy="15" r="3.3" fill="#ee7a49"/>`,
  usgs: `
    <rect x="2" y="2" width="36" height="36" rx="8" fill="#126947"/>
    <path fill="none" stroke="#fff" stroke-linejoin="round" stroke-width="2.5" d="M2 21H10L14 15 18 31 23 9 27 24 30 21H38"/>`
};

export function mark(d) {
  return `<span class="mark" aria-hidden="true"><svg viewBox="0 0 40 40" width="100%" height="100%">${symbols[d.id] || symbols['world-bank']}</svg></span>`;
}
