// Local evidence-processing tools. No external runtime requests or application database.
export const toolSources=Object.freeze([
 {id:'leaflet',name:'Leaflet',category:'Geospatial',description:'Local map of user-authorized coordinates; public-domain Natural Earth land layer.',official:'https://leafletjs.com/',license:'BSD-2-Clause; Natural Earth public domain',access:'tool',defaultEnabled:true,queryType:'tool'},
 {id:'tesseract',name:'Tesseract OCR',category:'Evidence tools',description:'CPU OCR via optional local CLI. Browser imports result JSON; no document uploads.',official:'https://github.com/tesseract-ocr/tesseract',license:'Apache-2.0',access:'tool',defaultEnabled:true,queryType:'tool'},
 {id:'duckdb',name:'DuckDB',category:'Evidence tools',description:'Bounded offline CSV analytics via optional local CLI; in-memory only, no application DB.',official:'https://duckdb.org/',license:'MIT',access:'tool',defaultEnabled:true,queryType:'tool'},
 {id:'cytoscape',name:'Cytoscape.js',category:'Evidence tools',description:'Local entity relationship visualization from explicitly supplied JSON.',official:'https://js.cytoscape.org/',license:'MIT',access:'tool',defaultEnabled:true,queryType:'tool'}
]);
const text=(v,max=200)=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\u0000-\u001f]/.test(v);
function parse(input,max){if(typeof input!=='string'||input.length>max)throw new Error('Input exceeds size limit.');return JSON.parse(input)}
export function parseMap(input){
 const items=parse(input,20000);
 if(!Array.isArray(items)||items.length>100)throw new Error('Use an array of at most 100 coordinates.');
 return items.map(p=>{
  if(!p||!text(p.name)||!Number.isFinite(p.lat)||Math.abs(p.lat)>90||!Number.isFinite(p.lon)||Math.abs(p.lon)>180)
   throw new Error('Each item requires name, numeric latitude (±90), and longitude (±180).');
  return {name:p.name,lat:p.lat,lon:p.lon};
 });
}
export function parseGraph(input){
 const g=parse(input,50000);
 if(!g||!Array.isArray(g.nodes)||!Array.isArray(g.edges)||g.nodes.length>100||g.edges.length>200)throw new Error('Use nodes (max 100) and edges (max 200).');
 const ids=new Set();
 const nodes=g.nodes.map(n=>{
  if(!n||!text(n.id,80)||!text(n.label)||ids.has(n.id))throw new Error('Nodes require unique ids and text labels.');
  ids.add(n.id);return {id:n.id,label:n.label};
 });
 const edges=g.edges.map(e=>{
  if(!e||!ids.has(e.source)||!ids.has(e.target)||(e.label!==undefined&&!text(e.label)))throw new Error('Every edge must connect existing nodes.');
  return {source:e.source,target:e.target,label:e.label??'relationship'};
 });
 return {nodes,edges};
}
export function isToolEnabled(id,read=key=>globalThis.localStorage.getItem(key)){
 if(!toolSources.some(s=>s.id===id&&s.defaultEnabled))return false;
 try{
  const saved=read('veriscope.phase2.disabled');
  const disabled=saved===null?[]:JSON.parse(saved);
  return Array.isArray(disabled)&&disabled.every(x=>typeof x==='string')&&!disabled.includes(id);
 }catch{return false}
}
export function parseToolResult(input,id){
 const r=parse(input,100000);
 if(!['tesseract','duckdb'].includes(id)||!r||r.tool!==id||r.mode!=='local-cli'||typeof r.inputSha256!=='string'||!(/^[a-f0-9]{64}$/.test(r.inputSha256))||!r.result||typeof r.result!=='object'||Array.isArray(r.result))
  throw new Error('Invalid local CLI evidence JSON.');
 if(id==='tesseract'&&(typeof r.result.text!=='string'||r.result.text.length>50000))throw new Error('OCR text missing or too large.');
 if(id==='duckdb'){
  const groups=r.result.groups;
  if(!Array.isArray(groups)||groups.length>200||groups.some(g=>!g||!text(g.category,100)||!Number.isInteger(g.count)||g.count<1||g.count>10000||typeof g.total!=='string'||!(/^-?\d{1,16}\.\d{2}$/.test(g.total)))||new Set(groups.map(g=>g.category)).size!==groups.length||groups.reduce((sum,g)=>sum+g.count,0)>10000)
   throw new Error('Invalid analytics result groups.');
 }
 return r;
}
