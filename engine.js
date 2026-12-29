// Local, dependency-free operations on plain JSON records. Never fetch remote content.
const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase().trim();

function leaves(value) {
  return value && typeof value === 'object'
    ? Object.values(value).flatMap(leaves)
    : [normalize(value)];
}

/** Require every token. Prefer exact fields, then prefixes, then substrings.
 *  Preserve input order for ties and never mutate the source. */
export function search(records, query = '') {
  const tokens = [...new Set(normalize(query).split(/\s+/).filter(Boolean))];
  if (!tokens.length) return records.slice();
  const matches = [];
  for (const record of records) {
    const values = leaves(record);
    let score = 0;
    for (const token of tokens) {
      let best = 0;
      for (const value of values) {
        if (value === token) { best = 3; break; }
        if (value.startsWith(token)) best = 2;
        else if (!best && value.includes(token)) best = 1;
      }
      if (!best) { score = 0; break; }
      score += best;
    }
    if (score) matches.push({ record, score });
  }
  return matches.sort((a, b) => b.score - a.score).map(hit => hit.record);
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])]));
}

const own = (object, key) => Object.hasOwn(object, key) ? object[key] : undefined;

/** Compare top-level fields using structural equality for nested JSON. */
export function compare(a, b) {
  const fields = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  return fields.map(field => ({field, before: own(a, field), after: own(b, field)}))
    .filter(({before, after}) => JSON.stringify(canonical(before)) !== JSON.stringify(canonical(after)));
}

function csvCell(value) {
  let text = typeof value === 'object' && value !== null
    ? JSON.stringify(canonical(value)) : String(value ?? '');
  // Guard headers as well as text values against spreadsheet formula execution.
  if (typeof value !== 'number' && /^(?:[\s\p{C}]*[=+@\-＝＋＠－]|[\t\r\n])/u.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

/** Quote all cells and include the union of keys, in order of first appearance. */
export function exportCSV(records) {
  if (!records.length) return '';
  const fields = [...new Set(records.flatMap(record => Object.keys(record)))];
  const lines = [fields.map(csvCell).join(',')];
  for (const row of records) lines.push(fields.map(key => csvCell(own(row, key))).join(','));
  return lines.join('\r\n') + '\r\n';
}

/** SHA-256 of the exact UTF-8 text supplied. Requires HTTPS or localhost. */
export async function sha256(text) {
  if (typeof text !== 'string') throw new TypeError('Expected text to hash');
  const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
}
