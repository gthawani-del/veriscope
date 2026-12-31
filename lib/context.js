import cities from './cities.json' with {type:'json'};
import sites from './refineries.json' with {type:'json'};
import economies from './economies.json' with {type:'json'};
import {filing} from './edgar.js';

const key=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const companyKey=s=>key(s).replace(/ (?:ltd|limited)$/,'');
const ppac='https://ppac.gov.in/infrastructure/installed-refinery-capacity';

export function government(query){
 const term=key(query);
 const rows=sites.filter(([owner,site,state])=>companyKey(owner)===companyKey(query) ||
   [site,state,site.split(',').at(-1)].some(val=>key(val)===term))
 .map(([owner,title,state,amount])=>({
   title,url:ppac,city:title.split(',').at(-1).trim(),country:'IN',asOf:'2026-04-01',
   fields:{Operator:owner,'State as listed':state,'Installed capacity':Number(amount).toLocaleString('en-US')+' thousand MT',
     ...(title.includes('*')?{Note:'Capacity augmentation in progress'}:{})}
 }));
 if(companyKey(query)==='tata motors')rows.push({
   title:'Tata Motors Limited · Historical SEC Form 25',
   url:'https://www.sec.gov/Archives/edgar/data/926042/000119312523007545/d417965d25.htm',
   asOf:'2023-01-13',
   fields:{CIK:'926042',Exchange:'New York Stock Exchange',Action:'Notice of delisting of American Depositary Shares',
     Scope:'Pre-demerger issuer. This filing does not describe the current company’s listing status.'}
 });
 rows.push(...filing(query));
 for(const [code,iso3,name,region,population] of economies){
   if(![code,iso3,name].some(value=>key(value)===term))continue;
   rows.push({title:name+' · World Bank population',asOf:'2024',
    url:'https://api.worldbank.org/v2/country/'+iso3+'/indicator/SP.POP.TOTL?date=2024&format=json',
    fields:{Economy:name,Region:region,'Population (2024)':population.toLocaleString('en-US'),
      Source:'World Bank · World Development Indicators · SP.POP.TOTL'}});
 }
 return rows;
}

// Retain every same-name place until country and, where available, state agree.
const byCity=new Map();
for(const row of cities){
 for(const name of new Set([row[0],row[6]].filter(Boolean).map(key))){
   if(!byCity.has(name))byCity.set(name,[]);
   byCity.get(name).push(row);
 }
}

export function places(query,companies,records){
 const points=new Map();
 const exact=companies.filter(r=>r.matched);
 const business=records.filter(r=>r.city && r.country && r.fields.CIK);
 function lookup(name,country,reason,region){
  if(!name)return;
  const matches=(byCity.get(key(name))||[]).filter(([,code,,,,state])=>
    (!country || country===code) && (!region || region===state));
  for(const [city,code,lat,lon,id,state] of matches){
   const point=points.get(id)??{title:[city,code==='US'||matches.length>1?state:null,code].filter(Boolean).join(', '),
    url:'https://www.geonames.org/'+id+'/',
    fields:{Latitude:lat,Longitude:lon,Context:reason,
      ...(matches.length>1?{Note:'Multiple places share this name. Verify the region.'}:{})}};
   if(!point.fields.Context.includes(reason))point.fields.Context+=' · '+reason;
   points.set(id,point);
  }
 }
 if(exact.length===1){
  const {city,country,hqCity,hqCountry}=exact[0];
  if(country)lookup(city,country,'Registered city from GLEIF');
  if(hqCity && hqCountry){
   const state=business.length===1 && hqCountry==='US' && business[0].country===hqCountry &&
     key(business[0].city)===key(hqCity)?business[0].region:undefined;
   lookup(hqCity,hqCountry,'Headquarters city from GLEIF',state);
  }
 }
 for(const r of records)if(r.url===ppac)lookup(r.city,'IN','Place named in PPAC refinery data');
 if(business.length===1){
  const {city,country,region}=business[0];
  lookup(city,country,'Business city from SEC filing',country==='US'?region:undefined);
 }
 if(!points.size)lookup(query,null,'City name search');
 return [...points.values()].slice(0,12);
}
