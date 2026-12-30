import naturalEarth from './phase2-public-data/natural-earth.json' with { type: 'json' };
import ofac from './phase2-public-data/ofac.json' with { type: 'json' };
import uk from './phase2-public-data/uk-sanctions.json' with { type: 'json' };

const withParams = (base, params) => `${base}?${new URLSearchParams(params)}`;
const norm = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('en-US').trim().replace(/\s+/g, ' ');
const str = value => typeof value === 'string' ? value.trim() : '';
const list = value => Array.isArray(value) ? value : [];
const date = value => Number.isFinite(value) && Math.abs(value) < 8.64e15 ? new Date(value).toISOString() : undefined;
const take = rows => rows.slice(0, 10);
const sanctionNotice = 'Potential match — verify identifiers and the current official list; human review required. No legal determination.';
const ukOfficial = 'https://www.gov.uk/government/publications/the-uk-sanctions-list';
const ofacOfficial = 'https://ofac.treasury.gov/sanctions-list-service';
const naturalOfficial = 'https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/';

// Explicit type/primary names only; exact case-insensitive comparison avoids treating a partial name or alias as a hit.
function sanctionRows(dataset, query, official, coverage) {
  return take(dataset.records.filter(r => norm(r.name) === norm(query)).map(r => ({
    title: r.name, url: official, asOf: dataset.asOf,
    fields: { identifier: r.id, ...(r.programs ? { programs: r.programs.join(', ') } : { regime: r.regime }),
      match: sanctionNotice, coverage, attribution: official === ukOfficial ? 'Contains public sector information licensed under the Open Government Licence v3.0 (FCDO).' : 'US Treasury OFAC SDN List' }
  })));
}

