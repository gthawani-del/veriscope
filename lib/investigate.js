import {government,places,companyKey} from './context.js';
import snapshots from './snapshots.json' with {type:'json'};

import {annual} from './edgar.js';
import corpRecords from './corpRecords.json' with {type:'json'};
import researchRecords from './researchRecords.json' with {type:'json'};

const fallback={corporate:corpRecords,research:researchRecords};
export function validate(value){
 if(typeof value!=='string')return null;
 const q=value.normalize('NFKC').trim().replace(/\s+/gu,' ');
 return q.length>=2 && q.length<=120 && /[\p{L}\p{N}]/u.test(q) && !/[@:/\\<>\p{Cc}]/u.test(q)?q:null;
}
export async function investigate(query,providers){
 async function run(id){
  try{
   const rows=await providers[id](query);
   if(id==='financial'){
    if(rows.length)return {rows,mode:'Issuer reports · published figures'};
    return {rows:annual(query),mode:'SEC annual data · 2025 Q4 – 2026 Q3'};
   }
   const partial=rows.some(r=>r.fields?.Coverage);
   return {rows,mode:partial?'Live · partial coverage':'Live',at:new Date().toISOString()};
  }catch{
   const key=companyKey(query);
   const saved=key==='reliance industries'?snapshots[id]:fallback[id]?.[key];
   if(saved?.rows?.length)return {...saved,mode:'Snapshot'};
   return {rows:[],mode:'Unavailable'};
  }
 }
 const [corporate,financial,research]=await Promise.all(['corporate','financial','research'].map(run));
 const rows=government(query);
 return {corporate,financial,government:{mode:'Published government records',rows},research,
   geospatial:{mode:'GeoNames · 29 Dec 2026',rows:places(query,corporate.rows,rows)}};
}
