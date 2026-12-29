import {government,places,companyKey} from './context.js';
import snapshots from './snapshots.json' with {type:'json'};

export function validate(value){
 if(typeof value!=='string')return null;
 const q=value.normalize('NFKC').trim().replace(/\s+/gu,' ');
 return q.length>=2 && q.length<=120 && /[\p{L}\p{N}]/u.test(q) && !/[@:/\\<>\p{Cc}]/u.test(q)?q:null;
}
export async function investigate(query,providers){
 async function run(id){
  try{
   const rows=await providers[id](query);
   return id==='financial'?{rows,mode:'Published reports · FY2025 and FY2026'}:{rows,mode:'Live',at:new Date().toISOString()};
  }catch{
   if(snapshots[id] && companyKey(query)==='reliance industries')
    return {...snapshots[id],mode:'Snapshot'};
   return {rows:[],mode:'Unavailable'};
  }
 }
 const [corporate,financial,research]=await Promise.all(['corporate','financial','research'].map(run));
 const rows=government(query);
 return {corporate,financial,government:{mode:'PPAC · 1 Apr 2026',rows},research,
   geospatial:{mode:'GeoNames · 29 Dec 2026',rows:places(query,corporate.rows,rows)}};
}
