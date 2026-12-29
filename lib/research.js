// A title mention is a research lead, not evidence of affiliation.
const words = value => value.normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const cmp = (a,b) => a<b ? -1 : a>b ? 1 : 0;

export async function research(query) {
  const phrase = words(query).replace(/(?:^| )(?:ltd|limited)$/i,'');
  if (!phrase) return [];
  const params = new URLSearchParams({'query.title':phrase, rows:'30'});
  const url = 'https://api.crossref.org/works?' + params + '&select=DOI,title,container-title,published,type';
  const response = await fetch(url, {signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw Error('Crossref HTTP '+response.status);
  const items = (await response.json()).message?.items;
  if (!Array.isArray(items)) throw Error('Invalid Crossref response');
  const matches = new Map();
  for (const work of items) {
    const title = work.title?.[0]?.trim();
    const doi = work.DOI;
    if (!title || !/^10\.\d{4,9}\/[^\s]+$/.test(doi)) continue;
    if (!(' '+words(title).toLowerCase()+' ').includes(' '+phrase.toLowerCase()+' ')) continue;
    const key=doi.toLowerCase();
    if (matches.has(key)) continue;
    const year = work.published?.['date-parts']?.[0]?.[0];
    matches.set(key,{
      title,
      url:'https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/'),
      fields:{
        Year: Number.isInteger(year) ? String(year) : 'Unknown',
        Publication:work['container-title']?.[0] || 'Unknown',
        Type:(work.type || 'Unknown').replaceAll('-',' '),
        DOI:doi
      }
    });
  }
  return [...matches.values()].sort((a,b)=>
    (Number(b.fields.Year)||0)-(Number(a.fields.Year)||0) || cmp(a.url,b.url)
  ).slice(0,5);
}
