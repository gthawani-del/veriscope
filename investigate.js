const get=id=>document.getElementById(id);
const modules={
 corporate:['Corporate','GLEIF legal entities. A name match alone does not establish identity.'],
 financial:['Financial','Issuer reports for Reliance Industries and Infosys only. Figures are consolidated, in Indian rupees.'],
 government:['Government','India · Petroleum Planning & Analysis Cell. Search refinery operators, states or listed places. Installed capacity is not output.'],
 research:['Research','Crossref · Up to five matching titles from the first 30 records. A title mention does not establish affiliation.'],
 geospatial:['Geospatial','GeoNames city coordinates, not office or facility locations. Covers Indian cities in cities15000 and other cities with at least one million people.']
};
const node=(tag,value)=>{
 const el=document.createElement(tag);
 if(value!=null)el.textContent=value;
 return el;
};
function link(label,url){
 const a=node('a',label+' ↗');
 if(new URL(url).protocol==='https:')a.href=url;
 a.target='_blank';
 a.rel='noopener noreferrer';
 return a;
}
function showResults({query,results}){
 const menu=get('modules'),panel=get('findings');
 const status=get('lookupStatus');
 status.textContent='Results for “'+query+'”';
 function select(key){
  for(const b of menu.children)b.setAttribute('aria-pressed',String(b.dataset.module===key));
  const {rows,mode,at}=results[key];
  const [name,note]=modules[key];
  const info=node('p',mode+(at?' · '+at.slice(0,19).replace('T',' ')+' UTC':''));
  info.className='origin';
  panel.replaceChildren(node('h2',name),info,node('p',note));
  if(key==='geospatial')panel.append(link('GeoNames · CC BY 4.0 · selected and reformatted','https://www.geonames.org/export/'));
  if(mode==='Snapshot')panel.append(node('p','Live lookup unavailable. Showing the saved response from the date above.'));
  if(!rows.length)panel.append(node('strong',mode==='Unavailable'?'Provider unavailable. Retry shortly.':'No match in this collection. Try another name.'));
  rows.forEach((row,index)=>{
   const d=node('details');
   d.open=index===0;
   const label=key==='corporate'?(row.matched?'Name match':'Other candidate'):row.asOf;
   const head=node('summary',row.title);
   if(label)head.append(node('small',label));
   const fields=node('dl');
   for(const [k,v] of Object.entries(row.fields))fields.append(node('dt',k),node('dd',v));
   d.append(head,fields,link('View source · '+new URL(row.url).hostname,row.url));
   panel.append(d);
  });
 }
 for(const [key,[name]] of Object.entries(modules)){
  const b=node('button',name);
  b.dataset.module=key;
  b.append(node('span',results[key].mode==='Unavailable'?'Offline':results[key].rows.length));
  b.onclick=()=>select(key);
  menu.append(b);
 }
 select(Object.keys(modules).find(k=>results[k].rows.length)||'corporate');
}
get('example').onclick=()=>{
 get('term').value='Reliance Industries';
 get('lookup').requestSubmit();
};
get('lookup').onsubmit=async event=>{
 event.preventDefault();
 if(get('run').disabled)return;
 const query=get('term').value.trim();
 get('modules').replaceChildren();
 get('findings').replaceChildren();
 get('start').hidden=true;
 get('run').disabled=true;
 get('lookupStatus').textContent='Checking five collections…';
 try{
  const response=await fetch('/api/investigate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query}),signal:AbortSignal.timeout(18000)});
  const data=await response.json();
  if(response.ok)showResults(data);
  else get('lookupStatus').textContent=data.error||'Search unavailable. Please retry.';
 }catch{
  get('lookupStatus').textContent='Cannot reach the investigation service. Please retry.';
 }finally{get('run').disabled=false}
};
