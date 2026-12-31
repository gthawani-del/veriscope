import {createService} from '../lib/phase2-core.js';
import {publicSources} from '../lib/phase2-public.js';
import {businessSources} from '../lib/phase2-business.js';
import {toolSources} from '../lib/phase2-tools.js';
const service=createService([...publicSources,...businessSources,...toolSources]);
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method==='GET')return res.status(200).json({sources:service.catalog(),scope:'Process-local; resets on cold start. Browser preferences are not server policy.'});
 if(req.method!=='POST')return res.status(405).json({error:'Use GET or POST.'});
 if(!req.headers['content-type']?.startsWith('application/json'))return res.status(415).json({error:'JSON required.'});
 const body=req.body;
 if(!body||typeof body!=='object'||Array.isArray(body)||typeof body.id!=='string'||body.id.length>80||typeof body.query!=='string'||body.query.length>120)return res.status(400).json({error:'Select a source and enter a valid query.'});
 const result=await service.search(body.id,body.query,{refresh:body.refresh===true});
 if(result.mode==='rate-limited')res.setHeader('Retry-After',String(result.retryAfter||2));
 return res.status(result.mode==='invalid'?400:result.mode==='rate-limited'?429:200).json(result);
}