export const publicSources = [
  {
    id:'wikidata', name:'Wikidata', category:'Knowledge & research',
    description:'Search public structured knowledge for institutional and geographic entries; excludes person profiles and free-text claims.',
    official:'https://www.wikidata.org/wiki/Wikidata:Data_access', license:'CC0 structured data', access:'live', defaultEnabled:true,
    queryType:'Organization or place name', hosts:['www.wikidata.org'],
    async run(query,{fetchJson}) {
      const d = await fetchJson(withParams('https://www.wikidata.org/w/api.php',{ action:'wbsearchentities',format:'json',language:'en',type:'item',search:query,limit:'5' }));
      // The search API returns descriptive snippets but not verified type claims. Only return descriptions clearly indicating institutional/geographic context.
      return take(list(d?.search).filter(r => /^Q\d+$/.test(r.id) && str(r.label) && /\b(company|corporation|organisation|organization|university|institution|agency|country|city|town|village|municipality|province|continent|district|research institute|public body|government department)\b/i.test(str(r.description)) && !/\b(person|actor|politician|founder|executive|writer|scientist|officer|employee|athlete|musician|artist|journalist|lawyer|mayor|director|president|professor)\b/i.test(str(r.description))).map(r=>({ title:r.label,url:`https://www.wikidata.org/wiki/${r.id}`,fields:{identifier:r.id,description:str(r.description),scope:'Structured knowledge; verify source claims independently.'} })));
    }
  },
  {
    id:'datacite', name:'DataCite', category:'Knowledge & research',
    description:'Search openly accessible DOI publication and dataset metadata; no creator identities or full text collected.',
    official:'https://support.datacite.org/docs/api', license:'CC0 public metadata', access:'live', defaultEnabled:true,
    queryType:'Research topic or title', hosts:['api.datacite.org'],
    async run(query,{fetchJson}) {
      // Escape Lucene metacharacters to keep user input a simple topic phrase, not a raw query expression.
      const term = query.replace(/[+\-!(){}\[\]^"~*?:\\/]|&&|\|\|/g, ' ').trim();
      if (!term) return [];
      const d=await fetchJson(withParams('https://api.datacite.org/dois',{query:term,'page[size]':'5'}));
      return take(list(d?.data).filter(r=>/^10\.\d{4,9}\/[A-Za-z0-9._;()/:+-]+$/i.test(r.id) && str(r.attributes?.titles?.[0]?.title)).map(r=>({title:r.attributes.titles[0].title,url:`https://doi.org/${encodeURI(r.id)}`,fields:{doi:r.id,publisher:str(r.attributes.publisher?.name ?? r.attributes.publisher),year:r.attributes.publicationYear ?? '',resourceType:str(r.attributes.types?.resourceTypeGeneral)}})));
    }
  },
  {
    id:'ror',name:'Research Organization Registry (ROR)',category:'Knowledge & research',
    description:'Find research organizations, public institutional identifiers and countries (v2 registry).',
    official:'https://ror.readme.io/docs/rest-api',license:'CC0 data',access:'live',defaultEnabled:true,
    queryType:'Research organization name',hosts:['api.ror.org'],
    async run(query,{fetchJson}) {
      const d=await fetchJson(withParams('https://api.ror.org/v2/organizations',{query}));
      return take(list(d?.items).filter(r=>/^https:\/\/ror\.org\/0[a-hj-km-np-tv-z0-9]{8}$/.test(r.id)).map(r=>({title:list(r.names).find(n=>list(n.types).includes('ror_display'))?.value ?? '',url:r.id,fields:{identifier:r.id,countries:[...new Set(list(r.locations).map(l=>str(l.geonames_details?.country_name)).filter(Boolean))].join(', '),types:list(r.types).join(', '),status:str(r.status)}})).filter(r=>str(r.title)));
    }
  },
  {
    id:'usgs-earthquakes',name:'USGS Earthquakes',category:'Geography & events',
    description:'Global earthquakes from the preceding 24-hour USGS feed; geographic coverage is uneven and events may be revised.',
    official:'https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php',license:'USGS public-domain federal data (unless noted otherwise)',access:'live',defaultEnabled:true,
    queryType:'Region text or recent',hosts:['earthquake.usgs.gov'],
    async run(query,{fetchJson}) {
      const d=await fetchJson('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson');
      const q=norm(query);
      return take(list(d?.features).filter(r=>/^[A-Za-z0-9]+$/.test(r.id) && r.properties?.type==='earthquake' && str(r.properties?.title) && (q==='recent'||norm(r.properties.place).includes(q))).map(r=>({title:r.properties.title,url:`https://earthquake.usgs.gov/earthquakes/eventpage/${r.id}`,asOf:date(r.properties.time),fields:{location:str(r.properties.place),magnitude:Number.isFinite(r.properties.mag)?r.properties.mag:'',eventStatus:str(r.properties.status),feed:'Previous 24 hours; preliminary or reviewed observations'}})));
    }
  },
  {
    id:'natural-earth',name:'Natural Earth',category:'Geography & events',
    description:'Offline country/administrative metadata from the 1:110m Natural Earth dataset; generalised cartographic boundaries, not current legal borders.',
    official:naturalOfficial,license:'Public domain',access:'snapshot',defaultEnabled:true,
    queryType:'Country name or ISO code',hosts:[],
    async run(query) {
      const q=norm(query);
      return take(naturalEarth.records.filter(r=>[r.name,r.formalName,r.iso2,r.iso3,r.admin3].some(v=>norm(v)===q)).map(r=>({title:r.name,url:naturalOfficial,asOf:naturalEarth.asOf,fields:{iso2:r.iso2??'',iso3:r.iso3??'',continent:r.continent,region:r.region,sovereignty:r.sovereignty,coverage:'Natural Earth 1:110m admin-0; retrieved snapshot date, not boundary effective date.'}})));
    }
  },
  {
    id:'ofac',name:'OFAC SDN List (entities)',category:'Sanctions & compliance',
    description:'Dated offline US SDN entity primary names only, exact comparison; no individuals, vessels, aircraft, aliases or non-SDN lists. No hit is not clearance.',
    official:ofacOfficial,license:'US federal government public-domain data',access:'snapshot',defaultEnabled:false,
    queryType:'Exact organization primary name',hosts:[],
    async run(query) { return sanctionRows(ofac,query,ofacOfficial,'SDN entities, exact primary name only. Snapshot—not current sanctions screening; no match is not clearance.'); }
  },
  {
    id:'uk-sanctions',name:'UK Sanctions List (entities)',category:'Sanctions & compliance',
    description:'Dated offline FCDO entity primary names only, exact comparison; no individuals, ships or aliases. No hit is not clearance.',
    official:ukOfficial,license:'Open Government Licence v3.0 (non-personal government data; attribution required)',access:'snapshot',defaultEnabled:false,
    queryType:'Exact organization primary name',hosts:[],
    async run(query) { return sanctionRows(uk,query,ukOfficial,'UKSL entities, exact primary name only. Snapshot—not current sanctions screening; no match is not clearance.'); }
  }
];
