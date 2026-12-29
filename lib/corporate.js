const endpoint='https://api.gleif.org/api/v1/lei-records';
const baseName=s=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').replace(/\s+(ltd\.?|limited)$/i,'');
const key=s=>baseName(s).toUpperCase();
const cityName=s=>/^[A-Z ]+$/.test(s)?s.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase()):s;

// GLEIF's name filter also returns related names. Never use its rank as proof of identity.
export async function corporate(query){
  const term=baseName(query);
  if(!term)return [];
  const url=new URL(endpoint);
  url.searchParams.set('filter[entity.legalName]',term);
  url.searchParams.set('page[size]','20');
  const response=await fetch(url,{signal:AbortSignal.timeout(7000),redirect:'error'});
  if(!response.ok)throw Error('GLEIF HTTP '+response.status);
  const {data,meta}=await response.json();
  if(!Array.isArray(data))throw Error('Invalid GLEIF response');
  const records=[];
  for(const {attributes} of data){
    const {lei,entity,registration}=attributes??{};
    const title=entity?.legalName?.name;
    if(!title || !/^[A-Z0-9]{18}\d{2}$/.test(lei) || entity.category!=='GENERAL')continue;
    const country=entity.legalAddress?.country??'';
    const city=cityName(entity.legalAddress?.city??'');
    const fields={
      LEI:lei,'Registry ID':entity.registeredAs,'Entity status':entity.status,
      'LEI status':registration?.status,'Registered city':city,Country:country,
      'Created':entity.creationDate?.slice(0,10),
      'Record updated':registration?.lastUpdateDate?.slice(0,10),
      'GLEIF publication':meta?.goldenCopy?.publishDate
    };
    records.push({title,url:endpoint+'/'+lei,country,city,matched:key(title)===key(query),
      fields:Object.fromEntries(Object.entries(fields).filter(([,v])=>v))});
  }
  return records.sort((a,b)=>Number(b.matched)-Number(a.matched)
    || (a.url<b.url?-1:a.url>b.url?1:0)).slice(0,5);
}
