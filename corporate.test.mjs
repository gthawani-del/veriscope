import {test} from 'node:test';
import assert from 'node:assert/strict';
import {corporate} from './lib/corporate.js';

const row = (name,n,category='GENERAL')=>({
  attributes:{lei:String(n).padStart(20,'0'), entity:{legalName:{name},category,
    status:'ACTIVE', legalAddress:{city:'MUMBAI',country:'IN'}}}
});

test('GLEIF normalizes legal suffix, prioritizes exact names over candidates, excludes individuals',async t=>{
  const data = [row('RELIANCE INDUSTRIES HOLDING PRIVATE LIMITED',1),
    row('RELIANCE INDUSTRIES',2,'SOLE_PROPRIETOR'),row('RELIANCE INDUSTRIES LIMITED',3)];
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(new URL(url).searchParams.get('filter[entity.legalName]'),'Reliance Industries');
    return Response.json({data});
  });
  const hits=await corporate('Reliance Industries Ltd.');
  assert.deepEqual(hits.map(h=>h.matched),[true,false]);
  assert.equal(hits[0].country,'IN');
  assert.equal(hits[0].city,'Mumbai');
  assert.equal(hits[0].fields.LEI,data[2].attributes.lei);
  assert.equal(hits[0].url,'https://api.gleif.org/api/v1/lei-records/'+hits[0].fields.LEI);
});

test('GLEIF distinguishes no hits from a provider failure', async t=>{
  const f=t.mock.method(globalThis,'fetch',async()=>Response.json({data:[]}));
  assert.deepEqual(await corporate('Example'),[]);
  f.mock.mockImplementation(async()=>new Response(null,{status:429}));
  await assert.rejects(corporate('Example'),/429/);
});

test('LEI lookup uses exact identifier endpoint and preserves HQ separately',async t=>{
 const item=row('EXAMPLE SA',3);
 item.attributes.entity.headquartersAddress={city:'GENEVA',country:'CH'};
 t.mock.method(globalThis,'fetch',async url=>{
   assert.equal(String(url),'https://api.gleif.org/api/v1/lei-records/'+item.attributes.lei);
   return Response.json({data:item});
 });
 const [hit]=await corporate(item.attributes.lei);
 assert.equal(hit.matched,true);
 assert.equal(hit.city,'Mumbai');
 assert.equal(hit.hqCity,'Geneva');
 assert.equal(hit.hqCountry,'CH');
});

test('explicit suffixes disambiguate legal forms and handle international punctuation', async t=>{
 const data=[row('SAMPLE, INC.',1),row('SAMPLE GmbH',2),row('Sample Corporation',3)];
 t.mock.method(globalThis,'fetch',async()=>Response.json({data}));
 const matched=async q=>(await corporate(q)).filter(r=>r.matched).map(r=>r.title);
 assert.deepEqual(await matched('Sample Incorporated'),['SAMPLE, INC.']);
 assert.deepEqual(await matched('Sample Corp.'),['Sample Corporation']);
 assert.deepEqual(await matched('Sample GmbH'),['SAMPLE GmbH']);
 assert.deepEqual(await matched('sample'),[]);
});

test('former legal names rank above loose candidates and never substitute for current names',async t=>{
 const data=Array.from({length:8},(_,i)=>row('City Cargo '+i,i));
 const current=row('City Cargo Limited',9);
 const prior=row('City Transport Limited',10);
 prior.attributes.entity.otherNames=[{name:'City Cargo Limited',type:'PREVIOUS_LEGAL_NAME'}];
 t.mock.method(globalThis,'fetch',async()=>Response.json({data:[...data,prior,current]}));
 const hits=await corporate('City Cargo');
 assert.equal(hits[0].matched,true);
 assert.equal(hits[1].title,'City Transport Limited');
 assert.equal(hits[1].matched,false);
 assert.equal(hits[1].fields['Previous legal names'],'City Cargo Limited');
 assert.match(hits[0].fields['Identity note'],/previous/i);
});

test('bare Microsoft query identifies both issuers with an explicit US alias',async t=>{
 const be=row('Microsoft',1),us=row('Microsoft Corporation',2);
 be.attributes.lei='967600DJA1Q8K13MZ845';
 us.attributes.lei='INR2EJN1ERAN0W5ZP974';
 t.mock.method(globalThis,'fetch',async()=>Response.json({data:[be,us]}));
 const hits=await corporate('Microsoft');
 assert.deepEqual(hits.map(r=>r.matched),[true,false]);
 assert.equal(hits[0].title,'Microsoft Corporation');
 assert.match(hits[0].fields['Identity note'],/Belgian/);
});
