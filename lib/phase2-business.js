const LIMIT = 10;
const text = v => typeof v === 'string' ? v.trim() : '';
const normalized = v => text(v).normalize('NFKC').toLowerCase();
const literal = v => text(v).normalize('NFKC').replace(/[^\p{L}\p{N}\s.-]/gu, ' ').replace(/\s+/g, ' ').trim();
const key = name => {
  const value = text(process.env[name]);
  if (!value) throw new Error('Free provider credential is not configured');
  return value;
};
const list = v => Array.isArray(v) ? v : [];
const httpsUrl = v => {
  try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password ? u.href : null; } catch { return null; }
};
const url = (base, params) => {
  const u = new URL(base);
  for (const [k,v] of Object.entries(params)) u.searchParams.set(k, v);
  return u;
};
const result = (title, link, fields, asOf) => {
  const clean = Object.fromEntries(Object.entries(fields).filter(([,v]) => typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' && v.trim()));
  return {title,url:link,fields:clean,...(asOf ? {asOf} : {})};
};
const geo = {
  germany: 'DE', de: 'DE', france:'FR', fr:'FR', italy:'IT', it:'IT', spain:'ES', es:'ES',
  portugal:'PT', pt:'PT', netherlands:'NL', nl:'NL', belgium:'BE', be:'BE', poland:'PL', pl:'PL',
  greece:'EL', gr:'EL', el:'EL', ireland:'IE', ie:'IE', sweden:'SE', se:'SE', denmark:'DK', dk:'DK',
  austria:'AT', at:'AT', finland:'FI', fi:'FI', czechia:'CZ', cz:'CZ', norway:'NO', no:'NO',
  croatia:'HR',hr:'HR',romania:'RO',ro:'RO',bulgaria:'BG',bg:'BG',hungary:'HU',hu:'HU',
  slovakia:'SK',sk:'SK',slovenia:'SI',si:'SI',estonia:'EE',ee:'EE',latvia:'LV',lv:'LV',lithuania:'LT',lt:'LT',
  malta:'MT',mt:'MT',cyprus:'CY',cy:'CY',luxembourg:'LU',lu:'LU',iceland:'IS',is:'IS',switzerland:'CH',ch:'CH',
  'european union':'EU27_2020',eu:'EU27_2020',eu27:'EU27_2020',eu27_2020:'EU27_2020'
};
// Coarse predefined rectangles only; each may include neighbouring regions.
const region = {
  india: ['India region','68,8,98,37'],
  'united states': ['Contiguous US region','-125,24,-66,50'],
  usa: ['Contiguous US region','-125,24,-66,50'],
  australia: ['Australia region','112,-44,154,-10'],
  brazil: ['Brazil region','-74,-34,-34,6'],
  'western europe': ['Western Europe region','-12,36,17,61'],
  'southeast asia': ['Southeast Asia region','92,-11,142,29'],
  'southern africa': ['Southern Africa region','10,-35,41,-15']
};
const safeMap = (map, q) => Object.hasOwn(map, normalized(q)) ? map[normalized(q)] : undefined;
const nasaOfficial='https://firms.modaps.eosdis.nasa.gov/api/';
const indiaOfficial='https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi';
const cisaOfficial='https://www.cisa.gov/known-exploited-vulnerabilities-catalog';
function noticeTitle(v) {
  if (typeof v === 'string') return text(v);
  if (Array.isArray(v)) return v.map(noticeTitle).find(Boolean) || '';
  if (v && typeof v === 'object') return noticeTitle(v.ENG ?? v.eng ?? v.en) || Object.values(v).map(noticeTitle).find(Boolean) || '';
  return '';
}

export const businessSources = [
  {
    id:'gdelt', name:'GDELT', category:'Media intelligence',
    description:'Search recent indexed news articles (metadata only; not verified claims).',
    official:'https://www.gdeltproject.org/', license:'GDELT public dataset; source publisher rights remain separate',
    access:'live', defaultEnabled:false, hosts:['api.gdeltproject.org'], queryType:'Public organisation or topic',
    async run(q,{fetchJson}) {
      const term=literal(q); if (!term) return [];
      const u=url('https://api.gdeltproject.org/api/v2/doc/doc',{query:`"${term}"`,mode:'artlist',format:'json',maxrecords:LIMIT,timespan:'7d',sort:'datedesc'});
      const data=await fetchJson(u);
      if (!Array.isArray(data?.articles)) throw new Error('Unexpected GDELT response');
      return data.articles.flatMap(a=>{
        const link=httpsUrl(a.url), title=text(a.title);
        return link && title ? [result(title,link,{'Publisher domain':a.domain,'Source country':a.sourcecountry,'Indexed at':a.seendate},text(a.seendate))] : [];
      }).slice(0,LIMIT);
    }
  },
  {
    id:'data-gov-in',name:'India Open Government Data',category:'Agricultural market data',
    description:'Recent mandi commodity price records in India; exact commodity name.',
    official:indiaOfficial,license:'Government Open Data License India, subject to dataset terms',
    access:'key',keyEnv:'DATA_GOV_IN_API_KEY',defaultEnabled:false,hosts:['api.data.gov.in'],queryType:'Commodity (e.g. Tomato)',
    async run(q,{fetchJson}) {
      const token=key('DATA_GOV_IN_API_KEY');
      const term=literal(q); if (!term) return [];
      const u=url('https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070',{'api-key':token,format:'json',limit:LIMIT,'filters[commodity]':term});
      let data; try { data=await fetchJson(u); } catch { throw new Error('India Open Government Data request failed'); }
      if (!Array.isArray(data?.records)) throw new Error('Unexpected India Open Government Data response');
      return data.records.filter(a=>normalized(a.commodity)===normalized(term)).slice(0,LIMIT).map(a=>result(
        [a.commodity,a.market].filter(Boolean).join(' — '),indiaOfficial,{Commodity:a.commodity,State:a.state,District:a.district,Market:a.market,Variety:a.variety,'Minimum price':a.min_price,'Maximum price':a.max_price,'Modal price':a.modal_price,'Arrival date':a.arrival_date},text(a.arrival_date)));
    }
  },
  {
    id:'companies-house',name:'Companies House',category:'Company registry',
    description:'UK registered company records; exact legal name or company number, excluding personal addresses.',
    official:'https://developer.company-information.service.gov.uk/',license:'Open Government Licence v3, subject to personal-data and third-party exclusions',
    access:'key',keyEnv:'COMPANIES_HOUSE_API_KEY',defaultEnabled:false,hosts:['api.company-information.service.gov.uk'],queryType:'UK legal company name or company number',
    async run(q,{fetchJson}) {
      const token=key('COMPANIES_HOUSE_API_KEY');
      const u=url('https://api.company-information.service.gov.uk/search/companies',{q:text(q),items_per_page:LIMIT});
      const data=await fetchJson(u,{headers:{Authorization:'Basic '+Buffer.from(token+':').toString('base64')}});
      if (!Array.isArray(data?.items)) throw new Error('Unexpected Companies House response');
      return data.items.filter(a=>/^[A-Z0-9]{8}$/i.test(text(a.company_number)) && [a.title,a.company_number].some(v=>normalized(v)===normalized(q))).slice(0,LIMIT).map(a=>result(
        text(a.title)||a.company_number,'https://find-and-update.company-information.service.gov.uk/company/'+a.company_number,{'Company number':a.company_number,Status:a.company_status,Type:a.company_type,'Created':a.date_of_creation},text(a.date_of_creation)));
    }
  },
  {
    id:'ted',name:'Tenders Electronic Daily (TED)',category:'Public procurement',
    description:'Search published EU public procurement notices by keyword.',
    official:'https://docs.ted.europa.eu/api/latest/search.html',license:'EU Publications Office re-use policy (attribution; third-party exceptions)',
    access:'live',defaultEnabled:true,hosts:['api.ted.europa.eu'],queryType:'Procurement keyword (e.g. solar energy)',
    async run(q,{fetchJson}) {
      const term=literal(q); if (!term) return [];
      const data=await fetchJson('https://api.ted.europa.eu/v3/notices/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:`FT ~ "${term}"`,fields:['publication-number','notice-title','publication-date'],limit:LIMIT,page:1})});
      if (!Array.isArray(data?.notices)) throw new Error('Unexpected TED response');
      return data.notices.filter(a=>/^\d+-\d{4}$/.test(text(a['publication-number']))).slice(0,LIMIT).map(a=>result(
        noticeTitle(a['notice-title']) || 'TED notice '+a['publication-number'],'https://ted.europa.eu/en/notice/-/detail/'+a['publication-number'],{'Publication number':a['publication-number'],'Publication date':a['publication-date']},text(a['publication-date'])));
    }
  },
  {
    id:'eurostat',name:'Eurostat',category:'Economic intelligence',
    description:'Latest three annual GDP observations for supported European countries (current prices; million EUR).',
    official:'https://ec.europa.eu/eurostat/web/user-guides/data-browser/api-data-access/api-detailed-guidelines/api-statistics',
    license:'Eurostat copyright notice: re-use with attribution, excluding third-party materials',
    access:'live',defaultEnabled:true,hosts:['ec.europa.eu'],queryType:'European country or EU',
    async run(q,{fetchJson}) {
      const code=safeMap(geo,q); if (!code) return [];
      const u=url('https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nama_10_gdp',{lang:'en',freq:'A',unit:'CP_MEUR',na_item:'B1GQ',geo:code,lastTimePeriod:3});
      const data=await fetchJson(u);
      const index=data?.dimension?.time?.category?.index;
      if (!index || !data.value) throw new Error('Unexpected Eurostat response');
      const years=Array.isArray(index)?index.map((y,i)=>[y,i]):Object.entries(index);
      return years.filter(([y,i])=>/^\d{4}$/.test(y) && Number.isFinite(data.value[i])).sort(([a],[b])=>b.localeCompare(a)).slice(0,3).map(([year,i])=>result(
        `GDP — ${code} (${year})`,u.href,{Geography:code,'GDP (million EUR, current prices)':data.value[i],Dataset:'nama_10_gdp'},year));
    }
  },
  {
    id:'nasa-firms',name:'NASA FIRMS',category:'Environmental intelligence',
    description:'Aggregate broad-region satellite active-fire/thermal anomaly detections (not country counts or confirmed fires).',
    official:nasaOfficial,license:'NASA Earthdata open data policy; cite original data product',
    access:'key',keyEnv:'NASA_FIRMS_MAP_KEY',defaultEnabled:false,hosts:['firms.modaps.eosdis.nasa.gov'],queryType:'Supported region (India, USA, Australia, Brazil, Western Europe, Southeast Asia, Southern Africa)',
    async run(q,{fetchText}) {
      const token=key('NASA_FIRMS_MAP_KEY');
      const bounds=safeMap(region,q); if (!bounds) return [];
      const [label,box]=bounds;
      let csv;
      try {csv=await fetchText(`${nasaOfficial}area/csv/${encodeURIComponent(token)}/VIIRS_NOAA20_NRT/${box}/1`);} catch {throw new Error('NASA FIRMS request failed');}
      const [head,...rows]=csv.trim().split(/\r?\n/);
      const cols=head.split(',').map(v=>v.trim().replace(/^"|"$/g,''));
      const lat=cols.indexOf('latitude'),lon=cols.indexOf('longitude'),d=cols.indexOf('acq_date');
      if (lat<0 || lon<0 || d<0) throw new Error('Unexpected NASA FIRMS response');
      let count=0,latest='';
      for (const row of rows) {
        const v=row.split(',').map(v=>v.trim().replace(/^"|"$/g,''));
        if(v[lat] && v[lon] && Number.isFinite(Number(v[lat])) && Number.isFinite(Number(v[lon])) && /^\d{4}-\d{2}-\d{2}$/.test(v[d])) {count++;if(v[d]>latest) latest=v[d];}
      }
      return [result(`Satellite thermal detections — ${label}`,nasaOfficial,{Region:label,Coverage:'Broad bounding rectangle; may include neighbouring areas',Detections:count,Product:'VIIRS NOAA-20 NRT','Window':'1 day','Latest acquisition date':latest,'Interpretation':'Thermal anomalies, not verified fires'},latest)];
    }
  },
  {
    id:'cisa-kev',name:'CISA Known Exploited Vulnerabilities',category:'Defensive cybersecurity',
    description:'Find CISA-listed CVEs by exact CVE ID, vendor or product; defensive remediation metadata.',
    official:cisaOfficial,license:'CC0 1.0 Universal (official CISA GitHub mirror)',
    access:'live',defaultEnabled:true,hosts:['raw.githubusercontent.com'],queryType:'Vendor, product or exact CVE ID',
    async run(q,{fetchJson}) {
      const term=normalized(q); if (!term) return [];
      const data=await fetchJson('https://raw.githubusercontent.com/cisagov/kev-data/develop/known_exploited_vulnerabilities.json');
      if (!Array.isArray(data?.vulnerabilities)) throw new Error('Unexpected CISA KEV response');
      return data.vulnerabilities.filter(v=>/^CVE-\d{4}-\d{4,}$/i.test(text(v.cveID)) && [v.cveID,v.vendorProject,v.product].some(x=>normalized(x)===term)).sort((a,b)=>text(b.dateAdded).localeCompare(text(a.dateAdded))).slice(0,LIMIT).map(v=>result(
        v.cveID+' — '+[v.vendorProject,v.product].filter(Boolean).join(' '),cisaOfficial,{'CVE':v.cveID,Vendor:v.vendorProject,Product:v.product,'Added to catalog':v.dateAdded,'Recommended action':v.requiredAction,'Catalog release':data.dateReleased},text(v.dateAdded)));
    }
  }
];
