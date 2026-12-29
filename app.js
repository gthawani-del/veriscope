import {search,compare,sha256,exportCSV} from './engine.js';
const $=id=>document.getElementById(id), tabs=[...$('tabs').children];
const ctx=document.querySelector('canvas').getContext('2d');
for(let i=0;i<96;i++){
 ctx.beginPath();ctx.strokeStyle='rgba(118,239,199,.26)';
 for(let j=0;j<=240;j++){
 const t=j/240,x=t*970,y=284+Math.sin(t*6.4+i*.014)*135+Math.cos(t*10+i*.032)*88+(i-48)*(2+Math.sin(t*9)*1.45);
 ctx.lineTo(x,y);
 if(i%12===0&&j%32===0){ctx.fillStyle='#c9ffb9';ctx.fillRect(x-2,y-2,5,5)}
 }ctx.stroke()
}
let data=[],saved=new Set(),view=0,results=[];
try{saved=new Set(JSON.parse(localStorage.veriscope||'[]'))}catch{}
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const colors=['#e1f5ed|#126952','#e6edff|#375998','#ffefd7|#905313','#f1e8ff|#69459d','#dbf2f7|#136b80'];
function mark(d){const [bg,fg]=colors[data.indexOf(d)%5].split('|');return '<div class="mark" style="--bg:'+bg+';--fg:'+fg+'">'+esc(d.id.split('-').map(s=>s[0]).join('').length>1?d.id.split('-').map(s=>s[0]).join('').toUpperCase():d.id.slice(0,2).toUpperCase())+'</div>'}
function render(){
 $('count').textContent=saved.size;
 results=search(data,$('query').value).filter(d=>(!view||saved.has(d.id))&&(!$('cat').value||d.category===$('cat').value)&&(!$('region').value||d.region===$('region').value));
 $('download').disabled=!results.length;
 $('total').textContent=results.length+' source'+(results.length===1?'':'s');
 $('grid').innerHTML=results.map(d=>`<div class="card"><div class="top">${mark(d)}${esc(d.category)}<button class="save" data-key="${d.id}" aria-pressed="${saved.has(d.id)}" aria-label="${saved.has(d.id)?'Unsave':'Save'} ${esc(d.name)}"><svg width="18" height="21" viewBox="0 0 18 21" fill="${saved.has(d.id)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.6"><path d="M3 19V3Q3 2 4 2H14Q15 2 15 3V19L9 15Z"/></svg></button></div><h2>${esc(d.name)}</h2><p>${esc(d.description)}</p><button class="details" data-key="${d.id}">View source → <span>${esc(d.region)}</span></button></div>`).join('')||(view&&!saved.size?'Bookmark a source to save it on this device.':'No matching sources. Try another topic or clear your filters.');
}
$('grid').onclick=e=>{
 const btn=e.target.closest('button');if(!btn)return;
 const d=data.find(r=>r.id===btn.dataset.key);
 if(btn.className==='save'){
 saved.has(d.id)?saved.delete(d.id):saved.add(d.id);
 try{localStorage.veriscope=JSON.stringify([...saved])}catch{alert('Storage unavailable. Saved items will last only for this session.')}
 render();return
 }
 document.querySelector('article').innerHTML=mark(d)+`<h2>${esc(d.name)}</h2><p>${esc(d.description)}</p><b>Example</b><p>${esc(d.example)}</p><b>${esc(d.access)}</b><p>${esc(d.license)}</p><a class="primary" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">Open official site ↗</a><a href="${esc(d.terms)}" target="_blank" rel="noopener noreferrer">Source terms ↗</a>`;
 document.querySelector('dialog').showModal()
};
$('close').onclick=()=>document.querySelector('dialog').close();
tabs.forEach((b,i)=>b.onclick=()=>{
 view=i;tabs.forEach(t=>t.classList.toggle('active',t===b));
 document.querySelector('h1').textContent=['Source explorer','Saved sources','Evidence lab'][i];
 $('intro').textContent=['Find public datasets and official records.','Your bookmarks in this browser.','Verify and compare local records.'][i];
 $('bar').style.display=i===2?'none':'flex';$('library').hidden=i===2;$('lab').hidden=i!==2;
 for(const k of ['query','cat','region'])$(k).value='';render()
});
$('query').oninput=$('cat').onchange=$('region').onchange=render;
document.onkeydown=e=>{if(e.key==='/'&&view!==2&&!document.querySelector('dialog').open&&e.target!==$('query')){e.preventDefault();$('query').focus()}};
$('download').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([exportCSV(results)],{type:'text/csv;charset=utf-8'}));a.download='veriscope-sources.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)};
const form=document.querySelector('form'),out=document.querySelector('pre');
form.onchange=()=>out.textContent='';
form.onsubmit=async e=>{
 e.preventDefault();out.textContent='Checking…';
 try{const inputs=await Promise.all([...form.querySelectorAll('input')].map(async el=>{
 const file=el.files[0];if(file.size>2000000)throw Error('File exceeds 2 MB.');
 const bytes=await file.arrayBuffer(),text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes),obj=JSON.parse(text.replace(/^\uFEFF/,''));
 if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error('Choose a JSON object in each file.');
 return {obj,hash:await sha256(text)}
 }));
 const changes=compare(inputs[0].obj,inputs[1].obj);
 out.textContent=inputs.map((x,i)=>(i?'Later':'Earlier')+' SHA-256\n'+x.hash).join('\n\n')+'\n\n'+changes.length+' changed fields\n'+JSON.stringify(changes,null,2)
 }catch(err){out.textContent='Could not compare files. '+err.message}
};
try{
 const r=await fetch('./sources.json');if(!r.ok)throw Error();data=await r.json();
 for(const [key,field] of [['cat','category'],['region','region']])for(const val of [...new Set(data.map(d=>d[field]))].sort())$(key).add(new Option(val,val));
 render()
}catch{$('total').textContent='Source directory unavailable. Reload to retry.'}
