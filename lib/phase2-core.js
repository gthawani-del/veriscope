// Database-free controller. All state is process-local and disappears when a worker restarts.
const allowedAccess=new Set(['live','snapshot','key','blocked','tool']);
const MAX_CACHE=64, CACHE_MS=5*60_000, COOLDOWN_MS=2000, DAY_MS=86_400_000;
function normalize(value){
 if(typeof value!=='string')return null;
 const q=value.normalize('NFKC').trim().replace(/\s+/gu,' ');
 return q.length>=2&&q.length<=120&&/[\p{L}\p{N}]/u.test(q)&&!/[<>@:/\\\p{Cc}]/u.test(q)?q:null;
}
export function createSourceFetch(hosts=[],fetchImpl=fetch,{maxBytes=8*1024*1024,timeout=10000,maxRequests=4}={}){
 const approved=new Set(hosts.map(x=>x.toLowerCase()));let count=0;const deadline=AbortSignal.timeout(18000);
 async function read(input,options={}){
  const url=new URL(input);
  if(url.protocol!=='https:'||url.username||url.password||url.port||!approved.has(url.hostname.toLowerCase()))throw Error('Unapproved upstream');
  if(++count>maxRequests)throw Error('Source request budget exhausted');
  if(options.method&&options.method.toUpperCase()!=='GET'&&options.method.toUpperCase()!=='POST')throw Error('Unapproved upstream method');
  const own=AbortSignal.timeout(timeout);
  const signal=AbortSignal.any([deadline,own,...(options.signal?[options.signal]:[])]);
  const response=await fetchImpl(url,{...options,redirect:'error',signal});
  if(!response.ok)throw Error('Upstream unavailable');
  if(Number(response.headers.get('content-length'))>maxBytes)throw Error('Response exceeds bound');
  if(!response.body)return '';
  const reader=response.body.getReader(),decoder=new TextDecoder();let bytes=0,body='';
  try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>maxBytes){await reader.cancel();throw Error('Response exceeds bound');}body+=decoder.decode(value,{stream:true});}return body+decoder.decode();}
  finally{reader.releaseLock();}
 }
 return {fetchText:read,fetchJson:async(...args)=>JSON.parse(await read(...args))};
}
function validateRows(rows){
 if(!Array.isArray(rows))throw Error('Invalid rows');
 return rows.slice(0,25).map(x=>{
  if(!x||typeof x.title!=='string'||!x.title.trim()||typeof x.url!=='string'||!x.fields||Array.isArray(x.fields)||typeof x.fields!=='object')throw Error('Malformed evidence');
  const url=new URL(x.url);if(url.protocol!=='https:'||url.username||url.password)throw Error('Unsafe evidence link');
  const fields=Object.fromEntries(Object.entries(x.fields).slice(0,30).map(([k,v])=>[String(k).slice(0,120),String(v??'').slice(0,1000)]));
  return {title:x.title.slice(0,300),url:url.href,fields,...(x.asOf?{asOf:String(x.asOf).slice(0,100)}:{})};
 });
}
export function createService(descriptors,{now=Date.now,env=process.env,fetchImpl=fetch,limit=20}={}){
 const sources=new Map();
 for(const s of descriptors){if(!s.id||sources.has(s.id)||!allowedAccess.has(s.access))throw Error('Invalid source registry');sources.set(s.id,s);}
 const state=new Map(),cache=new Map(),disabled=new Set((env.VERISCOPE_DISABLED_SOURCES||'').split(',').map(x=>x.trim()).filter(Boolean));const enabled=new Set((env.VERISCOPE_ENABLED_SOURCES||'').split(',').map(x=>x.trim()).filter(Boolean));let active=null;
 const current=id=>{if(!state.has(id))state.set(id,{day:Math.floor(now()/DAY_MS),used:0,next:0,lastSuccess:null,lastFailure:null,lastMode:null});const h=state.get(id);if(h.day!==Math.floor(now()/DAY_MS)){h.day=Math.floor(now()/DAY_MS);h.used=0;}return h;};
 function policy(s){if(s.access==='blocked')return 'blocked';if(disabled.has(s.id))return 'disabled';if(s.access==='key'&&(!s.keyEnv||!env[s.keyEnv]))return 'key-required';if(!s.defaultEnabled&&!enabled.has(s.id))return 'disabled';if(s.access==='tool')return 'tool';return 'ready';}
 function catalog(){return [...sources.values()].map(s=>{const h=current(s.id);return {id:s.id,name:s.name,category:s.category,description:s.description,official:s.official,license:s.license,access:s.access,queryType:s.queryType,defaultEnabled:s.defaultEnabled,policy:policy(s),health:{used:h.used,limit,lastSuccess:h.lastSuccess,lastFailure:h.lastFailure,lastMode:h.lastMode}};});}
 async function search(id,value,{refresh=false}={}){
  const s=sources.get(id),q=normalize(value);
  const result=(mode,rows=[],extra={})=>({id:String(id??'').slice(0,80),mode,rows,...extra});
  if(!s||!q)return result('invalid');
  const enabled=policy(s);if(enabled!=='ready')return result(enabled);
  const h=current(id),key=id+'\0'+q.toLowerCase(),saved=cache.get(key);
  if(!refresh&&saved&&now()-saved.time<CACHE_MS)return result('cached',saved.rows,{at:saved.at,originalMode:saved.mode});
  if(active?.key===key)return active.promise;
  if(active||now()<h.next||h.used>=limit)return result('rate-limited',[],{retryAfter:h.used>=limit?Math.max(1,Math.ceil(((h.day+1)*DAY_MS-now())/1000)):Math.max(1,Math.ceil((h.next-now())/1000)),budget:h.used>=limit?'exhausted':'cooldown'});
  if(typeof s.run!=='function')return result('unavailable');
  h.used++;h.next=now()+COOLDOWN_MS;
  const promise=Promise.resolve().then(async()=>{try{
    const rows=validateRows(await s.run(q,createSourceFetch(s.hosts||[],fetchImpl)));
    const at=new Date(now()).toISOString(),mode=s.access==='snapshot'?'snapshot':rows.length?'live':'no-match';
    h.lastSuccess=at;h.lastMode=mode;cache.set(key,{time:now(),at,rows,mode});
    if(cache.size>MAX_CACHE)cache.delete(cache.keys().next().value);
    return result(mode,rows,{at});
   }catch{h.lastFailure=new Date(now()).toISOString();h.lastMode='unavailable';return result('unavailable');}
   finally{active=null;}});
  active={key,promise};return promise;
 }
 return {catalog,search};
}
