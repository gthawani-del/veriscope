const $=id=>document.getElementById(id);
const policyKey='veriscope.phase2.disabled',activityKey='veriscope.phase2.activity';
function load(key){try{const x=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(x)?x:[]}catch{return []}}
function save(key,data){try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}}
let disabled=new Set(load(policyKey).filter(x=>typeof x==='string')),activity=load(activityKey).filter(x=>x&&typeof x.id==='string'&&typeof x.mode==='string'&&typeof x.at==='string').slice(0,30);
let sources=[],selected=null,busy=false,last=null,version=0;
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const pretty={'ready':'Available','live':'Live','snapshot':'Snapshot','cached':'Cached','no-match':'No match','unavailable':'Unavailable','blocked':'Restricted','disabled':'Disabled','key-required':'Free key needed','rate-limited':'Rate limited','tool':'Local tool','invalid':'Invalid query'};
function link(label,url){const a=node('a',label);try{const u=new URL(url);if(u.protocol==='https:'&&!u.username&&!u.password)a.href=u.href}catch{}a.target='_blank';a.rel='noopener noreferrer';return a}
const current=()=>sources.find(s=>s.id===selected);
function effective(s){return disabled.has(s.id)?'local-off':s.policy}
function statusLabel(s){return effective(s)==='local-off'?'Disabled locally':pretty[effective(s)]||effective(s)}
function renderSummary(){
 const values=[['Sources',sources.length],['Available',sources.filter(s=>effective(s)==='ready').length],['Local tools',sources.filter(s=>effective(s)==='tool').length],['Gated / disabled',sources.filter(s=>!['ready','tool'].includes(effective(s))).length]];
 $('summary').replaceChildren(...values.map(([t,n])=>{const el=node('div',null,'metric');el.append(node('strong',n),node('span',t));return el}));
}
function renderList(){const q=$('filter').value.toLowerCase().trim();const items=sources.filter(s=>(s.name+' '+s.category).toLowerCase().includes(q));
 $('source-list').replaceChildren(...items.map(s=>{const b=node('button',null,'source-card');b.type='button';b.dataset.id=s.id;b.setAttribute('aria-pressed',String(s.id===selected));const label=node('div');label.append(node('strong',s.name),node('small',s.category));const st=node('span',statusLabel(s),'status');st.dataset.state=effective(s);b.append(label,st);b.onclick=()=>{selected=s.id;version++;last=null;$('source-query').value='';$('source-results').replaceChildren();$('result-status').textContent='';renderList();renderDetail();};return b}));
}
function renderDetail(){const s=current();if(!s){$('source-search').hidden=true;return;}
 const p=$('source-detail');p.replaceChildren(node('h2',s.name),node('p',s.description));
 const dl=node('dl',null,'source-details');
 for(const [k,v] of [['Status',statusLabel(s)],['Access',s.access],['Licence / conditions',s.license],['Run budget',s.health.used+' / '+s.health.limit+' per instance/day'],['Last success (UTC)',s.health.lastSuccess||'Not run in this instance'],['Last failure (UTC)',s.health.lastFailure||'None observed'],['Last outcome',pretty[s.health.lastMode]||'Not run']])dl.append(node('dt',k),node('dd',v));p.append(dl,link('Official source documentation',s.official));
 const toggle=node('label',null,'local-toggle');const box=node('input');box.type='checkbox';box.checked=!disabled.has(s.id);box.onchange=()=>{if(box.checked)disabled.delete(s.id);else {disabled.add(s.id);version++;last=null;$('source-results').replaceChildren();$('result-status').textContent='Disabled locally.';}if(!save(policyKey,[...disabled]))$('global-status').textContent='Browser storage unavailable; settings are temporary.';renderSummary();renderList();renderDetail()};toggle.append(box,node('span','Enable on this device'));p.append(toggle);
 if(s.policy==='tool'&&!disabled.has(s.id)){const a=node('a','Open evidence tools');a.href='/tools-phase2.html';p.append(a);}
 const ready=effective(s)==='ready';$('source-search').hidden=!ready;$('query-label').textContent=s.queryType||'Search query';$('source-query').placeholder=s.queryType||'Enter public organisation or keyword';
 $('run-source').disabled=busy||!ready;$('refresh-source').disabled=busy||!ready;$('export-evidence').hidden=!last;
}
function renderActivity(){const ul=$('activity');ul.replaceChildren(...(activity.length?activity.map(a=>node('li',a.at.replace('T',' ').replace('Z',' UTC')+' — '+a.id+' — '+(pretty[a.mode]||a.mode))):[node('li','No activity on this device.')]))}
async function refresh(){try{const r=await fetch('/api/sources',{cache:'no-store'});if(!r.ok)throw Error();const data=await r.json();sources=data.sources;if(!selected)selected=sources[0]?.id;renderSummary();renderList();renderDetail();$('global-status').textContent=data.scope;}catch{$('global-status').textContent='Source registry unavailable. Retry status refresh.'}}
function renderResult(data){last=data;$('source-results').replaceChildren();const messages={live:'Live source response',snapshot:['ofac','uk-sanctions'].includes(data.id)?'Dated entity-only snapshot — no match does not mean clearance; human review required':'Published local snapshot; inspect source dates',cached:'Cached '+(data.originalMode||'source')+' response', 'no-match':'No match in this source',unavailable:'Provider unavailable; no substitute data shown','rate-limited':data.budget==='exhausted'?'Process-local daily budget exhausted. Try later.':'Lookup cooldown or another request active. Retry shortly.'};
 $('result-status').textContent=(messages[data.mode]||pretty[data.mode]||data.mode)+(data.at?' — '+data.at:'')+' · '+(data.rows?.length||0)+' records';
 for(const [i,row] of (data.rows||[]).entries()){const d=node('details',null,'result-card');d.open=i===0;d.append(node('summary',row.title));if(row.asOf)d.append(node('p','Source date: '+row.asOf,'muted'));const dl=node('dl');for(const [k,v] of Object.entries(row.fields||{}))dl.append(node('dt',k),node('dd',v));d.append(dl,link('Open evidence source',row.url));$('source-results').append(d)}
 $('export-evidence').hidden=!last;
}
async function run(force=false){const s=current();if(!s||busy||effective(s)!=='ready'||!$('source-search').reportValidity())return;const token=++version;busy=true;last=null;$('source-results').replaceChildren();$('result-status').textContent='Checking selected source…';renderDetail();
 try{const r=await fetch('/api/sources',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:s.id,query:$('source-query').value,refresh:force}),signal:AbortSignal.timeout(25000)});const data=await r.json();if(!data.mode)throw Error();activity.unshift({id:s.id,mode:data.mode,at:new Date().toISOString()});activity=activity.slice(0,30);save(activityKey,activity);renderActivity();if(token===version&&selected===s.id&&!disabled.has(s.id))renderResult(data);
 }catch{if(token===version)$('result-status').textContent='Cannot reach this source; retry shortly.';}finally{busy=false;await refresh()}
}
$('source-search').onsubmit=e=>{e.preventDefault();run()};$('refresh-source').onclick=()=>run(true);$('refresh-catalog').onclick=refresh;$('filter').oninput=renderList;
$('reset-prefs').onclick=()=>{disabled.clear();save(policyKey,[]);renderSummary();renderList();renderDetail()};
$('clear-log').onclick=()=>{activity=[];save(activityKey,activity);renderActivity()};
$('export-evidence').onclick=()=>{if(!last)return;const a=node('a');const url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'}));a.href=url;a.download='veriscope-source-evidence.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),500)};
try{if(localStorage.veriscopeTheme==='dark')document.documentElement.dataset.theme='dark'}catch{}renderActivity();refresh();
