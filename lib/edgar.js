// One annual filing per CIK, generated from SEC quarterly files by scripts/index_data.py.
import filings from './filings.json' with {type:'json'};

const normalize = s => s.normalize('NFKC').toUpperCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
  .replace(/ CORPORATION$/, ' CORP').replace(/ INCORPORATED$/, ' INC').replace(/ LIMITED$/, ' LTD');
const suffix = / (?:INC|CORP|LTD|PLC|LLC|AG|NV|SA|SE|LP)$/;
const index = new Map();
function add(key,row){
  // Never silently choose between issuers with the same normalized name.
  index.set(key,index.has(key) ? null : row);
}
for(const row of filings){
  const name=normalize(row[0]);
  add('cik:'+row[1],row);
  add('name:'+name,row);
  add('base:'+name.replace(suffix,''),row);
}
function find(query){
  const q=query.trim();
  const cik=/^(?:CIK[: ]*)?(\d{1,10})$/i.exec(q);
  if(cik)return index.get('cik:'+Number(cik[1]));
  const name=normalize(q);
  if(!name)return;
  return index.get((suffix.test(name)?'name:':'base:')+name);
}
const iso=s=>s.replace(/^(\d{4})(\d\d)(\d\d)$/,'$1-$2-$3');

function record(query,financial){
  const row=find(query);
  if(!row)return [];
  const [name,cik,form,period,filed,id,sic,inc,country,city,region,metrics]=row;
  if(financial && !Object.keys(metrics).length)return [];
  const common={CIK:cik,'SEC form':form,'Report period':iso(period),Filed:iso(filed)};
  const fields=financial ? {...common,...metrics} : {
    ...common,'Accession number':id,'Industry code (SIC)':sic,'Incorporation country':inc,
    'Business city':city,'Business region':region,'Business country':country
  };
  return [{
    title:name+' · SEC '+form,
    url:'https://www.sec.gov/Archives/edgar/data/'+cik+'/'+id.replaceAll('-','')+'/'+id+'-index.htm',
    asOf:iso(filed),country,city,region,
    fields:Object.fromEntries(Object.entries(fields).filter(([,value])=>value))
  }];
}
export const filing=query=>record(query,false);
export const annual=query=>record(query,true);
