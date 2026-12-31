import {investigate,validate} from '../lib/investigate.js';
import {corporate} from '../lib/corporate.js';
import {research} from '../lib/research.js';
import {financial} from '../lib/financial.js';

// Keep one upstream search active per warm instance and coalesce repeats.
let active=null, nextStart=0;
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({error:'Use POST.'});
 if(!req.headers['content-type']?.startsWith('application/json'))return res.status(415).json({error:'JSON required.'});
 const query=validate(req.body?.query);
 if(!query)return res.status(400).json({error:'Enter a company or city name (2–120 characters).'});
 if(active?.query!==query){
  if(active || Date.now()<nextStart){
   res.setHeader('Retry-After','2');
   return res.status(429).json({error:'Another lookup is running. Retry in a few seconds.'});
  }
  nextStart=Date.now()+1100;
  const job=investigate(query,{corporate,research,financial}).finally(()=>{active=null});
  active={query,job};
 }
 const results=await active.job;
 return res.status(200).json({query,results});
}
