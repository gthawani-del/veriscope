import cities from './cities.json' with {type:'json'};
import sites from './refineries.json' with {type:'json'};
const key=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const companyKey=s=>key(s).replace(/ (?:ltd|limited)$/,'');
const ppac='https://ppac.gov.in/infrastructure/installed-refinery-capacity';

export function government(query){
 return sites.filter(([owner,site,state])=>companyKey(owner)===companyKey(query) ||
   [site,state,site.split(',').at(-1)].some(val=>key(val)===key(query)))
 .map(([owner,title,state,amount])=>({
   title,url:ppac,city:title.split(',').at(-1).trim(),asOf:'2026-04-01',
   fields:{Operator:owner,'State as listed':state,'Installed capacity':Number(amount).toLocaleString('en-US')+' thousand MT',
     ...(title.includes('*')?{Note:'Capacity augmentation in progress'}:{})}
 }));
}

export function places(query,companies,records){
 const exact=companies.filter(r=>r.matched);
 const points=new Map();
 function lookup(name,country,reason){
  if(!name)return;
  for(const [city,code,lat,lon,id] of cities){
   if(country && country!==code || key(name)!==key(city))continue;
   const point=points.get(id)??{title:city+', '+code,url:'https://www.geonames.org/'+id+'/',
    fields:{Latitude:lat,Longitude:lon,Context:reason}};
   points.set(id,point);
  }
 }
 if(exact.length===1 && exact[0].country)lookup(exact[0].city,exact[0].country,'Registered city from GLEIF');
 for(const r of records)lookup(r.city,'IN','Place named in PPAC refinery data');
 if(!points.size)lookup(query,null,'City name search');
 return [...points.values()].slice(0,12);
}
