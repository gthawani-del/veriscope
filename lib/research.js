// A title mention is a research lead, not evidence of affiliation.
const words=value=>value.normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
const fold=value=>words(value).toLowerCase().normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu,'$1');
const cmp=(a,b)=>a<b?-1:a>b?1:0;

async function search(index,phrase,signal){
  const cross=index==='Crossref';
  const url=cross
    ?'https://api.crossref.org/works?'+new URLSearchParams({'query.title':phrase,rows:'30'})+'&select=DOI,title,container-title,published,type'
    :'https://www.ebi.ac.uk/europepmc/webservices/rest/search?'+new URLSearchParams({query:'TITLE:"'+phrase+'"',pageSize:'20',format:'json'});
  const response=await fetch(url,{signal});
  if(!response.ok)throw Error(index+' HTTP '+response.status);
  const body=await response.json();
  const items=cross?body.message?.items:body.resultList?.result;
  if(!Array.isArray(items))throw Error('Invalid '+index+' response');
  const rows=[];
  for(const work of items){
    const title=(cross?work.title?.[0]:work.title)?.trim();
    if(!title || !(' '+fold(title)+' ').includes(' '+fold(phrase)+' '))continue;
    const doi=cross?work.DOI:work.doi;
    const hasDoi=/^10\.\d{4,9}\/[^\s]+$/.test(doi);
    if(!hasDoi && (cross || !/^PMC\d+$/.test(work.pmcid)))continue;
    const year=cross?work.published?.['date-parts']?.[0]?.[0]:work.pubYear;
    const journal=cross?work['container-title']?.[0]:work.journalTitle;
    const type=cross?work.type:work.pubType;
    rows.push({
      title,
      url:hasDoi?'https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/'):'https://europepmc.org/articles/'+work.pmcid,
      fields:{
        Year:/^\d{4}$/.test(year)?String(year):'Unknown',
        Publication:journal || 'Unknown',
        Type:(type || 'Unknown').replaceAll('-',' '),
        Index:index,
        ...(hasDoi?{DOI:doi}:{PMCID:work.pmcid})
      }
    });
  }
  return rows;
}

export async function research(query){
  const phrase=words(query).replace(/ (?:ltd|limited|inc|incorporated|corp|corporation|ag|plc|gmbh|sa|s a|bv|b v|pte ltd|pvt ltd|co ltd|llc)$/i,'');
  if(!phrase)return [];
  const signal=AbortSignal.timeout(11500);
  const indexes=['Crossref','Europe PMC'];
  const results=await Promise.allSettled(indexes.map(i=>search(i,phrase,signal)));
  const failed=results.findIndex(r=>r.status==='rejected');
  const rows=results.flatMap(r=>r.value||[]);
  if(!rows.length && failed!==-1)throw results[failed].reason;
  rows.sort((a,b)=>(Number(b.fields.Year)||0)-(Number(a.fields.Year)||0)
    || cmp(a.url,b.url) || cmp(a.title,b.title));
  const unique=new Map();
  for(const row of rows){
    const key=row.url.toLowerCase();
    if(failed!==-1)row.fields.Coverage=indexes[failed]+' unavailable';
    if(!unique.has(key))unique.set(key,row);
  }
  return [...unique.values()].slice(0,5);
}
