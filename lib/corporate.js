const endpoint='https://api.gleif.org/api/v1/lei-records';
const isLei=s=>/^[A-Z0-9]{18}\d{2}$/.test(s);
const cityName=s=>/^[A-Z ]+$/.test(s)?s.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase()):s;
const canonical=s=>s.normalize('NFKC').toUpperCase().replace(/[.,]/g,' ').trim().replace(/\s+/g,' ')
  .replace(/ LIMITED$/,' LTD').replace(/ CORPORATION$/,' CORP').replace(/ INCORPORATED$/,' INC')
  .replace(/ (S A|B V|N V|L L C|P L C)$/,form=>form.trimEnd().replace(/(\w) /g,'$1'));
const suffix=/ (?:LTD|CORP|INC|GMBH|AG|SA|BV|NV|PLC|LLC|OY|KK)$/;
const stem=s=>canonical(s).replace(suffix,'');
const microsoft='INR2EJN1ERAN0W5ZP974';

// Keep distinct registered entities separate, including former holders of a legal name.
export async function corporate(query){
  const term=query.normalize('NFKC').trim().replace(/\s+/gu,' ');
  if(!term)return [];
  const code=isLei(term.toUpperCase())?term.toUpperCase():null;
  const url=new URL(code?endpoint+'/'+code:endpoint);
  if(!code){
    url.searchParams.set('filter[entity.legalName]',term.replace(/\s+(ltd\.?|limited)$/i,''));
    url.searchParams.set('page[size]','20');
  }
  const response=await fetch(url,{signal:AbortSignal.timeout(9000),redirect:'error'});
  if(code && response.status===404)return [];
  if(!response.ok)throw Error('GLEIF HTTP '+response.status);
  const {data,meta}=await response.json();
  if(!data || (!code && !Array.isArray(data)))throw Error('Invalid GLEIF response');
  const records=[];
  const key=canonical(term);
  for(const {attributes} of code?[data]:data){
    const {lei,entity,registration}=attributes??{};
    const title=entity?.legalName?.name;
    if(!title || !isLei(lei) || entity.category!=='GENERAL' || (code && lei!==code))continue;
    const country=entity.legalAddress?.country??'';
    const city=cityName(entity.legalAddress?.city??'');
    const hqCity=cityName(entity.headquartersAddress?.city??'');
    const hqCountry=entity.headquartersAddress?.country??'';
    const previous=(entity.otherNames??[]).filter(n=>n.type==='PREVIOUS_LEGAL_NAME' && n.name).map(n=>n.name);
    const fields={
      LEI:lei,'Registry ID':entity.registeredAs,'Entity status':entity.status,
      'LEI status':registration?.status,'Registered city':city,Country:country,
      'Headquarters city':hqCity,'Headquarters country':hqCountry,
      'Previous legal names':previous.join(' · '),
      'Created':entity.creationDate?.slice(0,10),
      'Record updated':registration?.lastUpdateDate?.slice(0,10),
      'GLEIF publication':meta?.goldenCopy?.publishDate
    };
    const current=canonical(title)===key || (!suffix.test(key) && stem(title)===key);
    const former=previous.some(name=>canonical(name)===key || (!suffix.test(key) && stem(name)===key));
    records.push({title,url:endpoint+'/'+lei,country,city,hqCity,hqCountry,current,former,
      fields:Object.fromEntries(Object.entries(fields).filter(([,v])=>v))});
  }
  const ambiguous=records.filter(r=>r.current).length>1;
  const reused=records.some(r=>r.former);
  for(const r of records){
    r.matched=!!code || (r.current && !ambiguous);
    if(key==='MICROSOFT'){
      r.matched=r.fields.LEI===microsoft;
      if(r.matched)r.fields['Identity note']='US issuer alias. A separate Belgian entity is named Microsoft. Confirm the LEI.';
    }else if(r.current && ambiguous){
      r.fields['Identity note']='Multiple current names match. Search by LEI to disambiguate.';
    }else if(r.current && reused){
      r.fields['Identity note']='Another record has this previous name. Check the registry ID and reporting period before comparing.';
    }else if(r.former){
      r.fields['Identity note']='Previous name match only. This is a different legal entity.';
    }
  }
  return records.sort((a,b)=>Number(b.matched)-Number(a.matched) || Number(b.current)-Number(a.current)
    || Number(b.former)-Number(a.former) || (a.url<b.url?-1:a.url>b.url?1:0))
    .slice(0,5).map(({current,former,...r})=>r);
}
