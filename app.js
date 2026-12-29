import {mountEvidence} from './evidence.js';
import {search,exportCSV} from './engine.js';
const $=id=>document.getElementById(id), tabs=[...$('tabs').children];
import {mark} from './marks.js';
import {setupLab} from './lab.js';
const paths={
 stack:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 lab:'M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
 save:'M5 21V5q0-2 2-2h10q2 0 2 2v16l-7-4z',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 category:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
 export:'M12 2v13m-5-5 5 5 5-5M4 15v5h16v-5',down:'M6 9l6 6 6-6',
 next:'M9 6l6 6-6 6',close:'M5 5l14 14M5 19 19 5'
};
const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
let data=[],saved=new Set(),view=0,results=[];
try{saved=new Set(JSON.parse(localStorage.veriscope||'[]'))}catch{}
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fields=['query','cat','region'];
let filters=[{},{}];
try{filters=JSON.parse(sessionStorage.veriscopeFilters||'null')||filters}catch{}
function render(){
 if($('reset'))$('reset').hidden=!fields.some(k=>$(k).value);
 $('count').textContent=saved.size;
 results=search(data,$('query').value).filter(d=>(!view||saved.has(d.id))&&(!$('cat').value||d.category===$('cat').value)&&(!$('region').value||d.region===$('region').value));
 $('download').disabled=!results.length;
 $('total').textContent=results.length+' source'+(results.length===1?'':'s');
 $('grid').innerHTML=results.map(d=>`
  <div class="card">
   ${mark(d)}
   <div class="copy"><h2><button class="details" aria-label="View source — ${esc(d.name)}, ${esc(d.region)}" data-key="${d.id}">${esc(d.name)}</button></h2><p>${esc(d.description)}</p></div>
   <span class="category" data-type="${esc(d.category)}">${esc(d.category)}</span>
   <span class="region">${icon('globe')}${esc(d.region)}</span>
   <button class="save" data-key="${d.id}" aria-pressed="${saved.has(d.id)}" aria-label="${saved.has(d.id)?'Unsave':'Save'} ${esc(d.name)}">${icon('save')}</button>
   ${icon('next')}
  </div>`).join('') || `<div class="empty">${view&&!saved.size?'Bookmark a source to save it on this device.':'No matching sources. Try another topic or clear your filters.'}</div>`;
}
$('grid').onclick=e=>{
 const btn=e.target.closest('button');if(!btn)return;
 const d=data.find(r=>r.id===btn.dataset.key);
 if(btn.className==='save'){
 saved.has(d.id)?saved.delete(d.id):saved.add(d.id);
 try{localStorage.veriscope=JSON.stringify([...saved])}catch{alert('Storage unavailable. Saved items will last only for this session.')}
 const index=results.indexOf(d);
 render();
 const buttons=$('grid').querySelectorAll('.save');
 (buttons[Math.min(index,buttons.length-1)]||tabs[view]).focus();
 return
 }
 document.querySelector('article').innerHTML=mark(d)+`<h2 id="source-title">${esc(d.name)}</h2><p>${esc(d.description)}</p><b>Example</b><p>${esc(d.example)}</p><b>${esc(d.access)}</b><p>${esc(d.license)}</p><a class="primary" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">Open official site ↗</a><a href="${esc(d.terms)}" target="_blank" rel="noopener noreferrer">Source terms ↗</a>`;
 const dialog=document.querySelector('dialog');
 dialog.setAttribute('aria-labelledby','source-title');
 dialog.showModal()
};
$('close').onclick=()=>document.querySelector('dialog').close();
function showView(i){
 view=i;
 tabs.forEach((tab,index)=>{
  tab.classList.toggle('active',index===i);
  if(index===i)tab.setAttribute('aria-current','page');
  else tab.removeAttribute('aria-current');
 });
 document.querySelector('h1').textContent=['Source explorer','Saved sources','Evidence lab'][i];
 $('intro').textContent=['Explore public datasets, registries and official records.','Your bookmarks in this browser.','Verify and compare local records.'][i];
 $('download').hidden=i===2;
 $('bar').style.display=i===2?'none':'flex';$('library').hidden=i===2;$('lab').hidden=i!==2;
 if(i!==2)for(const k of fields)$(k).value=filters[i]?.[k]||'';
 render()
}
function updateFilters(){
 filters[view]=Object.fromEntries(fields.map(k=>[k,$(k).value]));
 try{sessionStorage.veriscopeFilters=JSON.stringify(filters)}catch{}
 render()
}
history.replaceState({view:history.state?.view??0},'');
tabs.forEach((tab,i)=>tab.onclick=()=>{
 if(view===i)return;
 history.pushState({view:i},'');
 showView(i)
 window.scrollTo(0,0)
});
window.onpopstate=e=>showView(e.state?.view??0);
$('query').oninput=$('cat').onchange=$('region').onchange=updateFilters;
$('reset')?.addEventListener('click',()=>{
 for(const k of fields)$(k).value='';
 updateFilters();
 $('query').focus()
});
$('download').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([exportCSV(results)],{type:'text/csv;charset=utf-8'}));a.download='veriscope-sources.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)};
const form=document.querySelector('form'),out=document.querySelector('pre');
mountEvidence(form,out);
setupLab();
try{
 const r=await fetch('./sources.json');if(!r.ok)throw Error();data=await r.json();
 for(const [key,field] of [['cat','category'],['region','region']])for(const val of [...new Set(data.map(d=>d[field]))].sort())$(key).add(new Option(val,val));
 showView(history.state.view)
}catch{$('total').textContent='Source directory unavailable. Reload to retry.'}
