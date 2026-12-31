import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicSources } from './lib/phase2-public.js';
const source = id => publicSources.find(s => s.id === id);
const run = (id, q, data) => source(id).run(q, {fetchJson: async url => { assert.ok(source(id).hosts.includes(new URL(url).hostname)); assert.equal(new URL(url).protocol,'https:'); return data; }});
test('public descriptors cover seven distinct sources', () => {
  assert.deepEqual(publicSources.map(s=>s.id), ['wikidata','datacite','ror','usgs-earthquakes','natural-earth','ofac','uk-sanctions']);
  for (const s of publicSources) { assert.ok(s.official.startsWith('https://')); assert.ok(s.license); assert.ok(s.queryType); }
});
test('Wikidata surfaces institutional records, not person search results', async () => {
 const rows=await run('wikidata','Example',{search:[{id:'Q1',label:'Example Corp',description:'technology corporation'},{id:'Q2',label:'Example Person',description:'American actor'},{id:'not-valid',label:'Example Org',description:'organization'}]});
 assert.equal(rows.length,1); assert.equal(rows[0].url,'https://www.wikidata.org/wiki/Q1');
});
test('DataCite maps DOI metadata only',async()=>{
 const rows=await run('datacite','test',{data:[{id:'10.1234/example',attributes:{titles:[{title:'Example'}],publicationYear:2024,publisher:'Example Publisher',creators:[{name:'Private name'}]}}]});
 assert.equal(rows[0].title,'Example'); assert.equal(rows[0].url,'https://doi.org/10.1234/example'); assert.ok(!JSON.stringify(rows).includes('Private name'));
});
test('ROR maps registry institution records',async()=>{
 const rows=await run('ror','test',{items:[{id:'https://ror.org/04ww0w091',names:[{types:['ror_display'],value:'Example'}],locations:[{geonames_details:{country_name:'India'}}],types:['company']}]});
 assert.equal(rows[0].title,'Example'); assert.match(JSON.stringify(rows),/India/);
});
test('USGS filters regional events and labels timestamp',async()=>{
 const data={features:[{id:'us1',properties:{title:'M 2 - Nevada',place:'Nevada',mag:2,time:1700000000000,type:'earthquake'}},{id:'us2',properties:{title:'Other',place:'Japan',time:1700000000000,type:'earthquake'}}]};
 const rows=await run('usgs-earthquakes','Nevada',data); assert.equal(rows.length,1); assert.match(rows[0].asOf,/2023/);
});
test('Natural Earth local public-domain snapshot supports ISO and name',async()=>{
 const rows=await source('natural-earth').run('India',{}); assert.equal(rows[0].title,'India'); assert.match(JSON.stringify(rows),/IND/); assert.ok(rows[0].asOf); assert.equal((await source('natural-earth').run('IN',{}))[0].title,'India');
});
test('OFAC snapshot uses only clearly designated entities or is disabled',async()=>{
 const s=source('ofac'); if(s.access==='blocked'){ assert.equal(s.defaultEnabled,false); await assert.rejects(()=>s.run('Example',{})); return; }
 const rows=await s.run('AEROCARIBBEAN AIRLINES',{}); assert.equal(rows.length,1); assert.match(JSON.stringify(rows),/Potential match/i); assert.ok(rows[0].asOf); assert.deepEqual(await s.run('AEROCARIBBEAN',{}),[]);
});
test('UK list only returns exact organization names and explicitly requires review',async()=>{
 const s=source('uk-sanctions'); const rows=await s.run('HAJI KHAIRULLAH HAJI SATTAR MONEY EXCHANGE',{}); assert.ok(rows.length>=1); assert.match(JSON.stringify(rows),/Potential match/i); assert.ok(rows[0].asOf); assert.deepEqual(await s.run('HAJI KHAIRULLAH',{}),[]);
});
