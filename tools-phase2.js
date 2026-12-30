import {isToolEnabled,parseMap,parseGraph,parseToolResult} from './lib/phase2-tools.js';
const el=id=>document.getElementById(id);
const prefixes={leaflet:'map',cytoscape:'graph',tesseract:'tesseract',duckdb:'duckdb'};
let map, markers, graph, mapInit;
function label(value){const node=document.createElement('span');node.textContent=value;return node}
function status(prefix,message){el(prefix+'-status').textContent=message;}
function enabled(id){if(!isToolEnabled(id)){status(prefixes[id],'Disabled in backoffice or storage unavailable.');return false}return true}
function applyPolicy(){
 for(const [id,prefix] of Object.entries(prefixes)){
  const disabled=!isToolEnabled(id);
  el(prefix+'-run').disabled=disabled;
  if(disabled){status(prefix,'Disabled in backoffice or storage unavailable.');
   if(id==='leaflet'&&markers)markers.clearLayers();
   if(id==='cytoscape'&&graph){graph.destroy();graph=undefined}
   const out=el(prefix+'-output');if(out){out.hidden=true;out.textContent=''}
  }else if(el(prefix+'-status').textContent.startsWith('Disabled'))status(prefix,'');
 }
}
async function initMap(){
 if(mapInit)return mapInit;
 mapInit=(async()=>{
  if(!globalThis.L)throw Error('Local Leaflet asset unavailable.');
  const response=await fetch('/vendor/phase2/land.json',{credentials:'same-origin'});
  if(!response.ok)throw Error('Local map data unavailable.');
  const land=await response.json();
  map=L.map('map',{minZoom:1,maxZoom:8,worldCopyJump:false}).setView([0,0],1);
  L.geoJSON(land,{interactive:false,style:{color:'#8095a7',fillColor:'#d5dfcb',fillOpacity:1,weight:0.7}}).addTo(map);
  map.attributionControl.setPrefix('Leaflet · Natural Earth (public domain)');
  markers=L.featureGroup().addTo(map);
 })().catch(e=>{mapInit=undefined;if(map){map.remove();map=undefined}throw e});
 return mapInit;
}
el('map-run').addEventListener('click',async()=>{
 if(!enabled('leaflet'))return;
 try{
  const points=parseMap(el('map-input').value);
  await initMap();
  if(!enabled('leaflet'))return;
  markers.clearLayers();
  for(const p of points)L.circleMarker([p.lat,p.lon],{radius:7,color:'#175cd3',fillColor:'#5894ff',fillOpacity:0.9}).bindTooltip(label(p.name)).addTo(markers);
  if(points.length)map.fitBounds(markers.getBounds(),{padding:[26,26],maxZoom:5});
  status('map',points.length+' coordinate'+(points.length===1?'':'s')+' drawn.');
 }catch(e){status('map',e.message)}
});
el('graph-run').addEventListener('click',()=>{
 if(!enabled('cytoscape'))return;
 try{
  const data=parseGraph(el('graph-input').value);
  if(!globalThis.cytoscape)throw Error('Local Cytoscape asset unavailable.');
  if(graph)graph.destroy();
  const ids=new Map(data.nodes.map((n,i)=>[n.id,'n'+i]));
  graph=cytoscape({container:el('graph'),elements:[
   ...data.nodes.map(n=>({data:{id:ids.get(n.id),label:n.label}})),
   ...data.edges.map((e,i)=>({data:{id:'e'+i,source:ids.get(e.source),target:ids.get(e.target),label:e.label}}))
  ],style:[
   {selector:'node',style:{'label':'data(label)','text-wrap':'wrap','text-max-width':100,'font-size':11,'color':'#101d33','background-color':'#1557c8','text-valign':'bottom','text-margin-y':6}},
   {selector:'edge',style:{'label':'data(label)','curve-style':'bezier','target-arrow-shape':'triangle','line-color':'#526178','target-arrow-color':'#526178','font-size':9,'text-background-color':'#e7eef6','text-background-opacity':1}}
  ],layout:{name:'circle',animate:false,padding:38},minZoom:0.25,maxZoom:3});
  status('graph',data.nodes.length+' nodes, '+data.edges.length+' edge'+(data.edges.length===1?'':'s')+' drawn.');
 }catch(e){status('graph',e.message)}
});
for(const id of ['tesseract','duckdb']){
 el(id+'-run').addEventListener('click',()=>{
  if(!enabled(id))return;
  const out=el(id+'-output');out.hidden=true;out.textContent='';
  try{
   const result=parseToolResult(el(id+'-input').value,id);
   out.textContent=JSON.stringify(result,null,2);out.hidden=false;
   status(id,'User-supplied local CLI output. Not independently verified.');
  }catch(e){status(id,e.message)}
 });
}
window.addEventListener('storage',applyPolicy);
applyPolicy();
