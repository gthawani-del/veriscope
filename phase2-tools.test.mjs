import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
const path='./lib/phase2-tools.js';
const mod=()=>import(path);

test('four first-wave tools declare official source, licence and tool access',async()=>{
 assert.ok(existsSync(path),'phase2 tool registry is required');
 const {toolSources}=await mod();
 assert.deepEqual(toolSources.map(x=>x.id),['leaflet','tesseract','duckdb','cytoscape']);
 for(const entry of toolSources){
  assert.match(entry.official,/^https:\/\//);
  assert.ok(entry.license&&entry.description);
  assert.equal(entry.access,'tool');
  assert.equal(entry.queryType,'tool');
  assert.equal(typeof entry.defaultEnabled,'boolean');
 }
});

test('map accepts only bounded coordinates and text labels',async()=>{
 const {parseMap}=await mod();
 assert.deepEqual(parseMap(JSON.stringify([{name:'Mumbai',lat:19.076,lon:72.8777}])),[{name:'Mumbai',lat:19.076,lon:72.8777}]);
 for(const point of [{name:'A',lat:91,lon:0},{name:'A',lat:1,lon:-181},{name:'A',lat:'1',lon:2},{name:'x'.repeat(201),lat:0,lon:0}]) assert.throws(()=>parseMap(JSON.stringify([point])));
 assert.throws(()=>parseMap(JSON.stringify(Array(101).fill({name:'A',lat:1,lon:2}))));
 assert.throws(()=>parseMap('x'.repeat(20001)));
});

test('graph excludes malformed edges and oversized graphs',async()=>{
 const {parseGraph}=await mod();
 const nodes=[{id:'a',label:'Organisation A'},{id:'b',label:'Organisation B'}];
 const edges=[{source:'a',target:'b',label:'relationship'}];
 assert.deepEqual(parseGraph(JSON.stringify({nodes,edges})),{nodes,edges});
 assert.throws(()=>parseGraph(JSON.stringify({nodes,edges:[{source:'a',target:'missing'}]})));
 assert.throws(()=>parseGraph(JSON.stringify({nodes:[nodes[0],nodes[0]],edges:[]})));
 assert.throws(()=>parseGraph(JSON.stringify({nodes:Array(101).fill(nodes[0]),edges:[]})));
 assert.throws(()=>parseGraph(JSON.stringify({nodes,edges:Array(201).fill(edges[0])})));
 assert.throws(()=>parseGraph(JSON.stringify({nodes:[{id:'a',label: '<script>'.repeat(100)}],edges:[]})));
});

test('user-disabled tool or storage failure is fail-closed',async()=>{
 const {isToolEnabled}=await mod();
 assert.equal(isToolEnabled('leaflet',()=>null),true);
 assert.equal(isToolEnabled('leaflet',()=>JSON.stringify(['leaflet'])),false);
 assert.equal(isToolEnabled('leaflet',()=>'{'),false);
 assert.equal(isToolEnabled('leaflet',()=>{throw Error('denied')}),false);
 assert.equal(isToolEnabled('unknown',()=>null),false);
});

test('CLI result imports must use explicit evidence shape, with bounded output',async()=>{
 const {parseToolResult}=await mod();
 const item={tool:'tesseract',mode:'local-cli',inputSha256:'a'.repeat(64),result:{text:'VERISCOPE'}};
 assert.deepEqual(parseToolResult(JSON.stringify(item),'tesseract'),item);
 assert.throws(()=>parseToolResult(JSON.stringify(item),'duckdb'));
 assert.throws(()=>parseToolResult(JSON.stringify({...item,inputSha256:'fake'}),'tesseract'));
 assert.throws(()=>parseToolResult(JSON.stringify({...item,mode:'live'}),'tesseract'));
 assert.throws(()=>parseToolResult(' '.repeat(100001),'tesseract'));
});

test('analytics evidence must contain bounded, structured groups',async()=>{
 const {parseToolResult}=await mod();
 const evidence={tool:'duckdb',mode:'local-cli',inputSha256:'b'.repeat(64),result:{groups:[{category:'Alpha',count:2,total:'13.00'}]}};
 assert.deepEqual(parseToolResult(JSON.stringify(evidence),'duckdb'),evidence);
 for(const groups of [null,[{category:'Alpha',count:0,total:'13.00'}],[{category:'Alpha',count:1,total:'NaN'}],[{category:'Alpha',count:1,total:12}],Array(201).fill(evidence.result.groups[0])]) assert.throws(()=>parseToolResult(JSON.stringify({...evidence,result:{groups}}),'duckdb'));
});
